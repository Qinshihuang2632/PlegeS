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
import { hasBadWord } from "../_lib/badwords.js";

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
    if (src.idHinted) out.idHinted = true;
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
const NAME_KEY = (slug) => "pname:" + slug;
const RENAME_COOLDOWN_MS = 7 * 24 * 3600 * 1000;   // 改名冷却 7 天(防抢注)

/* 各游戏榜单的 KV 键(用于「老昵称认领」检测: 该昵称在不在排行榜历史里) */
const RANK_KEYS = [
    "easy", "normal", "challenge", "extreme",                       // 化了个学(共享库裸模式名)
    ...[].concat(...["easy", "normal", "hard"].map((m) => [
        `ylgy:${m}`, `flgl:${m}`, `plgp:${m}`, `mlgx:${m}`, `llgs:${m}`,
    ])),
    "clgz:all",
];

/** 昵称规范化: NFKC 全半角统一 + 去首尾空白 + 小写 → 用作索引键 */
function nameSlug(name) {
    return String(name ?? "").normalize("NFKC").trim().toLowerCase();
}

function cleanName(raw) {
    const nm = String(raw ?? "").normalize("NFKC").trim().replace(/[\u0000-\u001f\u007f]/g, "");
    if (!nm) return { ok: false, msg: "昵称不能为空" };
    if ([...nm].length > 10) return { ok: false, msg: "昵称不能超过 10 个字" };
    if (/[<>]/.test(nm)) return { ok: false, msg: "昵称包含非法字符" };
    if (hasBadWord(nm)) return { ok: false, msg: "昵称包含违禁词,请更换" };
    return { ok: true, name: nm };
}


/** 个人 ID → uid(与前端 uidOf 一致): FNV-1a 32 位 hex */
function uidOf(code) {
    const s = String(code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
}

/**
 * v2.9.35: 把「无 uid 但昵称匹配」的老榜单记录打上 uid, 让归属永久化。
 * 目的: 认领的老记录以前只靠「当前昵称」匹配, 改名后就找不回来了; 首次绑定主昵称时顺手回填 uid, 之后按 uid 稳定归属。
 * 注意(2026-12-31): 仅首次绑定主昵称时自动认领; 改名不自动认领新昵称的旧记录 ——
 *   其他昵称的旧记录须走「认领审核」申请, 由管理员逐条勾选批准(见 functions/api/claims.js)。
 * 只处理没有 uid 的条目(新记录本来就带), 返回改动的榜单个数。
 */
async function claimLegacyEntries(env, slugs, uid) {
    if (!uid) return 0;
    let changedLists = 0;
    for (const k of RANK_KEYS) {
        const raw = await env.RANKINGS.get(k);
        if (!raw) continue;
        let arr = null;
        try { arr = JSON.parse(raw); } catch { continue; }
        if (!Array.isArray(arr)) continue;
        let dirty = false;
        for (const e of arr) {
            if (e && !e.uid && e.name && slugs.includes(nameSlug(e.name))) { e.uid = uid; dirty = true; }
        }
        if (dirty) { await env.RANKINGS.put(k, JSON.stringify(arr)); changedLists++; }
    }
    return changedLists;
}

/** 该昵称是否已出现在某些排行榜历史里(老昵称认领: 给一个「这是你吗」的提示) */
async function existsInLegacyRank(env, name) {
    for (const k of RANK_KEYS) {
        const raw = await env.RANKINGS.get(k);
        if (!raw) continue;
        try {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr) && arr.some((e) => nameSlug(e?.name) === nameSlug(name))) return true;
        } catch { /* skip */ }
    }
    return false;
}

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
        /* v2.9.32: 5 → 30 次/小时 —— 5 太小: 正常玩家失败重试/换设备试几次 + 同网多人共用出口 IP 就会被误伤 */
        const n = await countIncr(env, `prof:new:${ip}`, 3600, 30);
        if (n > 30) return json({ ok: false, msg: "创建过于频繁,请稍后再试" }, 429);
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

    /* v2.9.30: 绑定/更换昵称(唯一) —— 昵称全局唯一, 改名 7 天冷却; 首次绑定旧榜昵称记为「认领」 */
    if (action === "bindName") {
        const n = await countIncr(env, `prof:bind:${ip}`, 60, 20);
        if (n > 20) return json({ ok: false, msg: "操作过于频繁,请稍后再试" }, 429);
        const code = normCode(body.code);
        if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);
        const raw = await env.RANKINGS.get(KEY(code));
        if (!raw) return json({ ok: false, msg: "找不到这个个人 ID" }, 404);
        let stored = null;
        try { stored = JSON.parse(raw); } catch { stored = null; }
        if (!stored) return json({ ok: false, msg: "档案数据异常" }, 500);

        const chk = cleanName(body.name);
        if (!chk.ok) return json({ ok: false, msg: chk.msg }, 400);
        const name = chk.name;
        const slug = nameSlug(name);
        const owner = await env.RANKINGS.get(NAME_KEY(slug));
        if (owner && owner !== code) return json({ ok: false, msg: "该昵称已被占用,请换一个" }, 409);

        const prevName = String(stored.name ?? "");
        if (prevName && prevName !== name) {
            const changedAt = Number(stored.nameChangedAt ?? 0);
            if (Date.now() - changedAt < RENAME_COOLDOWN_MS) {
                return json({ ok: false, msg: "昵称 7 天内只能改一次" }, 429);
            }
            // 释放旧名(仅当绑定关系还指向自己)
            if (nameSlug(prevName) !== slug) {
                const oldSlug = nameSlug(prevName);
                if ((await env.RANKINGS.get(NAME_KEY(oldSlug))) === code) await env.RANKINGS.delete(NAME_KEY(oldSlug));
            }
        }
        const isFirstBind = !prevName;
        let legacy = false;
        if (isFirstBind && !owner) legacy = await existsInLegacyRank(env, name);   // 首次绑定且在旧榜里出现过 → 自动认领
        await env.RANKINGS.put(NAME_KEY(slug), code);
        /* v2.9.35: 首次绑定主昵称时把无 uid 老记录回填 uid; 改名只回填旧昵称(新昵称旧记录需走审核认领) */
        const slugs = isFirstBind ? [slug] : [nameSlug(prevName)];
        try { await claimLegacyEntries(env, slugs, uidOf(code)); } catch { /* 回填失败不影响绑定 */ }
        stored.name = name;
        if (!prevName || prevName !== name) stored.nameChangedAt = Date.now();   // 首次绑定也起算, 否则 7 天内可无限改名
        stored.updatedAt = Date.now();
        await env.RANKINGS.put(KEY(code), JSON.stringify(stored));
        return json({ ok: true, name, legacy });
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
        if (stored.name) profile.name = stored.name;   // 昵称只能经 bindName 改, 防绕过唯一性
        if (Array.isArray(stored.aliases) && stored.aliases.length) profile.aliases = stored.aliases;   // 认领别名只能经审核写入
        profile.createdAt = stored.createdAt ?? profile.createdAt;
        profile.updatedAt = Date.now();
        await env.RANKINGS.put(KEY(code), JSON.stringify(profile));
        return json({ ok: true, profile });
    }

    return json({ ok: false, msg: "未知操作" }, 400);
}
