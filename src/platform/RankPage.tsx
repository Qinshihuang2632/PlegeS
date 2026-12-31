/*
 * 排行榜页面 (/rank/:game, 如 /rank/hlgx、/rank/ylgy; 旧 /hlgx/rank?game=xxx 自动跳转)
 * 只读展示: 难度切换 / 排序规则说明(可折叠)/ 桌面表格 + 移动端卡片
 * 管理功能(清榜/删除)已全部移入 /admin, 本页不提供任何管理入口
 */
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { LevelNav } from "./LevelNav";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fmtTime } from "@/games/hlgx/core";
import { fmtTimeFine } from "@/games/llgs/core";
import { detectPlatform, PLATFORM_LABEL, type Platform } from "@/shared/platform";
import { APP_VERSION } from "@/version";
import { YLGY_VERSION } from "@/games/ylgy/version";
import { CLGZ_VERSION } from "@/games/clgz/version";
import { FLGL_VERSION } from "@/games/flgl/version";
import { PLGP_VERSION } from "@/games/plgp/version";
import { LLGS_VERSION } from "@/games/llgs/version";
import { MLGX_VERSION } from "@/games/mlgx/version";

interface RankEntry {
    name: string;
    hp: number;
    time: number;
    perfect?: number;   // v1.4.6: 错了个字「一次写对」题数(旧记录无此字段)
    tools: number;
    clears?: number;    // v2.2.0: 成功消除组数(旧条目缺省 0)
    version?: string;   // v2.2.0: 通关版本(旧条目无此字段)
    date: string;
    platform?: Platform;   // 旧条目无此字段 = 端游
    score?: number;     // v1.0.0: 错了个字得分(手写正确字数)
}

const MODES = [
    { mode: "easy", label: "简单" },
    { mode: "normal", label: "标准" },
    { mode: "challenge", label: "困难" },
    { mode: "extreme", label: "挑战" },
] as const;

const YLGY_MODES = [
    { mode: "easy", label: "简单" },
    { mode: "normal", label: "标准" },
    { mode: "hard", label: "困难" },
] as const;

const GAMES = [
    { key: "hlgx", label: "化了个学" },
    { key: "ylgy", label: "英了个语" },
    { key: "clgz", label: "错了个字" },
    { key: "flgl", label: "分了个类" },
    { key: "plgp", label: "配了个平" },
    { key: "llgs", label: "历了个史" },
    { key: "mlgx", label: "默了个写" },
] as const;
type GameKey = (typeof GAMES)[number]["key"];

const CLGZ_MODES = [
    { mode: "all", label: "综合" },
] as const;

const FLGL_MODES = [
    { mode: "easy", label: "简单" },
    { mode: "normal", label: "标准" },
    { mode: "hard", label: "困难" },
] as const;

const PLGP_MODES = FLGL_MODES;

const MEDALS = ["🥇", "🥈", "🥉"];

/** 旧排行榜地址 /hlgx/rank[?game=xxx] → 新地址 /rank/<游戏缩写> 的兼容跳转 */
export function LegacyRankRedirect() {
    const [searchParams] = useSearchParams();
    const raw = searchParams.get("game") ?? "hlgx";
    const g = raw === "ws" ? "ylgy" : raw;
    const key = GAMES.some((x) => x.key === g) ? g : "hlgx";
    return <Navigate to={`/rank/${key}`} replace />;
}

export function RankPage() {
    const { game: gameParam } = useParams<{ game?: string }>();
    const [searchParams] = useSearchParams();
    // v2.11.2: 排行榜地址改为 /rank/<游戏缩写> (ps.lingben.top/rank/ylgy);
    // 旧 /hlgx/rank?game=xxx 走 LegacyRankRedirect 兼容跳转; /rank 无参数默认 hlgx
    const rawGame = gameParam ?? searchParams.get("game") ?? "hlgx";
    const g0 = rawGame === "ws" ? "ylgy" : rawGame;
    const game: GameKey = GAMES.some((x) => x.key === g0) ? (g0 as GameKey) : "hlgx";
    const [curPlatform, setCurPlatform] = useState<Platform>(() => detectPlatform());
    return <Leaderboard key={game} game={game} curPlatform={curPlatform} setCurPlatform={setCurPlatform} />;
}

