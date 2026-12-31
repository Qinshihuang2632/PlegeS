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
                desc: "古诗文默写记忆:句对选择、字池拼句、篇章复原、缺字飞花令——全程点选不经过输入法,考的是真记住了;高考考纲篇目,真题考过的更常出。",
                to: "/mlgx",
            },
            clgz("chinese", "语文", "手写考察易错字词与古诗文名句(原文挖空填字),AI 识别判定——写对且可辨认即得分,写错会告诉你实际写成了哪个字。"),
            {
                title: "无限飞花令",
                desc: "不限时接龙背古诗文名句:给定令字不断接句,比谁累计接得最多;复用默了个写的飞花令题库与判定。(暂定名)",
                to: "",
                comingSoon: true,
            },
        ],
    },
    {
        key: "math", name: "数学", blurb: "几何与函数术语手写",
        games: [clgz("math", "数学", "手写考察几何与函数术语的规范字,AI 识别判定——写对且可辨认即得分,写错会告诉你实际写成了哪个字。")],
    },
    {
        key: "english", name: "英语", blurb: "课标单词交叉拼图",
        games: [
            {
                title: "英了个语",
                desc: "横竖单词交叉成不规则拼图,课标词库三档难度。拿不准的字母可先打草稿;填出与答案不同的真实单词时,AI 会提示释义并允许换答案,不再死锁。",
                to: "/ylgy",
            },
            {
                title: "错词斩",
                desc: "切水果式英文拼写辨析:在正确拼写与词缀错拼之间快速判断,专攻 -tion/-sion、-er/-or 等易混词缀与高频易错拼写。",
                to: "",
                comingSoon: true,
            },
        ],
    },
    {
        key: "physics", name: "物理", blurb: "力学与光学概念手写",
        games: [clgz("phys", "物理", "手写考察力学与光学概念的规范字,AI 识别判定——写对且可辨认即得分,写错会告诉你实际写成了哪个字。")],
    },
    {
        key: "chemistry", name: "化学", blurb: "物质消除 · 配平 · 分类",
        links: [{ title: "物质图鉴", to: "/hlgx/atlas" }, { title: "查看排行榜", to: "/rank/hlgx" }],
        games: [
            {
                title: "化了个学",
                desc: "消除同类物质,玩法类似「羊了个羊」。物质库 303 种,简单 / 标准 / 困难 / 挑战四档布局,血量 / 计时 / 排行榜 / 有机酸双身份一应俱全。",
                to: "/hlgx/hua",
            },
            {
                title: "配了个平",
                desc: "111 道课标方程式等你配平:简单点选系数,标准 / 困难手填系数;比例解也算错——最简整数比才是化学的浪漫。结算还能回看错题。",
                to: "/plgp",
            },
            {
                title: "分了个类",
                desc: "传送带送来 303 种物质,拖进类别按钮(难度越高类别越全、出牌越快,困难只有 4 个卡位)。手速与化学功底的双重考验,满载即败。",
                to: "/flgl",
            },
            clgz("chem", "化学", "手写考察仪器与物质名的规范字(坩埚、锥形瓶、羧基、羟基……),AI 识别判定——写对且可辨认即得分。"),
        ],
    },
    {
        key: "biology", name: "生物", blurb: "结构器官与术语手写",
        games: [clgz("bio", "生物", "手写考察结构、器官与生物学术语的规范字,AI 识别判定——写对且可辨认即得分,写错会告诉你实际写成了哪个字。")],
    },
    {
        key: "history", name: "历史", blurb: "时间轴点选 · 240 条史实",
        games: [
            {
                title: "历了个史",
                desc: "点选事件卡,方位按键把它插进时间轴;240 条课标历史事件,对则锁定、错则标红再调,不扣血;困难模式还有同年事件上下并列。",
                to: "/llgs",
            },
            clgz("hist", "历史", "手写考察历史人物与历史上著名地点的规范字(嬴政、张骞、莫高窟、敦煌……),AI 识别判定。"),
        ],
    },
    {
        key: "geography", name: "地理", blurb: "地形地貌与地名手写",
        games: [clgz("geo", "地理", "手写考察地形地貌与现代地名及其简称的规范字(鄱阳湖、喀斯特、祁连山、赣……),AI 识别判定。")],
    },
];

export function findSubject(key: string): SubjectDef | undefined {
    return SUBJECTS.find((s) => s.key === key);
}
