import { Atom, BookOpenText, Boxes, Equal, History, Languages, PenLine, type LucideIcon } from "lucide-react";
import { useLocation } from "react-router";

const marks: Record<string, [LucideIcon, string]> = {
    "/hlgx/hua": [Atom, "chemistry"], "/plgp": [Equal, "math"],
    "/flgl": [Boxes, "physics"], "/mlgx": [BookOpenText, "chinese"],
    "/llgs": [History, "history"], "/clgz": [PenLine, "biology"],
    "/ylgy": [Languages, "english"],
};

export function GameMark() {
    const path = useLocation().pathname.replace(/\/$/, "");
    const [Icon, theme] = marks[path] ?? [Atom, "chemistry"];
    return <span aria-hidden className={"course-key game-mark " + theme}><Icon /></span>;
}
