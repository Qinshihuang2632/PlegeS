import { Atom, Dna, Feather, FlaskConical, Globe, Landmark, Languages, Radical, type LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = {
    chinese: Feather, math: Radical, english: Languages, physics: Atom,
    chemistry: FlaskConical, biology: Dna, history: Landmark, geography: Globe,
};

export function SubjectKey({ id }: { id: string }) {
    const Icon = icons[id] ?? Feather;
    return <span className={"course-key " + id} aria-hidden="true"><Icon /></span>;
}
