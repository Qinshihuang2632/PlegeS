/*
 * 化了个学 · 排行榜 API  (Cloudflare Pages Function)
 * 路由: /hlgx/api/rank
 *   GET    ?mode=easy|normal|challenge[&platform=mobile|desktop]
 *          查询某难度榜单(已排序); 传 platform 只返回该平台条目(旧条目无 platform 归端游)
 *   POST   请求体 JSON {mode, name, hp, time, tools, platform?}
 *          提交成绩; platform 缺省按 User-Agent 兜底判断(手游/端游)
 * 说明(v2.1.4):
 *   - 平台区分: 手游(mobile)/端游(desktop)榜单分开, 排名仅与同平台比较;
 *     旧客户端不传 platform 时按 UA 判断, 历史条目(无 platform 字段)归端游
 *   - DELETE 已移除: 管理功能全部收归 /admin/api/*(会话鉴权)
 *   - 防刷: 每 IP 60 秒限 1 次 / 昵称清洗(trim+长度1-10+去控制字符+违禁字)
 *     / 成绩合理性(用时≥10秒) / 单难度上限 200 条
 *   - 同名昵称不设限制(v2.1.6): 依靠上榜时间区分不同玩家, 放开同名申请
 *   - v2.2.0: 记录 clears(成功消除组数, 排名依据)与 version(通关版本, 跨版本比较)
 * 排序契约: hp↓ → clears↓ → time↑ → tools↑(Flask 版 hp/time/tools 的扩展)。
 */
import { MODES, cmpKey, keyLess, sortRank, fmtDate, clampInt, loadMode, saveMode, json } from "../../_lib/ranklib.js";
import { countIncr, clientIp } from "../../_lib/ratelimit.js";
import { hasBadWord } from "../../_lib/badwords.js";
import { peekGameSession, burnGameSession } from "../../_lib/gamesess.js";

const SUBMIT_TTL = 3;      // v2.9.18: 统一 3 秒 —— 只防连点/重放; 刷榜速率由「令牌+服务端时长校验」兜底
const RANK_LIMIT = 200;     // 单难度榜单条目上限
/* 各难度消除组数上限(v2.8.0 成绩合理性): 总牌数 easy55/normal140/challenge204/extreme368, 每组 3 张 */
const CLEARS_MAX = { easy: 18, normal: 46, challenge: 68, extreme: 122 };

/** 平台解析: 显式值优先, 否则按 User-Agent 兜底(旧客户端自动区分) */
function resolvePlatform(body, request) {
    const p = String(body.platform ?? "").toLowerCase();
    if (p === "mobile" || p === "desktop") return p;
    const ua = String(request.headers.get("user-agent") || "");
    return /mobile|android|iphone|ipad|ipod/i.test(ua) ? "mobile" : "desktop";
}

/* GET /hlgx/api/rank?mode=X[&platform=Y]
   → { "mode": X, "platform": "all"|"mobile"|"desktop", "rank": [排序后条目] } */
export async function onRequestGet({ request, env }) {
    const url = new URL(request.url);
    let mode = url.searchParams.get("mode") || "normal";
    if (!MODES.includes(mode)) mode = "normal";
    const platform = url.searchParams.get("platform");   // null | "mobile" | "desktop" | 其他
    let rank = sortRank(await loadMode(env, mode));
    if (platform === "mobile") {
        rank = rank.filter((e) => e.platform === "mobile");
    } else if (platform === "desktop") {
        rank = rank.filter((e) => e.platform !== "mobile");   // 旧条目(无 platform)归端游
    }
    return json({ mode, platform: platform === "mobile" || platform === "desktop" ? platform : "all", rank });
}

/* POST /hlgx/api/rank  请求体 {mode, name, hp, time, tools, platform?}
   → { "ok": true, "platform": X, "surpassed": N, "rank": [最新排序] } */
