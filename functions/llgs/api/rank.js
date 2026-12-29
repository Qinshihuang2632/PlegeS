/*
 * p了个s · 历了个史 排行榜 API (Cloudflare Pages Function)
 * 路由: /llgs/api/rank
 *   GET    ?mode=easy|normal|hard 查询该难度榜单(已排序)
 *   POST   请求体 JSON {mode, name, score, time, attempts?, tools?, version?, platform?, token}
 *          提交成绩; 排序 score↓ → time↑ → attempts↑ → tools↑(归位多 → 用时短 → 提交少 → 提示少)
 * KV 键: llgs:easy / llgs:normal / llgs:hard(与其他游戏榜单分离)
 * 防刷与校验规则与各游戏一致(60s/IP、昵称清洗、违禁词、≥10s、同名放开、v2.8.0 令牌校验)。
 * score 上限 5(每局卡数, ROUND_CARDS); attempts 为提交判定次数(失误); tools 为提示使用次数。
 */
import { fmtDate, clampInt, json } from "../../_lib/ranklib.js";
import { clientIp, windowRate } from "../../_lib/ratelimit.js";
import { hasBadWord } from "../../_lib/badwords.js";
import { peekGameSession, burnGameSession } from "../../_lib/gamesess.js";

export const MODES = ["easy", "normal", "hard"];
export const SCORE_MAX = 5;        // 每局 5 张事件卡(防刷上限)
const ATTEMPTS_MAX = 99;           // 提交判定次数上限
const TOOLS_MAX = 2;               // 提示每局 2 次
const SUBMIT_TTL = 3;             // v2.9.18: 统一 3 秒 —— 只防连点/重放; 刷榜速率由「令牌+服务端时长校验」兜底
const RANK_LIMIT = 200;            // 单难度榜单条目上限
const KEY_PREFIX = "llgs:";        // KV 键前缀(与其他游戏榜单分离)

async function loadMode(env, mode) {
    const raw = await env.RANKINGS.get(KEY_PREFIX + mode);
    if (!raw) return [];
    try {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}
async function saveMode(env, mode, list) {
    await env.RANKINGS.put(KEY_PREFIX + mode, JSON.stringify(list));
}

function resolvePlatform(body, request) {
    const p = String(body.platform ?? "").toLowerCase();
    if (p === "mobile" || p === "desktop") return p;
    const ua = String(request.headers.get("user-agent") || "");
    return /mobile|android|iphone|ipad|ipod/i.test(ua) ? "mobile" : "desktop";
}

/** 排序键: 归位张数↓ → 用时↑ → 提交次数↑ → 提示使用↑ */
function cmpKey(e) {
    // v1.3.4: time 改为 0.1 秒精度的数字(此前 |0 会截断成整数, 导致 5.1 与 5.9 并列)
    return [-(e.score | 0), Number(e.time) || 0, e.attempts | 0, e.tools | 0];
}
function keyLess(a, b) {
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return a[i] < b[i];
    }
    return false;
}
function sortEntries(entries) {
    return [...entries].sort((a, b) => {
        const ka = cmpKey(a), kb = cmpKey(b);
        for (let i = 0; i < ka.length; i++) {
            if (ka[i] !== kb[i]) return ka[i] - kb[i];
        }
        return 0;
    });
}

export async function onRequestGet({ request, env }) {
    const url = new URL(request.url);
    const platform = url.searchParams.get("platform");
    let rank = sortEntries(await loadMode(env, "easy"));
    const mode = url.searchParams.get("mode");
    if (MODES.includes(mode || "")) rank = sortEntries(await loadMode(env, mode));
    if (platform === "mobile") {
        rank = rank.filter((e) => e.platform === "mobile");
    } else if (platform === "desktop") {
        rank = rank.filter((e) => e.platform !== "mobile");
    }
    return json({ mode: MODES.includes(mode || "") ? mode : "easy", platform: platform === "mobile" || platform === "desktop" ? platform : "all", rank });
}

