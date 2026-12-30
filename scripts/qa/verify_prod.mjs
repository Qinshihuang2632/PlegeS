/*
 * 生产环境线上验证 (verify_prod.mjs)
 * 用法: ADMIN_TOKEN=<生产令牌> node scripts/qa/verify_prod.mjs [BASE]
 * 默认 BASE = https://hua-liao-ge-xue.pages.dev
 * 覆盖: 页面/SPA 路由 200 / 构建资源无 404 / 用户 API 契约 /
 *       管理 API(登录→me→榜单只读→审计→会话列表→登出, 非破坏性)/ 中文 UTF-8
 * 注意:
 *   - 提交限频 60s/IP: 生产下本机 IP 恒定, 脚本最多提交 1 次成绩(所有检查合并在一条记录上)
 *   - 非破坏性(v2.1.7): 全程不清榜, 收尾只删除本脚本提交的测试条目(按唯一昵称精确匹配),
 *     真实玩家数据零改动; 可连续重跑
 *   - ADMIN_TOKEN 必须经环境变量传入, 绝不硬编码进 git; 缺失则拒绝执行
 */
const BASE = process.argv[2] || "https://hua-liao-ge-xue.pages.dev";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
if (!ADMIN_TOKEN) {
    console.error("缺少生产管理员令牌: 请用 ADMIN_TOKEN=<令牌> node scripts/qa/verify_prod.mjs 运行");
    process.exit(1);
}
const TEST_NAME = "氦氖氩氪氙氡";   // 本脚本专用测试昵称(收尾时按此精确删除)
let pass = 0, fail = 0;
const fails = [];
function check(name, cond, detail = "") {
    if (cond) { pass++; console.log(`  ✓ ${name}`); }
    else { fail++; fails.push(`${name} ${detail}`); console.log(`  ✗ ${name} ${detail}`); }
}

async function get(path) {
    const r = await fetch(BASE + path);
    return { status: r.status, headers: r.headers, text: await r.text() };
}
async function api(path, method = "GET", body, headers = {}) {
    const r = await fetch(BASE + path, body ? {
        method, headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
    } : { method, headers });
    let data = null, txt = await r.text();
    try { data = JSON.parse(txt); } catch { /* 非 JSON */ }
    return { status: r.status, data, txt, headers: r.headers };
}

/* ---------- 管理会话(登录一次, 全程复用) ---------- */
console.log(`\n== 管理登录 (${BASE}) ==`);
const login = await api("/admin/api/auth", "POST", { token: ADMIN_TOKEN });
check("POST /admin/api/auth 登录 → 200", login.status === 200 && login.data?.ok === true, `(实际 ${login.status})`);
// 注意: Node fetch 默认屏蔽 Set-Cookie 响应头, 须用 getSetCookie() 读取
const setCookies = login.headers?.getSetCookie ? login.headers.getSetCookie() : [];
const cookie = (setCookies[0] || "").split(";")[0];
check("登录下发会话 Cookie", cookie.startsWith("hlgx_admin="), (setCookies[0] || "").slice(0, 40));

const adminGet = (path) => api(path, "GET", undefined, { cookie });
const me = await adminGet("/admin/api/auth");
check("GET /admin/api/auth me → 200", me.status === 200 && me.data?.actor === "admin", `(实际 ${me.status})`);

