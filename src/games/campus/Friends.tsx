import { useEffect, useState } from "react";
import { challengeId } from "./challenge";
import { post } from "./net";

type Stats = { players: number; best: number };
export function Friends({ game, score }: { game: "desk" | "mark" | "life"; score: number }) {
    const [stats, set] = useState<Stats>();
    const [retry, refresh] = useState(0);
    const [failed, fail] = useState(false);
    useEffect(() => {
        let active = true;
        fail(false);
        post<Stats>({ game: "friends", title: game, challenge: challengeId(), score })
            .then((s) => {
                if (active) set(s);
            })
            .catch(() => {
                if (active) fail(true);
            });
        return () => {
            active = false;
        };
    }, [game, score, retry]);
    const unit = game === "desk" ? " 件" : " 分";
    return (
        <div className="row friends">
            <p>
                {stats
                    ? "同一链接 · " + stats.players + " 人玩过，最高 " + stats.best + unit
                    : failed
                      ? "暂时看不到好友成绩"
                      : "正在查看好友成绩…"}
            </p>
            <button onClick={() => refresh((i) => i + 1)}>刷新成绩</button>
        </div>
    );
}
