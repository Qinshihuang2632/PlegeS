/*
 * 历了个史 · 游戏页 (/llgs, src/game7/LlgsPage.tsx)
 * ==================================================
 * 玩法: 时间轴排序 —— 一局 5 张事件卡, 玩家拖拽排成时间先后, 点「提交判定」:
 *       归位正确的卡变绿锁定, 错位卡标红可继续调整, 全部归位 → 通关。
 * 无血条(失误 = 提交次数); 提示道具每局 2 次(自动归位一张并锁定, 计入排名)。
 * 榜单: 独立 API /llgs/api/rank, 排序 归位对数↓ → 用时↑ → 失误↑ → 提示↑。
 */
import { useEffect, useRef, useState } from "react";
import { makeSeedPicker, rngFromSeed } from "@/game/rng";
import { recordPlay, boundName, loadProfile, setDailyLocal } from "@/game/playerProfile";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { detectPlatform } from "@/game/platform";
import { NameConfirmDialog, validateNickname } from "@/game/NameConfirmDialog";
import { HLGX_Audio } from "@/game/audio";
import { fetchRankToken } from "@/lib/rankToken";
import { RankPartToggle, readSkipRank, storeSkipRank } from "@/game/RankPartToggle";
import { NameEntryDialog, storedIdentity } from "@/game/NameEntryDialog";
import { reportPlayLog } from "@/game/playlog";
import { LlgsRules } from "./LlgsRules";
import { LLGS_VERSION } from "./version";
import type { LlgsMode } from "./bank";
import { HINT_LIMIT, ROUND_CARDS_OF, flatCols, fmtTimeFine, judge, locate, moveSide, newGame, select, swapAdjacent, tick, useHint, type LlgsState } from "./core";
import { LevelNav } from "@/game/LevelNav";
import { FirstTimeGuide } from "@/game/FirstTimeGuide";
import { shanghaiDate, dailyLlgsMode, dailyRng } from "@/game/daily";

const NAME_KEY = "hlgx_name";   // 平台昵称(全平台共享)

function readName(): string {
    try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; }
}

const MODE_TABS: { mode: LlgsMode; label: string }[] = [
    { mode: "easy", label: "简单" },
    { mode: "normal", label: "标准" },
    { mode: "hard", label: "困难" },
];

interface ResultInfo {
    win: boolean;
    score: number;
    total: number;   // v1.3.2: 本局张数(5 或 6), 结算显示用
    time: number;
    attempts: number;
    hintsUsed: number;
    surpassed: number | null;
    failed: boolean;
    failMsg?: string;
    skipped?: boolean;
    daily?: { rank: number; total: number; streak: number; already?: boolean };
}

