import { inWechat } from "./RoomShare";
import { useSearchParams } from "react-router";
import { useEffect, useRef, useState } from "react";
import { Bar, Copy, useCountdown } from "./shared";
import { post } from "./net";

type Result = {
    preset: number;
    question: string;
    answer: string;
    same: number;
    total: number;
    score: number;
    example: string;
    top: { answer: string; votes: number }[];
};
type Quiz = { date: string; results: Result[]; current: { question: string; ms: number } | null };

function ResultRow({ item: r }: { item: Result }) {
    return (
        <div className="paper">
            <p>{r.question}</p>
            <div className="row">
                <h2>{r.answer || "未答中"}</h2>
                <strong>+{r.score} 分</strong>
            </div>
            <p>
                {r.preset
                    ? "真人 " + (r.total - r.preset) + " 票 + 预设 10 票，其中 " + r.same + " 票和你相同。"
                    : r.answer
                      ? "答对的 " + r.total + " 人里，" + r.same + " 人写了这个答案（含你）。"
                      : "参考答案：" + r.example}
            </p>
            {r.top.map((t) => (
                <div key={t.answer}>
                    <div className="row tag">
                        <span>{t.answer}</span>
                        <span>{t.votes} 票</span>
                    </div>
                    <Bar value={(100 * t.votes) / r.total} />
                </div>
            ))}
        </div>
    );
}

function saveCard(q: Quiz, label: string) {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 1100;
    const ctx = canvas.getContext("2d")!;
    const wash = ctx.createLinearGradient(0, 0, 600, 1000);
    wash.addColorStop(0, "#c1dcff");
    wash.addColorStop(1, "#fafcff");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 960, 1100);
    ctx.fillStyle = "#205394";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("p了个s   /   撞了个答     " + q.date, 64, 94);
    ctx.fillStyle = "#171b23";
    ctx.font = "bold 68px sans-serif";
    ctx.fillText(label + "   " + q.results.reduce((a, b) => a + b.score, 0) + " 分", 64, 216);
    q.results.forEach((r, i) => {
        const y = 325 + i * 135;
        ctx.font = "28px sans-serif";
        ctx.fillStyle = "#535c70";
        ctx.fillText(r.question, 65, y, 820);
        ctx.font = "bold 40px sans-serif";
        ctx.fillStyle = "#171b23";
        ctx.fillText(r.answer || "未答中", 65, y + 60);
        ctx.fillText("+" + r.score, 765, y + 60);
    });
    ctx.font = "28px sans-serif";
    ctx.fillText(location.host + "   ·   今日五题", 65, 1030);
    const a = document.createElement("a");
    a.href = canvas.toDataURL();
    a.download = "撞了个答-" + q.date + ".png";
    a.click();
}

