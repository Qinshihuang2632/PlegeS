/*
 * p了个s · 英了个语 核心逻辑 (src/games/ylgy/core.ts) —— 纯逻辑, 无 DOM
 * =================================================================
 * 玩法(v1.4.0): 填字游戏式「交叉单词网格」——
 *   若干水平词与垂直词交叉摆放(相交处共享同一字母), 组成自由图形;
 *   未占用的表格位为灰色、不可点(不是单词的组成成分)。
 *   生成器自算标准答案, 挖空后经回溯求解器验证「唯一解」, 无逻辑漏洞。
 *   校验按横行纵列: 每个词(水平/垂直)填满时校验是否为词库单词, 非法扣血。
 *   生成保证: 每个词都与已放词交叉共享至少 1 格(全图连通), 且边界框受各难度
 *   maxDim 约束(简单 8 / 标准 10 / 困难 13), 图形紧凑不撑爆界面。
 *   v1.7.0: 词库扩充到 6–13 字母派生词/复合词, 难度按「词长 × 词频 × 提示量」分层,
 *   生成用加权选词控制各难度词长构成(见 wordWeightFor), 仍完全由注入的 rng 驱动。
 *   生成只用「有释义的词」, 保证对局内每个词都能在结算页查看词性与释义。
 * 道具: 填空提示(每局 2 次, 向随机空位填正确字母)/ 含义提示(每局 1 次,
 *       提示随机一个未填完单词的随机一条释义)。
 * 难度(v1.7.0 三轴重做: 词长 × 词频 × 提示量; 词数 4/6/6):
 *       简单 4 词(4 字母高频为主 + 少量 5 字母/简单长词; 首词全提示 known=99, 其余留 2–3 字母;
 *                至少 1 交叉格被挖且总空 ≥4)/ maxDim 8
 *       标准 6 词(5 字母 + 约 1/3 的 6–9 字母派生/复合词; 2 全提示 + 2 留 3 字母 + 2 留 2 字母)/ maxDim 10
 *       困难 6 词(7–13 字母长词派生/复合词 ≥60% + 抽象 5 字母难词; 只留 1–2 个已知字母)/ maxDim 13
 *       (v1.7.0 词库含 international 13 字母, 困难 maxDim 随之提到 13; 原有唯一解保证不变)
 */
import { YLGY_WORDS, YLGY_WORDS_HARD, YLGY_LONG_WORDS } from "./words";
import { YLGY_MEANINGS } from "./meanings";
import { YLGY_MEANINGS_5 } from "./meanings5";
import { YLGY_MEANINGS_LONG } from "./meaningsLong";

export const YLGY_DIFFICULTIES = {
    // known = 每词已知字母下限; 超过词长时由 min(known, word.length) 处理 → 99 表示该词全提示不挖
    easy:   { label: "简单", words: 4, known: [99, 3, 2, 2], maxDim: 8 },
    normal: { label: "标准", words: 6, known: [5, 5, 3, 3, 2, 2], maxDim: 10 },
    hard:   { label: "困难", words: 6, known: [2, 2, 2, 1, 1, 1], maxDim: 13 },
} as const;
export type YlgyMode = keyof typeof YLGY_DIFFICULTIES;

export const HINT_LIMIT = 2;          // 填空提示每局次数
export const MEANING_HINT_LIMIT = 1;  // 含义提示每局次数

