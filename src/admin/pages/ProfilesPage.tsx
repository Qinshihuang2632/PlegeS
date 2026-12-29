/*
 * p了个s · 昵称绑定管理(第 4 期)
 * 列表: 昵称 → 个人 ID(掩码) ; 操作: 解除绑定 / 人工改绑到另一个个人 ID
 * 用途: 老昵称认领是「先到先得 + 后台可撤销」的弱认领 — 出现冒领/争议在这里仲裁。
 */
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

interface Binding { name: string; code: string; hasProfile: boolean }

async function apiGet(): Promise<{ ok: boolean; bindings: Binding[] } | null> {
    const r = await fetch("/admin/api/profiles");
    return r.ok ? r.json() : null;
}
async function apiPost(body: unknown): Promise<{ ok: boolean; msg?: string }> {
    const r = await fetch("/admin/api/profiles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null);
    return d ?? { ok: false, msg: `HTTP ${r.status}` };
}

export function ProfilesPage() {
    const [list, setList] = useState<Binding[] | null>(null);
    const [busy, setBusy] = useState("");
    const [rebindName, setRebindName] = useState("");
    const [rebindCode, setRebindCode] = useState("");

    const load = useCallback(async () => {
        setList(null);
        const d = await apiGet();
        setList(d?.bindings ?? []);
    }, []);
    useEffect(() => { void load(); }, [load]);

    const doUnbind = async (name: string) => {
        if (!confirm(`确定解除昵称「${name}」的绑定吗？`)) return;
        setBusy(name);
        const r = await apiPost({ action: "unbind", name });
        toast[r.ok ? "success" : "error"](r.msg ?? (r.ok ? "已解除" : "操作失败"));
        setBusy(""); void load();
    };

    const doRebind = async () => {
        if (!rebindName.trim() || !rebindCode.trim()) return;
        if (!confirm(`把昵称「${rebindName.trim()}」绑定到 ${rebindCode.trim()} 吗？原绑定会被解除。`)) return;
        setBusy("rebind");
        const r = await apiPost({ action: "rebind", name: rebindName.trim(), code: rebindCode.trim() });
        toast[r.ok ? "success" : "error"](r.msg ?? (r.ok ? "已改绑" : "操作失败"));
        setBusy("");
        if (r.ok) { setRebindName(""); setRebindCode(""); }
        void load();
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold">昵称绑定</h1>
                <Button variant="ghost" size="sm" onClick={() => void load()}><RefreshCw className="h-4 w-4" /></Button>
                <span className="ml-auto text-xs text-muted-foreground">共 {list?.length ?? 0} 条</span>
            </div>

            <div className="rounded-xl border bg-card p-4">
                <p className="text-sm font-semibold">人工改绑</p>
                <p className="mt-1 text-xs text-muted-foreground">把某个昵称判给指定个人 ID（如玩家反馈老昵称被冒领）。会先解除原绑定。</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Input value={rebindName} onChange={(e) => setRebindName(e.target.value)} placeholder="昵称" className="w-40" />
                    <Input value={rebindCode} onChange={(e) => setRebindCode(e.target.value)} placeholder="个人 ID 如 ABCD-EFGH-JKLM" className="w-56 font-mono uppercase" />
                    <Button size="sm" onClick={() => void doRebind()} disabled={busy === "rebind" || !rebindName.trim() || !rebindCode.trim()}>改绑</Button>
                </div>
            </div>

            {list === null ? (
                <Skeleton className="h-24 w-full" />
            ) : list.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">还没有玩家绑定昵称</p>
            ) : (
                <div className="overflow-x-auto rounded-xl border">
                    <table className="w-full text-sm">
                        <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2 text-left">昵称</th>
                                <th className="px-4 py-2 text-left">个人 ID</th>
                                <th className="px-4 py-2 text-left">档案</th>
                                <th className="px-4 py-2 text-left">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.map((b) => (
                                <tr key={b.name} className="border-b last:border-0">
                                    <td className="px-4 py-2 font-semibold">{b.name}</td>
                                    <td className="px-4 py-2 font-mono text-xs">{b.code}</td>
                                    <td className="px-4 py-2 text-xs">{b.hasProfile ? "有" : "缺失"}</td>
                                    <td className="px-4 py-2">
                                        <Button size="sm" variant="outline" onClick={() => void doUnbind(b.name)} disabled={busy === b.name}>解除绑定</Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