export function LlgsPage() {
    const navigate = useNavigate();
    /* 每日一关(v2.9.36): ?daily=1 → 日期决定难度 + 种子决定题目(全站同题) */
    const [sp] = useSearchParams();
    const isDaily = sp.get("daily") === "1";
    const dailyDate = shanghaiDate();
    const [mode, setMode] = useState<LlgsMode>(() => (isDaily ? dailyLlgsMode(dailyDate) : "easy"));
    const [phase, setPhase] = useState<"ready" | "playing" | "result">("ready");
    const [st, setSt] = useState<LlgsState | null>(null);
    const [result, setResult] = useState<ResultInfo | null>(null);
    const submittedRef = useRef(false);

    /* 昵称 / 排行 */
    const [name, setName] = useState(readName);
    const [nameDraft, setNameDraft] = useState(readName);
    const [nameTip, setNameTip] = useState("");
    const [nameConfirmOpen, setNameConfirmOpen] = useState(false);
    const [skipRank, setSkipRank] = useState(() => readSkipRank());
    const rankActive = !!name.trim() && !skipRank;
    const [entryOpen, setEntryOpen] = useState(() => !storedIdentity());
    const [muted, setMuted] = useState(HLGX_Audio.isMuted());
    const rankTokenRef = useRef("");   // v2.8.0: 一次性成绩提交凭证

    const onNameDraftChange = (v: string) => { setNameDraft(v); setNameTip(validateNickname(v)); };
    const requestNameConfirm = () => {
        const tip = validateNickname(nameDraft);
        if (tip) { setNameTip(tip); return; }
        if (nameDraft.trim() === name.trim()) { setNameTip("昵称未变化"); return; }
        setNameConfirmOpen(true);
    };
    const confirmName = () => {
        const n = nameDraft.trim();
        setName(n);
        localStorage.setItem(NAME_KEY, n);
        setNameConfirmOpen(false);
        setNameTip("");
        if (phase === "playing") start(mode);
    };
    const confirmRankPart = (p: boolean) => {
        setSkipRank(!p);
        storeSkipRank(!p);
        if (phase === "playing") start(mode);
    };
    const confirmEntry = (n: string, skip: boolean) => {
        if (n) { setName(n); setNameDraft(n); localStorage.setItem(NAME_KEY, n); }
        setSkipRank(skip);
        storeSkipRank(skip);
        setEntryOpen(false);
    };

    const seedPicker = useRef(makeSeedPicker()).current;   // v2.10.0 种子化(普通模式)
    /* 开局 */
    const start = (m: LlgsMode) => {
        setMode(m);
        setResult(null);
        submittedRef.current = false;
        setSt(newGame(m, isDaily ? dailyRng(dailyDate) : rngFromSeed("llgs:" + seedPicker.next())));
        setPhase("playing");
        rankTokenRef.current = "";
        void fetchRankToken("llgs", m).then((t) => { if (t) rankTokenRef.current = t; });
    };

    /* 结算与提交 */
    useEffect(() => {
        if (!st || st.phase !== "win" || submittedRef.current) return;
        submittedRef.current = true;
        setPhase("result");
        if (st.phase === "win") HLGX_Audio.win();
        const time = Math.max(0.1, Math.round(st.elapsed * 10) / 10);   // v1.3.4: 0.1 秒精度
        const score = flatCols(st.cols).length;
        recordPlay("llgs", mode, score, time);
        const total = flatCols(st.cols).length;
        const info: ResultInfo = {
            win: true, score, total, time,
            attempts: st.attempts,
            hintsUsed: HINT_LIMIT - st.hintsLeft,
            skipped: false, surpassed: null, failed: false,
        };
        /* 每日一关: 提交到 /api/daily(需个人ID+昵称), 不写普通榜单 */
        if (isDaily) {
            const prof = loadProfile();
            if (!prof.code || !prof.name) {
                setResult({ ...info, skipped: true, failMsg: "每日一关需要先在「我的档案」绑定个人 ID 与昵称" });
                return;
            }
            (async () => {
                try {
                    let token = rankTokenRef.current;
                    if (!token) { token = await fetchRankToken("llgs", mode); rankTokenRef.current = token; }
                    const res = await fetch("/api/daily", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "submit", date: dailyDate, game: "llgs", code: prof.code, score, time, attempts: st.attempts, token }),
                    });
                    const d = await res.json().catch(() => null);
                    if (d?.ok) {
                        setDailyLocal(dailyDate, Number(d.streak) || 0);
                        setResult({ ...info, daily: { rank: d.rank, total: d.total, streak: d.streak } });
                    } else if (d?.already) {
                        setDailyLocal(dailyDate, Number(d.streak) || 0);
                        setResult({ ...info, daily: { rank: d.rank, total: d.total, streak: d.streak, already: true } });
                    } else {
                        setResult({ ...info, failed: true, failMsg: d?.msg ?? `提交失败(HTTP ${res.status})` });
                    }
                } catch {
                    setResult({ ...info, failed: true, failMsg: "网络异常,请检查网络后重试" });
                }
            })();
            return;
        }
        const nm = name.trim();
        if (!nm || skipRank) {
            setResult({ ...info, skipped: true });
            void reportPlayLog({
                game: "llgs", mode, name: nm || undefined,
                win: true, score, time, tools: HINT_LIMIT - st.hintsLeft, version: LLGS_VERSION,
            });
            return;
        }
        (async () => {
            try {
                let token = rankTokenRef.current;
                if (!token) {
                    token = await fetchRankToken("llgs", mode);
                    rankTokenRef.current = token;
                }
                const res = await fetch("/llgs/api/rank", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        mode, name: nm, score, time,
                        attempts: st.attempts, tools: HINT_LIMIT - st.hintsLeft,
                        version: LLGS_VERSION, platform: detectPlatform(), token,
                    }),
                });
                const d = await res.json().catch(() => null);
                setResult({
                    ...info,
                    skipped: false,
                    surpassed: res.ok && typeof d?.surpassed === "number" ? d.surpassed : null,
                    failed: !res.ok,
                    failMsg: !res.ok ? (d?.msg ?? `提交失败(HTTP ${res.status})`) : undefined,
                });
            } catch {
                setResult({ ...info, failed: true, failMsg: "网络异常,请检查网络后重试" });
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [st?.phase]);

    /* 计时 */
    useEffect(() => {
        if (phase !== "playing") return;
        /* v1.3.4: 采样从 500ms 提到 100ms —— 只改显示精度是假的, 计时本身得有 0.1 秒分辨率 */
        const t = setInterval(() => setSt((prev) => (prev && prev.phase === "playing" ? tick(prev, 0.1) : prev)), 100);
        return () => clearInterval(t);
    }, [phase]);

    /* v1.3.0: 点选卡(替代拖拽) —— 选中对象跟随卡移动, 点其他卡才切换 */
    const onCardClick = (name: string) => {
        if (!st || st.phase !== "playing") return;
        setSt((prev) => (prev ? select(prev, name) : prev));
    };
    const doMove = (act: "L" | "R" | "LT" | "LB" | "RT" | "RB") => {
        setSt((prev) => {
            if (!prev || !prev.sel) return prev;
            if (act === "L") return swapAdjacent(prev, "L");
            if (act === "R") return swapAdjacent(prev, "R");
            if (act === "LT") return moveSide(prev, "L", "top");
            if (act === "LB") return moveSide(prev, "L", "bot");
            if (act === "RT") return moveSide(prev, "R", "top");
            return moveSide(prev, "R", "bot");
        });
    };
    /* 按键可用性: 由选中卡当前列位置决定 */
    const selPos = st && st.sel ? locate(st, st.sel) : null;
    const hasLeft = !!selPos && selPos[0] > 0;
    const hasRight = !!selPos && !!st && selPos[0] < st.cols.length - 1;

    const doJudge = () => {
        setSt((prev) => (prev ? judge(prev) : prev));
        // 错位时提示音(全对时结算 effect 会播通关音)
        if (st && st.lastWrong && st.lastWrong.length > 0) HLGX_Audio.wrong();
    };
    const doHint = () => setSt((prev) => (prev ? useHint(prev) : prev));

    const [rulesOpen, setRulesOpen] = useState(false);

    if (phase === "ready") {
        return (
            <>
            <ReadyScreen
                daily={isDaily}
                dailyDate={dailyDate}
                mode={mode}
                setMode={setMode}
                onStart={() => start(mode)}
                onRules={() => setRulesOpen(true)}
                rankActive={rankActive}
                onRankToggle={confirmRankPart}
                nameDraft={nameDraft}
                onNameDraftChange={onNameDraftChange}
                onNameConfirm={requestNameConfirm}
                nameTip={nameTip}
                muted={muted}
                setMuted={setMuted}
            />
            <FirstTimeGuide
                game="llgs"
                title="历了个史 · 新手引导"
                rule="把打乱的历史事件卡按时间先后排好。"
                points={[
                    "先点一张卡, 再用方向键移动: 左右与邻卡交换, 上下移到相邻列顶/底部",
                    "同一年的事件上下并列, 顺序不限",
                    "点「提交判定」: 对的卡变绿锁定, 错的红一下继续调",
                    "每局 5 张(困难 6 张), 提示 2 次",
                ]}
            />
            </>
        );
    }

    return (
        <div className="mx-auto min-h-dvh w-full max-w-xl px-2 pb-10 pt-3">
            {/* 顶栏 */}
            <header className="mb-2 flex items-center gap-2">
                <LevelNav parent="/subject/history" className="-ml-2" />
                <h1 className="flex-1 whitespace-nowrap text-center text-lg font-extrabold">历了个史</h1>
                <div className="flex shrink-0 items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => { setMuted(!muted); HLGX_Audio.setMuted(!muted); }}
                        aria-label="静音开关"
                        title={muted ? "已静音" : "音效"}
                    >
                        {muted ? "🔇" : "🔊"}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => start(mode)} aria-label="重新开始" title="重新开始本局">⟳</Button>
                </div>
            </header>

            {st && (
                <div className="space-y-3">
                    {/* 状态栏 */}
                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-xl bg-muted/50 px-4 py-2 text-sm">
                        <span>⏱ <b className="tabular-nums font-mono">{fmtTimeFine(st.elapsed)}</b></span>
                        <span>已归位 <b>{flatCols(st.cols).filter((c) => c.done).length}</b>/{flatCols(st.cols).length}</span>
                        <span>提交 <b className="tabular-nums font-mono">{st.attempts}</b> 次</span>
                        <span>提示 <b>{st.hintsLeft}</b> 次</span>
                    </div>

                    {/* 提示条 */}
                    <p className="min-h-5 text-center text-xs text-muted-foreground">
                        {mode === "hard"
                            ? "点选一张事件卡,用下方方位按键移动:左右交换,左上/左下/右上/右下构成同年并列(上下顺序不限)"
                            : "点选一张事件卡,用左右按键与相邻卡交换;排好后点「提交判定」"}
                    </p>
                    {st.lastWrong && st.lastWrong.length > 0 && (
                        <p className="text-center text-xs font-semibold text-destructive">
                            有 {st.lastWrong.length} 张卡位置不对:红色卡可继续调整(绿色卡已归位锁定)
                        </p>
                    )}

                    {/* 事件卡区(v1.3.0 列模型渲染) */}
                    <div className="rounded-2xl border bg-card p-2 shadow-sm">
                        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                            事件卡(乱序):点选后卡上出现选中框{mode === "hard" ? ",同年事件请并列摆放" : ""}
                        </p>
                        <div className="flex items-stretch gap-1">
                            {st.cols.map((col, ci) => (
                                <div
                                    key={ci}
                                    className={cn(
                                        "flex flex-1 flex-col justify-center gap-1 rounded-xl p-0.5",
                                        col.length > 1 && "border border-dashed border-primary/40 bg-primary/5",
                                    )}
                                    style={{ minHeight: "4.5rem", height: col.length > 1 ? (col.length * 1.75 + "rem") : undefined }}
                                >
                                    {col.map((c) => (
                                        <EventCard
                                            key={c.ev.n}
                                            name={c.ev.n}
                                            done={!!c.done}
                                            wrong={!c.done && !!st.lastWrong?.includes(c.ev.n)}
                                            selected={st.sel === c.ev.n}
                                            compact={col.length > 2}
                                            onClick={() => onCardClick(c.ev.n)}
                                        />
                                    ))}
                                </div>
                            ))}
                        </div>
                        {/* 时间轴: 左早右晚 */}
                        <div
                            className="mt-3 flex items-center justify-between gap-1 rounded-xl border border-dashed bg-muted/30 px-2 py-1.5 text-[10px] text-muted-foreground"
                            role="img"
                            aria-label="时间轴:左早右晚"
                        >
                            <span>更早 ←</span>
                            <span>{mode === "hard" ? "同年并列 ↑↓ · 顺序不限" : "→ 更晚"}</span>
                        </div>
                    </div>

                    {/* 方位按键组(v1.3.1): 按真实方位分布(相对中心) —— 困难 6 键两列三行, 简单/标准 2 键; 未点选卡时禁用 */}
                    <div className="mx-auto w-full max-w-xs space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                            <Button variant="secondary" className="h-11"
                                disabled={!selPos || !hasLeft} onClick={() => doMove("L")}>← 左</Button>
                            <Button variant="secondary" className="h-11"
                                disabled={!selPos || !hasRight} onClick={() => doMove("R")}>右 →</Button>
                        </div>
                        {mode === "hard" && (
                            <div className="space-y-1.5">
                                <div className="grid grid-cols-2 gap-1.5">
                                    <Button variant="secondary" className="h-11"
                                        disabled={!selPos || !hasLeft} onClick={() => doMove("LT")}>↖ 左上</Button>
                                    <Button variant="secondary" className="h-11"
                                        disabled={!selPos || !hasRight} onClick={() => doMove("RT")}>右上 ↗</Button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                    <Button variant="secondary" className="h-11"
                                        disabled={!selPos || !hasLeft} onClick={() => doMove("LB")}>↙ 左下</Button>
                                    <Button variant="secondary" className="h-11"
                                        disabled={!selPos || !hasRight} onClick={() => doMove("RB")}>右下 ↘</Button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* 操作 */}
                    <div className="flex justify-center gap-2">
                        <Button size="sm" onClick={doJudge}>提交判定</Button>
                        <Button variant="outline" size="sm" disabled={st.hintsLeft <= 0} onClick={doHint}>
                            提示({st.hintsLeft})
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => start(mode)}>重开</Button>
                    </div>

                    {/* 归位进度 */}
                    <div className="flex justify-center gap-1">
                        {flatCols(st.cols).map((c) => (
                            <span key={c.ev.n} className={cn("h-1.5 w-8 rounded-full", c.done ? "bg-success" : "bg-muted")} />
                        ))}
                    </div>
                </div>
            )}

            {phase === "result" && result && (
                <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
                    <p className="text-lg font-bold">全部归位成功!</p>
                    <p className="mt-1 text-sm font-bold tracking-widest text-primary">
                        {result.attempts === 1 ? "一次通过,太强了!" : result.attempts <= 3 ? "几次就排对了,不错!" : "多试几次终于排对了,记住它们!"}
                    </p>
                    <p className="mt-2 text-3xl font-extrabold text-primary">{result.score} / {result.total} 张</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        用时 {fmtTimeFine(result.time)} · 提交 {result.attempts} 次 · 提示 {result.hintsUsed} 次
                    </p>
                    <div className="mt-3 text-sm">
                        {result.daily ? (
                            <p className="font-semibold text-success">每日一关 · 今日第 {result.daily.rank} 名 / 共 {result.daily.total} 人 · 连续打卡 {result.daily.streak} 天{result.daily.already ? "(今日此前已记过成绩)" : ""}</p>
                        ) : result.failed ? (
                            <p className="text-destructive">成绩提交失败: {result.failMsg ?? "未知原因"}。</p>
                        ) : result.skipped ? (
                            <p className="text-muted-foreground">{result.failMsg ?? (name.trim() ? "已选择不参与排行榜,本局成绩未上榜" : "未填写昵称,成绩未上榜")}</p>
                        ) : result.surpassed !== null ? (
                            <p className="font-semibold text-primary">超越 {result.surpassed} 名玩家</p>
                        ) : null}
                    </div>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                        {isDaily ? (
                            <>
                                <Button asChild variant="outline"><Link to="/daily">查看今日榜</Link></Button>
                                <Button asChild><Link to="/daily">返回每日一关</Link></Button>
                            </>
                        ) : (
                            <>
                                <Button asChild variant="outline"><Link to="/hlgx/rank?game=llgs">查看排行榜</Link></Button>
                                <Button onClick={() => start(mode)}>再来一局</Button>
                            </>
                        )}
                    </div>
                </div>
            )}

            <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
                <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>玩法介绍</DialogTitle>
                        <DialogDescription>把事件按时间先后排好,一次通关</DialogDescription>
                    </DialogHeader>
                    <LlgsRules />
                </DialogContent>
            </Dialog>

            <NameConfirmDialog
                open={nameConfirmOpen}
                pending={nameDraft}
                current={name}
                onOpenChange={setNameConfirmOpen}
                onConfirm={confirmName}
            />
            <NameEntryDialog
                open={entryOpen}
                gameName="历了个史"
                onDismiss={() => navigate("/")}
                onConfirm={confirmEntry}
            />
            <footer className="mt-8 text-center text-xs text-muted-foreground">历了个史 · {LLGS_VERSION}(仅供个人娱乐)</footer>
        </div>
    );
}

