/*
 * 种子化验收测试(v2.10.0)
 * 同种子 → 同一局; 不同种子 → 不同局。核心逻辑(各游戏 newGame)必须满足, 否则每日一关/复现不可用。
 */
import { describe, expect, it } from "vitest";
import { hashSeed, rngFromSeed } from "./rng";
import { HuaGame } from "./core";
import { YlgyGame } from "@/game2/core";
import { newGame as flglNew } from "@/game4/core";
import { newGame as plgpNew } from "@/game5/core";
import { MlgxGame } from "@/game6/core";
import { newGame as llgsNew } from "@/game7/core";

const snap = {
    hlgx: (rng: () => number) => { const g = new HuaGame("normal"); g.newGame(rng); return g.tiles.map((t) => t.sub.n).join("|"); },
    ylgy: (rng: () => number) => { const g = new YlgyGame("normal", rng); return g.words.map((w) => w.word).join("|") + "#" + g.puzzle.map((r) => r.join("")).join("/"); },
    flgl: (rng: () => number) => JSON.stringify(flglNew("normal", rng).deck.map((x) => x.n)),
    plgp: (rng: () => number) => JSON.stringify(plgpNew("normal", rng).deck),
    mlgx: (rng: () => number) => JSON.stringify(new MlgxGame("normal", rng).qs),
    llgs: (rng: () => number) => JSON.stringify(llgsNew("normal", rng).cols.map((c) => c.map((x) => x.ev.n))),
};

describe("种子化验收: 同种子同局 / 不同种子不同局", () => {
    for (const [name, fn] of Object.entries(snap)) {
        it(`${name}: rngFromSeed 两次生成结果一致`, () => {
            expect(fn(rngFromSeed("seed-" + name))).toEqual(fn(rngFromSeed("seed-" + name)));
        });
        it(`${name}: 不同种子结果不同`, () => {
            const a = fn(rngFromSeed("a-" + name));
            const b = fn(rngFromSeed("b-" + name));
            expect(a).not.toEqual(b);
        });
    }
    it("hashSeed 稳定 / rngFromSeed 可复现", () => {
        expect(hashSeed("hello")).toBe(hashSeed("hello"));
        const a = rngFromSeed("x"); const b = rngFromSeed("x");
        expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    });
});