export async function onRequestPost({ request, env }) {
    let body = {};
    try { body = await request.json(); } catch { /* 非法 JSON 按空体处理 */ }

    const mode = String(body.mode ?? "");
    if (!MODES.includes(mode)) return json({ ok: false, msg: "难度参数错误" }, 400);

    const platform = resolvePlatform(body, request);
    const ip = clientIp(request);
    const n = await windowRate(env, `llgs:rl:${ip}`, SUBMIT_TTL, 1);
    if (n > 1) return json({ ok: false, msg: "提交过于频繁,请稍后再试" }, 429);

    let name = String(body.name ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
    if (!name) return json({ ok: false, msg: "缺少昵称" }, 400);
    if ([...name].length > 10) return json({ ok: false, msg: "昵称不能超过 10 个字" }, 400);
    if (hasBadWord(name)) return json({ ok: false, msg: "昵称包含违禁词,请更换" }, 400);
    if (/[<>]/.test(name)) return json({ ok: false, msg: "昵称包含非法字符" }, 400);

    const score = clampInt(body.score, 0, SCORE_MAX, 0);
    /* v1.3.4: 计时 0.1 秒精度 —— 接受小数并四舍五入到 1 位, 上限 24 小时(防脏数据) */
    const rawTime = Number(body.time);
    const secs = Number.isFinite(rawTime) ? Math.min(86400, Math.max(0, Math.round(rawTime * 10) / 10)) : 0;
    const attempts = clampInt(body.attempts, 1, ATTEMPTS_MAX, 1);
    const tools = clampInt(body.tools, 0, TOOLS_MAX, 0);
    const version = String(body.version ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16);

    // 成绩合理性: 纯排序题, 手快的玩家确实能 5 秒内做完(2026-12-11 有玩家被误判),
    // 故下限从 10s 放宽到 4s —— 只保留最基本的防脚本意义
    if (secs < 1.5) return json({ ok: false, msg: "成绩无效:用时过短" }, 400);   // v1.3.6: 3.0 → 1.5s(已有玩家 2.6s 通关被误判)

    // v2.8.0 一次性会话令牌: 存在 + IP 一致 + 难度匹配 + 服务端时长校验
    const token = String(body.token ?? "");
    const sess = await peekGameSession(env, "llgs", token, ip);
    if (!sess.ok) return json({ ok: false, msg: sess.msg }, 400);
    if (sess.rec.mode !== mode) return json({ ok: false, msg: "会话与难度不匹配,请重新开局后再提交" }, 400);
    // 服务端实际经过时长必须 ≥ 上报用时(容忍 10s 误差)
    const serverSecs = Math.floor((Date.now() - sess.rec.startedAt) / 1000);
    if (serverSecs + 10 < secs) return json({ ok: false, msg: "成绩校验失败:上报用时与服务端记录不符,请稍后重试" }, 400);

    const entries = await loadMode(env, mode);
    if (entries.length >= RANK_LIMIT) return json({ ok: false, msg: "榜单已满" }, 400);

    const newKey = cmpKey({ score, time: secs, attempts, tools });
    const surpassed = entries.filter((e) =>
        (e.platform ?? "desktop") === platform && keyLess(newKey, cmpKey(e))).length;

        /* v2.9.30: 榜单条目归属到个人 ID(uid = 个人ID的哈希前缀, 不可逆; 未绑定个人ID则无此字段) */
    const uid = String(body.uid ?? "").replace(/[^0-9a-f]/g, "").slice(0, 12);
const entry = {
        ...(uid ? { uid } : {}),
        name,
        score,
        time: secs,
        attempts,
        tools,
        platform,
        version,
        date: fmtDate(),
    };
    await burnGameSession(env, "llgs", token);   // 一次性凭证: 落库后销毁
    entries.push(entry);
    await saveMode(env, mode, entries);
    return json({ ok: true, platform, surpassed, rank: sortEntries(entries) });
}