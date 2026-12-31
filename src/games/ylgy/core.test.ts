/*
 * p了个s · 英了个语 核心逻辑测试 (Vitest)
 * ==========================================
 * 覆盖: 词库课标性、交叉网格生成(词数/交叉一致性/不重复/词库合法)、
 * 唯一解保证(三难度)、挖空与预填、填写/校验/扣血/胜负、提示道具。
 * 运行: npx vitest run --pool=forks
 */
import { describe, expect, it } from "vitest";
import { HINT_LIMIT, MEANING_HINT_LIMIT, YlgyGame, YLGY_DIFFICULTIES, buildCross, dictFor, meaningOf, solveCross, type PlacedWord } from "./core";
import { YLGY_WORDS, YLGY_WORDS_HARD, YLGY_LONG_WORDS } from "./words";

/* 词所占格子 */
function cellsOf(w: PlacedWord): [number, number][] {
    const cells: [number, number][] = [];
    for (let s = 0; s < w.word.length; s++)
        cells.push(w.dir === "h" ? [w.r, w.c + s] : [w.r + s, w.c]);
    return cells;
}

/* 并查集: 词之间若共享任意格即连通; 要求全部词属同一连通分量(连成一个图形) */
function isConnected(words: PlacedWord[]): boolean {
    const n = words.length;
    if (n <= 1) return true;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const union = (a: number, b: number) => { parent[find(a)] = find(b); };
    const owner = new Map<string, number>();
    for (let i = 0; i < n; i++) {
        for (const [r, c] of cellsOf(words[i])) {
            const key = `${r},${c}`;
            if (owner.has(key)) union(i, owner.get(key)!);
            else owner.set(key, i);
        }
    }
    const root = find(0);
    return words.every((_, i) => find(i) === root);
}

describe("词库(课标及衍生)", () => {
    it("4/5/6 字母词库均 ≥100 且全部小写、无重复", () => {
        for (const n of [4, 5, 6]) {
            const ylgy = YLGY_WORDS[n];
            expect(ylgy.length).toBeGreaterThanOrEqual(100);
            expect(new Set(ylgy).size).toBe(ylgy.length);
            expect(ylgy.every(w => /^[a-z]+$/.test(w) && w.length === n)).toBe(true);
        }
    });

    it("难词表全部取自课标 5 字母主词库(课标及衍生占比 100%)", () => {
        const base = new Set(YLGY_WORDS[5]);
        expect(YLGY_WORDS_HARD.length).toBeGreaterThanOrEqual(100);
        expect(YLGY_WORDS_HARD.every(w => w.length === 5)).toBe(true);
        expect(YLGY_WORDS_HARD.every(w => base.has(w))).toBe(true);
    });

    it("v1.7.0 长词/复合词池: 分层齐全、无重复、全部有释义; 删除词不在池内", () => {
        const all: string[] = [];
        for (const mode of ["easy", "normal", "hard"] as const) {
            const list = YLGY_LONG_WORDS[mode];
            expect(list.length, mode).toBeGreaterThan(0);
            expect(new Set(list).size).toBe(list.length);
            expect(list.every(w => /^[a-z]+$/.test(w))).toBe(true);
            for (const w of list) expect(meaningOf(w), `${mode} 长词 ${w} 缺释义`).not.toBeNull();
            all.push(...list);
        }
        expect(new Set(all).size).toBe(all.length);            // 三个池互不重复
        expect(all).not.toContain("supermarket");              // 批注【删】
        expect(all).not.toContain("unhappy");                  // 批注【删】
        expect(YLGY_LONG_WORDS.easy).toContain("unable");
        expect(YLGY_LONG_WORDS.normal).toContain("education");
        expect(YLGY_LONG_WORDS.hard).toContain("information");
                expect(YLGY_LONG_WORDS.hard).toContain("headquarters"); // 新复合词
        expect(all).not.toContain("international");           // 13 字母破坏布局, 已删
    });
});

