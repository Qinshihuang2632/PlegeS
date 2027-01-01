import { inWechat, RelayInvite } from "./RoomShare";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useSearchParams } from "react-router";
import { Bar, useCountdown } from "./shared";
import { post } from "./net";

type Sketch = number[][];
type Clue = string | Sketch;
type Room = {
    id: string;
    turn: number;
    waiting: boolean;
    busy?: boolean;
    ms?: number;
    clue?: Clue;
    history?: Clue[];
};

function Picture({ lines, onChange }: { lines: Sketch; onChange?: (lines: Sketch) => void }) {
    const active = useRef<number | null>(null);
    const data = useRef(lines);
    data.current = lines;
    function draw(e: PointerEvent<SVGSVGElement>, start: boolean) {
        if (!onChange || !e.isPrimary || (!start && active.current !== e.pointerId)) return;
        const box = e.currentTarget.getBoundingClientRect();
        const x = Math.round((500 * (e.clientX - box.left)) / box.width);
        const y = Math.round((300 * (e.clientY - box.top)) / box.height);
        const old = data.current;
        if (x < 0 || x > 500 || y < 0 || y > 300 || old.reduce((n, l) => n + l.length, 0) >= 4000) return;
        if (start) {
            if (old.length >= 100) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            active.current = e.pointerId;
            data.current = [...old, [x, y]];
        } else {
            const last = old.at(-1);
            if (!last || Math.hypot(x - last.at(-2)!, y - last.at(-1)!) < 2) return;
            data.current = [...old.slice(0, -1), [...last, x, y]];
        }
        onChange(data.current);
    }
    return (
        <svg
            className="sketch"
            viewBox="0 0 500 300"
            aria-label={onChange ? "画板" : "上一棒的画"}
            style={{ touchAction: onChange ? "none" : "auto" }}
            onPointerDown={(e) => draw(e, true)}
            onPointerMove={(e) => draw(e, false)}
            onLostPointerCapture={() => {
                active.current = null;
            }}
            onPointerUp={() => {
                active.current = null;
            }}
        >
            {lines.map((l, i) =>
                l.length === 2 ? (
                    <circle key={i} cx={l[0]} cy={l[1]} r="2" />
                ) : (
                    <polyline
                        key={i}
                        points={l.join(" ")}
                        fill="none"
                        stroke="#24213b"
                        strokeWidth="4"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                    />
                ),
            )}
        </svg>
    );
}

function Replay({ items }: { items: Clue[] }) {
    const [step, set] = useState(0);
    const [playing, play] = useState(true);
    useEffect(() => {
        if (!playing || step >= 4) return;
        const t = setTimeout(() => set((i) => i + 1), 2200);
        return () => clearTimeout(t);
    }, [step, playing]);
    const clue = items[step];
    return (
        <>
            <div className="paper" key={step}>
                <span className="tag">
                    {["原句", "第一棒 · 画", "第二棒 · 猜", "第三棒 · 画", "最后一棒 · 猜"][step]}
                </span>
                {typeof clue === "string" ? <h2>{clue}</h2> : <Picture lines={clue} />}
                {step === 4 && <p>最开始写的是「{String(items[0])}」</p>}
            </div>
            <div className="row">
                <button
                    disabled={!step}
                    onClick={() => {
                        play(false);
                        set(step - 1);
                    }}
                >
                    上一张
                </button>
                <button
                    className="primary"
                    onClick={() => {
                        if (step === 4) {
                            set(0);
                            play(true);
                        } else play(!playing);
                    }}
                >
                    {step === 4 ? "重新回放" : playing ? "暂停" : "播放"}
                </button>
                <button
                    disabled={step === 4}
                    onClick={() => {
                        play(false);
                        set(step + 1);
                    }}
                >
                    下一张
                </button>
            </div>
        </>
    );
}

