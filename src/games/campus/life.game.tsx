import { challengeId } from "./challenge";
import { Friends } from "./Friends";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Copy } from "./shared";
import "./life.css";

const terms = ["高一上", "高一下", "高二上", "高二下", "高三上", "高三下"];
const courses = ["语文", "数学", "英语", "物理", "化学", "生物"];
const limits = [150, 150, 150, 100, 100, 100];
const labels = ["精力", "心态", "人缘", "思维", "零花钱", "睡眠"];
type Choice = [action: string, result: string, stats: number[], grades?: number[], flag?: string];
type Chapter = [place: string, title: string, intro: string, ...choices: Choice[]];
const story: Chapter[] = [
    [
        "九月一日 · 早晨",
        "我怎么又上高一了？",
        "「喂，别睡了。老周叫你上去自我介绍。」我揉揉眼。黑板上写着高一三班。",
        ["上去先问一句，能选座吗", "老周乐了。「行啊，讲台旁边还空着。」", [-5, 8, 14]],
        ["先问后座，今年是哪一年", "「你睡了几年啊？」他把校历推给我。", [5, 3, 6, 4]],
        ["翻到最后一页，看看还会不会做", "行，压轴题还是不会。", [-6, 0, 0, 8], [0, 10]],
    ],
    [
        "放学 · 连廊",
        "谁的车？",
        "一辆小车撞上我的鞋。学姐从门里探出头来。「同学，会修吗？」",
        [
            "蹲下来，看看车怎么走偏了",
            "左轮装反了。拧完螺丝，学姐顺手把我拉进了社团群。",
            [-14, 9, 6, 8, -8],
            [0, 5, 0, 10],
            "robot",
        ],
        ["算了，我约了后座打球", "他三分球挺准。第二天换座，我俩坐了一桌。", [7, 12, 17], [], "friend"],
        ["走去书店，买本新的习题册", "老板说买两本打折。我没上当。", [-4, 0, 0, 4, -18], [5, 12, 4]],
    ],
    [
        "冬夜 · 宿舍",
        "熄灯铃响了。",
        "明天第一次期末考试。上铺还在打着手电背单词，我的枕头底下也压着一张单词表。",
        ["拿出来，把不会的再背一遍", "第二天看见那道填空，我差点笑出声。", [-16, 3, 0, 0, 0, -1], [0, 0, 17]],
        ["把纸折成飞机，明早再说", "这一觉睡得很沉。", [26, 8, 0, 0, 0, 1]],
        ["敲两下床板，互相抽背", "我俩压着嗓子笑了半天，倒也真记住了不少。", [-6, 6, 10], [4, 0, 12]],
    ],
    [
        "三月 · 课间",
        "我的卷子被贴上了墙。",
        "老周在我的解题步骤旁画了个大大的问号。同桌递来一支红笔，说他有个更快的解法。",
        ["让他在我卷子上写一遍", "他只画了两条辅助线。原来我绕了那么远的路。", [-5, 6, 8, 5], [0, 14]],
        ["自己从头算，算到下课", "草稿纸堆了半张桌子，我终于找到了那个负号。", [-13, -3, 0, 10], [0, 18]],
    ],
    [
        "傍晚 · 图书馆",
        "这题我会。",
        "校刊征稿，《十年后的我》。这不巧了吗？",
        ["把记得的那一天写下来", "编辑退了两次稿，说我写得太具体，像抄的。", [-12, 12, 5], [19], "write"],
        ["借一本英文原版小说", "查了半天词典，才看完第一页。", [-9, 4, 0, 5], [3, 0, 16]],
        ["趴在桌上睡到雨停", "半边脸全是袖口印。", [24, 11]],
    ],
    [
        "六月 · 操场",
        "广播里喊了两遍我的名字。",
        "接力赛最后一棒扭了脚。体育委员站在跑道边，手里攥着一块号码布。",
        ["接过号码布，跑一次", "跑了个第三。体育委员说，还行，没掉棒。", [-19, 19, 22]],
        ["陪他去医务室", "路上他教了我一道一直没想明白的力学题。", [-5, 5, 13], [0, 0, 0, 12]],
    ],
    [
        "开学 · 物理实验室",
        "这次，灯还是没亮。",
        "同组的人已经去吃饭了。桌上剩一堆导线，还有一张空白的实验报告。",
        ["借万用表，挨个查", "接触不良。我把答案写在了实验报告的第一行。", [-10, 5, 0, 9], [0, 0, 0, 16], "robot"],
        [
            "追上他们，先去抢最后一份鸡腿",
            "鸡腿没抢到，倒是碰上了愿意带我重做一遍的课代表。",
            [18, 10, 8, 0, -9],
            [0, 0, 0, 6],
        ],
    ],
    [
        "十月 · 晚自习",
        "后门玻璃上多了一张脸。",
        "是老周。我的漫画还摊在桌上，同桌睡得正香。",
        ["把书合上，轻轻踢一下他的椅子", "我俩都没挨批。下课他把半个面包塞给了我。", [8, 8, 16]],
        ["跟老周对视三秒", "他推了推眼镜，指了指黑板上的倒计时。", [0, -5, 0, 6], [5, 6, 4]],
        ["接着算刚才那道题", "他走了。那一页的最后一道题，我也算完了。", [-10, 0, 0, 4], [0, 15]],
    ],
    [
        "周六 · 校门口",
        "我有一个完全空着的下午。",
        "食堂的钟慢了五分钟。校门口有人发家教传单，公交车就要进站了。",
        ["试着教初中生解方程", "第一次靠自己挣了五十块。我也终于讲明白了配方法。", [-14, 9, 4, 6, 50], [0, 12]],
        ["搭车去市里看机器人比赛", "散场时我拍下了每一辆车的底盘。", [-9, 15, 4, 8, -12], [0, 0, 0, 9], "robot"],
        ["回家，陪家里人吃顿饭", "我妈问我在学校是不是没饭吃。", [28, 16, 0, 0, 0, 1]],
    ],
    [
        "四月 · 生物园",
        "我们种的番茄终于红了。",
        "老师把温室钥匙交给我。这周得有人留下来，整理整个春天的数据。",
        ["把记录补成一份完整报告", "报告被选去参展，连坐标轴都是我手画的。", [-15, 4, 3, 6], [0, 0, 0, 0, 9, 16]],
        ["叫上同桌一起，做完就走", "他念数字，我画曲线。我们赶上了末班车。", [-3, 7, 13], [0, 0, 0, 0, 5, 10]],
    ],
    [
        "午休 · 教室",
        "窗台上放着报名表。",
        "英语短剧还缺一个人。上一次，我一直没敢举手。",
        ["去演那个台词最多的角色", "谢幕时灯太亮，我看不清台下，却记得每一句台词。", [-16, 8, 15], [0, 0, 20]],
        ["去后台改剧本", "我写的那句俏皮话，全场都笑了。", [-8, 7, 5, 3], [12, 0, 9], "write"],
    ],
    [
        "夏夜 · 宿舍",
        "床边的台灯快没电了。",
        "我算了算，按这张暑假计划表，一天得有 28 小时。",
        ["只留下最薄弱的三科", "划掉大半页之后，日子反而过得踏实。", [-9, 10, 0, 5], [0, 0, 0, 9, 10, 10]],
        [
            "照着表来，能多做一题是一题",
            "坚持到第六天，我在早餐桌上睡着了。",
            [-26, -12, 0, 8, 0, -1],
            [13, 14, 12, 4, 4, 4],
        ],
        ["每天留出一小时去游泳", "游到第十趟，脑袋里总算安静下来。", [26, 18, 0, 0, -15], [4, 4, 4]],
    ],
    [
        "九月 · 高三楼",
        "教室搬到了顶楼。",
        "学弟来找我要实验室钥匙。老周昨天还问我，打算什么时候退社。",
        ["把社团钥匙交给学弟", "走出实验室，我第一次觉得晚自习这么长。", [-9, -4, 0, 6], [7, 9, 8, 6, 6, 6]],
        ["再帮他们调好最后一辆车", "小车沿着白线，稳稳地跑完了一圈。", [-14, 15, 10, 7], [0, 7, 0, 16], "robot"],
        ["给明年的同学也写一封信", "信封塞回原处。窗外已经亮起路灯。", [8, 14, 2], [16], "write"],
    ],
    [
        "十一月 · 教室",
        "模拟考的卷子发下来了。",
        "错题旁边，老师写着「这一分，明年能拿回来吗？」",
        ["把错题按原因重新分一遍", "原来我栽的跟头，一直是同样的几个。", [-15, 4, 0, 9], [6, 9, 6, 7, 7, 6]],
        ["午休去办公室，问清最后两道", "老师没着急给答案，让我自己讲了一遍。", [-7, 5, 6, 5], [0, 15, 0, 10]],
        ["把卷子收好，先去跑两圈", "第二天再看，那道题就没那么可怕了。", [19, 17], [4, 4, 4]],
    ],
    [
        "除夕 · 书桌",
        "窗外开始放烟花了。",
        "手机上有一条没读的消息。是同桌发来的，问我年后要不要一起去图书馆。",
        ["回他一句，老位置见", "假期最后七天，靠窗那两把椅子一直有人。", [-7, 12, 12], [9, 10, 9, 4, 4, 4]],
        ["把手机放下，去客厅陪家人", "刚坐下就被拉去剥蒜了。", [27, 20, 0, 0, 0, 1]],
        ["趁安静，把理综做完", "零点过了三分钟，我放下了笔。", [-16, -5, 0, 4], [0, 0, 0, 12, 12, 12]],
    ],
    [
        "三月 · 百日誓师",
        "他们说，要把梦想写在墙上。",
        "轮到我时，黑板上只剩下一小块空白。",
        ["写下那所一直不敢提的大学", "字写大了，最后两个字挤到了墙角。", [-13, 2, 0, 6], [9, 10, 9, 5, 5, 5]],
        ["写下「好好睡觉」", "全班笑了，老周说这句他最赞成。", [22, 16, 6, 0, 0, 1]],
        [
            "写下「造一辆自己的车」",
            "后来我才知道，隔壁班有人也写了同一句。",
            [-6, 9, 8, 8],
            [0, 9, 0, 11],
            "robot",
        ],
    ],
    [
        "五月 · 毕业照",
        "快门按下之前。",
        "摄影师在喊「往中间靠」。后排那几个已经快挤出画面了。",
        ["把后排的朋友也拉过来", "冲洗出来的照片上，我们都笑得睁不开眼。", [6, 22, 18]],
        ["请老周给我写一句话", "他写的是，慢一点，题目读两遍。", [7, 13, 5, 5], [7, 6, 6, 3, 3, 3]],
    ],
    [
        "六月六日 · 夜里",
        "明天就是高考了。",
        "准考证、黑笔、橡皮。我数了三遍，还是睡不着。",
        ["合上书，定好闹钟", "第二天，闹钟没响我就醒了。", [32, 18, 0, 0, 0, 1]],
        ["再翻一遍错题本", "走进考场时，最后一页的公式还在脑子里。", [-12, -4, 0, 5], [6, 9, 6, 7, 7, 6]],
        ["给同桌发一句，明天见", "消息立刻变成已读。他也还没睡。", [14, 16, 9], [3, 3, 3, 3, 3, 3]],
    ],
];
const saveKey = () => "campus-story-v2-" + challengeId();
function fresh() {
    return {
        step: 0,
        stats: [80, 65, 36, 45, 60, 8],
        marks: [85, 72, 78, 50, 55, 54],
        robot: 0,
        writer: 0,
        friend: false,
        log: [] as string[],
        reaction: "",
    };
}
type Run = ReturnType<typeof fresh>;
function restore(): Run {
    try {
        const s = JSON.parse(localStorage.getItem(saveKey()) || "null");
        if (
            s?.stats?.length === 6 &&
            s.marks?.length === 6 &&
            Number.isInteger(s.step) &&
            s.step >= 0 &&
            s.step <= 18
        )
            return s;
    } catch {
        /* corrupted save */
    }
    return fresh();
}
function ending(s: Run, score: number) {
    if (s.robot >= 3) return "大学报到那天，我又听到了熟悉的电机声。我填了张报名表，成了 RoboMaster 队员。";
    if (s.writer >= 2) return "毕业那年，校刊出了合订本。翻开第一页，作者一栏里写着我的名字。";
    if (score >= 680) return "查分页面卡了很久。老周的电话先来了，他说我考了年级第一。";
    if (s.stats[2] >= 95) return "毕业三年了，班里聚餐还是我订桌。";
    if (s.stats[0] < 16 || s.stats[1] < 25) return "交卷的那一刻，我只想回家睡一觉。暑假第一天，我睡到了下午。";
    if (s.marks[1] >= 135) return "最后那道数学题我做出来了。暑假里，我给新一届的学弟讲了那两条辅助线。";
    if (s.marks[0] >= 130) return "作文题恰好是我写过的那篇。出考场时，我还想改一改最后一句。";
    if (s.marks[2] >= 130) return "拿到通知书后，我在行李箱里放了一本英文小说。就是图书馆里那一本。";
    if (s.marks.slice(3).every((v) => v >= 80)) return "选专业那天，我想起了实验室里亮起来的那盏小灯。";
    if (score >= 600) return "收到录取通知书的那天，我回到高中，在教室门口站了好一会儿。";
    if (score >= 520) return "班主任说我最后一学期进步最大。这回，我没把那张成绩单折起来。";
    return "我报了个没去过的城市。车票买好了，硬卧下铺。";
}

