/*
 * 榜单提交自动附带 uid(v2.9.30 / 第 4 期)
 * ==========================================
 * 玩家绑定了个人 ID 后, 成绩提交自动带上 uid(= 个人ID 的哈希前缀) —— 不需要改七个游戏的提交代码。
 * 做法: 包一层 fetch, 只对 POST /<game>/api/rank 的 JSON 体补一个 uid 字段(已有则不覆盖)。
 * 没绑定个人 ID 时 uid 为空, 不附加任何字段 —— 行为与以前完全一致。
 */
import { myUid } from "@/shared/playerProfile";

let installed = false;

export function installRankUid(): void {
    if (installed || typeof window === "undefined") return;
    installed = true;
    const orig = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        try {
            const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            if (!/\/api\/rank(?:\?|$)/.test(url) || (init?.method ?? "GET").toUpperCase() !== "POST") return orig(input as RequestInfo, init);
            const uid = myUid();
            if (!uid || typeof init?.body !== "string") return orig(input as RequestInfo, init);
            const j = JSON.parse(init.body);
            if (j && typeof j === "object" && !j.uid) {
                return orig(input as RequestInfo, { ...init, body: JSON.stringify({ ...j, uid }) });
            }
        } catch { /* 任何异常都按原样发出 */ }
        return orig(input as RequestInfo, init);
    };
}
