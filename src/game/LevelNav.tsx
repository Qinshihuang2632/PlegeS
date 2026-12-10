/*
 * 层级导航(v2.9.12)
 * ==================
 * 加了学科子页之后, 游戏页的「返回大厅」会直接跳回最外层, 丢掉「学科」这一层。
 * 这里统一提供两个入口: 上一级(学科子页) + 大厅。
 * 刻意做成紧凑文字链接(不是按钮): 游戏顶栏还要放标题/静音/重开, 手机宽度经不起两个胶囊。
 */
import { Link } from "react-router";
import { cn } from "@/lib/utils";

const LINK = "shrink-0 whitespace-nowrap text-xs text-muted-foreground transition hover:text-foreground";

export function LevelNav({ parent, className, parentLabel = "上一级" }: {
    /** 上一级路径; 不传则只显示「大厅」 */
    parent?: string;
    className?: string;
    parentLabel?: string;
}) {
    return (
        <nav className={cn("flex shrink-0 items-center gap-1", className)} aria-label="页面导航">
            {parent && (
                <>
                    <Link to={parent} className={LINK}>← {parentLabel}</Link>
                    <span className="text-[10px] text-border" aria-hidden>|</span>
                </>
            )}
            <Link to="/" className={LINK}>大厅</Link>
        </nav>
    );
}
