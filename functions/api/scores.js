/*
 * p了个s · 我的成绩 API  (v2.9.33)
 * 路由: /api/scores?code=XXXX-XXXX-XXXX
 *   按个人 ID 扫描各游戏/难度榜单, 找出属于该玩家的条目:
 *     · 新记录: entry.uid === uidOf(code)
 *     · 老记录(认领): 无 uid 但 entry.name === 档案里绑定的昵称
 *   返回 [{game, mode, rank, total, score, time}]  (rank 从 1 开始)
 * 说明: 本接口只做「榜上记录」的归属查询; 本机统计(局数/最近对局)仍以本地档案为准。
 * 限频: 每 IP 20 次/分(每次会读 20+ 个榜单键, 别被刷)
 */
import { json } from "../_lib/ranklib.js";
import { countIncr, clientIp } from "../_lib/ratelimit.js";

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
            const idx = list.findIndex((e) =>
                (e?.uid && e.uid === uid) ||
                (!e?.uid && name && String(e?.name ?? "").trim() === name));
            if (idx < 0) continue;
            const e = list[idx];
            const sc = typeof e.score === "number" ? e.score : (typeof e.clears === "number" ? e.clears : null);
            scores.push({
                game: gm.g, mode, rank: idx + 1, total: list.length, score: sc,
                time: typeof e.time === "number" ? e.time : null,
            });
        }
    }
    return json({ ok: true, name, scores });
}
