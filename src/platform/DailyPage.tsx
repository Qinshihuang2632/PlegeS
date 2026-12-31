/*
 * 每日一关(v2.9.36 / D2)
 * ======================
 * 每天 1 关: 日期决定「今天打哪个游戏 + 难度」, 所有人同一套题(种子确定), 当日只记一次成绩。
 * 打卡/上榜需要绑定个人 ID + 昵称(页面内给一键入口).
 */
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { PLATFORM_VERSION } from "@/version";
import { LevelNav } from "./LevelNav";
import { loadProfile } from "@/shared/playerProfile";
import { DAILY_MODE_LABEL, dailyGameFor, dailyModeFor } from "@/shared/daily";

import { GAME_NAME, useToday } from "./useToday";
const GAME_TO: Record<string, string> = { hlgx: "/hlgx/hua?daily=1", ylgy: "/ylgy?daily=1", clgz: "/clgz?daily=1", flgl: "/flgl?daily=1", plgp: "/plgp?daily=1", mlgx: "/mlgx?daily=1", llgs: "/llgs?daily=1" };

interface DayEntry { rank: number; name: string; score: number; time: number; attempts: number }
interface DayData { date: string; game: string; mode: string; entries: DayEntry[]; total: number; me: DayEntry | null; streak: number }

export function DailyPage() {
    const navigate = useNavigate();
    const today = useToday();
    const game = dailyGameFor(today);
    const mode = dailyModeFor(game, today);
    const prof = loadProfile();

    const [data, setData] = useState<DayData | null>(null);
    const [loading, setLoading] = useState(true);

    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        let alive = true;
        setLoading(true);
        setFailed(false);
        setData(null);
        const q = prof.code ? `&code=${encodeURIComponent(prof.code)}` : "";
        fetch(`/api/daily?date=${today}${q}`)
            .then((r) => { if (!r.ok) throw Error(); return r.json(); })
            .then((d) => { if (!d?.ok || !Array.isArray(d.entries)) throw Error(); if (alive) setData(d); })
            .catch(() => { if (alive) setFailed(true); })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [today, prof.code, retry]);

    const needBind = !prof.code;
    const needName = !!prof.code && !prof.name;
    const played = !!data?.me;

    return (
        <div className="platform-view mx-auto min-h-dvh w-full max-w-2xl px-4 pb-10 pt-6">
            <header className="mb-4 flex items-center gap-3">
                <LevelNav />
                <h1 className="text-xl font-bold">每日一关</h1>
                <span className="ml-auto text-xs text-muted-foreground">{today}</span>
            </header>

            {/* 今日挑战卡 */}
            <section className="rounded-2xl border bg-card p-5 shadow-sm">
                <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">今日</span>
                    <span className="text-sm font-semibold">{GAME_NAME[game] ?? game}</span>
                    <span className="text-xs text-muted-foreground">· {DAILY_MODE_LABEL[mode]}难度</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    每天零点换题，<b>所有人做同一套题</b>，当天只记一次成绩。连续打卡中断后，从第 1 天重新算。
                </p>

                {needBind && (
                    <div className="mt-3 rounded-xl bg-muted/50 px-3 py-2.5 text-xs leading-relaxed">
                        每日一关需要 <b>个人 ID</b> 才能记录成绩与连续打卡。
                        <div className="mt-2"><Button asChild size="sm"><Link to="/me">去绑定个人 ID</Link></Button></div>
                    </div>
                )}
                {needName && (
                    <div className="mt-3 rounded-xl bg-muted/50 px-3 py-2.5 text-xs leading-relaxed">
                        还需要绑定一个<b>昵称</b>(每日榜上显示的名字)。<Link to="/me" className="ml-1 underline">去「我的档案」绑定</Link>
                    </div>
                )}

                {!needBind && !needName && (
                    <div className="mt-3">
                        {loading ? (
                            <p className="text-xs text-muted-foreground">加载中…</p>
                        ) : played ? (
                            <div className="rounded-xl bg-success/10 px-3 py-2.5 text-xs">
                                <p className="font-semibold text-success">今日已打卡 ✓</p>
                                <p className="mt-1 text-foreground/80">成绩 {data!.me!.score} · 用时 {data!.me!.time.toFixed(1)}s · 今日第 {data!.me!.rank} 名 / 共 {data!.total} 人 · 连续 {data!.streak} 天</p>
                            </div>
                        ) : (
                            <div className="flex flex-wrap items-center gap-2">
                                <Button onClick={() => navigate(GAME_TO[game] ?? "/")}>开始今日挑战</Button>
                                <span className="text-xs text-muted-foreground">{failed ? "暂时无法确认打卡状态" : "今日未打卡"}{data && data.streak > 0 ? ` · 当前连续 ${data.streak} 天` : ""}</span>
                            </div>
                        )}
                    </div>
                )}
            </section>

            {/* 今日榜 */}
            <section className="mt-4 rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">今日榜{data ? `（${data.total} 人）` : ""}</h2>
                {loading ? (
                    <p className="mt-3 text-xs text-muted-foreground">加载中…</p>
                ) : failed ? (
                    <p role="alert" className="mt-3 text-sm">今日榜加载失败。<Button className="ml-2 min-h-11" variant="outline" onClick={() => setRetry(n => n + 1)}>重试</Button></p>
                ) : !data || data.entries.length === 0 ? (
                    <p className="mt-3 text-xs text-muted-foreground">今天还没有人上榜。</p>
                ) : (
                    <ul className="mt-3 space-y-1.5">
                        {data.entries.map((e) => (
                            <li key={e.rank} className="flex items-center justify-between text-xs">
                                <span className={e.name === prof.name ? "font-semibold text-primary" : ""}>{e.rank}. {e.name}</span>
                                <span className="tabular-nums text-muted-foreground">{e.score} · {e.time.toFixed(1)}s</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <footer className="mt-6 text-center text-xs text-muted-foreground">
                <Link to="/" className="hover:text-foreground">返回大厅</Link>
                <span className="mx-2">·</span>
                p了个s · 平台 {PLATFORM_VERSION}
            </footer>
        </div>
    );
}
