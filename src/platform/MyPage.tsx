/*
 * 我的档案(v2.9.29 / 第 3 期)
 * =================================
 * 玩家档案的入口: 生成 / 恢复「个人 ID」。
 * 个人 ID = 12 位(形如 ABCD-EFGH-JKLM), 凭码即身份(类似 API key):
 *   生成时只完整显示一次, 之后页面只显示掩码; 本机浏览器里保留完整值用于自动同步。
 */
import { useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PLATFORM_VERSION } from "@/version";
import { cn } from "@/lib/utils";
import { LevelNav } from "./LevelNav";
import { useEffect } from "react";
import {
    createPersonalId, restorePersonalId, pushProfile, clearLocalId, loadProfile, maskId, bindNickname,
    type PlayerProfile,
} from "@/shared/playerProfile";

const GAME_NAME: Record<string, string> = { hlgx: "化了个学", ylgy: "英了个语", clgz: "错了个字", flgl: "分了个类", plgp: "配了个平", mlgx: "默了个写", llgs: "历了个史" };
interface PlatformScore { rank: number; total: number; score: number | null; time: number | null }
interface MyScore { game: string; mode: string; mobile: PlatformScore | null; desktop: PlatformScore | null }
interface ClaimRequest {
    id: string; mainName: string; target: string; note: string;
    status: "pending" | "approved" | "rejected";
    createdAt: number; reviewedAt: number | null; msg: string; boundCount: number;
}
interface ClaimOption { name: string; count: number }
const MODE_NAME: Record<string, string> = { easy: "简单", normal: "标准", challenge: "困难", hard: "困难", extreme: "挑战", all: "全部" };
/** 我的成绩单行文案: 如「手游排名1/27，25s」「端游排名无」(两榜分开排名, 分别显示) */
function fmtPlatformRank(label: "手游" | "端游", r: PlatformScore | null): string {
    if (!r) return `${label}排名无`;
    return `${label}排名${r.rank}/${r.total}${r.time != null ? `，${r.time}s` : ""}`;
}

