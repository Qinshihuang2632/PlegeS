import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/button";
import { PLATFORM_VERSION } from "@/version";
import { SubjectKey } from "./SubjectKey";
import { findSubject, playableCount } from "@/shared/subjects";
import { LevelNav } from "./LevelNav";

/** 学科子页: /subject/:key —— 列出该学科的小游戏 */
export function SubjectPage() {
    const { key = "" } = useParams();
    const subject = findSubject(key);

    if (!subject) {
        return (
            <div className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-10 pt-10 text-center">
                <p className="text-lg font-bold">没有这个学科</p>
                <Button asChild className="mt-4"><Link to="/">回到主界面</Link></Button>
            </div>
        );
    }

    return (
        <div className="mx-auto min-h-dvh w-full max-w-4xl px-4 pb-10 pt-6 platform-view subject-view">
            <header className="mb-5 flex items-center gap-3">
                <LevelNav />
                <SubjectKey id={subject.key} />
                <h1 className="text-xl font-bold">{subject.name}</h1>
                <span className="ml-auto text-xs text-muted-foreground">{playableCount(subject)} 款可玩</span>
            </header>

            <main className="grid gap-4 sm:grid-cols-2 sm:[&>:only-child]:col-span-2">
                {subject.games.map((g) => g.comingSoon ? (
                    /* 敬请期待占位卡: 不可点击、主体灰色(错词斩 / 无限飞花令) */
                    <div
                        key={g.title}
                        aria-disabled="true"
                        className="relative cursor-not-allowed overflow-hidden rounded-2xl border border-dashed border-muted-foreground/30 bg-muted/50 p-5 text-muted-foreground select-none"
                    >
                        <h2 className="text-lg font-bold text-muted-foreground">{g.title}</h2>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground/85">{g.desc}</p>
                        <span className="mt-4 inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">敬请期待</span>
                    </div>
                ) : (
                    <Link
                        key={g.title}
                        to={g.to}
                        className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                        <h2 className="text-lg font-bold">{g.title}</h2>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{g.desc}</p>
                        <span className="mt-4 inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">进入游戏 →</span>
                    </Link>
                ))}
            </main>

            {/* 附属入口: 与排行榜/玩法介绍同款的小点击卡(目前只有化学有: 物质图鉴) */}
            {subject.links && subject.links.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                    {subject.links.map((l) => (
                        <Button key={l.to} asChild variant="outline" size="sm">
                            <Link to={l.to}>{l.title}</Link>
                        </Button>
                    ))}
                </div>
            )}

            <footer className="mt-8 text-center text-xs text-muted-foreground">
                p了个s · 平台 {PLATFORM_VERSION}(仅供个人娱乐)
            </footer>
        </div>
    );
}
