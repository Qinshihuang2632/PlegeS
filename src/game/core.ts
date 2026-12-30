/*
 * 化了个学 · 游戏核心逻辑 (src/game/core.ts) —— 纯逻辑, 无 DOM
 * ============================================================
 * 自 hualegexue/static/js/hlgx_hua.js 原样迁移(v2.1.0):
 *   - 分层: 7 层漏斗式堆叠, 第 i 层 i×i(自上而下 49/36/25/16/9/4/1),
 *     每层完全被上一层覆盖, 只有上层清空才逐步露出下层
 *   - 玩法: 点击未被遮挡方块 → 入消除槽; 「同类」= 物质类别相同
 *     点击槽内方块选中, 恰好 3 张同类点「消除选中」, 3 张不同类 → 扣 1 血
 *   - 胜负: win = 全部拾取 && 手牌槽无 3 张同类可消(最后一步消除也计入)
 *           lose = 槽满 && 无三消可能 → hp=0
 *   - 道具: 撤回/移出/洗牌 每局限 3 次
 * 所有判定逻辑(win/lose/消除/道具)与旧版逐字一致, 由 src/game/core.test.ts 锁定,
 * 任何行为改动都需同步更新测试。
 */
import { HLGX_CATS, HLGX_SUBSTANCES, type Category, type Substance } from "./substances";
/* ==================== 布局配置 ==================== */
export const TILE_W = 50;        // 方块边长 px
export const CELL = 58;          // 网格单元(含间隙)px
export const TOOL_LIMIT = 3;     // 每个道具每局最多使用次数
export const COLOR_COUNT = 8;    // 卡牌配色(位置决定): 同层相邻块颜色不同

/* 难度分级: 简单=槽10+5层 / 标准=槽10+7层 / 困难=槽8+8层(原「挑战」, v2.2.2 改名)
   挑战=槽8+全新布局(4 小金字塔 + 4 根 3×3 柱子 + 倒置 8 层金字塔, 14 层 368 块, v2.2.3 槽改8) */
export const EXTREME_LAYERS = [1, 2, 3, 3, 3, 3, 8, 7, 6, 5, 4, 3, 2, 1]; // 每层单元尺寸标注(布局见 buildExtremeSlots)

export const HLGX_DIFFICULTIES = {
    easy:      { label: "简单", tray: 10, layers: [1, 2, 3, 4, 5] },
    normal:    { label: "标准", tray: 10, layers: [1, 2, 3, 4, 5, 6, 7] },
    challenge: { label: "困难", tray: 8,  layers: [1, 2, 3, 4, 5, 6, 7, 8] },
    extreme:   { label: "挑战", tray: 8,  layers: EXTREME_LAYERS },
} as const;
export type Mode = keyof typeof HLGX_DIFFICULTIES;

export interface Slot { r: number; c: number; L: number; px?: { x: number; y: number }; size?: number }

export interface Tile {
    id: number;
    r: number; c: number; L: number;
    x: number; y: number;        // 缓存像素坐标(isBlocked 不再重复计算)
    size: number;                // 卡牌边长(挑战模式大卡 150/75, 其余 50)
    sub: Substance;
    color: number;               // 位置决定配色(同层相邻不同色)
    removed: boolean;
    blocked: boolean;
    /* v2.3.16: 是否揭示物质名 —— 只看得到「可点边界」以及它下面一层;
       深层卡显示背面, 防止玩家按"下下层有我要的卡"定向点选 */
    revealed: boolean;
}

/* 操作返回码: 供 UI 提示文案/音效使用(行为与旧版一致) */
export type PickResult = "ok" | "blocked" | "trayFull" | "noop";
export type ClearResult = "cleared" | "wrongSet" | "noop";
export type ToolResult = "done" | "limit" | "empty";

