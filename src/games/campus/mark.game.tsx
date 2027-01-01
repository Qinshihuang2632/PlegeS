import { Friends } from "./Friends";
import { useState } from "react";
import { Check, PenLine } from "lucide-react";
import { Bar, Copy, shuffle, useCountdown } from "./shared";

type Paper = [string, string, string[], number, string];
// Index of the first incorrect line, or -1 if the entire response is correct.
const bank: Paper[] = [
    [
        "数学",
        "解方程 x² = 4",
        ["两边同时开平方", "x = 2", "所以原方程只有一个解"],
        1,
        "开平方得到 |x| = 2，别漏掉 −2。",
    ],
    ["数学", "解方程 x² = x", ["两边同时除以 x", "得到 x = 1"], 0, "x 可能为 0，直接除会漏解。"],
    [
        "数学",
        "求函数 y = 3x² 在 x = 2 处的斜率",
        ["y′ = 6x", "代入 x = 2，斜率为 12"],
        -1,
        "导数在该点的值就是切线斜率。",
    ],
    [
        "数学",
        "掷两枚公平硬币，恰好一正一反的概率？",
        ["共有 4 种等可能的结果", "其中正反和反正都符合", "概率为 2 / 4 = 1 / 2"],
        -1,
        "两枚硬币可以区分，正反和反正各算一次。",
    ],
    [
        "数学",
        "计算 sin 30° + cos 60°",
        ["sin 30° = 1/2", "cos 60° = √3/2", "和为 (1+√3)/2"],
        1,
        "cos 60° = 1/2，答案是 1。",
    ],
    ["数学", "求 |−3| − 5", ["|−3| = 3", "3 − 5 = 2"], 1, "3 减去 5 等于 −2。"],
    [
        "化学",
        "写出氢气燃烧的化学方程式",
        ["反应物是氢气和氧气", "点燃条件下，H₂ + O₂ → H₂O"],
        1,
        "氧原子数不守恒，应为 2H₂ + O₂ → 2H₂O。",
    ],
    [
        "化学",
        "写出铁在氧气中燃烧的产物",
        ["铁丝点燃后在氧气中剧烈燃烧", "产生黑色固体", "产物是 Fe₂O₃"],
        2,
        "黑色固体是 Fe₃O₄。",
    ],
    [
        "化学",
        "盐酸与氢氧化钠溶液反应",
        ["生成氯化钠和水", "HCl + NaOH → NaCl + H₂O"],
        -1,
        "这是酸碱中和反应，配平也正确。",
    ],
    [
        "物理",
        "小车匀速直线运动，10 秒走 50 米。求速度大小。",
        ["v = s / t", "代入 50 / 10 = 5", "速度大小为 5 m/s²"],
        2,
        "速度单位是 m/s，加速度单位才是 m/s²。",
    ],
    [
        "物理",
        "2 kg 物体受到 6 N 合力，求加速度大小",
        ["由 F = ma", "a = F/m", "a = 3 m/s²"],
        -1,
        "合力除以质量得到加速度。",
    ],
    [
        "英语",
        "把「她每天坐公交车上学」译成英语",
        ["She go to school", "by bus every day."],
        0,
        "主语是第三人称单数，动词用 goes。",
    ],
    ["英语", "把「我昨天丢了钥匙」译成英语", ["I lost my key", "yesterday."], -1, "昨天发生的事用一般过去时。"],
    [
        "英语",
        "找出并写出复数形式",
        ["child → children", "sheep → sheeps", "mouse → mice"],
        1,
        "sheep 单复数同形。",
    ],
    ["语文", "默写《静夜思》后两句", ["举头望明月，", "低头思故乡。"], -1, "李白《静夜思》。"],
    ["语文", "默写《山居秋暝》颔联", ["明月松间照，", "清泉石上留。"], 1, "末字应为「流」。"],
    [
        "语文",
        "补全《登鹳雀楼》",
        ["白日依山尽，", "黄河入海流。", "欲穷千里目，更上一层楼。"],
        -1,
        "这是王之涣的《登鹳雀楼》。",
    ],
    [
        "历史",
        "按发生时间从早到晚写出三件事和年份",
        ["鸦片战争爆发，1840 年", "辛亥革命爆发，1912 年", "五四运动，1919 年"],
        1,
        "辛亥革命爆发于 1911 年。",
    ],
    [
        "生物",
        "列举 DNA 中的四种碱基",
        ["腺嘌呤和鸟嘌呤", "胞嘧啶和尿嘧啶"],
        1,
        "DNA 中通常含胸腺嘧啶，RNA 中通常含尿嘧啶。",
    ],
    [
        "地理",
        "写出地球自转及其影响",
        ["地球自西向东自转", "自转产生昼夜交替"],
        -1,
        "地球在自转中交替面向和背向太阳。",
    ],
];

