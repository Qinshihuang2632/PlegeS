/*
 * 平台更新日志(玩家弹窗数据源) (src/shared/updateNotice.ts)
 * ========================================================
 * 约定(2026-09-05 确立, 见 docs/platform/CONVENTIONS.md「常规更新路径」):
 *   每次更新(平台或任意游戏)在 git 同步前, 由模型生成本文件的「玩家视角」更新条目
 *   交用户检查确认; 玩家打开平台时若 UPDATE_ID 变化则弹一次更新日志, 关闭后不再弹。
 * UPDATE_ID(v2.9.5 修复) = 「日志内容哈希」—— 条目不变则不重复弹(旧版按版本拼接,
 *   版本一变就重弹, 即使日志内容与上次完全相同)。
 * 维护方式: 每次更新重写 UPDATE_ITEMS 为「本批」改动(玩家视角, 不写内部术语), 旧条目清除。
 */
import { CLGZ_VERSION } from "@/games/clgz/version";
import { MLGX_VERSION } from "@/games/mlgx/version";
import { FLGL_VERSION } from "@/games/flgl/version";
import { LLGS_VERSION } from "@/games/llgs/version";
import { YLGY_VERSION } from "@/games/ylgy/version";
import { PLGP_VERSION } from "@/games/plgp/version";
import { APP_VERSION, PLATFORM_VERSION } from "@/version";
import { getSeenUpdate, setSeenUpdate, loadProfile } from "@/shared/playerProfile";

export interface UpdateItem {
    tag: string;      // 游戏/平台名
    version: string;
    text: string;     // 玩家视角的一句话说明
}

export const UPDATE_SEEN_KEY = "hlgx_update_seen";

export const UPDATE_ITEMS: UpdateItem[] = [
    // v2.11.0 / ylgy v1.7.0 / mlgx v1.4.0 批次: 账号互通 + 认领审核 + 英了个语/默了个写题库更新
    { tag: "平台", version: PLATFORM_VERSION, text: "结算后会提示一次「多端可登录互通的账号」：生成个人 ID 后，换设备或清缓存也能找回记录；已绑定或点「以后再说」后不再提示。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "「我的成绩」现在按手游榜 / 端游榜分别显示名次与用时（例如：手游排名1/27，25s；没有上榜显示「排名无」）。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "新增「认领其他昵称的记录」：在「我的档案」里从「尚未被申领的昵称」列表中逐个勾选申请（可取消选取），管理员审核通过后这些记录会归入你的账号。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "排行榜地址改为 /rank/<游戏缩写>（如 /rank/hlgx、/rank/ylgy），旧链接会自动跳转。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "英语学科页新增「错词斩」敬请期待卡片，语文学科页新增「无限飞花令（暂定名）」敬请期待卡片（暂不可进入）。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "修复排行榜页面打不开的问题。" },
    { tag: "英了个语", version: YLGY_VERSION, text: "词库新增长单词与复合词；三档难度重做：简单以常用短词为主，标准混入长词，困难改为 6 个长词为主的挑战。" },
    { tag: "默了个写", version: MLGX_VERSION, text: "题库补齐 124 条理解性题干，并按审校意见修订了《论语》《劝学》等部分题干与紧邻关系。" },
];
function hashId(str: string): string {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "u" + h.toString(36);
}

/* 各游戏当前版本(v2.9.14): 版本对不上的条目视为"旧批次", 不弹也不进更新日志页 */
const CURRENT_VERSION: Record<string, string> = {
    "平台": PLATFORM_VERSION,
    "化了个学": APP_VERSION,
    "英了个语": YLGY_VERSION,
    "错了个字": CLGZ_VERSION,
    "配了个平": PLGP_VERSION,
    "默了个写": MLGX_VERSION,
    "分了个类": FLGL_VERSION,
    "历了个史": LLGS_VERSION,
};
export const LATEST_UPDATES: UpdateItem[] = UPDATE_ITEMS.filter((i) => CURRENT_VERSION[i.tag] === i.version);

export const UPDATE_ID = hashId(JSON.stringify(LATEST_UPDATES));

/* ---------------- v2.9.28 更新弹窗个性化 ----------------
 * 以前是「全局哈希变了就弹」, 所有人看到同一批。
 * 现在按玩家档案里的 seenUpdates[tag] 过滤: 只弹该玩家没看过的版本。
 * 新玩家首次进来不弹(已静默记账), 免得把历史全灌给他。 */
export function cmpVersion(a: string, b: string): number {
    const na = a.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    const nb = b.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(na.length, nb.length); i++) {
        const d = (na[i] ?? 0) - (nb[i] ?? 0);
        if (d !== 0) return d;
    }
    return 0;
}

/** 该玩家还没看过的更新条目(按 seenUpdates 里的版本比较) */
export function pendingUpdates(): UpdateItem[] {
    return LATEST_UPDATES.filter((it) => cmpVersion(it.version, getSeenUpdate(it.tag)) > 0);
}

/** 关闭弹窗/发给新玩家时: 把当前所有 tag 记为已看到 */
export function markAllUpdatesSeen(): void {
    for (const it of LATEST_UPDATES) setSeenUpdate(it.tag, it.version);
}

/** 全新玩家(没有任何游玩/任何 seen 记录) → 静默记为已看, 不弹历史 */
export function seedUpdatesForNewPlayer(): void {
    try {
        const p = loadProfile();
        const opened = Object.keys(p.seenUpdates).length > 0;
        const played = Object.keys(p.games).length > 0;
        if (!opened && !played) markAllUpdatesSeen();
    } catch { /* ignore */ }
}
