/*
 * p了个s · 玩家档案 API (Cloudflare Pages Function)  [第 3 期]
 * 路由: /api/profile
 *   POST {action:"create", profile?}        → {ok, code, profile}   生成个人 ID(一次性展示给玩家)
 *   GET  ?code=XXXX-XXXX-XXXX               → {ok, profile}         按个人 ID 取档案
 *   POST {action:"save", code, profile, updatedAt} → {ok, profile}   保存(乐观并发: 服务端更新则返回 conflict)
 *
 * 个人 ID: 12 位 Crockford Base32(去掉易混的 I L O U), 60bit 随机 → "XXXX-XXXX-XXXX"
 *   · 凭码即身份(类似 API key): 不可枚举 + 全局限频; 只在 create 响应里回显一次
 * KV: prof:<code> → 档案 JSON(只存白名单字段, 见 sanitizeProfile)
 * 限频(按 IP): create 5 次/小时; get 20 次/分; save 30 次/分
 * 成本: 每次 save 都是一次 KV 写(免费额度 1000/天) → 客户端只在低频事件写
 */
import { json } from "../_lib/ranklib.js";
import { countIncr, clientIp } from "../_lib/ratelimit.js";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";   // Crockford Base32 (32 位, 无 I L O U)
const GAME_KEYS = ["hlgx", "ylgy", "clgz", "flgl", "plgp", "mlgx", "llgs"];
const MAX_RECENT = 20;
const MAX_TAGS = 16;

/** 规范化输入的个人 ID: 大写、去掉所有非字母数字、校验长度与字母表; 不合法返回 "" */
export function normCode(raw) {
    const s = String(raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (s.length !== 12) return "";
    for (const ch of s) if (!ALPHABET.includes(ch)) return "";
    return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}

function randomCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    let out = "";
    for (let i = 0; i < 12; i++) out += ALPHABET[bytes[i] & 31];   // 32 整除 256, 无模偏差
    return out.slice(0, 4) + "-" + out.slice(4, 8) + "-" + out.slice(8, 12);
}

const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0));

/** 白名单重建档案: 不 spread 原始 body, 多余字段丢弃, 数值夹紧 */
export function sanitizeProfile(p) {
    const src = p && typeof p === "object" ? p : {};
    const out = {
        v: 1,
        createdAt: int(src.createdAt, 0, Number.MAX_SAFE_INTEGER) || Date.now(),
        updatedAt: int(src.updatedAt, 0, Number.MAX_SAFE_INTEGER) || Date.now(),
        games: {},
        seenUpdates: {},
        recent: [],
    };
    if (src.games && typeof src.games === "object") {
        for (const g of GAME_KEYS) {
            const s = src.games[g];
            if (!s || typeof s !== "object") continue;
            const item = { plays: int(s.plays, 0, 1e6) };
            if (s.tutorial) item.tutorial = true;
            if (Number.isFinite(Number(s.lastPlayAt))) item.lastPlayAt = int(s.lastPlayAt, 0, Number.MAX_SAFE_INTEGER);
            out.games[g] = item;
        }
    }
    const su = src.seenUpdates && typeof src.seenUpdates === "object" ? Object.keys(src.seenUpdates).slice(0, MAX_TAGS) : [];
    for (const k of su) {
        const tag = String(k).slice(0, 16);
        const v = String(src.seenUpdates[k] ?? "").slice(0, 16);
        if (tag && v) out.seenUpdates[tag] = v;
    }
    if (Array.isArray(src.recent)) {
        out.recent = src.recent.slice(0, MAX_RECENT).map((r) => ({
            g: String(r?.g ?? "").slice(0, 8),
            m: String(r?.m ?? "").slice(0, 16),
            s: int(r?.s, 0, 1e6),
            t: int(r?.t, 0, 86400),
            at: int(r?.at, 0, Number.MAX_SAFE_INTEGER),
        }));
    }
    return out;
}

const KEY = (code) => "prof:" + code;

export async function onRequestGet({ request, env }) {
    const ip = clientIp(request);
    const n = await countIncr(env, `prof:get:${ip}`, 60, 20);
    if (n > 20) return json({ ok: false, msg: "请求过于频繁,请稍后再试" }, 429);

    const url = new URL(request.url);
    const code = normCode(url.searchParams.get("code"));
    if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);

    const raw = await env.RANKINGS.get(KEY(code));
    if (!raw) return json({ ok: false, msg: "找不到这个个人 ID,请检查是否输错" }, 404);
    let profile = null;
    try { profile = JSON.parse(raw); } catch { /* 损坏按不存在 */ }
    if (!profile) return json({ ok: false, msg: "档案数据异常" }, 500);
    return json({ ok: true, profile });
}

export async function onRequestPost({ request, env }) {
    let body = {};
    try { body = await request.json(); } catch { /* 非法 JSON 按空体 */ }
    const action = String(body.action ?? "");
    const ip = clientIp(request);

    if (action === "create") {
        const n = await countIncr(env, `prof:new:${ip}`, 3600, 5);
        if (n > 5) return json({ ok: false, msg: "创建过于频繁,请稍后再试" }, 429);
        // 秒级随机避免撞码(60bit 碰撞概率可忽略, 仍做一次存在性检查)
        let code = "";
        for (let i = 0; i < 3; i++) {
            const c = randomCode();
            if (!(await env.RANKINGS.get(KEY(c)))) { code = c; break; }
        }
        if (!code) return json({ ok: false, msg: "生成失败,请重试" }, 500);
        const profile = sanitizeProfile(body.profile);
        profile.createdAt = Date.now();
        profile.updatedAt = Date.now();
        await env.RANKINGS.put(KEY(code), JSON.stringify(profile));
        return json({ ok: true, code, profile });
    }

    if (action === "save") {
        const n = await countIncr(env, `prof:save:${ip}`, 60, 30);
        if (n > 30) return json({ ok: false, msg: "保存过于频繁,请稍后再试" }, 429);
        const code = normCode(body.code);
        if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);
        const raw = await env.RANKINGS.get(KEY(code));
        if (!raw) return json({ ok: false, msg: "找不到这个个人 ID" }, 404);
        let stored = null;
        try { stored = JSON.parse(raw); } catch { stored = null; }
        if (!stored) return json({ ok: false, msg: "档案数据异常" }, 500);

        // 乐观并发: 客户端基于的 updatedAt 落后于服务端 → 让客户端先合并
        const base = Number(body.updatedAt ?? 0);
        if (base && base < Number(stored.updatedAt ?? 0)) {
            return json({ ok: false, conflict: true, profile: stored, msg: "服务器上有更新的档案,请合并后再保存" }, 409);
        }
        const profile = sanitizeProfile(body.profile);
        profile.createdAt = stored.createdAt ?? profile.createdAt;
        profile.updatedAt = Date.now();
        await env.RANKINGS.put(KEY(code), JSON.stringify(profile));
        return json({ ok: true, profile });
    }

    return json({ ok: false, msg: "未知操作" }, 400);
}
