import { useLayoutEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigationType } from "react-router";
import { BookOpen, CircleUserRound, CalendarDays, Trophy, type LucideIcon } from "lucide-react";

const links: [string, string, LucideIcon][] = [
    ["/daily", "每日一关", CalendarDays], ["/rank/hlgx", "排行榜", Trophy],
    ["/rules", "玩法介绍", BookOpen], ["/me", "我的档案", CircleUserRound],
];

export function PublicFrame({ children }: { children: ReactNode }) {
    const { pathname, key } = useLocation();
    const action = useNavigationType();
    useLayoutEffect(() => {
        if (action !== "POP") window.scrollTo(0, 0);
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const page = document.querySelector(".public-site > .mx-auto, .public-site > .lobby");
            page?.animate([{ opacity: 0.45, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
                { duration: 240, easing: "cubic-bezier(.2,.75,.3,1)" });
        }
    }, [key, action]);
    const game = /^\/(hlgx\/hua|ylgy|clgz|flgl|llgs|mlgx|plgp)\/?$/.test(pathname);
    const home = pathname === "/";
    return (
        <div className={home ? "public-site" : game ? "public-site match" : "public-site library"}>
            {!home && (
                <div className="app-bar">
                    <Link to="/" className="brand-home"><span className="brand-key" aria-hidden>p</span>p了个s</Link>
                    <nav aria-label="快捷入口">
                        {links.map(([to, label, Icon]) => <NavLink to={to} key={to}><Icon size={17}/>{label}</NavLink>)}
                    </nav>
                </div>
            )}
            {children}
        </div>
    );
}
