/*
 * 每日一关 · 公共常量与工具(v2.9.36 / D1)
 * =========================================
 * 规则: 每天 1 关, 日期决定「今天打哪个游戏 + 什么难度」; 同一日期 → 同一套题(种子确定), 所有人可比。
 * 注意: 这里的 seed / 模式派生逻辑必须与 functions/api/daily.js 保持一致(服务端校验用)。
 */
export const DAILY_GAMES = ["hlgx", "ylgy", "clgz", "flgl", "plgp", "mlgx", "llgs"] as const;   // v2.10.0 D3: 七款游戏轮换
export type DailyGame = (typeof DAILY_GAMES)[number];

/** 上海时区的「今天」(YYYY-MM-DD)。每日一关按北京时间换日, 不用 UTC。 */
export function shanghaiDate(ts: number = Date.now()): string {
    return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 日期加减天数(YYYY-MM-DD) */
export function shiftDate(date: string, delta: number): string {
    const t = Date.parse(date + "T00:00:00Z") + delta * 86400000;
    return new Date(t).toISOString().slice(0, 10);
}

/* v2.10.0: hashSeed / mulberry32 已迁到 src/game/rng.ts(统一工具), 这里再导出保持旧引用可用 */
export { hashSeed, mulberry32 } from "./rng";
import { hashSeed, mulberry32 } from "./rng";

/** 今天打哪个游戏 */
export function dailyGameFor(date: string): DailyGame {
    return DAILY_GAMES[hashSeed("game:" + date) % DAILY_GAMES.length];
}

/** 各游戏每日一关可选难度(与各游戏自身模式一致) */
export const DAILY_MODES: Record<DailyGame, readonly string[]> = {
    hlgx: ["easy", "normal", "challenge", "extreme"],
    ylgy: ["easy", "normal", "hard"],
    clgz: ["all"],
    flgl: ["easy", "normal", "hard"],
    plgp: ["easy", "normal", "hard"],
    mlgx: ["easy", "normal", "hard"],
    llgs: ["easy", "normal", "hard"],
};

/** 当日某游戏的难度(由日期派生; 与后端 daily.js 保持一致) */
export function dailyModeFor(game: DailyGame, date: string): string {
    const modes = DAILY_MODES[game];
    return modes[hashSeed(`${game}-mode:` + date) % modes.length];
}

/** 历了个史的当日难度(兼容旧调用) */
export function dailyLlgsMode(date: string): "easy" | "normal" | "hard" {
    return dailyModeFor("llgs", date) as "easy" | "normal" | "hard";
}

/** 当日历了个史的随机数生成器(题目由它产生: 同一天所有人同题) */
export function dailyRng(date: string, game: DailyGame = "llgs"): () => number {
    return mulberry32(hashSeed(`${game}-seed:${date}`));
}

export const DAILY_MODE_LABEL: Record<string, string> = { easy: "简单", normal: "标准", hard: "困难", challenge: "困难", extreme: "挑战", all: "全部" };
