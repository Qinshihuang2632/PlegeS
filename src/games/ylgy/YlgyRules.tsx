/*
 * 英了个语 · 玩法介绍(人性化文案)
 * 大厅「玩法介绍」弹窗与局内「玩法」入口共用同一份内容, 保证文案一致
 */
import { YLGY_VERSION } from "./version";

export const YLGY_RULE_SECTIONS = [
    {
        title: "怎么玩",
        points: [
            "横竖单词交叉成一张拼图:每行、每列都是一个单词,相交处共享同一个字母;",
            "点击带边框的空格,输入一个字母(桌面直接用键盘,手机点下方字母条);",
            "一个单词填满后自动校验:与本局参考答案一致 → 变绿锁定;",
            "灰色格子不是单词成分,不需要也不能填写;",
            "把棋盘上所有空格都填对 → 通关!",
        ],
    },
    {
        title: "AI 单词检测",
        points: [
            "填满的单词若与本局参考答案不同,AI(DeepSeek)会检测它是否为真实存在的英语单词;",
            "是真实单词 → 会告诉你它的释义,但提示它不符合本局参考答案、可能导致交叉单词无法填出;该词不会被锁定,你可以删掉换成本局答案;",
            "不是真实单词 → 按填错处理,扣 1 点血并标红;",
            "AI 暂时不可用时,自动回退为词库比对。",
        ],
    },
    {
        title: "草稿模式",
        points: [
            "拿不准某个字母?打开「草稿模式」后输入的字母只以小字写在格子角落,不会触发判定;",
            "草稿可以随时改写,或关闭草稿模式后在同格正式填写(正式填写才会触发检测);",
            "擦除会同时清掉草稿;正式填对的词不受草稿影响。",
        ],
    },
    {
        title: "道具(每局有限次数)",
        points: [
            "填空提示(每局 2 次):自动在某个空格填上一个正确的字母;",
            "含义提示(每局 1 次):圈出一个未填完的单词并显示它的中文释义,7 秒后自动消失;",
            "提示能救命,但也影响排名(技能使用次数越少,排名越靠前)。",
        ],
    },
    {
        title: "血量与胜负",
        points: [
            "共 3 点血量,填出一个非法单词扣 1 点血;",
            "血量归零 → 失败;全部空格填对 → 通关;",
            "失败也会上榜(只要填过字母),排名按血量→填对数→用时→技能次数。",
        ],
    },
    {
        title: "难度与词库",
        points: [
            "简单:4 个词,以 4 字母高频词为主,混入少量 5 字母与简单长词;首词全提示,其余词留 2–3 个字母;",
            "标准:6 个词,5 字母进阶词 + 约三分之一的长词(6–10 字母派生词/复合词);",
            "困难:6 个词,以 7–12 字母长词派生/复合词为主(约 60% 以上),混入抽象 5 字母难词;只留 1–2 个字母提示;",
            "词库来自高考课标 3500 词及其常见派生词/复合词,交叉共享字母,同一局内单词不重复。",
        ],
    },
    {
        title: "排名规则",
        points: [
            "通关或失败都会上榜(不填昵称则不上榜);",
            "排名按:剩余血量多 → 填写字母数多 → 用时短 → 技能使用次数少;",
            "「版本」列显示本局英了个语的版本号,不同版本难度有别,方便横向比较。",
        ],
    },
];

export function YlgyRules({ compact = false }: { compact?: boolean }) {
    return (
        <div className={compact ? "space-y-3" : "space-y-5"}>
            {YLGY_RULE_SECTIONS.map((s) => (
                <section key={s.title}>
                    <h3 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-foreground">
                        {s.title}
                    </h3>
                    <ul className="space-y-1 text-[13px] leading-relaxed text-muted-foreground">
                        {s.points.map((p, i) => (
                            <li key={i} className="flex gap-1.5">
                                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-primary/60" aria-hidden />
                                <span>{p}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            {/* 玩法介绍也显示对应游戏版本号(约定: 任意游戏任意界面下方都显示该游戏版本) */}
            <p className="pt-2 text-center text-[11px] text-muted-foreground">英了个语 · {YLGY_VERSION}(仅供个人娱乐)</p>
        </div>
    );
}