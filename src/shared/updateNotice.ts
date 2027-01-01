/*
 * p了个s · 玩家更新日志(登录弹窗 + /updates 页数据源)
 * ====================================================
 * v2.11.5 起改为「历史累积 + 按玩家上次已阅版本增量展示」:
 *   - UPDATE_HISTORY 保存历次面向玩家的更新条目(每条 version 写死为当时的发布号字面量, 不再引用常量);
 *   - 玩家档案 seenUpdates[tag] 记录该玩家上次看过该 tag 的版本(关闭弹窗时写入);
 *   - 登录打开发大厅时 pendingUpdates() 返回「该玩家没看过的所有条目」:
 *     不同玩家看到的列表不同 —— 上次登录越早, 这次补发的更新越多(例如很久没来的老玩家
 *     会一次看到「我的档案」「每日一关」「我的成绩」和最近所有改动); 刚看过的玩家只看到这次新增的几条。
 *   - 新玩家(seenUpdates 为空) 首次进入也会看到全部历史条目(包含「我的档案」「每日一关」等),
 *     不再静默跳过 —— 老玩家如果没有 ps_player 档案(旧版本只存 hlgx_name 等)也同样按空 seenUpdates 处理,
 *     会一次看到全部更新, 从而知道「我的档案」等新功能; 关闭后写入当前版本, 之后只补新内容。
 * 注意: 条目 version 必须写发布号字面量(如 "v2.11.5"), 绝不引用会递增的 PLATFORM_VERSION/YLGY_VERSION 等常量 ——
 *   否则旧条目会被自动改版本号导致重复弹出(v2.11.4 修复的教训); configConsistency.test.ts 会检查源码中的字面量约束。
 */
import { CLGZ_VERSION } from "@/games/clgz/version";
import { MLGX_VERSION } from "@/games/mlgx/version";
import { FLGL_VERSION } from "@/games/flgl/version";
import { LLGS_VERSION } from "@/games/llgs/version";
import { YLGY_VERSION } from "@/games/ylgy/version";
import { PLGP_VERSION } from "@/games/plgp/version";
import { APP_VERSION, PLATFORM_VERSION } from "@/version";
import { getSeenUpdate, setSeenUpdate } from "@/shared/playerProfile";

export interface UpdateItem {
    tag: string;      // 游戏/平台名
    version: string;  // 发布号字面量(写死)
    text: string;     // 玩家视角的一句话说明
}

export const UPDATE_SEEN_KEY = "hlgx_update_seen";

/* 历次更新(按时间从旧到新; 只增不删, 版本号写死) */
export const UPDATE_HISTORY: UpdateItem[] = [
    // ===== 平台 v2.9.x 账号体系 =====
    { tag: "平台", version: "v2.9.29", text: "新增「我的档案」：生成个人 ID（12 位恢复码）后，换设备或清缓存也能用它恢复游玩记录与设置。入口在大厅页脚「我的档案」。" },
    { tag: "平台", version: "v2.9.30", text: "新增昵称绑定：昵称全站唯一、与个人 ID 绑定；绑定后排行榜成绩会记在你名下。改名 7 天只能改一次。" },
    { tag: "平台", version: "v2.9.33", text: "「我的档案」新增「我的成绩」：可查看各游戏在榜上的最好名次（含按昵称认领的历史记录）。" },
    // ===== 平台 v2.10.0 批次: 每日一关 + 新手引导 + 种子化 =====
    { tag: "平台", version: "v2.10.0", text: "新增「每日一关」：每天一关，全站同一套题（由日期决定），每天只记一次成绩，连续打卡天数会累计。入口在大厅顶部。打卡需要绑定个人 ID 与昵称。" },
    { tag: "平台", version: "v2.10.0", text: "每个游戏第一次进入时会有一次新手引导（玩法一句话 + 要点），看过或关掉之后不再弹。" },
    { tag: "平台", version: "v2.10.0", text: "七个游戏的题目生成都做了「种子化」：同一局可以复现，也可以把地址里的 seed 发给朋友玩同一套题。" },
    // ===== 平台 v2.11.0 批次: 账号互通增强 =====
    { tag: "平台", version: "v2.11.0", text: "结算后会提示一次「多端可登录互通的账号」：生成个人 ID 后，换设备或清缓存也能找回记录；已绑定或点「以后再说」后不再提示。" },
    { tag: "平台", version: "v2.11.0", text: "「我的成绩」现在按手游榜 / 端游榜分别显示名次与用时（例如：手游排名1/27，25s；没有上榜显示「排名无」）。" },
    { tag: "平台", version: "v2.11.0", text: "新增「认领其他昵称的记录」：在「我的档案」里从「尚未被申领的昵称」列表中逐个勾选申请（可取消选取），管理员审核通过后这些记录会归入你的账号。" },
    // ===== 平台 v2.11.1 ~ v2.11.4 =====
    { tag: "平台", version: "v2.11.1", text: "修复排行榜页面打不开的问题；认领申请改为从「尚未被申领的昵称」列表中勾选提交。" },
    { tag: "平台", version: "v2.11.2", text: "排行榜地址改为 /rank/<游戏缩写>（如 /rank/hlgx、/rank/ylgy），旧链接会自动跳转。" },
    { tag: "平台", version: "v2.11.3", text: "英语学科页新增「错词斩」敬请期待卡片，语文学科页新增「无限飞花令（暂定名）」敬请期待卡片（暂不可进入）。" },
    { tag: "平台", version: "v2.11.4", text: "修复更新日志在连续小版本更新时重复弹出旧内容的问题。" },
    // ===== 平台 v2.11.5(本批): 更新日志按上次登录补齐 =====
    { tag: "平台", version: "v2.11.5", text: "更新日志改为按你上次已阅的版本补齐：这次会显示你上次看更新日志之后的所有新内容（包括之前没看过的「每日一关」「我的档案」等更新）。" },
    { tag: "平台", version: "v2.11.6", text: "调整更新日志弹窗：新玩家首次进入也会看到完整的更新内容；之后按你上次看过的版本只补没看过的更新。" },
    // ===== 游戏更新 =====
    { tag: "英了个语", version: "v1.7.0", text: "词库新增长单词与复合词；三档难度重做：简单以常用短词为主，标准混入长词，困难改为 6 个长词为主的挑战。" },
    { tag: "默了个写", version: "v1.4.0", text: "题库补齐 124 条理解性题干，并按审校意见修订了《论语》《劝学》等部分题干与紧邻关系。" },
    { tag: "平台", version: "v2.12.0", text: "2026 年 12 月 31 日 · 大厅加了跨年短片。七款游戏换了新界面，返回时能回到刚才的页面。首次设置昵称时点「怎么玩」就能看规则，两个弹窗不会再挤在一起。" },
    { tag: "平台", version: "v2.13.0", text: "2027 年 1 月 1 日 · 课间十分钟加了五款游戏。可以改卷、猜热门、接力画画，或者回到高一再过一遍。把当前页发给朋友就能接棒或比成绩。电脑上滚轮慢了一点，返回大厅会回到原来的位置。" },
];