export default function Relay() {
    const [params, change] = useSearchParams();
    const id = params.get("room");
    const [room, update] = useState<Room>();
    const [value, type] = useState("");
    const [lines, paint] = useState<Sketch>([]);
    const [error, warn] = useState("");
    const [busy, loading] = useState(false);
    const locked = useRef(false);
    const [end, until] = useState(0);
    const seconds = useCountdown(end);
    async function send(action: string) {
        if (locked.current) return;
        locked.current = true;
        loading(true);
        warn("");
        try {
            const r = await post<Room>({
                game: "relay",
                action,
                id,
                turn: room?.turn,
                value: action === "pass" ? ((room?.turn ?? 0) % 2 ? value : lines) : undefined,
            });
            update(r);
            until(r.ms === undefined ? 0 : Date.now() + r.ms);
            paint([]);
            type("");
            if (action === "create") {
                if (inWechat) location.replace("/campus/relay?room=" + r.id);
                else change({ room: r.id }, { replace: true });
            }
        } catch (e) {
            warn((e as Error).message);
        } finally {
            locked.current = false;
            loading(false);
        }
    }
    useEffect(() => {
        if (!id) void send("create");
        else if (room?.id !== id) void send("room");
    }, [id]);
    useEffect(() => {
        if (end && seconds === 0 && Date.now() >= end && lines.length && !busy && !error) void send("pass");
    }, [seconds, end, busy, error]);
    return (
        <>
            {!id && !room && (
                <p>{busy ? "正在开房…" : <button onClick={() => send("create")}>重新开房</button>}</p>
            )}
            {room && (
                <>
                    <div className="row tag">
                        <span>{room.history ? "接力回放" : "第 " + (room.turn + 1) + " / 4 棒"}</span>
                        <span>已完成 {room.turn} 棒</span>
                    </div>
                    {room.history ? (
                        <>
                            <Replay items={room.history} />
                            <RelayInvite replay />
                        </>
                    ) : room.waiting || room.busy ? (
                        <>
                            <h2>{room.waiting ? "轮到朋友了" : "有人正在画"}</h2>
                            <p>{room.waiting ? "朋友交卷后，刷新房间就能继续。" : "等对方交卷，再刷新房间。"}</p>
                            {room.waiting && <RelayInvite />}
                        </>
                    ) : Array.isArray(room.clue) ? (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                void send("pass");
                            }}
                        >
                            <h2>这画的是什么？</h2>
                            <Picture lines={room.clue} />
                            <input
                                value={value}
                                onChange={(e) => type(e.target.value)}
                                placeholder="用一句话写下来"
                                maxLength={48}
                                aria-label="猜测"
                            />
                            <button disabled={!value.trim() || busy} className="primary cta">
                                {room.turn === 3 ? "揭晓原句" : "交给下一棒"}
                            </button>
                        </form>
                    ) : typeof room.clue === "string" ? (
                        <>
                            <h2>{room.clue}</h2>
                            <p>
                                {seconds
                                    ? "剩 " + seconds + " 秒 · 到点自动交画"
                                    : lines.length
                                      ? "时间到"
                                      : "没落笔？等 5 秒后刷新房间再画。"}
                            </p>
                            <Bar value={seconds / 0.15} />
                            <Picture lines={lines} onChange={seconds && !busy ? paint : undefined} />
                            <div className="row cta">
                                <button disabled={!seconds || busy} onClick={() => paint(lines.slice(0, -1))}>
                                    撤销
                                </button>
                                <button
                                    disabled={!lines.length || busy}
                                    className="primary"
                                    onClick={() => send("pass")}
                                >
                                    画好了
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <h2>准备好画 15 秒了吗？</h2>
                            <p>房间已开好，可直接转发当前页。点开始看题，画完让朋友来猜。</p>
                            <button disabled={busy} className="primary cta" onClick={() => send("take")}>
                                开始画
                            </button>
                        </>
                    )}
                </>
            )}
            {error && (
                <p role="alert" className="bad">
                    {error}
                </p>
            )}
            {id && (
                <div className="row cta">
                    {(!end || error || !seconds) && (
                        <button disabled={busy} onClick={() => send("room")}>
                            刷新房间
                        </button>
                    )}
                    {(!end || !seconds) && (
                        <button
                            disabled={busy}
                            onClick={() => {
                                void send("create");
                            }}
                        >
                            另开一局
                        </button>
                    )}
                </div>
            )}
        </>
    );
}