/** 开屏: 难度/玩法/昵称/排行开关 */
function ReadyScreen(props: {
    daily?: boolean;
    dailyDate?: string;
    mode: LlgsMode;
    setMode: (m: LlgsMode) => void;
    onStart: () => void;
    onRules: () => void;
    rankActive: boolean;
    onRankToggle: (p: boolean) => void;
    nameDraft: string;
    onNameDraftChange: (v: string) => void;
    onNameConfirm: () => void;
    nameTip: string;
    muted: boolean;
    setMuted: (v: boolean) => void;
}) {
    return (
        <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-3 pb-10 pt-3">
            <header className="flex items-center gap-2">
                <LevelNav parent="/subject/history" className="-ml-2" />
                <h1 className="flex-1 text-center text-lg font-extrabold">历了个史</h1>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => { props.setMuted(!props.muted); HLGX_Audio.setMuted(!props.muted); }}
                    aria-label="静音开关"
                    title={props.muted ? "已静音" : "音效"}
                >
                    {props.muted ? "🔇" : "🔊"}
                </Button>
            </header>

            {/* 昵称行 + 排行开关（窄屏换行） */}
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                {boundName() ? (
                    <span className="text-sm text-muted-foreground">昵称 <b className="text-foreground">{boundName()}</b> · 已绑定</span>
                ) : (
                    <div className="flex items-center gap-1">
                        <input
                            value={props.nameDraft}
                            maxLength={10}
                            placeholder="昵称"
                            onChange={(e) => props.onNameDraftChange(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") props.onNameConfirm(); }}
                            className="w-24 rounded-lg border bg-card px-2 py-1 text-sm outline-none focus:border-primary"
                            aria-label="当前昵称"
                        />
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={props.onNameConfirm} aria-label="确认修改昵称">✓</Button>
                    </div>
                )}
                <RankPartToggle active={props.rankActive} onConfirmedChange={props.onRankToggle} />
                {props.nameTip && <span className="text-xs font-semibold text-destructive">{props.nameTip}</span>}
            </div>

            <div className="mb-2 flex items-center gap-2">
                {props.daily ? (
                    <div className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary">
                        每日一关 · {props.dailyDate} · {MODE_TABS.find((x) => x.mode === props.mode)?.label}
                    </div>
                ) : (
                    <div className="flex flex-1 justify-center gap-1 rounded-full bg-muted p-1">
                        {MODE_TABS.map(({ mode: m, label }) => (
                            <button key={m} onClick={() => props.setMode(m)}
                                className={cn("flex-1 rounded-full px-2 py-1.5 text-sm font-semibold transition",
                                    props.mode === m ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground")}>
                                {label}
                            </button>
                        ))}
                    </div>
                )}
                <Button variant="ghost" size="sm" onClick={props.onRules} className="shrink-0">玩法</Button>
            </div>

            <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
                <p className="text-3xl" aria-hidden>⏳</p>
                <h2 className="mt-2 text-lg font-bold">把 {ROUND_CARDS_OF[props.mode]} 张事件卡按时间先后排好</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    拖动卡片调整顺序,点「提交判定」——正确的卡变绿锁定,错位卡标红继续调整;全部归位即通关,不设扣血,多试几次也能赢。
                </p>
                <Button className="mt-5" size="lg" onClick={props.onStart}>开始排序({ROUND_CARDS_OF[props.mode]} 张)</Button>
            </div>

            <footer className="mt-6 text-center text-xs text-muted-foreground">历了个史 · {LLGS_VERSION}(仅供个人娱乐)</footer>
        </div>
    );
}

/** 事件卡(统一外观; 拖动/错位/归位三态; compact = 三卡并列时的紧凑高度) */
function EventCard({ name, done, wrong, selected, compact, onClick }: {
    name: string;
    done: boolean;
    wrong: boolean;
    selected: boolean;
    compact: boolean;
    onClick: () => void;
}) {
    return (
        <button
            onClick={onClick}
            aria-label={name}
            aria-pressed={selected}
            className={cn(
                "flex touch-none select-none items-center justify-center rounded-lg border px-0.5 text-center font-bold leading-snug shadow-sm transition break-words",
                compact ? "h-12 text-[11px]" : "h-16 text-xs",
                done ? "cursor-default border-success/60 bg-success/15 text-success"
                    : wrong ? "border-destructive bg-destructive/10 text-destructive hover:bg-destructive/20"
                        : selected ? "border-primary bg-primary/10 text-primary ring-2 ring-primary"
                            : "border-border bg-card hover:bg-muted/60",
            )}
        >
            {name}
        </button>
    );
}