export default function Life() {
    const [s, set] = useState(restore);
    const [confirm, ask] = useState(false);
    const term = Math.floor(s.step / 3);
    const done = s.step === story.length;
    const [energy, mood, , mind, , sleep] = s.stats;
    const grades = s.marks.map((m, i) =>
        done ? Math.min(limits[i], Math.round(m * (0.81 + (energy + mood) / 1000))) : m,
    );
    const total = grades.reduce((a, b) => a + b, 0);
    const save = (next: Run) => {
        localStorage.setItem(saveKey(), JSON.stringify(next));
        set(next);
        ask(false);
    };
    const [place, title, intro, ...options]: Chapter = story[s.step] || [
        "六月 · 放榜",
        "查到分了！",
        ending(s, total),
    ];
    function choose([action, reaction, change, gain = [], flag]: Choice) {
        if (s.step === 12 && !s.robot && action === options[0][0]) {
            action = "把空余时间留给晚自习";
            reaction = "晚自习多了半个钟头，够我订正两页错题。";
        }
        const stats = s.stats.map((v, i) =>
            Math.min(
                [100, 100, 100, 100, 999, 10][i],
                Math.max(
                    i === 5 ? 4 : 0,
                    v + (change[i] ?? 0) + (s.step % 3 === 2 ? [sleep * 2 - 6, 3, 0, 0, 15, 0][i] : 0),
                ),
            ),
        );
        const efficiency = (0.6 + mind / 115) * (energy < 20 || mood < 25 ? 0.55 : 1);
        const marks = s.marks.map((v, i) =>
            Math.min(limits[i], v + Math.round((gain[i] ?? 0) * efficiency) + (s.step % 3 === 2 ? 3 : 0)),
        );
        save({
            ...s,
            stats,
            marks,
            step: s.step + 1,
            robot: s.robot + Number(flag === "robot"),
            friend: s.friend || flag === "friend",
            writer: s.writer + Number(flag === "write"),
            reaction,
            log: [terms[term] + " · " + action, ...s.log],
        });
    }
    const night = /夜|晚|除夕/.test(story[s.reaction ? s.step - 1 : s.step]?.[0] ?? place);
    return (
        <div className="story">
            <div
                className={"window-view " + (night ? "night" : /傍晚|放学|夏/.test(place) ? "sunset" : "")}
                aria-hidden="true"
            >
                <div className="clouds" />
                <div className="school" />
                <div className="trees" />
                <div className="frame" />
                <div className="sill" />
                <div className="books" />
                <div className="page" />
                <div className="pen" />
            </div>
            <article key={s.step + "-" + !!s.reaction}>
                {s.reaction ? (
                    <>
                        <span className="tag">{s.log[0]}</span>
                        <h2>{s.reaction}</h2>
                        <button className="primary cta" onClick={() => save({ ...s, reaction: "" })}>
                            {done ? "查成绩" : "继续"}
                            <ChevronRight size={17} />
                        </button>
                    </>
                ) : (
                    <>
                        <span className="tag">
                            {done ? "高三下" : terms[term]}　{place}
                        </span>
                        <h2>{title}</h2>
                        <p>
                            {s.step === 12 && !s.robot
                                ? "新课桌里塞着上一届的复习资料，还有一把实验室钥匙。"
                                : s.step === 16 && s.friend
                                  ? "同桌偷偷踮起脚。「等会儿，别拍，我再高两厘米。」"
                                  : intro}
                        </p>
                        {done ? (
                            <>
                                <div className="big">{total} 分</div>
                                <Friends game="life" score={total} />
                                <div className="row">
                                    <button className="primary" onClick={() => save(fresh())}>
                                        再读一次
                                    </button>
                                    <Copy text={"我又读了三年高中，考了 " + total + " 分。" + location.href} />
                                </div>
                            </>
                        ) : (
                            <div className="stack">
                                {options.map((o, i) => (
                                    <button key={o[0]} onClick={() => choose(o)}>
                                        <span>{"ABC"[i]}</span>
                                        {s.step === 12 && i === 0 && !s.robot ? "把空余时间留给晚自习" : o[0]}
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </article>
            <details className="diary">
                <summary>我的手账</summary>
                <div className="row">
                    {courses.map((c, i) => (
                        <small key={c}>
                            {c} {grades[i]}
                        </small>
                    ))}
                </div>
                <div className="row">
                    {labels.map((c, i) => (
                        <small key={c}>
                            {c} {s.stats[i]}
                        </small>
                    ))}
                </div>
                {s.log.map((line, i) => (
                    <p key={i}>{line}</p>
                ))}
                {confirm ? (
                    <div className="row">
                        <button onClick={() => ask(false)}>保留存档</button>
                        <button onClick={() => save(fresh())}>清空并重读</button>
                    </div>
                ) : (
                    s.step > 0 && (
                        <button className="cta" onClick={() => ask(true)}>
                            从高一重新开始
                        </button>
                    )
                )}
            </details>
        </div>
    );
}
