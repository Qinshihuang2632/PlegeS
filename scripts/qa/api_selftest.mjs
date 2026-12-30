/*
 * 化了个学 · Pages Functions API 契约自测 (api_selftest.mjs)
 * 运行: npm run test:api  (或 node scripts/qa/api_selftest.mjs)
 *
 * 用内存 KV mock 直接调用 functions/ 下的真实处理器, 验证:
 *   - 用户 API 契约(排序 / surpassed / clamp / 同名昵称放开)
 *   - v2.1.0 加固: 提交限频 429 / 昵称清洗 / 榜单上限 / 用户 API 不再有 DELETE
 *   - 管理 API: 登录鉴权与锁定 / 会话 / 榜单管理 / 审计日志 / 强制下线 / 审计环形上限
 * 任一项失败退出码 1。
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
/* v2.8.0: 仓库根目录按脚本位置推导(不再硬编码绝对路径, 换机器/换盘也能跑) */
const BASE = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "..") + "/").href;
const rankApi = await import(BASE + "functions/hlgx/api/rank.js");
const hlgxSession = await import(BASE + "functions/hlgx/api/session.js");
const gamesess = await import(BASE + "functions/_lib/gamesess.js");
const adminAuth = await import(BASE + "functions/admin/api/auth.js");
const adminRank = await import(BASE + "functions/admin/api/rank.js");
const adminLogs = await import(BASE + "functions/admin/api/logs.js");
const adminSessions = await import(BASE + "functions/admin/api/sessions.js");
const feedbackApi = await import(BASE + "functions/api/feedback.js");
const adminFeedback = await import(BASE + "functions/admin/api/feedback.js");
const auditLib = await import(BASE + "functions/_lib/audit.js");

/* ---------- 内存 KV mock ---------- */
const store = new Map();
const ADMIN_TOKEN = "test-admin-token-2026";   // 测试用管理员令牌
const env = {
    ADMIN_TOKEN,
    RANKINGS: {
        get: async (k) => (store.has(k) ? store.get(k) : null),
        put: async (k, v) => { store.set(k, v); },   // 忽略 expirationTtl(mock)
        delete: async (k) => { store.delete(k); },
        list: async ({ prefix }) => ({
            keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
        }),
    },
};
const reset = () => { store.clear(); };

/* ---------- request mock + 调用包装 ----------
 * 默认给每个请求独立的 X-Forwarded-For(模拟不同玩家 IP, 不触发提交限频);
 * 需要同 IP 的用例显式传 headers。 */
let ipCounter = 0;
const mockReq = (url, body, headers = {}) => {
    if (!headers["X-Forwarded-For"] && !headers["x-forwarded-for"] && !headers["cf-connecting-ip"]) {
        headers["X-Forwarded-For"] = "selftest-ip-" + (++ipCounter);
    }
    return {
        url,
        // HTTP 头大小写不敏感(与真实服务器行为一致)
        headers: {
            get: (h) => {
                const k = Object.keys(headers).find((key) => key.toLowerCase() === String(h).toLowerCase());
                return k ? headers[k] : null;
            },
        },
        json: async () => body,
        // 真实 Worker 的 Request 同时有 text()/json(); 笔迹贡献接口按原文读取以便限体积
        text: async () => (body === null || body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body)),
    };
};
async function call(fn, ...args) {
    const resp = await fn(...args);
    let data = null;
    try { data = await resp.json(); } catch { /* 非 JSON 响应 */ }
    return { data, status: resp.status, headers: resp.headers };
}

/* ---------- 断言工具 ---------- */
const results = [];
function check(name, pass, detail = "") {
    results.push({ name, pass: !!pass, detail: pass ? "" : detail });
}
const deepEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- v2.8.0 会话令牌测试基建 ----------
 * 排行榜提交须携带开局令牌, 且服务端实际经过时长 ≥ 上报用时。
 * 这里把全局 Date.now 前拨(timeShift)来模拟真实游戏时长, 测完归零。 */
const realNow = Date.now;
let timeShift = 0;
Date.now = () => realNow() + timeShift;

/** 通用: 带合法令牌提交成绩(game=游戏前缀, rankFn=榜单 POST, url, modes=合法难度, dfltMode=非法难度回退值) */
function makePost(rankFn, url, game, modes, dfltMode) {
    return async (body, headers = {}) => {
        const ip = headers["X-Forwarded-For"] || headers["x-forwarded-for"] || headers["cf-connecting-ip"] || ("selftest-ip-" + (++ipCounter));
        const h = { ...headers, "X-Forwarded-For": ip };
        const mode = modes.includes(body.mode) ? body.mode : dfltMode;
        const token = await gamesess.issueGameSession(env, game, mode, ip);
        const secs = Math.max(0, Number.parseInt(body.time, 10) || 0);
        timeShift = (secs + 30) * 1000;   // 模拟「玩了 secs+30 秒」再提交
        try {
            return await call(rankFn, { request: mockReq(url, { ...body, token }, h), env });
        } finally {
            timeShift = 0;
        }
    };
}
const post = makePost(rankApi.onRequestPost, "http://x/hlgx/api/rank", "hlgx", ["easy", "normal", "challenge", "extreme"], "normal");

/* ---------- 1. GET 查询 ---------- */
reset();
let r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank"), env });
check("GET 默认 mode=normal 且空榜", deepEq(r.data, { mode: "normal", platform: "all", rank: [] }), JSON.stringify(r.data));

r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
check("GET mode=easy", deepEq(r.data, { mode: "easy", platform: "all", rank: [] }), JSON.stringify(r.data));

r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=瞎写"), env });
check("GET 非法 mode 回退 normal", deepEq(r.data, { mode: "normal", platform: "all", rank: [] }), JSON.stringify(r.data));

/* ---------- 2. POST 校验与 clamp ---------- */
reset();
r = await post({ mode: "easy", name: "", hp: 3, time: 10, tools: 0 });
check("POST 空昵称 400 缺少昵称", r.status === 400 && r.data.msg === "缺少昵称", JSON.stringify(r.data));

reset();
r = await post({ mode: "easy", name: "帅帅", hp: 9, time: 10, tools: 100 });
check("POST hp>3→3, tools>9→9 (clamp)", r.data.ok === true && r.data.rank[0].hp === 3 && r.data.rank[0].tools === 9, JSON.stringify(r.data.rank));

reset();
r = await post({ mode: "easy", name: "帅帅", hp: -5, time: 30, tools: -1 });
check("POST hp负数→0, tools负数→0 (clamp)", r.data.rank[0].hp === 0 && r.data.rank[0].time === 30 && r.data.rank[0].tools === 0, JSON.stringify(r.data.rank[0]));
check("POST 条目含 date 且格式 YYYY-MM-DD HH:MM",
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(r.data.rank[0].date || ""), r.data.rank[0].date);

reset();
r = await post({ mode: "easy", name: "帅帅", hp: 3, time: -3, tools: 0 });
check("POST time 负数 → 400 成绩无效(防刷)", r.status === 400 && r.data.msg === "成绩无效:用时过短", JSON.stringify(r.data));

