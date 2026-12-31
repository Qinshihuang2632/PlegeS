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
import { shanghaiDate, dailyGameFor, dailyModeFor } from "./daily";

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
    name?: string;               // 绑定的昵称(第 4 期起; 唯一, 服务端权威)
    createdAt: number;
    updatedAt: number;
    games: Record<string, GameStat>;
    seenUpdates: Record<string, string>;
    recent: PlayRecord[];
    daily?: { last: string; streak: number };   // 每日一关: 最近打卡日期(YYYY-MM-DD)与连续天数
    idHinted?: boolean;                          // 结算页「生成个人 ID」引导是否已关闭(一次性提示, 全站只弹一次)
}

const KEY = "ps_player";
const MAX_RECENT = 20;
const LEGACY_TUTORIAL_KEY = "hlgx_tutorial_done_v1";   // 化了个学旧的新手引导标记

function emptyProfile(): PlayerProfile {
    return { v: 1, createdAt: Date.now(), updatedAt: Date.now(), games: {}, seenUpdates: {}, recent: [] };
}

/** 本地记一下每日一关打卡状态(与服务器一致: {last: 日期, streak}) */
export function setDailyLocal(date: string, streak: number): void {
    const p = loadProfile();
    p.daily = { last: date, streak };
    saveProfile(p);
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
    /* v2.10.0 D3: 每日一关 —— 页面带 ?daily=1 且今日轮到该游戏时, 结算顺带提交到每日榜
       (历了个史另有带令牌的专属提交流程, 此处跳过避免重复提交) */
    try {
        if (game !== "llgs" && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("daily") === "1") {
            const date = shanghaiDate();
            if (dailyGameFor(date) === game && mode === dailyModeFor(game as never, date) && p.code && p.name) {
                void fetch("/api/daily", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "submit", date, game, mode, code: p.code, score, time }),
                }).then((r) => r.json()).then((d) => {
                    if (d && (d.ok || d.already)) setDailyLocal(date, Number(d.streak) || 0);
                }).catch(() => { /* 每日榜上报失败不影响本地记录 */ });
            }
        }
    } catch { /* ignore */ }
}

/** 结算页「生成个人 ID」引导: 未绑定个人 ID 且没关过这条提示、且不是每日一关页面时才显示 */
export function shouldShowIdHint(): boolean {
    try {
        const p = loadProfile();
        if (p.code || p.idHinted) return false;
        if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("daily") === "1") return false;
        return true;
    } catch { return false; }
}

/** 关闭结算页的绑定引导(「去生成」与「以后再说」都算, 之后不再弹) */
export function markIdHinted(): void {
    const p = loadProfile();
    if (!p.idHinted) { p.idHinted = true; saveProfile(p); }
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

/* ---------------- 第 3 期: 个人 ID 与服务端同步 ---------------- */

/** 版本号比较: v2.9.20 > v2.9.18(按数字段) */
export function compareVersion(a: string, b: string): number {
    const na = a.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    const nb = b.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(na.length, nb.length); i++) {
        const d = (na[i] ?? 0) - (nb[i] ?? 0);
        if (d !== 0) return d;
    }
    return 0;
}

/** 界面展示用的掩码: 只显示首尾各 4 位 */
export function maskId(code: string): string {
    if (!code) return "";
    const s = code.replace(/-/g, "");
    if (s.length !== 12) return "••••-••••-••••";
    return `${s.slice(0, 4)}-••••-${s.slice(8, 12)}`;
}

export interface SyncResult { ok: boolean; msg?: string; code?: string; conflict?: boolean }

/** 合并两份档案(本地 vs 服务端): 取"更完整"的一方, 不丢失任何一边的记录 */
export function mergeProfiles(local: PlayerProfile, remote: PlayerProfile): PlayerProfile {
    const out: PlayerProfile = {
        v: 1,
        code: local.code || remote.code,
        idHinted: !!(local.idHinted || remote.idHinted),
        createdAt: Math.min(local.createdAt || remote.createdAt, remote.createdAt || local.createdAt),
        updatedAt: Math.max(local.updatedAt, remote.updatedAt),
        games: {},
        seenUpdates: {},
        recent: [],
    };
    for (const g of new Set([...Object.keys(local.games), ...Object.keys(remote.games)])) {
        const a = local.games[g], b = remote.games[g];
        out.games[g] = {
            plays: Math.max(a?.plays ?? 0, b?.plays ?? 0),
            tutorial: !!(a?.tutorial || b?.tutorial),
            lastPlayAt: Math.max(a?.lastPlayAt ?? 0, b?.lastPlayAt ?? 0) || undefined,
        };
    }
    for (const k of new Set([...Object.keys(local.seenUpdates), ...Object.keys(remote.seenUpdates)])) {
        const a = local.seenUpdates[k] ?? "", b = remote.seenUpdates[k] ?? "";
        out.seenUpdates[k] = compareVersion(a, b) >= 0 ? a : b;
    }
    const seen = new Set<string>();
    out.recent = [...local.recent, ...remote.recent]
        .sort((x, y) => y.at - x.at)
        .filter((r) => { const k = `${r.g}|${r.m}|${r.at}`; if (seen.has(k)) return false; seen.add(k); return true; })
        .slice(0, MAX_RECENT);
    return out;
}

