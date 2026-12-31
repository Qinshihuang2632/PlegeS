/*
 * p了个s · 认领审核(后台)
 * =========================
 * 玩家在 /me 申请「把其他昵称的榜上记录绑到我的主昵称账号」后, 在这里审核。
 * 每条待审核申请会列出目标昵称在各榜单的记录明细: 只有没有 uid 的历史记录可勾选绑定,
 * 已属于该账号的/已属其他账号的不可选; 管理员逐条勾选后「通过并绑定」或「驳回」。
 */
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface ClaimRecord {
    k: string; idx: number; fp: string; game: string; mode: string;
    platform: "mobile" | "desktop"; name: string; score: number | null; time: number | null;
    date: string; hasUid: boolean; mine: boolean; claimable: boolean;
}
interface ClaimItem {
    id: string; code: string; mainName: string; target: string; note: string;
    status: "pending" | "approved" | "rejected"; createdAt: number; reviewedAt: number | null;
    msg: string; boundCount: number; ownerConflict?: boolean; records?: ClaimRecord[]; claimableCount?: number;
}

const GAME_NAME: Record<string, string> = { hlgx: "化了个学", ylgy: "英了个语", clgz: "错了个字", flgl: "分了个类", plgp: "配了个平", mlgx: "默了个写", llgs: "历了个史" };
const MODE_NAME: Record<string, string> = { easy: "简单", normal: "标准", challenge: "困难", hard: "困难", extreme: "挑战", all: "综合" };
const recKey = (r: ClaimRecord) => `${r.k}#${r.idx}`;

async function apiPost(body: unknown): Promise<{ ok: boolean; msg?: string; bound?: number }> {
    const r = await fetch("/admin/api/claims", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null);
    return d ?? { ok: false, msg: `HTTP ${r.status}` };
}