reset();
r = await post({ mode: "不存在的模式", name: "小可", hp: 2, time: 30, tools: 1 });
check("POST 非法 mode 存入 normal", r.data.rank[0] && r.data.rank[0].name === "小可", JSON.stringify(r.data));

/* ---------- 3. 排序规则 hp↓ → time↑ → tools↑ ---------- */
reset();
await post({ mode: "easy", name: "T200", hp: 3, time: 200, tools: 0 });
await post({ mode: "easy", name: "T100B", hp: 3, time: 100, tools: 3 });
await post({ mode: "easy", name: "H4", hp: 4, time: 50, tools: 5 });
await post({ mode: "easy", name: "T100A", hp: 3, time: 100, tools: 1 });
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
const order = r.data.rank.map((e) => e.name).join(",");
check("排序 hp↓→time↑→tools↑", order === "H4,T100A,T100B,T200", order);

/* ---------- 3.5 v2.2.0: 清除组数排序 + 版本记录 ---------- */
reset();
await post({ mode: "easy", name: "C0A", hp: 0, time: 300, tools: 0, clears: 20 });
await post({ mode: "easy", name: "C0B", hp: 0, time: 60, tools: 0, clears: 5 });
await post({ mode: "easy", name: "C0C", hp: 0, time: 120, tools: 0, clears: 20 });
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
check("0心排序: 同hp先比清除组数, 同组数比时间短", r.data.rank.map((e) => e.name).join(",") === "C0C,C0A,C0B", r.data.rank.map((e) => e.name).join(","));
reset();
await post({ mode: "easy", name: "SV", hp: 3, time: 30, tools: 0, clears: 99, version: "v2.2.0\nx" });
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
check("clears/version 存储: clears 超 easy 上限(18)夹取为 18, version 清洗控制字符",
      r.data.rank[0].clears === 18 && r.data.rank[0].version === "v2.2.0x", JSON.stringify(r.data.rank[0]));
reset();
r = await post({ mode: "easy", name: "CV", hp: 3, time: 30, tools: 0, clears: -5 });
check("clears 负数 → 0", r.data.rank[0].clears === 0, JSON.stringify(r.data.rank[0]));
reset();
await post({ mode: "easy", name: "慢者", hp: 0, time: 200, tools: 0, clears: 10 });
r = await post({ mode: "easy", name: "快者", hp: 0, time: 100, tools: 0, clears: 10 });
check("surpassed: 同0心同组数, 时间更短者超越慢者 → 1", r.data.surpassed === 1, "got " + r.data.surpassed);
r = await post({ mode: "easy", name: "少组", hp: 0, time: 50, tools: 0, clears: 8 });
check("surpassed: 同0心但组数更少 → 不超越 → 0", r.data.surpassed === 0, "got " + r.data.surpassed);

/* ---------- 3.6 v2.2.1: 0 心旧记录(无 clears 字段)按用时降序 ---------- */
reset();
store.set("easy", JSON.stringify([
    { name: "旧快", hp: 0, time: 30, tools: 0, date: "2026-08-09 00:00" },
    { name: "旧慢", hp: 0, time: 300, tools: 0, date: "2026-08-09 00:00" },
]));
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
check("0心无组数旧记录: 用时越长越靠前", r.data.rank.map((e) => e.name).join(",") === "旧慢,旧快", r.data.rank.map((e) => e.name).join(","));
reset();
store.set("easy", JSON.stringify([
    { name: "无数", hp: 0, time: 400, tools: 0, date: "2026-08-09 00:00" },
    { name: "有数", hp: 0, time: 100, tools: 0, clears: 3, date: "2026-08-09 00:00" },
]));
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
check("0心有组数记录排在无组数记录之前", r.data.rank.map((e) => e.name).join(",") === "有数,无数", r.data.rank.map((e) => e.name).join(","));

/* ---------- 4. surpassed 超越人数 (严格优于才计数) ---------- */
reset();
await post({ mode: "easy", name: "A", hp: 3, time: 100, tools: 0 });
await post({ mode: "easy", name: "B", hp: 3, time: 200, tools: 0 });
await post({ mode: "easy", name: "C", hp: 2, time: 50, tools: 5 });
r = await post({ mode: "easy", name: "D", hp: 3, time: 150, tools: 0 });
check("surpassed: D(3,150) 超越 B(3,200)与C(2,50) → 2", r.data.surpassed === 2, "got " + r.data.surpassed);
r = await post({ mode: "easy", name: "E", hp: 2, time: 50, tools: 5 });
check("surpassed: E 与C完全同分 → 0 (严格更优才计)", r.data.surpassed === 0, "got " + r.data.surpassed);
reset();
await post({ mode: "easy", name: "A", hp: 3, time: 100, tools: 0 });
r = await post({ mode: "easy", name: "F", hp: 3, time: 100, tools: 2 });
check("surpassed: 同hp同time但tools更大 → 不超越A → 0", r.data.surpassed === 0, "got " + r.data.surpassed);
reset();
await post({ mode: "easy", name: "A", hp: 3, time: 100, tools: 0 });
r = await post({ mode: "easy", name: "G", hp: 4, time: 15, tools: 0 });
check("surpassed: hp更高 → 超越A → 1", r.data.surpassed === 1, "got " + r.data.surpassed);

/* ---------- 5. 同名昵称放开(v2.1.6): 靠上榜时间区分玩家 ---------- */
reset();
await post({ mode: "normal", name: "小明", hp: 1, time: 30, tools: 2 });
r = await post({ mode: "easy", name: "小明", hp: 1, time: 31, tools: 2 });
check("同名第 2 次提交(另一难度)成功", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await post({ mode: "easy", name: "小明", hp: 1, time: 32, tools: 2 });
check("同名第 3 次提交(同难度)仍成功, 榜单保留两条", r.status === 200 && r.data.ok === true && r.data.rank.filter((e) => e.name === "小明").length === 2, JSON.stringify(r.data));

/* ---------- 7. v2.1.0 用户 API 加固 ---------- */
reset();
// 7.1 提交限频: 同 IP 60 秒内第 2 次 → 429
r = await post({ mode: "easy", name: "限频甲", hp: 3, time: 10, tools: 0 }, { "X-Forwarded-For": "rl-ip-1" });
check("限频: 第1次提交成功", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await post({ mode: "easy", name: "限频乙", hp: 3, time: 20, tools: 0 }, { "X-Forwarded-For": "rl-ip-1" });
check("限频: 同IP 60秒内第2次 → 429", r.status === 429 && r.data.msg === "提交过于频繁,请稍后再试", JSON.stringify(r.data));
r = await post({ mode: "easy", name: "限频丙", hp: 3, time: 30, tools: 0 }, { "X-Forwarded-For": "rl-ip-2" });
check("限频: 不同 IP 不受影响", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));

// 7.2 昵称清洗 + 字数 10 字限制 + 违禁词
reset();
r = await post({ mode: "easy", name: " 甲\u0007乙丙丁戊己庚  ", hp: 3, time: 10, tools: 0 });
const cleaned = r.data.rank[0].name;
check("昵称清洗: 去空格/控制字符(剩余 7 字)",
      cleaned === "甲乙丙丁戊己庚", JSON.stringify(cleaned));
r = await post({ mode: "easy", name: "一二三四五六七八九十十一", hp: 3, time: 10, tools: 0 });
check("昵称超 10 字 → 400 拒绝", r.status === 400 && r.data.msg === "昵称不能超过 10 个字", JSON.stringify(r.data));
r = await post({ mode: "easy", name: "傻逼", hp: 3, time: 10, tools: 0 });
check("昵称含违禁词 → 400 拒绝", r.status === 400 && r.data.msg === "昵称包含违禁词,请更换", JSON.stringify(r.data));
r = await post({ mode: "easy", name: "小明同学", hp: 3, time: 10, tools: 0 });
check("正常昵称(小明同学)不受影响", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));