export default function Mark() {
    const [end, setEnd] = useState(0);
    const [papers, deal] = useState<Paper[]>([]);
    const [marks, record] = useState<number[]>([]);
    const seconds = useCountdown(end);
    const start = () => {
        deal(shuffle(bank).slice(0, 10));
        record([]);
        setEnd(Date.now() + 60000);
    };
    const count = marks.length;
    const correct = marks.filter((m, i) => papers[i][3] === m).length;
    if (!end)
        return (
            <>
                <span className="tag">阅卷室 · 10 份答卷</span>
                <h2>第一处错在哪儿？</h2>
                <div className="paper">
                    <span className="tag">试批示例　解方程 x² = 4</span>
                    <button className="line" disabled>
                        两边同时开平方
                    </button>
                    <button className="line circled" disabled>
                        x = 2
                    </button>
                    <p className="bad">漏了一个解，x 还可以是 −2。</p>
                </div>
                <p>点出第一处错误。没找到错？给他打个勾。</p>
                <button className="cta primary" onClick={start}>
                    <PenLine size={18} />
                    开始阅卷 · 60 秒
                </button>
            </>
        );
    if (count === 10 || !seconds) {
        const unfair = marks.filter((m, i) => m !== -1 && papers[i][3] === -1).length;
        return (
            <>
                <span className="tag">阅卷结束</span>
                <h2>{correct === 10 ? "红笔交给你，放心。" : "批对了 " + correct + " 份"}</h2>
                <div className="big">{correct * 10} 分</div>
                <Friends game="mark" score={correct * 10} />
                <p>
                    错扣 {unfair} 份 · 漏判或圈错 {count - correct - unfair} 份 · 没来得及看 {10 - count} 份
                </p>
                <div className="row cta">
                    <button className="primary" onClick={start}>
                        再批一摞
                    </button>
                    <Copy text={"判了个卷 · 我批对了 " + correct + " 份。你来试试 " + location.href} />
                </div>
                {papers.map((p, i) => (
                    <details key={i}>
                        <summary className={marks[i] === p[3] ? "good" : "bad"}>
                            {i + 1}. {p[1]} ·{" "}
                            {marks[i] === undefined ? "未批" : marks[i] === p[3] ? "正确" : "误判"}
                        </summary>
                        {p[2].map((s, j) => (
                            <p key={j} className={p[3] === j ? "bad" : ""}>
                                {s}
                                {marks[i] === j && " ← 你圈的"}
                            </p>
                        ))}
                        <p>{p[4]}</p>
                    </details>
                ))}
            </>
        );
    }
    const [subject, prompt, lines] = papers[count];
    const mark = (value: number) => {
        if (Date.now() < end) record((prev) => (prev.length === count ? [...prev, value] : prev));
    };
    return (
        <>
            <div className="row tag">
                <span>
                    {subject} · 第 {count + 1} / 10 份
                </span>
                <span>{seconds} 秒</span>
            </div>
            <Bar value={seconds / 0.6} />
            <div className="paper" key={count}>
                <strong>{prompt}</strong>
                {lines.map((line, i) => (
                    <button className="line" key={i} onClick={() => mark(i)}>
                        {line}
                    </button>
                ))}
            </div>
            <p>点第一处错误，或给整份答案打勾。</p>
            <button className="primary cta" onClick={() => mark(-1)}>
                <Check />
                全部正确
            </button>
        </>
    );
}
