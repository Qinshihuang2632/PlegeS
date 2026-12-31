/*
 * p了个s · 多昵称记录认领申请 API (玩家端)
 * 路由: /api/claims
 *   GET  ?code=XXXX-XXXX-XXXX
 *        → { ok, requests:[该账号的申请列表], options:[{name,count}], canRequest }
 *        options = 尚未被任何账号绑定、仍有「无 uid 旧记录」且自己尚未申请的昵称(供前端逐个勾选/取消)。
 *   POST { action:"request", code, targets:["昵称A","昵称B"], note? } → 提交一批认领申请
 *        (兼容单个 target 字段; 逐个校验, 合格的创建 pending 申请, 不合格的进 skipped 返回原因)
 * 规则:
 *   - 只能申请排行榜上确实存在「无 uid 旧记录」的昵称; 已绑定到他人个人 ID 的昵称不可申请
 *   - 同一昵称不能有重复待审核申请; 同一账号最多 20 个待审核申请(一次最多提交 20 个)
 *   - 提交后由后台「认领审核」逐条选择哪些记录允许绑定, 玩家端只读结果
 */
import { json } from "../_lib/ranklib.js";
import { countIncr, clientIp } from "../_lib/ratelimit.js";
import {
    cleanTargetName, listClaimableNames, loadClaims, nameSlug, normCode, saveClaims, scanNameRecords, uidOf,
} from "../_lib/claims.js";

const PENDING_MAX = 20;   // 同一账号待审核申请上限(v2.11.1: 支持一次勾选多个未认领昵称, 5 → 20)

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
    const my = list.filter((r) => r.code === code);

    let mainName = "";
    const rawProf = await env.RANKINGS.get("prof:" + code);
    if (rawProf) {
        try { mainName = String(JSON.parse(rawProf)?.name ?? "").trim(); } catch { /* ignore */ }
    }
    let options = [];
    if (mainName) {
        const boundSlugs = new Set();
        try {
            const listed = await env.RANKINGS.list({ prefix: "pname:" });
            for (const k of listed.keys ?? []) boundSlugs.add(k.name.slice("pname:".length));
        } catch { /* ignore */ }
        const excludeSlugs = new Set([nameSlug(mainName)]);
        for (const r of my) if (r.status === "pending") excludeSlugs.add(r.targetSlug);
        options = await listClaimableNames(env, boundSlugs, excludeSlugs);
    }
    return json({ ok: true, requests: my.map(view), options, canRequest: !!mainName });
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

    const rawTargets = Array.isArray(body.targets) ? body.targets : (body.target !== undefined ? [body.target] : []);
    if (rawTargets.length === 0) return json({ ok: false, msg: "请至少选择一个要认领的昵称" }, 400);
    if (rawTargets.length > 20) return json({ ok: false, msg: "一次最多提交 20 个昵称" }, 400);

    const list = await loadClaims(env);
    const pendingSlugs = new Set(list.filter((r) => r.code === code && r.status === "pending").map((r) => r.targetSlug));
    let pendingCount = pendingSlugs.size;
    const uid = uidOf(code);
    const mainSlug = nameSlug(mainName);
    const created = [];
    const skipped = [];
    const seenSlugs = new Set();

    for (const raw of rawTargets) {
        const chk = cleanTargetName(raw);
        if (!chk.ok) { skipped.push({ target: String(raw ?? ""), msg: chk.msg }); continue; }
        const target = chk.name;
        const slug = nameSlug(target);
        if (seenSlugs.has(slug)) continue;
        seenSlugs.add(slug);
        if (slug === mainSlug) { skipped.push({ target, msg: "目标昵称和当前主昵称相同" }); continue; }
        if (pendingSlugs.has(slug)) { skipped.push({ target, msg: "已提交过这个昵称的认领申请, 请等待审核" }); continue; }
        if (pendingCount >= PENDING_MAX) { skipped.push({ target, msg: `待审核的认领申请最多 ${PENDING_MAX} 个` }); continue; }
        const owner = await env.RANKINGS.get("pname:" + slug);
        if (owner && normCode(owner) !== code) { skipped.push({ target, msg: "该昵称已绑定到其他个人 ID, 无法申请认领" }); continue; }
        const records = await scanNameRecords(env, slug, uid);
        if (records.length === 0) { skipped.push({ target, msg: "排行榜里没有这个昵称的记录" }); continue; }
        const claimable = records.filter((r) => r.claimable).length;
        if (claimable === 0) {
            const mine = records.filter((r) => r.mine).length;
            skipped.push({ target, msg: mine === records.length ? "这个昵称的记录已经属于你" : "这个昵称的记录都已归属其他账号, 无法申请认领" });
            continue;
        }
        let id = "";
        do { id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } while (list.some((r) => r.id === id) || created.some((r) => r.id === id));
        const note = String(body.note ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100);
        const req = {
            id, code, mainName, target, targetSlug: slug, note,
            status: "pending", createdAt: Date.now(), claimableAtSubmit: claimable,
        };
        created.push(req);
        pendingSlugs.add(slug);
        pendingCount++;
    }

    if (created.length === 0) {
        return json({ ok: false, msg: skipped[0]?.msg ?? "没有可提交的认领申请", skipped }, 400);
    }
    for (const req of created) list.unshift(req);
    await saveClaims(env, list);
    const msg = skipped.length
        ? `已提交 ${created.length} 个认领申请, ${skipped.length} 个未通过校验: ${skipped[0].msg}`
        : `已提交 ${created.length} 个认领申请, 等待管理员审核`;
    return json({ ok: true, created: created.map(view), skipped, request: created.length === 1 ? view(created[0]) : undefined, msg });
}
