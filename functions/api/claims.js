/*
 * p了个s · 多昵称记录认领申请 API (玩家端)
 * 路由: /api/claims
 *   POST { action:"request", code, target, note? } → 提交认领申请(需已有个人 ID 且已绑定主昵称)
 *   GET  ?code=XXXX-XXXX-XXXX                     → 该账号的认领申请列表(含审核结果)
 * 规则:
 *   - 只能申请「排行榜上确实存在记录、且还有无 uid 旧记录」的昵称; 已绑定到他人个人 ID 的昵称不可申请
 *   - 同一昵称不能有重复的待审核申请; 同一账号最多 5 个待审核申请
 *   - 提交后由后台「认领审核」逐条选择哪些记录允许绑定, 玩家端只读结果
 */
import { json } from "../_lib/ranklib.js";
import { countIncr, clientIp } from "../_lib/ratelimit.js";
import {
    CLAIMS_KEY, cleanTargetName, loadClaims, nameSlug, normCode, saveClaims, scanNameRecords, uidOf,
} from "../_lib/claims.js";

function view(r) {
    return {
        id: r.id, mainName: r.mainName, target: r.target, note: r.note ?? "",
        status: r.status, createdAt: r.createdAt, reviewedAt: r.reviewedAt ?? null,
        msg: r.msg ?? "", boundCount: r.boundCount ?? 0,
    };
}

export async function onRequestGet({ request, env }) {
    const ip = clientIp(request);
    const n = await countIncr(env, `claims:get:${ip}`, 60, 30);
    if (n > 30) return json({ ok: false, msg: "请求过于频繁,请稍后再试" }, 429);
    const url = new URL(request.url);
    const code = normCode(url.searchParams.get("code"));
    if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);
    const list = await loadClaims(env);
    return json({ ok: true, requests: list.filter((r) => r.code === code).map(view) });
}

export async function onRequestPost({ request, env }) {
    const ip = clientIp(request);
    let body = {};
    try { body = await request.json(); } catch { /* 非法 JSON 按空体 */ }
    const action = String(body.action ?? "");
    if (action !== "request") return json({ ok: false, msg: "未知操作" }, 400);

    const n = await countIncr(env, `claims:req:${ip}`, 60, 5);
    if (n > 5) return json({ ok: false, msg: "提交过于频繁,请稍后再试" }, 429);

    const code = normCode(body.code);
    if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);
    const rawProf = await env.RANKINGS.get("prof:" + code);
    if (!rawProf) return json({ ok: false, msg: "找不到这个个人 ID" }, 404);
    let prof = null;
    try { prof = JSON.parse(rawProf); } catch { prof = null; }
    const mainName = String(prof?.name ?? "").trim();
    if (!mainName) return json({ ok: false, msg: "请先绑定一个主昵称, 再申请认领其他昵称的记录" }, 400);

    const chk = cleanTargetName(body.target);
    if (!chk.ok) return json({ ok: false, msg: chk.msg }, 400);
    const target = chk.name;
    const slug = nameSlug(target);
    if (slug === nameSlug(mainName)) return json({ ok: false, msg: "目标昵称和当前主昵称相同" }, 400);

    const owner = await env.RANKINGS.get("pname:" + slug);
    if (owner && normCode(owner) !== code) return json({ ok: false, msg: "该昵称已绑定到其他个人 ID, 无法申请认领" }, 409);

    const uid = uidOf(code);
    const records = await scanNameRecords(env, slug, uid);
    if (records.length === 0) return json({ ok: false, msg: "排行榜里没有这个昵称的记录" }, 400);
    const claimable = records.filter((r) => r.claimable).length;
    if (claimable === 0) {
        const mine = records.filter((r) => r.mine).length;
        return json({ ok: false, msg: mine === records.length ? "这个昵称的记录已经属于你" : "这个昵称的记录都已归属其他账号, 无法申请认领" }, 400);
    }

    const list = await loadClaims(env);
    if (list.some((r) => r.code === code && r.targetSlug === slug && r.status === "pending")) {
        return json({ ok: false, msg: "已提交过这个昵称的认领申请, 请等待审核" }, 409);
    }
    if (list.filter((r) => r.code === code && r.status === "pending").length >= 5) {
        return json({ ok: false, msg: "待审核的认领申请最多 5 个, 请等待现有申请处理" }, 400);
    }

    const note = String(body.note ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100);
    let id = "";
    do { id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } while (list.some((r) => r.id === id));
    const req = {
        id, code, mainName, target, targetSlug: slug, note,
        status: "pending", createdAt: Date.now(), claimableAtSubmit: claimable,
    };
    list.unshift(req);
    await saveClaims(env, list);
    return json({ ok: true, request: view(req), msg: "认领申请已提交, 等待管理员审核" });
}