export function shuffleArr<T>(a: T[], rng: () => number = Math.random): T[] {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/* 单词释义(4/5 字母词库 + v1.7.0 长词/复合词); 无释义返回 null */
export function meaningOf(word: string): { pos: string; zh: string }[] | null {
    return YLGY_MEANINGS[word] ?? YLGY_MEANINGS_5[word] ?? YLGY_MEANINGS_LONG[word] ?? null;
}

/* 生成词库 = 课标词 ∩ 有释义词(保证本局所有词可解释); 各难度按词长/词频混合 */
export function dictFor(mode: YlgyMode): string[] {
    let base: string[];
    if (mode === "easy") base = [...YLGY_WORDS[4], ...YLGY_WORDS[5], ...YLGY_LONG_WORDS.easy];
    else if (mode === "normal") base = [...YLGY_WORDS[5], ...YLGY_LONG_WORDS.normal];
    else base = [...YLGY_WORDS_HARD, ...YLGY_LONG_WORDS.hard];
    return [...new Set(base)].filter(w => meaningOf(w) !== null);
}

/** 该难度一局「总字母格数」上限(词数 × 该难度最长词长度): 与 functions/ylgy/api/rank.js 的 FILLS_MAX 保持一致 */
export function maxLettersFor(mode: YlgyMode): number {
    const dict = dictFor(mode);
    const maxLen = dict.reduce((m, w) => Math.max(m, w.length), 0);
    return YLGY_DIFFICULTIES[mode].words * maxLen;
}

/* 加权选词(2026-12-31 难度重做): 控制三档词长构成 ——
 *   简单: 4 字母为主 + 少量 5 字母 + 少量简单长词(首词全提示)
 *   标准: 5 字母为主 + 约 1/3 的 6–9 字母派生/复合词
 *   困难: 7–13 字母长词派生/复合词 ≥60% + 抽象 5 字母难词
 * 只影响生成时的抽样概率, 不改变唯一解判定(求解器仍用 dictFor 全量词典)。 */
const LONG_POOL_SETS: Record<YlgyMode, Set<string>> = {
    easy: new Set(YLGY_LONG_WORDS.easy),
    normal: new Set(YLGY_LONG_WORDS.normal),
    hard: new Set(YLGY_LONG_WORDS.hard),
};
export function wordWeightFor(mode: YlgyMode, word: string): number {
    if (mode === "easy") {
        if (LONG_POOL_SETS.easy.has(word)) return 4;
        if (word.length === 4) return 1;
        if (word.length === 5) return 0.12;
        return 0.01;
    }
    if (mode === "normal") {
        if (LONG_POOL_SETS.normal.has(word)) return 12;  // 46 长词 ×12 抵消长词交叉位少 → 实测约 1/3
        return 1;
    }
    if (LONG_POOL_SETS.hard.has(word)) return 75;        // 47 长词 ×75 抵消长词交叉位少 → 实测 ≥60%
    return 1;
}

export interface PlacedWord {
    word: string;
    r: number;      // 起始行
    c: number;      // 起始列
    dir: "h" | "v";
}

/* 交叉单词网格生成: 第 1 词水平放置, 之后每词与已放词垂直交叉
   (新词穿过某已放词的某个字母, 共享字母一致; 其余格不得与已有格冲突;
   新词首尾不得紧贴已有字母, 以免两条同向词拼成一条长线)。词不重复。
   生成过程中实时维护边界框, 任一方向超过 maxDim 即放弃该候选, 保证图形紧凑。
   坐标可为负, 生成后归一化到 0 起。 */
export function buildCross(
    count: number,
    dict: string[],
    maxDim = Infinity,
    rng: () => number = Math.random,
    weightOf?: (w: string) => number,
): { words: PlacedWord[]; H: number; W: number; map: Map<string, string> } | null {
    const pool = [...new Set(dict)];
    /* 按权重无放回随机取一个(不传 weightOf 时退化为均匀随机) */
    const pickOne = (cands: string[]): string => {
        if (!weightOf) return cands[Math.floor(rng() * cands.length)];
        let total = 0;
        const ws = cands.map((w) => { const v = Math.max(0.0001, weightOf(w)); total += v; return v; });
        let x = rng() * total;
        for (let i = 0; i < cands.length; i++) { x -= ws[i]; if (x <= 0) return cands[i]; }
        return cands[cands.length - 1];
    };
    /* 按权重随机排序(加权洗牌): 权重越大概率越靠前; 不传 weightOf 时退化为 shuffleArr */
    const weightedShuffle = (cands: string[]): string[] => {
        if (!weightOf) return shuffleArr(cands, rng);
        return cands
            .map((w) => ({ w, k: Math.pow(rng() || 1e-12, 1 / Math.max(0.0001, weightOf(w))) }))
            .sort((a, b) => b.k - a.k)
            .map((x) => x.w);
    };
    for (let t = 0; t < 400; t++) {
        const used = new Set<string>();
        const words: PlacedWord[] = [];
        const map = new Map<string, string>();   // "r,c" → letter
        const first = pickOne(pool);
        words.push({ word: first, r: 0, c: 0, dir: "h" });
        used.add(first);
        for (let k = 0; k < first.length; k++) map.set(`0,${k}`, first[k]);
        // 当前边界框(未归一化): 首词占第 0 行、0..len-1 列
        let minR = 0, maxR = 0, minC = 0, maxC = first.length - 1;

        let ok = true;
        for (let i = 1; i < count; i++) {
            // 随机挑一个已放词, 随机挑一个字母位, 尝试垂直方向放新词
            const placed = shuffleArr([...words], rng);
            let placedOk = false;
            for (const pw of placed) {
                const idxs = shuffleArr(Array.from({ length: pw.word.length }, (_, i) => i), rng);
                for (const k of idxs) {
                    const anchor = pw.word[k];
                    const cands = weightedShuffle(pool.filter(w => !used.has(w) && w.includes(anchor) && w !== pw.word));
                    for (const w of cands) {
                        // 新词与 pw 垂直交叉: 新词的第 j 个字母 = anchor
                        for (const j of shuffleArr(Array.from({ length: w.length }, (_, i) => i), rng)) {
                            if (w[j] !== anchor) continue;
                            // 计算新词起点: pw 的第 k 格 (anchor) 与新词的第 j 格重合
                            const dir: "h" | "v" = pw.dir === "h" ? "v" : "h";
                            const nr = pw.dir === "h" ? pw.r - j : pw.r + k;
                            const nc = pw.dir === "h" ? pw.c + k : pw.c - j;
                            // 逐格检查: 与已占格字母必须一致; 同时收集"新增格"(非交叉点)
                            let conflict = false;
                            const fresh: Array<[number, number]> = [];
                            for (let s = 0; s < w.length; s++) {
                                const rr = dir === "h" ? nr : nr + s;
                                const cc = dir === "h" ? nc + s : nc;
                                const key = `${rr},${cc}`;
                                if (map.has(key)) {
                                    if (map.get(key) !== w[s]) { conflict = true; break; }
                                } else {
                                    fresh.push([rr, cc]);
                                }
                            }
                            if (conflict) continue;
                            // 邻接检查(标准 crossword 规则, 防止产生不成词的连字):
                            //   ① 新词首尾(沿自身方向)外扩一格不得已占 —— 避免同向两词拼成长词;
                            //   ② 每个"新增格"的垂直方向邻居必须为空 —— 避免与已有字母相邻却无交叉,
                            //      否则会拼出字典里没有的横向/纵向假词。
                            const beforeR = dir === "h" ? nr : nr - 1;
                            const beforeC = dir === "h" ? nc - 1 : nc;
                            const afterR = dir === "h" ? nr : nr + w.length;
                            const afterC = dir === "h" ? nc + w.length : nc;
                            if (map.has(`${beforeR},${beforeC}`) || map.has(`${afterR},${afterC}`)) continue;
                            let adj = false;
                            for (const [rr, cc] of fresh) {
                                if (dir === "v") {
                                    if (map.has(`${rr},${cc - 1}`) || map.has(`${rr},${cc + 1}`)) { adj = true; break; }
                                } else {
                                    if (map.has(`${rr - 1},${cc}`) || map.has(`${rr + 1},${cc}`)) { adj = true; break; }
                                }
                            }
                            if (adj) continue;
                            // 边界框检查: 放置后任一方向不得超过 maxDim
                            const eR0 = nr, eR1 = dir === "v" ? nr + w.length - 1 : nr;
                            const eC0 = nc, eC1 = dir === "h" ? nc + w.length - 1 : nc;
                            const nMinR = Math.min(minR, eR0), nMaxR = Math.max(maxR, eR1);
                            const nMinC = Math.min(minC, eC0), nMaxC = Math.max(maxC, eC1);
                            if (nMaxR - nMinR + 1 > maxDim || nMaxC - nMinC + 1 > maxDim) continue;
                            // 放置
                            for (let s = 0; s < w.length; s++) {
                                const rr = dir === "h" ? nr : nr + s;
                                const cc = dir === "h" ? nc + s : nc;
                                map.set(`${rr},${cc}`, w[s]);
                            }
                            words.push({ word: w, r: nr, c: nc, dir });
                            used.add(w);
                            minR = nMinR; maxR = nMaxR; minC = nMinC; maxC = nMaxC;
                            placedOk = true;
                            break;
                        }
                        if (placedOk) break;
                    }
                    if (placedOk) break;
                }
                if (placedOk) break;
            }
            if (!placedOk) { ok = false; break; }
        }
        if (!ok) continue;

        const H = maxR - minR + 1, W = maxC - minC + 1;
        const norm: PlacedWord[] = words.map(w => ({ ...w, r: w.r - minR, c: w.c - minC }));
        const nmap = new Map<string, string>();
        for (const [k, v] of map) {
            const [r, c] = k.split(",").map(Number);
            nmap.set(`${r - minR},${c - minC}`, v);
        }
        return { words: norm, H, W, map: nmap };
    }
    return null;
}

/* 交叉网格求解器: 填满占用格, 使每个词(横/竖)都是词典单词。
   MRV 启发式(候选最少的词优先) + 候选按已定字母过滤 + maxSols 上限(找满即停)。 */
export function solveCross(
    _occupied: boolean[][],
    pre: (string | null)[][],
    words: PlacedWord[],
    dict: string[],
    maxSols = 2,
): string[][] {
    const set = new Set(dict);
    const grid: (string | null)[][] = pre.map(row => [...row]);
    const solutions: string[][] = [];

    const cellsOf = (w: PlacedWord): [number, number][] => {
        const cells: [number, number][] = [];
        for (let s = 0; s < w.word.length; s++)
            cells.push(w.dir === "h" ? [w.r, w.c + s] : [w.r + s, w.c]);
        return cells;
    };

    const bt = (): void => {
        if (solutions.length >= maxSols) return;
        // MRV: 选「候选词最少」且有空格子的词
        let best: PlacedWord | null = null;
        let bestCands: string[] | null = null;
        for (const w of words) {
            const cells = cellsOf(w);
            if (cells.every(([r, c]) => grid[r][c] !== null)) continue;
            const cands = [...set].filter(cand =>
                cand.length === w.word.length &&
                cells.every(([r, c], s) => grid[r][c] === null || grid[r][c] === cand[s]));
            if (cands.length === 0) return;                    // 无解
            if (!bestCands || cands.length < bestCands.length) { best = w; bestCands = cands; }
        }
        if (!best || !bestCands) {   // 全部填满 → 校验所有词
            for (const w of words) {
                const cells = cellsOf(w);
                const word = cells.map(([r, c]) => grid[r][c]).join("");
                if (!set.has(word)) return;
            }
            solutions.push(grid.map(row => row.map(v => v ?? "").join("")));
            return;
        }
        for (const cand of bestCands) {
            const cells = cellsOf(best);
            const writes: [number, number][] = [];
            for (let s = 0; s < cand.length; s++) {
                const [r, c] = cells[s];
                if (grid[r][c] === null) { grid[r][c] = cand[s]; writes.push([r, c]); }
            }
            bt();
            for (const [r, c] of writes) grid[r][c] = null;
        }
    };
    bt();
    return solutions;
}

export class YlgyGame {
    mode: YlgyMode = "normal";
    hp = 3;
    words: PlacedWord[] = [];       // 全部词(横+竖)
    H = 0; W = 0;                   // 网格尺寸(自由图形范围)
    occupied: boolean[][] = [];     // 占用格(单词组成成分)
    puzzle: (string | null)[][] = []; // 题面(预填字母或 null)
    grid: (string | null)[][] = []; // 当前填写
    wordDone: boolean[] = [];
    wordBad: boolean[] = [];
    wordBadAt: (number | null)[] = [];   // 该词最近一次判错的时间戳(UI 据此闪红 2 秒后变无色)
    draft: (string | null)[][] = [];     // 草稿层(v1.6.2): 试错用暂填字母, 不触发判定
    selected: { r: number; c: number } | null = null;
    gameOver = false;
    win = false;
    startAt = 0;
    elapsed = 0;
    fills = 0;
    hints = 0;                        // 已用填空提示次数
    meaningHints = 0;                 // 已用含义提示次数

    private dictSet: Set<string> = new Set();

    /** 词库判定(降级用, v1.6.0): AI 不可用时回退到「是否为词库单词」的旧逻辑 */
    isDictWord(word: string): boolean {
        return this.dictSet.has(word);
    }

    private rng: () => number = Math.random;   // v2.10.0 种子化

    constructor(mode: YlgyMode = "normal", rng: () => number = Math.random) {
        this.rng = rng;
        this.applyMode(mode);
        this.newGame();
    }

    applyMode(mode: YlgyMode) {
        this.mode = mode;
        this.dictSet = new Set(dictFor(mode));
    }

    newGame(rng: () => number = this.rng) {
        this.rng = rng;   // v2.10.0 种子化: 同一种子 → 同一题(默认沿用构造时注入的 rng)
        const d = YLGY_DIFFICULTIES[this.mode];
        this.hp = 3;
        this.gameOver = false;
        this.win = false;
        this.fills = 0;
        this.hints = 0;
        this.meaningHints = 0;
        this.selected = null;

        const dict = [...this.dictSet];
        const gen = this.buildUniquePuzzle(d, dict);
        this.words = gen.words;
        this.H = gen.H;
        this.W = gen.W;
        this.occupied = gen.occupied;
        this.puzzle = gen.puzzle;
        this.grid = gen.grid.map(row => [...row]);
        this.draft = gen.grid.map(row => row.map(() => null));
        this.wordDone = [];
        this.wordBad = [];
        this.wordBadAt = [];
        for (let i = 0; i < this.words.length; i++) {
            this.wordDone.push(this.wordCells(i).every(([r, c]) => this.grid[r][c] !== null));
            this.wordBad.push(false);
            this.wordBadAt.push(null);
        }
        this.startAt = Date.now();
    }

    wordCells(wi: number): [number, number][] {
        const w = this.words[wi];
        const cells: [number, number][] = [];
        for (let s = 0; s < w.word.length; s++)
            cells.push(w.dir === "h" ? [w.r, w.c + s] : [w.r + s, w.c]);
        return cells;
    }

    /* 生成答案交叉网格 → 从全填出发逐步挖空: 每一步挖掉某格后都验证
       「恰有 1 个解」, 不唯一则恢复该格 —— 挖空最大化且唯一解严格保证 */
    private buildUniquePuzzle(d: typeof YLGY_DIFFICULTIES[YlgyMode], dict: string[]):
        { words: PlacedWord[]; H: number; W: number; occupied: boolean[][]; puzzle: (string | null)[][]; grid: (string | null)[][] } {
        for (let attempt = 0; attempt < 60; attempt++) {
            const built = buildCross(d.words, dict, d.maxDim, this.rng, (w) => wordWeightFor(this.mode, w));
            if (!built) continue;
            const { words, H, W, map } = built;
            const occupied: boolean[][] = Array.from({ length: H }, () => Array(W).fill(false));
            const grid: (string | null)[][] = Array.from({ length: H }, () => Array(W).fill(null));
            const cells: [number, number][] = [];
            for (const [k, v] of map) {
                const [r, c] = k.split(",").map(Number);
                occupied[r][c] = true;
                grid[r][c] = v;
                cells.push([r, c]);
            }
            // 每词最大挖空数 = 词长 - 该词已知字母数(known=词长 的词全提示不挖)
            const maxDugPerWord = words.map((w, wi) => Math.max(0, w.word.length - Math.min(d.known[wi], w.word.length)));
            const dugPerWord = words.map(() => 0);
            // 该格所属词(至多一横一竖)
            const ownersOf = (r: number, c: number): number[] => {
                const owners: number[] = [];
                for (let wi = 0; wi < words.length; wi++) {
                    const wc = this.wordCellsOf(words[wi]);
                    if (wc.some(([rr, cc]) => rr === r && cc === c)) owners.push(wi);
                }
                return owners;
            };
            // 挖空: 按词轮询, 每词尽量挖满配额(挖掉保持唯一解, 交叉格同时扣两词配额)
            const order = shuffleArr(words.map((_, i) => i), this.rng);
            let dug = 0;
            for (const wi of order) {
                const wCells = this.wordCellsOf(words[wi]);
                shuffleArr(wCells, this.rng);
                for (const [r, c] of wCells) {
                    if (dugPerWord[wi] >= maxDugPerWord[wi]) break;
                    if (grid[r][c] === null) continue;
                    const owners = ownersOf(r, c);
                    if (owners.some(o => dugPerWord[o] >= maxDugPerWord[o])) continue;
                    const ans = map.get(`${r},${c}`) ?? "";
                    grid[r][c] = null;
                    if (solveCross(occupied, grid, words, dict, 2).length === 1) {
                        dug++;
                        for (const o of owners) dugPerWord[o]++;
                    } else {
                        grid[r][c] = ans;   // 挖掉会多解 → 保留提示
                    }
                }
            }
            // 简单难度额外保证: 总空格 ≥4, 且至少一个「交叉格」(两个词的共用字母)被挖空
            let crossBlankOk = true;
            if (this.mode === "easy") {
                const crossCells = cells.filter(([r, c]) => {
                    const owners = ownersOf(r, c);
                    return owners.length >= 2 && owners.every(o => maxDugPerWord[o] > 0);
                });
                if (dug < 4) continue;   // 总空格不足 → 重新生成
                if (!crossCells.some(([r, c]) => grid[r][c] === null)) {
                    crossBlankOk = false;
                    shuffleArr(crossCells);
                    for (const [r, c] of crossCells) {
                        if (grid[r][c] !== null) continue;
                        const owners = ownersOf(r, c);
                        if (owners.some(o => dugPerWord[o] >= maxDugPerWord[o])) continue;
                        const ans = map.get(`${r},${c}`) ?? "";
                        grid[r][c] = null;
                        if (solveCross(occupied, grid, words, dict, 2).length === 1) {
                            dug++;
                            for (const o of owners) dugPerWord[o]++;
                            crossBlankOk = true;
                            break;
                        }
                        grid[r][c] = ans;
                    }
                }
            }
            // easy 保证未满足 → 重新生成(避免总空格 <4 或交叉格全提示的弱题)
            if (this.mode === "easy" && (dug < 4 || !crossBlankOk)) continue;
            if (dug > 0) {
                return { words, H, W, occupied, puzzle: grid.map(row => row.map(v => v)), grid };
            }
        }
        // 兜底(理论几乎不发生): 全部提示
        const built = buildCross(d.words, dict, d.maxDim, this.rng, (w) => wordWeightFor(this.mode, w)) ?? { words: [], H: 1, W: 1, map: new Map<string, string>() };
        const occupied: boolean[][] = Array.from({ length: built.H }, () => Array(built.W).fill(false));
        const grid: (string | null)[][] = Array.from({ length: built.H }, () => Array(built.W).fill(null));
        for (const [k, v] of built.map) {
            const [r, c] = k.split(",").map(Number);
            occupied[r][c] = true;
            grid[r][c] = v;
        }
        return { words: built.words, H: built.H, W: built.W, occupied, puzzle: grid.map(row => row.map(v => v)), grid };
    }

    wordCellsOf(w: PlacedWord): [number, number][] {
        const cells: [number, number][] = [];
        for (let s = 0; s < w.word.length; s++)
            cells.push(w.dir === "h" ? [w.r, w.c + s] : [w.r + s, w.c]);
        return cells;
    }

    /* 待填数 = 占用格(单词成分)中未填的格数。不把未占用(灰色)格计入,
       否则总空格数虚高(灰色格在 grid 中也是 null) */
    get totalBlanks(): number {
        let n = 0;
        for (let r = 0; r < this.H; r++)
            for (let c = 0; c < this.W; c++)
                if (this.occupied[r][c] && this.grid[r][c] === null) n++;
        return n;
    }

    /* 填空提示(v1.4.0 更名): 向随机空位填一个正确字母(每局 HINT_LIMIT 次)。
       v1.5.4: 跳过已被正确词锁定的格子, 避免提示落空 */
    hint(): boolean {
        if (this.gameOver || this.win || this.hints >= HINT_LIMIT) return false;
        const blanks: [number, number][] = [];
        for (let r = 0; r < this.H; r++)
            for (let c = 0; c < this.W; c++)
                if (this.occupied[r][c] && this.grid[r][c] === null && !this.cellLocked(r, c)) blanks.push([r, c]);
        if (!blanks.length) return false;
        const [r, c] = blanks[Math.floor(this.rng() * blanks.length)];
        this.hints++;
        this.fill(r, c, this.cellAnswer(r, c));
        return true;
    }

    /* 含义提示(v1.4.1): 提示随机一个未填完单词的随机一条释义(每局 MEANING_HINT_LIMIT 次)。
       不返回单词拼写 —— UI 用蓝圈圈出该词全部格子, 并在 7 秒/按键后消除 */
    meaningHint(): { wi: number; meaning: { pos: string; zh: string } } | null {
        if (this.gameOver || this.win || this.meaningHints >= MEANING_HINT_LIMIT) return null;
        const undone: number[] = this.words.map((_, i) => i).filter(i => !this.wordDone[i] && !this.wordBad[i]);
        if (!undone.length) return null;
        const wi = undone[Math.floor(this.rng() * undone.length)];
        const ms = meaningOf(this.words[wi].word);
        if (!ms || !ms.length) return null;
        this.meaningHints++;
        return { wi, meaning: ms[Math.floor(this.rng() * ms.length)] };
    }

    cellAnswer(r: number, c: number): string {
        for (let i = 0; i < this.words.length; i++) {
            const cells = this.wordCells(i);
            const idx = cells.findIndex(([rr, cc]) => rr === r && cc === c);
            if (idx >= 0) return this.words[i].word[idx];
        }
        return "";
    }

    /** 草稿(v1.6.2): 向空格写入暂定字母 —— 不触发任何判定/扣血, 可随时改写; 正式填写或擦除时清除 */
    setDraft(r: number, c: number, ch: string): boolean {
        if (this.gameOver || this.win) return false;
        if (!this.occupied[r][c]) return false;
        if (this.puzzle[r][c] !== null) return false;
        if (this.cellLocked(r, c)) return false;
        if (this.grid[r][c] !== null) return false;           // 已正式填写的格不接受草稿
        if (!/^[a-z]$/.test(ch)) return false;
        this.draft[r][c] = ch;
        return true;
    }

    /** 清除草稿 */
    clearDraft(r: number, c: number) {
        if (this.draft[r][c]) this.draft[r][c] = null;
    }

    fill(r: number, c: number, ch: string): boolean {
        if (this.gameOver || this.win) return false;
        if (!this.occupied[r][c]) return false;               // 非占用格不可填
        if (this.puzzle[r][c] !== null) return false;
        if (this.cellLocked(r, c)) return false;              // v1.5.4: 正确词的格子锁定禁止改动
        if (!/^[a-z]$/.test(ch)) return false;
        this.draft[r][c] = null;                              // 正式填写覆盖并清除草稿
        this.grid[r][c] = ch;
        this.fills++;
        this.checkCellWords(r, c);
        this.checkEnd();
        return true;
    }

    erase(r: number, c: number): boolean {
        if (this.gameOver || this.win) return false;
        if (!this.occupied[r][c] || this.puzzle[r][c] !== null) return false;
        if (this.cellLocked(r, c)) return false;              // v1.5.4: 正确词的格子锁定禁止改动
        this.grid[r][c] = null;
        this.draft[r][c] = null;                              // 擦除同时清除草稿
        return true;
    }

    /** 该格是否已被某个「已完成(正确)」的词锁定 */
    private cellLocked(r: number, c: number): boolean {
        return this.words.some((_, i) => this.wordDone[i] &&
            this.wordCells(i).some(([rr, cc]) => rr === r && cc === c));
    }

    /* 校验经过该格的所有词(至多一横一竖)。
       v1.6.0 重构: 填满即检测改为「与生成时参考答案比对」——
       填满且与参考答案一致 → 完成(变绿锁定, 同步零延迟);
       填满但与参考答案不同 → 不再同步扣血/锁定, 是否为真实单词由页面异步调用 AI 检测:
         AI 判非法 → 页面调 confirmWord(i, false)(扣血+红 2 秒);
         AI 判为真实单词 → 页面仅展示释义提示(不锁定, 玩家可删改换答案);
         AI 不可用 → 页面回退词库判定 isDictWord()。
       (此前的多解法死锁问题: 玩家填出词库外/非参考词被锁定后交叉格无法再正确填写) */
    private checkCellWords(r: number, c: number) {
        for (let i = 0; i < this.words.length; i++) {
            const cells = this.wordCells(i);
            if (!cells.some(([rr, cc]) => rr === r && cc === c)) continue;
            if (this.wordDone[i]) continue;
            const missing = cells.some(([rr, cc]) => this.grid[rr][cc] === null);
            if (missing) continue;
            const word = cells.map(([rr, cc]) => this.grid[rr][cc]).join("");
            if (word === this.words[i].word) {
                this.wordDone[i] = true;
                this.wordBad[i] = false;
                this.wordBadAt[i] = null;
            }
        }
    }

    /** AI 检测结果落定(v1.6.0): ok=true → 词完成变绿锁定(合法词, 含降级词库词);
        ok=false → 非法单词, 扣血并记录判错时间戳(红 2 秒)。由页面在 AI/降级判定后调用 */
    confirmWord(i: number, ok: boolean) {
        if (this.gameOver || this.win || this.wordDone[i]) return;
        if (ok) {
            this.wordDone[i] = true;
            this.wordBad[i] = false;
            this.wordBadAt[i] = null;
            this.checkEnd();
        } else {
            this.wordBad[i] = true;
            this.wordBadAt[i] = Date.now();
            this.hp--;
            this.checkEnd();
        }
    }

    private checkEnd() {
        if (this.wordDone.every(x => x)) {
            this.win = true;
            this.gameOver = true;
            this.elapsed = Math.floor((Date.now() - this.startAt) / 1000);
            return;
        }
        if (this.hp <= 0) {
            this.gameOver = true;
            this.elapsed = Math.floor((Date.now() - this.startAt) / 1000);
        }
    }
}
