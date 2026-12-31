/*
 * p了个s · 学科分类数据(v2.9.11)
 * ================================
 * 主界面 8 张学科卡 → /subject/:key 子页 → 该学科的小游戏。
 * 「错了个字」按科目拆成单科版: /clgz?subject=xxx 进入后该科目预选且锁定。
 */
export interface SubjectGame {
    title: string;
    desc: string;
    to: string;
    /** 敬请期待占位(仅在有灵感时临时加, 并在更新公告里预告) */
    comingSoon?: boolean;
}

export interface SubjectDef {
    key: string;
    name: string;      // 学科全名
    blurb: string;     // 主界面一句话(桌面端 4 列必须很短)
    games: SubjectGame[];
    /** 子页底部的附属入口(小点击卡, 与排行榜/玩法介绍同款) */
    links?: { title: string; to: string }[];
}

const clgz = (subject: string, label: string, desc: string): SubjectGame => ({
    title: `错了个字（${label}版）`,
    desc,
    to: `/clgz?subject=${subject}`,
});

export const SUBJECTS: SubjectDef[] = [
    {
        key: "chinese", name: "语文", blurb: "易错字手写 · 古诗文默写",
        games: [
            {
                title: "默了个写",
                desc: "点选字词补全诗句，也可以试试篇章复原和飞花令。",
                to: "/mlgx",
            },
            clgz("chinese", "语文", "补全古诗文和常见词语中缺的字，看看哪些字容易写错。"),
            {
                title: "无限飞花令",
                desc: "不限时接龙。给一个字，接一句含这个字的古诗文。",
                to: "",
                comingSoon: true,
            },
        ],
    },
    {
        key: "math", name: "数学", blurb: "几何与函数术语手写",
        games: [clgz("math", "数学", "用手写补全几何和函数术语。")],
    },
    {
        key: "english", name: "英语", blurb: "课标单词交叉拼图",
        games: [
            {
                title: "英了个语",
                desc: "把单词填进同一张网格，交叉的字母要对得上。拿不准时可以先打草稿。",
                to: "/ylgy",
            },
            {
                title: "错词斩",
                desc: "从相近的拼法里找出正确的单词。",
                to: "",
                comingSoon: true,
            },
        ],
    },
    {
        key: "physics", name: "物理", blurb: "力学与光学概念手写",
        games: [clgz("phys", "物理", "手写力学和光学里的常用字。")],
    },
    {
        key: "chemistry", name: "化学", blurb: "物质消除 · 配平 · 分类",
        links: [{ title: "物质图鉴", to: "/hlgx/atlas" }, { title: "查看排行榜", to: "/rank/hlgx" }],
        games: [
            {
                title: "化了个学",
                desc: "同类物质凑齐三张就能消除。长按卡牌能查看它的性质。",
                to: "/hlgx/hua",
            },
            {
                title: "配了个平",
                desc: "把方程式配成最简整数比。简单模式选答案，标准和困难模式自己填系数。",
                to: "/plgp",
            },
            {
                title: "分了个类",
                desc: "把传送带上的物质拖到对应类别。别让新卡来的时候没地方放。",
                to: "/flgl",
            },
            clgz("chem", "化学", "坩埚、羧基、羟基，试试能不能写对。"),
        ],
    },
    {
        key: "biology", name: "生物", blurb: "结构器官与术语手写",
        games: [clgz("bio", "生物", "补全结构、器官和生物学术语。")],
    },
    {
        key: "history", name: "历史", blurb: "时间轴点选 · 240 条史实",
        games: [
            {
                title: "历了个史",
                desc: "把事件按时间先后排好。同年发生的事，谁在前面都行。",
                to: "/llgs",
            },
            clgz("hist", "历史", "从张骞到敦煌，练习人名和地名里的易错字。"),
        ],
    },
    {
        key: "geography", name: "地理", blurb: "地形地貌与地名手写",
        games: [clgz("geo", "地理", "鄱阳湖、喀斯特，地名和地貌都要写得准。")],
    },
];

export function findSubject(key: string): SubjectDef | undefined {
    return SUBJECTS.find((s) => s.key === key);
}

export function playableCount(subject: SubjectDef) {
    return subject.games.filter((game) => !game.comingSoon && game.to).length;
}