// 7.3 榜单上限 200 条 → 拒绝
reset();
const full = [];
for (let i = 0; i < 200; i++) full.push({ name: "占位" + i, hp: 0, time: 0, tools: 0, date: "2026-08-09 00:00" });
store.set("easy", JSON.stringify(full));
r = await post({ mode: "easy", name: "新人", hp: 3, time: 10, tools: 0 });
check("榜单满 200 条 → 400 榜单已满", r.status === 400 && r.data.msg === "榜单已满", JSON.stringify(r.data));

// 7.4 成绩合理性: 用时过短 → 拒绝(防 1~2 秒假成绩)
reset();
r = await post({ mode: "easy", name: "秒杀", hp: 3, time: 5, tools: 0 });
check("时间过短(5秒) → 400 成绩无效", r.status === 400 && r.data.msg === "成绩无效:用时过短", JSON.stringify(r.data));

// 7.5 昵称注入字符过滤(< > 为脚本试探特征)
reset();
r = await post({ mode: "easy", name: "<script>", hp: 3, time: 30, tools: 0 });
check("昵称含 < > → 400 非法字符", r.status === 400 && r.data.msg === "昵称包含非法字符", JSON.stringify(r.data));

// 7.6 同名昵称放开: 同一昵称可多次提交(不再 24h 限 3 次)
reset();
for (let i = 0; i < 4; i++) {
    r = await post({ mode: "easy", name: "刷子", hp: 1, time: 30 + i, tools: 0 });
}
check("同名连续 4 次提交全部成功(放开同名)", r.status === 200 && r.data.ok === true && r.data.rank.filter((e) => e.name === "刷子").length === 4, JSON.stringify(r.data));

// 7.4 用户 API 已移除 DELETE(管理功能收归管理端)
reset();
check("用户 API 不再导出 onRequestDelete", typeof rankApi.onRequestDelete === "undefined", "");

/* ---------- 7.8 v2.8.0 防刷榜: 游戏会话令牌 ---------- */
reset();
// 无令牌直接构造成绩(漏洞报告的攻击方式) → 400
r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "easy", name: "裸奔刷榜", hp: 3, time: 30, tools: 0, clears: 9999 }), env });
check("无令牌提交 → 400 拒绝", r.status === 400 && !r.data.ok, JSON.stringify(r.data));
// 伪造令牌(格式合法但不存在) → 400
r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "easy", name: "伪造令牌", hp: 3, time: 30, tools: 0, token: "0".repeat(48) }), env });
check("伪造令牌 → 400 拒绝", r.status === 400 && !r.data.ok, JSON.stringify(r.data));
// 令牌一次性: 首次成功, 复用 → 400
{
    const tk = await gamesess.issueGameSession(env, "hlgx", "easy", "reuse-ip");
    timeShift = 120_000;
    r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "easy", name: "首发", hp: 3, time: 60, tools: 0, token: tk }, { "X-Forwarded-For": "reuse-ip" }), env });
    check("令牌首次提交 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
    store.delete("rank:rl:reuse-ip");   // 绕过 60s 提交限频(限频在令牌校验之前, 单独测过), 专测令牌一次性
    r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "easy", name: "复用", hp: 3, time: 60, tools: 0, token: tk }, { "X-Forwarded-For": "reuse-ip" }), env });
    check("令牌重复使用 → 400 拒绝", r.status === 400 && !r.data.ok, JSON.stringify(r.data));
    timeShift = 0;
}
// 上报用时超过服务端实际经过时长 → 400(不玩游戏等不出时长)
{
    const tk = await gamesess.issueGameSession(env, "hlgx", "easy", "fast-ip");
    r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "easy", name: "闪电侠", hp: 3, time: 600, tools: 0, token: tk }, { "X-Forwarded-For": "fast-ip" }), env });
    check("上报用时 > 实际时长 → 400 拒绝", r.status === 400 && String(r.data.msg).includes("实际游戏时长"), JSON.stringify(r.data));
}
// 令牌与难度不匹配 → 400
{
    const tk = await gamesess.issueGameSession(env, "hlgx", "easy", "mode-ip");
    timeShift = 120_000;
    r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "normal", name: "窜难度", hp: 3, time: 60, tools: 0, token: tk }, { "X-Forwarded-For": "mode-ip" }), env });
    check("令牌与难度不匹配 → 400 拒绝", r.status === 400 && String(r.data.msg).includes("不匹配"), JSON.stringify(r.data));
    timeShift = 0;
}
// 令牌 IP 不一致 → 400(防令牌倒卖)
{
    const tk = await gamesess.issueGameSession(env, "hlgx", "easy", "ip-a");
    timeShift = 120_000;
    r = await call(rankApi.onRequestPost, { request: mockReq("http://x/hlgx/api/rank", { mode: "easy", name: "换IP", hp: 3, time: 60, tools: 0, token: tk }, { "X-Forwarded-For": "ip-b" }), env });
    check("令牌 IP 不一致 → 400 拒绝", r.status === 400 && !r.data.ok, JSON.stringify(r.data));
    timeShift = 0;
}
// 会话申领路由本身
r = await call(hlgxSession.onRequestPost, { request: mockReq("http://x/hlgx/api/session", { mode: "easy" }), env });
check("session 申领令牌 → 200 + 48位hex", r.status === 200 && /^[0-9a-f]{48}$/.test(r.data?.token || ""), JSON.stringify(r.data));
r = await call(hlgxSession.onRequestPost, { request: mockReq("http://x/hlgx/api/session", { mode: "xx" }), env });
check("session 非法难度 → 400", r.status === 400, JSON.stringify(r.data));
{
    // 申领限频: 同 IP 一分钟内第 11 次 → 429
    let last = null;
    for (let i = 0; i < 11; i++) {
        last = await call(hlgxSession.onRequestPost, { request: mockReq("http://x/hlgx/api/session", { mode: "easy" }, { "X-Forwarded-For": "gsess-rl" }), env });
    }
    check("session 申领限频: 第 11 次 → 429", last.status === 429, JSON.stringify(last.data));
}
//  clears 超上限夹取(hlgx easy 上限 18)
reset();
r = await post({ mode: "easy", name: "超组", hp: 0, time: 100, tools: 0, clears: 9999 });
check("clears 超物理上限 → 夹取为 18", r.status === 200 && r.data.rank[0].clears === 18, JSON.stringify(r.data.rank?.[0]));
/* ---------- 7.7 平台分离(手游/端游榜单分开) ---------- */
reset();
// UA 兜底: 无 platform + Android UA → mobile
r = await post({ mode: "easy", name: "触屏玩家", hp: 3, time: 30, tools: 0 }, { "user-agent": "Mozilla/5.0 (Linux; Android 14) Mobile" });
check("UA 兜底: Android UA → mobile", r.data.platform === "mobile" && r.data.rank[0].platform === "mobile", JSON.stringify(r.data));
// 显式 platform
r = await post({ mode: "easy", name: "键鼠玩家", hp: 3, time: 40, tools: 0, platform: "desktop" });
check("显式 platform: desktop 提交", r.data.platform === "desktop" && r.data.rank.some((e) => e.name === "键鼠玩家" && e.platform === "desktop"), JSON.stringify(r.data));
r = await post({ mode: "easy", name: "手机玩家", hp: 3, time: 50, tools: 0, platform: "mobile" });
check("显式 platform: mobile 提交", r.data.platform === "mobile" && r.data.rank.some((e) => e.name === "手机玩家" && e.platform === "mobile"), JSON.stringify(r.data));
// GET 过滤
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy&platform=mobile"), env });
check("GET platform=mobile 只含手游", r.data.platform === "mobile" && r.data.rank.length === 2 && r.data.rank.every((e) => e.platform === "mobile"), r.data.rank.map((e) => e.name).join(","));
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy&platform=desktop"), env });
check("GET platform=desktop 只含端游", r.data.platform === "desktop" && r.data.rank.length === 1 && r.data.rank.every((e) => e.platform !== "mobile"), r.data.rank.map((e) => e.name).join(","));
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy"), env });
check("GET 缺省 → 全部 + platform=all", r.data.platform === "all" && r.data.rank.length === 3, JSON.stringify(r.data));
// surpassed 只与同平台比较
reset();
await post({ mode: "easy", name: "端游快", hp: 3, time: 100, tools: 0, platform: "desktop" });
r = await post({ mode: "easy", name: "手游快", hp: 3, time: 20, tools: 0, platform: "mobile" });
check("surpassed 只与同平台比: 手游(3,20) 超越数为 0", r.data.surpassed === 0, "got " + r.data.surpassed);
// 旧条目(无 platform)归端游
reset();
store.set("easy", JSON.stringify([{ name: "历史记录", hp: 3, time: 100, tools: 0, date: "2026-08-09 12:00" }]));
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy&platform=desktop"), env });
check("旧条目无 platform → 归端游", r.data.rank.length === 1 && r.data.rank[0].name === "历史记录", JSON.stringify(r.data));
r = await call(rankApi.onRequestGet, { request: mockReq("http://x/hlgx/api/rank?mode=easy&platform=mobile"), env });
check("旧条目不出现在手游榜", r.data.rank.length === 0, JSON.stringify(r.data));

