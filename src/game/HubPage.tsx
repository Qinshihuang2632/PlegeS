/*
 * p了个s · 高考知识游戏合集主界面(v2.9.11)
 * ==========================================
 * v2.9.11: 改为「八大学科卡 → 学科子页 → 小游戏」两级结构;
 *   - 桌面端 lg 一行 4 张、共 2 行 8 张, 排行榜/玩法介绍/建议反馈/鸣谢四个按钮同排, 首屏可见;
 *   - 平板端 sm 一行 3 张; 导航前三项一行、特别鸣谢居中靠下;
 *   - 手机端一行 1 张; 导航四项同列, 最底部为平台版本号。
 * 四个导航功能统一改为独立子页面(/hlgx/rank、/rules、/feedback、/thanks)。
 * 不再有「敬请期待」占位卡 —— 有新灵感时在对应学科子页里加占位卡, 并在更新公告里预告。
 */
import { useState } from "react";
import { Link } from "react-router";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PLATFORM_VERSION } from "@/version";
import { pendingUpdates, markAllUpdatesSeen, seedUpdatesForNewPlayer } from "@/game/updateNotice";
import { SUBJECTS } from "./subjects";
import { dailyGameFor, dailyModeFor, shanghaiDate, DAILY_MODE_LABEL } from "./daily";
import { loadProfile } from "./playerProfile";

export function HubPage() {
    const _today = shanghaiDate();
    const _dailyGame = dailyGameFor(_today);
    const dailyMode = dailyModeFor(_dailyGame, _today);
    const dailyGameName = ({ hlgx: "化了个学", ylgy: "英了个语", clgz: "错了个字", flgl: "分了个类", plgp: "配了个平", mlgx: "默了个写", llgs: "历了个史" } as Record<string, string>)[_dailyGame] ?? _dailyGame;
    const _p = loadProfile();
    const dailyDone = _p.daily?.last === _today;
    const dailyStreak = _p.daily?.streak ?? 0;
    /* 更新日志弹窗(v2.9.28 个性化): 只弹「该玩家没看过」的版本; 新玩家静默记账不弹历史 */
    const [updateOpen, setUpdateOpen] = useState(() => {
        try { seedUpdatesForNewPlayer(); return pendingUpdates().length > 0; } catch { return false; }
    });
    const [pending] = useState(() => pendingUpdates());
    const closeUpdate = () => {
        markAllUpdatesSeen();
        setUpdateOpen(false);
    };

    return (
        <div className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-6 pt-5 sm:pt-8">
            <header className="mb-5 text-center">
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">p了个s</h1>
                <p className="mt-1 text-sm text-muted-foreground">高考知识主题小游戏合集 · 寓教于乐</p>
            </header>

            {/* 每日一关入口(v2.9.36): 日期决定今日游戏与难度, 所有人同一套题 */}
            <Link to="/daily" className="mb-4 flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div>
                    <p className="text-sm font-bold">每日一关 · {dailyGameName} · {DAILY_MODE_LABEL[dailyMode]}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{dailyDone ? `今日已打卡${dailyStreak ? ` · 连续 ${dailyStreak} 天` : ""}` : "全站同一套题, 每天只记一次成绩"}</p>
                </div>
                <span className="shrink-0 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">去挑战 →</span>
            </Link>

            {/* 八大学科卡: 手机 1 列 / 平板 3 列 / 桌面 4 列 × 2 行
                用 flex-wrap + 定宽 basis 而非 grid —— 8 张卡在 3 列时必然剩 2 张, grid 会在右下留洞,
                flex 的 justify-center 能让最后一行自动居中 */}
            <main className="flex flex-wrap justify-center gap-3">
                {SUBJECTS.map((s) => (
                    <Link
                        key={s.key}
                        to={`/subject/${s.key}`}
                        className="group relative w-full overflow-hidden rounded-2xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:w-[calc((100%-1.5rem)/3)] lg:w-[calc((100%-2.25rem)/4)]"
                    >
                        {/* v2.9.12: 学科名直接做大字(去掉"单字大字 + 小字全名"的双重标注) */}
                        <h2 className="text-2xl font-bold leading-none tracking-tight">{s.name}</h2>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.blurb}</p>
                        <span className="mt-3 inline-block rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
                            {s.games.length} 款
                        </span>
                    </Link>
                ))}
            </main>

            {/*
              四个导航按钮(统一进子页面), 用 grid 强制分档 —— flex-wrap 会因为"刚好放得下"而不换行,
              导致卡片按平板排、导航按桌面排:
              手机 grid-cols-1 四行; 平板 grid-cols-3 = 前三项一行 + 鸣谢独占一行居中; 桌面 grid-cols-4 同排
            */}
            <nav className="mt-5 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                <Button asChild variant="secondary" size="lg">
                    <Link to="/hlgx/rank">排行榜</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                    <Link to="/rules">玩法介绍</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                    <Link to="/feedback">建议反馈</Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="sm:col-span-3 sm:w-40 sm:justify-self-center lg:col-span-1 lg:w-full">
                    <Link to="/thanks">特别鸣谢</Link>
                </Button>
            </nav>

            <footer className="mt-5 text-center text-xs text-muted-foreground">
                <Link to="/support" className="hover:text-foreground">激励作者</Link>
                <span className="mx-1.5" aria-hidden>·</span>
                <Link to="/me" className="hover:text-foreground">我的档案</Link>
                <span className="mx-1.5" aria-hidden>·</span>
                <Link to="/updates" className="hover:text-foreground">更新日志</Link>
                <span className="mx-1.5" aria-hidden>·</span>
                p了个s · 平台 {PLATFORM_VERSION}(仅供个人娱乐)
            </footer>

            {/* 更新日志弹窗: 每次更新后玩家首次打开平台弹出一次, ✕/知道了均可关闭 */}
            <Dialog open={updateOpen} onOpenChange={(v) => { if (!v) closeUpdate(); }}>
                <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>更新日志</DialogTitle>
                        <DialogDescription>本次更新内容,感谢每一位玩家与贡献者!</DialogDescription>
                    </DialogHeader>
                    <ul className="space-y-2">
                        {pending.map((u) => (
                            <li key={u.tag + u.version} className="rounded-lg bg-muted/40 px-3 py-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">{u.tag}</span>
                                    <span className="text-xs text-muted-foreground tabular-nums">{u.version}</span>
                                </div>
                                <p className="mt-1 text-[13px] leading-relaxed text-foreground/90">{u.text}</p>
                            </li>
                        ))}
                    </ul>
                    <Button className="w-full" onClick={closeUpdate}>知道了</Button>
                </DialogContent>
            </Dialog>
        </div>
    );
}