export async function onRequestPost({ request, env }) {
    let body = {};
    try { body = await request.json(); } catch { /* 非法 JSON 按空体处理 */ }

    let mode = String(body.mode ?? "normal");
    if (!MODES.includes(mode)) mode = "normal";

    const platform = resolvePlatform(body, request);

    // 提交频率限制: 同一 IP 每 60 秒最多 1 次(防脚本刷榜; KV TTL 下限 60s)
    const ip = clientIp(request);
    const n = await countIncr(env, `rank:rl:${ip}`, SUBMIT_TTL, 1);
    if (n > 1) return json({ ok: false, msg: "提交过于频繁,请稍后再试" }, 429);

    // 昵称清洗: trim + 剔除控制字符(防异常输入)
    let name = String(body.name ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
    if (!name) return json({ ok: false, msg: "缺少昵称" }, 400);
    // 字数限制: 最多 10 个字(按码点计, 与前端显示一致)
    if ([...name].length > 10) return json({ ok: false, msg: "昵称不能超过 10 个字" }, 400);
    // 违禁字检测: 违背公序良俗的字词组合一律拒绝(禁止入榜)
    if (hasBadWord(name)) return json({ ok: false, msg: "昵称包含违禁词,请更换" }, 400);
    // 防脚本注入试探: < > 是 XSS/提示词注入的典型特征字符, 数据保持干净
    if (/[<>]/.test(name)) return json({ ok: false, msg: "昵称包含非法字符" }, 400);

    const hp = clampInt(body.hp, 0, 3, 0);
    const secs = Math.max(0, clampInt(body.time, 0, Number.MAX_SAFE_INTEGER, 0));
    const tools = clampInt(body.tools, 0, 9, 0);
    // v2.2.0: 成功消除组数(排名依据之一, 旧客户端缺省 0)与通关版本(跨版本比较)
    // v2.8.0: 组数按难度夹取到物理上限(每组 3 张牌, 超出即假成绩特征)
    const clears = clampInt(body.clears, 0, CLEARS_MAX[mode] ?? 122, 0);
    const version = String(body.version ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16) || "";

    // 成绩合理性: 一局至少几十次点击, 10 秒以内通关不可能(防脚本刷 1~2 秒假成绩);
    // 失败局(hp=0)放宽 —— 真实玩家快速失败(运气差开局即槽满)应当能上榜, 刷失败记录无排名收益
    /* v2.9.14: 按难度分档(此前统一 10s 形同虚设) —— 牌数 55/140/204/368, 每 3 张要 4 次操作 */
    const MIN_SECS = { easy: 20, normal: 40, challenge: 80, extreme: 160 }[mode] ?? 20;
    if (secs < MIN_SECS && hp > 0) return json({ ok: false, msg: "成绩无效:用时过短" }, 400);

    // 游戏会话凭证(v2.8.0 防刷榜): 开局下发的一次性 token, 全部校验通过才销毁
    const token = String(body.token ?? "");
    const sess = await peekGameSession(env, "hlgx", token, ip);
    if (!sess.ok) return json({ ok: false, msg: sess.msg }, 400);
    if (sess.rec.mode !== mode) return json({ ok: false, msg: "会话与难度不匹配,请重新开局后再提交" }, 400);
    // 服务端实际经过时长必须 ≥ 上报用时(容忍 10s 误差): 不玩游戏直接构造成绩无法通过
    const serverSecs = Math.floor((Date.now() - sess.rec.startedAt) / 1000);
    if (serverSecs + 10 < secs) return json({ ok: false, msg: "成绩校验失败:上报用时与服务端记录不符,请稍后重试" }, 400);

    const entries = await loadMode(env, mode);
    if (entries.length >= RANK_LIMIT) return json({ ok: false, msg: "榜单已满" }, 400);

    // 超越人数: 仅与同平台条目比较(手游/端游榜单分开)
    const newKey = cmpKey({ hp, clears, time: secs, tools });
    const surpassed = entries.filter((e) =>
        (e.platform ?? "desktop") === platform && keyLess(newKey, cmpKey(e))).length;

        /* v2.9.30: 榜单条目归属到个人 ID(uid = 个人ID的哈希前缀, 不可逆; 未绑定个人ID则无此字段) */
    const uid = String(body.uid ?? "").replace(/[^0-9a-f]/g, "").slice(0, 12);
const entry = {
        ...(uid ? { uid } : {}),
        name,
        hp,
        time: secs,
        tools,
        clears,          // v2.2.0: 成功消除组数
        version,         // v2.2.0: 通关版本(旧条目无此字段)
        platform,
        date: fmtDate(),
    };
    entries.push(entry);
    await burnGameSession(env, "hlgx", token);   // 一次性凭证: 校验全部通过后销毁
    await saveMode(env, mode, entries);
    return json({ ok: true, platform, surpassed, rank: sortRank(entries) });
}
