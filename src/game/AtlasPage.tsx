/*
 * 化了个学 · 物质图鉴(v2.3.17)
 * ================================
 * 305 种物质按分类列出: 化学式 + 中文名 + 性质简介。
 * 桌面可悬停看简介, 手机端没有 hover —— 图鉴就是"想慢慢看"的正式入口。
 */
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PLATFORM_VERSION } from "@/version";
import { HLGX_CATS, HLGX_DESC, HLGX_SUBSTANCES, type Category } from "./substances";

export function AtlasPage() {
    const [q, setQ] = useState("");

    const groups = useMemo(() => {
        const cats = Object.keys(HLGX_CATS) as Category[];
        return cats
            .map((c) => ({
                c,
                label: HLGX_CATS[c].label,
                color: HLGX_CATS[c].color,
                items: HLGX_SUBSTANCES.filter(
                    (s) => s.c === c && (!q.trim() || s.n.includes(q.trim()) || s.f.includes(q.trim())),
                ),
            }))
            .filter((g) => g.items.length > 0);
    }, [q]);

    const total = groups.reduce((a, g) => a + g.items.length, 0);

    return (
        <div className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-10 pt-6">
            <header className="mb-4 flex items-center gap-3">
                <Button asChild variant="ghost" size="sm"><Link to="/subject/chemistry">← 返回</Link></Button>
                <h1 className="text-xl font-bold">物质图鉴</h1>
                <span className="ml-auto text-xs text-muted-foreground">{total} 条</span>
            </header>

            <div className="mb-4">
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索中文名或化学式,如「硫酸」「NaCl」" />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                    长按棋盘上的卡牌也能临时看简介;这里是完整清单,按分类排列。
                </p>
            </div>

            <main className="space-y-5">
                {groups.map((g) => (
                    <section key={g.c}>
                        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: g.color }} aria-hidden />
                            {g.label}
                            <span className="text-xs font-normal text-muted-foreground">{g.items.length}</span>
                        </h2>
                        <ul className="divide-y rounded-xl border bg-card">
                            {g.items.map((s, i) => (
                                <li key={s.n + i} className="flex items-baseline gap-3 px-3 py-2">
                                    <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">{s.f}</span>
                                    <span className="shrink-0 text-sm">{s.n}</span>
                                    <span className="ml-auto text-right text-xs text-muted-foreground">{HLGX_DESC[s.n] ?? ""}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
                {groups.length === 0 && (
                    <p className="py-10 text-center text-sm text-muted-foreground">没有匹配的物质</p>
                )}
            </main>

            <footer className="mt-8 text-center text-xs text-muted-foreground">
                p了个s · 平台 {PLATFORM_VERSION}(仅供个人娱乐)
            </footer>
        </div>
    );
}
