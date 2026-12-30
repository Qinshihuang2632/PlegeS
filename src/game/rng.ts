/*
 * 种子化 RNG 工具(平台 v2.10.0 / 规范见 docs/platform/CONVENTIONS.md §十二)
 * ================================================================
 * 目标: 同一个种子 → 同一局题目(像 Minecraft 的 seed)。
 *   hashSeed(s)       字符串 → 32 位无符号种子(FNV-1a)
 *   mulberry32(seed)  可复现 PRNG(同一 seed → 同一序列)
 *   rngFromSeed(s)    字符串/数字 seed → rng 函数, 直接传给 newGame(mode, rng)
 *   randomSeed()      普通模式用: 取一个随机 seed 字符串(可展示/复现)
 * 约定: core 内不得直接 Math.random(除默认参数与纯表现层), 一律用传入的 rng。
 */
export function hashSeed(s: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
}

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

export function rngFromSeed(seed: string | number): () => number {
    return mulberry32(typeof seed === "number" ? seed >>> 0 : hashSeed(seed));
}

/** 随机种子(8 位 base36), 用于普通模式: 展示/分享后可用 ?seed= 复现同一局 */
export function randomSeed(): string {
    try {
        const a = new Uint32Array(2);
        crypto.getRandomValues(a);
        return (a[0].toString(36) + a[1].toString(36)).slice(0, 8).padStart(8, "0");
    } catch {
        return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    }
}

/** 从 URL 读取 ?seed=xxx(复现模式) */
export function seedFromUrl(search: string): string {
    const v = new URLSearchParams(search).get("seed");
    return v ? v.slice(0, 32) : "";
}

/* 页面级种子选择器(v2.10.0 / S6):
 *   · URL 带 ?seed=xxx → 本页第一局用这个种子(复现/分享)
 *   · 否则每局随机一个种子
 *   · replay() 让下一局重新使用本局种子("重玩本种子")
 *   · last 始终是最近一局的种子(可展示/拼接分享链接 ?seed=xxx) */
export function makeSeedPicker() {
    let pending = seedFromUrl(typeof window !== "undefined" ? window.location.search : "");
    let last = "";
    /* S6: 把当前种子写回地址栏 ?seed=xx —— 刷新可复现、复制链接可分享同一局 */
    const syncUrl = (s: string) => {
        try {
            const u = new URL(window.location.href);
            u.searchParams.set("seed", s);
            window.history.replaceState(null, "", u.toString());
        } catch { /* ignore */ }
    };
    return {
        next(): string { const s = pending || randomSeed(); pending = ""; last = s; syncUrl(s); return s; },
        replay(): void { if (last) pending = last; },
        get last(): string { return last; },
    };
}

/** 取 ?seed= 时给玩家用的展示串(<= 16 字符) */
export function shortSeed(seed: string): string { return String(seed).slice(0, 16); }