console.log("\n== 页面与静态资源 ==");
{
    for (const p of ["/", "/hlgx/hua", "/hlgx/rank", "/admin/login"]) {
        const r = await get(p);
        check(`GET ${p} → 200`, r.status === 200, `(实际 ${r.status})`);
    }
    const root = await get("/");
    const asset = (root.text.match(/\/assets\/[^"]+\.js/) || [])[0];
    const r = await get(asset || "/assets/missing");
    check(`GET ${asset} → 200 (构建资源)`, asset && r.status === 200, `(实际 ${r.status})`);
    const r404 = await get("/hlgx/no-such-page");
    check("不存在页面 → 404", r404.status === 404, `(实际 ${r404.status})`);
    const rApi404 = await get("/hlgx/api/rankx");
    check("未知 API 路径 → 404", rApi404.status === 404, `(实际 ${rApi404.status})`);
}

console.log("\n== API: GET 榜单(含迁移数据) ==");
{
    const r = await api("/hlgx/api/rank?mode=easy");
    check("GET rank?mode=easy → 200", r.status === 200, `(实际 ${r.status})`);
    check("响应 mode=easy", r.data?.mode === "easy");
    check("迁移数据存在: 帅帅 hp3 time131 tools0", r.data?.rank?.some(e => e.name === "帅帅" && e.hp === 3 && e.time === 131 && e.tools === 0));
    const shuai = r.data?.rank?.find(e => e.name === "帅帅");
    check("date 原样保留 2026-08-09 12:37", shuai?.date === "2026-08-09 12:37", `(实际 ${shuai?.date})`);
    const rn = await api("/hlgx/api/rank");
    check("GET rank 默认 → normal", rn.data?.mode === "normal");
    const rx = await api("/hlgx/api/rank?mode=xx");
    check("GET rank?mode=xx 非法 → 回落 normal", rx.data?.mode === "normal");
}

console.log("\n== API: 同名放开(v2.1.6) ==");
{
    const n1 = await api("/hlgx/api/name/exists?name=" + encodeURIComponent("帅帅"));
    check("exists 接口已移除 → 404", n1.status === 404, `(实际 ${n1.status})`);
    const s1 = await api("/hlgx/api/name/suggest?name=" + encodeURIComponent("帅帅"));
    check("suggest 接口已移除 → 404", s1.status === 404, `(实际 ${s1.status})`);
}

console.log("\n== API: POST 提交(限频下仅 1 条, 合并检查) ==");
{
    // v2.8.0 防刷榜: 先验证「无令牌裸提交」被拒(本漏洞的回归验证), 会占用 60s 提交配额
    const bare = await api("/hlgx/api/rank", "POST", { mode: "easy", name: "无令牌", hp: 3, time: 30, tools: 0 });
    check("无令牌提交 → 400 拒绝(刷榜漏洞已堵)", bare.status === 400 && bare.data?.ok === false, `(实际 ${bare.status} ${bare.data?.msg || ""})`);
    // 申领一次性会话令牌(开局凭证), 等待 65s 跨过提交限频窗口
    const S = await api("/hlgx/api/session", "POST", { mode: "easy" });
    check("POST /hlgx/api/session 申领令牌 → 200 + 48位hex", S.status === 200 && /^[0-9a-f]{48}$/.test(S.data?.token || ""), `(实际 ${S.status})`);
    console.log("  … 等待 65s(跨过 60s 提交限频窗口, 同时满足服务端计时 ≥ 上报用时-10s)");
    await new Promise((r) => setTimeout(r, 65_000));
    const P = await api("/hlgx/api/rank", "POST", { mode: "easy", name: TEST_NAME, hp: 99, time: 15, tools: -3, clears: 8, version: "v2.2.0-test", platform: "desktop", token: S.data?.token });
    check("POST → 200 ok:true", P.status === 200 && P.data?.ok === true, `(实际 ${P.status} ${P.data?.msg || ""})`);
    const f = (P.data?.rank || []).find(e => e.name === TEST_NAME);
    check("中文昵称 UTF-8 + clamp(hp99→3, tools-3→0)", f?.hp === 3 && f?.time === 15 && f?.tools === 0, `(实际 ${JSON.stringify(f)})`);
    check("clears/version 记录(消除组数/通关版本)", f?.clears === 8 && f?.version === "v2.2.0-test", `(实际 ${JSON.stringify(f)})`);
    check("date 格式 YYYY-MM-DD HH:MM", typeof f?.date === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(f.date), `(实际 ${f?.date})`);
    const P2 = await api("/hlgx/api/rank", "POST", { mode: "easy", name: "重复提交", hp: 1, time: 1, tools: 0 });
    check("限频: 同 IP 60 秒内再次提交 → 429", P2.status === 429, `(实际 ${P2.status})`);
    const Pd = await api("/hlgx/api/rank?mode=easy&platform=desktop");
    check("GET platform=desktop 含帅帅(历史条目归端游)", Pd.data?.rank?.some(e => e.name === "帅帅"), "");
}

console.log("\n== 管理 API(只读 + 非破坏性) ==");
{
    const list = await adminGet("/admin/api/rank?mode=easy");
    check("管理榜单 easy → 200 含 key", list.status === 200 && Array.isArray(list.data?.rank) && typeof list.data?.rank?.[0]?.key === "number", `(实际 ${list.status})`);
    const q = await adminGet("/admin/api/rank?mode=easy&q=" + encodeURIComponent("帅帅"));
    check("管理榜单 搜索帅帅 → 命中", q.status === 200 && q.data?.rank?.some(e => e.name === "帅帅"), "");
    const logs = await adminGet("/admin/api/logs?limit=20");
    const acts = (logs.data?.entries || []).map(e => e.action);
    check("审计日志 → 200 且含 login_success", logs.status === 200 && acts.includes("login_success"), `(实际 ${logs.status})`);
    const sessions = await adminGet("/admin/api/sessions");
    check("会话列表 → 200 ≥1", sessions.status === 200 && sessions.data?.sessions?.length >= 1, `(实际 ${sessions.status})`);
    const unauth = await api("/admin/api/rank?mode=easy");
    check("未登录访问管理 API → 401", unauth.status === 401, `(实际 ${unauth.status})`);
}

// 收尾(非破坏性): 只删除本脚本自己提交的测试条目, 绝不触碰真实玩家数据
// v2.1.7 修复: 旧版「清空全部 → 人工恢复」曾导致玩家记录丢失;
// 现在脚本全程不调用清榜 API, 删除按唯一测试昵称精确匹配, 并断言真实数据原样保留
console.log("\n== 收尾: 清理测试痕迹(单条删除, 不清榜) ==");
{
    const list = await adminGet("/admin/api/rank?mode=easy");
    const mine = (list.data?.rank || []).find(e => e.name === TEST_NAME);
    if (mine && typeof mine.key === "number") {
        const del = await api(`/admin/api/rank?mode=easy&key=${mine.key}`, "DELETE", undefined, { cookie });
        check("删除本脚本测试条目 → ok", del.data?.ok === true, JSON.stringify(del.data));
    } else {
        check("测试条目已不存在(无需清理)", true, "");
    }
    const after = await api("/hlgx/api/rank?mode=easy");
    const names = (after.data?.rank || []).map(e => e.name);
    check("测试痕迹已清除(榜单无 " + TEST_NAME + ")", !names.includes(TEST_NAME), JSON.stringify(after.data?.rank));
    check("真实数据保留: 帅帅 hp3 time131 仍在榜", after.data?.rank?.some(e => e.name === "帅帅" && e.hp === 3 && e.time === 131 && e.tools === 0), JSON.stringify(after.data?.rank));
    const logout = await api("/admin/api/auth", "DELETE", undefined, { cookie });
    check("登出 → 200", logout.status === 200, `(实际 ${logout.status})`);
}

console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
if (fail > 0) { console.log("失败项:\n" + fails.map(f => "  - " + f).join("\n")); process.exit(1); }
console.log("\n✓ 验证通过: 未清空任何榜单, 玩家数据未被改动(测试痕迹已按条目删除)");
