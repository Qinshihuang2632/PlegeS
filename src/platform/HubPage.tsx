import { games } from "@/games/campus/catalog";
import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Bell, BookOpen, CircleUserRound, Play, Trophy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PLATFORM_VERSION } from "@/version";
import { pendingUpdates, markAllUpdatesSeen } from "@/shared/updateNotice";
import { SUBJECTS, playableCount } from "@/shared/subjects";
import { dailyGameFor, dailyModeFor, DAILY_MODE_LABEL } from "@/shared/daily";
import { loadProfile } from "@/shared/playerProfile";
import { GAME_NAME, useToday } from "./useToday";
import { SubjectKey } from "./SubjectKey";

export function HubPage() {
    const today = useToday();
    const game = dailyGameFor(today);
    const mode = dailyModeFor(game, today);
    const { daily } = loadProfile();
    const done = daily?.last === today;
    const [pending, setPending] = useState(pendingUpdates);
    const [updateOpen, setUpdateOpen] = useState(false);
    const closeUpdate = () => {
        markAllUpdatesSeen();
        setPending([]);
        setUpdateOpen(false);
    };
    return (
        <div className="lobby">
            <header className="lobby-nav">
                <h1><span className="brand-key" aria-hidden="true">p</span>p了个s</h1>
                <nav aria-label="快捷入口">
                    <Link to="/rank/hlgx"><Trophy />排行榜</Link>
                    <Link to="/rules"><BookOpen />玩法介绍</Link>
                    <Link to="/me"><CircleUserRound />我的档案</Link>
                    {pending.length > 0 &&
                        <button onClick={() => setUpdateOpen(true)} aria-label="查看未读更新" title="查看未读更新"><Bell /></button>}
                </nav>
            </header>
            <main>
                <div className="lobby-top">
                    <a className="premiere" href="/2027/" aria-label="播放 2027 跨年短片《新年，开一局。》，54 秒">
                        <img src="/film/cover-wide.webp" alt="" fetchPriority="high" />
                        <div>
                            <small>2027　跨年短片</small>
                            <h2>新年，开一局。</h2>
                            <span><Play fill="currentColor" size={15} />播放短片 <time>00:54</time></span>
                        </div>
                    </a>
                    <Link className="daily-paper" to="/daily">
                        <div className="date-slip" aria-hidden="true"><span>{Number(today.slice(5,7))} 月</span>{today.slice(-2)}</div>
                        <div className="daily-heading">每日一关</div>
                        <h2>{GAME_NAME[game]}<span>{DAILY_MODE_LABEL[mode]}</span></h2>
                        <p>{done ? `今日已打卡 · 连续 ${daily?.streak ?? 1} 天` : "全站同一套题，每天只记一次成绩。"}</p>
                        <strong>{done ? "查看今日榜" : "开始挑战"}<ArrowRight size={17}/></strong>
                    </Link>
                </div>
                <div className="course-title"><h2>课间十分钟</h2><span>5 款校园游戏</span></div>
                <div className="campus-list">
                    {games.map(({ id, name, tone, icon: Icon, line, label }) => (
                        <Link key={id} className="course" reloadDocument={/MicroMessenger/i.test(navigator.userAgent)} to={"/campus/" + id}>
                            <span className={"course-key " + tone}><Icon /></span>
                            <small>{label}</small>
                            <div><h3>{name}</h3><p>{line}</p></div>
                        </Link>
                    ))}
                </div>
                <div className="course-title"><h2>选个学科</h2><span>8 门学科 · 7 款游戏</span></div>
                <div className="course-list">
                    {SUBJECTS.map((s) => (
                        <Link key={s.key} to={`/subject/${s.key}`} className="course">
                            <SubjectKey id={s.key} />
                            <div><h3>{s.name}<span>{playableCount(s)} 款</span></h3>
                                <p>{s.blurb}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </main>
            <footer>
                <span>p了个s　{PLATFORM_VERSION}　仅供个人娱乐</span>
                <nav aria-label="关于平台">
                    <Link to="/feedback">建议反馈</Link><Link to="/thanks">特别鸣谢</Link>
                    <Link to="/support">激励作者</Link><Link to="/updates">更新日志</Link>
                </nav>
            </footer>
            <Dialog open={updateOpen} onOpenChange={(v) => { if (!v) closeUpdate(); }}>
                <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>更新日志</DialogTitle>
                        <DialogDescription>这里是你还没看过的更新。</DialogDescription>
                    </DialogHeader>
                    <ul className="min-h-0 space-y-2 overflow-y-auto overscroll-contain">
                        {pending.slice().reverse().map((u) => (
                            <li key={u.tag + u.version + u.text} className="rounded-lg bg-muted/40 px-3 py-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">{u.tag}</span>
                                    <span className="text-xs text-muted-foreground tabular-nums">{u.version}</span>
                                </div>
                                <p className="mt-1 text-[13px] leading-relaxed text-foreground/90">{u.text}</p>
                            </li>
                        ))}
                    </ul>
                    <Button className="min-h-11 w-full" onClick={closeUpdate}>知道了</Button>
                </DialogContent>
            </Dialog>
        </div>
    );
}
