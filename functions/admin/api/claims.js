/*
 * p了个s · 认领审核 API(管理后台, 需管理会话)
 * 路由: /admin/api/claims
 *   GET  → 所有认领申请; 待审核的附带目标昵称在各榜单的记录明细(可逐条勾选)
 *   POST {action:"approve", id, records:[{k, idx, fp}]} → 把选中的无 uid 旧记录绑定给申请人
 *        并登记别名 / 锁定目标昵称(防止他人再绑定同名)
 *   POST {action:"reject", id, msg?} → 驳回(可填原因, 玩家端可见)
 * 所有审批操作写审计日志(claim_approve / claim_reject)。
 */
import { json } from "../../_lib/ranklib.js";
import { verifySession, unauthorized, csrfGuard } from "../../_lib/auth.js";
import { clientIp } from "../../_lib/ratelimit.js";
import { appendAudit } from "../../_lib/audit.js";
import {
    loadClaims, saveClaims, normCode, uidOf, nameSlug, scanNameRecords, validSlot, entryFingerprint,
} from "../../_lib/claims.js";

const maskCode = (c) => `${String(c).slice(0, 4)}-••••-${String(c).slice(8, 12)}`;
const PREFIX = "pname:";

export async function onRequestGet({ request, env }) {
    if (!(await verifySession(env, request))) return unauthorized();
    const list = await loadClaims(env);
    const cache = new Map();
    const out = [];
    for (const r of list) {
        const item = {
            id: r.id, code: maskCode(r.code), mainName: r.mainName, target: r.target,
            note: r.note ?? "", status: r.status, createdAt: r.createdAt,
            reviewedAt: r.reviewedAt ?? null, msg: r.msg ?? "", boundCount: r.boundCount ?? 0,
        };
        if (r.status === "pending") {
            const owner = await env.RANKINGS.get(PREFIX + r.targetSlug);
            item.ownerConflict = !!(owner && normCode(owner) !== r.code);
            const uid = uidOf(r.code);
            const key = r.targetSlug + "|" + uid;
            if (!cache.has(key)) cache.set(key, await scanNameRecords(env, r.targetSlug, uid));
            const records = cache.get(key);
            item.records = records;
            item.claimableCount = records.filter((x) => x.claimable).length;
        }
        out.push(item);
    }
    return json({ ok: true, claims: out });
}

export async function onRequestPost({ request, env }) {
    const me = await verifySession(env, request);
    if (!me) return unauthorized();
    const csrf = csrfGuard(request);
    if (csrf) return csrf;

    let body = {};
    try { body = await request.json(); } catch { /* ignore */ }
    const action = String(body.action ?? "");
    const id = String(body.id ?? "");
    const ip = clientIp(request);
    const list = await loadClaims(env);
    const req = list.find((r) => r.id === id);
    if (!req) return json({ ok: false, msg: "找不到这条认领申请" }, 404);
    if (req.status !== "pending") return json({ ok: false, msg: "这条申请已经处理过了" }, 409);
    const actor = me.id || "admin";

    if (action === "reject") {
        req.status = "rejected";
        req.msg = String(body.msg ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100) || "管理员未通过";
        req.reviewedAt = Date.now();
        await saveClaims(env, list);
        await appendAudit(env, { actor, action: "claim_reject", detail: `驳回认领: 「${req.target}」→「${req.mainName}」(${maskCode(req.code)})`, ip });
        return json({ ok: true, msg: `已驳回「${req.target}」的认领申请` });
    }

    if (action === "approve") {
        const rawProf = await env.RANKINGS.get("prof:" + req.code);
        if (!rawProf) return json({ ok: false, msg: "申请人的档案不存在" }, 404);
        let prof = null;
        try { prof = JSON.parse(rawProf); } catch { prof = null; }
        if (!prof) return json({ ok: false, msg: "申请人档案数据异常" }, 500);

        const owner = await env.RANKINGS.get(PREFIX + req.targetSlug);
        if (owner && normCode(owner) !== req.code) return json({ ok: false, msg: "目标昵称已绑定到其他个人 ID, 不能绑定这些记录" }, 409);

        const selected = Array.isArray(body.records) ? body.records : [];
        if (selected.length === 0) return json({ ok: false, msg: "请至少勾选一条要绑定的记录" }, 400);
        if (selected.length > 200) return json({ ok: false, msg: "一次最多绑定 200 条记录" }, 400);

        const uid = uidOf(req.code);
        const byKey = new Map();   // k → [{idx, fp}]
        for (const s of selected) {
            const slot = validSlot(s?.k);
            if (!slot) continue;
            const idx = Number(s?.idx);
            if (!Number.isInteger(idx) || idx < 0) continue;
            if (!byKey.has(slot.k)) byKey.set(slot.k, []);
            byKey.get(slot.k).push({ idx, fp: String(s?.fp ?? "") });
        }

        let bound = 0;
        const boundList = [];
        for (const [k, picks] of byKey) {
            const raw = await env.RANKINGS.get(k);
            if (!raw) continue;
            let arr = null;
            try { arr = JSON.parse(raw); } catch { continue; }
            if (!Array.isArray(arr)) continue;
            let dirty = false;
            for (const p of picks) {
                const e = arr[p.idx];
                if (!e || typeof e !== "object") continue;
                if (nameSlug(e.name) !== req.targetSlug) continue;
                // 指纹复核: 必须是后台展示过的那条记录
                if (entryFingerprint(e) !== p.fp) continue;
                if (e.uid) continue;                 // 已有 uid(无论是不是本人)一律跳过, 不覆盖
                e.uid = uid;
                dirty = true;
                bound++;
                boundList.push({ k, idx: p.idx });
            }
            if (dirty) await env.RANKINGS.put(k, JSON.stringify(arr));
        }
        if (bound === 0) return json({ ok: false, msg: "所选记录已失效或已被其他账号绑定, 未做任何修改" }, 400);

        // 档案记别名(按 slug 去重, 最多 20 个)
        const aliases = Array.isArray(prof.aliases) ? prof.aliases.slice() : [];
        if (!aliases.some((x) => nameSlug(x) === req.targetSlug)) aliases.push(req.target);
        prof.aliases = aliases.slice(0, 20);
        prof.updatedAt = Date.now();
        await env.RANKINGS.put("prof:" + req.code, JSON.stringify(prof));
        // 锁定目标昵称归属(查询/绑定都认这把索引; 仅当无主或原本就是本人时)
        await env.RANKINGS.put(PREFIX + req.targetSlug, req.code);

        req.status = "approved";
        req.reviewedAt = Date.now();
        req.boundCount = bound;
        req.boundRecords = boundList;
        req.msg = String(body.msg ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100);
        await saveClaims(env, list);
        await appendAudit(env, { actor, action: "claim_approve", detail: `通过认领: 「${req.target}」→「${req.mainName}」(${maskCode(req.code)}) 绑定 ${bound} 条记录`, ip });
        return json({ ok: true, bound, msg: `已通过并绑定 ${bound} 条记录` });
    }

    return json({ ok: false, msg: "未知操作" }, 400);
}
