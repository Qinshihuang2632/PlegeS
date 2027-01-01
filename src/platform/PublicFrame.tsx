import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link, NavLink, useLocation, useNavigationType, type Location } from "react-router";
import { BookOpen, CircleUserRound, CalendarDays, Trophy, type LucideIcon } from "lucide-react";
import { installWheel } from "./wheel";

const links: [string, string, LucideIcon][] = [
    ["/daily", "每日一关", CalendarDays],
    ["/rank/hlgx", "排行榜", Trophy],
    ["/rules", "玩法介绍", BookOpen],
    ["/me", "我的档案", CircleUserRound],
];

export function PublicFrame({ children }: { children: (location: Location) => ReactNode }) {
    const location = useLocation();
    const action = useNavigationType();
    const [shown, show] = useState(location);
    const positions = useRef(new Map<string, number>());
    const destination = useRef<number | undefined>(undefined);
    const { pathname } = shown;
    useLayoutEffect(() => {
        const previous = history.scrollRestoration;
        history.scrollRestoration = "manual";
        return () => {
            history.scrollRestoration = previous;
        };
    }, []);
    useLayoutEffect(() => installWheel(), [location.key]);
    useLayoutEffect(() => {
        if (destination.current === undefined) return;
        window.scrollTo(0, destination.current);
        destination.current = undefined;
    }, [shown]);
    useLayoutEffect(() => {
        if (shown.key === location.key) return;
        const saved = positions.current;
        saved.set(shown.key, window.scrollY);
        if (saved.size > 100) saved.delete(saved.keys().next().value!);
        const move = () => {
            destination.current =
                action === "POP"
                    ? (saved.get(location.key) ?? 0)
                    : shown.pathname === location.pathname
                      ? window.scrollY
                      : 0;
            show(location);
        };
        if (
            shown.pathname === location.pathname ||
            !document.startViewTransition ||
            matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            move();
            return;
        }
        let active = true;
        document.startViewTransition(() => {
            if (active) flushSync(move);
        });
        return () => {
            active = false;
        };
    }, [location, action, shown]);
    const game = /^\/(hlgx\/hua|ylgy|clgz|flgl|llgs|mlgx|plgp)\/?$/.test(pathname);
    const home = pathname === "/";
    return (
        <div className={home ? "public-site" : game ? "public-site match" : "public-site library"}>
            {!home && (
                <div className="app-bar">
                    <Link to="/" className="brand-home">
                        <span className="brand-key" aria-hidden>
                            p
                        </span>
                        p了个s
                    </Link>
                    <nav aria-label="快捷入口">
                        {links.map(([to, label, Icon]) => (
                            <NavLink to={to} key={to}>
                                <Icon size={17} />
                                {label}
                            </NavLink>
                        ))}
                    </nav>
                </div>
            )}
            {children(shown)}
        </div>
    );
}