describe("交叉单词网格生成(自由图形)", () => {
    it("三种难度均可生成指定词数网格: 词不重复、全部在词库、交叉点字母一致", () => {
        for (const mode of ["easy", "normal", "hard"] as const) {
            const d = YLGY_DIFFICULTIES[mode];
            const dict = dictFor(mode);
            const set = new Set(dict);
            const built = buildCross(d.words, dict);
            expect(built, `${mode} 生成失败`).not.toBeNull();
            expect(built!.words.length).toBe(d.words);
            // 词不重复
            const names = built!.words.map(w => w.word);
            expect(new Set(names).size).toBe(names.length);
            // 词库合法
            for (const w of built!.words) expect(set.has(w.word)).toBe(true);
            // 交叉一致性: 每个占用格字母唯一(同一格在不同词中字母一致)
            for (const [k, v] of built!.map) {
                const [r, c] = k.split(",").map(Number);
                const letters = built!.words
                    .filter(w => {
                        if (w.dir === "h") return w.r === r && w.c <= c && c < w.c + w.word.length;
                        return w.c === c && w.r <= r && r < w.r + w.word.length;
                    })
                    .map(w => {
                        const s = w.dir === "h" ? c - w.c : r - w.r;
                        return w.word[s];
                    });
                expect(letters.length).toBeGreaterThanOrEqual(1);
                for (const L of letters) expect(L, `交叉格(${r},${c}) 字母冲突`).toBe(v);
            }
            // 自由图形: 存在未占用格(非全填)
            const total = built!.H * built!.W;
            const occ = built!.map.size;
            expect(occ).toBeLessThan(total);
        }
    });
});

describe("单词连通成图(回归: 修前 ~96% 网格是断开的)", () => {
    it("buildCross 生成的所有词共享格子、连成单一连通图形", () => {
        for (const mode of ["easy", "normal", "hard"] as const) {
            const d = YLGY_DIFFICULTIES[mode];
            const dict = dictFor(mode);
            for (let t = 0; t < 40; t++) {
                const built = buildCross(d.words, dict, d.maxDim);
                expect(built, `${mode} 生成失败`).not.toBeNull();
                expect(isConnected(built!.words), `${mode} 第${t}次: 词未连通`).toBe(true);
            }
        }
    });

    it("网格尺寸受 maxDim 约束: H、W 均不超上限(图形紧凑)", () => {
        for (const mode of ["easy", "normal", "hard"] as const) {
            const d = YLGY_DIFFICULTIES[mode];
            const dict = dictFor(mode);
            for (let t = 0; t < 40; t++) {
                const built = buildCross(d.words, dict, d.maxDim);
                expect(built, `${mode} 生成失败`).not.toBeNull();
                expect(built!.H, `${mode} H=${built!.H} > ${d.maxDim}`).toBeLessThanOrEqual(d.maxDim);
                expect(built!.W, `${mode} W=${built!.W} > ${d.maxDim}`).toBeLessThanOrEqual(d.maxDim);
            }
        }
    });
});

describe("棋盘良构性(无不成词假词: 每段≥2连字必须是已定义词)", () => {
    it("三难度生成的网格中, 任意横/纵≥2连字段都恰是某个已定义词", () => {
        for (const mode of ["easy", "normal", "hard"] as const) {
            for (let t = 0; t < 40; t++) {
                const g = new YlgyGame(mode);
                const hWords = new Set<string>(), vWords = new Set<string>();
                for (const w of g.words) (w.dir === "h" ? hWords : vWords).add(`${w.r},${w.c},${w.word.length}`);
                // 横向段: 任意≥2连字必须对应某横词
                for (let r = 0; r < g.H; r++) {
                    let c = 0;
                    while (c < g.W) {
                        if (!g.occupied[r][c]) { c++; continue; }
                        const start = c;
                        while (c < g.W && g.occupied[r][c]) c++;
                        const len = c - start;
                        if (len >= 2) expect(hWords.has(`${r},${start},${len}`), `${mode} 行${r} 段长${len} 非已定义横词`).toBe(true);
                    }
                }
                // 纵向段
                for (let c = 0; c < g.W; c++) {
                    let r = 0;
                    while (r < g.H) {
                        if (!g.occupied[r][c]) { r++; continue; }
                        const start = r;
                        while (r < g.H && g.occupied[r][c]) r++;
                        const len = r - start;
                        if (len >= 2) expect(vWords.has(`${start},${c},${len}`), `${mode} 列${c} 段长${len} 非已定义竖词`).toBe(true);
                    }
                }
            }
        }
    });
});

