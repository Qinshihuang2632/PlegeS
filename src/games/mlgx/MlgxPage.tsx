/*
 * 默了个写 · 游戏页 (/mlgx)
 * =========================
 * 古诗文默写记忆: 全程无键盘, 四种全点选题型(句对匹配/字池拼句/篇章复原/点选飞花令)。
 * v1.1.0: 排行榜接入 —— 昵称流(首登弹窗/局内改名二次确认/排行参与开关)+开局会话令牌+
 *         结算提交(超越数/失败重试)+查看排行榜; 三档难度独立榜单(与历了个史同构)。
 */
import { useEffect, useRef, useState } from "react";
import { shanghaiDate, dailyModeFor, dailyRng } from "@/shared/daily";
import { makeSeedPicker, rngFromSeed } from "@/shared/rng";
import { FirstTimeGuide } from "@/platform/FirstTimeGuide";
import { recordPlay, boundName } from "@/shared/playerProfile";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { HLGX_Audio } from "@/shared/audio";
import { detectPlatform } from "@/shared/platform";
import { RankPartToggle, readSkipRank, storeSkipRank } from "@/platform/RankPartToggle";
import { NameConfirmDialog, validateNickname } from "@/platform/NameConfirmDialog";
import { NameEntryDialog, storedIdentity } from "@/platform/NameEntryDialog";
import { reportPlayLog } from "@/shared/playlog";
import { fetchRankToken } from "@/lib/rankToken";
import { MLGX_VERSION } from "./version";
import { HINT_LIMIT, MLGX_MODES, MlgxGame, ROUND_TOTAL, nextOpenSegment, type MlgxQuestion } from "./core";
import { LevelNav } from "@/platform/LevelNav";
import { IdBindHint } from "@/platform/IdBindHint";
import { ReadyOverlay } from "@/platform/ReadyOverlay";

const NAME_KEY = "hlgx_name";   // 平台昵称(与其他游戏共享)

interface ResultInfo {
    score: number;
    time: number;
    toolsUsed: number;
    skipped?: boolean;          // 未填昵称或选择不参与排行, 成绩未上传
    surpassed: number | null;
    failed: boolean;
    failMsg?: string;
}

interface Feedback {
    correct: boolean;
    answer: string;   // 错误时展示的正确答案
}

