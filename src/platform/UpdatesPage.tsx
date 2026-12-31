/*
 * 更新日志(v2.9.14)
 * ================
 * 展示历次更新(最新在前, UPDATE_HISTORY); 与登录弹窗同源, 弹窗只看未读部分, 这页可以随时回看全部。
 */
import { Link } from "react-router";
import { PLATFORM_VERSION } from "@/version";
import { UPDATE_HISTORY } from "@/shared/updateNotice";
import { LevelNav } from "./LevelNav";

export function UpdatesPage() {
    return (
        <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-10 pt-6">
            <header className="mb-5 flex items-center gap-3">
                <LevelNav />
                <h1 className="text-xl font-bold">更新日志</h1>
                <span className="ml-auto text-xs text-muted-foreground">平台 {PLATFORM_VERSION}</span>
            </header>

            <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                这里列出各游戏和平台的<b>历次更新</b>(最新的在最上面)。玩法改得多的时候,旧的打法可能已经不适用了,拿不准就来这儿看一眼。
            </p>

            <ul className="space-y-3">
                {[...UPDATE_HISTORY].reverse().map((u, i) => (
                    <li key={i} className="rounded-2xl border bg-card p-4 shadow-sm">
                        <div className="mb-1.5 flex items-center gap-2">
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{u.tag}</span>
                            <span className="text-[11px] tabular-nums text-muted-foreground">{u.version}</span>
                        </div>
                        <p className="text-sm leading-relaxed text-foreground/90">{u.text}</p>
                    </li>
                ))}
            </ul>

            {UPDATE_HISTORY.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">这批没有需要说明的改动</p>
            )}

            <footer className="mt-8 text-center text-xs text-muted-foreground">
                <Link to="/" className="hover:text-foreground">返回大厅</Link>
                <span className="mx-2">·</span>
                p了个s · 平台 {PLATFORM_VERSION}
            </footer>
        </div>
    );
}
