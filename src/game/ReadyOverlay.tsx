/*
 * 开局屏(v2.9.15)
 * ================
 * 统一七个游戏的「点开始才开局」流程: 选难度/改昵称/定排行之后, 玩家点开始才生成题目并计时。
 * 实现成**遮罩**而不是改各页结构 —— 各游戏主体差异太大, 遮罩能把「未开始时看不到题目」这件事
 * 一次性保证, 且不影响各页自己的进行中布局。
 * 遮罩覆盖全屏, 下设背景模糊, 只展示: 标题 + 本局规模/题型说明 + 开始按钮。
 */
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
                    className={cn("flex-1 rounded-full px-2 py-1.5 text-xs font-semibold transition",
                        value === o.value ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground")}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function ReadyOverlay({ title, lines, buttonLabel, onStart, className, children, inline }: {
    title: string;
    /** 关卡简介: 几道题、什么题型、怎么计分 —— 帮玩家开打前了解情况 */
    lines: string[];
    buttonLabel: string;
    onStart: () => void;
    className?: string;
    /** 面板内的额外内容(通常是难度选择) */
    children?: ReactNode;
    /** 内嵌模式: 只盖住所在的相对定位容器(棋盘区), 而不是整页 —— 与其它游戏的开局卡观感一致 */
    inline?: boolean;
}) {
    return (
        <div className={cn(
            inline ? "absolute inset-0 z-20 flex items-center justify-center bg-background/80 px-2"
                : "fixed inset-0 z-40 flex items-center justify-center bg-background/92 px-4 backdrop-blur-sm",
            className,
        )}>
            <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-5 text-center", inline ? "shadow-sm" : "shadow-lg")}>
                <h2 className="text-lg font-bold">{title}</h2>
                <ul className="mt-3 space-y-1.5 text-left text-[13px] leading-relaxed text-muted-foreground">
                    {lines.map((t, i) => <li key={i}>· {t}</li>)}
                </ul>
                {children}
                <Button className="mt-5 w-full" size="lg" onClick={onStart}>{buttonLabel}</Button>
                <p className="mt-2 text-[11px] text-muted-foreground">点开始后才生成题目并开始计时</p>
            </div>
        </div>
    );
}
