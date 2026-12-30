/*
 * 每日一关 · 公共常量与工具(v2.9.36 / D1)
 * =========================================
 * 规则: 每天 1 关, 日期决定「今天打哪个游戏 + 什么难度」; 同一日期 → 同一套题(种子确定), 所有人可比。
 * 注意: 这里的 seed / 模式派生逻辑必须与 functions/api/daily.js 保持一致(服务端校验用)。
 */
export const DAILY_GAMES = ["llgs"] as const;   // D1 只接历了个史; D3 再接其它游戏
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

/** FNV-1a 32 位: 字符串 → 无符号整数种子 */
export function hashSeed(s: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
}

/** mulberry32: 可复现的 PRNG(同一 seed → 同一序列) */
export function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** 今天打哪个游戏 */
export function dailyGameFor(date: string): DailyGame {
    return DAILY_GAMES[hashSeed("game:" + date) % DAILY_GAMES.length];
}

/** 今天历了个史的难度(三档轮换) */
export function dailyLlgsMode(date: string): "easy" | "normal" | "hard" {
    return (["easy", "normal", "hard"] as const)[hashSeed("llgs-mode:" + date) % 3];
}

/** 当日历了个史的随机数生成器(题目由它产生: 同一天所有人同题) */
export function dailyRng(date: string, game: DailyGame = "llgs"): () => number {
    return mulberry32(hashSeed(`${game}-seed:${date}`));
}

export const DAILY_MODE_LABEL: Record<string, string> = { easy: "简单", normal: "标准", hard: "困难" };