function Leaderboard({game, curPlatform, setCurPlatform}: {
    game: GameKey; curPlatform: Platform; setCurPlatform: (platform: Platform) => void;
}) {
    const navigate = useNavigate();
    const [curMode, setCurMode] = useState(game === "clgz" ? "all" : "normal");
    const [retry, setRetry] = useState(0);
    const [entries, setEntries] = useState<RankEntry[] | null>(null);
    const [showRules, setShowRules] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        setEntries(null);
        setError(false);
        const api = game === "ylgy" ? "/ylgy/api/rank" : game === "clgz" ? "/clgz/api/rank" : game === "flgl" ? "/flgl/api/rank" : game === "plgp" ? "/plgp/api/rank" : game === "llgs" ? "/llgs/api/rank" : game === "mlgx" ? "/mlgx/api/rank" : "/hlgx/api/rank";
        fetch(`${api}?mode=${curMode}&platform=${curPlatform}`)
            .then((res) => { if (!res.ok) throw Error(); return res.json(); })
            .then((data: { rank?: RankEntry[] }) => {
                if (!Array.isArray(data.rank)) throw Error();
                if (!cancelled) setEntries(data.rank);
            })
            .catch(() => { if (!cancelled) setError(true); });
        return () => { cancelled = true; };
    }, [game, curMode, curPlatform, retry]);

    const switchGame = (g: GameKey) => {
        if (g !== game) navigate(`/rank/${g}`, { replace: true });
    };

    const rule = game === "ylgy"
        ? "剩余血量多 → 填写字母数多 → 用时短 → 技能使用次数少(失败记录也会上榜);榜单按平台分开,成绩只与本平台比较;「版本」列为英了个语独立版本"
        : game === "clgz"
            ? "得分多 → 用时短(同分用时短者靠前);榜单按平台分开,成绩只与本平台比较;「版本」列为错了个字独立版本"
            : game === "flgl"
                ? "正确分类数多 → 用时短(同数用时短者靠前,失败记录也会上榜);榜单按平台分开,成绩只与本平台比较;「版本」列为分了个类独立版本"
                : game === "plgp"
                    ? "答对题数多 → 用时短 → 提示使用少(失败记录也会上榜);榜单按平台分开,成绩只与本平台比较;「版本」列为配了个平独立版本"
                : game === "llgs"
                    ? "归位张数多 → 用时短 → 提交次数少 → 提示使用少(每局必通关,提交次数即失误);榜单按平台分开,成绩只与本平台比较;「版本」列为历了个史独立版本"
                : game === "mlgx"
                    ? "得分多 → 用时短 → 提示使用少;榜单按平台分开,成绩只与本平台比较;「版本」列为默了个写独立版本"
                : "剩余血量多 → 成功消除组数多 → 用时短 → 技能使用次数少(失败记录也会上榜,0 心玩家中消除组数多者排前);榜单按平台分开,成绩只与本平台比较;「版本」列对应当局游戏版本,不同版本难度有别,便于横向比较";

    return (
        <div className="platform-view mx-auto min-h-dvh w-full max-w-4xl px-3 pb-10 pt-3">
            <header className="mb-3 flex items-center gap-2">
                <LevelNav />
                <h1 className="flex-1 text-center text-lg font-extrabold">排行榜</h1>
                <Link to="/daily" className="shrink-0 whitespace-nowrap rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">每日一关榜 →</Link>
            </header>

            {/* 游戏切换(化了个学 / 英了个语) */}
            <div className="game-picker mb-3">
                {GAMES.map(({ key, label }) => (
                    <button
                        key={key} aria-pressed={game === key}
                        onClick={() => switchGame(key)}
                        className={cn(
                            "min-h-10 flex-1 rounded-full px-1 py-1.5 text-sm font-semibold transition",
                            game === key ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground",
                        )}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* 难度切换 */}
            <div className="mb-2 flex justify-center gap-1 rounded-full bg-muted p-1">
                {(game === "ylgy" ? YLGY_MODES : game === "clgz" ? CLGZ_MODES : game === "flgl" ? FLGL_MODES : game === "plgp" ? PLGP_MODES : game === "llgs" || game === "mlgx" ? FLGL_MODES : MODES).map(({ mode, label }) => (
                    <button
                        key={mode} aria-pressed={curMode === mode}
                        onClick={() => setCurMode(mode)}
                        className={cn(
                            "min-h-10 flex-1 rounded-full px-1 py-1.5 text-sm font-semibold transition",
                            curMode === mode ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground",
                        )}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* 平台切换: 手游/端游榜单分开 */}
            <div className="mb-2 flex justify-center gap-1 rounded-full bg-secondary/60 p-1">
                {(["desktop", "mobile"] as Platform[]).map((p) => (
                    <button
                        key={p} aria-pressed={curPlatform === p}
                        onClick={() => setCurPlatform(p)}
                        className={cn(
                            "min-h-10 flex-1 rounded-full px-1 py-1.5 text-sm font-semibold transition",
                            curPlatform === p ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground",
                        )}
                    >
                        {PLATFORM_LABEL[p]}
                    </button>
                ))}
            </div>

            {/* 排序规则说明(可折叠) */}
            <button
                onClick={() => setShowRules(!showRules)}
                className="mb-3 w-full rounded-lg px-3 py-2 text-center text-xs text-muted-foreground transition hover:bg-muted"
                aria-expanded={showRules}
            >
                {showRules ? "▾ " : "▸ "}排名规则
            </button>
            {showRules && (
                <p className="mb-3 rounded-xl bg-muted/60 p-3 text-center text-xs leading-relaxed text-muted-foreground">
                    {rule}
                    <br />
                    闯关失败也会上榜;想隐藏成绩,开局时可勾选「不参与排行榜」。
                </p>
            )}

            {/* 榜单 */}
            {error ? (
                <p className="py-10 text-center text-sm text-muted-foreground">榜单加载失败。<button className="min-h-11 px-3 font-bold underline" onClick={() => setRetry(n => n + 1)}>重试</button></p>
            ) : entries === null ? (
                <div className="space-y-2">
                    {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}
                </div>
            ) : entries.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">暂无记录,快来创造第一条吧</p>
            ) : (
                <>
                    {/* 桌面表格 */}
                    <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-sm md:block">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                                    <th className="px-4 py-2.5 font-semibold">#</th>
                                    <th className="px-4 py-2.5 font-semibold">昵称</th>
                                    {(game === "clgz" || game === "flgl" || game === "plgp" || game === "llgs" || game === "mlgx") ? (
                                        <th className="px-4 py-2.5 font-semibold">得分</th>
                                    ) : (
                                        <th className="px-4 py-2.5 font-semibold">{game === "ylgy" ? "血量(填写)" : "血量(消除组数)"}</th>
                                    )}
                                    <th className="px-4 py-2.5 font-semibold">用时</th>
                                    <th className="px-4 py-2.5 font-semibold">版本</th>
                                    {game !== "clgz" && game !== "flgl" && <th className="px-4 py-2.5 font-semibold">技能</th>}
                                    <th className="px-4 py-2.5 font-semibold">上榜时间</th>
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map((e, i) => (
                                    <tr key={i} className="border-b border-muted/60 last:border-0">
                                        <td className="px-4 py-2.5">{MEDALS[i] ?? i + 1}</td>
                                        <td className="max-w-40 break-all px-4 py-2.5 font-semibold">{e.name}</td>
                                        <td className="px-4 py-2.5">
                                            {(game === "clgz" || game === "flgl" || game === "plgp" || game === "llgs" || game === "mlgx")
                                                ? (game === "clgz"
                                                    ? `${e.score ?? 0} 分 · 一次写对 ${e.perfect ?? 0}`
                                                    : `${e.score ?? 0} 分`)
                                                : `❤ ${e.hp}(${game === "ylgy" ? (e.clears ?? 0) + "字母" : (e.clears !== undefined ? e.clears + "组" : "—")})`}
                                        </td>
                                        <td className="px-4 py-2.5 tabular-nums">{game === "llgs" ? fmtTimeFine(e.time) : fmtTime(e.time)}</td>
                                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{e.version || "旧版"}</td>
                                        {game !== "clgz" && game !== "flgl" && <td className="px-4 py-2.5">{e.tools}</td>}
                                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{e.date}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* 移动端卡片列表 */}
                    <div className="space-y-2 md:hidden">
                        {entries.map((e, i) => (
                            <div key={i} className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm">
                                <span className="w-8 text-center text-lg">{MEDALS[i] ?? i + 1}</span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-semibold">{e.name}</p>
                                    <p className="text-xs text-muted-foreground">{e.date}</p>
                                </div>
                                <div className="text-right text-xs leading-relaxed">
                                    {(game === "clgz" || game === "flgl" || game === "plgp" || game === "llgs" || game === "mlgx") ? (
                                        <p className="font-semibold">{e.score ?? 0} 分 · ⏱ {game === "llgs" ? fmtTimeFine(e.time) : fmtTime(e.time)}</p>
                                    ) : (
                                        <p>❤ {e.hp}({game === "ylgy" ? (e.clears ?? 0) + "字母" : (e.clears !== undefined ? e.clears + "组" : "—")}) · ⏱ {fmtTime(e.time)}</p>
                                    )}
                                    <p className="text-muted-foreground">
                                        {game !== "clgz" && game !== "flgl" && <>技能使用次数 {e.tools} · </>}版本 {e.version || "旧版"}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            <footer className="mt-8 text-center text-xs text-muted-foreground">
                {game === "ylgy" ? `英了个语 · ${YLGY_VERSION}(仅供个人娱乐)` : game === "clgz" ? `错了个字 · ${CLGZ_VERSION}(仅供个人娱乐)` : game === "flgl" ? `分了个类 · ${FLGL_VERSION}(仅供个人娱乐)` : game === "plgp" ? `配了个平 · ${PLGP_VERSION}(仅供个人娱乐)` : game === "llgs" ? `历了个史 · ${LLGS_VERSION}(仅供个人娱乐)` : game === "mlgx" ? `默了个写 · ${MLGX_VERSION}(仅供个人娱乐)` : `化了个学 · ${APP_VERSION}(仅供个人娱乐)`}
            </footer>
        </div>
    );
}
