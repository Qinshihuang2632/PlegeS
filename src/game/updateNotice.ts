/*
 * 平台更新日志(玩家弹窗数据源) (src/game/updateNotice.ts)
 * ========================================================
 * 约定(2026-09-05 确立, 见 docs/CONVENTIONS.md「常规更新路径」):
 *   每次更新(平台或任意游戏)在 git 同步前, 由模型生成本文件的「玩家视角」更新条目
 *   交用户检查确认; 玩家打开平台时若 UPDATE_ID 变化则弹一次更新日志, 关闭后不再弹。
 * UPDATE_ID(v2.9.5 修复) = 「日志内容哈希」—— 条目不变则不重复弹(旧版按版本拼接,
 *   版本一变就重弹, 即使日志内容与上次完全相同)。
 * 维护方式: 每次更新重写 UPDATE_ITEMS 为「本批」改动(玩家视角, 不写内部术语), 旧条目清除。
 */
import { CLGZ_VERSION } from "@/game3/version";
import { MLGX_VERSION } from "@/game6/version";
import { FLGL_VERSION } from "@/game4/version";
import { LLGS_VERSION } from "@/game7/version";
import { APP_VERSION, PLATFORM_VERSION } from "@/version";
import { getSeenUpdate, setSeenUpdate, loadProfile } from "@/game/playerProfile";

export interface UpdateItem {
    tag: string;      // 游戏/平台名
    version: string;
    text: string;     // 玩家视角的一句话说明
}

export const UPDATE_SEEN_KEY = "hlgx_update_seen";

export const UPDATE_ITEMS: UpdateItem[] = [
    // 维护约定: 只列「本批」改动。v2.9.14 起另加一道保险 —— 版本对不上的条目会被过滤(见 LATEST_UPDATES),
    // 因为此前几轮都是往数组尾部追加、忘了清旧条目, 导致弹窗里混着老更新内容。
    { tag: "平台", version: PLATFORM_VERSION, text: "所有游戏统一成「先选难度、确认昵称和要不要上榜,再点开始」——点开卡片不再直接开局,开打前也看不到题目,但能看到这局几道题、考什么。开局屏上那个单字大字(「平」「类」)去掉了。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "大厅页脚新增「更新日志」,随时能回看每个游戏和平台最近一次更新改了什么,不用再靠记性。" },
    { tag: "默了个写", version: MLGX_VERSION, text: "加了开局屏:先选难度、确认昵称和要不要上榜,点「开始默写」才生成题目并计时(以前打开页面就开始跑,还没选难度)。顺便修了「第一局打完必定提示成绩提交失败」的问题。" },
    { tag: "历了个史", version: LLGS_VERSION, text: "计时精确到 0.1 秒(以前整数秒,5.1 秒和 5.9 秒会并列);「用时过短」的门槛也按真实水平重新定了。" },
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
    "错了个字": CLGZ_VERSION,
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
