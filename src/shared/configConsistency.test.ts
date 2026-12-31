/*
 * 跨端配置一致性校验 (src/shared/configConsistency.test.ts)
 * ==========================================================
 * 约定见 docs/platform/CONVENTIONS.md「十三、变量统一(单一数据源)规范」:
 * 同一组阈值/上限/白名单在前端(TS)、后端(functions JS)、脚本之间不得各写一份然后漂移。
 * 本文件读 functions 源码, 与 src 里的权威常量逐项对照; 任何一处改了忘了另一处, 测试即红。
 * (不直接 import .js 是因为 tsconfig.app 不开 allowJs)
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DAILY_GAMES, DAILY_MODES } from "./daily";
import { UPDATE_HISTORY, LATEST_UPDATES, CURRENT_VERSION } from "./updateNotice";
import { maxLettersFor, HINT_LIMIT as YLGY_HINT, MEANING_HINT_LIMIT } from "@/games/ylgy/core";
import { ROUND_CARDS_OF, HINT_LIMIT as LLGS_HINT } from "@/games/llgs/core";
import { ROUND_TOTAL as FLGL_ROUND } from "@/games/flgl/core";
import { ROUND_TOTAL as PLGP_ROUND, HINT_LIMIT as PLGP_HINT } from "@/games/plgp/core";
import { ROUND_TOTAL as MLGX_ROUND, HINT_LIMIT as MLGX_HINT } from "@/games/mlgx/core";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/** 读取 `const NAME = ["a", "b"];` 形式的字符串数组 */
function strArr(src: string, name: string): string[] {
    const m = src.match(new RegExp(`const ${name}\\s*=\\s*\\[([^\\]]*)\\]`));
    expect(m, `${name} 未找到`).toBeTruthy();
    return [...m![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

/** 读取 `NAME = 123` 形式的数字常量 */
function num(src: string, name: string): number {
    const m = src.match(new RegExp(`\\b${name}\\s*=\\s*(\\d+)`));
    expect(m, `${name} 未找到`).toBeTruthy();
    return Number(m![1]);
}

/** 读取 `const NAME = { easy: 5, hard: 6 };` 形式的数字表 */
function numMap(src: string, name: string): Record<string, number> {
    const m = src.match(new RegExp(`const ${name}\\s*=\\s*\\{([^}]*)\\}`));
    expect(m, `${name} 未找到`).toBeTruthy();
    const out: Record<string, number> = {};
    for (const kv of m![1].matchAll(/(\w+)\s*:\s*(\d+)/g)) out[kv[1]] = Number(kv[2]);
    return out;
}

const ALL_GAMES = ["hlgx", "ylgy", "clgz", "flgl", "plgp", "mlgx", "llgs"];

describe("游戏清单(单一数据源: src/shared/daily.ts DAILY_GAMES)", () => {
    it("前端每日一关清单 = 七款游戏", () => {
        expect([...DAILY_GAMES].sort()).toEqual([...ALL_GAMES].sort());
    });

    it("后端接口白名单与前端一致(playlog / daily / profile / scores)", () => {
        expect(strArr(read("functions/api/playlog.js"), "GAMES").sort()).toEqual([...ALL_GAMES].sort());
        expect(strArr(read("functions/api/daily.js"), "GAMES")).toEqual([...DAILY_GAMES]);
        expect(strArr(read("functions/api/profile.js"), "GAME_KEYS").sort()).toEqual([...ALL_GAMES].sort());
        const scores = read("functions/api/scores.js");
        const keys = [...scores.matchAll(/\{ g: "(\w+)"/g)].map((x) => x[1]);
        expect(keys.sort()).toEqual([...ALL_GAMES].sort());
    });

    it("每日一关各游戏难度表双端一致", () => {
        const src = read("functions/api/daily.js");
        const block = src.match(/const MODES = \{([\s\S]*?)\n\};/);
        expect(block, "daily.js MODES 未找到").toBeTruthy();
        const parsed: Record<string, string[]> = {};
        for (const m of block![1].matchAll(/(\w+)\s*:\s*\[([^\]]*)\]/g)) {
            parsed[m[1]] = [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
        }
        expect(parsed).toEqual(DAILY_MODES);
    });
});

describe("违禁词表双端一致(badwords.ts ↔ _lib/badwords.js)", () => {
    it("两份词表逐词相同", () => {
        const ts = [...read("src/shared/badwords.ts").matchAll(/"([^"]+)"/g)].map((x) => x[1]);
        const js = [...read("functions/_lib/badwords.js").matchAll(/"([^"]+)"/g)].map((x) => x[1]);
        expect(new Set(js)).toEqual(new Set(ts));
    });
});

describe("各游戏后端校验上限 = 前端 core 权威常量", () => {
    it("历了个史: 分数上限 = 困难 6 张事件卡(不是 5)", () => {
        const src = read("functions/llgs/api/rank.js");
        expect(num(src, "SCORE_MAX")).toBe(ROUND_CARDS_OF.hard);
        expect(num(src, "TOOLS_MAX")).toBe(LLGS_HINT);
    });

    it("配了个平: 分数上限 = 每局题数, 提示上限 = HINT_LIMIT(每局 2 次)", () => {
        const src = read("functions/plgp/api/rank.js");
        expect(num(src, "SCORE_MAX")).toBe(PLGP_ROUND);
        expect(num(src, "TOOLS_MAX")).toBe(PLGP_HINT);
    });

    it("默了个写: 分数上限 = 每局题数, 提示上限 = HINT_LIMIT", () => {
        const src = read("functions/mlgx/api/rank.js");
        expect(num(src, "SCORE_MAX")).toBe(MLGX_ROUND);
        expect(num(src, "TOOLS_MAX")).toBe(MLGX_HINT);
    });

    it("分了个类: 分数上限 = 每局卡数", () => {
        expect(num(read("functions/flgl/api/rank.js"), "SCORE_MAX")).toBe(FLGL_ROUND);
    });

    it("英了个语: 填写上限 = 词数×该难度最长词, 提示上限 = 填空提示 + 含义提示", () => {
        const src = read("functions/ylgy/api/rank.js");
        const fills = numMap(src, "FILLS_MAX");
        for (const mode of ["easy", "normal", "hard"] as const) {
            expect(fills[mode], mode).toBe(maxLettersFor(mode));
        }
        expect(num(src, "TOOLS_MAX")).toBe(YLGY_HINT + MEANING_HINT_LIMIT);
    });
});

describe("排行榜通用限值七款游戏一致", () => {
    it("SUBMIT_TTL = 3s, RANK_LIMIT = 200", () => {
        for (const g of ALL_GAMES) {
            const src = read(`functions/${g}/api/rank.js`);
            expect(num(src, "SUBMIT_TTL"), `${g} SUBMIT_TTL`).toBe(3);
            expect(num(src, "RANK_LIMIT"), `${g} RANK_LIMIT`).toBe(200);
        }
    });

    it("短窗口限频一律用 windowRate(不得用 countIncr —— KV TTL 最低 60s, 传 3 会 500)", () => {
        for (const g of ALL_GAMES) {
            const src = read(`functions/${g}/api/rank.js`);
            expect(src, `${g} 仍在使用 countIncr`).not.toMatch(/countIncr\s*\(|import\s*\{[^}]*\bcountIncr\b/);
            expect(src, `${g} 未使用 windowRate`).toMatch(/\bwindowRate\(/);
        }
    });
});

describe("玩家更新日志(历史累积 + 按玩家已阅版本增量)", () => {
    it("历史条目版本合法: tag 已知、version ≤ 当前版本、且为发布号字面量(不得引用常量)", () => {
        expect(UPDATE_HISTORY.length).toBeGreaterThan(0);
        for (const it of UPDATE_HISTORY) {
            expect(CURRENT_VERSION[it.tag], `未知 tag: ${it.tag}`).toBeTruthy();
            expect(/^v\d+\.\d+\.\d+$/.test(it.version), `${it.tag} 版本格式: ${it.version}`).toBe(true);
            expect(cmpVersionForTest(it.version, CURRENT_VERSION[it.tag]), `${it.tag} ${it.version} > 当前 ${CURRENT_VERSION[it.tag]}`).toBeLessThanOrEqual(0);
        }
        // version 字段必须是字面量字符串(出现 PLATFORM_VERSION 等常量会让旧条目随升版自动变版本号、重复弹出)
        const src = read("src/shared/updateNotice.ts");
        const start = src.indexOf("export const UPDATE_HISTORY");
        const end = src.indexOf("];", start);
        expect(src.slice(start, end)).not.toMatch(/version:\s*[A-Za-z_]/);
    });

    it("存在当前版本的最新条目; 新批次文案非空且不重复", () => {
        expect(LATEST_UPDATES.length).toBeGreaterThan(0);
        for (const it of LATEST_UPDATES) expect(it.version).toBe(CURRENT_VERSION[it.tag]);
        const texts = UPDATE_HISTORY.map((i) => i.text.trim());
        expect(texts.every((t) => t.length > 0)).toBe(true);
        expect(new Set(texts).size).toBe(texts.length);
    });
});

function cmpVersionForTest(a: string, b: string): number {
    const na = a.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    const nb = b.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(na.length, nb.length); i++) {
        const d = (na[i] ?? 0) - (nb[i] ?? 0);
        if (d !== 0) return d;
    }
    return 0;
}