/* 各游戏当前版本: 用来过滤历史里版本号超出当前版本的异常条目 */
export const CURRENT_VERSION: Record<string, string> = {
    "平台": PLATFORM_VERSION,
    "化了个学": APP_VERSION,
    "英了个语": YLGY_VERSION,
    "错了个字": CLGZ_VERSION,
    "配了个平": PLGP_VERSION,
    "默了个写": MLGX_VERSION,
    "分了个类": FLGL_VERSION,
    "历了个史": LLGS_VERSION,
};

/* /updates 页与一致性检查用: 各 tag 当前最新版本的条目 */
export const LATEST_UPDATES: UpdateItem[] = UPDATE_HISTORY.filter((i) => CURRENT_VERSION[i.tag] === i.version);

function hashId(str: string): string {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "u" + h.toString(36);
}
export const UPDATE_ID = hashId(JSON.stringify(UPDATE_HISTORY));

/* ---------------- v2.9.28 更新弹窗个性化; v2.11.5 改为历史增量 ----------------
 * 按玩家档案里的 seenUpdates[tag] 过滤: 只弹该玩家没看过的版本。
 * 大厅铃铛展示未读提醒，点开可查看完整记录。 */
export function cmpVersion(a: string, b: string): number {
    const na = a.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    const nb = b.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(na.length, nb.length); i++) {
        const d = (na[i] ?? 0) - (nb[i] ?? 0);
        if (d !== 0) return d;
    }
    return 0;
}

/** 该玩家还没看过的更新条目(全部历史里 version > 该玩家 seenUpdates[tag] 的; 按时间从旧到新) */
export function pendingUpdates(): UpdateItem[] {
    return UPDATE_HISTORY.filter((it) => {
        const cur = CURRENT_VERSION[it.tag];
        if (!cur) return false;
        if (cmpVersion(it.version, cur) > 0) return false;      // 异常/未来版本不展示
        return cmpVersion(it.version, getSeenUpdate(it.tag)) > 0;
    });
}

/** 关闭弹窗/发给新玩家时: 把每个 tag 记为已看到它当前最新版本 */
export function markAllUpdatesSeen(): void {
    const maxByTag: Record<string, string> = {};
    for (const it of UPDATE_HISTORY) {
        const cur = CURRENT_VERSION[it.tag];
        if (!cur || cmpVersion(it.version, cur) > 0) continue;
        if (!maxByTag[it.tag] || cmpVersion(it.version, maxByTag[it.tag]) > 0) maxByTag[it.tag] = it.version;
    }
    for (const [tag, ver] of Object.entries(maxByTag)) setSeenUpdate(tag, ver);
}
