import { randomAt } from "./challenge";
import { useState, useEffect } from "react";

export function shuffle<T>(items: readonly T[]) {
    const shuffled = [...items];
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(randomAt(i) * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

export function useCountdown(end: number) {
    const [now, tick] = useState(Date.now);
    useEffect(() => {
        if (!end) return;
        tick(Date.now());
        const id = setInterval(() => {
            tick(Date.now());
            if (Date.now() >= end) clearInterval(id);
        }, 100);
        return () => clearInterval(id);
    }, [end]);
    return Math.max(0, Math.ceil((end - now) / 1000));
}

export function Bar({ value }: { value: number }) {
    return (
        <div className="bar">
            <i style={{ width: Math.max(0, Math.min(100, value)) + "%" }} />
        </div>
    );
}

export function Copy({ text, label = "复制成绩" }: { text: string; label?: string }) {
    const [status, set] = useState("");
    return (
        <>
            <button
                onClick={async () => {
                    try {
                        await navigator.clipboard.writeText(text);
                        set("已复制");
                    } catch {
                        set("手动复制");
                    }
                }}
            >
                {status || label}
            </button>
            {status === "手动复制" && <input readOnly value={text} onFocus={(e) => e.target.select()} />}
        </>
    );
}
