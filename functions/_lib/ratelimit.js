/*
 * 化了个学 · KV 计数限频 (Pages Functions 内部模块)
 * =================================================
 * 基于 KV 的滑动窗口计数, 供两处使用:
 *   - 管理登录锁定: 每 IP 连续失败 5 次 → 锁 15 分钟
 *   - 榜单提交限频: 短窗口一律用 windowRate(窗口可 <60s); countIncr 只用于 ≥60s 的窗口
 */

/* 自增并返回新值(带 TTL, 窗口滑动)
 * ⚠ ttlSeconds 必须 ≥ 60: Cloudflare KV 的 expirationTtl 最小 60s, 传更小值会抛 400 → 接口 500。
 *   需要 <60s 的短窗口(如榜单提交 3s 防连点)请用下面的 windowRate(), 它会自己把 KV TTL 钳到 60s。 */
export async function countIncr(env, key, ttlSeconds, max) {
    const raw = await env.RANKINGS.get(key);
    let n = 0;
    try { n = Number.parseInt(raw, 10) || 0; } catch { n = 0; }
    n++;
    await env.RANKINGS.put(key, String(n), { expirationTtl: ttlSeconds });
    return Math.min(n, max + 1);   // 封顶, 防止计数无限增长
}

/* 时间窗口限频(v2.9.5): 窗口可小于 60s —— KV 记录 {n, ts}(末次时间戳),
   窗口内计数超限则拒绝, 窗口过期自动重置; KV TTL 仍用下限 60s(过期兜底清理) */
export async function windowRate(env, key, windowSec, max) {
    const key2 = `${key}:w`;
    const raw = await env.RANKINGS.get(key2);
    let rec = null;
    try { rec = raw ? JSON.parse(raw) : null; } catch { rec = null; }
    const now = Date.now();
    const inWindow = rec && typeof rec.ts === "number" && now - rec.ts < windowSec * 1000;
    if (inWindow && rec.n >= max) return max + 1;
    const n = inWindow ? rec.n + 1 : 1;
    await env.RANKINGS.put(key2, JSON.stringify({ n, ts: now }), { expirationTtl: Math.max(60, windowSec) });
    return n;
}

export async function countGet(env, key) {
    const raw = await env.RANKINGS.get(key);
    const n = Number.parseInt(raw || "0", 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
}

export async function countReset(env, key) {
    await env.RANKINGS.delete(key);
}

/* 客户端 IP(cf-connecting-ip 优先, 本地无 CDN 时回退 x-forwarded-for) */
export function clientIp(request) {
    const cf = request.headers.get("cf-connecting-ip");
    if (cf) return cf;
    const xff = request.headers.get("x-forwarded-for");
    if (xff) return xff.split(",")[0].trim();
    return "unknown";
}
