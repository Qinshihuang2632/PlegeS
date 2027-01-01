import { randomAt } from "./challenge";
import { Friends } from "./Friends";
import { useEffect, useRef, useState } from "react";
import { Bar, Copy, shuffle } from "./shared";
import Scene, { type Look } from "./Scene";

const questions: [string, string, string][] = [
    ["力的国际单位是什么？", "牛顿", "焦耳"],
    ["匀速直线运动的加速度是多少？", "0", "不为零"],
    ["质量不变，合力翻倍，加速度呢？", "翻倍", "减半"],
    ["速度是矢量吗？", "是", "否"],
    ["1 千瓦等于多少瓦？", "1000", "100"],
    ["牛顿第二定律怎么写？", "F = ma", "F = m/a"],
    ["路程的国际单位是什么？", "米", "米每秒"],
    ["声音能在真空中传播吗？", "不能", "能"],
];
const tasks = ["传张纸条", "补昨天的作业", "吃一口面包", "翻两页漫画", "捡地上的笔"];
function fresh() {
    return {
        elapsed: 0,
        health: 3,
        progress: 0,
        look: "写板书" as Look,
        next: 2400,
        checks: 0,
        quiz: shuffle(questions),
        flip: randomAt(90) < 0.5,
        notice: "",
        noticeUntil: 0,
    };
}
export default function Desk() {
    const [state, set] = useState(fresh);
    const [started, start] = useState(false);
    const [held, hold] = useState(false);
    const pressed = useRef(false);
    const down = (v: boolean) => {
        pressed.current = v;
        hold(v);
    };
    const finished = state.progress >= 15000 || state.health <= 0 || state.elapsed >= 45000;
    const asking = state.look === "点名";
    const caught = state.look === "盯着你" || state.look === "后门有人";
    useEffect(() => {
        if (!started || finished) return;
        let last = performance.now();
        const release = () => down(false);
        const timer = setInterval(() => {
            const now = performance.now();
            const dt = Math.min(120, now - last);
            last = now;
            if (document.hidden) {
                release();
                return;
            }
            const acting = pressed.current;

            set((prev) => {
                const s = { ...prev, elapsed: prev.elapsed + dt };
                if (s.elapsed >= s.next) {
                    const chance = randomAt(s.checks * 3 + (s.look === "要回头了" ? 0 : 1));
                    if (s.look === "写板书") {
                        s.look = "要回头了";
                        s.next = s.elapsed + 750;
                    } else if (s.look === "要回头了") {
                        s.checks++;
                        s.look =
                            s.checks % 3 === 0
                                ? "点名"
                                : chance < 0.18
                                  ? "写板书"
                                  : chance < 0.42
                                    ? "后门有人"
                                    : "盯着你";
                        s.next = s.elapsed + (s.look === "点名" ? 4500 : 1300 + chance * 700);
                    } else {
                        if (s.look === "点名") {
                            s.health--;
                            s.notice = "没答上来，扣一颗心";
                            s.noticeUntil = s.elapsed + 1200;
                        }
                        s.look = "写板书";
                        s.next = s.elapsed + 1400 + chance * 1500;
                    }
                }
                if (s.noticeUntil > s.elapsed) return s;
                if (acting && (s.look === "盯着你" || s.look === "后门有人")) {
                    s.health--;
                    s.notice = "被发现了！";
                    s.noticeUntil = s.next;
                } else if (acting && s.look !== "点名") s.progress += dt;
                return s;
            });
        }, 50);
        window.addEventListener("blur", release);
        return () => {
            clearInterval(timer);
            window.removeEventListener("blur", release);
        };
    }, [started, finished]);
    useEffect(() => {
        if (asking || finished || state.noticeUntil > state.elapsed) down(false);
    }, [asking, finished, state.noticeUntil]);
    const q = state.quiz[Math.floor(state.checks / 3) % questions.length];
    function answer(choice: string) {
        const ok = choice === q[1];
        set({
            ...state,
            look: "写板书",
            next: state.elapsed + 2500,
            flip: randomAt(90 + state.checks) < 0.5,
            health: state.health - Number(!ok),
            notice: ok ? "答对了，坐下吧。" : "正确答案是 " + q[1],
            noticeUntil: state.elapsed + 900,
        });
    }
    const count = Math.min(5, Math.floor(state.progress / 3000));
    const task = tasks[count];
    const reset = () => {
        down(false);
        set(fresh());
        start(true);
    };
    if (finished)
        return (
            <>
                <span className="tag">课堂记录</span>
                <h2>
                    {count === 5
                        ? "下课铃还没响，全搞定了！"
                        : state.health <= 0
                          ? "下课来办公室一趟。"
                          : "下课了！"}
                </h2>
                <div className="big">{count} / 5</div>
                <p>
                    完成了 {count} 件事，用时 {(state.elapsed / 1000).toFixed(1)} 秒。
                </p>
                <div className="row cta">
                    <Friends game="desk" score={count} />
                    <button className="primary" onClick={reset}>
                        再上一节
                    </button>
                    <Copy text={"别让老师发现 · 做完了 " + count + " 件事 " + location.href} />
                </div>
            </>
        );
    const blocked = caught || state.noticeUntil > state.elapsed;
    return (
        <>
            <div className="row tag">
                <span>物理课 · {Math.ceil((45000 - state.elapsed) / 1000)} 秒</span>
                <span className="bad">{"♥ ".repeat(state.health)}</span>
            </div>
            <Scene look={state.look} active={held} />
            {!started ? (
                <>
                    <h2>等老师转过去，再动手。</h2>
                    <p>按住做小动作，老师回头就松开。45 秒做完五件事，被点名还得答题。</p>
                    <button className="cta primary" onClick={reset}>
                        上课了
                    </button>
                </>
            ) : asking ? (
                <>
                    <strong>
                        {q[0]}　{Math.ceil((state.next - state.elapsed) / 1000)} 秒
                    </strong>
                    <div className="cols">
                        {(state.flip ? [q[1], q[2]] : [q[2], q[1]]).map((a) => (
                            <button key={a} onClick={() => answer(a)}>
                                {a}
                            </button>
                        ))}
                    </div>
                </>
            ) : (
                <>
                    <div className="row">
                        <strong>{task}</strong>
                        <span>{count + 1} / 5</span>
                    </div>
                    <Bar value={(state.progress % 3000) / 30} />
                    <button
                        className="hold primary cta"
                        disabled={state.noticeUntil > state.elapsed}
                        style={{
                            background: blocked
                                ? "#963724"
                                : state.look === "要回头了"
                                  ? "#a55b00"
                                  : held
                                    ? "#02775b"
                                    : "",
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                        onPointerDown={(e) => {
                            if (e.isPrimary) {
                                e.currentTarget.setPointerCapture(e.pointerId);
                                down(true);
                            }
                        }}
                        onPointerUp={() => down(false)}
                        onPointerCancel={() => down(false)}
                        onLostPointerCapture={() => down(false)}
                        onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Enter") {
                                e.preventDefault();
                                down(true);
                            }
                        }}
                        onKeyUp={() => down(false)}
                        onBlur={() => down(false)}
                    >
                        {state.noticeUntil > state.elapsed
                            ? state.notice
                            : blocked
                              ? "别动！"
                              : state.look === "要回头了"
                                ? "快松手！"
                                : held
                                  ? "继续按住…"
                                  : "按住 · " + task}
                    </button>
                </>
            )}
        </>
    );
}
