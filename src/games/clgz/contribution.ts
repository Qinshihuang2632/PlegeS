/*
 * 错了个字 · 手写笔迹自愿贡献(v1.4.0)
 * ===================================
 * 目的: 把「管理员攒样本」换成「玩家顺手贡献」, 缓解 ML 计划首版需上万条样本的人力瓶颈。
 * 方案: docs/clgz/clgz_handwriting_contribution.md
 *
 * 红线(代码层必须守住):
 *   1. 默认不勾选, 不勾 = 不上传; pref 只由玩家显式操作写入。
 *   2. 只上传「归一化笔画点序列 + 目标字 + 题型 + 系统判定 + 识别文本 + 画布尺寸 + 设备类型 + 随机代号」;
 *      不采集昵称(除非玩家勾了「上鸣谢榜」)、IP、UA、时间戳、设备指纹。
 *   3. 随机代号仅用于「按书写人划分训练集」, 与身份无关, 玩家可随时清除。
 *
 * 本文件只放纯函数(可单测), 不含 React / 不含网络请求。
 */
import { detectPlatform } from "@/shared/platform";

/** 玩家对本局笔迹贡献的长期选择(存在浏览器里, 由玩家显式设置) */
export type ContribPref = "always" | "never";
export type DeviceKind = "finger" | "mouse" | "stylus";
export type SampleKind = "artifact" | "poem" | "word";

const PREF_KEY = "clgz_contrib_pref";
const CREDIT_KEY = "clgz_contrib_credit";   // 「愿以上昵称进特别鸣谢」的长期选择
const WRITER_KEY = "clgz_contrib_writer";

export interface RawPoint { x: number; y: number }
export interface RawStroke { points: RawPoint[] }

/** 单条样本(一个字的一次书写) —— 字段与后端 functions/clgz/api/strokes.js 白名单一一对应 */
export interface StrokeSample {
    char: string;
    kind: SampleKind;
    recognized: string;
    sysJudge: "correct" | "wrong";
    canvas: [number, number];
    strokes: number[][][];
}

export const CONTRIB_MAX_SAMPLES = 8;   // 与每局题数一致
const MAX_STROKES = 40;                 // 单字笔画上限(含乱画上限, 防灌水)
const MAX_POINTS = 300;                 // 单笔点数上限
const MIN_POINT_GAP = 3;                // 抽稀: 相邻点距离小于此值(画布像素)则丢弃
const MIN_TOTAL_POINTS = 8;             // 全字总点数少于此值视为没写

/* ---------- 玩家偏好(浏览器本地) ---------- */

export function readContribPref(): ContribPref | null {
    try {
        const v = localStorage.getItem(PREF_KEY);
        return v === "always" || v === "never" ? v : null;
    } catch {
        return null;
    }
}

export function writeContribPref(p: ContribPref | null): void {
    try {
        if (p === null) localStorage.removeItem(PREF_KEY);
        else localStorage.setItem(PREF_KEY, p);
    } catch {
        /* 隐私模式 / 存储被禁: 静默忽略, 下次仍会询问 */
    }
}

/** 是否曾选择「愿以昵称进入特别鸣谢」(与贡献偏好一起持久化, 供自动贡献沿用) */
export function readCreditPref(): boolean {
    try {
        return localStorage.getItem(CREDIT_KEY) === "1";
    } catch {
        return false;
    }
}

export function writeCreditPref(v: boolean): void {
    try {
        if (v) localStorage.setItem(CREDIT_KEY, "1");
        else localStorage.removeItem(CREDIT_KEY);
    } catch {
        /* 隐私模式忽略 */
    }
}

/** 随机书写人代号(12 位, 与身份无关; 只用于按书写人划分训练集) */
export function writerId(): string {
    try {
        let v = localStorage.getItem(WRITER_KEY);
        if (!v) {
            const uuid = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : Math.random().toString(36) + Date.now().toString(36);
            v = uuid.replace(/-/g, "").slice(0, 12);
            localStorage.setItem(WRITER_KEY, v);
        }
        return v;
    } catch {
        return "anonymous";
    }
}

/* ---------- 设备类型 ---------- */

/** PointerEvent.pointerType → 三类设备; 取不到时按平台兜底(手游=手指, 端游=鼠标) */
export function deviceFromPointer(pointerType?: string): DeviceKind {
    if (pointerType === "pen") return "stylus";
    if (pointerType === "touch") return "finger";
    if (pointerType === "mouse") return "mouse";
    return detectPlatform() === "mobile" ? "finger" : "mouse";
}

/* ---------- 样本构造 ---------- */

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * 把画布原始笔迹归一化 + 抽稀成可上传样本。
 * 返回 null 表示这条不值得贡献(空白 / 点数过少), 调用方直接跳过。
 */
export function buildSample(args: {
    char: string;
    kind: SampleKind;
    recognized: string;
    sysJudge: "correct" | "wrong";
    size: number;
    strokes: RawStroke[];
}): StrokeSample | null {
    const { char, kind, recognized, sysJudge, size, strokes } = args;
    if (!char || !Number.isFinite(size) || size <= 0) return null;

    const out: number[][][] = [];
    let total = 0;
    for (const s of strokes.slice(0, MAX_STROKES)) {
        const pts: number[][] = [];
        let lastX = Number.NaN;
        let lastY = Number.NaN;
        for (const p of s.points) {
            if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
            if (Number.isFinite(lastX) && Math.hypot(p.x - lastX, p.y - lastY) < MIN_POINT_GAP) continue;
            lastX = p.x;
            lastY = p.y;
            pts.push([round3(clamp01(p.x / size)), round3(clamp01(p.y / size))]);
            if (pts.length >= MAX_POINTS) break;
        }
        if (pts.length > 0) {
            out.push(pts);
            total += pts.length;
        }
    }
    if (out.length === 0 || total < MIN_TOTAL_POINTS) return null;

    return { char, kind, recognized: recognized.slice(0, 8), sysJudge, canvas: [size, size], strokes: out };
}

/** 上报载荷(后端按白名单逐字段重建, 多余字段一律丢弃) */
export interface ContributionPayload {
    v: 1;
    writer: string;
    device: DeviceKind;
    credit: boolean;
    name?: string;
    samples: StrokeSample[];
}

export function buildPayload(args: {
    writer: string;
    device: DeviceKind;
    credit: boolean;
    name: string;
    samples: StrokeSample[];
}): ContributionPayload {
    const samples = args.samples.slice(0, CONTRIB_MAX_SAMPLES);
    const payload: ContributionPayload = {
        v: 1,
        writer: args.writer,
        device: args.device,
        credit: args.credit,
        samples,
    };
    /* 只有明确选择上鸣谢榜时才携带昵称(隐私最小化) */
    const nm = args.name.trim();
    if (args.credit && nm) payload.name = nm.slice(0, 10);
    return payload;
}
