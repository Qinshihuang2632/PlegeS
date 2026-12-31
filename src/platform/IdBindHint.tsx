/*
 * 结算页绑定引导(平台)
 * ====================
 * 未绑定个人 ID 的玩家, 第一次结算时在结算卡片里显示一次「生成个人 ID」提示;
 * 点「生成个人 ID」或「以后再说」后写 ps_player.idHinted = true, 全站不再出现。
 * 已绑定个人 ID 的玩家永远不显示; 每日一关(?daily=1)页面已有专门引导, 不重复显示。
 */
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { markIdHinted, shouldShowIdHint } from "@/shared/playerProfile";

export function IdBindHint() {
    const [show, setShow] = useState(shouldShowIdHint);
    if (!show) return null;
    const dismiss = () => { markIdHinted(); setShow(false); };
    return (
        <div className="mt-4 rounded-xl border border-dashed bg-muted/30 p-3 text-left">
            <p className="text-sm font-semibold">想要多端可登录互通的账号吗？</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                生成个人 ID（12 位字母数字）后，换设备或清缓存也能恢复记录、查看「我的成绩」、参加每日一关打卡；不生成也能照常玩。
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
                <Button asChild size="sm" onClick={dismiss}><Link to="/me">生成个人 ID</Link></Button>
                <Button size="sm" variant="ghost" onClick={dismiss}>以后再说</Button>
            </div>
        </div>
    );
}
