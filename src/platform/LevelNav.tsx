import { ChevronLeft, House } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { findSubject } from "@/shared/subjects";
import { cn } from "@/lib/utils";

// Only traverse a previous entry created in this router. A deep link may have
// an unrelated external page behind it, in which case use the logical parent.
export function usePageBack(parent?: string) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [params] = useSearchParams();
    const subjects: Record<string, string> = {
        "/hlgx/hua": "chemistry", "/plgp": "chemistry", "/flgl": "chemistry",
        "/ylgy": "english", "/llgs": "history", "/mlgx": "chinese",
    };
    const key = params.get("subject") ?? "";
    const aliases: Record<string, string> = { phys:"physics", chem:"chemistry", bio:"biology", hist:"history", geo:"geography" };
    const subject = pathname === "/clgz" ? findSubject(aliases[key] ?? key)?.key : subjects[pathname];
    const fallback = params.get("daily") === "1" ? "/daily" : parent ?? (subject ? "/subject/" + subject : "/");
    return () => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate(fallback, { replace: true });
    };
}

export function LevelNav({ parent, className, parentLabel = "返回" }: {
    parent?: string; className?: string; parentLabel?: string;
}) {
    const back = usePageBack(parent);
    return (
        <nav className={cn("level-nav", className)} aria-label="页面导航">
            <button type="button" onClick={back} aria-label="返回上一页" title={parentLabel}><ChevronLeft /></button>
            <Link to="/" aria-label="返回大厅" title="游戏大厅"><House /></Link>
        </nav>
    );
}
