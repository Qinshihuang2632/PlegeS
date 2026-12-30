/*
 * 错了个字 · 手写笔迹自愿贡献 API (Cloudflare Pages Function)
 * 路由: /clgz/api/strokes   (public/_routes.json 的 /clgz/api/* 已覆盖, 无需改白名单)
 *   POST  {v, writer, device, credit, name?, samples[]} → {ok, n}
 *   GET   → {ok, named:[{name,n}], anon}        特别鸣谢榜用(只有昵称与条数)
 *
 * 方案依据: docs/clgz/clgz_handwriting_contribution.md
 * 隐私红线(改动前必读):
 *   - 不落 IP(ip 只在本次请求内用于限频, 不写入任何 KV 值)
 *   - 不落 User-Agent / 时间戳到样本级 / 设备指纹
 *   - 昵称仅在 credit=true(玩家显式勾选「进特别鸣谢」)时接收, 且只用于鸣谢榜汇总
 *   - 样本字段一律白名单重建(不 spread 原始 body), 多余字段丢弃
 */
import { fmtDate, json } from "../../_lib/ranklib.js";
import { clientIp, windowRate } from "../../_lib/ratelimit.js";

const MAX_BODY_BYTES = 16 * 1024;
const MAX_SAMPLES = 8;
const MAX_STROKES = 40;
const MAX_POINTS = 300;
const MAX_NAME = 10;
const SHARD_MAX = 200;         // 单分片最多条数, 超了开下一片
const DAY_SUBMIT_MAX = 50;     // 同一 writer 单日提交次数上限(防脚本灌水)
const IP_WINDOW_SEC = 60;      // 同一 IP 提交窗口
const NAMED_MAX = 50;          // 鸣谢榜署名条目上限
const TOTALS_KEY = "clgz_contrib:totals";
const CUR_KEY = "clgz_contrib:cur";

const CJK = /^[\u4e00-\u9fa5]$/;
const KINDS = ["artifact", "poem", "word"];
const DEVICES = ["finger", "mouse", "stylus"];
const BAD_KEYS = ["__proto__", "constructor", "prototype"];

const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);
const round3 = (n) => Math.round(clamp01(n) * 1000) / 1000;