describe("唯一解保证(无逻辑漏洞)", () => {
    it("三种难度生成的题面均恰有 1 个解", () => {
        for (const mode of ["easy", "normal", "hard"] as const) {
            for (let t = 0; t < 6; t++) {
                const g = new YlgyGame(mode);
                const dict = dictFor(mode);
                const sols = solveCross(g.occupied, g.puzzle, g.words, dict);
                expect(sols.length, `${mode} 第${t}局解数=${sols.length}`).toBe(1);
                // 唯一解 = 答案
                const expectGrid = g.occupied.map((row, r) =>
                    row.map((occ, c) => (occ ? g.cellAnswer(r, c) : "")));
                expect(sols[0].join("|")).toBe(expectGrid.map(row => row.join("")).join("|"));
            }
        }
    });
});

describe("游戏流程", () => {
    it("v1.7.0 难度参数: 4/6/6 词, 三轴重做的提示配额与网格上限", () => {
        expect(YLGY_DIFFICULTIES.easy.words).toBe(4);
        expect(YLGY_DIFFICULTIES.normal.words).toBe(6);
        expect(YLGY_DIFFICULTIES.hard.words).toBe(6);       // 长词交叉占空间大, 由 8 降到 6
        expect(YLGY_DIFFICULTIES.easy.known).toEqual([99, 3, 2, 2]);      // 99 = 首词全提示
        expect(YLGY_DIFFICULTIES.normal.known).toEqual([5, 5, 3, 3, 2, 2]);
        expect(YLGY_DIFFICULTIES.hard.known).toEqual([2, 2, 2, 1, 1, 1]);
        expect(YLGY_DIFFICULTIES.easy.maxDim).toBe(8);
        expect(YLGY_DIFFICULTIES.normal.maxDim).toBe(10);
        expect(YLGY_DIFFICULTIES.hard.maxDim).toBe(12);     // 最长词 12 字母(13 字母 international 已按用户指示删除)
        for (const mode of ["easy", "normal", "hard"] as const)
            expect(YLGY_DIFFICULTIES[mode].known.every(k => k >= 1)).toBe(true);
    });

    it("开局: 未占用格不可填/不可点, 预填格不可改, 每词已知字母数 = 配额", () => {
        const g = new YlgyGame("easy");
        expect(g.words.length).toBe(4);
        // 未占用格不可填
        for (let r = 0; r < g.H; r++)
            for (let c = 0; c < g.W; c++)
                if (!g.occupied[r][c]) expect(g.fill(r, c, "a")).toBe(false);
        // 预填格不可改
        for (let r = 0; r < g.H; r++)
            for (let c = 0; c < g.W; c++)
                if (g.puzzle[r][c] !== null) {
                    expect(g.fill(r, c, "z")).toBe(false);
                    expect(g.grid[r][c]).toBe(g.puzzle[r][c]);
                }
        // 每词已知字母数 ≥ 配额 min(known[wi], 词长)(简单首词 known=99 → 该词全提示)
        for (let wi = 0; wi < g.words.length; wi++) {
            const known = g.wordCells(wi).filter(([r, c]) => g.puzzle[r][c] !== null).length;
            const len = g.wordCells(wi).length;
            expect(known, `词${wi} 已知字母数=${known}`).toBeGreaterThanOrEqual(Math.min(YLGY_DIFFICULTIES.easy.known[wi], len));
            if (wi === 0) expect(known).toBe(len);
        }
        expect(g.totalBlanks).toBeGreaterThanOrEqual(4);   // v1.4.0: 简单总空格 ≥4
        // v1.4.0: 至少一个交叉格(两个词的共用字母)被挖空
        const crossBlank = g.occupied.some((row, r) => row.some((occ, c) => {
            if (!occ || g.puzzle[r][c] !== null) return false;
            let n = 0;
            for (let wi = 0; wi < g.words.length; wi++)
                if (g.wordCells(wi).some(([rr, cc]) => rr === r && cc === c)) n++;
            return n >= 2;
        }));
        expect(crossBlank).toBe(true);
    });

    it("按答案填写全部空格 → 通关; 填错使词非法 → 扣血", () => {
        const g = new YlgyGame("easy");
        for (let r = 0; r < g.H; r++)
            for (let c = 0; c < g.W; c++)
                if (g.occupied[r][c] && g.grid[r][c] === null) g.fill(r, c, g.cellAnswer(r, c));
        expect(g.win).toBe(true);

        const g2 = new YlgyGame("easy");
        // 找一个只属于单一词的占用空格(非交叉点): 填错后只让这 1 个词变非法 → 恰好扣 1 血
        const pickBlank = (): [number, number] => {
            const single: [number, number][] = [];
            for (let r = 0; r < g2.H; r++)
                for (let c = 0; c < g2.W; c++) {
                    if (!(g2.occupied[r][c] && g2.grid[r][c] === null && g2.puzzle[r][c] === null)) continue;
                    const cnt = g2.words.filter((_, i) =>
                        g2.wordCells(i).some(([rr, cc]) => rr === r && cc === c)).length;
                    if (cnt === 1) single.push([r, c]);
                }
            return single.length ? single[0] : [-1, -1];
        };
        const [br, bc] = pickBlank();
        expect(br, "应存在非交叉空格").toBeGreaterThanOrEqual(0);
        const wi = g2.words.findIndex((_, i) => g2.wordCells(i).some(([rr, cc]) => rr === br && cc === bc));
        const ans = g2.cellAnswer(br, bc);
        g2.fill(br, bc, ans === "a" ? "b" : "a");
        // 填满该词其余格 → 整词非法 → 扣 1 血
        for (const [rr, cc] of g2.wordCells(wi)) {
            if (g2.grid[rr][cc] === null) g2.fill(rr, cc, g2.cellAnswer(rr, cc));
        }
        // v1.6.0: 填满但非参考答案 → 不锁定不扣血(是否真实单词待 AI 检测)
        expect(g2.wordDone[wi]).toBe(false);
        expect(g2.wordBad[wi]).toBe(false);
        expect(g2.hp).toBe(3);
        expect(g2.win).toBe(false);
        // AI 判定为非法(confirmWord false) → 扣 1 血 + 判错时间戳
        g2.confirmWord(wi, false);
        expect(g2.wordBad[wi]).toBe(true);
        expect(g2.hp).toBe(2);
        expect(g2.win).toBe(false);
    });

    it("v1.6.0 参考答案比对: 非参考词待 AI 检测不扣血; confirmWord(false) 扣血红2s; confirmWord(true) 锁定; 改对 → 变绿通关", () => {
        const g = new YlgyGame("easy");
        const pickSingleBlank = (): [number, number] => {
            for (let r = 0; r < g.H; r++)
                for (let c = 0; c < g.W; c++) {
                    if (!(g.occupied[r][c] && g.grid[r][c] === null && g.puzzle[r][c] === null)) continue;
                    const cnt = g.words.filter((_, i) =>
                        g.wordCells(i).some(([rr, cc]) => rr === r && cc === c)).length;
                    if (cnt === 1) return [r, c];
                }
            return [-1, -1];
        };
        const [br, bc] = pickSingleBlank();
        expect(br, "应存在非交叉空格").toBeGreaterThanOrEqual(0);
        const wi = g.words.findIndex((_, i) => g.wordCells(i).some(([rr, cc]) => rr === br && cc === bc));
        const ans = g.cellAnswer(br, bc);
        // 换一个不同于答案的字母填满 → 待 AI 检测: 不锁定不扣血
        const wrongCh = ans === "a" ? "b" : "a";
        g.fill(br, bc, wrongCh);
        for (const [rr, cc] of g.wordCells(wi)) if (g.grid[rr][cc] === null) g.fill(rr, cc, g.cellAnswer(rr, cc));
        expect(g.wordDone[wi]).toBe(false);
        expect(g.hp).toBe(3);
        // AI 判非法 → confirmWord(false): 扣 1 血 + 判错时间戳(红 2 秒)
        g.confirmWord(wi, false);
        expect(g.hp).toBe(2);
        expect(g.wordBad[wi]).toBe(true);
        expect(g.wordBadAt[wi]).not.toBeNull();
        expect(Date.now() - (g.wordBadAt[wi] ?? 0)).toBeLessThan(5000);
        // 擦除重填另一个非参考字母再填满 → 重新待检测(不自动扣血); AI 再判非法 → 再扣 1 血
        g.erase(br, bc);
        expect(g.hp).toBe(2);
        g.fill(br, bc, wrongCh);
        expect(g.hp).toBe(2);                       // 重填非参考词 → 等待 AI, 不同步扣血
        g.confirmWord(wi, false);
        expect(g.hp).toBe(1);                       // AI 再次判非法 → 继续扣血
        expect(g.wordBadAt[wi]).not.toBeNull();
        // AI 判合法但非参考(confirmWord(true)) → 锁定变绿, 但那是降级路径; 正常路径改回参考答案
        g.erase(br, bc);
        g.fill(br, bc, ans);
        expect(g.wordBad[wi]).toBe(false);
        expect(g.wordDone[wi]).toBe(true);
        // 降级路径(AI 不可用): 词库词 confirmWord(true) → 锁定, 格子不可再改
        const g2 = new YlgyGame("easy");
        const wi2 = 0;
        const cells2 = g2.wordCells(wi2);
        const blank2 = cells2.find(([rr, cc]) => g2.puzzle[rr][cc] === null && g2.grid[rr][cc] === null);
        if (blank2) {
            const [xr, xc] = blank2;
            const ans2 = g2.cellAnswer(xr, xc);
            const wrong2 = ans2 === "a" ? "b" : "a";
            g2.fill(xr, xc, wrong2);
            for (const [rr, cc] of cells2) if (g2.grid[rr][cc] === null) g2.fill(rr, cc, g2.cellAnswer(rr, cc));
            expect(g2.wordDone[wi2]).toBe(false);   // 非参考词 → 未完成
            g2.confirmWord(wi2, true);              // 降级: 视为合法锁定
            expect(g2.wordDone[wi2]).toBe(true);
            expect(g2.erase(xr, xc)).toBe(false);   // 锁定后不可擦除
        }
    });

    it("v1.5.4 正确词格子锁定: 已完成的词所在格不可再改(填/擦都拒绝)", () => {
        const g = new YlgyGame("easy");
        // 按答案填完第一个词 → 该词完成
        let wi = 0;
        for (const [rr, cc] of g.wordCells(wi)) {
            if (g.grid[rr][cc] === null) g.fill(rr, cc, g.cellAnswer(rr, cc));
        }
        expect(g.wordDone[wi]).toBe(true);
        // 找一个属于该词的格子(预填空格亦可, 关键是锁定后内容不再变化)
        const [r0, c0] = g.wordCells(wi)[0];
        const before = g.grid[r0][c0];
        expect(g.erase(r0, c0)).toBe(false);
        expect(g.grid[r0][c0]).toBe(before);
        // 若该格是非预填空格, fill 也应被拒绝
        if (g.puzzle[r0][c0] === null) {
            expect(g.fill(r0, c0, before === "a" ? "b" : "a")).toBe(false);
            expect(g.grid[r0][c0]).toBe(before);
        }
    });

    it("提示道具: 每局最多 2 次, 向占用空位填正确字母", () => {
        const g = new YlgyGame("normal");
        expect(HINT_LIMIT).toBe(2);
        const blanksBefore = g.totalBlanks;
        expect(g.hint()).toBe(true);
        expect(g.hints).toBe(1);
        expect(g.totalBlanks).toBe(blanksBefore - 1);
        expect(g.hint()).toBe(true);
        expect(g.hints).toBe(2);
        expect(g.hint()).toBe(false);
        expect(g.hints).toBe(2);
    });

    it("含义提示: 每局 1 次, 返回未填完词的词索引与单条释义(不暴露拼写)", () => {
        const g = new YlgyGame("normal");
        expect(MEANING_HINT_LIMIT).toBe(1);
        const t1 = g.meaningHint();
        expect(t1).not.toBeNull();
        expect(g.meaningHints).toBe(1);
        // 返回的是词索引(非拼写), 且释义与该词一致
        expect(t1!.wi).toBeGreaterThanOrEqual(0);
        expect(t1!.wi).toBeLessThan(g.words.length);
        const ms = meaningOf(g.words[t1!.wi].word);
        expect(ms?.some(m => m.pos === t1!.meaning.pos && m.zh === t1!.meaning.zh)).toBe(true);
        expect(g.meaningHint()).toBeNull();   // 已用满 1 次
        expect(g.meaningHints).toBe(1);
    });

    it("生成词库全部有释义(课标及衍生 + 可解释)", () => {
        for (const mode of ["easy", "normal", "hard"] as const) {
            const dict = dictFor(mode);
            expect(dict.length).toBeGreaterThanOrEqual(100);
            for (const w of dict) expect(meaningOf(w), `${mode} 词 ${w} 缺释义`).not.toBeNull();
        }
    });
});