export function MlgxPage() {
    const navigate = useNavigate();
    const gameRef = useRef<MlgxGame>(new MlgxGame("easy"));
    const [, setTick] = useState(0);
    const refresh = () => setTick((t) => t + 1);
    /* v2.10.0 D3: ?daily=1 → 每日一关(难度锁定, 种子由日期决定) */
    const _q = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    const isDaily = _q.get("daily") === "1";
    const dailyDate = shanghaiDate();
    const [mode, setMode] = useState<"easy" | "normal" | "hard">(() => (isDaily ? (dailyModeFor("mlgx", dailyDate) as "easy" | "normal" | "hard") : "easy"));
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const lockedRef = useRef(false);          // 判定动画期间锁输入
    const [elapsed, setElapsed] = useState(0);
    const [started, setStarted] = useState(false);   // v1.2.4: 点开始后才开局计时
    const rankTokenRef = useRef("");          // v2.8.0: 一次性成绩提交凭证
    const submittedRef = useRef(false);

    /* 昵称与排行参与(与错了个字/历了个史同构) */
    const [name, setName] = useState(() => localStorage.getItem(NAME_KEY)?.trim() || "");
    const [nameDraft, setNameDraft] = useState(() => localStorage.getItem(NAME_KEY)?.trim() || "");
    const [nameTip, setNameTip] = useState("");
    const [nameConfirmOpen, setNameConfirmOpen] = useState(false);
    const [entryOpen, setEntryOpen] = useState(() => !storedIdentity());
    const [skipRank, setSkipRank] = useState(() => readSkipRank());
    const rankActive = !!name.trim() && !skipRank;

    const [result, setResult] = useState<ResultInfo | null>(null);

    const g = gameRef.current;

    /* v1.1.2: 本页是"打开即开局", 不像其他游戏有"开始"按钮 —— 必须在挂载时就把成绩凭证取好。
        v1.1.1 及以前只在 restart() 里取, 首局提交时才现取, 服务端会话刚建立、用时必然超过容差,
       于是首局成绩一律报"成绩校验失败:上报用时短于实际游戏时长"。 */
    useEffect(() => {
        void fetchRankToken("mlgx", gameRef.current.mode ?? "easy").then((t) => { if (t) rankTokenRef.current = t; });
    }, []);

    /* v1.2.4: 统一开局流程 —— 未点「开始」前不计时、不生成题目(此前打开页面即开局) */
    useEffect(() => {
        if (!started) return;
        const t = setInterval(() => {
            if (!gameRef.current.done) setElapsed(Math.floor((Date.now() - gameRef.current.startAt) / 1000));
        }, 500);
        return () => clearInterval(t);
    }, [started]);

    const seedPicker = useRef(makeSeedPicker()).current;   // v2.10.0 种子化
    const restart = (m: "easy" | "normal" | "hard" = mode) => {
        setMode(m);
        gameRef.current.newGame(m, isDaily ? dailyRng(dailyDate, "mlgx") : rngFromSeed("mlgx:" + seedPicker.next()));
        setFeedback(null);
        setElapsed(0);
        lockedRef.current = false;
        submittedRef.current = false;
        setResult(null);
        rankTokenRef.current = "";
        void fetchRankToken("mlgx", m).then((t) => { if (t) rankTokenRef.current = t; });
        refresh();
    };

    /* 提交成绩(失败可重试) */
    const submitRank = async (time: number, score: number, toolsUsed: number, nm: string) => {
        try {
            let token = rankTokenRef.current;
            if (!token) {
                token = await fetchRankToken("mlgx", mode);
                rankTokenRef.current = token;
            }
            const res = await fetch("/mlgx/api/rank", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode, name: nm, score, time, tools: toolsUsed,
                    version: MLGX_VERSION, platform: detectPlatform(), token,
                }),
            });
            const d = await res.json().catch(() => null);
            setResult({
                score, time, toolsUsed,
                surpassed: res.ok && typeof d?.surpassed === "number" ? d.surpassed : null,
                failed: !res.ok,
                failMsg: !res.ok ? (d?.msg ?? `提交失败(HTTP ${res.status})`) : undefined,
            });
        } catch {
            setResult({ score, time, toolsUsed, surpassed: null, failed: true, failMsg: "网络异常,请检查网络后重试" });
        }
        refresh();
    };

    /* 对局结束: 音效 → 成绩提交(未填昵称/不参与则只记游玩) */
    const finishAndSubmit = () => {
        const game = gameRef.current;
        const time = Math.max(1, game.elapsed);
        const score = game.score;
        recordPlay("mlgx", mode, score, time);
        const toolsUsed = HINT_LIMIT - game.tools;
        const nm = name.trim();
        if (!nm || skipRank) {
            setResult({ score, time, toolsUsed, skipped: true, surpassed: null, failed: false });
            void reportPlayLog({
                game: "mlgx", mode, name: nm || undefined,
                win: game.win, score, time, tools: toolsUsed, version: MLGX_VERSION,
            });
            refresh();
            return;
        }
        setResult({ score, time, toolsUsed, surpassed: null, failed: false });
        void submitRank(time, score, toolsUsed, nm);
    };

    /** 提交判定: 判定 → 音效/反馈 → 短暂展示后进入下一题; 终局触发成绩提交 */
    const submit = (payload: number[] | string[], answerText: string) => {
        if (lockedRef.current || g.done) return;
        lockedRef.current = true;
        const correct = g.answer(payload);
        if (correct) HLGX_Audio.correct();
        else HLGX_Audio.wrong();
        setFeedback({ correct, answer: correct ? "" : answerText });
        setTimeout(() => {
            setFeedback(null);
            lockedRef.current = false;
            if (g.done && !submittedRef.current) {
                submittedRef.current = true;
                if (g.win) HLGX_Audio.win();
                else HLGX_Audio.lose();
                finishAndSubmit();
            }
            refresh();
        }, correct ? 700 : 1500);
    };

    const doHint = () => {
        if (lockedRef.current) return;
        if (!g.hint()) return;
        refresh();
    };

    /* 局内改名(二次确认后生效并重开本局, 与错了个字同构) */
    const requestNameConfirm = () => {
        const tip = validateNickname(nameDraft);
        if (tip) { setNameTip(tip); return; }
        if (nameDraft.trim() === name.trim()) { setNameTip("昵称未变化"); return; }
        setNameTip("");
        setNameConfirmOpen(true);
    };
    const confirmName = () => {
        const n = nameDraft.trim();
        setName(n);
        localStorage.setItem(NAME_KEY, n);
        setNameConfirmOpen(false);
        setNameTip("");
        restart();   // 重启本局(重领会话令牌)
    };

    /* 排行榜参与开关: 二次确认后切换并重开本局(昵称保留) */
    const confirmRankPart = (participate: boolean) => {
        setSkipRank(!participate);
        storeSkipRank(!participate);
        if (started) restart();   // v1.2.4: 未开局时只记录偏好
    };

    const q = g.cur;

    return (
        <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-10 pt-6">
            {/* 顶栏 */}
            <header className="relative z-50 mb-2 flex items-center gap-2">
                <LevelNav parent="/subject/chinese" />
                <h1 className="flex-1 whitespace-nowrap text-center text-lg font-extrabold">默了个写</h1>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{MLGX_VERSION}</span>
            </header>
            {/* 昵称行: 输入 + 二次确认 + 排行参与开关 + 错误提示(与错了个字同构) */}
            <div className="relative z-50 mb-2 flex flex-wrap items-center justify-center gap-2">
                {boundName() ? (
                    <span className="text-sm text-muted-foreground">昵称 <b className="text-foreground">{boundName()}</b> · 已绑定</span>
                ) : (
                    <div className="flex items-center gap-1">
                        <input
                            value={nameDraft}
                            maxLength={10}
                            placeholder="昵称"
                            onChange={(e) => setNameDraft(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") requestNameConfirm(); }}
                            className="w-24 rounded-lg border bg-card px-2 py-1 text-sm outline-none focus:border-primary"
                            aria-label="当前昵称,点击直接修改"
                            title="当前昵称,修改后需二次确认并重开本局"
                        />
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={requestNameConfirm} aria-label="确认修改昵称">✓</Button>
                    </div>
                )}
                <RankPartToggle active={rankActive} onConfirmedChange={confirmRankPart} />
                {nameTip && <span className="text-xs font-semibold text-destructive">{nameTip}</span>}
            </div>

            {/* 难度切换 */}
            {isDaily && (
                <div className="relative z-50 mb-2 flex items-center justify-center rounded-full bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary">
                    每日一关 · {MLGX_MODES.find((x) => x.mode === mode)?.label}
                </div>
            )}
            <div className={cn("relative z-50 mb-2 flex gap-1 rounded-full bg-muted p-1", isDaily && "hidden")}>
                {MLGX_MODES.map(({ mode: m, label }) => (
                    <button key={m} onClick={() => { if (isDaily) return; restart(m); }}
                        className={cn("flex-1 rounded-full px-2 py-1.5 text-sm font-semibold transition",
                            mode === m ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground")}>
                        {label}
                    </button>
                ))}
            </div>

            {g.done && result ? (
                /* 结算 */
                <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
                    <p className="text-lg font-bold">{g.win ? "本局完成" : "血量耗尽"}</p>
                    <p className="mt-2 text-3xl font-extrabold text-primary">{result.score} / {ROUND_TOTAL} 题</p>
                    <p className="mt-1 text-sm text-muted-foreground">用时 {result.time}s · 提示 {result.toolsUsed} 次</p>
                    {g.wrongList.length > 0 && (
                        <div className="mx-auto mt-3 max-w-md rounded-lg bg-muted/40 p-3 text-left">
                            <p className="text-xs font-semibold text-muted-foreground">错题回顾({g.wrongList.length} 题, 正确答案):</p>
                            <ul className="mt-1.5 space-y-2">
                                {g.wrongList.map((w, i) => (
                                    <li key={i} className="text-sm leading-relaxed">
                                        <span className="text-muted-foreground">{w.prompt}</span>
                                        <br />
                                        <span className="font-semibold text-success">{w.answer}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <div className="mt-3 text-sm">
                        {result.failed ? (
                            <p className="text-destructive">成绩提交失败: {result.failMsg ?? "未知原因"}</p>
                        ) : result.skipped ? (
                            <p className="text-muted-foreground">{name.trim() ? "已选择不参与排行榜,本局成绩未上榜" : "未填写昵称,成绩未上榜"}</p>
                        ) : result.surpassed !== null ? (
                            <p className="font-semibold text-primary">超越 {result.surpassed} 名玩家</p>
                        ) : null}
                    </div>
                    {result.failed && rankActive && (
                        <Button variant="outline" size="sm" className="mt-2"
                            onClick={() => { setResult({ ...result, failed: false }); void submitRank(result.time, result.score, result.toolsUsed, name.trim()); }}>
                            重试提交
                        </Button>
                    )}
                    <IdBindHint />
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <Button asChild variant="outline"><Link to="/hlgx/rank?game=mlgx">查看排行榜</Link></Button>
                        <Button onClick={() => restart()}>再来一局</Button>
                    </div>
                </div>
            ) : g.done ? (
                <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
                    <p className="text-sm text-muted-foreground">正在结算成绩…</p>
                </div>
            ) : q && (
                <>
                    {/* 状态栏 */}
                    <div className="mb-3 flex items-center justify-between rounded-xl bg-muted/50 px-4 py-2 text-sm">
                        <span>第 {g.idx + 1} / {ROUND_TOTAL} 题</span>
                        <span>得分 {g.score}</span>
                        <span aria-label={`血量 ${g.hp}`}>{[...Array(3)].map((_, i) => (i < g.hp ? "❤️" : "🤍")).join("")}</span>
                        <span className="tabular-nums">⏱ {elapsed}s</span>
                        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={doHint} disabled={g.tools <= 0}>
                            提示({g.tools})
                        </Button>
                    </div>

                    <QuestionCard key={g.idx} q={q} lockedRef={lockedRef} onSubmit={submit} onTick={refresh} />

                    {/* 判定反馈 */}
                    {feedback && (
                        <p className={cn("mt-3 text-center text-sm font-semibold",
                            feedback.correct ? "text-success" : "text-destructive")}
                            role="status">
                            {feedback.correct ? "✓ 正确!" : `✗ 应为「${feedback.answer}」`}
                        </p>
                    )}
                </>
            )}

            <p className="mt-6 text-center text-xs text-muted-foreground">
                全程点选, 无需打字 —— 先记住写什么, 写法去「错了个字」练
            </p>

            <footer className="mt-6 text-center text-xs text-muted-foreground">默了个写 · {MLGX_VERSION}(仅供个人娱乐)</footer>

            {/* 首次进入昵称弹窗(未设置昵称时先设置, 放弃则回大厅) */}
            <NameEntryDialog
                open={entryOpen}
                gameName="默了个写"
                onDismiss={() => navigate("/")}
                onConfirm={(nm, skip) => {
                    setName(nm);
                    setNameDraft(nm);
                    setSkipRank(skip);
                    storeSkipRank(skip);
                    if (nm) localStorage.setItem(NAME_KEY, nm);
                    setEntryOpen(false);
                }}
            />

            {/* 改名二次确认(确认后保存并重开本局) */}
            {/* v1.2.4: 开局屏 —— 选好难度/昵称/排行后点开始, 才生成题目并计时 */}
            {!started && (
                <ReadyOverlay
                    title="默了个写"
                    lines={[
                        "每局 8 题, 按提示把古诗文名句默写出来。",
                        "简单/标准/困难: 难度越高, 提示越少、干扰越多。",
                        "写错不重来, 直接换下一题; 提示道具计入排名。",
                    ]}
                    buttonLabel="开始默写(8 题)"
                    onStart={() => { restart(mode); setStarted(true); }}
                />
            )}

            <FirstTimeGuide
                game="mlgx"
                title="默了个写 · 新手引导"
                rule="四类题型考古诗文默写, 全程点选不用打字。"
                points={[
                    "一局 8 题, 共 3 点血, 提示 2 次",
                    "题型: 句对匹配 / 字池拼句 / 篇章复原 / 缺字飞花令",
                    "结算会列出错题和正确答案, 方便复习",
                ]}
            />

            <NameConfirmDialog
                open={nameConfirmOpen}
                pending={nameDraft}
                current={name}
                onOpenChange={setNameConfirmOpen}
                onConfirm={confirmName}
            />
        </div>
    );
}

/** 题卡: 按题型渲染; key=题目序号保证切题时重置局部状态 */
function QuestionCard({ q, lockedRef, onSubmit, onTick }: {
    q: MlgxQuestion;
    lockedRef: React.RefObject<boolean>;
    onSubmit: (payload: number[] | string[], answerText: string) => void;
    onTick: () => void;
}) {
    const [byGap, setByGap] = useState<Record<number, number[]>>({});   // tiles 各段已填字块 id(标点分段)
    const [activeGap, setActiveGap] = useState(0);                      // tiles 当前填写段
    const [picked, setPicked] = useState<string[]>([]);         // order 已选句子
    const [selected, setSelected] = useState<Set<number>>(new Set());   // flower 勾选

    useEffect(() => {
        setByGap({});
        setActiveGap(0);
        setPicked([]);
        setSelected(new Set());
    }, [q]);

    const src = q.kind === "flower" ? "" : `《${q.src.replace(/[《》]/g, "")}》· ${q.author}`;

    if (q.kind === "couplet") {
        return (
            <div className="rounded-2xl border bg-card p-5 text-center shadow-sm">
                <p className="text-xs text-muted-foreground">
                    {src}
                    {q.examCount > 0 && <span className="ml-1.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600">近年高考考查</span>}
                </p>
                <p className="mb-4 mt-2 text-2xl font-bold leading-relaxed">{q.given}</p>
                <p className="mb-3 text-xs text-muted-foreground">{q.askNext ? "选出它的下一句" : "选出它的上一句"}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, i) => (
                        <button key={i} disabled={lockedRef.current || q.disabled.includes(i)}
                            onClick={() => onSubmit([i], q.options[q.answer])}
                            className={cn(
                                "rounded-xl border p-3 text-sm font-semibold leading-relaxed transition",
                                q.disabled.includes(i)
                                    ? "border-border bg-muted/30 text-muted-foreground/40 line-through"
                                    : "border-border bg-card hover:bg-muted/60 hover:border-primary/60",
                            )}>
                            {opt}
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    if (q.kind === "tiles") {
        // v1.1.1 自由拼句: 不显示字数槽位; 目标句的标点直接印在答题行上, 玩家点选汉字填入各段
        const segs: string[] = [];      // 目标句按标点切出的汉字段
        const puncts: string[] = [];    // 段间标点(按顺序)
        let cur = "";
        for (const ch of q.answerText) {
            if (/[一-龥]/.test(ch)) { cur += ch; continue; }
            if (/[，。！？；：、]/.test(ch)) { segs.push(cur); cur = ""; puncts.push(ch); }
        }
        segs.push(cur);
        // 末段为空(句以标点结尾)则不渲染末段空位 —— 句号本身即表句终, 不泄露额外信息
        const gaps = segs[segs.length - 1] === "" ? segs.length - 1 : segs.length;
        const placedCount = Object.values(byGap).reduce((s, arr) => s + arr.length, 0);
        const usedIds = new Set(Object.values(byGap).flat());
        const chOf = (id: number) => q.pool.find((t) => t.id === id)?.ch ?? "";
        const flatPlaced: number[] = [];
        for (let gi = 0; gi < gaps; gi++) flatPlaced.push(...(byGap[gi] ?? []));
        /** 各段应有字数(由目标句标点切分决定) */
        const segLens = Array.from({ length: gaps }, (_, gi) => (segs[gi] ?? "").length);
        const submitTiles = () => {
            if (placedCount === 0 || lockedRef.current) return;
            onSubmit(flatPlaced, q.answerText);
        };
        /** 落笔: 当前段已满则自动跳到下一个未满段; 填满后光标自动前移 ——
         *  修复 v1.1.1 的显示错误: 原先不限制每段字数, 玩家把 10 个字全塞进第一段时,
         *  原本在「千里孤坟」后的逗号会被顶到整行末尾(截图可见「千里孤坟无处话凄凉，」)。 */
        const tapTile = (id: number) => {
            const filled = segLens.map((_, gi) => (byGap[gi] ?? []).length);
            const cur = Math.min(activeGap, gaps - 1);
            const target = filled[cur] < segLens[cur] ? cur : nextOpenSegment(filled, segLens, cur);
            if (target < 0) return;   // 各段都已填满
            const next = { ...byGap, [target]: [...(byGap[target] ?? []), id] };
            setByGap(next);
            const filledAfter = segLens.map((_, gi) => (next[gi] ?? []).length);
            const after = filledAfter[target] < segLens[target] ? target : nextOpenSegment(filledAfter, segLens, target);
            setActiveGap(after < 0 ? target : after);
            onTick();
        };
        const removeAt = (gi: number, pos: number) => {
            const arr = byGap[gi] ?? [];
            setByGap({ ...byGap, [gi]: arr.filter((_, k) => k !== pos) });
            setActiveGap(gi);   // 删字后光标回到该段, 便于原地补写
            onTick();
        };
        return (
            <div className="rounded-2xl border bg-card p-5 text-center shadow-sm">
                <p className="text-xs text-muted-foreground">
                    {src}
                    {q.examCount > 0 && <span className="ml-1.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600">近年高考考查</span>}
                </p>
                <p className="mb-1 mt-2 text-sm font-semibold leading-relaxed">{q.prompt}</p>
                <p className="mb-3 text-xs text-muted-foreground">点选字块组成句子(标点已给出;每段填满自动跳到下一段,点任意一段或标点可切换填写位置)</p>
                {/* 答题行: 标点固定, 各段自由填字 */}
                <div className="mb-4 flex flex-wrap items-end justify-center gap-x-0.5 gap-y-2">
                    {segs.slice(0, gaps).map((_, gi) => {
                        const chars = byGap[gi] ?? [];
                        const active = activeGap === gi;
                        return (
                            <span key={`seg${gi}`} className="contents">
                                {gi > 0 && (
                                    <button aria-label={`标点 ${puncts[gi - 1]}, 点击把填写位置移到其后`}
                                        onClick={() => { setActiveGap(gi); onTick(); }}
                                        className="px-0.5 text-2xl font-bold text-foreground/80">{puncts[gi - 1]}</button>
                                )}
                                <span onClick={() => { setActiveGap(gi); onTick(); }}
                                    className={cn("inline-flex min-w-10 cursor-text flex-wrap items-center justify-end gap-0.5 border-b-2 px-0.5 pb-0.5",
                                        active ? "border-primary" : "border-muted-foreground/40")}
                                    aria-label={`第 ${gi + 1} 段${chars.length ? ",已填 " + chars.length + " 字" : "(空)"}`}>
                                    {chars.map((id, k) => (
                                        <button key={id} aria-label={`已填 ${chOf(id)}, 点击删除`}
                                            disabled={lockedRef.current}
                                            onClick={() => removeAt(gi, k)}
                                            className="text-xl font-bold text-primary">{chOf(id)}</button>
                                    ))}
                                    {active && <span className="h-6 w-0.5 animate-pulse bg-primary" aria-hidden />}
                                </span>
                            </span>
                        );
                    })}
                </div>
                {/* 字块池 */}
                <div className="flex flex-wrap justify-center gap-1.5">
                    {q.pool.map((t) => {
                        const removed = q.removed.includes(t.id);
                        const used = usedIds.has(t.id);
                        return (
                            <button key={t.id} aria-label={`字块:${t.ch}`}
                                disabled={removed || used || lockedRef.current}
                                onClick={() => tapTile(t.id)}
                                className={cn(
                                    "flex h-11 w-11 items-center justify-center rounded-lg border text-xl font-bold transition",
                                    removed ? "border-border/40 bg-muted/20 text-transparent" :
                                        used ? "border-border/40 bg-muted/40 text-muted-foreground/30" :
                                            "border-border bg-card shadow-sm hover:border-primary hover:bg-primary/10 active:scale-95",
                                )}>
                                {removed ? "" : t.ch}
                            </button>
                        );
                    })}
                </div>
                <div className="mt-4 flex justify-center gap-2">
                    <Button size="sm" variant="outline" disabled={placedCount === 0 || lockedRef.current}
                        onClick={() => { setByGap({}); setActiveGap(0); onTick(); }}>
                        重拼
                    </Button>
                    <Button size="sm" disabled={placedCount === 0 || lockedRef.current} onClick={submitTiles}>提交判定</Button>
                </div>
            </div>
        );
    }

    if (q.kind === "order") {
        const full = picked.length === q.shown.length;
        return (
            <div className="rounded-2xl border bg-card p-5 text-center shadow-sm">
                <p className="text-xs text-muted-foreground">
                    {src}
                    {q.examCount > 0 && <span className="ml-1.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600">近年高考考查</span>}
                </p>
                <p className="mb-3 mt-2 text-sm font-semibold">按原文顺序点选下面四句</p>
                {q.revealedFirst && (
                    <p className="mb-2 text-xs font-semibold text-primary">提示: 首句是「{q.correct[0]}」</p>
                )}
                <ol className="mx-auto mb-4 max-w-md space-y-1 text-left">
                    {picked.map((t, i) => (
                        <li key={i} className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-1.5 text-sm">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{i + 1}</span>
                            {t}
                        </li>
                    ))}
                </ol>
                <div className="grid gap-2">
                    {q.shown.map((t) => {
                        const used = picked.includes(t);
                        return (
                            <button key={t} disabled={used || lockedRef.current}
                                onClick={() => {
                                    if (picked.length >= q.shown.length) return;
                                    const next = [...picked, t];
                                    setPicked(next);
                                    onTick();
                                    /* 修复: 原先选满 4 句会 200ms 后自动提交, 玩家没点按钮就被判分并跳题;
                                       现在一律等玩家点「提交判定」(按钮在选满后才可用)。 */
                                }}
                                className={cn("rounded-xl border p-3 text-sm font-semibold transition",
                                    used ? "border-border/40 bg-muted/30 text-muted-foreground/30" : "border-border bg-card hover:border-primary/60 hover:bg-muted/60")}>
                                {t}
                            </button>
                        );
                    })}
                </div>
                <div className="mt-4 flex justify-center gap-2">
                    <Button size="sm" variant="outline" disabled={picked.length === 0 || lockedRef.current}
                        onClick={() => { setPicked([]); onTick(); }}>
                        重置
                    </Button>
                    <Button size="sm" disabled={!full || lockedRef.current} onClick={() => onSubmit(picked, q.correct.join(""))}>提交判定</Button>
                </div>
            </div>
        );
    }

    // flower
    return (
        <div className="rounded-2xl border bg-card p-5 text-center shadow-sm">
            <p className="text-sm font-semibold">
                每句都缺了一个字——点选出缺的字恰为<strong className="mx-1 text-xl text-primary">「{q.char}」</strong>的句子(可多选)
            </p>
            <p className="mb-3 text-xs text-muted-foreground">凭记忆判断:缺的字不一定是令字,想不起原句就别勾</p>
            <div className="grid gap-2">
                {q.sentences.map((t, i) => {
                    const off = q.disabled.includes(i);
                    return (
                        <button key={i} disabled={off || lockedRef.current}
                            onClick={() => {
                                const next = new Set(selected);
                                if (next.has(i)) next.delete(i); else next.add(i);
                                setSelected(next);
                                onTick();
                            }}
                            className={cn("rounded-xl border p-3 text-left text-sm font-semibold transition",
                                off ? "border-border/40 bg-muted/20 text-muted-foreground/30 line-through"
                                    : selected.has(i) ? "border-primary bg-primary/10 text-primary"
                                        : "border-border bg-card hover:border-primary/60 hover:bg-muted/60")}>
                            {t}
                        </button>
                    );
                })}
            </div>
            <Button size="sm" className="mt-4" disabled={selected.size === 0 || lockedRef.current}
                onClick={() => {
                    const answerText = q.hits.map((h, i) => (h ? q.fulls[i] : "")).filter(Boolean).join(" / ");
                    onSubmit([...selected], answerText);
                }}>
                提交判定({selected.size})
            </Button>
        </div>
    );
}