/* ---------- 8. 管理登录: 令牌校验 / 锁定 ---------- */
reset();
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", {}, { "X-Forwarded-For": "mg-ip-1" }), env });
check("登录 缺令牌 → 400", r.status === 400 && r.data.msg === "缺少令牌", JSON.stringify(r.data));
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: "wrong" }, { "X-Forwarded-For": "mg-ip-2" }), env });
check("登录 错令牌 → 401 且提示剩余次数", r.status === 401 && r.data.msg.includes("还剩 4 次机会"), JSON.stringify(r.data));
// 同 IP 连错 5 次 → 锁定
for (let i = 0; i < 4; i++) {
    await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: "wrong" }, { "X-Forwarded-For": "lock-ip" }), env });
}
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: "wrong" }, { "X-Forwarded-For": "lock-ip" }), env });
check("登录 连错5次 → 锁定提示", r.status === 401 && r.data.msg === "令牌错误,已锁定 15 分钟", JSON.stringify(r.data));
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "lock-ip" }), env });
check("登录 锁定期内即使令牌正确 → 429", r.status === 429 && r.data.msg.includes("锁定"), JSON.stringify(r.data));
// 未配置 ADMIN_TOKEN → 500
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: "x" }, { "X-Forwarded-For": "mg-ip-3" }), env: { ...env, ADMIN_TOKEN: undefined } });
check("登录 未配置令牌 → 500", r.status === 500, JSON.stringify(r.data));

// 正确令牌登录 → 200 + Set-Cookie + 会话落 KV
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "mg-ip-9" }), env });
const setCookie = r.headers.get("set-cookie") || "";
const sid = (setCookie.match(/hlgx_admin=([^;]+)/) || [])[1];
check("登录 正确令牌 → 200 并下发会话 Cookie", r.status === 200 && r.data.ok === true && !!sid, setCookie.slice(0, 80));
check("Cookie 含 HttpOnly/SameSite=Lax/Path=/", /HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie) && /Path=\//.test(setCookie), setCookie);

/* ---------- 9. 管理会话: me / 登出 / 鉴权 ---------- */
const authReq = (h = {}) => ({ request: mockReq("http://x/admin/api/auth", null, h), env });
r = await call(adminAuth.onRequestGet, authReq());
check("me 未登录 → 401", r.status === 401, JSON.stringify(r.data));
r = await call(adminAuth.onRequestGet, authReq({ cookie: "hlgx_admin=" + sid }));
check("me 已登录 → 200 含 actor/ip", r.status === 200 && r.data.actor === "admin" && !!r.data.ip, JSON.stringify(r.data));
check("me 返回的是脱敏公开标识而非真实会话 id", r.data.id && r.data.id !== sid, "id=" + r.data.id);
r = await call(adminAuth.onRequestGet, authReq({ cookie: "hlgx_admin=deadbeef" }));
check("me 伪造会话 → 401", r.status === 401, JSON.stringify(r.data));
r = await call(adminAuth.onRequestDelete, authReq({ cookie: "hlgx_admin=" + sid }));
check("登出 → 200 并清 Cookie", r.status === 200 && /Max-Age=0/.test(r.headers.get("set-cookie") || ""), "");
r = await call(adminAuth.onRequestGet, authReq({ cookie: "hlgx_admin=" + sid }));
check("登出后旧会话失效 → 401", r.status === 401, JSON.stringify(r.data));

/* ---------- 10. 管理榜单操作(含审计) ---------- */
reset();
await post({ mode: "easy", name: "记录甲", hp: 3, time: 100, tools: 0 });
await post({ mode: "easy", name: "记录乙", hp: 2, time: 200, tools: 1 });
await post({ mode: "challenge", name: "挑战者", hp: 3, time: 50, tools: 0 });
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "mg-ip-10" }), env });
const sid2 = (r.headers.get("set-cookie") || "").match(/hlgx_admin=([^;]+)/)[1];
const adminReq = (path, method = "GET", headers = {}) => ({ request: mockReq("http://x" + path, null, { cookie: "hlgx_admin=" + sid2, ...headers }), env });

