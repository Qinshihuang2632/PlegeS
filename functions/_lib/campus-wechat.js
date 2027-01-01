// Only sign relay pages on the configured production origin. Never expose
// the app secret, stable access token or JS ticket in the response.

let cached;
async function getTicket(appid, secret, db) {
    const now = Date.now();
    if (cached?.appid === appid && cached.expires > now) return cached.ticket;
    const row = await db
        .prepare("SELECT ticket,expires FROM campus_wechat WHERE appid=? AND expires>?")
        .bind(appid, now)
        .first();
    if (row) {
        cached = { appid, ...row };
        return row.ticket;
    }
    const auth = await fetch("https://api.weixin.qq.com/cgi-bin/stable_token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({ grant_type: "client_credential", appid, secret, force_refresh: false }),
    });
    const token = await auth.json();
    if (!token.access_token) throw new Error("token");
    const response = await fetch(
        "https://api.weixin.qq.com/cgi-bin/ticket/getticket?type=jsapi&access_token=" +
            encodeURIComponent(token.access_token),
        { signal: AbortSignal.timeout(4500) },
    );
    const data = await response.json();
    if (!data.ticket || !(data.expires_in > 300)) throw new Error("ticket");
    const expires = now + (data.expires_in - 300) * 1000;
    await db
        .prepare("INSERT OR REPLACE INTO campus_wechat(appid,ticket,expires) VALUES(?,?,?)")
        .bind(appid, data.ticket, expires)
        .run();
    cached = { appid, ticket: data.ticket, expires };
    return data.ticket;
}

export async function wechatConfig(url, env, origin) {
    const { WECHAT_APP_ID: appId, WECHAT_APP_SECRET: secret, WECHAT_ORIGIN: site, CAMPUS_DB: db } = env;
    if (!appId || !secret || !db || !site || site !== origin || !site.startsWith("https://"))
        return { enabled: false };
    if (typeof url !== "string" || url.length > 2048 || !url.startsWith(site + "/campus/") || url.includes("#"))
        return { enabled: false };
    const parsed = new URL(url);
    const valid =
        parsed.pathname === "/campus/relay"
            ? /^[a-f0-9-]{36}$/.test(parsed.searchParams.get("room"))
            : /^\/campus\/(life|mark|desk|clash)$/.test(parsed.pathname) &&
              /^[a-f0-9]{12}$/.test(parsed.searchParams.get("challenge"));
    if (!valid) return { enabled: false };
    const ticket = await getTicket(appId, secret, db);
    const nonceStr = crypto.randomUUID().replaceAll("-", "");
    const timestamp = Math.floor(Date.now() / 1000);
    const input = "jsapi_ticket=" + ticket + "&noncestr=" + nonceStr + "&timestamp=" + timestamp + "&url=" + url;
    const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
    const signature = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
    return { enabled: true, appId, timestamp, nonceStr, signature };
}