/* ==================== 工具函数 ==================== */
export function shuffleArr<T>(a: T[], rng: () => number = Math.random): T[] {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/* 正计时格式化 mm:ss */
export function fmtTime(s: number): string {
    const m = Math.floor(s / 60), ss = s % 60;
    return (m < 10 ? "0" + m : m) + ":" + (ss < 10 ? "0" + ss : ss);
}

/* 物质的全部可消除类别(主类别 + 附加类别)
 * 有机酸(醋酸/苯甲酸/甲酸/草酸/甘氨酸等)同时按「酸」与「有机物」消除:
 *   - 与无机酸(盐酸/硫酸…)3 张共享 acid → 可消
 *   - 与甲烷/乙醇等 3 张共享 organic → 也可消 */
export function catsOf(s: Substance): Category[] {
    return s.multi ? [s.c, ...s.multi] : [s.c];
}

/* ==================== 坐标 / 遮挡 / 配色 ==================== */
export function buildSlots(layers: number[]): Slot[] {
    const slots: Slot[] = [];
    layers.forEach((S, L) => {
        for (let r = 0; r < S; r++)
            for (let c = 0; c < S; c++)
                slots.push({ r, c, L });   // L: 0 = 顶层
    });
    return slots;
}

/* 挑战模式(extreme)布局 —— v2.3.1(58px 格, 与其他关卡一致的 8px 卡牌间隙):
 *   遮挡原则: 任意重叠即遮挡(v2.3.1 退回; 卡牌被上层任何像素重叠即不可拾取)
 *   第一楼层: 4 个正金字塔(四角), 层间完全遮盖——
 *             第 1 层 1 张 @区域(58,58)  盖第 2 层 4 张(各重叠 21px) → 第 2 层全部不可拾取
 *             第 2 层 4 张 @交界中心     盖第 3 层 9 张(各重叠 ≥21px) → 第 3 层全部不可拾取
 *             第 3 层 9 张满铺 3×3 卡位(58px 格, 8px 间隙)
 *   第二楼层: 4 根 3×3 柱子(3 层), 与第三层完全一样且重合
 *   第三楼层: 倒置「困难」八层金字塔(58px 格, 8×8 在顶, 逐层居中偏移 29px
 *             → 相邻层重叠 21px, 下层被上层完全遮盖)
 *   四角结构与柱子沿 45° 对角线向中心平移 ½√2×50≈35.4px(水平/垂直各 25px),
 *   使 4 根柱子恰好完全覆盖 8×8 层(64 张全部被遮)
 *   总槽数 = 4+16+36(金字塔) + 108(柱子) + 204(倒置金字塔) = 368
 * 四角 3×3 卡位区域(8×8 框架 464px, 卡位 (0,0)-(2,2) 与 (5,0)-(7,2) 等), 平移 25px 后:
 *   (25,25) (265,25) (25,265) (265,265) */
export function buildExtremeSlots(): Slot[] {
    const G = 58;   // 格距(与其他关卡一致, 卡 50px + 间隙 8px)
    const corners = [{ x: 25, y: 25 }, { x: 265, y: 25 }, { x: 25, y: 265 }, { x: 265, y: 265 }];
    const slots: Slot[] = [];
    // 第一层: 1 张 @ 第二层拼区中心(区域相对 58,58) —— 覆盖第二层 4 张(各 21px)
    for (const p of corners) slots.push({ r: 0, c: 0, L: 0, px: { x: p.x + 58, y: p.y + 58 }, size: 50 });
    // 第二层: 4 张 @ 第三层卡位交界中心(相对 54,54 / 112,54 / 54,112 / 112,112)
    const l1off = [[54, 54], [112, 54], [54, 112], [112, 112]];
    for (const p of corners)
        for (const [dx, dy] of l1off)
            slots.push({ r: 0, c: 0, L: 1, px: { x: p.x + dx - 25, y: p.y + dy - 25 }, size: 50 });
    // 第三层: 9 张满铺 3×3 卡位(58px 格)
    for (const p of corners)
        for (let i = 0; i < 3; i++)
            for (let j = 0; j < 3; j++)
                slots.push({ r: i, c: j, L: 2, px: { x: p.x + j * G, y: p.y + i * G }, size: 50 });
    // 第二楼层: 4 根 3×3 柱子(3 层), 与第三层完全一样且重合
    for (let L = 3; L <= 5; L++)
        for (const p of corners)
            for (let i = 0; i < 3; i++)
                for (let j = 0; j < 3; j++)
                    slots.push({ r: i, c: j, L, px: { x: p.x + j * G, y: p.y + i * G }, size: 50 });
    // 第三楼层: 倒置 8 层金字塔(58px 格, 8×8 在顶, 逐层居中)
    for (let S = 8; S >= 1; S--) {
        const L = 6 + (8 - S);
        const base = ((8 - S) * G) / 2;
        for (let r = 0; r < S; r++)
            for (let c = 0; c < S; c++)
                slots.push({ r, c, L, px: { x: base + c * G, y: base + r * G }, size: 50 });
    }
    return slots;
}

/* 各层在棋盘内同心居中, 构成正金字塔 */
export function slotXY(s: Slot, layers: number[]): { x: number; y: number } {
    const S = layers[s.L];
    const max = Math.max(...layers);
    const base = ((max - S) * CELL) / 2;
    return { x: base + s.c * CELL, y: base + s.r * CELL };
}

/* 纯算术重叠判断(按各自实际尺寸) */
export function overlapXY(a: { x: number; y: number; size: number }, b: { x: number; y: number; size: number }): boolean {
    return a.x < b.x + b.size && a.x + a.size > b.x &&
           a.y < b.y + b.size && a.y + a.size > b.y;
}

/* 位置决定颜色: 同层相邻块(±1格)必然不同色, 叠层也不同色; 对任意棋盘宽都成立 */
export function slotColorIdx(r: number, c: number, L: number): number {
    return (r + c + L) % COLOR_COUNT;
}

/* ==================== 生成方块物质序列 ====================
 * 按各类物质数量等比分配卡牌(取3的倍数), 保证任意物质出现概率近似相等,
 * 总数=棋盘槽数, 且各类卡牌数≡0或≡2(mod3)避免剩1张卡死
 */
/** 可注入随机源的洗牌(便于测试复现) */
function shuffleBy<T>(arr: T[], rng: () => number): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

export function buildStack(total: number, rng: () => number = Math.random): Substance[] {
    const cats = Object.keys(HLGX_CATS) as Category[];
    const byCat: Record<string, Substance[]> = {};
    cats.forEach(c => { byCat[c] = HLGX_SUBSTANCES.filter(s => s.c === c); });
    // 各类卡牌数 ∝ 该类物质数, 取3的倍数
    const counts: Record<string, number> = {};
    cats.forEach(c => {
        let n = Math.round(total * byCat[c].length / HLGX_SUBSTANCES.length);
        n = Math.round(n / 3) * 3;
        if (n < 3) n = 3;
        counts[c] = n;
    });
    // 轮流微调差额, 使总和=TOTAL且各类≡0或≡2(mod3), 永不≡1(避免剩1张卡死)
    const order = [...cats].sort((a, b) => byCat[b].length - byCat[a].length);
    const N = order.length;
    let diff = total - Object.values(counts).reduce((a, b) => a + b, 0);
    let idx = 0;
    while (diff < 0) {                       // 负差: 轮流减3
        let c = order[idx % N], guard = 0;
        while (counts[c] <= 3 && guard < N) { idx++; c = order[idx % N]; guard++; }
        if (counts[c] > 3) { counts[c] -= 3; diff += 3; idx++; }
        else break;
    }
    while (diff > 0) {                       // 正差: 轮流加3/2
        const c = order[idx % N];
        if (diff >= 3) { counts[c] += 3; diff -= 3; idx++; }
        else if (diff === 2) { counts[c] += 2; diff = 0; }
        else {                               // diff===1: 加2+2(净4)再从某类借3(净1)
            counts[order[idx % N]] += 2;
            counts[order[(idx + 1) % N]] += 2;
            const src = order.find(x => counts[x] > 3);
            counts[src || order[2]] -= 3;
            diff = 0;
        }
    }
    if (diff < 0) counts[order[0]] += diff;  // 极边缘兜底(仅保证总数正确)
    /* 组卡(v2.9.12): 类内「公平轮转」—— 每轮把该类物质重新打乱后各取一张,
       确保**所有物质都用过一遍之后**才开始重复; 相比按权重随机的抽样, 这样重复数量最少,
       且同一物质的重复不会挤在同几轮里(每轮顺序都不同)。
       注意: 类内配额 counts[c] 由总卡数与该类物质数决定, 配额 > 物质数时重复不可避免,
       但可以保证"重复的那几张尽量分散"——位置维度由 spreadSameSubstance() 继续处理。 */
    const stack: Substance[] = [];
    cats.forEach(c => {
        const pool = byCat[c];
        let bag: Substance[] = [];
        for (let k = 0; k < counts[c]; k++) {
            if (bag.length === 0) bag = shuffleBy([...pool], rng);   // 每轮重新洗牌
            stack.push(bag.pop()!);
        }
    });
    shuffleBy(stack, rng);
    return stack;
}

/**
 * 同物质分散(v2.9.12): 把「同层、空间上贴在一起」的同物质卡牌拆开
 * ------------------------------------------------------------------
 * 判定用**像素距离**而非 r/c —— 挑战布局是四组独立的角阵, r/c 是各角自己的局部坐标,
 * 跨角同 r/c 会被误判成邻居。
 * @param tiles 已带坐标(L/x/y/size/sub)的卡牌数组, 原地交换 sub
 * @returns 实际交换次数
 */
export function spreadSameSubstance<T extends { L: number; x: number; y: number; size: number; sub: Substance }>(
    tiles: T[],
    rng: () => number = Math.random,
): number {
    const NEAR = 116;                        // ≈ 两格(58×2): 同物质副本至少隔两格, 避免"一眼看到两块挨着"
    const near = (a: T, b: T) => a.L === b.L && a !== b && Math.hypot(a.x - b.x, a.y - b.y) <= NEAR;
    const clashAt = (pos: number, val: Substance) => tiles.some((t, i) => i !== pos && near(tiles[pos], t) && t.sub === val);

    let total = 0;
    for (let pass = 0; pass < 6; pass++) {
        let fixed = 0;
        for (let i = 0; i < tiles.length; i++) {
            for (let j = i + 1; j < tiles.length; j++) {
                if (tiles[i].sub !== tiles[j].sub || !near(tiles[i], tiles[j])) continue;
                /* 换到一个远处的同类槽位: 换过去后两边都不能产生新的相邻同物质 */
                const cand: number[] = [];
                for (let k = 0; k < tiles.length; k++) {
                    if (k === i || k === j) continue;
                    if (tiles[k].sub === tiles[i].sub) continue;
                    if (near(tiles[k], tiles[i])) continue;
                    if (clashAt(k, tiles[i].sub)) continue;
                    cand.push(k);
                }
                if (cand.length === 0) continue;
                const k = cand[Math.floor(rng() * cand.length)];
                const tmp = tiles[i].sub; tiles[i].sub = tiles[k].sub; tiles[k].sub = tmp;
                fixed++; total++;
                break;
            }
        }
        if (fixed === 0) break;
    }
    return total;
}

/* ==================== 游戏状态机 ==================== */
export class HuaGame {
    mode: Mode = "normal";
    layers: number[] = [...HLGX_DIFFICULTIES.normal.layers];
    trayMax: number = HLGX_DIFFICULTIES.normal.tray;

    tiles: Tile[] = [];
    tray: Tile[] = [];
    selected: Tile[] = [];
    gameOver = false;
    win = false;
    hp = 3;                                  // 剩余血量(上限3)
    clears = 0;                              // 成功消除组数(排行榜排名依据之一, v2.2.0)
    toolUsed = { undo: 0, out: 0, shuffle: 0 };
    settled = false;                         // 结算是否已处理
    result: { win: boolean; remain: number; tools: number; clears: number } | null = null;

    private tilesByLayer: Tile[][] = [];
    private listener: (() => void) | null = null;
    private rng: () => number = Math.random;   // v2.10.0 种子化: 每局由 newGame 注入

    constructor(mode: Mode = "normal") {
        this.applyMode(mode);
        this.newGame();
    }

    /* React 订阅: 每次状态变更后回调(用于触发重渲染) */
    onChange(fn: () => void) { this.listener = fn; }
    private emit() { this.listener?.(); }

    applyMode(mode: Mode) {
        const d = HLGX_DIFFICULTIES[mode];
        this.mode = mode;
        this.layers = [...d.layers];
        this.trayMax = d.tray;
    }

    /* 棋盘尺寸(px) = 所有方块最大外延 + 边距 */
    get boardW(): number {
        let m = 0;
        for (const t of this.tiles) m = Math.max(m, t.x + t.size);
        return m + 20;
    }
    get boardH(): number {
        let m = 0;
        for (const t of this.tiles) m = Math.max(m, t.y + t.size);
        return m + 20;
    }
    get remaining(): number {
        return this.tiles.filter(x => !x.removed).length;
    }

    /* ---- 新开一局 ---- */
    newGame(rng: () => number = Math.random) {
        this.rng = rng;   // v2.10.0 种子化: 同一种子 → 同一局(牌序/洗牌/撤回落位都由它决定)
        this.tiles = []; this.tray = []; this.selected = [];
        this.gameOver = false; this.win = false;
        this.toolUsed = { undo: 0, out: 0, shuffle: 0 };
        this.hp = 3;
        this.clears = 0;
        this.settled = false;
        this.result = null;

        const slots = this.mode === "extreme" ? buildExtremeSlots() : buildSlots(this.layers);
        const stack = buildStack(slots.length, this.rng);

        this.tiles = slots.map((slot, i) => {
            const pos = slot.px ?? slotXY(slot, this.layers);
            return {
                id: i, r: slot.r, c: slot.c, L: slot.L,
                x: pos.x, y: pos.y,           // 缓存坐标
                size: slot.size ?? TILE_W,    // 挑战模式大卡(150/75)
                sub: stack[i], color: slotColorIdx(slot.r, slot.c, slot.L),
                removed: false, blocked: false, revealed: true,
            };
        });
        /* v2.9.12: 铺好后再做「同物质分散」——同层贴在一起的两张同物质卡换开,
           避免玩家一眼看到两块同物质挨着、随手就能凑三消(按像素距离判定, 兼容挑战布局的四角阵) */
        spreadSameSubstance(this.tiles);
        this.rebuildLayers();
        this.refreshBlocked();
        this.emit();
    }

    /* ---- 遮挡 ---- */
    private rebuildLayers() {
        this.tilesByLayer = [];
        this.layers.forEach(() => this.tilesByLayer.push([]));
        this.tiles.forEach(t => this.tilesByLayer[t.L].push(t));
    }

    /* 遮挡解锁: 任意重叠即遮挡(v2.3.1 退回) —— 卡牌被任何更上层方块
       像素重叠即不可拾取, 盖住它的方块被取走即解锁。
       加速: 坐标已缓存, 遮挡只查更上层分组, 跳过已移除块 */
    isBlocked(t: Tile): boolean {
        for (let L = 0; L < t.L; L++) {
            for (const o of this.tilesByLayer[L]) {
                if (o.removed) continue;
                if (overlapXY(t, o)) return true;
            }
        }
        return false;
    }

    /* 揭示判定(v2.3.16, 用户 2026-12-10 定的规则):
       可见 = ①自己能点; 或 ②上方压着一张「能点」的卡(即只往下多看一层)。
       于是金字塔自然形成"可点边界 + 再下一层"的雾化效果: 边界清掉一层, 下层跟着露一层。
       特例: 与上方**完全重合**的竖列(柱子), 必须等上方整列清空才显示 —— 否则每抽走一张就翻出一张, 太送。 */
    isRevealed(t: Tile): boolean {
        if (!t.blocked) return true;
        /* 四个四分之一中心点采样: 每点只看压在该点上的**最上面**那张(层号最小),
           避免"远处卡擦到一角"就被当成覆盖(任意重叠判定会泄漏) */
        const q = t.size / 4, half = t.size / 2;
        const pts: [number, number][] = [
            [t.x + q, t.y + q], [t.x + q + half, t.y + q],
            [t.x + q, t.y + q + half], [t.x + q + half, t.y + q + half],
        ];
        let clickable = false;
        const shell = t.L > 0 ? this.tilesByLayer[t.L - 1] : [];   // 只查**紧邻上一层**("上一层"), 不跨层隔空点亮
        for (const [px, py] of pts) {
            let top: Tile | null = null;
            for (const o of shell) {
                if (o.removed) continue;
                if (px < o.x || px > o.x + o.size || py < o.y || py > o.y + o.size) continue;
                top = o;
            }
            if (!top) continue;                                // 该角上方没卡
            /* 竖列特例: 被完全重合的卡压着 → 必须整列清空才露出 */
            if (top.x === t.x && top.y === t.y && top.size === t.size) return false;
            if (!top.blocked) clickable = true;                // 任一角的上方是可点卡 → 可见不可点
        }
        return clickable;
    }

    private refreshBlocked() {
        // blocked 与 revealed 都只依赖 blocked, 故两趟足够(不必按层序迭代)
        for (const t of this.tiles) {
            if (t.removed) continue;
            t.blocked = this.isBlocked(t);    // 仅状态变化时 UI 才需要动
        }
        for (const t of this.tiles) {
            if (t.removed) continue;
            t.revealed = this.isRevealed(t);
        }
    }

    /* ---- 点击方块入槽 ---- */
    pickTile(t: Tile): PickResult {
        if (t.removed || this.gameOver || this.win) return "noop";
        if (this.isBlocked(t)) return "blocked";
        if (this.tray.length >= this.trayMax) return "trayFull";

        t.removed = true;
        this.tray.push(t);
        this.refreshBlocked();
        this.checkWin();
        this.checkLose();
        this.emit();
        return "ok";
    }

    /* ---- 手牌区: 选择与手动消除 ---- */
    toggleSelect(t: Tile) {
        if (this.gameOver || this.win) return;
        const i = this.selected.indexOf(t);
        if (i >= 0) { this.selected.splice(i, 1); } else { this.selected.push(t); }
        this.emit();
    }

    clearSelected(): ClearResult {
        if (this.gameOver || this.win || this.selected.length !== 3) return "noop";
        // 3 张牌需存在共同类别(有机酸等双类别物质可与两类分别配对)
        let common = catsOf(this.selected[0].sub);
        for (let i = 1; i < this.selected.length && common.length > 0; i++) {
            const cs = catsOf(this.selected[i].sub);
            common = common.filter((c) => cs.includes(c));
        }
        if (common.length === 0) {
            // 3 张无共同类别 → 扣 1 血, 不消除
            this.hp--;
            this.selected = [];
            this.emit();
            if (this.hp <= 0) this.lose();
            return "wrongSet";
        }
        const sel = this.selected;
        this.tray = this.tray.filter(x => !sel.includes(x));
        this.selected = [];
        this.clears++;                         // 成功消除一组(v2.2.0 计入排行榜)
        this.refreshBlocked();
        this.checkWin();
        this.checkLose();
        this.emit();
        return "cleared";
    }

    /* ---- 道具(每局限3次) ---- */
    /* 撤回: 槽内最后一块放回棋盘(原位被占则随机挪到空位) */
    undo(): ToolResult {
        if (this.gameOver || this.win || this.tray.length === 0) return "empty";
        if (this.toolUsed.undo >= TOOL_LIMIT) return "limit";
        this.toolUsed.undo++;
        const t = this.tray.pop()!;
        this.selected = this.selected.filter(x => x !== t);
        const occupied = this.tiles.some(x => !x.removed && x !== t && x.r === t.r && x.c === t.c && x.L === t.L);
        if (occupied) {
            const free = this.tiles.filter(x => x.removed && !this.tray.includes(x) && !this.selected.includes(x));
            if (free.length === 0) {
                // 无空位可回 → 放回槽内(次数已消耗, 与旧版一致)
                this.tray.push(t);
                this.emit();
                return "done";
            }
            const s = free[Math.floor(this.rng() * free.length)];
            t.r = s.r; t.c = s.c; t.L = s.L;
            t.x = s.x; t.y = s.y;             // 同步缓存坐标
            t.color = slotColorIdx(s.r, s.c, s.L);
        }
        t.removed = false;
        this.rebuildLayers();                 // 层级可能变化, 重建分组索引
        this.refreshBlocked();                // 放回的卡需重算遮挡状态(v2.2.0 修复)
        this.emit();
        return "done";
    }

    /* 移出: 槽内最靠前3块放回棋盘 —— 原位空置者放回原位, 原位被占者挪到空槽
       v2.2.0 修复: 旧实现仅找「其它空槽」, 手牌槽里的卡都取自棋盘原位时
       空槽集合为空 → 整批退回且次数已消耗, 表现为「移出不生效」 */
    /* 移出(v2.3.4 重做): 将当前选中的至多 3 张卡直接移除(等价于无伤消除,
       可 1/2/3 张、可不同类; 不扣血、不计消除组数; 未选中则返回 empty 不消耗次数) */
    moveOut(): ToolResult {
        if (this.gameOver || this.win) return "empty";
        if (this.toolUsed.out >= TOOL_LIMIT) return "limit";
        const sel = this.selected.slice(0, 3);
        if (sel.length === 0) return "empty";
        this.toolUsed.out++;
        this.tray = this.tray.filter(x => !sel.includes(x));
        this.selected = [];
        this.refreshBlocked();
        this.checkWin();
        this.checkLose();
        this.emit();
        return "done";
    }

    /* 洗牌: 打乱剩余方块的物质身份 */
    shuffleTiles(): ToolResult {
        if (this.gameOver || this.win) return "empty";
        if (this.toolUsed.shuffle >= TOOL_LIMIT) return "limit";
        this.toolUsed.shuffle++;
        const alive = this.tiles.filter(t => !t.removed);
        const subs = shuffleArr(alive.map(t => t.sub), this.rng);
        alive.forEach((t, i) => { t.sub = subs[i]; });
        spreadSameSubstance(alive, this.rng);      // v2.9.12: 洗牌后同样做同物质分散, 与开局一致
        this.emit();
        return "done";
    }

    /* ---- 胜负判定(与旧版逐字一致, 勿改) ---- */
    /* 是否存在可消除组合: 某类别至少有 3 张(多类别物质按全部类别计数,
       如醋酸既计入 acid 也计入 organic) */
    canEliminate(): boolean {
        const counts: Record<string, number> = {};
        this.tray.forEach(x => {
            for (const cat of catsOf(x.sub)) counts[cat] = (counts[cat] || 0) + 1;
        });
        return Object.values(counts).some(c => c >= 3);
    }

    /* 过关 = 全部卡牌被拾取 且 手牌槽无 3 张同类可消(最后一次消除也纳入考察,
       拾取完还需完成手牌里的三消, 消除后仍有三消可能则继续消, 直到无三消组合才通关) */
    checkWin() {
        if (this.gameOver || this.win) return;
        if (this.tiles.every(x => x.removed) && !this.canEliminate()) {
            this.tray = [];
            this.selected = [];
            this.win = true;
            this.showWin();
        }
    }

    checkLose() {
        if (this.gameOver || this.win) return;
        if (this.tray.length >= this.trayMax && !this.canEliminate()) { this.lose(); }
    }

    lose() {
        this.hp = 0;                          // 槽满无三消 → 扣除剩余全部血量并立即失败
        this.gameOver = true;
        this.settle(false);
    }

    private showWin() {
        this.gameOver = true; this.win = true;
        this.settle(true);
    }

    private settle(isWin: boolean) {
        if (this.settled) return;
        this.settled = true;
        this.result = {
            win: isWin,
            remain: this.tiles.filter(x => !x.removed).length,
            tools: this.toolUsed.undo + this.toolUsed.out + this.toolUsed.shuffle,
            clears: this.clears,
        };
        this.emit();
    }
}