r = await call(adminRank.onRequestGet, { request: mockReq("http://x/admin/api/rank?mode=easy"), env });
check("管理榜单 未登录 → 401", r.status === 401, JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq("/admin/api/rank?mode=easy"));
check("管理榜单 已登录 → 含管理索引 key", r.status === 200 && r.data.rank.length === 2 && typeof r.data.rank[0].key === "number", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq("/admin/api/rank?mode=easy&q=%E4%B9%99"));
check("管理榜单 搜索昵称关键字", r.data.rank.length === 1 && r.data.rank[0].name === "记录乙", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq("/admin/api/rank?mode=xx"));
check("管理榜单 非法 mode → 400", r.status === 400, JSON.stringify(r.data));

// 单条删除 + 审计
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=easy&key=0", "DELETE"));
check("管理榜单 单条删除 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq("/admin/api/rank?mode=easy"));
check("单条删除后剩 1 条", r.data.rank.length === 1, JSON.stringify(r.data));
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=easy&key=99", "DELETE"));
check("单条删除 索引越界 → 404", r.status === 404, JSON.stringify(r.data));
// v2.8.0 CSRF: 跨站请求 → 403
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=easy&key=0", "DELETE", { "sec-fetch-site": "cross-site" }));
check("CSRF: 跨站 DELETE → 403", r.status === 403, JSON.stringify(r.data));
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=easy&key=0", "DELETE", { origin: "https://evil.example.com" }));
check("CSRF: Origin 跨域 → 403", r.status === 403, JSON.stringify(r.data));
// v2.8.0 竞态防护: 期望昵称不匹配 → 409(榜单被并发修改时拒绝误删)
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=easy&key=0&name=" + encodeURIComponent("不存在的人"), "DELETE"));
check("删除单条 期望昵称不匹配 → 409", r.status === 409, JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq("/admin/api/rank?mode=easy"));
check("409 后记录未被误删", r.data.rank.length === 1 && r.data.rank[0].name === "记录乙", JSON.stringify(r.data));

// 清空单难度 + 清空全部 + 审计
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=easy", "DELETE"));
check("清空 easy → 200", r.status === 200 && r.data.msg === "已清空 化了个学 easy 榜单", JSON.stringify(r.data));
r = await call(adminRank.onRequestDelete, adminReq("/admin/api/rank?mode=all", "DELETE"));
check("清空全部 → 200", r.status === 200 && r.data.msg === "已清空 化了个学 全部榜单", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq("/admin/api/rank?mode=challenge"));
check("清空全部后 challenge 为空", r.data.total === 0, JSON.stringify(r.data));

/* ---------- 11. 审计日志: 分页 / 过滤 ---------- */
r = await call(adminLogs.onRequestGet, { request: mockReq("http://x/admin/api/logs"), env });
check("审计日志 未登录 → 401", r.status === 401, JSON.stringify(r.data));
r = await call(adminLogs.onRequestGet, adminReq("/admin/api/logs?limit=100"));
check("审计日志 已登录 → 含全部操作", r.status === 200 && r.data.total >= 4, "total=" + r.data.total);
const actions = r.data.entries.map((e) => e.action);
check("审计动作覆盖 login_success/rank_delete_one/rank_clear_mode/rank_clear_all",
      ["login_success", "rank_delete_one", "rank_clear_mode", "rank_clear_all"].every((a) => actions.includes(a)),
      actions.join(","));
r = await call(adminLogs.onRequestGet, adminReq("/admin/api/logs?action=rank_delete_one"));
check("审计日志 按 action 过滤", r.data.entries.every((e) => e.action === "rank_delete_one") && r.data.total >= 1, JSON.stringify(r.data));
r = await call(adminLogs.onRequestGet, adminReq("/admin/api/logs?limit=2&offset=0"));
check("审计日志 分页 limit=2", r.data.entries.length === 2 && r.data.entries[0].ts >= r.data.entries[1].ts, JSON.stringify(r.data));
// 最新在前
r = await call(adminLogs.onRequestGet, adminReq("/admin/api/logs?limit=100"));
const tsList = r.data.entries.map((e) => e.ts);
check("审计日志 倒序(最新在前)", tsList.every((t, i) => i === 0 || tsList[i - 1] >= t), tsList.join(","));

/* ---------- 12. 会话管理: 列表 / 强制下线 ---------- */
r = await call(adminSessions.onRequestGet, { request: mockReq("http://x/admin/api/sessions"), env });
check("会话列表 未登录 → 401", r.status === 401, JSON.stringify(r.data));
r = await call(adminSessions.onRequestGet, adminReq("/admin/api/sessions"));
check("会话列表 已登录 → 至少含当前会话", r.status === 200 && r.data.sessions.length >= 1, JSON.stringify(r.data));
check("会话列表 不含完整会话 id(脱敏 ≤16 位)", r.data.sessions.every((s) => String(s.id).length <= 16), JSON.stringify(r.data.sessions.map((s) => s.id)));
check("会话列表 标注当前会话 current", r.data.sessions.some((s) => s.current === true), JSON.stringify(r.data.sessions));
r = await call(adminSessions.onRequestDelete, adminReq("/admin/api/sessions?id=ghost", "DELETE"));
check("下线不存在的会话 → 404", r.status === 404, JSON.stringify(r.data));
r = await call(adminSessions.onRequestDelete, adminReq("/admin/api/sessions?id=" + sid2, "DELETE"));
check("强制下线 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await call(adminAuth.onRequestGet, authReq({ cookie: "hlgx_admin=" + sid2 }));
check("下线后会话失效 → 401", r.status === 401, JSON.stringify(r.data));

/* ---------- 12.5 管理端三游戏独立榜单 ---------- */
reset();
// 三个游戏各提交一条(用户 API, v2.8.0: 携带会话令牌)
const ylgyRank = await import(BASE + "functions/ylgy/api/rank.js");
const clgzRank = await import(BASE + "functions/clgz/api/rank.js");
const postYlgy = makePost(ylgyRank.onRequestPost, "http://x/ylgy/api/rank", "ylgy", ["easy", "normal", "hard"], "normal");
const postClgz = makePost(clgzRank.onRequestPost, "http://x/clgz/api/rank", "clgz", ["all"], "all");
await post({ mode: "easy", name: "甲", hp: 3, time: 30, tools: 0, clears: 10, platform: "desktop" });
await postYlgy({ mode: "easy", name: "乙", hp: 3, time: 40, tools: 0, clears: 8, platform: "desktop" });
await postClgz({ mode: "all", name: "丙", score: 7, time: 50, platform: "desktop" });
// 管理端登录
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "mg-ip-3g" }), env });
const sid3g = (r.headers.get("set-cookie") || "").match(/hlgx_admin=([^;]+)/)[1];
const adminReq3g = (path, method = "GET", headers = {}) => ({ request: mockReq("http://x" + path, null, { cookie: "hlgx_admin=" + sid3g, ...headers }), env });
// 三游戏各自可见自己的榜单(互不串)
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=hlgx&mode=easy"));
check("管理端 hlgx 榜单仅含化了个学记录", r.status === 200 && r.data.rank.length === 1 && r.data.rank[0].name === "甲", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=ylgy&mode=easy"));
check("管理端 ylgy 榜单仅含英了个语记录", r.status === 200 && r.data.rank.length === 1 && r.data.rank[0].name === "乙", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=clgz&mode=all"));
check("管理端 clgz 榜单仅含错了个字记录(含得分)", r.status === 200 && r.data.rank.length === 1 && r.data.rank[0].name === "丙" && r.data.rank[0].score === 7, JSON.stringify(r.data));
// 独立删除: 删 ylgy 的不影响 hlgx / clgz
r = await call(adminRank.onRequestDelete, adminReq3g("/admin/api/rank?game=ylgy&mode=easy&key=0", "DELETE"));
check("管理端 删除 ylgy 单条 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=hlgx&mode=easy"));
check("删除 ylgy 后 hlgx 记录仍在", r.data.rank.length === 1 && r.data.rank[0].name === "甲", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=clgz&mode=all"));
check("删除 ylgy 后 clgz 记录仍在", r.data.rank.length === 1 && r.data.rank[0].name === "丙", JSON.stringify(r.data));
// 独立清空: 清空 clgz 全部不影响 hlgx
r = await call(adminRank.onRequestDelete, adminReq3g("/admin/api/rank?game=clgz&mode=all", "DELETE"));
check("管理端 清空 clgz 全部 → 200", r.status === 200 && r.data.msg === "已清空 错了个字 全部榜单", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=hlgx&mode=easy"));
check("清空 clgz 后 hlgx 记录仍在", r.data.rank.length === 1 && r.data.rank[0].name === "甲", JSON.stringify(r.data));

/* ---------- 12.55 分了个类(flgl): 得分制榜单 ---------- */
const flglRank = await import(BASE + "functions/flgl/api/rank.js");
const postFlgl = makePost(flglRank.onRequestPost, "http://x/flgl/api/rank", "flgl", ["easy", "normal", "hard"], "normal");
await postFlgl({ mode: "easy", name: "分类甲", score: 15, time: 60, version: "v1.0.0", platform: "desktop" });
await postFlgl({ mode: "easy", name: "分类乙", score: 18, time: 90, version: "v1.0.0", platform: "desktop" });
r = await call(flglRank.onRequestGet, { request: mockReq("http://x/flgl/api/rank?mode=easy&platform=desktop"), env });
check("flgl GET 榜单已排序(得分↓ → 用时↑)", r.status === 200 && r.data.rank.length === 2 && r.data.rank[0].name === "分类乙", JSON.stringify(r.data));
r = await call(flglRank.onRequestPost, { request: mockReq("http://x/flgl/api/rank", { mode: "easy", name: "刷子", score: 20, time: 3 }, { "X-Forwarded-For": "flgl-ip-1" }), env });
check("flgl 用时<10s → 400 成绩无效", r.status === 400 && r.data.msg === "成绩无效:用时过短", JSON.stringify(r.data));
r = await postFlgl({ mode: "easy", name: "超分", score: 99, time: 30 }, { "X-Forwarded-For": "flgl-ip-2" });
check("flgl score 超 20 → clamp 为 20", r.status === 200 && r.data.rank[0].score === 20, JSON.stringify(r.data.rank?.[0]));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=flgl&mode=easy"));
check("管理端 flgl 榜单独立可见(排序 得分↓)", r.status === 200 && r.data.rank.length === 3 && r.data.rank[0].score === 20, JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=hlgx&mode=easy"));
check("flgl 记录不影响 hlgx 榜单", r.data.rank.length === 1 && r.data.rank[0].name === "甲", JSON.stringify(r.data));

/* ---------- 12.57 配了个平(plgp): 得分/用时/提示 三维排序 ---------- */
const plgpRank = await import(BASE + "functions/plgp/api/rank.js");
const postPlgp = makePost(plgpRank.onRequestPost, "http://x/plgp/api/rank", "plgp", ["easy", "normal", "hard"], "normal");
await postPlgp({ mode: "easy", name: "配平甲", score: 6, time: 120, tools: 2, version: "v1.0.0", platform: "desktop" });
await postPlgp({ mode: "easy", name: "配平乙", score: 8, time: 150, tools: 0, version: "v1.0.0", platform: "desktop" });
await postPlgp({ mode: "easy", name: "配平丙", score: 8, time: 150, tools: 3, version: "v1.0.0", platform: "desktop" });
r = await call(plgpRank.onRequestGet, { request: mockReq("http://x/plgp/api/rank?mode=easy&platform=desktop"), env });
check("plgp GET 排序 score↓→time↑→tools↑", r.status === 200 && r.data.rank.length === 3
      && r.data.rank.map((e) => e.name).join(",") === "配平乙,配平丙,配平甲", JSON.stringify(r.data));
r = await call(plgpRank.onRequestPost, { request: mockReq("http://x/plgp/api/rank", { mode: "easy", name: "刷子", score: 8, time: 5 }, { "X-Forwarded-For": "plgp-ip-1" }), env });
check("plgp 用时<10s → 400 成绩无效", r.status === 400 && r.data.msg === "成绩无效:用时过短", JSON.stringify(r.data));
r = await postPlgp({ mode: "easy", name: "超分", score: 99, time: 30 }, { "X-Forwarded-For": "plgp-ip-2" });
check("plgp score 超 8 → clamp 为 8", r.status === 200 && r.data.rank[0].score === 8, JSON.stringify(r.data.rank?.[0]));
r = await postPlgp({ mode: "easy", name: "超提示", score: 8, time: 60, tools: 99 }, { "X-Forwarded-For": "plgp-ip-3" });
check("plgp tools 超 16 → clamp 为 16", r.status === 200 && r.data.rank.find((e) => e.name === "超提示")?.tools === 16, JSON.stringify(r.data.rank?.map((e) => [e.name, e.tools])));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=plgp&mode=easy"));
check("管理端 plgp 榜单独立可见", r.status === 200 && r.data.rank.length === 5, JSON.stringify(r.data));
r = await call(adminRank.onRequestDelete, adminReq3g("/admin/api/rank?game=plgp&mode=easy&key=3", "DELETE"));
check("管理端 plgp 单条删除 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));

/* ---------- 12.58 历了个史(llgs) / 默了个写(mlgx): 管理端榜单接入 ----------
 * 两款游戏此前未登记进 functions/admin/api/rank.js 的 GAMES, 管理端查询直接 400;
 * 本段锁定「可见 + 排序 + 清空只动自己 KV 前缀」三条不变量。 */
const llgsRank = await import(BASE + "functions/llgs/api/rank.js");
const mlgxRank = await import(BASE + "functions/mlgx/api/rank.js");
const postLlgs = makePost(llgsRank.onRequestPost, "http://x/llgs/api/rank", "llgs", ["easy", "normal", "hard"], "normal");
const postMlgx = makePost(mlgxRank.onRequestPost, "http://x/mlgx/api/rank", "mlgx", ["easy", "normal", "hard"], "normal");
await postLlgs({ mode: "easy", name: "历史甲", score: 5, time: 60, attempts: 3, tools: 1, version: "v1.3.1", platform: "desktop" });
await postMlgx({ mode: "easy", name: "默写甲", score: 6, time: 120, tools: 1, version: "v1.1.1", platform: "desktop" });
await postMlgx({ mode: "easy", name: "默写乙", score: 8, time: 150, tools: 0, version: "v1.1.1", platform: "desktop" });
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=llgs&mode=easy"));
check("管理端 llgs 榜单独立可见", r.status === 200 && r.data.rank.length === 1 && r.data.rank[0].name === "历史甲", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=mlgx&mode=easy"));
check("管理端 mlgx 榜单可见且按 得分↓→用时↑→提示↑ 排序",
      r.status === 200 && r.data.rank.length === 2
      && r.data.rank.map((e) => e.name).join(",") === "默写乙,默写甲", JSON.stringify(r.data));
r = await call(adminRank.onRequestDelete, adminReq3g("/admin/api/rank?game=mlgx&mode=easy", "DELETE"));
check("管理端 清空 mlgx easy → 200", r.status === 200 && r.data.msg === "已清空 默了个写 easy 榜单", JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=mlgx&mode=easy"));
check("清空后 mlgx easy 为空", r.status === 200 && r.data.rank.length === 0, JSON.stringify(r.data));
r = await call(adminRank.onRequestGet, adminReq3g("/admin/api/rank?game=hlgx&mode=easy"));
check("清空 mlgx 不影响 hlgx 榜单(前缀隔离)", r.data.rank.length === 1 && r.data.rank[0].name === "甲", JSON.stringify(r.data));

/* ---------- 12.59 错了个字·玩家笔迹贡献(v1.4.0) ----------
 * 锁定四条不变量: ①字段白名单重建(多余字段丢弃, 绝不落 IP)②IP 限频
 * ③鸣谢榜汇总(署名/匿名分流)④管理端导出/删除需要会话 + 写审计。 */
const strokesApi = await import(BASE + "functions/clgz/api/strokes.js");
const adminContrib = await import(BASE + "functions/admin/api/contrib.js");
const mkSample = (char, judge = "wrong", extra = {}) => ({
    char, kind: "artifact", recognized: "广场", sysJudge: judge,
    canvas: [280, 280], strokes: [[[0.1, 0.2], [0.3, 0.4], [0.5, 0.6]]], ...extra,
});
const postStrokes = (body, ip) => call(strokesApi.onRequestPost, {
    request: mockReq("http://x/clgz/api/strokes", body, { "X-Forwarded-For": ip }), env,
});

r = await postStrokes({
    v: 1, writer: "wtest1", device: "finger", credit: true, name: "测试贡献者",
    samples: [mkSample("馏"), mkSample("锥", "correct")],
}, "ct-ip-1");
check("笔迹贡献 POST → 200 且返回条数", r.status === 200 && r.data.ok === true && r.data.n === 2, JSON.stringify(r.data));

// 夹带多余字段(ip/ts/ua/畸形样本) → 白名单重建后不得出现在落库记录里
r = await postStrokes({
    v: 1, writer: "wtest2", device: "stylus", credit: false, ip: "9.9.9.9", ua: "evil-agent",
    samples: [
        mkSample("馏", "wrong", { ip: "8.8.8.8", ts: 1700000000000, nickname: "偷传的昵称" }),
        { char: "ab", kind: "artifact", strokes: [[[0, 0]]] },   // 非单字 → 丢弃
        { char: "锥", kind: "artifact", strokes: [] },            // 无笔画 → 丢弃
    ],
}, "ct-ip-2");
check("笔迹贡献 POST 畸形样本被丢弃(只留 1 条)", r.status === 200 && r.data.n === 1, JSON.stringify(r.data));

r = await postStrokes({ v: 1, writer: "wtest3", device: "mouse", credit: true, name: "匿名甲", samples: [mkSample("镏")] }, "ct-ip-3");
check("笔迹贡献 POST 第二个贡献者 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));

// IP 限频(同 IP 立即再提交)
r = await postStrokes({ v: 1, writer: "wtest1", device: "finger", credit: false, samples: [mkSample("醛")] }, "ct-ip-1");
check("笔迹贡献 同 IP 60s 内重复提交 → 429", r.status === 429, JSON.stringify(r.data));

// 全部样本非法 → 400
r = await postStrokes({ v: 1, writer: "wtest4", samples: [{ char: "？", strokes: [[[0, 0]]] }] }, "ct-ip-4");
check("笔迹贡献 无可用样本 → 400", r.status === 400, JSON.stringify(r.data));

// 超大包 → 400
r = await postStrokes({ v: 1, writer: "wtest5", samples: [mkSample("馏", "wrong", { recognized: "x".repeat(20000) })] }, "ct-ip-5");
check("笔迹贡献 请求体超限 → 400", r.status === 400, JSON.stringify(r.data));

// 鸣谢榜汇总(署名/匿名分流)
r = await call(strokesApi.onRequestGet, { request: mockReq("http://x/clgz/api/strokes"), env });
const namedRows = r.data?.named ?? [];
check("笔迹贡献 GET 汇总: 署名贡献者按条数汇总",
      r.status === 200 && namedRows.some((x) => x.name === "测试贡献者" && x.n === 2),
      JSON.stringify(r.data));
check("笔迹贡献 GET 汇总: 匿名条数单独计数(不含署名)",
      typeof r.data?.anon === "number" && r.data.anon === 1, JSON.stringify(r.data));

// 管理端: 未登录拦截
r = await call(adminContrib.onRequestGet, { request: mockReq("http://x/admin/api/contrib"), env });
check("管理端笔迹 未登录 → 401", r.status === 401, JSON.stringify(r.data));

// 管理端: 分片列表 + 详情(校验字段白名单真的落库干净)
r = await call(adminContrib.onRequestGet, adminReq3g("/admin/api/contrib"));
const shardKey = r.data?.shards?.[0]?.key;
check("管理端笔迹 分片列表可见", r.status === 200 && Array.isArray(r.data.shards) && !!shardKey && r.data.shards[0].count >= 1, JSON.stringify(r.data));
r = await call(adminContrib.onRequestGet, adminReq3g(`/admin/api/contrib?shard=${encodeURIComponent(shardKey)}`));
const rec0 = (r.data?.records ?? []).find((x) => x.char === "馏" && x.writer === "wtest2");
check("笔迹记录字段白名单: 无 ip/ts/ua/nickname 等多余字段",
      r.status === 200 && !!rec0 && !("ip" in rec0) && !("ts" in rec0) && !("ua" in rec0) && !("nickname" in rec0),
      JSON.stringify(rec0));

// 管理端: 删除分片 → 审计 + 列表消失
r = await call(adminContrib.onRequestDelete, adminReq3g(`/admin/api/contrib?shard=${encodeURIComponent(shardKey)}`, "DELETE"));
check("管理端笔迹 删除分片 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await call(adminContrib.onRequestGet, adminReq3g("/admin/api/contrib"));
check("管理端笔迹 删除后分片列表不再含该分片",
      r.status === 200 && !(r.data.shards ?? []).some((x) => x.key === shardKey), JSON.stringify(r.data));

/* ---------- 12.6 建议反馈: 玩家提交 / 限频 / 违禁词 / 鸣谢意愿 / 管理端查看删除 ---------- */
reset();
// 玩家提交(v2.5.5: 附带鸣谢意愿 credit)
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家甲", content: "建议加个数学主题", credit: true }, { "X-Forwarded-For": "fb-ip-1" }), env });
check("反馈 玩家提交 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
// 60s 限频(同 IP 立即再提交)
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家甲", content: "再来一条" }, { "X-Forwarded-For": "fb-ip-1" }), env });
check("反馈 60s 限频 → 429", r.status === 429, JSON.stringify(r.data));
// 违禁词拦截
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家乙", content: "f**k 内容" }, { "X-Forwarded-For": "fb-ip-2" }), env });
check("反馈 违禁词 → 400", r.status === 400, JSON.stringify(r.data));
// v2.8.0: 内容含 < > → 400(与昵称同标准, 防存储型 XSS/钓鱼链接)
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家乙", content: "<script>alert(1)</script>" }, { "X-Forwarded-For": "fb-ip-6" }), env });
check("反馈 内容含 < > → 400 非法字符", r.status === 400 && r.data.msg === "反馈内容包含非法字符", JSON.stringify(r.data));
// 空内容
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家乙", content: "  " }, { "X-Forwarded-For": "fb-ip-3" }), env });
check("反馈 空内容 → 400", r.status === 400, JSON.stringify(r.data));
// 另一玩家提交成功(不传 credit = 旧客户端)
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家乙", content: "界面很好看" }, { "X-Forwarded-For": "fb-ip-4" }), env });
check("反馈 另一玩家提交 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
// v2.5.5 鸣谢意愿: credit=false 与不传字段分别存储
r = await call(feedbackApi.onRequestPost, { request: mockReq("http://x/api/feedback", { name: "玩家丙", content: "排行榜希望分科排", credit: false }, { "X-Forwarded-For": "fb-ip-5" }), env });
check("反馈 credit=false 提交 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
const playerPostResp = r.data;   // v2.8.5: 留作「玩家侧响应不泄露 ip/ipHash」校验
// 管理端查看
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "fb-mg-ip" }), env });
const fbSid = (r.headers.get("set-cookie") || "").match(/hlgx_admin=([^;]+)/)[1];
const fbReq = (path, method = "GET") => ({ request: mockReq("http://x" + path, null, { cookie: "hlgx_admin=" + fbSid }), env });
r = await call(adminFeedback.onRequestGet, { request: mockReq("http://x/admin/api/feedback"), env });
check("管理端反馈 未登录 → 401", r.status === 401, JSON.stringify(r.data));
r = await call(adminFeedback.onRequestGet, fbReq("/admin/api/feedback"));
check("管理端反馈 已登录 → 3 条(新在前)", r.status === 200 && r.data.total === 3 && r.data.feedback[0].name === "玩家丙", JSON.stringify(r.data));
/* v2.8.5 口径变更: 应平台主需求恢复存储真实 ip(仅管理后台会话可见), ipHash 仍保留用于防刷对照。
 * 原 v2.8.0 断言「不含 ip 字段」已失效 → 改为「管理端可见 ip + ipHash」, 并单独锁定玩家提交响应不泄露。 */
check("反馈隐私(v2.8.5): 管理端可见真实 ip + ipHash 匿名标识",
      r.data.feedback.every((e) => typeof e.ipHash === "string" && e.ipHash.length === 16 && typeof e.ip === "string"),
      JSON.stringify(r.data.feedback.map((e) => [e.name, e.ipHash, e.ip])));
check("反馈隐私: 玩家提交响应不回传 ip/ipHash",
      playerPostResp.ok === true && !("ip" in playerPostResp) && !("ipHash" in playerPostResp),
      JSON.stringify(playerPostResp));
check("反馈鸣谢意愿存储: 甲=true / 乙不传→无字段 / 丙=false",
      r.data.feedback.find((e) => e.name === "玩家甲").credit === true
      && r.data.feedback.find((e) => e.name === "玩家乙").credit === undefined
      && r.data.feedback.find((e) => e.name === "玩家丙").credit === false,
      JSON.stringify(r.data.feedback.map((e) => [e.name, e.credit])));
r = await call(adminFeedback.onRequestGet, fbReq("/admin/api/feedback?q=%E7%94%B2"));
check("管理端反馈 搜索昵称「甲」", r.data.feedback.length === 1 && r.data.feedback[0].name === "玩家甲", JSON.stringify(r.data));
// 删除 + 审计
r = await call(adminFeedback.onRequestDelete, fbReq("/admin/api/feedback?key=1", "DELETE"));
check("管理端反馈 单条删除 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await call(adminFeedback.onRequestGet, fbReq("/admin/api/feedback"));
check("删除后剩 2 条", r.data.total === 2, JSON.stringify(r.data));
r = await call(adminLogs.onRequestGet, fbReq("/admin/api/logs?action=feedback_delete_one"));
check("反馈删除写审计", r.data.total >= 1, JSON.stringify(r.data));
r = await call(adminFeedback.onRequestDelete, fbReq("/admin/api/feedback?clear=1", "DELETE"));
check("管理端反馈 清空全部 → 200", r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await call(adminFeedback.onRequestGet, fbReq("/admin/api/feedback"));
check("清空后为 0 条", r.data.total === 0, JSON.stringify(r.data));

/* ---------- 13. 审计环形上限 500 ---------- */
reset();
r = await call(adminAuth.onRequestPost, { request: mockReq("http://x/admin/api/auth", { token: ADMIN_TOKEN }, { "X-Forwarded-For": "mg-ip-13" }), env });
const sid3 = (r.headers.get("set-cookie") || "").match(/hlgx_admin=([^;]+)/)[1];
for (let i = 0; i < auditLib.AUDIT_MAX + 20; i++) {
    await auditLib.appendAudit(env, { action: "login_fail", detail: "压测" + i, ip: "x" });
}
r = await call(adminLogs.onRequestGet, { request: mockReq("http://x/admin/api/logs?limit=100", null, { cookie: "hlgx_admin=" + sid3 }), env });
check("审计环形上限: 压测 520 条后仅保留 500 条", r.data.total === auditLib.AUDIT_MAX, "total=" + r.data.total);
check("审计环形: 最新一条保留", r.data.entries[0].detail === "压测519", r.data.entries[0].detail);

/* ---------- 汇总 ---------- */
console.log("========== API 契约自测结果 ==========");
results.forEach((x) => console.log((x.pass ? "✓ " : "✗ ") + x.name + (x.pass ? "" : "  ← " + x.detail)));
const failed = results.filter((x) => !x.pass);
if (failed.length) { console.error(`\n共 ${failed.length} 项失败, 需修复!`); process.exit(1); }
console.log(`\n全部 ${results.length} 项通过 ✓ 与 Flask 契约一致(v2.1.0 管理端 + 加固)`);
