import { MessagesSquare, FilePenLine, Glasses, Brush, GraduationCap } from "lucide-react";

export const games = [
    {
        id: "clash",
        name: "撞了个答",
        icon: MessagesSquare,
        tone: "math",
        label: "每日联机",
        line: "谁也没想到的答案，最值钱。",
        rules: "每天五题，每题 10 秒。避开大家时，100 分按选同一答案的人数平分。猜热门时，得分就是选它的百分比，每题包含 10 张预设票。两种玩法各算一次，分数随参与人数变化。",
    },
    {
        id: "mark",
        name: "判了个卷",
        icon: FilePenLine,
        tone: "chinese",
        label: "60 秒",
        line: "这次换你拿红笔。",
        rules: "一分钟改完十份卷子。点出第一处错误，整份都对就打勾。每份 10 分，交卷后可以逐题看解析。",
    },
    {
        id: "desk",
        name: "别让老师发现",
        icon: Glasses,
        tone: "chemistry",
        label: "3D 课堂",
        line: "老师回头前，赶紧松手。",
        rules: "按住按钮做小动作，老师转身前松手。小心假动作和后门查岗。被发现或答错扣一颗心，三颗心用完就要去办公室了。",
    },
    {
        id: "relay",
        name: "传了个话",
        icon: Brush,
        tone: "english",
        label: "好友接力",
        line: "你画我猜，四棒后看原句。",
        rules: "开一间房，第一棒照着原句画 15 秒，第二棒看图写一句话。再传一轮就能回放。把链接发给朋友，同一人不能连着接两棒。房间保留 48 小时。",
    },
    {
        id: "life",
        name: "高中模拟器",
        icon: GraduationCap,
        tone: "history",
        label: "互动小说",
        line: "再读一次高中，你会怎么选？",
        rules: "从高一开学到高考前夜，跟着故事做 18 次选择。手账里能查成绩和状态，进度自动保存。",
    },
] as const;
