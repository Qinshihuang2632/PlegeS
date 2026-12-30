/*
 * 错了个字 · 笔迹贡献纯逻辑测试 (src/games/clgz/contribution.test.ts) —— v1.4.0
 * 覆盖: 归一化/抽稀/无效笔迹丢弃、设备类型映射、上报载荷的隐私最小化、浏览器偏好读写。
 * 红线回归: 载荷只有玩家显式选择「上鸣谢榜」时才带昵称。
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
    CONTRIB_MAX_SAMPLES, buildPayload, buildSample, deviceFromPointer,
    readContribPref, readCreditPref, writeContribPref, writeCreditPref, writerId, type StrokeSample,
} from "./contribution";

/* localStorage 垫片(默认测试环境是 node, 没有浏览器存储) */
function installStorage(seed: Record<string, string> = {}) {
    const m = new Map<string, string>(Object.entries(seed));
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
        getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
        setItem: (k: string, v: string) => { m.set(k, v); },
        removeItem: (k: string) => { m.delete(k); },
        clear: () => m.clear(),
        key: () => null,
        length: 0,
    } as Storage;
    return m;
}

const stroke = (pts: [number, number][]) => ({ points: pts.map(([x, y]) => ({ x, y })) });

/** 一条够长的合规笔迹(20 个点, 间距 10px) */
const longStroke = () => stroke(Array.from({ length: 20 }, (_, i) => [10 + i * 10, 10 + i * 10] as [number, number]));

describe("buildSample 归一化与过滤", () => {
    it("空白笔迹 → null(不上传)", () => {
        expect(buildSample({ char: "馏", kind: "artifact", recognized: "", sysJudge: "wrong", size: 280, strokes: [] })).toBeNull();
        expect(buildSample({ char: "馏", kind: "artifact", recognized: "", sysJudge: "wrong", size: 280, strokes: [stroke([[1, 1]])] })).toBeNull();
    });

    it("坐标归一化到 0~1 并保留 3 位小数", () => {
        const s = buildSample({ char: "馏", kind: "artifact", recognized: "广场", sysJudge: "wrong", size: 280, strokes: [longStroke()] });
        expect(s).not.toBeNull();
        const flat = s!.strokes.flat();
        expect(flat.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true);
        // 1/3 之类不能出现长尾小数
        expect(flat.every(([x, y]) => String(x).length <= 6 && String(y).length <= 6)).toBe(true);
        expect(s!.canvas).toEqual([280, 280]);
        expect(s!.recognized).toBe("广场");
        expect(s!.sysJudge).toBe("wrong");
    });

    it("相邻过近的点被抽稀(3px 阈值)", () => {
        const dense = stroke(Array.from({ length: 100 }, (_, i) => [50 + i * 0.5, 50] as [number, number]));
        const s = buildSample({ char: "锥", kind: "word", recognized: "", sysJudge: "correct", size: 280, strokes: [dense] });
        expect(s).not.toBeNull();
        expect(s!.strokes[0].length).toBeLessThan(20);   // 100 个 0.5px 间隔的点应被抽到个位数
    });

    it("笔画数上限 40 / 单笔点数上限 300", () => {
        const many = Array.from({ length: 60 }, () => longStroke());
        const s = buildSample({ char: "醛", kind: "word", recognized: "", sysJudge: "wrong", size: 280, strokes: many });
        expect(s!.strokes.length).toBe(40);

        const huge = stroke(Array.from({ length: 900 }, (_, i) => [i * 4, 100] as [number, number]));
        const s2 = buildSample({ char: "醛", kind: "word", recognized: "", sysJudge: "wrong", size: 280, strokes: [huge] });
        expect(s2!.strokes[0].length).toBeLessThanOrEqual(300);
    });

    it("识别文本截断到 8 字(防超长灌水)", () => {
        const s = buildSample({ char: "馏", kind: "artifact", recognized: "一".repeat(50), sysJudge: "wrong", size: 280, strokes: [longStroke()] });
        expect(s!.recognized.length).toBe(8);
    });
});

describe("deviceFromPointer 设备类型", () => {
    it("pen→触控笔 / touch→手指 / mouse→鼠标", () => {
        expect(deviceFromPointer("pen")).toBe("stylus");
        expect(deviceFromPointer("touch")).toBe("finger");
        expect(deviceFromPointer("mouse")).toBe("mouse");
    });
    it("取不到指针类型时按平台兜底(node 环境 → 端游 → 鼠标)", () => {
        expect(deviceFromPointer("")).toBe("mouse");
        expect(deviceFromPointer(undefined)).toBe("mouse");
    });
});

describe("buildPayload 隐私最小化", () => {
    const samples: StrokeSample[] = Array.from({ length: 12 }, () => ({
        char: "馏", kind: "artifact", recognized: "", sysJudge: "wrong", canvas: [280, 280], strokes: [[[0.1, 0.1]]],
    }));

    it("样本条数截断到每局上限", () => {
        const p = buildPayload({ writer: "abc123", device: "finger", credit: false, name: "", samples });
        expect(p.samples.length).toBe(CONTRIB_MAX_SAMPLES);
        expect(p.v).toBe(1);
        expect(p.writer).toBe("abc123");
        expect(p.device).toBe("finger");
    });

    it("未勾选鸣谢 → 载荷里不含昵称字段", () => {
        const p = buildPayload({ writer: "abc123", device: "mouse", credit: false, name: "ps", samples });
        expect("name" in p).toBe(false);
    });

    it("勾选鸣谢且填了昵称 → 才带上昵称(截断 10 字)", () => {
        const p = buildPayload({ writer: "abc123", device: "mouse", credit: true, name: "一个特别长的昵称超过十个字了", samples });
        expect(p.name).toBe("一个特别长的昵称超过");
        expect([...p.name!].length).toBe(10);
    });

    it("勾选鸣谢但昵称为空 → 依然不带 name 字段", () => {
        const p = buildPayload({ writer: "abc123", device: "mouse", credit: true, name: "   ", samples });
        expect("name" in p).toBe(false);
    });
});

describe("浏览器偏好读写", () => {
    beforeEach(() => { installStorage(); });
    afterEach(() => { delete (globalThis as unknown as { localStorage?: Storage }).localStorage; });

    it("默认没有偏好(每次都会询问)", () => {
        expect(readContribPref()).toBeNull();
    });

    it("写入 always / never 后可读回; 写 null 清除", () => {
        writeContribPref("always");
        expect(readContribPref()).toBe("always");
        writeContribPref("never");
        expect(readContribPref()).toBe("never");
        writeContribPref(null);
        expect(readContribPref()).toBeNull();
    });

    it("非法值视为无偏好(不把脏数据当同意)", () => {
        writeContribPref("yes" as unknown as "always");
        expect(readContribPref()).toBeNull();
    });

    it("书写人代号稳定且在 12 位以内", () => {
        const a = writerId();
        expect(a.length).toBeLessThanOrEqual(12);
        expect(writerId()).toBe(a);   // 同一浏览器内稳定, 便于按书写人划分数据集
    });

    it("鸣谢意愿是长期选择: 默认否, 写入后可读回, 取消后清除", () => {
        expect(readCreditPref()).toBe(false);
        writeCreditPref(true);
        expect(readCreditPref()).toBe(true);
        writeCreditPref(false);
        expect(readCreditPref()).toBe(false);
    });
});