export default function Clash() {
    const [params, change] = useSearchParams();
    const mode = params.get("mode") === "popular" ? "popular" : "rare";
    const choose = (value: string) => {
        const next = new URLSearchParams(params);
        next.set("mode", value);
        if (inWechat && value !== mode) location.replace(location.pathname + "?" + next);
        else change(next, { replace: true });
    };
    const [quiz, set] = useState<Quiz>();
    const [end, until] = useState(0);
    const [value, type] = useState("");
    const [busy, loading] = useState(false);
    const [error, warn] = useState("");
    const lock = useRef(false);
    const seconds = useCountdown(end);
    const n = quiz?.results.length ?? 0;
    const label = mode === "rare" ? "避开大家" : "猜热门";
    async function send(action: string) {
        if (lock.current) return;
        lock.current = true;
        loading(true);
        warn("");
        try {
            const q = await post<Quiz>({ game: "clash", action, mode, date: quiz?.date, round: n, text: value });
            set(q);
            until(q.current ? Date.now() + q.current.ms : 0);
            type("");
        } catch (e) {
            warn((e as Error).message);
        } finally {
            loading(false);
            lock.current = false;
        }
    }
    useEffect(() => {
        if (end && seconds === 0 && Date.now() >= end && !error && !busy) void send("vote");
    }, [seconds, end, error, busy]);
    const score = quiz?.results.reduce((a, b) => a + b.score, 0) ?? 0;
    return (
        <>
            {!quiz ? (
                <>
                    <span className="tag">每日五题 · 每题 10 秒</span>
                    <h2>写个质数。你也想写 2 吗？</h2>
                    <div className="cols">
                        {["rare", "popular"].map((m, i) => (
                            <button key={m} disabled={busy} aria-pressed={mode === m} onClick={() => choose(m)}>
                                {i ? "猜热门" : "避开大家"}
                            </button>
                        ))}
                    </div>
                    <div className="paper">
                        <strong>{mode === "rare" ? "和别人撞了，就得分着拿。" : "猜猜大家会写什么。"}</strong>
                        <p>
                            {mode === "rare"
                                ? "只有你写，得 100 分。两个人写，各得 50 分。"
                                : "每题有 10 张预设票。加上真人正确答案后，你选的答案占几成，就拿几成分。"}
                        </p>
                    </div>
                    <p>每天零点换题，按北京时间算。两种玩法各有一次机会，分数会随大家的答案变化。</p>
                    <button className="cta primary" disabled={busy} onClick={() => send("status")}>
                        进入今日挑战
                    </button>
                </>
            ) : (
                <>
                    <div className="row tag">
                        <span>
                            {quiz.date} · {label}
                        </span>
                        <span>{score} 分</span>
                    </div>
                    {quiz.current ? (
                        <form
                            key={n}
                            onSubmit={(e) => {
                                e.preventDefault();
                                void send("vote");
                            }}
                        >
                            <Bar value={seconds * 10} />
                            <p>
                                第 {n + 1} / 5 题　还剩 {seconds} 秒
                            </p>
                            <h2>{quiz.current.question}</h2>
                            <input
                                placeholder="写一个答案"
                                aria-label="你的答案"
                                autoFocus
                                autoComplete="off"
                                maxLength={60}
                                value={value}
                                onChange={(e) => type(e.target.value)}
                                disabled={busy || !seconds}
                            />
                            <button className="primary cta" disabled={busy}>
                                {busy ? "提交中…" : value.trim() ? "交卷" : "跳过这题"}
                            </button>
                        </form>
                    ) : n < 5 ? (
                        <>
                            {n > 0 ? (
                                <ResultRow item={quiz.results[n - 1]} />
                            ) : (
                                <>
                                    <h2>准备好了吗？</h2>
                                    <p>看到题目开始计时，到点自动提交。</p>
                                </>
                            )}
                            <button className="cta primary" disabled={busy} onClick={() => send("begin")}>
                                开始第 {n + 1} 题
                            </button>
                        </>
                    ) : (
                        <>
                            <h2>五题答完了</h2>
                            <div className="big">{score} / 500</div>
                            <div className="row cta">
                                <button className="primary" onClick={() => saveCard(quiz, label)}>
                                    保存成绩图
                                </button>
                                <Copy
                                    text={"撞了个答 · " + label + "，今天拿了 " + score + " 分。" + location.href}
                                />
                                <button disabled={busy} onClick={() => send("status")}>
                                    刷新统计
                                </button>
                            </div>
                            {quiz.results.map((r) => (
                                <ResultRow key={r.question} item={r} />
                            ))}
                        </>
                    )}
                    {!quiz.current && (
                        <button className="cta" disabled={busy} onClick={() => set(undefined)}>
                            换个玩法
                        </button>
                    )}
                </>
            )}
            {error && (
                <div className="row">
                    <p className="bad" role="alert">
                        {error}
                    </p>
                    <button onClick={() => send("status")}>重新载入</button>
                </div>
            )}
        </>
    );
}