/** 昵称清洗: 与榜单同标准(≤10 字、去控制字符、禁 < >、禁原型污染键) */
function cleanName(raw) {
    const s = String(raw ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
    if (!s || [...s].length > MAX_NAME) return "";
    if (/[<>]/.test(s)) return "";
    if (BAD_KEYS.includes(s)) return "";
    return s;
}

/** 单条样本白名单重建; 不合法返回 null */
function normSample(s) {
    if (!s || typeof s !== "object") return null;
    const char = String(s.char ?? "");
    if (!CJK.test(char)) return null;
    const kind = KINDS.includes(s.kind) ? s.kind : "word";
    const sysJudge = s.sysJudge === "correct" ? "correct" : "wrong";
    const recognized = String(s.recognized ?? "").slice(0, 8).replace(/[\u0000-\u001f\u007f<>]/g, "");

    const strokes = [];
    if (Array.isArray(s.strokes)) {
        for (const st of s.strokes.slice(0, MAX_STROKES)) {
            if (!Array.isArray(st)) continue;
            const pts = [];
            for (const p of st.slice(0, MAX_POINTS)) {
                if (!Array.isArray(p) || p.length < 2) continue;
                const x = Number(p[0]);
                const y = Number(p[1]);
                if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
                pts.push([round3(x), round3(y)]);
            }
            if (pts.length) strokes.push(pts);
        }
    }
    if (strokes.length === 0) return null;

    const canvas = Array.isArray(s.canvas) && Number.isFinite(Number(s.canvas[0]))
        ? [Math.min(4096, Math.max(1, Math.round(Number(s.canvas[0])))), Math.min(4096, Math.max(1, Math.round(Number(s.canvas[1] ?? s.canvas[0]))))]
        : [280, 280];

    return { char, kind, recognized, sysJudge, canvas, strokes };
}

async function readJSON(env, key, fallback) {
    const raw = await env.RANKINGS.get(key);
    if (!raw) return fallback;
    try {
        const v = JSON.parse(raw);
        return v ?? fallback;
    } catch {
        return fallback;
    }
}

/** 追加到当天分片; 超 SHARD_MAX 自动开下一片 */
async function appendSamples(env, records) {
    const today = fmtDate();
    const cur = await readJSON(env, CUR_KEY, null);
    let idx = cur && cur.date === today && Number.isInteger(cur.idx) ? cur.idx : 0;

    let list = await readJSON(env, `clgz_contrib:${today}:${idx}`, []);
    if (!Array.isArray(list)) list = [];
    list.push(...records);

    let overflow = [];
    if (list.length > SHARD_MAX) {
        overflow = list.slice(SHARD_MAX);
        list = list.slice(0, SHARD_MAX);
    }
    await env.RANKINGS.put(`clgz_contrib:${today}:${idx}`, JSON.stringify(list));

    if (overflow.length) {
        idx += 1;
        await env.RANKINGS.put(`clgz_contrib:${today}:${idx}`, JSON.stringify(overflow));
    }
    await env.RANKINGS.put(CUR_KEY, JSON.stringify({ date: today, idx, count: overflow.length || list.length }));
}

/** 鸣谢榜汇总: 署名贡献者条数 + 匿名总条数 */
async function bumpTotals(env, credit, name, n) {
    const t = await readJSON(env, TOTALS_KEY, {});
    const named = t && typeof t.named === "object" && t.named ? { ...t.named } : {};
    let anon = Number.isFinite(Number(t?.anon)) ? Number(t.anon) : 0;

    if (credit && name) {
        named[name] = (Number(named[name]) || 0) + n;
        const keys = Object.keys(named);
        if (keys.length > NAMED_MAX) {
            keys.sort((a, b) => (Number(named[b]) || 0) - (Number(named[a]) || 0));
            const keep = {};
            for (const k of keys.slice(0, NAMED_MAX)) keep[k] = named[k];
            await env.RANKINGS.put(TOTALS_KEY, JSON.stringify({ named: keep, anon, updatedAt: fmtDate() }));
            return;
        }
    } else {
        anon += n;
    }
    await env.RANKINGS.put(TOTALS_KEY, JSON.stringify({ named, anon, updatedAt: fmtDate() }));
}

export async function onRequestPost({ request, env }) {
    const ip = clientIp(request);
    const ipN = await windowRate(env, `clgz:contrib:ip:${ip}`, IP_WINDOW_SEC, 1);
    if (ipN > 1) return json({ ok: false, msg: "提交过于频繁,请稍后再试" }, 429);

    const text = await request.text();
    if (!text || text.length > MAX_BODY_BYTES) return json({ ok: false, msg: "数据无效" }, 400);

    let body = {};
    try { body = JSON.parse(text); } catch { return json({ ok: false, msg: "数据无效" }, 400); }
    if (!body || typeof body !== "object") return json({ ok: false, msg: "数据无效" }, 400);

    const writer = String(body.writer ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 16) || "anonymous";
    const device = DEVICES.includes(body.device) ? body.device : "mouse";
    const credit = body.credit === true;
    const name = credit ? cleanName(body.name) : "";

    const rawSamples = Array.isArray(body.samples) ? body.samples.slice(0, MAX_SAMPLES) : [];
    const samples = rawSamples.map(normSample).filter(Boolean);
    if (samples.length === 0) return json({ ok: false, msg: "没有可用的笔迹" }, 400);

    /* 同一 writer 单日提交次数上限(防脚本灌水; 不按 IP 是因为玩家可能换网络) */
    const writerN = await windowRate(env, `clgz:contrib:w:${writer}`, 86400, DAY_SUBMIT_MAX);
    if (writerN > DAY_SUBMIT_MAX) return json({ ok: false, msg: "今日提交次数已达上限" }, 429);

    const records = samples.map((s) => ({
        ...s,
        writer,
        device,
        credit: !!(credit && name),
        version: String(body.v ?? 1),
    }));

    await appendSamples(env, records);
    await bumpTotals(env, !!(credit && name), name, records.length);

    return json({ ok: true, n: records.length });
}

export async function onRequestGet({ env }) {
    const t = await readJSON(env, TOTALS_KEY, {});
    const named = t && typeof t.named === "object" && t.named
        ? Object.entries(t.named)
            .map(([name, n]) => ({ name, n: Number(n) || 0 }))
            .filter((e) => e.name && e.n > 0)
            .sort((a, b) => b.n - a.n)
            .slice(0, NAMED_MAX)
        : [];
    const anon = Number.isFinite(Number(t?.anon)) ? Number(t.anon) : 0;
    return json({ ok: true, named, anon });
}
