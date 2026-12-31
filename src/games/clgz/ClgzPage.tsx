/*
 * 错了个字 · 游戏页 (/clgz)
 * ========================
 * 玩法: 局内选择科目(可单选/多选) → 随机抽取该科目范围内的字 →
 *       玩家在画框内手写该字(不经过键盘) → AI 手写识别判定对错(v1.1.4 起为唯一判定)。
 * 计分: 每字 1 分; AI 识别写对且可辨认得 1 分, 写错/难辨认不得分。
 * 榜单: 独立 API /clgz/api/rank, 排序 得分↓ → 用时↑ → 提交早者优先。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { FirstTimeGuide } from "@/platform/FirstTimeGuide";
import { randomSeed, rngFromSeed, seedFromUrl } from "@/shared/rng";
import { shanghaiDate, dailyRng } from "@/shared/daily";
import { recordPlay, boundName } from "@/shared/playerProfile";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CLGZ_SUBJECTS, charsOfSubjects, type ClgzChar } from "./chars";
import { HandwritingPad } from "./HandwritingPad";
import { CLGZ_ARTIFACTS } from "./artifacts";
import {
    buildPayload, buildSample, deviceFromPointer, readContribPref, readCreditPref,
    writeContribPref, writeCreditPref, writerId,
    CONTRIB_MAX_SAMPLES, type ContribPref, type RawStroke, type SampleKind, type StrokeSample,
} from "./contribution";
import { judgeWithAiVariants as judgeWithAiApi } from "@/games/clgz/clgzAi";
import { ClgzRules } from "./ClgzRules";
import { detectPlatform } from "@/shared/platform";
import { NameConfirmDialog, validateNickname } from "@/platform/NameConfirmDialog";
import { RankPartToggle, readSkipRank, storeSkipRank } from "@/platform/RankPartToggle";
import { NameEntryDialog, storedIdentity } from "@/platform/NameEntryDialog";
import { HLGX_Audio } from "@/shared/audio";
import { fetchRankToken } from "@/lib/rankToken";
import { CLGZ_VERSION } from "./version";
import { LevelNav } from "@/platform/LevelNav";
import { IdBindHint } from "@/platform/IdBindHint";

const ROUNDS = 8;      // 每局题数
const PAD_SIZE = 280;  // 手写板逻辑尺寸(归一化笔迹坐标时用, 必须与 HandwritingPad 的 size 一致)
const NAME_KEY = "hlgx_name";   // 平台昵称(与化了个学/英了个语共享)

interface ResultInfo {
    score: number;
    time: number;
    skipped?: boolean;   // 未填昵称或选择不参与排行, 成绩未上传
    surpassed: number | null;
    failed: boolean;
    failMsg?: string;
}

export function ClgzPage() {
    /* v1.4.2 单科版: 学科子页用 /clgz?subject=xxx 进入, 该科目预选且锁定(不可多选) */
    const [searchParams] = useSearchParams();
    const lockedSubject = (() => {
        const k = searchParams.get("subject");
        return k && CLGZ_SUBJECTS.some((s) => s.key === k) ? k : null;
    })();
    const lockedLabel = CLGZ_SUBJECTS.find((s) => s.key === lockedSubject)?.label ?? "";
    /* 单科版从学科子页进来 → 「上一级」回该学科; 多选版没有明确父级, 只留大厅 */
    const PARENT_OF: Record<string, string> = {
        chinese: "/subject/chinese", math: "/subject/math", phys: "/subject/physics",
        chem: "/subject/chemistry", bio: "/subject/biology", hist: "/subject/history", geo: "/subject/geography",
    };
    const parentPath = lockedSubject ? PARENT_OF[lockedSubject] : undefined;
    const [subjects, setSubjects] = useState<string[]>(() => (lockedSubject ? [lockedSubject] : ["chem"]));
    const [phase, setPhase] = useState<"select" | "play" | "result">("select");
    const [name, setName] = useState(() => localStorage.getItem(NAME_KEY)?.trim() || "");   // 当前生效昵称
    const [nameDraft, setNameDraft] = useState(() => localStorage.getItem(NAME_KEY)?.trim() || "");   // 输入框编辑值(未确认)
    const [nameTip, setNameTip] = useState("");
    const [nameConfirmOpen, setNameConfirmOpen] = useState(false);
    /* 排行榜参与(v2.6.1): 有昵称 且 未勾选跳过(hlgx_skip_rank) 才上榜 */
    const [skipRank, setSkipRank] = useState(() => readSkipRank());
    const rankActive = !!name.trim() && !skipRank;
    /* 首次进入昵称弹窗(v1.0.8): 本机从未填过昵称且未勾选不参与时弹出; 关闭后仍在选题屏(错了个字需要先选科目) */
    const navigate = useNavigate();
    const [entryOpen, setEntryOpen] = useState(() => !storedIdentity());
    const confirmEntry = (n: string, skip: boolean) => {
        if (n) {
            setName(n);
            setNameDraft(n);
            try { localStorage.setItem(NAME_KEY, n); } catch { /* 隐私模式忽略 */ }
        }
        setSkipRank(skip);
        storeSkipRank(skip);
        setEntryOpen(false);
    };
    const [queue, setQueue] = useState<ClgzChar[]>([]);
    /* v2.10.0: 每日一关 ?daily=1 用日期种子; 普通模式 ?seed= 复现(只用于本页第一局) */
    const _q = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    const isDaily = _q.get("daily") === "1";
    const dailyDate = shanghaiDate();
    const urlSeedRef = useRef(seedFromUrl(window.location.search));
    const seedRef = useRef("");
    const [idx, setIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [wrong, setWrong] = useState<string[]>([]);
    /* v1.4.6: 一次写对的题数(首提交即正确) —— 榜单第一排序键, 比总分更能区分水平 */
    const [perfect, setPerfect] = useState(0);
    const triesRef = useRef(0);        // 本题已提交判定的次数
    const [result, setResult] = useState<ResultInfo | null>(null);
    const [rulesOpen, setRulesOpen] = useState(false);
    const [muted, setMuted] = useState(HLGX_Audio.isMuted());
    const startAtRef = useRef(0);
    const submittedRef = useRef(false);
    const rankTokenRef = useRef("");   // v2.8.0: 一次性成绩提交凭证(开局申领, 提交时携带)
    const [elapsed, setElapsed] = useState(0);

    /* ---------- v1.4.0 手写笔迹自愿贡献(方案见 docs/clgz/clgz_handwriting_contribution.md) ----------
     * 红线: 默认不勾选; 只有玩家点「提交贡献」或此前显式选择「以后自动贡献」才会上传。
     * 上传内容仅归一化笔画点序列 + 目标字 + 题型 + 系统判定 + 识别文本 + 画布尺寸 + 设备类型 + 随机代号。 */
    const padStrokesRef = useRef<RawStroke[]>([]);   // 当前题的最新笔迹(手写板回调)
    const pointerTypeRef = useRef("");               // 当前题首次落笔的指针类型(mouse/touch/pen)
    const samplesRef = useRef<StrokeSample[]>([]);   // 本局已采集样本
    const uploadedRef = useRef(false);               // 本局是否已上报(防重复)
    const [contribPref, setContribPref] = useState<ContribPref | null>(() => readContribPref());
    /* v1.4.1 贡献方式是「并列互斥」而非递进:
       none = 不贡献(默认) / anon = 匿名贡献 / credit = 实名贡献(昵称进特别鸣谢)。
       勾任一选项即选中该方式, 都不勾就是不上传; 不存在「先匿名才能实名」。 */
    const [contribChoice, setContribChoice] = useState<"none" | "anon" | "credit">("none");
    const [creditPref, setCreditPref] = useState(() => readCreditPref());   // 自动贡献时的署名偏好(长期选择)
    const [contribState, setContribState] = useState<"idle" | "sending" | "done" | "fail">("idle");
    const [contribMsg, setContribMsg] = useState("");

    const cur = queue[idx];

    /** 题型标签(仅用于样本分类, 不参与判定) */
    const sampleKindOf = (c: ClgzChar): SampleKind =>
        c.from ? "poem" : CLGZ_ARTIFACTS[c.word] ? "artifact" : "word";

    /** 上报本局笔迹样本(失败静默, 绝不影响成绩与后续操作) */
    const sendContribution = async (credit: boolean) => {
        const samples = samplesRef.current;
        if (samples.length === 0) return;
        setContribState("sending");
        setContribMsg("");
        try {
            const res = await fetch("/clgz/api/strokes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(buildPayload({
                    writer: writerId(),
                    device: deviceFromPointer(pointerTypeRef.current),
                    credit,
                    name,
                    samples,
                })),
            });
            const d = (await res.json().catch(() => ({}))) as { ok?: boolean; n?: number };
            if (res.ok && d.ok) {
                setContribState("done");
                setContribMsg(`已贡献 ${d.n ?? samples.length} 条手写笔迹,谢谢!`);
            } else {
                setContribState("fail");
                setContribMsg("贡献未成功,不影响本局成绩");
            }
        } catch {
            setContribState("fail");
            setContribMsg("网络异常,贡献未成功(不影响本局成绩)");
        }
    };

    /* 此前选过「以后自动贡献」→ 结算时自动上报一次(不弹 UI) */
    useEffect(() => {
        if (phase !== "result" || contribPref !== "always" || uploadedRef.current) return;
        if (samplesRef.current.length === 0) return;
        uploadedRef.current = true;
        void sendContribution(creditPref);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase, contribPref]);

    // 抽取 ROUNDS 个字(打乱顺序) —— v2.10.0 种子化: 每日一关用日期种子, 普通模式用 ?seed= 或随机种子
    const startGame = () => {
        const pool = charsOfSubjects(subjects);
        if (pool.length === 0) return;
        const s = urlSeedRef.current || randomSeed();
        urlSeedRef.current = "";
        seedRef.current = s;
        const rng = isDaily ? dailyRng(dailyDate, "clgz") : rngFromSeed("clgz:" + s);
        const shuffled = [...pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        setQueue(shuffled.slice(0, Math.min(ROUNDS, shuffled.length)));
        setIdx(0);
        setScore(0);
        setPerfect(0);
        triesRef.current = 0;
        setWrong([]);
        setResult(null);
        submittedRef.current = false;
        /* v1.4.0: 清空上一局的笔迹样本与贡献状态 */
        samplesRef.current = [];
        padStrokesRef.current = [];
        pointerTypeRef.current = "";
        uploadedRef.current = false;
        setContribState("idle");
        setContribMsg("");
        setContribChoice("none");            // 每局默认不贡献, 需玩家当场勾选
        setCreditPref(readCreditPref());     // 署名偏好只在「自动贡献」模式下沿用
        startAtRef.current = Date.now();
        setElapsed(0);
        setPhase("play");
        // v2.8.0: 开局申领成绩提交凭证(失败不阻塞游戏, 提交时补领)
        rankTokenRef.current = "";
        void fetchRankToken("clgz", "all").then((t) => { if (t) rankTokenRef.current = t; });
    };

    // 计时
    useEffect(() => {
        if (phase !== "play") return;
        const t = setInterval(() => setElapsed(Math.ceil((Date.now() - startAtRef.current) / 1000)), 500);   // v1.4.3: 与化了个学统一为向上取整
        return () => clearInterval(t);
    }, [phase]);

    const next = (got: boolean) => {
        if (got) setScore((s) => s + 1);
        else setWrong((w) => [...w, cur.ch]);
        triesRef.current = 0;
        if (idx + 1 >= queue.length) finish();
        else setIdx((i) => i + 1);
    };

    /* v1.1.0 AI 手写识别 / v1.1.4 起为唯一判定: 提交的手写字图 → 腾讯 OCR 判定是否为目标字,
       不再有像素重合度比对。OCR 未配置/不可用时提示稍后再试, 不自动判分。 */
    const [aiChecking, setAiChecking] = useState(false);
    const [aiFeedback, setAiFeedback] = useState<string | null>(null);

    const judgeWithAi = (imageBase64: string, target: string, kind: SampleKind) => {
        const strokeSnapshot = padStrokesRef.current;   // v1.4.0: 先快照笔迹, 判定期内不被清空影响
        triesRef.current += 1;
        setAiChecking(true);
        setAiFeedback(null);
        void (async () => {
            const d = await judgeWithAiApi(imageBase64, target);
            setAiChecking(false);
            if (!d.ok) {
                // OCR 未配置/不可用 → 不自动判分(像素判定已移除), 提示重试或跳过
                setAiFeedback("AI 识别暂不可用,请重新书写后再试,或点「下一题」");
                return;
            }
            /* v1.4.5: 图形题同义读法 —— 图中长方体, 写「正/长/立(方体)」同样正确 */
            const altNames = (cur.word && CLGZ_ARTIFACTS[cur.word]?.alt) || [];
            const hitAlt = !!d.recognized && altNames.some((nm) => nm[0] === d.recognized![0]);
            /* v1.4.0 采集本条笔迹样本(判错样本最有价值: 其中混着 OCR 误判, 正是要修的目标) */
            const sample = buildSample({
                char: target,
                kind,
                recognized: d.recognized ?? "",
                sysJudge: d.isTarget || hitAlt ? "correct" : "wrong",
                size: PAD_SIZE,
                strokes: strokeSnapshot,
            });
            if (sample) samplesRef.current = [...samplesRef.current, sample].slice(-CONTRIB_MAX_SAMPLES);
            if (d.isTarget || hitAlt) {
                if (triesRef.current === 1) setPerfect((p) => p + 1);   // 第一次提交就写对
                HLGX_Audio.correct();
                setAiFeedback(`AI 识别为「${d.recognized || target}」——正确!`);
                setTimeout(() => next(true), 600);
            } else {
                HLGX_Audio.wrong();
                /* v1.3.2 修复答案泄露: 判错提示曾把目标字直接回显(「不是目标字「馏」」),
                   玩家据此可直接抄写通关; 图形题/古诗文题本就不展示答案, 提示里绝不能出现 target。
                   只回显 AI 实际识别到的字(玩家自己写的), 不给应写的字。 */
                /* v1.4.6: 第一次写错给一点提示 —— 只告诉名称共几个字, 不泄露答案 */
                const len = cur.word ? [...cur.word].length : 1;
                const hint = triesRef.current === 1 && len > 1 ? `（提示:这个名称共 ${len} 个字）` : "";
                setAiFeedback((d.recognized
                    ? `AI 识别你写的是「${d.recognized}」——不是本题要写的字,可擦除重写`
                    : "书写难以辨认,请写规范一些(可擦除重写)") + hint);
            }
        })();
    };

    const finish = async () => {
        const time = Math.max(1, Math.ceil((Date.now() - startAtRef.current) / 1000));   // v1.4.3: 向上取整(此前 floor 会少算不足 1 秒的部分)
        setElapsed(time);
        recordPlay("clgz", "all", score, time);
        setPhase("result");
        // v1.0.8 音效: 全对 → 通关音, 否则 → 失败音(错了个字无血量/胜负机制, 以是否全对判定)
        const finalScore = score;   // 分数已逐题累计, 无需再加
        if (finalScore >= queue.length) HLGX_Audio.win();
        else HLGX_Audio.lose();
        const nm = name.trim();
        if (!nm || skipRank) {
            setResult({ score: finalScore, time, skipped: true, surpassed: null, failed: false });
            return;
        }
        try {
            // v2.8.0: 携带开局申领的一次性凭证; 缺失时补领(如开局时离线)
            let token = rankTokenRef.current;
            if (!token) {
                token = await fetchRankToken("clgz", "all");
                rankTokenRef.current = token;
            }
            const res = await fetch("/clgz/api/rank", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode: "all",
                    name: nm,
                    score: finalScore,
                    perfect,
                    time,
                    version: CLGZ_VERSION,
                    platform: detectPlatform(),
                    token,
                }),
            });
            const d = await res.json().catch(() => null);
            setResult({
                score: finalScore, time,
                surpassed: res.ok && typeof d?.surpassed === "number" ? d.surpassed : null,
                failed: !res.ok,
                failMsg: !res.ok ? (d?.msg ?? `提交失败(HTTP ${res.status})`) : undefined,
            });
        } catch {
            setResult({ score: finalScore, time, surpassed: null, failed: true, failMsg: "网络异常,请检查网络后重试" });
        }
    };

    const total = useMemo(() => charsOfSubjects(subjects).length, [subjects]);

    /* 局内改昵称(v1.0.5): 输入框编辑(实时校验) → ✓ 二次确认弹窗 → 保存并重启本局 */
    const onNameDraftChange = (v: string) => {
        setNameDraft(v);
        setNameTip(validateNickname(v));
    };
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
        startGame();   // 重启本局(重新抽题)
    };

    /* 排行榜参与开关(v2.6.1): 二次确认后切换参与状态并重开本局(昵称保留) */
    const confirmRankPart = (participate: boolean) => {
        setSkipRank(!participate);
        storeSkipRank(!participate);
        startGame();   // 重启本局(重新抽题)
    };

    return (
        <div className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-8 pt-6 sm:pt-10">
            {/* 顶栏: 返回大厅 / 标题 / 静音(标题独占一行, 昵称/排行移到下方行, 移动端不再挤压成竖排 —— 与化了个学同构) */}
            <header className="mb-2 flex items-center gap-2">
                <LevelNav parent={parentPath} />
                <h1 className="flex-1 whitespace-nowrap text-center text-lg font-extrabold">错了个字</h1>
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
                </div>
            </header>
            {/* 昵称行: 输入 + 二次确认 + 排行参与开关 + 错误提示(独占一行, 窄屏自动换行) */}
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                {boundName() ? (
                    <span className="text-sm text-muted-foreground">昵称 <b className="text-foreground">{boundName()}</b> · 已绑定</span>
                ) : (
                    <div className="flex items-center gap-1">
                        <input
                            value={nameDraft}
                            maxLength={10}
                            placeholder="昵称"
                            onChange={(e) => onNameDraftChange(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") requestNameConfirm(); }}
                            className="w-24 rounded-lg border bg-card px-2 py-1 text-sm outline-none focus:border-primary"
                            aria-label="当前昵称,点击直接修改"
                            title="当前昵称,修改后需二次确认并重开本局"
                        />
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={requestNameConfirm} aria-label="确认修改昵称">✓</Button>
                    </div>
                )}
                <RankPartToggle active={rankActive} onConfirmedChange={confirmRankPart} />
                {nameTip && (
                    <span className="text-xs font-semibold text-destructive">{nameTip}</span>
                )}
            </div>

            {phase === "select" && (
                <div className="space-y-5">
                    <div className="rounded-2xl border bg-card p-5 shadow-sm">
                        <h2 className="mb-1 text-lg font-bold">{lockedSubject ? "本局科目" : "选择考察科目"}</h2>
                        <p className="mb-4 text-sm text-muted-foreground">
                            {lockedSubject
                                ? `当前为「${lockedLabel}」单科版,共 ${total} 字,每局随机抽 ${Math.min(ROUNDS, total)} 字。`
                                : `可单选或多选,所选科目共 ${total} 字,每局随机抽 ${Math.min(ROUNDS, total)} 字。`}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {CLGZ_SUBJECTS.map((s) => {
                                const on = subjects.includes(s.key);
                                if (lockedSubject && !on) return null;   // 单科版: 只显示锁定的那一科
                                return (
                                    <button
                                        key={s.key}
                                        disabled={!!lockedSubject}
                                        onClick={() => setSubjects((prev) => on ? prev.filter((k) => k !== s.key) : [...prev, s.key])}
                                        className={cn(
                                            "rounded-xl border p-3 text-left transition",
                                            lockedSubject ? "cursor-default" : "",
                                            on ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted/50",
                                        )}
                                    >
                                        <p className="font-semibold">{s.label}<span className="ml-2 text-xs font-normal text-muted-foreground">{s.chars.length} 字</span></p>
                                        <p className="mt-0.5 text-xs text-muted-foreground">{s.desc}</p>
                                    </button>
                                );
                            })}
                        </div>
                        <Button className="mt-5 w-full" size="lg" onClick={startGame} disabled={subjects.length === 0}>
                            开始手写({Math.min(ROUNDS, total)} 题)
                        </Button>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setRulesOpen(true)}>玩法介绍</Button>
                        <Button asChild variant="ghost" size="sm"><Link to="/hlgx/rank?game=clgz">查看排行榜</Link></Button>
                    </div>
                </div>
            )}

            {phase === "play" && cur && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-xl bg-muted/50 px-4 py-2 text-sm">
                        <span>第 {idx + 1} / {queue.length} 题</span>
                        <span>得分 {score}</span>
                        <span>⏱ {elapsed}s</span>
                    </div>
                    <div className="rounded-2xl border bg-card p-5 text-center shadow-sm">
                        {cur.from ? (
                            <>
                                <p className="text-xs text-muted-foreground">{cur.from} · 名句默写</p>
                                <p className="my-2 text-2xl font-semibold leading-relaxed tracking-wide">
                                    {cur.word.split(cur.ch).join("□")}
                                </p>
                                <p className="text-xs text-muted-foreground">在下方画框手写原文中缺失的字(写对且可辨认即得分)</p>
                            </>
                        ) : CLGZ_ARTIFACTS[cur.word] ? (
                            <>
                                <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-xl border bg-background text-foreground">
                                    {CLGZ_ARTIFACTS[cur.word].node}
                                </div>
                                <p className="mt-2 text-sm font-semibold">
                                    看图,写出图中{CLGZ_ARTIFACTS[cur.word].tip}的第 {cur.word.indexOf(cur.ch) + 1} 个字
                                </p>
                                <p className="text-xs text-muted-foreground">不展示名称,凭记忆书写;写对且可辨认即得分</p>
                            </>
                        ) : (
                            <>
                                <p className="text-sm text-muted-foreground">请写出「{cur.word}」中的这个字</p>
                                <p className="my-2 text-6xl font-bold tracking-widest text-primary">{cur.ch}</p>
                                <p className="text-xs text-muted-foreground">在下方画框内手写,AI 会识别你写的字</p>
                            </>
                        )}
                    </div>
                    {/* key=idx 强制重挂载: 切换下一题时自动清空画布(与在下雨共同更新) */}
                    <HandwritingPad key={idx} target={cur.ch} size={PAD_SIZE}
                        hintText={cur.from ? "手写原文中缺失的字" : CLGZ_ARTIFACTS[cur.word] ? "看图,凭记忆书写对应的字" : undefined}
                        onStrokesChange={(s) => { padStrokesRef.current = s; }}
                        onPointerType={(t) => { pointerTypeRef.current = t; }}
                        onImage={(b64) => void judgeWithAi(b64, cur.ch, sampleKindOf(cur))}
                            onSkip={() => { setAiFeedback(null); next(false); }} />
                    {aiChecking && (
                        <p className="text-center text-xs font-semibold text-muted-foreground" role="status">AI 识别中…</p>
                    )}
                    {aiFeedback && (
                        <p className={cn("text-center text-xs font-semibold", aiFeedback.includes("正确") ? "text-success" : "text-destructive")}>
                            {aiFeedback}
                        </p>
                    )}
                    <Button variant="outline" className="w-full" onClick={() => { HLGX_Audio.wrong(); next(false); }}>
                        认不出/写不出,下一题
                    </Button>
                </div>
            )}

            {phase === "result" && result && (
                <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
                    <p className="text-lg font-bold">本局完成</p>
                    <p className="mt-2 text-3xl font-extrabold text-primary">{result.score} / {queue.length} 题</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        用时 {result.time}s · 手写正确 {result.score} 字
                        <span className="ml-1 font-semibold text-primary">· 一次写对 {perfect} 题</span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">榜单先比「一次写对」, 再比总数, 最后比用时</p>
                    {wrong.length > 0 && (
                        <div className="mx-auto mt-3 max-w-sm rounded-lg bg-muted/40 p-3 text-left">
                            <p className="text-xs font-semibold text-muted-foreground">写错/未写出的字:</p>
                            <p className="mt-1 text-sm">{wrong.map((w) => `「${w}」`).join(" ")}</p>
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
                    {/* v1.4.0 手写笔迹自愿贡献: 默认不勾选, 不勾 = 不上传; 只在本局确有笔迹时出现 */}
                    {samplesRef.current.length > 0 && (
                        <div className="mx-auto mt-4 max-w-sm rounded-xl border border-dashed bg-muted/30 p-3 text-left">
                            {contribState === "done" ? (
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    {contribMsg}
                                    {contribPref === null && (
                                        <button type="button" className="ml-1 underline"
                                            onClick={() => { writeContribPref("always"); setContribPref("always"); }}>
                                            以后自动贡献
                                        </button>
                                    )}
                                </p>
                            ) : contribPref === "always" ? (
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    {contribState === "fail" ? contribMsg : `正在${creditPref ? "以昵称署名" : "匿名"}贡献本局笔迹…`}
                                    <button type="button" className="ml-1 underline"
                                        onClick={() => { writeContribPref(null); setContribPref(null); setContribState("idle"); setContribMsg(""); }}>
                                        取消以后自动贡献
                                    </button>
                                </p>
                            ) : contribPref === "never" ? (
                                <p className="text-xs text-muted-foreground">
                                    你已选择不再贡献手写笔迹。
                                    <button type="button" className="ml-1 underline"
                                        onClick={() => { writeContribPref(null); setContribPref(null); }}>
                                        恢复贡献
                                    </button>
                                </p>
                            ) : (
                                <>
                                    <p className="text-xs font-semibold">帮我们把手写识别做得更准?</p>

                                    {/* 两个并列选项(互斥, 可都不选): 匿名 / 实名 */}
                                    <label className="mt-2 flex cursor-pointer items-start gap-2 rounded-lg px-1 py-1 text-xs leading-relaxed hover:bg-muted/60">
                                        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0"
                                            checked={contribChoice === "anon"}
                                            onChange={(e) => setContribChoice(e.target.checked ? "anon" : "none")} />
                                        <span>
                                            <b>匿名贡献</b>本局 {samplesRef.current.length} 条手写笔迹
                                            <span className="mt-0.5 block text-[11px] font-normal leading-snug text-muted-foreground">
                                                不记录昵称,以随机代号归档
                                            </span>
                                        </span>
                                    </label>

                                    <label className={cn(
                                        "mt-1 flex items-start gap-2 rounded-lg px-1 py-1 text-xs leading-relaxed",
                                        name.trim() ? "cursor-pointer hover:bg-muted/60" : "opacity-50",
                                    )}>
                                        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0"
                                            checked={contribChoice === "credit"} disabled={!name.trim()}
                                            onChange={(e) => setContribChoice(e.target.checked ? "credit" : "none")} />
                                        <span>
                                            <b>实名贡献</b>{name.trim() ? `,以「${name.trim()}」进入「特别鸣谢」` : "(先填写昵称才能实名)"}
                                            <span className="mt-0.5 block text-[11px] font-normal leading-snug text-muted-foreground">
                                                笔迹同上,额外记录昵称用于鸣谢榜展示
                                            </span>
                                        </span>
                                    </label>

                                    <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                                        两种方式都只上传你写的笔画轨迹(坐标点),不包含 IP、设备信息或时间;不选也能正常游戏与上榜。
                                    </p>

                                    <div className="mt-3 flex flex-wrap items-center gap-2">
                                        <Button size="sm" disabled={contribChoice === "none" || contribState === "sending"}
                                            onClick={() => {
                                                const credit = contribChoice === "credit";
                                                writeCreditPref(credit);
                                                setCreditPref(credit);
                                                void sendContribution(credit);
                                            }}>
                                            {contribState === "sending" ? "提交中…" : "提交贡献"}
                                        </Button>
                                        <button type="button" className="text-[11px] text-muted-foreground underline"
                                            onClick={() => {
                                                const credit = contribChoice === "credit";
                                                const p: ContribPref = contribChoice === "none" ? "never" : "always";
                                                writeCreditPref(credit);
                                                setCreditPref(credit);
                                                if (contribChoice !== "none" && contribState === "idle") void sendContribution(credit);
                                                writeContribPref(p);
                                                setContribPref(p);
                                            }}>
                                            以后不再询问
                                        </button>
                                        {contribMsg && <span className="text-[11px] text-muted-foreground">{contribMsg}</span>}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                    <IdBindHint />
                    <div className="mt-5 flex justify-center gap-2">
                        <Button asChild variant="outline"><Link to="/hlgx/rank?game=clgz">查看排行榜</Link></Button>
                        <Button variant="secondary" onClick={() => setPhase("select")}>更换昵称,重新开始</Button>
                        <Button onClick={() => startGame()}>再来一局</Button>
                    </div>
                </div>
            )}

            <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
                <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>玩法介绍</DialogTitle>
                        <DialogDescription>三分钟看懂怎么玩,新手不迷路</DialogDescription>
                    </DialogHeader>
                    <ClgzRules />
                </DialogContent>
            </Dialog>

            {/* 改名二次确认(确认后保存并重开本局) */}
            <FirstTimeGuide
                game="clgz"
                title="错了个字 · 新手引导"
                rule="看题目在画框里手写要求的字, AI 识别判定。"
                points={[
                    "写对且能辨认就得分, 写错会告诉你 AI 认成了什么",
                    "第一次写错会提示这个名称一共几个字; 写不出来可以点「跳过本题」",
                    "一局 8 题, 用时越短排名越靠前",
                ]}
            />

            <NameConfirmDialog
                open={nameConfirmOpen}
                pending={nameDraft}
                current={name}
                onOpenChange={setNameConfirmOpen}
                onConfirm={confirmName}
            />

            {/* 首次进入昵称弹窗(✕/返回大厅 = 放弃进入; 确认后回到选题屏) */}
            <NameEntryDialog
                open={entryOpen}
                gameName="错了个字"
                onDismiss={() => navigate("/")}
                onConfirm={confirmEntry}
            />

            <footer className="mt-8 text-center text-xs text-muted-foreground">错了个字 · {CLGZ_VERSION}(仅供个人娱乐)</footer>
        </div>
    );
}
