/*
 * p了个s · 每日一关 API (Cloudflare Pages Function)  [D1/D2]
 * 路由: /api/daily
 *   GET  ?date=YYYY-MM-DD&code=XXXX-XXXX-XXXX  → 当日榜 + (可选)我的名次与连续打卡
 *   POST {action:"submit", date, game:"llgs", code, score, time, attempts, token} → 记录今日成绩
 *
 * 规则:
 *   · 日期按北京时间(UTC+8)算; 今天打的只能提交今天的日期
 *   · 游戏固定历了个史(D1); 难度由日期派生(与前端 src/game/daily.ts 保持一致)
 *   · 每人(按个人 ID)每天只收一条: 已有记录再提交返回 409 + already + 原记录
 *   · 提交需: 绑定个人ID + 绑定昵称 + 会话令牌(含服务端时长校验, 复用 gamesess)
 * KV: daily:<YYYY-MM-DD>:llgs → [{uid,name,score,time,attempts,at}]
 *     并在 prof:<code>.daily 记 { last, streak }(连续打卡)
 * 限频: 提交 10 次/分/IP
 */
import { json, clampInt } from "../_lib/ranklib.js";
import { countIncr, clientIp } from "../_lib/ratelimit.js";
import { peekGameSession, burnGameSession } from "../_lib/gamesess.js";

const GAMES = ["hlgx", "ylgy", "clgz", "flgl", "plgp", "mlgx", "llgs"];   // v2.10.0 D3: 与前端 daily.ts 顺序一致
const MODES = {
    hlgx: ["easy", "normal", "challenge", "extreme"], ylgy: ["easy", "normal", "hard"], clgz: ["all"],
    flgl: ["easy", "normal", "hard"], plgp: ["easy", "normal", "hard"], mlgx: ["easy", "normal", "hard"], llgs: ["easy", "normal", "hard"],
};
const DAY_MS = 86400000;

