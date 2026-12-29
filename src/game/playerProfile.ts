/*
 * p了个s · 玩家档案(v2.9.28, 账号体系第 1 期)
 * ==========================================
 * 全站唯一的本地档案: localStorage["ps_player"]。
 * 第 3 期起它会被「个人 ID」的恢复码带入服务端 —— 所以结构先定好, 后面只加字段不改结构。
 *
 * 存什么:
 *   games[game]  { plays, tutorial, lastPlayAt }  各游戏玩过几局 / 新手引导是否看过
 *   seenUpdates  { [游戏名或"平台"]: "vX.Y.Z" }   更新弹窗个性化: 该玩家各 tag 上次看到的版本
 *   recent[]     最近 20 局: 游戏/难度/成绩/用时
 *
 * 约定:
 *   - 所有读写都 try/catch(隐私模式下 localStorage 会抛异常), 读失败按「新玩家」处理, 不崩
 *   - 这是「唯一的档案入口」: 各游戏不要再自己写 localStorage(旧的 hlgx_* 键只在迁移时读一次)
 */
export interface PlayRecord {
    g: string;      // 游戏: hlgx / ylgy / clgz / flgl / plgp / mlgx / llgs
    m: string;      // 难度或模式
    s: number;      // 主成绩(各游戏含义不同: 得分/通关 1/0)
    t: number;      // 用时(秒)
    at: number;     // 时间戳
}

export interface GameStat {
    plays: number;
    tutorial?: boolean;          // 新手引导是否已看/跳过
    lastPlayAt?: number;
}

export interface PlayerProfile {
    v: 1;
    code?: string;               // 个人 ID(第 3 期起)
    createdAt: number;
    updatedAt: number;
    games: Record<string, GameStat>;
    seenUpdates: Record<string, string>;
    recent: PlayRecord[];
}

const KEY = "ps_player";
const MAX_RECENT = 20;
const LEGACY_TUTORIAL_KEY = "hlgx_tutorial_done_v1";   // 化了个学旧的新手引导标记

function emptyProfile(): PlayerProfile {
    return { v: 1, createdAt: Date.now(), updatedAt: Date.now(), games: {}, seenUpdates: {}, recent: [] };
}

export function loadProfile(): PlayerProfile {
    try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
            const p = JSON.parse(raw) as PlayerProfile;
            if (p && p.v === 1 && p.games && p.seenUpdates && Array.isArray(p.recent)) return p;
        }
    } catch { /* 损坏/隐私模式: 按新玩家处理 */ }
    const p = emptyProfile();
    // 迁移: 化了个学以前的新手引导标记
    try {
        if (localStorage.getItem(LEGACY_TUTORIAL_KEY) === "1") {
            p.games.hlgx = { plays: 0, tutorial: true };
        }
    } catch { /* ignore */ }
    return p;
}

export function saveProfile(p: PlayerProfile): void {
    try {
        p.updatedAt = Date.now();
        localStorage.setItem(KEY, JSON.stringify(p));
    } catch { /* 隐私模式/配额满: 忽略 */ }
}

/** 记录一局(结算时调用一次): 局数 +1、写最近记录 */
export function recordPlay(game: string, mode: string, score: number, time: number): void {
    const p = loadProfile();
    const g = p.games[game] ?? (p.games[game] = { plays: 0 });
    g.plays += 1;
    g.lastPlayAt = Date.now();
    p.recent.unshift({ g: game, m: mode, s: score, t: time, at: Date.now() });
    if (p.recent.length > MAX_RECENT) p.recent.length = MAX_RECENT;
    saveProfile(p);
}

/** 该游戏的新手引导是否已看过(看或跳过都算) */
export function tutorialDone(game: string): boolean {
    return !!loadProfile().games[game]?.tutorial;
}

export function markTutorial(game: string): void {
    const p = loadProfile();
    const g = p.games[game] ?? (p.games[game] = { plays: 0 });
    g.tutorial = true;
    saveProfile(p);
}

/** 该 tag(游戏名或"平台")上次看到的版本; 空串 = 没看过(新玩家) */
export function getSeenUpdate(tag: string): string {
    return loadProfile().seenUpdates[tag] ?? "";
}

export function setSeenUpdate(tag: string, version: string): void {
    const p = loadProfile();
    p.seenUpdates[tag] = version;
    saveProfile(p);
}
