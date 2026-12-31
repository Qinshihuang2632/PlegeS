import { useEffect, useState } from "react";
import { shanghaiDate, type DailyGame } from "@/shared/daily";

export const GAME_NAME: Record<DailyGame, string> = { llgs: "历了个史", hlgx: "化了个学", ylgy: "英了个语", clgz: "错了个字", flgl: "分了个类", plgp: "配了个平", mlgx: "默了个写" };

// The lobby may be left open through midnight or restored from the back-forward cache.
export function useToday() {
    const [today, setToday] = useState(() => shanghaiDate());
    useEffect(() => {
        let timer: number;
        function refresh() {
            window.clearTimeout(timer);
            const now = Date.now();
            setToday(shanghaiDate(now));
            const day = 86400000;
            timer = window.setTimeout(refresh, day - (now + 8 * 3600000) % day + 50);
        }
        refresh();
        document.addEventListener("visibilitychange", refresh);
        window.addEventListener("pageshow", refresh);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", refresh);
            window.removeEventListener("pageshow", refresh);
        };
    }, []);
    return today;
}