function normCode(raw) {
    const s = String(raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (s.length !== 12) return "";
    return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}

/** 个人 ID → uid(FNV-1a 32 位 hex), 与前端 uidOf 一致 */
function uidOf(code) {
    const s = String(code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
}

function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
}

/** 上海时区的今天(YYYY-MM-DD) */
function shanghaiToday() {
    return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 当日游戏: 与前端 dailyGameFor 一致 */
function dailyGameFor(date) {
    return GAMES[fnv("game:" + date) % GAMES.length];
}
/** 当日难度: 与前端 dailyModeFor 一致 */
function dailyModeFor(game, date) {
    const modes = MODES[game] ?? ["normal"];
    return modes[fnv(`${game}-mode:` + date) % modes.length];
}

function shiftDate(date, delta) {
    const t = Date.parse(date + "T00:00:00Z") + delta * DAY_MS;
    return new Date(t).toISOString().slice(0, 10);
}

const KEY = (date, game) => `daily:${date}:${game}`;

async function loadDay(env, date, game) {
    const raw = await env.RANKINGS.get(KEY(date, game));
    if (!raw) return [];
    try { const a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch { return []; }
}

/** 排序: 归位张数多在前 → 用时短在前 → 提交早在前 */
function sortDay(list) {
    return [...list].sort((a, b) => (b.score - a.score) || (a.time - b.time) || (a.at - b.at));
}

async function readJSON(env, key) {
    const raw = await env.RANKINGS.get(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
}

export async function onRequestGet({ request, env }) {
    const url = new URL(request.url);
    const dp = url.searchParams.get("date");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dp || "") ? dp : shanghaiToday();
    const game = dailyGameFor(date);
    const list = sortDay(await loadDay(env, date, game));
    const entries = list.map((e, i) => ({ rank: i + 1, name: e.name, score: e.score, time: e.time, attempts: e.attempts ?? 1 }));
    const total = list.length;

    const code = normCode(url.searchParams.get("code"));
    let me = null;
    let streak = 0;
    let lastDone = "";
    if (code) {
        const uid = uidOf(code);
        const idx = list.findIndex((e) => e.uid === uid);
        if (idx >= 0) me = { rank: idx + 1, name: list[idx].name, score: list[idx].score, time: list[idx].time, attempts: list[idx].attempts ?? 1 };
        const prof = await readJSON(env, "prof:" + code);
        if (prof && prof.daily) {
            lastDone = String(prof.daily.last ?? "");
            streak = Number(prof.daily.streak) || 0;
            // 断签显示为 0(历史 streak 还在, 下次提交时按规则重置)
            if (lastDone && lastDone !== date && lastDone !== shiftDate(date, -1)) streak = 0;
        }
    }
    return json({ ok: true, date, game, mode: dailyModeFor(game, date), entries, total, me, streak, lastDone });
}

export async function onRequestPost({ request, env }) {
    let body = {};
    try { body = await request.json(); } catch { /* 非法 JSON 按空体 */ }
    if (String(body.action ?? "") !== "submit") return json({ ok: false, msg: "未知操作" }, 400);

    const ip = clientIp(request);
    const n = await countIncr(env, `daily:sub:${ip}`, 60, 10);
    if (n > 10) return json({ ok: false, msg: "提交过于频繁,请稍后再试" }, 429);

    const today = shanghaiToday();
    const date = String(body.date ?? today);
    if (date !== today) return json({ ok: false, msg: "只能提交今天的每日一关" }, 400);
    const game = dailyGameFor(date);
    if (String(body.game ?? game) !== game) return json({ ok: false, msg: "今天每日一关不是这个游戏" }, 400);
    const mode = dailyModeFor(game, date);

    const code = normCode(body.code);
    if (!code) return json({ ok: false, msg: "需要绑定个人 ID 才能打每日一关" }, 400);
    const prof = await readJSON(env, "prof:" + code);
    if (!prof) return json({ ok: false, msg: "个人 ID 不存在,请到「我的档案」检查" }, 400);
    const name = String(prof.name ?? "").trim();
    if (!name) return json({ ok: false, msg: "需要先绑定昵称(我的档案页)" }, 400);
    const uid = uidOf(code);

    const time = Number(body.time);
    const secs = Number.isFinite(time) ? Math.round(time * 10) / 10 : 0;
    if (secs < 1.5) return json({ ok: false, msg: "成绩无效:用时过短" }, 400);

    let tokenOk = false;
    if (game === "llgs") {
        /* 历了个史: 会话令牌(与普通榜单同一套), 校验 IP/难度/服务端经过时长, 一次性 */
        const token = String(body.token ?? "");
        const sess = await peekGameSession(env, "llgs", token, ip);
        if (!sess.ok) return json({ ok: false, msg: sess.msg }, 400);
        if (sess.rec.mode !== mode) return json({ ok: false, msg: "会话与今日难度不匹配,请重新进入每日一关" }, 400);
        const serverSecs = Math.floor((Date.now() - sess.rec.startedAt) / 1000);
        if (serverSecs + 10 < secs) return json({ ok: false, msg: "成绩校验失败:上报用时与服务端记录不符" }, 400);
        tokenOk = true;
    } else {
        /* v2.10.0 D3: 其它游戏由 recordPlay 在结算时上报(无令牌), 只校验难度与今日游戏一致 */
        if (String(body.mode ?? "") !== mode) return json({ ok: false, msg: "难度与今日每日一关不匹配" }, 400);
    }
    const score = clampInt(body.score, 0, 9999, 0);
    const attempts = clampInt(body.attempts, 1, 999, 1);

    const entries = await loadDay(env, date);
    const prevIdx = entries.findIndex((e) => e.uid === uid);
    if (prevIdx >= 0) {
        const sorted = sortDay(entries);
        const rank = sorted.findIndex((e) => e.uid === uid) + 1;
        const s = prof.daily?.last === date ? (Number(prof.daily.streak) || 1) : (Number(prof.daily?.streak) || 1);
        return json({ ok: false, already: true, msg: "今天已经打过卡了", rank, total: entries.length, streak: s, entry: { score: entries[prevIdx].score, time: entries[prevIdx].time } }, 409);
    }

    entries.push({ uid, name, score, time: secs, attempts, at: Date.now() });
    await env.RANKINGS.put(KEY(date, game), JSON.stringify(entries));
    if (tokenOk) await burnGameSession(env, "llgs", String(body.token ?? ""));

    /* 连续打卡: 昨天打过 → +1; 否则从 1 开始 */
    const prev = prof.daily && typeof prof.daily === "object" ? prof.daily : null;
    const streak = prev && prev.last === shiftDate(date, -1) ? (Number(prev.streak) || 1) + 1 : 1;
    prof.daily = { last: date, streak };
    prof.updatedAt = Date.now();
    await env.RANKINGS.put("prof:" + code, JSON.stringify(prof));

    const sorted = sortDay(entries);
    const rank = sorted.findIndex((e) => e.uid === uid) + 1;
    return json({ ok: true, rank, total: entries.length, streak, entry: { score, time: secs, attempts } });
}
