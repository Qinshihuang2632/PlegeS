import { GameMark } from "./GameMark";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** 开局屏里的难度选择: 遮罩盖住了页面顶部的难度标签, 必须在面板内再给一份 */
export function ReadyModeTabs<T extends string>({ options, value, onChange }: {
    options: { value: T; label: string }[];
    value: T;
    onChange: (v: T) => void;
}) {
    return (
        <div className="mt-4 flex gap-1 rounded-full bg-muted p-1">
            {options.map((o) => (
                <button key={o.value} onClick={() => onChange(o.value)}
                    className={cn("min-h-10 flex-1 rounded-full px-1 py-1.5 text-xs font-semibold transition",
                        value === o.value ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground")}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function ReadyOverlay({ title, lines, buttonLabel, onStart, children }: {
    title: string; lines: string[]; buttonLabel: string;
    onStart: () => void; children?: ReactNode;
}) {
    return (
        <section className="launch-pad rounded-2xl border bg-card text-center">
            <GameMark />
            <h2>{title}</h2>
            <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
            {children}
            <Button size="lg" onClick={onStart}>{buttonLabel}</Button>
        </section>
    );
}
