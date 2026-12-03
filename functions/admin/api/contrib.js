/*
 * p了个s · 管理后台「玩家笔迹贡献」API (全部需管理会话)
 * 数据来源: 玩家在结算页自愿勾选后提交的手写笔迹(见 functions/clgz/api/strokes.js)
 *   GET    /admin/api/contrib                    → { shards:[{key,count}], totals:{named,anon} }
 *   GET    /admin/api/contrib?shard=<key>        → 该分片全部记录(JSONL 由前端拼接下载)
 *   DELETE /admin/api/contrib?shard=<key>        → 删除该分片(写审计)
 * 隐私: 服务端不存 IP; 导出内容里也没有 IP/UA/时间戳(只有 日期分组 + writer 代号 + 笔迹)
 */
import { json } from "../../_lib/ranklib.js";
import { verifySession, unauthorized, csrfGuard } from "../../_lib/auth.js";
import { clientIp } from "../../_lib/ratelimit.js";
import { appendAudit } from "../../_lib/audit.js";

const SHARD_PREFIX = "clgz_contrib:";
const META_KEYS = ["clgz_contrib:totals", "clgz_contrib:cur"];

export async function onRequestGet({ request, env }) {
    if (!(await verifySession(env, request))) return unauthorized();
    const url = new URL(request.url);
    const shard = url.searchParams.get("shard");

    if (shard) {
        if (!shard.startsWith(SHARD_PREFIX) || shard.includes("..")) {
            return json({ ok: false, msg: "参数错误" }, 400);
        }
        const raw = await env.RANKINGS.get(shard);
        let list = [];
        try { list = raw ? JSON.parse(raw) : []; } catch { list = []; }
        return json({ ok: true, shard, total: Array.isArray(list) ? list.length : 0, records: Array.isArray(list) ? list : [] });
    }

    const listed = await env.RANKINGS.list({ prefix: SHARD_PREFIX });
    const shards = [];
    for (const k of listed.keys ?? []) {
        if (META_KEYS.includes(k.name)) continue;
        const raw = await env.RANKINGS.get(k.name);
        let n = 0;
        try {
            const arr = JSON.parse(raw || "[]");
            n = Array.isArray(arr) ? arr.length : 0;
        } catch { n = 0; }
        shards.push({ key: k.name, count: n });
    }
    shards.sort((a, b) => (a.key < b.key ? -1 : 1));

    const t = await env.RANKINGS.get("clgz_contrib:totals");
    let totals = { named: [], anon: 0 };
    try {
        const v = JSON.parse(t || "{}");
        totals = {
            named: v && typeof v.named === "object" && v.named
                ? Object.entries(v.named).map(([name, n]) => ({ name, n: Number(n) || 0 })).sort((x, y) => y.n - x.n)
                : [],
            anon: Number(v?.anon) || 0,
        };
    } catch { /* 汇总损坏时按空处理, 不影响分片列表 */ }

    return json({ ok: true, shards, totals });
}

export async function onRequestDelete({ request, env }) {
    if (!(await verifySession(env, request))) return unauthorized();
    const csrf = csrfGuard(request);
    if (csrf) return csrf;

    const url = new URL(request.url);
    const shard = url.searchParams.get("shard") ?? "";
    if (!shard.startsWith(SHARD_PREFIX) || META_KEYS.includes(shard) || shard.includes("..")) {
        return json({ ok: false, msg: "参数错误" }, 400);
    }

    const raw = await env.RANKINGS.get(shard);
    let n = 0;
    try {
        const arr = JSON.parse(raw || "[]");
        n = Array.isArray(arr) ? arr.length : 0;
    } catch { n = 0; }

    await env.RANKINGS.delete(shard);
    await appendAudit(env, {
        actor: "admin",
        action: "clgz_contrib_clear",
        ip: clientIp(request),
        detail: `删除玩家笔迹分片 ${shard}(${n} 条)`,
    });
    return json({ ok: true, msg: `已删除 ${shard}(${n} 条)` });
}
