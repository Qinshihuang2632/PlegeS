/*
 * 化了个学 · 本地端到端验证 (e2e_local.mjs)
 * 运行前提: 本地已启动 wrangler pages dev (见 package.json "dev:pages")
 *   npm run dev:pages
 * 然后: node scripts/qa/e2e_local.mjs [baseUrl]
 * 验证: 静态页面 / SPA 路由 / 构建资源 / 用户 API 契约(含限频)/
 *       管理 API 全流程(登录→榜单管理→审计→会话→登出)/ 404 行为 / 中文 UTF-8。
 * 任一项失败退出码 1。
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** 本地管理员令牌: 优先环境变量 ADMIN_TOKEN_LOCAL, 其次读本地 .dev.vars(不入 git, 不再硬编码) */
function devVar(name) {
    try {
        const line = readFileSync(resolve(process.cwd(), ".dev.vars"), "utf8").split(/\r?\n/).find((l) => l.startsWith(name + "="));
        return line ? line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") : "";
    } catch { return ""; }
}
const BASE = process.argv[2] || "http://127.0.0.1:8799";

const results = [];
function check(name, pass, detail = "") {
    results.push({ name, pass: !!pass, detail: pass ? "" : detail });
}

async function get(path) {
    const res = await fetch(BASE + path);
    return { status: res.status, text: await res.text() };
}
/* HTTP 层请求: body 为对象时序列化 JSON; headers 可覆盖(如 X-Forwarded-For 模拟不同玩家) */
async function send(path, method, body, headers = {}) {
    const res = await fetch(BASE + path, {
        method,
        headers: body ? { "Content-Type": "application/json", ...headers } : headers,
        body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch { /* 非 JSON */ }
    return { status: res.status, data, setCookie: res.headers.get("set-cookie") };
}
/* 独立 IP 提交(避免触发 60s 提交限频; 本地 KV 持久化, 每次运行用时间戳保证全新 IP)
   v2.1.6: 同名昵称已放开, 不再需要唯一化避同名限频
   v2.8.0: 提交需携带开局令牌, 且服务端实际计时须 ≥ 上报用时-10s(防不玩游戏刷榜),
           故 helper 申领令牌后按上报用时补等待(模拟真实游戏时长) */
const RUN = Date.now();
const RUN_NAME = "帅帅" + String(RUN % 100000);
let ipn = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function issueToken(ip, mode = "easy") {
    const s = await send("/hlgx/api/session", "POST", { mode }, { "X-Forwarded-For": ip });
    return s.data?.token || "";
}
async function postRankWithIp(body, ip) {
    const token = await issueToken(ip, body.mode);
    const secs = Math.max(0, Number.parseInt(body.time, 10) || 0);
    if (secs >= 10) await sleep((secs - 9) * 1000);   // 满足服务端计时校验(容忍 10s)
    return send("/hlgx/api/rank", "POST", { ...body, token }, { "X-Forwarded-For": ip });
}
const postRank = (body) => postRankWithIp(body, `e2e-${RUN}-${++ipn}`);
const postRankSameIp = (body) => postRankWithIp(body, `e2e-${RUN}-same`);

/* ---------- 1. 静态页面 + SPA 路由 ---------- */
let r = await get("/");
check("页面 / 返回 200", r.status === 200, "status " + r.status);
check("页面 / 为 React 大厅(root 挂载点)", r.text.includes("id=\"root\"") && r.text.includes("/assets/"), "");

r = await get("/hlgx/hua");
check("页面 /hlgx/hua 返回 200 (SPA 路由)", r.status === 200, "status " + r.status);

r = await get("/hlgx/rank");
check("页面 /hlgx/rank 返回 200 (SPA 路由)", r.status === 200, "status " + r.status);

r = await get("/admin/dashboard");
check("页面 /admin/dashboard 返回 200 (管理 SPA 路由)", r.status === 200, "status " + r.status);

// 构建产物资源(从 index.html 提取真实文件名)
const asset = (r.text.match(/\/assets\/[^"]+\.js/) || [])[0];
r = await get(asset || "/assets/missing");
check("构建资源 " + (asset || "") + " 无 404", r.status === 200, "status " + r.status);

r = await get("/不存在的页面xyz");
check("不存在的静态页 → 404", r.status === 404, "status " + r.status);

/* ---------- 2. API: GET rank ---------- */
r = await get("/hlgx/api/rank?mode=easy");
check("GET rank 200 + 契约", r.status === 200 && r.text.includes('"mode":"easy"') && r.text.includes('"rank"'), r.text.slice(0, 120));

r = await get("/hlgx/api/rank?mode=乱写");
check("GET rank 非法mode回退normal", r.status === 200 && r.text.includes('"mode":"normal"'), r.text.slice(0, 120));

/* ---------- 3. API: POST rank (中文昵称 UTF-8 + 限频) ----------
   v2.8.0: 本节因防刷榜计时校验会按上报用时补等待; v2.9.18 起限频窗口 3 秒, 用例用 25 秒通关(等待 16 秒) */
// 无令牌裸提交 → 400(刷榜漏洞回归验证; 用一次性 IP 不影响后续限频用例)
let p = await send("/hlgx/api/rank", "POST", { mode: "easy", name: "裸奔", hp: 3, time: 30, tools: 0 }, { "X-Forwarded-For": `e2e-${RUN}-bare` });
check("无令牌提交 → 400 拒绝", p.status === 400 && p.data.ok === false, "status " + p.status + " " + JSON.stringify(p.data));

p = await postRank({ mode: "easy", name: RUN_NAME, hp: 3, time: 25, tools: 0, clears: 17, version: "v2.2.0" });
check("POST rank 200 + ok:true", p.status === 200 && p.data.ok === true, JSON.stringify(p.data).slice(0, 200));
check("POST 中文昵称正确返回(UTF-8)", p.data.rank && p.data.rank[0].name === RUN_NAME, JSON.stringify(p.data.rank && p.data.rank[0]));
check("POST date 格式正确", /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(p.data.rank[0].date || ""), p.data.rank[0].date);
check("POST clears/version 记录(消除组数/通关版本)", p.data.rank && p.data.rank[0].clears === 17 && p.data.rank[0].version === "v2.2.0", JSON.stringify(p.data.rank && p.data.rank[0]));

p = await postRank({ mode: "easy", name: "", hp: 1, time: 1, tools: 0 });
check("POST 空昵称 → 400", p.status === 400 && p.data.msg === "缺少昵称", "status " + p.status + " " + JSON.stringify(p.data));

p = await postRankSameIp({ mode: "easy", name: "同IP" + (RUN % 1000), hp: 1, time: 20, tools: 0 });
check("限频: 同IP第1次提交成功", p.status === 200, "status " + p.status + " " + JSON.stringify(p.data));
// 限频校验在令牌校验之前, 故直接裸提交即可(不经 helper 的计时等待, 才处于 3 秒窗口内)
p = await send("/hlgx/api/rank", "POST", { mode: "easy", name: "同IP" + (RUN % 1000) + "b", hp: 1, time: 21, tools: 0 }, { "X-Forwarded-For": `e2e-${RUN}-same` });
check("限频: 同IP 3秒内第2次 → 429", p.status === 429 && p.data.msg === "提交过于频繁,请稍后再试", "status " + p.status + " " + JSON.stringify(p.data));

p = await postRank({ mode: "easy", name: "秒杀", hp: 3, time: 2, tools: 0 });
check("时间过短(2秒) → 400 成绩无效", p.status === 400 && p.data.msg === "成绩无效:用时过短", "status " + p.status + " " + JSON.stringify(p.data));

p = await postRank({ mode: "easy", name: "<script>", hp: 3, time: 30, tools: 0 });
check("昵称含 < > → 400 非法字符", p.status === 400 && p.data.msg === "昵称包含非法字符", "status " + p.status + " " + JSON.stringify(p.data));

p = await postRank({ mode: "easy", name: "傻逼", hp: 3, time: 30, tools: 0 });
check("昵称含违禁词 → 400", p.status === 400 && p.data.msg === "昵称包含违禁词,请更换", "status " + p.status + " " + JSON.stringify(p.data));

p = await postRank({ mode: "easy", name: "一二三四五六七八九十十一", hp: 3, time: 30, tools: 0 });
check("昵称超 10 字 → 400", p.status === 400 && p.data.msg === "昵称不能超过 10 个字", "status " + p.status + " " + JSON.stringify(p.data));

/* ---------- 4. API: 同名昵称放开(不再查重/加序列号) ---------- */
r = await get("/hlgx/api/name/exists?name=" + encodeURIComponent(RUN_NAME));
check("exists 接口已移除 → 404", r.status === 404, r.status + " " + r.text.slice(0, 80));
r = await get("/hlgx/api/name/suggest?name=" + encodeURIComponent(RUN_NAME));
check("suggest 接口已移除 → 404", r.status === 404, r.status + " " + r.text.slice(0, 80));

const DUP_NAME = "同名" + (RUN % 10000);   // 带轮次戳的同名(测同名放开, 且不跨轮累积)
await postRank({ mode: "easy", name: DUP_NAME, hp: 3, time: 25, tools: 0 });
r = await postRank({ mode: "easy", name: DUP_NAME, hp: 3, time: 26, tools: 0 });
check("同名昵称可重复提交, 榜单保留两条", r.status === 200 && r.data.ok === true && r.data.rank.filter((e) => e.name === DUP_NAME).length === 2, JSON.stringify(r.data).slice(0, 160));

/* ---------- 4.5 API: 平台分离(手游/端游) ---------- */
const DUAN = "端游" + (RUN % 1000), SHOU = "手游" + (RUN % 1000);
await postRank({ mode: "easy", name: DUAN, hp: 3, time: 30, tools: 0, platform: "desktop" });
await postRank({ mode: "easy", name: SHOU, hp: 3, time: 31, tools: 0, platform: "mobile" });
r = await get("/hlgx/api/rank?mode=easy&platform=mobile");
check("GET platform=mobile 过滤", r.status === 200 && r.text.includes('"platform":"mobile"') && r.text.includes(SHOU) && !r.text.includes(DUAN), r.text.slice(0, 200));
r = await get("/hlgx/api/rank?mode=easy&platform=desktop");
check("GET platform=desktop 过滤", r.status === 200 && r.text.includes('"platform":"desktop"') && r.text.includes(DUAN) && !r.text.includes(SHOU), r.text.slice(0, 200));

/* ---------- 5. 用户 API 不再提供 DELETE ---------- */
p = await send("/hlgx/api/rank?mode=easy", "DELETE");
check("用户 API DELETE → 404 接口不存在", p.status === 404 && p.data.msg === "接口不存在", "status " + p.status + " " + JSON.stringify(p.data));

/* ---------- 6. 管理 API 全流程 ---------- */
const ADMIN_TOKEN = process.env.ADMIN_TOKEN_LOCAL || devVar("ADMIN_TOKEN");
if (!ADMIN_TOKEN) { console.error("缺少本地管理员令牌: 请在 .dev.vars 中配置 ADMIN_TOKEN 或设置环境变量 ADMIN_TOKEN_LOCAL"); process.exit(1); }

// 6.1 登录
p = await send("/admin/api/auth", "POST", { token: "wrong" }, { "X-Forwarded-For": "e2e-admin-wrong-" + RUN });
check("管理登录 错令牌 → 401", p.status === 401, "status " + p.status);
p = await send("/admin/api/auth", "POST", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "e2e-admin-" + RUN });
const cookie = (p.setCookie || "").split(";")[0];
check("管理登录 正确令牌 → 200 + Cookie", p.status === 200 && p.data.ok === true && cookie.startsWith("hlgx_admin="), p.setCookie || "");

// 6.2 me / 未登录拒绝
p = await send("/admin/api/auth", "GET", null, { cookie });
check("me 已登录 → 200", p.status === 200 && p.data.actor === "admin", JSON.stringify(p.data));
p = await send("/admin/api/rank?mode=easy", "GET");
check("管理榜单 未登录 → 401", p.status === 401, "status " + p.status);

// 6.3 榜单管理: 查看 → 单条删除 → 清空(全部留审计)
p = await send("/admin/api/rank?mode=easy", "GET", null, { cookie });
const entry = (p.data?.rank || []).find((e) => e.name === RUN_NAME);
check("管理榜单 含刚才提交的记录(" + RUN_NAME + ")", !!entry, JSON.stringify(p.data?.rank));
if (!entry) { console.error("未在管理榜单找到刚提交的记录, 无法继续管理端删除用例"); process.exit(1); }
p = await send("/admin/api/rank?mode=easy&key=" + entry.key, "DELETE", null, { cookie });
check("单条删除 → 200", p.status === 200 && p.data.ok === true, JSON.stringify(p.data));
p = await send("/admin/api/rank?mode=easy", "DELETE", null, { cookie });
check("清空 easy → 200", p.status === 200 && p.data.ok === true, JSON.stringify(p.data));

// 6.4 审计日志: 登录/删除/清空可见
p = await send("/admin/api/logs?limit=20", "GET", null, { cookie });
const acts = (p.data?.entries || []).map((e) => e.action);
check("审计日志 含 login_success/rank_delete_one/rank_clear_mode",
      ["login_success", "rank_delete_one", "rank_clear_mode"].every((a) => acts.includes(a)), acts.join(","));

// 6.5 会话: 列表 → 强制下线自己 → 失效
p = await send("/admin/api/sessions", "GET", null, { cookie });
check("会话列表 ≥1", p.status === 200 && p.data.sessions.length >= 1, JSON.stringify(p.data));
const mySid = cookie.split("=")[1];
p = await send("/admin/api/sessions?id=" + mySid, "DELETE", null, { cookie });
check("强制下线自己 → 200", p.status === 200 && p.data.ok === true, JSON.stringify(p.data));
p = await send("/admin/api/auth", "GET", null, { cookie });
check("下线后 me → 401", p.status === 401, "status " + p.status);

/* ---------- 7. 404 行为 ---------- */
r = await get("/hlgx/api/rankx");
check("未知 API 路径 → 404", r.status === 404, "status " + r.status);

/* ---------- 汇总 ---------- */
console.log("========== 本地 E2E 验证结果 ==========");
results.forEach((x) => console.log((x.pass ? "✓ " : "✗ ") + x.name + (x.pass ? "" : "  ← " + x.detail)));
const failed = results.filter((x) => !x.pass);
if (failed.length) { console.error(`\n共 ${failed.length} 项失败!`); process.exit(1); }
console.log(`\n全部 ${results.length} 项通过 ✓ 本地 Pages 环境工作正常`);