describe("历了个英 · v1.6.2 草稿机制", () => {
    it("草稿写入/改写不触发判定不计 fills; 正式填写覆盖草稿并触发判定; 擦除清草稿", () => {
        const g = new YlgyGame("easy");
        const pickBlank = (): [number, number] => {
            for (let r = 0; r < g.H; r++)
                for (let c = 0; c < g.W; c++) {
                    if (!(g.occupied[r][c] && g.grid[r][c] === null && g.puzzle[r][c] === null)) continue;
                    const cnt = g.words.filter((_, i) =>
                        g.wordCells(i).some(([rr, cc]) => rr === r && cc === c)).length;
                    if (cnt === 1) return [r, c];
                }
            return [-1, -1];
        };
        const [r, c] = pickBlank();
        expect(r).toBeGreaterThanOrEqual(0);
        const wi = g.words.findIndex((_, i) => g.wordCells(i).some(([rr, cc]) => rr === r && cc === c));
        const ans = g.cellAnswer(r, c);
        const wrongCh = ans === "a" ? "b" : "a";
        // 草稿: 不写 grid、不计 fills、不触发判定
        expect(g.setDraft(r, c, wrongCh)).toBe(true);
        expect(g.draft[r][c]).toBe(wrongCh);
        expect(g.grid[r][c]).toBeNull();
        expect(g.fills).toBe(0);
        expect(g.wordBad[wi]).toBe(false);
        // 草稿改写为其他字母(仍不触发)
        g.setDraft(r, c, wrongCh === "b" ? "c" : "b");
        expect(g.draft[r][c]).not.toBe(wrongCh);
        // 先填满该词其余格(正式), 最后把目标格由草稿改为正式正确答案 → 词完成
        for (const [rr, cc] of g.wordCells(wi)) {
            if (g.puzzle[rr][cc] === null && g.grid[rr][cc] === null && !(rr === r && cc === c)) {
                g.fill(rr, cc, g.cellAnswer(rr, cc));
            }
        }
        g.fill(r, c, ans);
        expect(g.grid[r][c]).toBe(ans);
        expect(g.draft[r][c]).toBeNull();
        expect(g.wordDone[wi]).toBe(true);
        // 锁定后草稿与正式填写均拒绝
        expect(g.setDraft(r, c, "z")).toBe(false);
        expect(g.fill(r, c, "z")).toBe(false);
    });

    it("草稿不占用正式格: 同格草稿后可直接正式填写并清除草稿", () => {
        const g = new YlgyGame("easy");
        const [r, c] = (() => {
            for (let r = 0; r < g.H; r++)
                for (let c = 0; c < g.W; c++) {
                    if (g.occupied[r][c] && g.grid[r][c] === null && g.puzzle[r][c] === null) return [r, c];
                }
            return [-1, -1];
        })();
        expect(r).toBeGreaterThanOrEqual(0);
        const hpBefore = g.hp;
        const fillsBefore = g.fills;
        expect(g.setDraft(r, c, "q")).toBe(true);
        expect(g.fills).toBe(fillsBefore);          // 草稿不计填写数
        expect(g.fill(r, c, "z")).toBe(true);       // 正式填写(触发上层检测)
        expect(g.grid[r][c]).toBe("z");
        expect(g.draft[r][c]).toBeNull();           // 草稿被覆盖清除
        expect(g.fills).toBe(fillsBefore + 1);
        void hpBefore;
    });
});
