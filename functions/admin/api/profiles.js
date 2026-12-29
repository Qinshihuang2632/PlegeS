/*
 * p了个s · 昵称绑定管理 API(需管理会话)  [第 4 期]
 * 路由: /admin/api/profiles
 *   GET  → { ok, bindings:[{name, code(掩码), hasProfile}] }   所有昵称→个人ID 绑定
 *   POST {action:"unbind", name}          解除昵称绑定(昵称释放, 档案里 name 清掉)
 *   POST {action:"rebind", name, code}    人工改绑: 把昵称判给另一个个人 ID(先解除原绑定)
 * 用途: 老昵称认领是「先到先得 + 后台可撤销」的弱认领, 出现冒领/争议时管理员在此仲裁。
 * 所有绑定变更写审计日志。
 */
import { json } from "../../_lib/ranklib.js";
import { verifySession, unauthorized, csrfGuard } from "../../_lib/auth.js";
import { clientIp } from "../../_lib/ratelimit.js";
import { appendAudit } from "../../_lib/audit.js";

const PREFIX = "pname:";
const normCode = (raw) => {
    const s = String(raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (s.length !== 12) return "";
    return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
};
const maskCode = (c) => `${c.slice(0, 4)}-••••-${c.slice(8, 12)}`;

async function listBindings(env) {
    const listed = await env.RANKINGS.list({ prefix: PREFIX });
    const out = [];
    for (const k of listed.keys ?? []) {
        const name = k.name.slice(PREFIX.length);
        const code = await env.RANKINGS.get(k.name);
        if (!code) continue;
        out.push({ name, code: normCode(code), hasProfile: !!(await env.RANKINGS.get("prof:" + normCode(code))) });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
}

export async function onRequestGet({ request, env }) {
    if (!(await verifySession(env, request))) return unauthorized();
    const bindings = await listBindings(env);
    return json({ ok: true, bindings: bindings.map((b) => ({ name: b.name, code: maskCode(b.code), hasProfile: b.hasProfile })) });
}

export async function onRequestPost({ request, env }) {
    const me = await verifySession(env, request);
    if (!me) return unauthorized();
    const csrf = csrfGuard(request);   // csrfGuard 通过时返回 null, 不通过时返回 403 响应(v2.9.34 修正: 之前误用 .ok 导致 500)
    if (csrf) return csrf;

    let body = {};
    try { body = await request.json(); } catch { /* ignore */ }
    const action = String(body.action ?? "");
    const name = String(body.name ?? "").normalize("NFKC").trim();
    const slug = name.toLowerCase();
    if (!name) return json({ ok: false, msg: "缺少昵称" }, 400);
    const ip = clientIp(request);

    if (action === "unbind") {
        const owner = await env.RANKINGS.get(PREFIX + slug);
        if (!owner) return json({ ok: false, msg: "该昵称没有绑定" }, 404);
        await env.RANKINGS.delete(PREFIX + slug);
        // 档案里清掉 name
        const code = normCode(owner);
        const raw = await env.RANKINGS.get("prof:" + code);
        if (raw) {
            try {
                const p = JSON.parse(raw);
                if (String(p.name ?? "").toLowerCase() === slug) {
                    p.name = "";
                    p.updatedAt = Date.now();
                    await env.RANKINGS.put("prof:" + code, JSON.stringify(p));
                }
            } catch { /* ignore */ }
        }
        await appendAudit(env, { actor: me.id || "admin", action: "pname_unbind", detail: `解除昵称「${name}」(${maskCode(code)})`, ip });
        return json({ ok: true, msg: `已解除「${name}」的绑定` });
    }

    if (action === "rebind") {
        const code = normCode(body.code);
        if (!code) return json({ ok: false, msg: "个人 ID 格式不正确" }, 400);
        const raw = await env.RANKINGS.get("prof:" + code);
        if (!raw) return json({ ok: false, msg: "找不到这个个人 ID" }, 404);
        const oldOwner = await env.RANKINGS.get(PREFIX + slug);
        if (oldOwner && normCode(oldOwner) !== code) {
            // 先解除旧绑定(旧档案 name 清掉)
            const oldRaw = await env.RANKINGS.get("prof:" + normCode(oldOwner));
            if (oldRaw) {
                try {
                    const p = JSON.parse(oldRaw);
                    if (String(p.name ?? "").toLowerCase() === slug) { p.name = ""; p.updatedAt = Date.now(); await env.RANKINGS.put("prof:" + normCode(oldOwner), JSON.stringify(p)); }
                } catch { /* ignore */ }
            }
        }
        // 新档案若有别的名字且已绑定别的 slug, 释放旧 slug
        try {
            const p = JSON.parse(raw);
            const prevSlug = String(p.name ?? "").toLowerCase();
            if (prevSlug && prevSlug !== slug) {
                const prevKey = PREFIX + prevSlug;
                if ((await env.RANKINGS.get(prevKey)) === code) await env.RANKINGS.delete(prevKey);
            }
            p.name = name;
            p.updatedAt = Date.now();
            await env.RANKINGS.put("prof:" + code, JSON.stringify(p));
        } catch { /* ignore */ }
        await env.RANKINGS.put(PREFIX + slug, code);
        await appendAudit(env, { actor: me.id || "admin", action: "pname_rebind", detail: `昵称「${name}」改绑到 ${maskCode(code)}`, ip });
        return json({ ok: true, msg: `已把「${name}」绑定到 ${maskCode(code)}` });
    }

    return json({ ok: false, msg: "未知操作" }, 400);
}