/** 生成个人 ID: 把当前本地档案上传为新档案; 成功后写入本地 code(完整 ID 只在这里返回一次) */
export async function createPersonalId(): Promise<SyncResult> {
    const p = loadProfile();
    try {
        const res = await fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "create", profile: p }),
        });
        const d = await res.json().catch(() => null);
        if (!res.ok || !d?.ok) return { ok: false, msg: d?.msg ?? "生成失败,请稍后再试" };
        const now = loadProfile();
        now.code = d.code;
        saveProfile(now);
        return { ok: true, code: d.code };
    } catch {
        return { ok: false, msg: "网络异常,请稍后再试" };
    }
}

/** 用个人 ID 恢复档案: 拉到后与本地合并(本地无数据则直接覆盖) */
export async function restorePersonalId(raw: string): Promise<SyncResult> {
    const code = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (code.length !== 12) return { ok: false, msg: "个人 ID 应为 12 位(形如 ABCD-EFGH-JKLM)" };
    try {
        const res = await fetch(`/api/profile?code=${encodeURIComponent(code)}`);
        const d = await res.json().catch(() => null);
        if (!res.ok || !d?.ok) return { ok: false, msg: d?.msg ?? "找不到这个个人 ID" };
        const local = loadProfile();
        const merged = mergeProfiles(local, d.profile as PlayerProfile);
        merged.code = d.profile.code ?? `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;
        saveProfile(merged);
        return { ok: true, code: merged.code };
    } catch {
        return { ok: false, msg: "网络异常,请稍后再试" };
    }
}

/** 把本地档案推到服务端(需要已有 code); 冲突时合并后重试一次 */
export async function pushProfile(): Promise<SyncResult> {
    const p = loadProfile();
    if (!p.code) return { ok: false, msg: "尚未生成个人 ID" };
    try {
        const res = await fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "save", code: p.code, profile: p, updatedAt: p.updatedAt }),
        });
        const d = await res.json().catch(() => null);
        if (res.status === 409 && d?.conflict && d.profile) {
            const merged = mergeProfiles(loadProfile(), d.profile as PlayerProfile);
            merged.code = p.code;
            saveProfile(merged);
            const res2 = await fetch("/api/profile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "save", code: p.code, profile: merged, updatedAt: merged.updatedAt }),
            });
            const d2 = await res2.json().catch(() => null);
            return res2.ok && d2?.ok ? { ok: true } : { ok: false, msg: d2?.msg ?? "保存失败" };
        }
        if (!res.ok || !d?.ok) return { ok: false, msg: d?.msg ?? "保存失败" };
        return { ok: true };
    } catch {
        return { ok: false, msg: "网络异常,请稍后再试" };
    }
}

/** 清除本机绑定(个人 ID 保留在服务端, 之后可用它重新恢复) */
export function clearLocalId(): void {
    const p = loadProfile();
    delete p.code;
    saveProfile(p);
}


/* ---------------- 第 4 期: uid 与昵称绑定 ---------------- */

/** 个人 ID → 对外可展示的 uid(FNV-1a 32 位 hex, 不可逆): 榜单条目用它归属到人 */
export function uidOf(code: string): string {
    const s = String(code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (!s) return "";
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
}

/** 当前玩家的 uid(未绑定个人 ID 时为空串) */
export function myUid(): string {
    return uidOf(loadProfile().code ?? "");
}

export interface BindNameResult { ok: boolean; msg?: string; name?: string; legacy?: boolean }

/** 绑定/更换昵称(全局唯一; 改名 7 天冷却; 首次绑定旧榜昵称会返回 legacy=true) */
export async function bindNickname(raw: string): Promise<BindNameResult> {
    const p = loadProfile();
    if (!p.code) return { ok: false, msg: "请先生成个人 ID" };
    try {
        const res = await fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "bindName", code: p.code, name: raw }),
        });
        const d = await res.json().catch(() => null);
        if (!res.ok || !d?.ok) return { ok: false, msg: d?.msg ?? "绑定失败,请稍后再试" };
        const now = loadProfile();
        now.name = d.name;
        saveProfile(now);
        try { localStorage.setItem("hlgx_name", d.name); } catch { /* 让各游戏的昵称与绑定名一致 */ }
        return { ok: true, name: d.name, legacy: !!d.legacy };
    } catch {
        return { ok: false, msg: "网络异常,请稍后再试" };
    }
}


/** 已绑定个人 ID 且已绑定昵称 → 返回昵称; 否则返回 ""(局内据此隐藏可编辑的昵称栏, 改名走 /me) */
export function boundName(): string {
    const p = loadProfile();
    return p.code && p.name ? p.name : "";
}
