/*
 * p了个s · 多昵称记录认领(审核制) 共享逻辑
 * ==========================================
 * 背景: 账号体系之前各游戏用独立昵称, 老玩家的榜上记录分散在多个昵称下。
 *   现在允许已绑定「主昵称」的玩家, 申请把其他昵称的榜上记录也绑到自己名下;
 *   这类跨昵称认领必须经管理后台审核(可逐条选择允许绑定的记录), 防止冒领。
 * 数据:
 *   KV `claims` → 申请数组 [{ id, code, mainName, target, targetSlug, note, status, ... }]
 *   status: pending | approved | rejected
 *   审批通过时把选中记录的 uid 写成申请人的 uid(= uidOf(code)), 并在档案 aliases 里记下别名。
 * 记录归属判定: uid 只在「条目原本没有 uid」时才能被审批写入; 已有其他 uid 的条目不可认领。
 */
import { hasBadWord } from "./badwords.js";

export const CLAIMS_KEY = "claims";
export const CLAIMS_MAX = 500;

/** 与 functions/api/profile.js / scores.js 一致的个人 ID 规范化 */
export function normCode(raw) {
    const s = String(raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (s.length !== 12) return "";
    return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}

/** 个人 ID → uid(与前端 uidOf 一致): FNV-1a 32 位 hex */
export function uidOf(code) {
    const s = String(code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
}

/** 昵称规范化(与 profile.js nameSlug 一致): NFKC 全半角统一 + 去首尾空白 + 小写 */
export function nameSlug(name) {
    return String(name ?? "").normalize("NFKC").trim().toLowerCase();
}

/** 目标昵称清洗(与 profile.js cleanName 同规则): 1~10 字, 无控制字符/<>/违禁词 */
export function cleanTargetName(raw) {
    const nm = String(raw ?? "").normalize("NFKC").trim().replace(/[\u0000-\u001f\u007f]/g, "");
    if (!nm) return { ok: false, msg: "昵称不能为空" };
    if ([...nm].length > 10) return { ok: false, msg: "昵称不能超过 10 个字" };
    if (/[<>]/.test(nm)) return { ok: false, msg: "昵称包含非法字符" };
    if (hasBadWord(nm)) return { ok: false, msg: "昵称包含违禁词,请更换" };
    return { ok: true, name: nm };
}

/** 七款游戏所有榜单的 KV 键(与 profile.js RANK_KEYS / scores.js 对应) */
export const RANK_SLOTS = [
    { k: "easy", game: "hlgx", mode: "easy" },
    { k: "normal", game: "hlgx", mode: "normal" },
    { k: "challenge", game: "hlgx", mode: "challenge" },
    { k: "extreme", game: "hlgx", mode: "extreme" },
    ...["ylgy", "flgl", "plgp", "mlgx", "llgs"].flatMap((g) =>
        ["easy", "normal", "hard"].map((m) => ({ k: `${g}:${m}`, game: g, mode: m }))),
    { k: "clgz:all", game: "clgz", mode: "all" },
];
const SLOT_BY_KEY = new Map(RANK_SLOTS.map((s) => [s.k, s]));

export function scoreOfEntry(e) {
    if (typeof e?.score === "number") return e.score;
    if (typeof e?.clears === "number") return e.clears;
    return null;
}

/** 记录指纹(审批时校验"还是同一条记录", 防数组变动/删除后错绑) */
export function entryFingerprint(e) {
    return JSON.stringify([
        String(e?.name ?? ""),
        e?.platform === "mobile" ? "mobile" : "desktop",
        typeof e?.date === "string" ? e.date : "",
        typeof e?.time === "number" ? e.time : null,
        typeof e?.score === "number" ? e.score : null,
        typeof e?.clears === "number" ? e.clears : null,
        typeof e?.hp === "number" ? e.hp : null,
        typeof e?.tools === "number" ? e.tools : null,
    ]);
}

export async function loadClaims(env) {
    const raw = await env.RANKINGS.get(CLAIMS_KEY);
    if (!raw) return [];
    try {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
    } catch { return []; }
}

export async function saveClaims(env, list) {
    const trimmed = list.slice(0, CLAIMS_MAX);
    await env.RANKINGS.put(CLAIMS_KEY, JSON.stringify(trimmed));
}

/**
 * 扫描所有榜单里匹配该昵称的条目, 返回给后台审核用的明细:
 *   claimable=true   → 无 uid 的历史记录, 可被审批绑定
 *   mine=true        → uid 已经是申请人的(已属于该账号)
 *   (其余有 uid 的 → 已属其他账号, 不可认领)
 */
export async function scanNameRecords(env, slug, uid) {
    const out = [];
    for (const slot of RANK_SLOTS) {
        const raw = await env.RANKINGS.get(slot.k);
        if (!raw) continue;
        let arr = null;
        try { arr = JSON.parse(raw); } catch { continue; }
        if (!Array.isArray(arr)) continue;
        for (let idx = 0; idx < arr.length; idx++) {
            const e = arr[idx];
            if (!e || nameSlug(e.name) !== slug) continue;
            const eu = String(e.uid ?? "");
            out.push({
                k: slot.k, idx, fp: entryFingerprint(e),
                game: slot.game, mode: slot.mode,
                platform: e.platform === "mobile" ? "mobile" : "desktop",
                name: String(e.name ?? ""),
                score: scoreOfEntry(e),
                time: typeof e.time === "number" ? e.time : null,
                date: typeof e.date === "string" ? e.date : "",
                hasUid: !!eu,
                mine: !!eu && eu === uid,
                claimable: !eu,
            });
        }
    }
    out.sort((a, b) => a.game.localeCompare(b.game) || a.mode.localeCompare(b.mode) || b.date.localeCompare(a.date));
    return out;
}

/**
 * 列出「尚未被申领」的昵称选项(挂机/认领界面展示用):
 *   条件: 该昵称在任意榜单里还有无 uid 的记录(未归属任何人), 且未被绑定(pname)到任何账号,
 *          且不在 excludeSlugs(自己的主昵称 / 自己已有待审核申请的目标)里。
 * 返回 [{ name, count }] —— count 为该昵称尚未被申领的记录条数, 按条数降序/昵称排序。
 */
export async function listClaimableNames(env, boundSlugs, excludeSlugs) {
    const map = new Map();
    for (const slot of RANK_SLOTS) {
        const raw = await env.RANKINGS.get(slot.k);
        if (!raw) continue;
        let arr = null;
        try { arr = JSON.parse(raw); } catch { continue; }
        if (!Array.isArray(arr)) continue;
        for (const e of arr) {
            if (!e || e.uid) continue;                       // 已有 uid 的记录已被申领
            const nm = String(e.name ?? "").trim();
            if (!nm) continue;
            const slug = nameSlug(nm);
            if (!slug || boundSlugs.has(slug) || excludeSlugs.has(slug)) continue;
            const cur = map.get(slug) ?? { name: nm, count: 0 };
            cur.count += 1;
            map.set(slug, cur);
        }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh"));
}

/** 校验审批提交的记录标识是否在允许的榜单键内 */
export function validSlot(k) {
    return SLOT_BY_KEY.get(String(k ?? ""));
}
