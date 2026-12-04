/*
 * p了个s · 高考知识游戏合集主界面(v2.3.5)
 * 卡片入口 + 玩法介绍弹窗(✕ 关闭)+ 版本页脚
 * 第一款游戏「化了个学」为高考化学主题; 合集定位为高考知识, 不限于化学
 */
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GameRules } from "./GameRules";
import { YlgyRules } from "@/game2/YlgyRules";
import { LlgsRules } from "@/game7/LlgsRules";
import { ClgzRules } from "@/game3/ClgzRules";
import { MlgxRules } from "@/game6/MlgxRules";
import { FlglRules } from "@/game4/FlglRules";
import { PlgpRules } from "@/game5/PlgpRules";
import { validateNickname } from "./NameConfirmDialog";
import { PLATFORM_VERSION } from "@/version";
import { UPDATE_ID, UPDATE_ITEMS, UPDATE_SEEN_KEY } from "@/game/updateNotice";

export function HubPage() {
    const [rulesOpen, setRulesOpen] = useState(false);
    /* 更新日志弹窗(v2.9.3): UPDATE_ID(平台+各游戏版本拼接)变化则弹一次, 关闭后 localStorage 记忆不再弹 */
    const [updateOpen, setUpdateOpen] = useState(() => {
        try { return localStorage.getItem(UPDATE_SEEN_KEY) !== UPDATE_ID; } catch { return true; }
    });
    const closeUpdate = () => {
        try { localStorage.setItem(UPDATE_SEEN_KEY, UPDATE_ID); } catch { /* 隐私模式忽略 */ }
        setUpdateOpen(false);
    };
    const [thanksOpen, setThanksOpen] = useState(false);
    /* v1.4.0: 特别鸣谢新增「手写笔迹贡献」(错了个字结算页玩家自愿勾选后提交, 只显示昵称与张数) */
    const [contribThanks, setContribThanks] = useState<{ named: { name: string; n: number }[]; anon: number } | null>(null);
    const [rulesTab, setRulesTab] = useState<"hlgx" | "ylgy" | "clgz" | "flgl" | "plgp" | "llgs" | "mlgx">("hlgx");   // 玩法介绍: 六游戏子页(错了个字维护中仍保留)
    const [feedbackOpen, setFeedbackOpen] = useState(false);
    const [fbName, setFbName] = useState(() => localStorage.getItem("hlgx_name")?.trim() || "");
    const [fbContent, setFbContent] = useState("");
    const [fbCredit, setFbCredit] = useState(true);   // v2.5.5: 鸣谢意愿(建议被采纳后是否愿以当前昵称进入特别鸣谢)
    const [fbTip, setFbTip] = useState("");
    const [fbSending, setFbSending] = useState(false);
    const [fbOk, setFbOk] = useState(false);

    /* v1.4.0: 打开鸣谢弹窗时拉取「手写笔迹贡献」汇总; 拿不到就整块不显示, 不影响原有鸣谢名单 */
    useEffect(() => {
        if (!thanksOpen || contribThanks) return;
        let alive = true;
        void (async () => {
            try {
                const res = await fetch("/clgz/api/strokes");
                const d = (await res.json()) as { ok?: boolean; named?: { name: string; n: number }[]; anon?: number };
                if (alive && d?.ok) setContribThanks({ named: d.named ?? [], anon: Number(d.anon) || 0 });
            } catch {
                /* 网络异常: 静默略过 */
            }
        })();
        return () => { alive = false; };
    }, [thanksOpen, contribThanks]);

    /* 提交建议反馈(v2.5.4): 昵称 + 内容, 违禁词校验, 60s/IP 限频由后端强制
       (v2.5.5: 附带鸣谢意愿 credit, 与内容一并提交供后台查看) */
    const submitFeedback = async () => {
        const tip = validateNickname(fbName);
        if (tip) { setFbTip(tip); return; }
        if (!fbContent.trim()) { setFbTip("请填写反馈内容"); return; }
        if ([...fbContent.trim()].length > 500) { setFbTip("反馈内容不能超过 500 个字"); return; }
        // v2.8.0: 与服务端同口径, 本地先行拦截(防存储型 XSS 特征字符)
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
    const closeFeedback = () => {
        setFeedbackOpen(false);
        setFbOk(false);
        setFbTip("");
        setFbContent("");
        setFbCredit(true);
    };

    return (
        <div className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-8 pt-6 sm:pt-10">
            <header className="mb-8 text-center">
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">p了个s</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    高考知识主题小游戏合集 · 寓教于乐
                </p>
            </header>

            <main className="grid gap-4 sm:grid-cols-3">
                {/* 可玩小游戏 */}
                <Link
                    to="/hlgx/hua"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>化</div>
                    <h2 className="text-lg font-bold">化了个学</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        消除同类物质,玩法类似「羊了个羊」。物质库 296 种,简单 / 标准 / 困难 / 挑战四档布局,血量 / 计时 / 排行榜 / 有机酸双身份一应俱全。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>


                {/* 敬请期待 → 单词数独(v2.4.0 可玩) */}
                <Link
                    to="/ylgy"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>词</div>
                    <h2 className="text-lg font-bold">英了个语</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        横竖单词交叉成不规则拼图,课标词库三档难度。拿不准的字母可先打草稿;填出与答案不同的真实单词时,AI 会提示释义并允许换答案,不再死锁。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>

                {/* 错了个字(v1.1.0: AI 手写识别加持, 重新开放) */}
                <Link
                    to="/clgz"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>字</div>
                    <h2 className="text-lg font-bold">错了个字</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        手写考察高中各科易写错的字与古诗文名句(看图写仪器名、原文挖空填字、图形题……),AI 识别判定——写对且可辨认即得分,写错会告诉你实际写成了哪个字。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>

                {/* 分了个类(v1.0.0 / 平台 v2.6.0 可玩) */}
                <Link
                    to="/flgl"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>类</div>
                    <h2 className="text-lg font-bold">分了个类</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        传送带送来 296 种物质,拖进类别按钮(难度越高类别越全、出牌越快,困难只有 4 个卡位)。手速与化学功底的双重考验,满载即败。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>

                {/* 配了个平(v1.0.0 / 平台 v2.7.0 可玩) */}
                <Link
                    to="/plgp"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>平</div>
                    <h2 className="text-lg font-bold">配了个平</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        111 道课标方程式等你配平:简单点选系数,标准 / 困难手填系数;比例解也算错——最简整数比才是化学的浪漫。结算还能回看错题。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>

                {/* 历了个史(v1.0.0 / 平台 v2.9.0 可玩): 时间轴排序 */}
                <Link
                    to="/llgs"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>史</div>
                    <h2 className="text-lg font-bold">历了个史</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        点选事件卡,方位按键把它插进时间轴;240 条课标历史事件,对则锁定、错则标红再调,不扣血;困难模式还有同年事件上下并列。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>
                {/* 默了个写(v1.0.0 公测上线) */}
                <Link
                    to="/mlgx"
                    className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                    <div className="mb-3 text-4xl" aria-hidden>默</div>
                    <h2 className="text-lg font-bold">默了个写</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        古诗文默写记忆:句对选择、字池拼句、篇章复原、点选飞花令——全程点选不经过输入法,考的是真记住了;高考考纲篇目,真题考过的更常出,写法去「错了个字」练。
                    </p>
                    <span className="mt-4 inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        ● 可玩
                    </span>
                </Link>

                {/* 两个空卡槽(v1.0.0: 默了个写上线后余两槽) */}
                {([0, 1] as const).map((k) => (
                    <div key={k} className="rounded-2xl border border-dashed bg-muted/30 p-5 opacity-80">
                        <div className="mb-3 text-4xl" aria-hidden>？</div>
                        <h2 className="text-lg font-bold">敬请期待</h2>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                            更多高考知识小游戏正在开发中……
                        </p>
                        <span className="mt-4 inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                            开发中
                        </span>
                    </div>
                ))}

            </main>

            {/* 导航: 排行榜 + 玩法介绍 + 建议反馈 */}
            <nav className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button asChild variant="secondary" size="lg" className="flex-1">
                    <Link to="/hlgx/rank">查看排行榜</Link>
                </Button>
                <Button variant="outline" size="lg" className="flex-1" onClick={() => setRulesOpen(true)}>
                    玩法介绍
                </Button>
                <Button variant="outline" size="lg" className="flex-1" onClick={() => { setFeedbackOpen(true); setFbOk(false); }}>
                    建议反馈
                </Button>
            </nav>

            {/* 特别鸣谢(点击查看, 不占页面空间) */}
            <section className="mt-8 text-center">
                <Button variant="link" className="text-xs text-muted-foreground" onClick={() => setThanksOpen(true)}>
                    特别鸣谢
                </Button>
            </section>

            <footer className="mt-2 text-center text-xs text-muted-foreground">
                p了个s · 平台 {PLATFORM_VERSION}(仅供个人娱乐)
            </footer>

            {/* 玩法介绍弹窗(✕ 可关闭; 化了个学 / 英了个语 按键切换子页面) */}
            <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
                <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>玩法介绍</DialogTitle>
                        <DialogDescription>三分钟看懂怎么玩,新手不迷路</DialogDescription>
                    </DialogHeader>
                    <div className="mb-3 flex gap-1 rounded-full bg-muted p-1">
                        {([
                            { key: "hlgx", label: "化了个学" },
                            { key: "ylgy", label: "英了个语" },
                            { key: "clgz", label: "错了个字" },
                            { key: "flgl", label: "分了个类" },
                            { key: "plgp", label: "配了个平" },
                            { key: "llgs", label: "历了个史" },
                            { key: "mlgx", label: "默了个写" },
                        ] as const).map(({ key, label }) => (
                            <button
                                key={key}
                                onClick={() => setRulesTab(key)}
                                className={cn(
                                    "flex-1 rounded-full px-3 py-1.5 text-sm font-semibold transition",
                                    rulesTab === key ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground",
                                )}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    {rulesTab === "hlgx" ? <GameRules />
                        : rulesTab === "ylgy" ? <YlgyRules />
                            : rulesTab === "flgl" ? <FlglRules />
                                : rulesTab === "plgp" ? <PlgpRules />
                                    : rulesTab === "llgs" ? <LlgsRules />
                                        : rulesTab === "mlgx" ? <MlgxRules />
                                            : <ClgzRules />}
                </DialogContent>
            </Dialog>

            {/* 更新日志弹窗(v2.9.3): 每次更新后玩家首次打开平台弹出一次, ✕/知道了均可关闭 */}
            <Dialog open={updateOpen} onOpenChange={(v) => { if (!v) closeUpdate(); }}>
                <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>更新日志</DialogTitle>
                        <DialogDescription>本次更新内容,感谢每一位玩家与贡献者!</DialogDescription>
                    </DialogHeader>
                    <ul className="space-y-2">
                        {UPDATE_ITEMS.map((u) => (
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

            {/* 特别鸣谢弹窗(✕ 可关闭; 按贡献版本数从多到少, 标注游戏与版本) */}
            <Dialog open={thanksOpen} onOpenChange={setThanksOpen}>
                <DialogContent className="max-h-[80dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>特别鸣谢</DialogTitle>
                        <DialogDescription>感谢以下成员在各游戏版本中的建议与操作帮助(标注对应游戏与版本;列表可上下滑动);下方另列自愿贡献手写笔迹的玩家</DialogDescription>
                    </DialogHeader>
                    <ul className="space-y-1.5">
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@在下雨</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.0.0-cloudflare~v2.1.2(云端迁移 / 工程化重构 / 安全处置);英了个语 v1.1.0~v1.4.0(算法重构优化);错了个字 v1.0.1、v1.0.2(识别算法与判定修复);分了个类 v1.1.1、配了个平 v1.0.1(排行榜会话令牌);英了个语 v1.6.0(AI 单词检测)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@鹜秋</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.1.9、v2.2.1(屏蔽词名录扩充)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@鼠鼠鼠了</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.1.9(混合物类别)、v2.2.2(挑战难度布局);英了个语 v1.0.0(单词数独上线)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@Skjusty</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.1.5(多类别消除)、v2.1.8(移动端棋盘放大)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@安比</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.1.6(玩法介绍完善)、v2.1.7(数据安全修复);英了个语 v1.6.0(AI 单词检测)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@壹棵小玖菜</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.1.8(题库修正);默了个写 v1.2.0(理解性默写提法纠正 + 题库扩充建议)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@绝艺如君</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.1.6(玩法介绍完善)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@楠鸢</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.3.13(物质库扩容至 296 种);分了个类 v1.1.7(出牌间隔与传送带容量调整)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@Ttik</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                英了个语 v1.6.0(AI 单词检测)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@wcx</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                历了个史 v1.0.0(时间轴排序上线)
                            </span>
                        </li>
                        <li className="rounded-lg bg-muted/40 px-3 py-1.5">
                            <span className="font-semibold">@小潘</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                化了个学 v2.3.14(卡面字体可读性优化)
                            </span>
                        </li>
                    </ul>

                    {/* v1.4.0 手写笔迹贡献榜(玩家结算页自愿勾选「进特别鸣谢」才署名) */}
                    {contribThanks && (contribThanks.named.length > 0 || contribThanks.anon > 0) && (
                        <div className="mt-3 rounded-xl border border-dashed p-3">
                            <p className="text-xs font-semibold">手写笔迹贡献 · 错了个字</p>
                            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                                感谢以下玩家在结算页自愿贡献手写笔迹,帮助把手写识别做得更准。
                            </p>
                            <ul className="mt-2 space-y-1">
                                {contribThanks.named.map((e) => (
                                    <li key={e.name} className="text-xs">
                                        <span className="font-semibold">@{e.name}</span>
                                        <span className="text-muted-foreground"> 贡献了 {e.n} 张手写图片</span>
                                    </li>
                                ))}
                                {contribThanks.anon > 0 && (
                                    <li className="text-xs text-muted-foreground">感谢匿名玩家贡献了 {contribThanks.anon} 张手写图片</li>
                                )}
                            </ul>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* 建议反馈弹窗(✕ 可关闭; 昵称 + 反馈内容) */}
            <Dialog open={feedbackOpen} onOpenChange={(v) => { if (!v) closeFeedback(); }}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>建议反馈</DialogTitle>
                        <DialogDescription>你的每一条建议都会被认真查看,感谢支持!</DialogDescription>
                    </DialogHeader>
                    {fbOk ? (
                        <div className="py-6 text-center">
                                                        <p className="mt-2 font-semibold text-success">反馈已提交,感谢你的建议!</p>
                            <Button className="mt-4" onClick={closeFeedback}>关闭</Button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">昵称(≤10 字)</label>
                                <Input
                                    value={fbName}
                                    maxLength={10}
                                    placeholder="你的昵称"
                                    onChange={(e) => setFbName(e.target.value)}
                                />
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
                            <Button className="w-full" size="lg" onClick={() => void submitFeedback()} disabled={fbSending}>
                                {fbSending ? "提交中…" : "提交反馈"}
                            </Button>
                            {/* v2.8.6: 提交知悉文案(不提 IP/匿名化; 强调勿提交无效反馈; 附件反馈指引加 wx) */}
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
                </DialogContent>
            </Dialog>
        </div>
    );
}
