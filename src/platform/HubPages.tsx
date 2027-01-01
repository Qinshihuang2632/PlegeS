import { games } from "@/games/campus/catalog";
import { Link } from "react-router";
import { LevelNav } from "./LevelNav";
/*
 * p了个s · 主界面四个导航功能的子页面(v2.9.11)
 * ================================================
 * 原本是主界面的三个弹窗(玩法介绍 / 建议反馈 / 特别鸣谢), 现统一改为独立子页面,
 * 与「排行榜」并列为四个导航按钮。
 */
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GameRules } from "@/shared/GameRules";
import { YlgyRules } from "@/games/ylgy/YlgyRules";
import { LlgsRules } from "@/games/llgs/LlgsRules";
import { ClgzRules } from "@/games/clgz/ClgzRules";
import { MlgxRules } from "@/games/mlgx/MlgxRules";
import { FlglRules } from "@/games/flgl/FlglRules";
import { PlgpRules } from "@/games/plgp/PlgpRules";
import { validateNickname } from "./NameConfirmDialog";
import { PLATFORM_VERSION } from "@/version";

/** 子页面外壳: 标题 + 返回 + 版本页脚 */
function Shell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
    return (
        <div className="platform-view mx-auto min-h-dvh w-full max-w-2xl px-4 pb-10 pt-6">
            <header className="mb-5 flex items-center gap-3">
                <LevelNav />
                <h1 className="text-xl font-bold">{title}</h1>
            </header>
            <p className="mb-4 text-sm text-muted-foreground">{sub}</p>
            {children}
            <footer className="mt-8 text-center text-xs text-muted-foreground">
                p了个s · 平台 {PLATFORM_VERSION}(仅供个人娱乐)
            </footer>
        </div>
    );
}

/* ---------------- 玩法介绍 ---------------- */

const RULES_TABS = [
    { key: "hlgx", label: "化了个学" },
    { key: "ylgy", label: "英了个语" },
    { key: "clgz", label: "错了个字" },
    { key: "flgl", label: "分了个类" },
    { key: "plgp", label: "配了个平" },
    { key: "llgs", label: "历了个史" },
    { key: "mlgx", label: "默了个写" },
] as const;

type RulesTab = (typeof RULES_TABS)[number]["key"];