export function MyPage() {
    const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const [freshCode, setFreshCode] = useState("");        // 刚生成时展示一次的完整 ID
    const [showCode, setShowCode] = useState(false);       // 一次性弹窗
    const [restoreInput, setRestoreInput] = useState("");
    const [nameInput, setNameInput] = useState("");
    const [scores, setScores] = useState<MyScore[] | null>(null);
    const [scoresBusy, setScoresBusy] = useState(false);
    const [claims, setClaims] = useState<ClaimRequest[] | null>(null);
    const [claimOptions, setClaimOptions] = useState<ClaimOption[] | null>(null);
    const [selectedClaims, setSelectedClaims] = useState<Set<string>>(new Set());
    const [claimNote, setClaimNote] = useState("");
    const [claimBusy, setClaimBusy] = useState(false);
    const [claimMsg, setClaimMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const copiedRef = useRef(false);

    const refresh = () => setProfile(loadProfile());

    const doCreate = async () => {
        setBusy(true); setMsg(null);
        const r = await createPersonalId();
        setBusy(false);
        if (!r.ok) { setMsg({ ok: false, text: r.msg ?? "生成失败" }); return; }
        setFreshCode(r.code ?? ""); copiedRef.current = false; setShowCode(true);
        refresh();
    };

    const copyCode = async () => {
        try { await navigator.clipboard.writeText(freshCode); copiedRef.current = true; setMsg({ ok: true, text: "已复制到剪贴板" }); }
        catch { setMsg({ ok: false, text: "复制失败, 请手动选中复制" }); }
    };

    const doRestore = async () => {
        if (!restoreInput.trim()) return;
        setBusy(true); setMsg(null);
        const r = await restorePersonalId(restoreInput.trim());
        setBusy(false);
        if (!r.ok) { setMsg({ ok: false, text: r.msg ?? "恢复失败" }); return; }
        setRestoreInput("");
        setMsg({ ok: true, text: "已恢复并合并本地记录" });
        refresh();
    };

    const doSync = async () => {
        setBusy(true); setMsg(null);
        const r = await pushProfile();
        setBusy(false);
        setMsg(r.ok ? { ok: true, text: "已同步到云端" } : { ok: false, text: r.msg ?? "同步失败" });
    };

    /* 我的成绩(v2.9.31 / v2.9.33 改服务端查询): /api/scores 按个人 ID 扫各榜单, 含 uid 新记录 + 同名老记录 */
    const loadScores = async (p: PlayerProfile) => {
        if (!p.code) { setScores([]); return; }
        setScoresBusy(true);
        try {
            const res = await fetch(`/api/scores?code=${encodeURIComponent(p.code)}`);
            const d = await res.json().catch(() => null);
            setScores((d?.scores ?? []) as MyScore[]);
        } catch { setScores([]); }
        setScoresBusy(false);
    };

    /* 认领申请(多昵称记录, 审核制) */
    const loadClaims = async (p: PlayerProfile) => {
        if (!p.code) { setClaims([]); setClaimOptions([]); setSelectedClaims(new Set()); return; }
        try {
            const res = await fetch(`/api/claims?code=${encodeURIComponent(p.code)}`);
            const d = await res.json().catch(() => null);
            setClaims((d?.requests ?? []) as ClaimRequest[]);
            setClaimOptions((d?.options ?? []) as ClaimOption[]);
        } catch { setClaims([]); setClaimOptions([]); }
        setSelectedClaims(new Set());
    };

    const toggleClaim = (name: string) => {
        setSelectedClaims((prev) => {
            const next = new Set(prev);
            if (next.has(name)) next.delete(name); else next.add(name);
            return next;
        });
    };

    const doClaimRequest = async () => {
        if (!profile.code || selectedClaims.size === 0) return;
        setClaimBusy(true); setClaimMsg(null);
        try {
            const res = await fetch("/api/claims", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "request", code: profile.code, targets: [...selectedClaims], note: claimNote.trim() }),
            });
            const d = await res.json().catch(() => null);
            if (!res.ok || !d?.ok) { setClaimMsg({ ok: false, text: d?.msg ?? "提交失败,请稍后再试" }); return; }
            setClaimNote("");
            setClaimMsg({ ok: true, text: d.msg ?? "认领申请已提交, 等待管理员审核" });
            void loadClaims(profile);
        } catch {
            setClaimMsg({ ok: false, text: "网络异常,请稍后再试" });
        } finally { setClaimBusy(false); }
    };

    useEffect(() => {
        if (profile.code) void loadScores(profile);
        else setScores(null);
        void loadClaims(profile);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [profile.code, profile.name]);

    const doBindName = async () => {
        if (!nameInput.trim()) return;
        setBusy(true); setMsg(null);
        const r = await bindNickname(nameInput.trim());
        setBusy(false);
        if (!r.ok) { setMsg({ ok: false, text: r.msg ?? "绑定失败" }); return; }
        setNameInput("");
        setMsg({ ok: true, text: r.legacy ? `已绑定昵称「${r.name}」——这个昵称在旧排行榜里有成绩记录, 已为你认领` : `已绑定昵称「${r.name}」` });
        refresh();
    };

    const doClear = () => {
        clearLocalId();
        setMsg({ ok: true, text: "已解除本机绑定(个人 ID 仍在云端, 可用它重新恢复)" });
        refresh();
    };

    const totalPlays = Object.values(profile.games).reduce((a, g) => a + (g.plays || 0), 0);

    return (
        <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-10 pt-6">
            <header className="mb-5 flex items-center gap-3">
                <LevelNav />
                <h1 className="text-xl font-bold">我的档案</h1>
                <span className="ml-auto text-xs text-muted-foreground">平台 {PLATFORM_VERSION}</span>
            </header>

            {/* 个人 ID */}
            <section className="rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">个人 ID</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    个人 ID 相当于你的身份凭证: 换设备、清缓存后用它可以恢复游玩记录与设置。
                    <b>只完整显示一次</b>, 请生成后立刻保存 —— 它不包含任何个人信息。
                </p>

                {profile.code ? (
                    <div className="mt-3 space-y-2">
                        <div className="flex items-center gap-2">
                            <code className="rounded-lg bg-muted px-3 py-1.5 text-sm font-semibold tabular-nums">{maskId(profile.code)}</code>
                            <span className="text-xs text-muted-foreground">已绑定本机</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" onClick={() => void doSync()} disabled={busy}>立即同步到云端</Button>
                            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={doClear} disabled={busy}>解除本机绑定</Button>
                        </div>
                    </div>
                ) : (
                    <div className="mt-3">
                        <Button size="sm" onClick={() => void doCreate()} disabled={busy}>生成个人 ID</Button>
                        <span className="ml-2 text-xs text-muted-foreground">生成后把当前本地记录一并存到云端</span>
                    </div>
                )}

                {msg && (
                    <p className={msg.ok ? "mt-2 text-xs font-semibold text-success" : "mt-2 text-xs font-semibold text-destructive"}>{msg.text}</p>
                )}
            </section>

            {/* 昵称绑定 */}
            <section className="mt-4 rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">昵称绑定</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    昵称全站唯一、与个人 ID 绑定: 绑定后排行榜成绩会记在你名下。改名 7 天只能一次；改名不会自动认领新昵称的旧成绩，其他昵称的旧记录请用下方「认领其他昵称的记录」(需管理员审核)。
                </p>
                {profile.code ? (
                    <>
                        {profile.name ? (
                            <p className="mt-2 text-sm">当前绑定昵称: <b>{profile.name}</b></p>
                        ) : (
                            <p className="mt-2 text-xs text-muted-foreground">还没有绑定昵称</p>
                        )}
                        <div className="mt-3 flex gap-2">
                            <Input value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder={profile.name ? "改个新昵称" : "输入昵称(≤10 字)"} maxLength={10} />
                            <Button size="sm" onClick={() => void doBindName()} disabled={busy || !nameInput.trim()}>{profile.name ? "改名" : "绑定"}</Button>
                        </div>
                    </>
                ) : (
                    <p className="mt-2 text-xs text-muted-foreground">先在上面生成或恢复个人 ID, 再来绑定昵称。</p>
                )}
            </section>

            {/* 认领其他昵称的记录(审核制) */}
            <section className="mt-4 rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">认领其他昵称的记录</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    以前用过多个昵称? 可以把其他昵称的榜上记录也绑到当前账号下: 提交后由管理员审核, 通过后这些记录会归入你的「我的成绩」。榜上记录仍显示原昵称, 不会改动他人成绩。
                </p>
                {profile.code && profile.name ? (
                    <>
                        {claims && claims.some((r) => r.status === "approved") && (
                            <p className="mt-2 text-xs text-muted-foreground">
                                已认领昵称: {[...new Set(claims.filter((r) => r.status === "approved").map((r) => r.target))].join("、")}
                            </p>
                        )}
                        <div className="mt-3">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-muted-foreground">尚未被申领的昵称（点一下选取，再点取消；可多选）</p>
                                {selectedClaims.size > 0 && (
                                    <button type="button" className="shrink-0 text-xs text-muted-foreground underline" onClick={() => setSelectedClaims(new Set())}>清空选择</button>
                                )}
                            </div>
                            {claims === null ? (
                                <p className="mt-2 text-xs text-muted-foreground">正在查询可申请的昵称…</p>
                            ) : !claimOptions || claimOptions.length === 0 ? (
                                <p className="mt-2 text-xs text-muted-foreground">目前没有可申请的未认领昵称</p>
                            ) : (
                                <div className="mt-2 flex max-h-48 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-dashed p-2">
                                    {claimOptions.map((opt) => {
                                        const on = selectedClaims.has(opt.name);
                                        return (
                                            <button key={opt.name} type="button" onClick={() => toggleClaim(opt.name)}
                                                className={cn(
                                                    "rounded-full border px-2.5 py-1 text-xs transition",
                                                    on ? "border-primary bg-primary/15 font-semibold text-primary" : "border-border bg-muted/30 text-foreground/85 hover:border-primary/50",
                                                )}>
                                                {on ? "✓ " : ""}{opt.name}<span className="ml-1 text-[10px] text-muted-foreground">{opt.count} 条</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Input value={claimNote} onChange={(e) => setClaimNote(e.target.value)} placeholder="备注（可选，如曾用昵称/何时玩过）" maxLength={60} className="min-w-40 flex-1" />
                            <Button size="sm" onClick={() => void doClaimRequest()} disabled={claimBusy || selectedClaims.size === 0}>
                                提交认领申请{selectedClaims.size > 0 ? `（已选 ${selectedClaims.size} 个）` : ""}
                            </Button>
                        </div>
                        {claimMsg && (
                            <p className={claimMsg.ok ? "mt-2 text-xs font-semibold text-success" : "mt-2 text-xs font-semibold text-destructive"}>{claimMsg.text}</p>
                        )}
                        {claims === null ? (
                            <p className="mt-3 text-xs text-muted-foreground">正在查询认领申请…</p>
                        ) : claims.length > 0 && (
                            <ul className="mt-3 space-y-1.5">
                                {claims.map((r) => (
                                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-lg bg-muted/30 px-2.5 py-1.5 text-xs">
                                        <span>「{r.target}」{r.note ? <span className="text-muted-foreground"> · {r.note}</span> : null}</span>
                                        <span className={r.status === "approved" ? "text-success" : r.status === "rejected" ? "text-destructive" : "text-muted-foreground"}>
                                            {r.status === "pending" ? "待审核" : r.status === "approved" ? `已通过(绑定 ${r.boundCount} 条记录)` : `已驳回${r.msg ? `：${r.msg}` : ""}`}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                ) : (
                    <p className="mt-2 text-xs text-muted-foreground">先在上面绑定个人 ID 与主昵称, 再来申请认领其他昵称的记录。</p>
                )}
            </section>

            {/* 恢复 */}
            <section className="mt-4 rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">用个人 ID 恢复</h2>
                <p className="mt-1 text-xs text-muted-foreground">在新设备 / 清缓存后输入你的个人 ID(形如 ABCD-EFGH-JKLM), 与本机已有记录会自动合并。</p>
                <div className="mt-3 flex gap-2">
                    <Input value={restoreInput} onChange={(e) => setRestoreInput(e.target.value)} placeholder="ABCD-EFGH-JKLM" className="font-mono uppercase" />
                    <Button size="sm" onClick={() => void doRestore()} disabled={busy || !restoreInput.trim()}>恢复</Button>
                </div>
            </section>

            {/* 我的成绩 */}
            <section className="mt-4 rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">我的成绩{scores && scores.length > 0 ? `（${scores.length} 条上榜记录）` : ""}</h2>
                <p className="mt-1 text-xs text-muted-foreground">各游戏在榜上的最好名次, <b>手游榜 / 端游榜分开排名</b>(含按昵称认领的历史记录)。</p>
                {scoresBusy ? (
                    <p className="mt-3 text-xs text-muted-foreground">正在查询排行榜…</p>
                ) : !scores ? (
                    <p className="mt-3 text-xs text-muted-foreground">先绑定个人 ID 或昵称, 再来查看你的成绩。</p>
                ) : scores.length === 0 ? (
                    <p className="mt-3 text-xs text-muted-foreground">还没有查到上榜成绩(可能是最近没有参与排行榜的局)。</p>
                ) : (
                    <ul className="mt-3 space-y-1.5">
                        {scores.map((sc) => (
                            <li key={sc.game + sc.mode} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-lg bg-muted/30 px-2.5 py-1.5 text-xs">
                                <span className="text-foreground/85">{GAME_NAME[sc.game] ?? sc.game} · {MODE_NAME[sc.mode] ?? sc.mode}</span>
                                <span className="flex flex-wrap gap-x-3 tabular-nums text-muted-foreground">
                                    <span>{fmtPlatformRank("手游", sc.mobile)}</span>
                                    <span>{fmtPlatformRank("端游", sc.desktop)}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* 统计 */}
            <section className="mt-4 rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-sm font-semibold">本机统计</h2>
                <p className="mt-1 text-xs text-muted-foreground">共游玩 {totalPlays} 局 · 数据存在这台设备上{profile.code ? "，并已绑定个人 ID" : "（尚未绑定个人 ID）"}</p>
                <ul className="mt-3 space-y-1.5">
                    {Object.entries(GAME_NAME).map(([g, name]) => {
                        const n = profile.games[g]?.plays ?? 0;
                        return (
                            <li key={g} className="flex items-center justify-between text-xs">
                                <span className="text-foreground/85">{name}</span>
                                <span className="tabular-nums text-muted-foreground">{n} 局</span>
                            </li>
                        );
                    })}
                </ul>
                {profile.recent.length > 0 && (
                    <div className="mt-4">
                        <p className="text-xs font-semibold text-muted-foreground">最近记录</p>
                        <ul className="mt-1.5 space-y-1">
                            {profile.recent.slice(0, 8).map((r, i) => (
                                <li key={i} className="flex items-center justify-between text-[11px] text-muted-foreground">
                                    <span>{GAME_NAME[r.g] ?? r.g} · {MODE_NAME[r.m] ?? r.m}</span>
                                    <span className="tabular-nums">{r.t}s</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </section>

            {profile.daily && (
                <p className="mt-4 text-center text-xs text-muted-foreground">
                    每日一关: 最近打卡 {profile.daily.last} · 连续 {profile.daily.streak} 天 · <Link to="/daily" className="underline">去今日一关</Link>
                </p>
            )}

            <footer className="mt-6 text-center text-xs text-muted-foreground">
                <Link to="/" className="hover:text-foreground">返回大厅</Link>
                <span className="mx-2">·</span>
                p了个s · 平台 {PLATFORM_VERSION}
            </footer>

            {/* 生成成功: 一次性完整展示 */}
            <Dialog open={showCode} onOpenChange={(v) => { if (!v) setShowCode(false); }}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>你的个人 ID</DialogTitle>
                        <DialogDescription>只显示这一次, 请立刻保存(截图 / 抄下来)。之后页面只显示掩码, 丢了找不回。</DialogDescription>
                    </DialogHeader>
                    <div className="rounded-xl bg-muted px-4 py-3 text-center">
                        <code className="text-lg font-extrabold tracking-wider tabular-nums">{freshCode}</code>
                    </div>
                    <Button className="w-full" onClick={() => void copyCode()}>复制个人 ID</Button>
                    <Button variant="ghost" className="w-full" onClick={() => setShowCode(false)}>我已保存, 关闭</Button>
                </DialogContent>
            </Dialog>
        </div>
    );
}
