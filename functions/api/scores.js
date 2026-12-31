/*
 * p了个s · 我的成绩 API  (v2.9.33; 2026-12-31 起按手游/端游分榜分别给名次)
 * 路由: /api/scores?code=XXXX-XXXX-XXXX
 *   按个人 ID 扫描各游戏/难度榜单, 找出属于该玩家的条目:
 *     · 新记录: entry.uid === uidOf(code)
 *     · 老记录(认领): 无 uid 但 entry.name === 档案里绑定的昵称
 *   手游榜 / 端游榜分开排名(与榜单页一致: 旧条目无 platform 视为端游), 分别返回:
 *     返回 [{game, mode, mobile: {rank,total,score,time}|null, desktop: {rank,total,score,time}|null}]
 *     (rank 从 1 开始, 只与同平台条目比较; 某平台没有上榜记录则为 null)
 * 说明: 本接口只做「榜上记录」的归属查询; 本机统计(局数/最近对局)仍以本地档案为准。
 * 限频: 每 IP 20 次/分(每次会读 20+ 个榜单键, 别被刷)
 */
import { json, sortRank } from "../_lib/ranklib.js";
import { countIncr, clientIp } from "../_lib/ratelimit.js";

/** 通用排序器: 按 cmpKey 的字典序升序(规则与各游戏 rank.js / 后台榜单管理一致) */
function makeSort(keyFn) {
    return (entries) => [...entries].sort((a, b) => {
        const ka = keyFn(a), kb = keyFn(b);
        for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
        return 0;
    });
}

/* 各游戏排序规则(与对应 functions/<g>/api/rank.js 保持一致; 改动时两处同步, 见 CONVENTIONS §十三) */
const SORTERS = {
    hlgx: sortRank,                                                          // hp↓ → clears↓ → time↑ → tools↑
    ylgy: sortRank,                                                          // hp↓ → fills↓ → time↑ → tools↑
    clgz: makeSort((e) => [-(e.perfect | 0), -(e.score | 0), e.time | 0]),   // perfect↓ → score↓ → time↑
    flgl: makeSort((e) => [-(e.score | 0), e.time | 0]),                     // score↓ → time↑
    plgp: makeSort((e) => [-(e.score | 0), e.time | 0, e.tools | 0]),        // score↓ → time↑ → tools↑
    mlgx: makeSort((e) => [-(e.score | 0), e.time | 0, e.tools | 0]),        // 同配了个平
    llgs: makeSort((e) => [-(e.score | 0), e.time | 0, e.attempts | 0, e.tools | 0]), // score↓ → time↑ → attempts↑ → tools↑
};

const GAMES = [
    { g: "hlgx", api: "", modes: ["easy", "normal", "challenge", "extreme"] },   // 化了个学: 榜单键为裸模式名
    { g: "ylgy", api: "ylgy:", modes: ["easy", "normal", "hard"] },
    { g: "clgz", api: "clgz:", modes: ["all"] },
    { g: "flgl", api: "flgl:", modes: ["easy", "normal", "hard"] },
    { g: "plgp", api: "plgp:", modes: ["easy", "normal", "hard"] },
    { g: "mlgx", api: "mlgx:", modes: ["easy", "normal", "hard"] },
    { g: "llgs", api: "llgs:", modes: ["easy", "normal", "hard"] },
];

function normCode(raw) {
    const s = String(raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (s.length !== 12) return "";
    return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}

/** 与前端 uidOf 一致的 FNV-1a 32 位 hex(去横杠后) */
function uidOf(code) {
    const s = String(code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
}

/** 该条目是否属于这个玩家(uid 优先; 无 uid 的老记录按当前绑定昵称认领) */
function isMine(e, uid, name) {
    return !!((e?.uid && e.uid === uid) || (!e?.uid && name && String(e?.name ?? "").trim() === name));
}

/** 在某游戏难度榜单里, 分别算玩家在手游榜/端游榜的最好名次 */
function splitRank(list, sorter, uid, name) {
    const sorted = sorter(list);
    const one = (platform) => {
        const sub = sorted.filter((e) => (platform === "mobile" ? e.platform === "mobile" : e.platform !== "mobile"));
        const idx = sub.findIndex((e) => isMine(e, uid, name));
        if (idx < 0) return null;
        const e = sub[idx];
        const sc = typeof e.score === "number" ? e.score : (typeof e.clears === "number" ? e.clears : null);
        return { rank: idx + 1, total: sub.length, score: sc, time: typeof e.time === "number" ? e.time : null };
    };
    return { mobile: one("mobile"), desktop: one("desktop") };
}

export async function onRequestGet({ request, env }) {
    const ip = clientIp(request);
    const n = await countIncr(env, `scores:rl:${ip}`, 60, 20);
    if (n > 20) return json({ ok: false, msg: "请求过于频繁,请稍后再试" }, 429);

    const url = new URL(request.url);
    const code = normCode(url.searchParams.get("code"));
    if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);

    const rawProf = await env.RANKINGS.get("prof:" + code);
    if (!rawProf) return json({ ok: false, msg: "找不到这个个人 ID" }, 404);
    let prof = null;
    try { prof = JSON.parse(rawProf); } catch { prof = null; }
    const name = String(prof?.name ?? "").trim();
    const uid = uidOf(code);
    if (!uid && !name) return json({ ok: true, scores: [] });

    const scores = [];
    for (const gm of GAMES) {
        for (const mode of gm.modes) {
            const raw = await env.RANKINGS.get(gm.api + mode);
            if (!raw) continue;
            let list = [];
            try { list = JSON.parse(raw); } catch { continue; }
            if (!Array.isArray(list)) continue;
            const split = splitRank(list, SORTERS[gm.g], uid, name);
            if (!split.mobile && !split.desktop) continue;
            scores.push({ game: gm.g, mode, mobile: split.mobile, desktop: split.desktop });
        }
    }
    return json({ ok: true, name, scores });
}