function ClaimCard({ item, onDone }: { item: ClaimItem; onDone: () => void }) {
    const records = item.records ?? [];
    const [picked, setPicked] = useState<Set<string>>(() => new Set(records.filter((r) => r.claimable).map(recKey)));
    const [busy, setBusy] = useState(false);
    useEffect(() => { setPicked(new Set(records.filter((r) => r.claimable).map(recKey))); }, [item.id, item.status]); // eslint-disable-line react-hooks/exhaustive-deps

    const toggle = (r: ClaimRecord) => {
        if (!r.claimable) return;
        setPicked((prev) => {
            const next = new Set(prev);
            if (next.has(recKey(r))) next.delete(recKey(r)); else next.add(recKey(r));
            return next;
        });
    };
    const allClaimable = records.filter((r) => r.claimable);
    const allOn = allClaimable.length > 0 && allClaimable.every((r) => picked.has(recKey(r)));
    const toggleAll = () => setPicked(allOn ? new Set() : new Set(allClaimable.map(recKey)));

    const approve = async () => {
        const picks = records.filter((r) => r.claimable && picked.has(recKey(r)));
        if (picks.length === 0) return;
        if (!confirm(`把「${item.target}」的 ${picks.length} 条记录绑定到「${item.mainName}」(${item.code}) 吗？`)) return;
        setBusy(true);
        const r = await apiPost({ action: "approve", id: item.id, records: picks.map((x) => ({ k: x.k, idx: x.idx, fp: x.fp })) });
        setBusy(false);
        toast[r.ok ? "success" : "error"](r.msg ?? (r.ok ? "已通过" : "操作失败"));
        if (r.ok) onDone();
    };
    const reject = async () => {
        const reason = prompt(`驳回「${item.target}」的认领申请？可填写原因(玩家可见):`, "无法核实是本人昵称");
        if (reason === null) return;
        setBusy(true);
        const r = await apiPost({ action: "reject", id: item.id, msg: reason });
        setBusy(false);
        toast[r.ok ? "success" : "error"](r.msg ?? (r.ok ? "已驳回" : "操作失败"));
        if (r.ok) onDone();
    };

    const pending = item.status === "pending";
    return (
        <div className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                        申请把「{item.target}」的记录绑到主昵称「{item.mainName}」
                        <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{item.code}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        提交于 {new Date(item.createdAt).toLocaleString("zh-CN", { hour12: false })}
                        {item.note ? ` · 备注: ${item.note}` : ""}
                    </p>
                </div>
                <span className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    item.status === "pending" ? "bg-amber-100 text-amber-800" : item.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800",
                )}>
                    {pending ? "待审核" : item.status === "approved" ? `已通过 · 绑定 ${item.boundCount} 条` : "已驳回"}
                </span>
            </div>

            {!pending && item.msg && <p className="mt-2 text-xs text-muted-foreground">审核备注: {item.msg}</p>}

            {pending && (
                <>
                    {item.ownerConflict && (
                        <p className="mt-2 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive">
                            注意: 这个昵称现在已经绑定到其他个人 ID, 不能通过此申请(可驳回)。
                        </p>
                    )}
                    {records.length === 0 ? (
                        <p className="mt-3 text-xs text-muted-foreground">没有找到该昵称的榜上记录。</p>
                    ) : (
                        <>
                            <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                                <span>共 {records.length} 条记录, 可绑定 {allClaimable.length} 条(无 uid 的历史记录)</span>
                                <button type="button" className="underline" onClick={toggleAll} disabled={allClaimable.length === 0}>
                                    {allOn ? "取消全选" : "全选可绑定"}
                                </button>
                            </div>
                            <div className="mt-1.5 overflow-x-auto rounded-lg border">
                                <table className="w-full text-xs">
                                    <thead className="border-b bg-muted/50 text-muted-foreground">
                                        <tr>
                                            <th className="px-2 py-1.5 text-left">选</th>
                                            <th className="px-2 py-1.5 text-left">游戏 / 难度</th>
                                            <th className="px-2 py-1.5 text-left">平台</th>
                                            <th className="px-2 py-1.5 text-left">条目昵称</th>
                                            <th className="px-2 py-1.5 text-left">成绩</th>
                                            <th className="px-2 py-1.5 text-left">用时</th>
                                            <th className="px-2 py-1.5 text-left">日期</th>
                                            <th className="px-2 py-1.5 text-left">归属</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {records.map((r) => (
                                            <tr key={recKey(r)} className={cn("border-b last:border-0", !r.claimable && "opacity-55")}>
                                                <td className="px-2 py-1.5">
                                                    <input type="checkbox" checked={r.claimable && picked.has(recKey(r))} disabled={!r.claimable} onChange={() => toggle(r)} />
                                                </td>
                                                <td className="px-2 py-1.5">{GAME_NAME[r.game] ?? r.game} · {MODE_NAME[r.mode] ?? r.mode}</td>
                                                <td className="px-2 py-1.5">{r.platform === "mobile" ? "手游" : "端游"}</td>
                                                <td className="px-2 py-1.5">{r.name}</td>
                                                <td className="px-2 py-1.5 tabular-nums">{r.score ?? "—"}</td>
                                                <td className="px-2 py-1.5 tabular-nums">{r.time != null ? `${r.time}s` : "—"}</td>
                                                <td className="px-2 py-1.5 tabular-nums text-muted-foreground">{r.date || "—"}</td>
                                                <td className="px-2 py-1.5">{r.claimable ? "可绑定(无 uid)" : r.mine ? "已属于该账号" : "已属其他账号"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => void approve()} disabled={busy || item.ownerConflict || picked.size === 0}>
                            通过并绑定选中({picked.size} 条)
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => void reject()} disabled={busy}>驳回</Button>
                    </div>
                </>
            )}
        </div>
    );
}

export function ClaimsPage() {
    const [list, setList] = useState<ClaimItem[] | null>(null);
    const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");

    const load = useCallback(async () => {
        setList(null);
        try {
            const r = await fetch("/admin/api/claims");
            const d = r.ok ? await r.json() : null;
            setList((d?.claims ?? []) as ClaimItem[]);
        } catch { setList([]); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const counts = {
        pending: (list ?? []).filter((x) => x.status === "pending").length,
        approved: (list ?? []).filter((x) => x.status === "approved").length,
        rejected: (list ?? []).filter((x) => x.status === "rejected").length,
        all: (list ?? []).length,
    };
    const shown = (list ?? []).filter((x) => filter === "all" || x.status === filter);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold">认领审核</h1>
                <Button variant="ghost" size="sm" onClick={() => void load()}><RefreshCw className="h-4 w-4" /></Button>
                <span className="ml-auto text-xs text-muted-foreground">待审核 {counts.pending} 条</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
                玩家申请把某个旧昵称的榜上记录绑到自己的主昵称账号。审核通过时只绑定<strong>你勾选的、没有 uid 的旧记录</strong>(把它们标记为申请人账号所有), 并把这个昵称登记为该账号的别名; 已有 uid 的记录不会动。请先核对是否确为本人曾用昵称。
            </p>
            <div className="flex flex-wrap gap-1.5">
                {([["pending", "待审核"], ["approved", "已通过"], ["rejected", "已驳回"], ["all", "全部"]] as const).map(([key, label]) => (
                    <button key={key} type="button" onClick={() => setFilter(key)}
                        className={cn("rounded-full px-3 py-1 text-xs font-medium transition", filter === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}>
                        {label} {counts[key]}
                    </button>
                ))}
            </div>

            {list === null ? (
                <Skeleton className="h-24 w-full" />
            ) : shown.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">{filter === "pending" ? "没有待审核的认领申请" : "没有记录"}</p>
            ) : (
                <div className="space-y-3">
                    {shown.map((item) => <ClaimCard key={item.id} item={item} onDone={() => void load()} />)}
                </div>
            )}
        </div>
    );
}