export function RulesPage() {
    const [tab, setTab] = useState<RulesTab>("hlgx");
    return (
        <Shell title="玩法介绍" sub="选择游戏，查看玩法和计分规则。">
            <div className="game-picker mb-3">
                {RULES_TABS.map(({ key, label }) => (
                    <button
                        key={key} aria-pressed={tab === key}
                        onClick={() => setTab(key)}
                        className={cn(
                            "flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold transition",
                            tab === key ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground",
                        )}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <div className="rounded-2xl border bg-card p-5 shadow-sm">
                {tab === "hlgx" ? <GameRules />
                    : tab === "ylgy" ? <YlgyRules />
                        : tab === "flgl" ? <FlglRules />
                            : tab === "plgp" ? <PlgpRules />
                                : tab === "llgs" ? <LlgsRules />
                                    : tab === "mlgx" ? <MlgxRules />
                                        : <ClgzRules />}
            </div>
            <h2 className="mt-6 text-lg font-bold">课间十分钟</h2>
            {games.map(g=><details className="entry-help" key={g.id}>
                <summary>{g.name}</summary><p>{g.rules}</p>
                <Link to={"/campus/"+g.id} reloadDocument={/MicroMessenger/i.test(navigator.userAgent)} className="underline">去玩</Link>
            </details>)}
        </Shell>
    );
}

/* ---------------- 建议反馈 ---------------- */

export function FeedbackPage() {
    const [fbName, setFbName] = useState(() => localStorage.getItem("hlgx_name")?.trim() || "");
    const [fbContent, setFbContent] = useState("");
    const [fbCredit, setFbCredit] = useState(true);
    const [fbTip, setFbTip] = useState("");
    const [fbSending, setFbSending] = useState(false);
    const [fbOk, setFbOk] = useState(false);

    const submit = async () => {
        const tip = validateNickname(fbName);
        if (tip) { setFbTip(tip); return; }
        if (!fbContent.trim()) { setFbTip("请填写反馈内容"); return; }
        if ([...fbContent.trim()].length > 500) { setFbTip("反馈内容不能超过 500 个字"); return; }
        if (/[<>]/.test(fbContent)) { setFbTip("反馈内容不能包含 < > 字符"); return; }
        setFbSending(true);
        setFbTip("");
        try {
            const res = await fetch("/api/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: fbName.trim(), content: fbContent.trim(), credit: fbCredit }),
            });
            const d = await res.json().catch(() => null);
            if (res.ok && d?.ok) {
                localStorage.setItem("hlgx_name", fbName.trim());
                setFbOk(true);
            } else {
                setFbTip(d?.msg ?? `提交失败(HTTP ${res.status})`);
            }
        } catch {
            setFbTip("网络异常,请检查网络后重试");
        } finally {
            setFbSending(false);
        }
    };

    return (
        <Shell title="建议反馈" sub="遇到问题时，写下游戏名和刚才的操作，方便我们复现。">
            {fbOk ? (
                <div className="rounded-2xl border bg-card p-8 text-center shadow-sm">
                    <p className="font-semibold text-success">反馈已提交,感谢你的建议!</p>
                    <Button className="mt-4" onClick={() => { setFbOk(false); setFbContent(""); setFbCredit(true); }}>再写一条</Button>
                </div>
            ) : (
                <div className="space-y-3 rounded-2xl border bg-card p-5 shadow-sm">
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted-foreground">昵称(≤10 字)</label>
                        <Input value={fbName} maxLength={10} placeholder="你的昵称" onChange={(e) => setFbName(e.target.value)} />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted-foreground">反馈内容(≤500 字)</label>
                        <textarea
                            value={fbContent}
                            maxLength={500}
                            rows={5}
                            placeholder="想说什么都可以:玩法建议、bug 反馈、期望的新游戏……"
                            onChange={(e) => setFbContent(e.target.value)}
                            className="w-full resize-none rounded-lg border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted-foreground">
                            若建议被采纳,在对应版本更新后你是否愿意以现在的昵称进入特别鸣谢榜?
                        </label>
                        <div className="flex gap-1 rounded-full bg-muted p-1">
                            {([{ v: true, label: "愿意" }, { v: false, label: "不愿意" }] as const).map(({ v, label }) => (
                                <button
                                    key={label}
                                    type="button"
                                    onClick={() => setFbCredit(v)}
                                    className={cn(
                                        "flex-1 rounded-full px-3 py-1.5 text-sm font-semibold transition",
                                        fbCredit === v ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground",
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    {fbTip && <p className="text-xs font-semibold text-destructive">{fbTip}</p>}
                    <Button className="w-full" size="lg" onClick={() => void submit()} disabled={fbSending}>
                        {fbSending ? "提交中…" : "提交反馈"}
                    </Button>
                    <div className="space-y-1.5">
                        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                            提交即表示知悉:反馈仅用于改进游戏,请勿提交空白、灌水或与游戏无关的无效反馈。
                        </p>
                        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                            如需提供截图 / 录屏等附件反馈,请添加微信 PS_20080428xiao,并注明你的昵称与反馈内容。
                        </p>
                    </div>
                </div>
            )}
        </Shell>
    );
}

/* ---------------- 特别鸣谢 ---------------- */

const THANKS: { name: string; detail: string; since: string }[] = [
    /* v2.9.26: 按「首次上榜时间」从早到晚排序(since 字段); 新贡献者追加到末尾, 不要按贡献大小穿插 */
    { name: "在下雨", since: "2026-08-09", detail: "化了个学 v2.0.0-cloudflare~v2.1.2(云端迁移 / 工程化重构 / 安全处置);英了个语 v1.1.0~v1.4.0(算法重构优化);错了个字 v1.0.1、v1.0.2(识别算法与判定修复);分了个类 v1.1.1、配了个平 v1.0.1(排行榜会话令牌);英了个语 v1.6.0(AI 单词检测);平台 v2.12.0(大厅与七款游戏 UI 焕新、2027 跨年短片制作);平台 v2.13.0(课间十分钟五款小游戏、好友接力与微信分享)" },
    { name: "Skjusty", since: "2026-08-10", detail: "化了个学 v2.1.5(多类别消除)、v2.1.8(移动端棋盘放大)" },
    { name: "安比", since: "2026-08-10", detail: "化了个学 v2.1.6(玩法介绍完善)、v2.1.7(数据安全修复);英了个语 v1.6.0(AI 单词检测)" },
    { name: "壹棵小玖菜", since: "2026-08-10", detail: "化了个学 v2.1.8(题库修正);默了个写 v1.2.0(理解性默写提法纠正 + 题库扩充建议)" },
    { name: "绝艺如君", since: "2026-08-10", detail: "化了个学 v2.1.6(玩法介绍完善)" },
    { name: "鹜秋", since: "2026-08-11", detail: "化了个学 v2.1.9、v2.2.1(屏蔽词名录扩充)" },
    { name: "鼠鼠鼠了", since: "2026-08-11", detail: "化了个学 v2.1.9(混合物类别)、v2.2.2(挑战难度布局);英了个语 v1.0.0(单词数独上线)" },
    { name: "楠鸢", since: "2026-08-29", detail: "化了个学 v2.3.13(物质库扩容至 296 种);分了个类 v1.1.7(出牌间隔与传送带容量调整)" },
    { name: "Ttik", since: "2026-08-30", detail: "英了个语 v1.6.0(AI 单词检测)" },
    { name: "wcx", since: "2026-08-30", detail: "历了个史 v1.0.0(时间轴排序上线)" },
    { name: "小潘", since: "2026-09-05", detail: "化了个学 v2.3.14(卡面字体可读性优化)" },
    { name: "羊毛不是柠檬", since: "2026-12-11", detail: "默了个写 v1.2.4(发现「打开即开局、首局成绩必定提交失败」的计时问题)" },
    { name: "槐序.", since: "2026-12-11", detail: "历了个史 v1.3.5、v1.3.6(发现最低用时阈值过低, 真实 5 秒通关被误判为「用时过短」;此后连续刷新纪录至 2.6 秒, 推动阈值由 3.0 下调到 1.5);平台 v2.9.18(发现连续开局时限频过低、开局凭证取不到导致成绩提交失败)" },
    { name: "Null", since: "2026-12-12", detail: "错了个字 v1.4.5(建议「写不出时可以跳过本题」——此前判定不通过只能反复重写, 会卡死在一道题上)" },
    { name: "明天见", since: "2026-12-12", detail: "错词斩 v0.1(游戏构想: 切水果式英文拼写辨析——正确拼写可切、错拼与形近词作炸弹, 已立项开发)" },
];

export function ThanksPage() {
    const [contrib, setContrib] = useState<{ named: { name: string; n: number }[]; anon: number } | null>(null);

    useEffect(() => {
        let alive = true;
        void (async () => {
            try {
                const res = await fetch("/clgz/api/strokes");
                const d = (await res.json()) as { ok?: boolean; named?: { name: string; n: number }[]; anon?: number };
                if (alive && d?.ok) setContrib({ named: d.named ?? [], anon: Number(d.anon) || 0 });
            } catch {
                /* 网络异常: 静默略过 */
            }
        })();
        return () => { alive = false; };
    }, []);

    return (
        <Shell title="特别鸣谢" sub="感谢以下成员在各游戏版本中的建议与操作帮助(标注对应游戏与版本);下方另列自愿贡献手写笔迹的玩家">
            <ul className="space-y-1.5">
                {[...THANKS].sort((a, b) => a.since.localeCompare(b.since)).map((t) => (
                    <li key={t.name} className="rounded-lg bg-muted/40 px-3 py-1.5">
                        <span className="font-semibold">@{t.name}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{t.detail}</span>
                    </li>
                ))}
            </ul>

            {contrib && (contrib.named.length > 0 || contrib.anon > 0) && (
                <div className="mt-3 rounded-xl border border-dashed p-3">
                    <p className="text-xs font-semibold">手写笔迹贡献 · 错了个字</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                        感谢以下玩家在结算页自愿贡献手写笔迹,帮助把手写识别做得更准。
                    </p>
                    <ul className="mt-2 space-y-1">
                        {contrib.named.map((e) => (
                            <li key={e.name} className="text-xs">
                                <span className="font-semibold">@{e.name}</span>
                                <span className="text-muted-foreground"> 贡献了 {e.n} 张手写图片</span>
                            </li>
                        ))}
                        {contrib.anon > 0 && (
                            <li className="text-xs text-muted-foreground">感谢匿名玩家贡献了 {contrib.anon} 张手写图片</li>
                        )}
                    </ul>
                </div>
            )}
        </Shell>
    );
}
