import { GameMark } from "./GameMark";
/*
 * 新手引导弹窗(新手指引补齐 / 平台 v2.10.0 批次)
 * ==============================================
 * 每个游戏第一次进入时弹一次: 一句核心规则 + 2~4 条要点。
 * 关闭(或 ✕)即写 ps_player.games[game].tutorial = true —— 看过/跳过都算, 之后不再弹。
 * 用法: 在游戏页里放一行 <FirstTimeGuide game="ylgy" title="..." rule="..." points={[...]} />
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { markTutorial, tutorialDone } from "@/shared/playerProfile";

export function FirstTimeGuide({ game, title, rule, points }: {
    game: string;          // 与 ps_player.games 的键一致: hlgx/ylgy/clgz/flgl/plgp/mlgx/llgs
    title: string;
    rule: string;          // 一句话规则
    points: string[];      // 要点
}) {
    const [open, setOpen] = useState(() => !tutorialDone(game));
    const close = () => { markTutorial(game); setOpen(false); };
    return (
        <Dialog open={open} onOpenChange={(v) => { if (!v) close(); }}>
            <DialogContent className="game-guide sm:max-w-md">
                <DialogHeader>
                    <GameMark />
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{rule}</DialogDescription>
                </DialogHeader>
                <ul className="space-y-2 text-sm leading-relaxed text-foreground/90">
                    {points.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
                <Button className="w-full" onClick={close}>知道了</Button>
            </DialogContent>
        </Dialog>
    );
}
