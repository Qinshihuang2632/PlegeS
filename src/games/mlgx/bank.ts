/*
 * 默了个写 · 题库 (src/games/mlgx/bank.ts) v2 —— 按高考考纲重建
 * ============================================================
 * 范围: 高中课标「古诗文背诵推荐篇目」72 篇(文言文 32 + 诗词曲 40) + 初中课标必背高频篇目
 *       (旧全国卷默写 64 篇体系之初中 50 篇的主体)。小学-only 篇目(静夜思/登鹳雀楼/春晓等)已清出。
 * 出题模式: 全部对齐高考「理解性默写」—— cue 按主旨句/关键句/写景抒情名句拟写(2017 改革以来
 *       各卷规律: 只考语境运用, 不考上句写下句)。
 * 真题权重: piece.examObs = 2017 改革以来各卷(全国甲乙卷/新高考一二卷/京沪卷)默写考查记录,
 *       考过的篇目抽取权重 ×2(见 core.ts EXAM_WEIGHT)。考察标注为初稿(部分年份/卷别待核), 审定时请核对。
 * 每句: key=高频考点句(抽取优先), cue=理解性题干, traps=形近/音近干扰字(须为本句中的字)。
 * 文本务必准确; 修改须通过 core.test.ts 完整性校验。
 */

/** 学段: 高中课标 / 初中课标 / 小学(仅作主题语料, 不参与常规出题) */
export type MlgxStage = "primary" | "junior" | "high";
/** 句中**确实出现**的主题名词类别(飞花令语料; 只描写不算, 详见 docs/mlgx/mlgx_motif_corpus.md) */
export type MlgxMotif = "星宿" | "乐器" | "花名" | "季节" | "颜色" | "比喻" | "类比" | "互文" | "对偶" | "干支";

export interface MlgxLineV2 {
    text: string;                       // 原句(含标点)
    key?: boolean;                      // 高频考点句(主旨/哲理/写景/抒情名句)
    highFreq?: true;                    // v1.2.2: 高考真题考过(按句打签, 依据 docs/design/gaokao_moxie_2020_2026.md)
    cue?: string;                       // 理解性默写题干
    cont?: true;                        // 与数组中前一句在原文中紧邻且同自然段(只有标注了才能出「接下句/篇章复原」题)
    traps?: Record<string, string[]>;   // 易错字 → 干扰字(须为本句中的字, 干扰字不得在本句)
    /* v1.2.1: 飞花令标签扩到 9 类 —— 名词类(星宿/乐器/花名/季节/颜色)
       + 修辞类(比喻/类比/互文) + 干支(天干地支纪年纪日)。判定见 docs/mlgx/mlgx_motif_corpus.md */
    motifs?: MlgxMotif[];
}

export interface MlgxPiece {
    key: string;                        // 《篇名》·作者
    src: string;
    author: string;
    dynasty: string;
    stage: MlgxStage;
    genre: "poem" | "prose";            // poem=韵文(可做句对匹配), prose=文言散文
    examObs?: { y: number; q: string; note?: string }[];   // 2017 改革以来默写考查记录(y=0=考查属实、年份待核)
    motifOnly?: true;                   // v1.2.0: 仅作主题/飞花令语料, 不进入常规 8 题(小学篇目)
    lines: MlgxLineV2[];                // 高频可考句(按原文顺序)
}

export const EXAM_WEIGHT = 2;           // 真题考过的篇目抽取权重 ×2
export const JUNIOR_WEIGHT = 0.5;       // 初中篇目出题概率 = 高中一般题目的 50%(用户 2026-10-03 指定)

const CORE_PIECES: MlgxPiece[] = [
    /* ================= 高中 · 文言文 ================= */
    {
        key: "《论语》十二章·孔子", src: "《论语》十二章", author: "孔子弟子", dynasty: "先秦", stage: "high", genre: "prose",
        lines: [
            { text: "君子食无求饱，居无求安，敏于事而慎于言，就有道而正焉，可谓好学也已。", key: true, cue: "《论语》十二章中写君子好学的具体表现的一章" },
            { text: "人而不仁，如礼何？人而不仁，如乐何？", key: true, cue: "《论语》十二章中指出礼乐的根本在于仁的一章" },
            { text: "朝闻道，夕死可矣。", key: true, cue: "《论语》十二章中形容对真理渴求、闻道不惜性命的句子是" },
            { text: "君子喻于义，小人喻于利。", key: true, cue: "《论语》十二章中对比君子与小人在义利上的取舍的句子是" },
            { text: "见贤思齐焉，见不贤而内自省也。", key: true, cue: "《论语》十二章中写向贤者看齐、以不贤者为鉴自省的句子是" },
            { text: "质胜文则野，文胜质则史。", cue: "《论语》十二章中论质朴与文采配合不当之弊的句子是", key: true, highFreq: true },
            { text: "文质彬彬，然后君子。", key: true, cue: "《论语》十二章中写文质兼备方为君子的句子是" },
            { text: "士不可以不弘毅，任重而道远。", key: true, cue: "《论语》十二章中写读书人当以弘大刚毅自任、担子重路途远的句子是", highFreq: true },
            { text: "仁以为己任，不亦重乎？死而后已，不亦远乎？", key: true, cue: "《论语》十二章中写以仁为己任、至死方休的句子是", highFreq: true },
            { text: "譬如为山，未成一篑，止，吾止也。", key: true, cue: "《论语》十二章中以堆山为喻写为学贵在坚持的一章", traps: { 篑: ["贵", "馈"] }, motifs: ["比喻"] },
            { text: "譬如平地，虽覆一篑，进，吾往也。", key: true, cont: true, cue: "《论语》十二章中孔子用累土做类比来形容要持续不间断努力的句子是", traps: { 篑: ["贵", "馈"] }, motifs: ["比喻"] },
            { text: "知者不惑，仁者不忧，勇者不惧。", key: true, cue: "《论语》十二章中写智仁勇三达德的句子是", highFreq: true },
            { text: "克己复礼为仁。", key: true, cue: "《论语》十二章中颜渊问仁、孔子答以约束自身归复于礼的一句" },
            { text: "一日克己复礼，天下归仁焉。", cue: "《论语》十二章中写一旦约束自身归复于礼、天下便归向仁的句子是", key: true, cont: true },
            { text: "为仁由己，而由人乎哉？", key: true, cue: "《论语》十二章中强调践行仁德全靠自己、不靠别人的句子是" },
            { text: "己所不欲，勿施于人。", key: true, cue: "《论语》十二章中写「恕」之道的句子是", highFreq: true },
            { text: "不义而富且贵，于我如浮云。", key: true, cue: "《论语》中孔子说粗食枕肱亦乐、不义富贵如浮云的两句", highFreq: true },
            { text: "《诗》可以兴，可以观，可以群，可以怨。", key: true, cue: "《论语》十二章中概括《诗》的四种社会功能的句子是" },
            { text: "迩之事父，远之事君。", key: true, cue: "《论语》十二章中写《诗》可以侍奉父母、服事君王的句子是" },
        ],
    },
    {
        key: "《劝学》·荀子", src: "《劝学》", author: "荀子", dynasty: "先秦", stage: "high", genre: "prose",
        examObs: [{ y: 0, q: "全国二卷", note: "驽马十驾，功在不舍" }],
        lines: [
            { text: "学不可以已。", key: true, cue: "《劝学》开篇点明全文中心论点的一句" },
            { text: "君子博学而日参省乎己，则知明而行无过矣。", key: true, cue: "《劝学》中写君子广泛学习并每天反省自己、从而智慧明达的句子是", highFreq: true },
            { text: "青，取之于蓝，而青于蓝；冰，水为之，而寒于水。", key: true, cue: "《劝学》中以前后的超越比喻学习可以提升自己的句子是", motifs: ["颜色", "类比"] },
            { text: "輮以为轮，輮使之然也。", key: true, cue: "《劝学》中写木材经輮制弯曲、合于圆规的两句", highFreq: true },
            { text: "故不积跬步，无以至千里；不积小流，无以成江海。", key: true, cue: "《劝学》中强调积累必须从点滴做起的句子是", traps: { 跬: ["硅", "奎"] }, motifs: ["类比"] },
            { text: "锲而舍之，朽木不折；锲而不舍，金石可镂。", key: true, cue: "《劝学》中提炼出强调坚持不懈的成语的句子是", traps: { 锲: ["契", "挈"], 镂: ["漏", "陋"] }, motifs: ["比喻"], highFreq: true },
            { text: "骐骥一跃，不能十步。", key: true, cue: "《劝学》中以骏马一跃作比、说明不坚持则难致远的句子", highFreq: true },
            { text: "驽马十驾，功在不舍。", cue: "《劝学》中以劣马拉车，比喻坚持不懈之效的句子是", key: true, traps: { 驽: ["努", "弩"] }, motifs: ["类比"], highFreq: true },
            { text: "登高而招，臂非加长也，而见者远。", key: true, cue: "《劝学》中以登高招手为喻、说明借助外物可扩大影响的两句", motifs: ["类比"] },
            { text: "顺风而呼，声非加疾也，而闻者彰。", key: true, cue: "《劝学》中以顺风呼喊为喻、说明借助外物可增强效果的两句", motifs: ["类比"] },
            { text: "登高而招，臂非加长也，而见者远；顺风而呼，声非加疾也，而闻者彰。", key: true, cue: "《劝学》中连用登高招手、顺风呼喊两个生活事例作类比论证的句子", motifs: ["类比"] },
            { text: "假舆马者，非利足也，而致千里；假舟楫者，非能水也，而绝江河。", key: true, cue: "《劝学》中写借助车马舟楫可达远方横渡江河的句子是", traps: { 楫: ["辑", "揖"] }, motifs: ["类比"] },
            { text: "君子生非异也，善假于物也。", key: true, cue: "《劝学》中写君子天资无异于人、只是善于借助外物的句子是", motifs: ["类比"] },
            { text: "积土成山，风雨兴焉；积水成渊，蛟龙生焉。", key: true, cue: "《劝学》中写积累可成就万物的句子是", traps: { 蛟: ["姣", "跤"] }, motifs: ["比喻"] },
            { text: "蟹六跪而二螯，非蛇鳝之穴无可寄托者，用心躁也。", key: true, cue: "《劝学》中以蟹为喻、说明用心浮躁则无处容身的句子", traps: { 螯: ["敖", "遨"], 鳝: ["善", "膳"] }, motifs: ["比喻"] },
        ],
    },
    {
        key: "《屈原列传》·司马迁", src: "《屈原列传》", author: "司马迁", dynasty: "汉", stage: "high", genre: "prose",
        lines: [
            { text: "《国风》好色而不淫，《小雅》怨诽而不乱。", key: true, cue: "《屈原列传》中借《国风》《小雅》评价《离骚》兼有其长的句子是", motifs: ["对偶"] },
            { text: "其志洁，故其称物芳。", cue: "《屈原列传》中写屈原志趣高洁、因而所描述的事物也芳洁的句子是", key: true, highFreq: true },
            { text: "其称文小而其指极大，举类迩而见义远。", key: true, cue: "《屈原列传》中评价《离骚》文辞简约而意旨宏大的两句", highFreq: true },
            { text: "推此志也，虽与日月争光可也。", key: true, cue: "《屈原列传》中评价屈原志向可与日月争辉的句子是" },
        ],
    },
    {
        key: "《谏太宗十思疏》·魏征", src: "《谏太宗十思疏》", author: "魏征", dynasty: "唐", stage: "high", genre: "prose",
        lines: [
            { text: "居安思危，戒奢以俭。", key: true, cue: "《谏太宗十思疏》中概括治国须居安思危、崇尚节俭的句子是", traps: { 戒: ["诫", "械"] } },
            { text: "求木之长者，必固其根本；欲流之远者，必浚其泉源。", key: true, cue: "《谏太宗十思疏》中以木、流设喻说明固本浚源的句子是", traps: { 浚: ["峻", "竣"] } },
            { text: "念高危，则思谦冲而自牧；惧满溢，则思江海下百川。", key: true, cue: "《谏太宗十思疏》中写居高位须谦逊自省的句子是", traps: { 谦: ["歉", "兼"] } },
            { text: "简能而任之，择善而从之。", key: true, cue: "《谏太宗十思疏》中写用人唯才、择善而从的句子是" },
            { text: "有善始者实繁，能克终者盖寡。", key: true, cue: "《谏太宗十思疏》中写善始者多、善终者少的句子是" },
            { text: "载舟覆舟，所宜深慎；奔车朽索，其可忽乎？", key: true, cue: "《谏太宗十思疏》中以水舟、朽索为喻、警示居安思危的句子", traps: { 覆: ["复", "履"] }, highFreq: true },
            { text: "竭诚则胡越为一体，傲物则骨肉为行路。", key: true, cue: "《谏太宗十思疏》中对比竭诚与傲物两种后果的句子" },
        ],
    },
    {
        key: "《师说》·韩愈", src: "《师说》", author: "韩愈", dynasty: "唐", stage: "high", genre: "prose",
        examObs: [{ y: 0, q: "全国卷", note: "师者，所以传道受业解惑也（高频）" }],
        lines: [
            { text: "师者，所以传道受业解惑也。", key: true, cue: "《师说》中给「老师」下定义的句子是", highFreq: true },
            { text: "是故无贵无贱，无长无少，道之所存，师之所存也。", key: true, cue: "《师说》中写道之所在即师之所在的句子是", highFreq: true },
            { text: "句读之不知，惑之不解，或师焉，或不焉。", cue: "《师说》中写士大夫对句读之惑从师、对道理之惑却不从师的句子是", key: true, traps: { 读: ["逗", "牍"] } },
            { text: "弟子不必不如师，师不必贤于弟子。", cue: "《师说》中阐明师生关系并非绝对高下、闻道先后才是关键的句子是", key: true, highFreq: true },
            { text: "古之学者必有师。", key: true, cue: "《师说》开篇提出论点的一句" },
            { text: "爱其子，择师而教之；于其身也，则耻师焉。", key: true, cue: "《师说》中讽刺世人教子与自身从师相矛盾的句子是" },
            { text: "小学而大遗，吾未见其明也。", key: true, cue: "《师说》中批评舍大取小的句子是" },
            { text: "圣人无常师。", cue: "《师说》中以孔子从师求教为例、说明老师并不固定的一句", key: true },
            { text: "闻道有先后，术业有专攻。", key: true, cue: "《师说》结尾点明学问技艺各有所长的句子是" },
            { text: "官盛则近谀。", key: true, cue: "《师说》中与「位卑则足羞」相对、写官职高则近谄媚的一句", highFreq: true },
            { text: "巫医乐师百工之人，不耻相师。", key: true, cue: "《师说》中写巫医乐师百工之人不以互相学习为耻的句子是", highFreq: true },
        ],
    },
    {
        key: "《阿房宫赋》·杜牧", src: "《阿房宫赋》", author: "杜牧", dynasty: "唐", stage: "high", genre: "prose",
        lines: [
            { text: "六王毕，四海一；蜀山兀，阿房出。", cue: "《阿房宫赋》开篇写六国灭亡、天下统一，蜀山被砍空、阿房宫建成的句子是", key: true, traps: { 兀: ["冗", "元"] } },
            { text: "廊腰缦回，檐牙高啄。", cue: "《阿房宫赋》中形容长廊曲折回环、檐角高翘如鸟啄的句子是", key: true, traps: { 缦: ["漫", "蔓"] } },
            { text: "鼎铛玉石，金块珠砾，弃掷逦迤。", cue: "《阿房宫赋》中写秦人把宝鼎当铁锅、美玉当石头、黄金当土块、珍珠当碎石随意丢弃的句子是", key: true, traps: { 铛: ["当", "挡"] } },
            { text: "多于机上之工女，多于市人之言语。", key: true, cue: "《阿房宫赋》中以工女、市人之数作比写秦宫奢靡的两句", highFreq: true },
            { text: "有不见者，三十六年。", cue: "《阿房宫赋》中写宫女们久立远望、多年见不到皇帝的句子是", key: true },
            { text: "秦爱纷奢，人亦念其家。", key: true, cue: "《阿房宫赋》中写秦皇奢欲无度不顾百姓的句子是", traps: { 纷: ["分", "芬"] }, highFreq: true },
            { text: "奈何取之尽锱铢，用之如泥沙？", key: true, cue: "《阿房宫赋》中写秦人对财物搜刮无度的句子是", traps: { 锱: ["资", "缁"], 铢: ["珠", "株"] }, motifs: ["比喻"] },
            { text: "灭六国者六国也，非秦也；族秦者秦也，非天下也。", key: true, cue: "《阿房宫赋》中论述六国与秦族灭根源的句子是" },
            { text: "后人哀之而不鉴之，亦使后人而复哀后人也。", key: true, cue: "《阿房宫赋》中警示后人须以秦为鉴的句子是", highFreq: true },
        ],
    },
    {
        key: "《六国论》·苏洵", src: "《六国论》", author: "苏洵", dynasty: "宋", stage: "high", genre: "prose",
        lines: [
            { text: "六国破灭，非兵不利，战不善，弊在赂秦。", key: true, cue: "《六国论》开篇提出中心论点的句子是", traps: { 赂: ["洛", "路"] } },
            { text: "日削月割，以趋于亡。", cue: "《六国论》中写六国土地日日削减、终至灭亡的一句", key: true },
            { text: "思厥先祖父，暴霜露，斩荆棘，以有尺寸之地。", cue: "《六国论》中写六国祖先冒着霜露、披荆斩棘才取得少量土地的句子是", key: true },
            { text: "今日割五城，明日割十城，然后得一夕安寝。", key: true, cue: "《六国论》中写割地苟安终不得安的句子是" },
            { text: "以地事秦，犹抱薪救火，薪不尽，火不灭。", key: true, cue: "《六国论》中以抱薪救火为喻说明割地赂秦之害的句子", motifs: ["比喻"] },
            { text: "奉之弥繁，侵之愈急。", key: true, cue: "《六国论》中写割地越多、秦的侵逼越急的两句", highFreq: true },
            { text: "以事秦之心礼天下之奇才，并力西向。", key: true, cue: "《六国论》中写六国抗秦应有之策的句子是" },
            { text: "苟以天下之大，下而从六国破亡之故事，是又在六国下矣。", key: true, cue: "《六国论》结尾以天下视角警讽北宋的句子是" },
            { text: "为国者无使为积威之所劫哉！", key: true, cue: "《六国论》结尾告诫治国者不要被积威胁迫的句子是" },
        ],
    },
    {
        key: "《答司马谏议书》·王安石", src: "《答司马谏议书》", author: "王安石", dynasty: "宋", stage: "high", genre: "prose",
        lines: [
            { text: "度义而后动，是而不见可悔故也。", key: true, cue: "《答司马谏议书》中写权衡后再行动、认定正确便义无反顾的句子是" },
        ],
    },
    {
        key: "《赤壁赋》·苏轼", src: "《赤壁赋》", author: "苏轼", dynasty: "宋", stage: "high", genre: "prose",
        examObs: [{ y: 0, q: "全国卷", note: "寄蜉蝣于天地，渺沧海之一粟（高频）" }],
        lines: [
            { text: "壬戌之秋，七月既望，苏子与客泛舟游于赤壁之下。", key: true, cue: "《赤壁赋》开篇交代时间与泛舟赤壁的句子是", motifs: ["干支"] },
            { text: "清风徐来，水波不兴。", cue: "《赤壁赋》中写江面清风轻拂、水波不起的句子是", key: true },
            { text: "诵明月之诗，歌窈窕之章。", key: true, cue: "《赤壁赋》中写举酒劝客、吟诵《明月》诗篇的两句", highFreq: true },
            { text: "月出于东山之上，徘徊于斗牛之间。", key: true, cue: "《赤壁赋》中写月出东山、缓缓行于斗宿牛宿之间的两句", motifs: ["星宿"] },
            { text: "白露横江，水光接天。", cue: "《赤壁赋》中写白茫茫水汽弥漫江面、水光与天相接的句子是", key: true, motifs: ["颜色"] },
            { text: "纵一苇之所如，凌万顷之茫然。", cue: "《赤壁赋》中写任凭小舟漂流、越过浩渺江面的句子是", key: true, cont: true, highFreq: true },
            { text: "浩浩乎如冯虚御风，而不知其所止。", key: true, cue: "《赤壁赋》中写泛舟江上、如凭空御风而不知停驻的两句", motifs: ["比喻"], highFreq: true },
            { text: "飘飘乎如遗世独立，羽化而登仙。", key: true, cue: "《赤壁赋》中写泛舟超然、仿佛脱离尘世而成仙的两句", motifs: ["比喻"] },
            { text: "寄蜉蝣于天地，渺沧海之一粟。", key: true, cue: "《赤壁赋》中写人于天地间渺小如虫蚁米粒的句子是", traps: { 蜉: ["浮", "俘"], 粟: ["栗", "票"] } },
            { text: "余音袅袅，不绝如缕。", key: true, cue: "《赤壁赋》中形容洞箫尾音婉转悠长、连绵不断的两句", highFreq: true },
            { text: "哀吾生之须臾，羡长江之无穷。", cue: "《赤壁赋》中感叹人生短暂、羡慕江水无穷的句子是", key: true },
            { text: "惟江上之清风，与山间之明月，耳得之而为声，目遇之而成色。", cue: "《赤壁赋》中写江上清风与山间明月，耳听为声、目遇成色的句子是", key: true },
            { text: "舳舻千里，旌旗蔽空。", cue: "《赤壁赋》中写曹操战船首尾相接、旌旗遮蔽天空的两句是", key: true, traps: { 舳: ["轴", "舟"], 舻: ["卢", "鲁"] } },
            { text: "况吾与子渔樵于江渚之上，侣鱼虾而友麋鹿。", cue: "《赤壁赋》中写渔人樵夫在江边沙洲打鱼砍柴、与鱼虾麋鹿为伴的句子是", key: true, traps: { 麋: ["米", "糜"] } },
            { text: "盖将自其变者而观之，则天地曾不能以一瞬。", key: true, cue: "《赤壁赋》中从事物变化角度看待天地的句子是", traps: { 瞬: ["舜", "意"] }, highFreq: true },
            { text: "而未尝往也，而卒莫消长也。", key: true, cue: "《赤壁赋》中写江水虽流去却未曾消失、月虽圆缺却无增减的两句", highFreq: true },
            { text: "取之无禁，用之不竭。", key: true, cue: "《赤壁赋》中写清风明月取用不竭的句子是" },
        ],
    },
    {
        key: "《项脊轩志》·归有光", src: "《项脊轩志》", author: "归有光", dynasty: "明", stage: "high", genre: "prose",
        lines: [
            { text: "借书满架，偃仰啸歌，冥然兀坐，万籁有声。", key: true, cue: "《项脊轩志》中写轩中藏书满架、读书自得而万籁俱响的句子" },
            { text: "三五之夜，明月半墙，桂影斑驳。", cue: "《项脊轩志》中写十五月夜、桂树影驳的句子是", key: true, traps: { 斑: ["班", "般"], 驳: ["驱"] }, motifs: ["花名"] },
            { text: "庭有枇杷树，吾妻死之年所手植也，今已亭亭如盖矣。", key: true, cue: "《项脊轩志》结尾借枇杷树寄托对亡妻思念的句子是", traps: { 枇: ["批", "琵"], 杷: ["琶", "耙"], 亭: ["婷", "停"] }, motifs: ["比喻"] },
        ],
    },
    {
        key: "《子路、曾皙、冉有、公西华侍坐》·孔子", src: "《子路、曾皙、冉有、公西华侍坐》", author: "孔子弟子", dynasty: "先秦", stage: "high", genre: "prose",
        lines: [
            { text: "莫春者，春服既成。", cue: "《侍坐》中写暮春时节、春装已备的句子是", key: true, motifs: ["季节"] },
            { text: "浴乎沂，风乎舞雩，咏而归。", key: true, cue: "《侍坐》中写曾皙理想中浴水临风、咏歌而归图景的句子是", traps: { 沂: ["析", "圻"], 雩: ["亏", "亏"] }, highFreq: true },
            { text: "夫子哂之。", cue: "《侍坐》中子路言志后孔子微微一笑的句子是", key: true, traps: { 哂: ["晒", "洒"] } },
            { text: "何伤乎？亦各言其志也。", key: true, cue: "《侍坐》中孔子打消曾皙顾虑、让他也说说志向的两句", highFreq: true },
            { text: "为国以礼，其言不让。", cue: "《侍坐》中孔子点出子路治国之言不够谦让的句子是", key: true },
        ],
    },
    {
        key: "《报任安书》·司马迁", src: "《报任安书》", author: "司马迁", dynasty: "汉", stage: "high", genre: "prose",
        lines: [
            { text: "人固有一死，或重于泰山，或轻于鸿毛。", key: true, cue: "《报任安书》中论生死价值的句子是" },
            { text: "究天人之际，通古今之变，成一家之言。", key: true, cue: "《报任安书》中写著《史记》宗旨的句子是" },
        ],
    },
    {
        key: "《过秦论》·贾谊", src: "《过秦论》", author: "贾谊", dynasty: "汉", stage: "high", genre: "prose",
        lines: [
            { text: "振长策而御宇内，吞二周而亡诸侯。", cue: "《过秦论》中写秦始皇以武力统御天下、吞并二周而灭诸侯的句子是", key: true },
            { text: "胡人不敢南下而牧马，士不敢弯弓而报怨。", cue: "《过秦论》中写秦威震四夷，胡人不敢南下牧马、六国遗士不敢弯弓报仇的句子是", key: true },
            { text: "斩木为兵，揭竿为旗，天下云集响应，赢粮而景从。", key: true, cue: "《过秦论》中写陈涉起义、天下豪杰纷纷响应的句子", traps: { 揭: ["竭", "碣"], 赢: ["羸", "嬴"] } },
            { text: "一夫作难而七庙隳，身死人手，为天下笑者，何也？仁义不施而攻守之势异也。", key: true, cue: "《过秦论》结尾以设问点明秦亡原因的两句", traps: { 隳: ["隋", "随"] } },
            { text: "仁义不施而攻守之势异也。", key: true, cue: "《过秦论》结尾点明秦灭亡原因的一句" },
        ],
    },
    {
        key: "《礼运》·《礼记》", src: "《礼运》", author: "《礼记》", dynasty: "先秦", stage: "high", genre: "prose",
        lines: [
            { text: "大道之行也，天下为公，选贤与能，讲信修睦。", key: true, cue: "《礼运》中描绘大同社会总纲的句子是" },
            { text: "故人不独亲其亲，不独子其子。", cue: "《礼运》中写人们不只敬爱自己的父母、不只抚育自己的子女的句子是", key: true },
        ],
    },
    {
        key: "《陈情表》·李密", src: "《陈情表》", author: "李密", dynasty: "晋", stage: "high", genre: "prose",
        lines: [
            { text: "外无期功强近之亲，内无应门五尺之僮。", cue: "《陈情表》中写自己外面没有近亲、家里没有照应门户的童仆的句子是", key: true },
            { text: "茕茕孑立，形影相吊。", key: true, cue: "《陈情表》中写孤苦无依、身影相伴的句子是", traps: { 孑: ["子", "孓"] } },
            { text: "但以刘日薄西山，气息奄奄，人命危浅，朝不虑夕。", key: true, cue: "《陈情表》中写祖母病危的句子是", traps: { 奄: ["掩", "淹"] } },
            { text: "臣无祖母，无以至今日；祖母无臣，无以终余年。", key: true, cue: "《陈情表》中写祖孙相依为命的句子是" },
            { text: "州司临门，急于星火。", cue: "《陈情表》中写州官上门催促、比流星还急迫的句子是", key: true, traps: { 州: ["周", "洲"] } },
            { text: "臣生当陨首，死当结草。", key: true, cue: "《陈情表》中写拼死报答恩情的句子是", traps: { 陨: ["损", "殒"] } },
            { text: "乌鸟私情，愿乞终养。", key: true, cue: "《陈情表》中以乌鸦反哺喻奉养祖母的句子是" },
        ],
    },
    {
        key: "《归去来兮辞》·陶渊明", src: "《归去来兮辞》", author: "陶渊明", dynasty: "晋", stage: "high", genre: "prose",
        lines: [
            { text: "悟已往之不谏，知来者之可追。", key: true, cue: "《归去来兮辞》中写过去不可挽回、未来尚可把握的句子是" },
            { text: "实迷途其未远，觉今是而昨非。", key: true, cue: "《归去来兮辞》中写悔悟出仕、肯定归隐的句子是", cont: true },
            { text: "舟遥遥以轻飏，风飘飘而吹衣。", key: true, cue: "《归去来兮辞》中写归途小舟轻快、风拂衣袂的两句", highFreq: true },
            { text: "云无心以出岫，鸟倦飞而知还。", key: true, cue: "《归去来兮辞》中以云鸟自喻归隐的句子是", traps: { 岫: ["袖", "柚"] } },
            { text: "木欣欣以向荣，泉涓涓而始流。", key: true, cue: "《归去来兮辞》中写春木蓬勃、泉水初流的生机之景两句", highFreq: true },
        ],
    },
    {
        key: "《种树郭橐驼传》·柳宗元", src: "《种树郭橐驼传》", author: "柳宗元", dynasty: "唐", stage: "high", genre: "prose",
        lines: [
            { text: "能顺木之天，以致其性焉尔。", key: true, cue: "《种树郭橐驼传》中概括种树要领的句子是" },
            { text: "其莳也若子，其置也若弃。", key: true, cue: "《种树郭橐驼传》中写栽种时如待子女、栽后放手不管的两句", motifs: ["类比"] },
            { text: "虽曰爱之，其实害之；虽曰忧之，其实仇之。", key: true, cue: "《种树郭橐驼传》中揭示过度关爱与担忧反成祸害的两组对偶句", motifs: ["对偶"] },
        ],
    },
    {
        key: "《五代史伶官传序》·欧阳修", src: "《五代史伶官传序》", author: "欧阳修", dynasty: "宋", stage: "high", genre: "prose",
        lines: [
            { text: "忧劳可以兴国，逸豫可以亡身。", key: true, cue: "《伶官传序》中概括忧劳与逸豫不同后果的句子是" },
            { text: "祸患常积于忽微，而智勇多困于所溺。", key: true, cue: "《伶官传序》结尾写祸患积于细微的句子是" },
            { text: "举天下之豪杰，莫能与之争。", key: true, cue: "《伶官传序》中写李存勖强盛时天下豪杰无人能与之争的两句", highFreq: true },
        ],
    },
    {
        key: "《石钟山记》·苏轼", src: "《石钟山记》", author: "苏轼", dynasty: "宋", stage: "high", genre: "prose",
        lines: [
            { text: "事不目见耳闻，而臆断其有无，可乎？", key: true, cue: "《石钟山记》中强调凡事须亲见亲闻、不可臆断的句子是", traps: { 臆: ["意", "亿"] } },
        ],
    },
    {
        key: "《登泰山记》·姚鼐", src: "《登泰山记》", author: "姚鼐", dynasty: "清", stage: "high", genre: "prose",
        lines: [
            { text: "戊申晦，五鼓，与子颍坐日观亭，待日出。", key: true, cue: "《登泰山记》中写月底五更与友人坐日观亭候日出的句子", motifs: ["干支"] },
            { text: "苍山负雪，明烛天南。", key: true, cue: "《登泰山记》中写雪照南天明亮如烛的句子是", motifs: ["颜色"] },
            { text: "正赤如丹，下有红光动摇承之。", cue: "《登泰山记》中写日出时赤红如丹、下有红光承托的句子是", key: true, motifs: ["颜色", "比喻"] },
        ],
    },
    {
        key: "《大学》·《礼记》", src: "《大学》", author: "《礼记》", dynasty: "先秦", stage: "high", genre: "prose",
        lines: [
            { text: "大学之道，在明明德，在亲民，在止于至善。", key: true, cue: "《大学》开篇点明宗旨的句子是", highFreq: true },
            { text: "物有本末，事有终始。", cue: "《大学》中论事物皆有本末终始、须辨先后的一句", key: true },
        ],
    },
    {
        key: "《中庸》·《礼记》", src: "《中庸》", author: "《礼记》", dynasty: "先秦", stage: "high", genre: "prose",
        lines: [
            { text: "博学之，审问之，慎思之，明辨之，笃行之。", key: true, cue: "《中庸》中写为学五个层次的句子是" },
        ],
    },
    {
        key: "《兰亭集序》·王羲之", src: "《兰亭集序》", author: "王羲之", dynasty: "晋", stage: "high", genre: "prose",
        lines: [
            { text: "永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭。", key: true, cue: "《兰亭集序》开篇交代集会时间与地点的句子是", motifs: ["干支"] },
            { text: "群贤毕至，少长咸集。", cue: "《兰亭集序》中写众多贤士与老少宾客齐聚会稽的句子是", key: true, motifs: ["对偶"] },
            { text: "仰观宇宙之大，俯察品类之盛。", key: true, cue: "《兰亭集序》中写仰观俯察、游目骋怀的句子是", highFreq: true },
            { text: "向之所欣，俯仰之间，已为陈迹。", key: true, cue: "《兰亭集序》中写欣悦转眼成旧迹的句子是", traps: { 迹: ["绩", "蹟"] } },
            { text: "固知一死生为虚诞，齐彭殇为妄作。", key: true, cue: "《兰亭集序》中批判虚无思想的句子是", traps: { 诞: ["涎", "延"], 殇: ["伤", "觞"] } },
        ],
    },
    {
        key: "《滕王阁序》·王勃", src: "《滕王阁序》", author: "王勃", dynasty: "唐", stage: "high", genre: "prose",
        lines: [
            { text: "星分翼轸，地接衡庐。", key: true, cue: "《滕王阁序》开篇写洪州星宿分野与地理连接的两句", motifs: ["星宿"] },
            { text: "物华天宝，龙光射牛斗之墟；人杰地灵，徐孺下陈蕃之榻。", cue: "《滕王阁序》中写当地物产华美、人才杰出，并借徐孺子典故的句子是", key: true, motifs: ["星宿"] },
            { text: "潦水尽而寒潭清，烟光凝而暮山紫。", cue: "《滕王阁序》中写秋水退尽、潭水清寒、暮山笼烟的句子是", key: true, traps: { 潦: ["涝", "缭"] }, motifs: ["颜色"] },
            { text: "落霞与孤鹜齐飞，秋水共长天一色。", key: true, cue: "《滕王阁序》中被誉为千古绝唱的秋景名句", traps: { 鹜: ["骛"] } },
            { text: "渔舟唱晚，响穷彭蠡之滨；雁阵惊寒，声断衡阳之浦。", cue: "《滕王阁序》中写渔歌与雁声传遍湖畔水滨的句子是", key: true },
            { text: "老当益壮，宁移白首之心；穷且益坚，不坠青云之志。", key: true, cue: "《滕王阁序》中写境遇虽困、志向愈坚的句子是", motifs: ["颜色"] },
        ],
    },

    /* ================= 高中 · 诗词曲 ================= */
    {
        key: "《静女》·佚名", src: "《静女》", author: "佚名", dynasty: "先秦", stage: "high", genre: "poem",
        lines: [
            { text: "静女其姝，俟我于城隅。", cue: "《静女》中写美丽女子在城角等候恋人的句子是", key: true, traps: { 姝: ["珠", "株"], 俟: ["候", "竟"] } },
            { text: "爱而不见，搔首踟蹰。", key: true, cue: "《静女》中写男子等不到姑娘、急得挠头的句子是", traps: { 踟: ["迟", "知"], 蹰: ["厨", "橱"] }, cont: true },
            { text: "彤管有炜，说怿女美。", cue: "《静女》中写小伙子赞美女子所赠红管光彩照人、喜爱其美的诗句是", key: true, traps: { 炜: ["伟", "讳"] } },
            { text: "自牧归荑，洵美且异。", cue: "《静女》中写女子从郊外采来初生茅草相赠、男子赞其美而奇特的诗句是", key: true, traps: { 荑: ["夷", "夷"], 洵: ["询", "旬"] } },
        ],
    },
    {
        key: "《无衣》·佚名", src: "《无衣》", author: "佚名", dynasty: "先秦", stage: "high", genre: "poem",
        lines: [
            { text: "岂曰无衣？与子同袍。王于兴师，修我戈矛。与子同仇！", key: true, cue: "《无衣》中写同仇敌忾、共赴战场的首章" },
        ],
    },
    {
        key: "《离骚》·屈原", src: "《离骚》", author: "屈原", dynasty: "先秦", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "新高考卷", note: "高频考查" }],
        lines: [
            { text: "摄提贞于孟陬兮，惟庚寅吾以降。", key: true, cue: "《离骚》开篇自述降生时令与日期的两句", motifs: ["干支"] },
            { text: "长太息以掩涕兮，哀民生之多艰。", key: true, cue: "《离骚》中写诗人叹息拭泪、忧民艰难的句子是" },
            { text: "亦余心之所善兮，虽九死其犹未悔。", key: true, cue: "《离骚》中写为心中美善纵死不悔的句子是", highFreq: true },
            { text: "伏清白以死直兮，固前圣之所厚。", key: true, cue: "《离骚》中写为清白正直而死、前圣所重的句子是", highFreq: true },
            { text: "路曼曼其修远兮，吾将上下而求索。", key: true, cue: "《离骚》中写前路漫长仍将上下求索的句子是" },
        ],
    },
    {
        key: "《涉江采芙蓉》·佚名", src: "《涉江采芙蓉》", author: "佚名", dynasty: "汉", stage: "high", genre: "poem",
        lines: [
            { text: "涉江采芙蓉，兰泽多芳草。", cue: "《涉江采芙蓉》中写渡江采莲、泽畔芳草茂盛的句子是", key: true, motifs: ["花名"] },
            { text: "采之欲遗谁？所思在远道。", key: true, cue: "《涉江采芙蓉》中写采花欲赠、所思在远方的句子是", cont: true },
            { text: "同心而离居，忧伤以终老。", key: true, cue: "《涉江采芙蓉》结尾写同心离居、忧伤终老的句子是" },
        ],
    },
    {
        key: "《短歌行》·曹操", src: "《短歌行》", author: "曹操", dynasty: "汉", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "周公吐哺，天下归心（高频）" }],
        lines: [
            { text: "对酒当歌，人生几何！", key: true, cue: "《短歌行》开篇感叹人生短暂的句子是" },
            { text: "譬如朝露，去日苦多。", key: true, cont: true, cue: "《短歌行》中以朝露喻人生短促的句子是", motifs: ["比喻"] },
            { text: "何以解忧？唯有杜康。", key: true, cue: "《短歌行》中以设问写借酒消愁的两句", highFreq: true },
            { text: "青青子衿，悠悠我心。", key: true, cue: "《短歌行》中借《诗经》写思慕贤才的句子是", traps: { 衿: ["襟", "衾"] }, motifs: ["颜色"] },
            { text: "明明如月，何时可掇？", cue: "《短歌行》中以明月作比、叹贤才难得的一句", key: true, traps: { 掇: ["辍", "缀"] }, motifs: ["比喻"] },
            { text: "越陌度阡，枉用相存。", cue: "《短歌行》中写贤才穿过纵横小路远道来访、屈驾问候的诗句是", key: true, traps: { 陌: ["佰", "百"] } },
            { text: "月明星稀，乌鹊南飞。", key: true, cue: "《短歌行》中写月夜乌鹊南飞的句子是", highFreq: true },
            { text: "绕树三匝，何枝可依？", cue: "《短歌行》中写乌鹊绕树盘旋、不知哪枝可栖身的两句是", key: true, cont: true, traps: { 匝: ["砸", "杂"] } },
            { text: "山不厌高，海不厌深。", cue: "《短歌行》中借山海喻招纳贤才之广的句子是", key: true, highFreq: true },
            { text: "周公吐哺，天下归心。", key: true, cue: "《短歌行》结尾以周公自比写求贤若渴的句子是", traps: { 哺: ["捕", "补"] }, cont: true, highFreq: true },
        ],
    },
    {
        key: "《归园田居·其一》·陶渊明", src: "《归园田居·其一》", author: "陶渊明", dynasty: "晋", stage: "high", genre: "poem",
        lines: [
            { text: "少无适俗韵，性本爱丘山。", cue: "《归园田居》中自述自幼不喜迎合世俗、本性爱慕山林的一句", key: true },
            { text: "误落尘网中，一去三十年。", cue: "《归园田居(其一)》中写自己误入官场尘网、离开田园多年的诗句是", key: true },
            { text: "羁鸟恋旧林，池鱼思故渊。", key: true, cue: "《归园田居》中以羁鸟池鱼自比、表达思念田园的两句", highFreq: true },
            { text: "榆柳荫后檐，桃李罗堂前。", cue: "《归园田居(其一)》中写榆树柳树遮荫后檐、桃树李树罗列堂前的诗句是", key: true, motifs: ["花名"], highFreq: true },
            { text: "暧暧远人村，依依墟里烟。", key: true, cue: "《归园田居》中写远村依稀、炊烟袅袅的句子是", traps: { 暧: ["暖", "嗳"], 墟: ["虚", "嘘"] }, highFreq: true },
            { text: "狗吠深巷中，鸡鸣桑树颠。", cue: "《归园田居》中以犬吠鸡鸣写村居安宁的句子是", key: true, traps: { 颠: ["巅", "掂"] } },
            { text: "久在樊笼里，复得返自然。", key: true, cue: "《归园田居》结尾写挣脱尘网重返自然的句子是" },
        ],
    },
    {
        key: "《拟行路难·其四》·鲍照", src: "《拟行路难·其四》", author: "鲍照", dynasty: "南朝", stage: "high", genre: "poem",
        lines: [
            { text: "泻水置平地，各自东西南北流。", key: true, cue: "《拟行路难》中以水喻人生各有际遇的句子是", highFreq: true },
            { text: "人生亦有命，安能行叹复坐愁？", cue: "《拟行路难》中以反问自解、叹命运既定的一句", key: true },
            { text: "心非木石岂无感？吞声踯躅不敢言。", key: true, cue: "《拟行路难》结尾写满腔感慨却不敢言说的句子是" },
        ],
    },
    {
        key: "《春江花月夜》·张若虚", src: "《春江花月夜》", author: "张若虚", dynasty: "唐", stage: "high", genre: "poem",
        lines: [
            { text: "春江潮水连海平，海上明月共潮生。", key: true, cue: "《春江花月夜》开篇写明月随潮涌生的句子是", motifs: ["季节"] },
            { text: "江畔何人初见月？江月何年初照人？", key: true, cue: "《春江花月夜》中对宇宙人生发出哲思追问的句子是" },
            { text: "人生代代无穷已，江月年年望相似。", cue: "《春江花月夜》中写人生代代相续、江月年年相似的句子是", key: true, traps: { 已: ["己", "巳"] }, cont: true },
            { text: "谁家今夜扁舟子？何处相思明月楼？", cue: "《春江花月夜》中写游子乘舟漂泊、思妇在明月楼中相思的两句是", key: true, traps: { 扁: ["偏", "篇"] } },
            { text: "此时相望不相闻，愿逐月华流照君。", cue: "《春江花月夜》中写两地相望而不可闻、愿随月光远照对方的句子是", key: true },
        ],
    },
    {
        key: "《山居秋暝》·王维", src: "《山居秋暝》", author: "王维", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "高频考查" }],
        lines: [
            { text: "空山新雨后，天气晚来秋。", cue: "《山居秋暝》开篇写雨后空山、秋意渐浓的句子是", key: true, motifs: ["季节"] },
            { text: "明月松间照，清泉石上流。", key: true, cue: "《山居秋暝》中写月照青松、泉流石上的句子是", cont: true },
            { text: "竹喧归浣女，莲动下渔舟。", key: true, cue: "《山居秋暝》中以声响与动态写浣女渔舟的句子是", traps: { 喧: ["宣", "暄"] }, motifs: ["花名"], cont: true },
            { text: "随意春芳歇，王孙自可留。", cue: "《山居秋暝》中写任春天的芳菲凋歇、自己仍愿留在山中的诗句是", key: true, cont: true, motifs: ["季节"], highFreq: true },
        ],
    },
    {
        key: "《蜀道难》·李白", src: "《蜀道难》", author: "李白", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "新高考卷", note: "高频考查" }],
        lines: [
            { text: "地崩山摧壮士死，然后天梯石栈相钩连。", cue: "《蜀道难》中写五丁开山神话、栈道始通的句子是", key: true, traps: { 摧: ["催", "崔"] } },
            { text: "上有六龙回日之高标，下有冲波逆折之回川。", key: true, cue: "《蜀道难》中写山高水险、极言其危的句子是", highFreq: true },
            { text: "青泥何盘盘，百步九折萦岩峦。", cue: "《蜀道难》中写青泥岭山路盘曲、百步九折绕山盘旋的两句是", key: true, traps: { 萦: ["莹", "萤"] } },
            { text: "剑阁峥嵘而崔嵬，一夫当关，万夫莫开。", key: true, cue: "《蜀道难》中写剑阁险要、易守难攻的句子是", traps: { 峥: ["挣", "净"], 嵬: ["伟", "违"] }, highFreq: true },
            { text: "侧身西望长咨嗟。", cue: "《蜀道难》中写行人侧身西望、长声叹息的一句是", key: true, traps: { 咨: ["资", "姿"] } },
            { text: "黄鹤之飞尚不得过，猿猱欲度愁攀援。", cue: "《蜀道难》中以黄鹤难飞、猿猴愁攀衬托蜀道高险的两句是", key: true, traps: { 猱: ["柔", "揉"] }, motifs: ["颜色"], highFreq: true },
            { text: "以手抚膺坐长叹。", key: true, cue: "《蜀道难》中写行人手抚胸口长叹、极言山高难行的一句", highFreq: true },
            { text: "飞湍瀑流争喧豗，砯崖转石万壑雷。", cue: "《蜀道难》中写急流瀑布轰鸣、冲击山崖如万壑雷鸣的两句是", key: true, highFreq: true },
            { text: "锦城虽云乐，不如早还家。", cue: "《蜀道难》中劝友人勿贪锦城之乐、及早归家的句子是", key: true, highFreq: true },
            { text: "扪参历井仰胁息。", key: true, cue: "《蜀道难》中写山高可摸星辰、使人屏息仰视的一句", highFreq: true },
        ],
    },
    {
        key: "《梦游天姥吟留别》·李白", src: "《梦游天姥吟留别》", author: "李白", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "新高考卷", note: "安能摧眉折腰事权贵（高频）" }],
        lines: [
            { text: "天姥连天向天横，势拔五岳掩赤城。", cue: "《梦游天姥吟留别》中写天姥山高连天、气势超过五岳遮蔽赤城的两句是", key: true },
            { text: "云青青兮欲雨，水澹澹兮生烟。", cue: "《梦游天姥吟留别》中写云色青黑将雨、水波荡漾生烟的句子是", key: true, traps: { 澹: ["淡", "赡"] } },
            { text: "霓为衣兮风为马，云之君兮纷纷而来下。", key: true, cue: "《梦游天姥吟留别》中写仙人以云霓为衣、御风而下的两句", motifs: ["比喻"] },
            { text: "忽魂悸以魄动，恍惊起而长嗟。", cue: "《梦游天姥吟留别》中写梦醒时惊魂动魄、恍然起身长叹的两句是", key: true, traps: { 悸: ["季", "寄"] } },
            { text: "安能摧眉折腰事权贵，使我不得开心颜！", key: true, cue: "《梦游天姥吟留别》中表现蔑视权贵、傲岸不屈的句子是", traps: { 摧: ["催", "崔"] }, highFreq: true },
        ],
    },
    {
        key: "《将进酒》·李白", src: "《将进酒》", author: "李白", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "天生我材必有用（高频）" }],
        lines: [
            { text: "君不见黄河之水天上来，奔流到海不复回。", key: true, cue: "《将进酒》开篇以黄河起兴感叹时光一去不返的句子是" },
            { text: "君不见高堂明镜悲白发，朝如青丝暮成雪。", key: true, cue: "《将进酒》中感叹时光催人老、青丝转眼成雪的两句", motifs: ["颜色", "比喻"] },
            { text: "人生得意须尽欢，莫使金樽空对月。", cue: "《将进酒》中劝人及时行乐、勿使金杯空对明月的句子是", key: true },
            { text: "天生我材必有用，千金散尽还复来。", key: true, cue: "《将进酒》中写自信豪迈的句子是", traps: { 材: ["才", "财"] } },
            { text: "钟鼓馔玉不足贵，但愿长醉不复醒。", cue: "《将进酒》中写诗人鄙弃豪门富贵、只愿长醉不醒的两句是", key: true, traps: { 馔: ["撰", "篆"] }, motifs: ["乐器"] },
            { text: "古来圣贤皆寂寞，惟有饮者留其名。", cue: "《将进酒》中写古来圣贤多不得志、唯饮者留名的句子是", key: true },
            { text: "五花马，千金裘，呼儿将出换美酒，与尔同销万古愁。", key: true, cue: "《将进酒》结尾写散尽千金消万古愁的句子是" },
        ],
    },
    {
        key: "《燕歌行》·高适", src: "《燕歌行》", author: "高适", dynasty: "唐", stage: "high", genre: "poem",
        lines: [
            { text: "战士军前半死生，美人帐下犹歌舞。", key: true, cue: "《燕歌行》中对比士兵浴血与将帅享乐的句子是", traps: { 犹: ["尤", "忧"] } },
            { text: "相看白刃血纷纷，死节从来岂顾勋。", cue: "《燕歌行》中写士卒血战、为节义而不计功勋的句子是", key: true, traps: { 勋: ["助", "匀"] } },
            { text: "少妇城南欲断肠，征人蓟北空回首。", key: true, cue: "《燕歌行》中写征人思妇两头相思的句子是", traps: { 蓟: ["剂", "鱼"] }, highFreq: true },
            { text: "君不见沙场征战苦，至今犹忆李将军！", key: true, cue: "《燕歌行》结尾追思良将的句子是" },
        ],
    },
    {
        key: "《蜀相》·杜甫", src: "《蜀相》", author: "杜甫", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "出师未捷身先死（高频）" }],
        lines: [
            { text: "丞相祠堂何处寻？锦官城外柏森森。", cue: "《蜀相》开篇写寻找诸葛武侯祠堂、在锦官城外见柏树茂密的两句是", key: true, highFreq: true },
            { text: "映阶碧草自春色，隔叶黄鹂空好音。", cue: "《蜀相》中以碧草黄鹂之景写祠堂寂寥的句子是", key: true, cont: true, traps: { 鹂: ["丽", "骊"] }, motifs: ["季节"], highFreq: true },
            { text: "三顾频烦天下计，两朝开济老臣心。", key: true, cue: "《蜀相》中概括诸葛亮一生功业的句子是", cont: true, highFreq: true },
            { text: "出师未捷身先死，长使英雄泪满襟。", key: true, cue: "《蜀相》结尾写壮志未酬、英雄落泪的句子是", cont: true, traps: { 襟: ["今", "禁"], 捷: ["婕", "睫"] }, highFreq: true },
        ],
    },
    {
        key: "《客至》·杜甫", src: "《客至》", author: "杜甫", dynasty: "唐", stage: "high", genre: "poem",
        lines: [
            { text: "舍南舍北皆春水，但见群鸥日日来。", cue: "《客至》中写草堂南北春水环绕、只有群鸥日日来访的两句是", key: true, motifs: ["季节"] },
            { text: "花径不曾缘客扫，蓬门今始为君开。", key: true, cue: "《客至》中写喜迎客至的句子是", traps: { 蓬: ["篷", "篷"] }, highFreq: true },
            { text: "盘飧市远无兼味，樽酒家贫只旧醅。", cue: "《客至》中写居处偏远、待客只有粗茶淡酒的句子是", key: true, cont: true, traps: { 飧: ["餐", "食"], 醅: ["陪", "培"] } },
            { text: "肯与邻翁相对饮，隔篱呼取尽余杯。", cue: "《客至》中写邀邻家老翁隔篱对饮、共尽余杯的两句是", key: true, cont: true },
        ],
    },
    {
        key: "《登高》·杜甫", src: "《登高》", author: "杜甫", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "万里悲秋常作客（高频）" }],
        lines: [
            { text: "风急天高猿啸哀，渚清沙白鸟飞回。", cue: "《登高》开篇写风急天高、猿啸鸟回的句子是", key: true, traps: { 渚: ["诸", "煮"] }, highFreq: true },
            { text: "无边落木萧萧下，不尽长江滚滚来。", key: true, cue: "《登高》中写秋景苍茫辽阔、气势雄浑的句子是", cont: true, motifs: ["对偶"], highFreq: true },
            { text: "万里悲秋常作客，百年多病独登台。", key: true, cue: "《登高》中写漂泊多病、独自登台的句子是", traps: { 作: ["做", "坐"] }, motifs: ["季节"], cont: true },
            { text: "艰难苦恨繁霜鬓，潦倒新停浊酒杯。", cue: "《登高》尾联写因艰难潦倒而白发日多、因病戒酒的句子是", key: true, traps: { 鬓: ["宾", "滨"], 潦: ["涝", "缭"] }, cont: true },
        ],
    },
    {
        key: "《登岳阳楼》·杜甫", src: "《登岳阳楼》", author: "杜甫", dynasty: "唐", stage: "high", genre: "poem",
        lines: [
            { text: "昔闻洞庭水，今上岳阳楼。", cue: "《登岳阳楼》中写昔日听闻洞庭湖、如今登上岳阳楼的两句是", key: true },
            { text: "吴楚东南坼，乾坤日夜浮。", key: true, cue: "《登岳阳楼》中写洞庭裂楚分吴、吞吐日月的句子是", traps: { 坼: ["拆", "柝"] }, cont: true, highFreq: true },
            { text: "戎马关山北，凭轩涕泗流。", cue: "《登岳阳楼》中写北方战事未息、凭窗涕泪交流的两句是", key: true },
        ],
    },
    {
        key: "《琵琶行》·白居易", src: "《琵琶行》", author: "白居易", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 2026, q: "全国二卷", note: "五陵年少争缠头，一曲红绡不知数" }],
        lines: [
            { text: "浔阳江头夜送客，枫叶荻花秋瑟瑟。", cue: "《琵琶行》开篇写夜送客于江头、枫叶荻花秋意萧瑟的句子是", key: true, traps: { 荻: ["获", "狄"] }, motifs: ["季节"] },
            { text: "主人下马客在船，举酒欲饮无管弦。", key: true, cue: "《琵琶行》中写主客同下马登船、举酒却无音乐助兴的两句", motifs: ["互文"] },
            { text: "千呼万唤始出来，犹抱琵琶半遮面。", key: true, cue: "《琵琶行》中写琵琶女羞怯出场的名句", motifs: ["乐器"] },
            { text: "琵琶声停欲语迟。", cue: "《琵琶行》中写诗人询问弹者、琵琶声停而弹者欲语迟疑的一句是", key: true },
            { text: "转轴拨弦三两声，未成曲调先有情。", key: true, cue: "《琵琶行》中写调弦校音、情已先至的句子是", traps: { 轴: ["舟", "压"] } },
            { text: "轻拢慢捻抹复挑，初为《霓裳》后《六幺》。", key: true, cue: "《琵琶行》中写琵琶女技法娴熟、先奏两首名曲的两句", highFreq: true },
            { text: "似诉平生不得志，低眉信手续续弹。", key: true, cue: "《琵琶行》中写弦声似诉平生不得志、低眉连续弹奏的两句", highFreq: true },
            { text: "大弦嘈嘈如急雨，小弦切切如私语。", key: true, cue: "《琵琶行》中以比喻写弦音粗重与轻细的句子是", motifs: ["比喻"] },
            { text: "嘈嘈切切错杂弹，大珠小珠落玉盘。", key: true, cue: "《琵琶行》中写弦音交错如珠落玉盘的名句", cont: true, motifs: ["比喻"] },
            { text: "间关莺语花底滑，幽咽泉流冰下难。", cue: "《琵琶行》中用莺语花底、泉流冰下比喻乐声清脆婉转与低回呜咽的两句是", key: true, cont: true, motifs: ["比喻"] },
            { text: "别有幽愁暗恨生，此时无声胜有声。", key: true, cue: "《琵琶行》中写无声胜有声的名句", traps: { 幽: ["悠", "忧"] }, highFreq: true },
            { text: "东船西舫悄无言，唯见江心秋月白。", cue: "《琵琶行》中写听众屏息、唯见江心秋月的句子是", key: true },
            { text: "沉吟放拨插弦中，整顿衣裳起敛容。", key: true, cue: "《琵琶行》中写琵琶女收拨整理衣裳、准备自述身世的两句", highFreq: true },
            { text: "五陵年少争缠头，一曲红绡不知数。", key: true, cue: "《琵琶行》中写琵琶女当年受豪贵追捧的一句(2026 全国二卷考查)", traps: { 绡: ["宵", "销"] }, highFreq: true },
            { text: "我闻琵琶已叹息，又闻此语重唧唧。", cue: "《琵琶行》中写诗人听了琵琶曲叹息、又听了琵琶女身世诉说更加感慨的两句是", key: true },
            { text: "同是天涯沦落人，相逢何必曾相识！", key: true, cue: "《琵琶行》中写诗人与琵琶女同病相怜的名句" },
            { text: "去来江口守空船，绕船月明江水寒。", key: true, cue: "《琵琶行》中写琵琶女独守空船的句子是" },
            { text: "座中泣下谁最多？江州司马青衫湿。", key: true, cue: "《琵琶行》结尾写诗人泪湿青衫的句子是", traps: { 湿: ["温", "嘘"] }, highFreq: true },
        ],
    },
    {
        key: "《李凭箜篌引》·李贺", src: "《李凭箜篌引》", author: "李贺", dynasty: "唐", stage: "high", genre: "poem",
        lines: [
            { text: "吴丝蜀桐张高秋，空山凝云颓不流。", cue: "《李凭箜篌引》开篇点明箜篌材质、演奏时节并写乐声使流云凝滞的两句是", key: true, traps: { 凝: ["疑", "拟"] } },
            { text: "昆山玉碎凤凰叫，芙蓉泣露香兰笑。", key: true, cue: "《李凭箜篌引》中以声写乐、惊天地泣鬼神的句子是", motifs: ["花名"] },
            { text: "十二门前融冷光，二十三丝动紫皇。", cue: "《李凭箜篌引》中写箜篌声使长安城门寒光消融、感动天帝的两句是", key: true, traps: { 皇: ["黄", "煌"] }, highFreq: true },
            { text: "女娲炼石补天处，石破天惊逗秋雨。", key: true, cue: "《李凭箜篌引》中写乐声惊天动地的句子是", traps: { 娲: ["窝", "涡"] }, highFreq: true },
        ],
    },
    {
        key: "《锦瑟》·李商隐", src: "《锦瑟》", author: "李商隐", dynasty: "唐", stage: "high", genre: "poem",
        examObs: [{ y: 2022, q: "新高考I卷", note: "沧海月明珠有泪，蓝田日暖玉生烟(待核)" }],
        lines: [
            { text: "锦瑟无端五十弦，一弦一柱思华年。", key: true, cue: "《锦瑟》开篇借瑟弦写追忆年华的句子是", motifs: ["乐器"], highFreq: true },
            { text: "庄生晓梦迷蝴蝶，望帝春心托杜鹃。", key: true, cue: "《锦瑟》中连用典故写迷惘哀怨的句子是", cont: true, motifs: ["季节"] },
            { text: "沧海月明珠有泪，蓝田日暖玉生烟。", key: true, cue: "《锦瑟》中写美好事物可望而不可即的句子是", traps: { 沧: ["苍", "仓"] }, cont: true, highFreq: true },
            { text: "此情可待成追忆，只是当时已惘然。", cue: "《锦瑟》尾联写此情本可待成追忆、当时却已怅惘的句子是", key: true, traps: { 惘: ["罔", "网"] }, cont: true },
        ],
    },
    {
        key: "《马嵬·其二》·李商隐", src: "《马嵬·其二》", author: "李商隐", dynasty: "唐", stage: "high", genre: "poem",
        lines: [
            { text: "海外徒闻更九州，他生未卜此生休。", cue: "《马嵬(其二)》中写海外仙境之说虚妄、来生难卜而此生缘分已尽的两句是", key: true, traps: { 卜: ["朴", "补"] } },
            { text: "如何四纪为天子，不及卢家有莫愁。", key: true, cue: "《马嵬》结尾讽刺天子不如百姓家夫妻相守的句子是" },
        ],
    },
    {
        key: "《望海潮》·柳永", src: "《望海潮》", author: "柳永", dynasty: "宋", stage: "high", genre: "poem",
        examObs: [{ y: 2025, q: "全国一卷", note: "烟柳画桥，风帘翠幕" }],
        lines: [
            { text: "东南形胜，三吴都会，钱塘自古繁华。", key: true, cue: "《望海潮》开篇总括杭州形胜与繁华的句子是" },
            { text: "烟柳画桥，风帘翠幕，参差十万人家。", key: true, cue: "《望海潮》中写烟柳画桥、人烟繁盛的一句(2025 全国一卷考查)", cont: true, highFreq: true },
            { text: "云树绕堤沙，怒涛卷霜雪，天堑无涯。", cue: "《望海潮》中写高树绕堤、怒涛如雪的句子是", key: true, cont: true, traps: { 堑: ["暂", "斩"] } },
            { text: "市列珠玑，户盈罗绮，竞豪奢。", cue: "《望海潮》中写市集珠宝罗列、家家绫罗争豪的句子是", key: true, traps: { 玑: ["机", "矶"] } },
            { text: "重湖叠巘清嘉，有三秋桂子，十里荷花。", key: true, cue: "《望海潮》中写湖山桂荷的千古名句", cont: true, traps: { 巘: ["献", "溪"] }, motifs: ["花名","季节"] },
        ],
    },
    {
        key: "《桂枝香·金陵怀古》·王安石", src: "《桂枝香·金陵怀古》", author: "王安石", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "登临送目，正故国晚秋，天气初肃。", cue: "《桂枝香·金陵怀古》开篇写登高远眺、故都正值晚秋初肃的句子是", key: true },
            { text: "千里澄江似练，翠峰如簇。", key: true, cue: "《桂枝香》中写澄江如练、翠峰如簇的句子是", traps: { 簇: ["族", "蔟"] }, motifs: ["比喻"] },
            { text: "六朝旧事随流水，但寒烟衰草凝绿。", key: true, cue: "《桂枝香》中借六朝旧事抒怀的句子是" },
        ],
    },
    {
        key: "《江城子·乙卯正月二十日夜记梦》·苏轼", src: "《江城子·乙卯正月二十日夜记梦》", author: "苏轼", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "十年生死两茫茫，不思量，自难忘。", key: true, cue: "《江城子》开篇写十年生死相隔的悼亡名句" },
            { text: "千里孤坟，无处话凄凉。", cue: "《江城子·乙卯正月二十日夜记梦》中写亡妻孤坟远在千里、无处诉说凄凉的两句是", key: true, cont: true },
            { text: "纵使相逢应不识，尘满面，鬓如霜。", cue: "《江城子·乙卯正月二十日夜记梦》中写即使相逢也认不出、只因风尘满面鬓发如霜的句子是", key: true, traps: { 鬓: ["宾", "滨"] }, motifs: ["比喻"] },
            { text: "相顾无言，惟有泪千行。", cue: "《江城子·乙卯正月二十日夜记梦》中写梦中与亡妻相见、相对无言唯有泪流千行的句子是", key: true },
        ],
    },
    {
        key: "《念奴娇·赤壁怀古》·苏轼", src: "《念奴娇·赤壁怀古》", author: "苏轼", dynasty: "宋", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "樯橹灰飞烟灭（高频）" }],
        lines: [
            { text: "大江东去，浪淘尽，千古风流人物。", key: true, cue: "《念奴娇》开篇写大江东去、怀想千古人物的句子是" },
            { text: "乱石穿空，惊涛拍岸，卷起千堆雪。", key: true, cue: "《念奴娇》中写赤壁奇险江景的句子是", highFreq: true },
            { text: "羽扇纶巾，谈笑间，樯橹灰飞烟灭。", key: true, cue: "《念奴娇》中写周瑜从容破敌的句子是", traps: { 纶: ["伦", "论"], 樯: ["墙", "酱"] }, highFreq: true },
            { text: "人生如梦，一尊还酹江月。", cue: "《念奴娇·赤壁怀古》结句感叹人生如梦、以酒祭江的句子是", key: true, traps: { 酹: ["泪", "类"] }, motifs: ["比喻"], highFreq: true },
        ],
    },
    {
        key: "《定风波》·苏轼", src: "《定风波》", author: "苏轼", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "莫听穿林打叶声，何妨吟啸且徐行。", cue: "《定风波》中写不理会风雨穿林、从容吟啸而行的句子是", key: true },
            { text: "竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。", key: true, cue: "《定风波》中写任凭风雨、泰然自若的句子是", traps: { 芒: ["茫", "氓"] }, cont: true },
            { text: "回首向来萧瑟处，归去，也无风雨也无晴。", key: true, cue: "《定风波》结尾写宠辱不惊的句子是", traps: { 萧: ["箫", "潇"] }, highFreq: true },
        ],
    },
    {
        key: "《登快阁》·黄庭坚", src: "《登快阁》", author: "黄庭坚", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "痴儿了却公家事，快阁东西倚晚晴。", cue: "《登快阁》中写诗人办完公事、登快阁倚栏赏晚晴的两句是", key: true, traps: { 倚: ["椅", "奇"] } },
            { text: "落木千山天远大，澄江一道月分明。", key: true, cue: "《登快阁》中写秋景澄澈、天地开阔的句子是", cont: true, highFreq: true },
            { text: "朱弦已为佳人绝，青眼聊因美酒横。", cue: "《登快阁》中借伯牙绝弦、阮籍青眼典故写知音难觅、唯借美酒遣怀的两句是", key: true, cont: true },
        ],
    },
    {
        key: "《鹊桥仙》·秦观", src: "《鹊桥仙》", author: "秦观", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "纤云弄巧，飞星传恨，银汉迢迢暗度。", cue: "《鹊桥仙》开篇写纤云流星、银河暗渡的句子是", key: true, traps: { 迢: ["条", "苕"] } },
            { text: "金风玉露一相逢，便胜却人间无数。", key: true, cue: "《鹊桥仙》中写相逢胜过人间的句子是", cont: true },
            { text: "两情若是久长时，又岂在朝朝暮暮。", key: true, cue: "《鹊桥仙》结尾写真情不在朝夕的名句", traps: { 暮: ["幕", "墓"] }, highFreq: true },
            { text: "佳期如梦，忍顾鹊桥归路。", key: true, cue: "《鹊桥仙》中写相会如梦幻、不忍回望归路的两句", highFreq: true },
        ],
    },
    {
        key: "《苏幕遮》·周邦彦", src: "《苏幕遮》", author: "周邦彦", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "叶上初阳干宿雨，水面清圆，一一风荷举。", key: true, cue: "《苏幕遮》中写荷叶出水亭亭如举的句子是", motifs: ["花名"], highFreq: true },
            { text: "五月渔郎相忆否？小楫轻舟，梦入芙蓉浦。", cue: "《苏幕遮》中写词人梦回故乡、泛舟芙蓉浦并问渔郎是否思念自己的句子是", key: true, traps: { 楫: ["辑", "揖"], 浦: ["铺", "圃"] } },
        ],
    },
    {
        key: "《声声慢》·李清照", src: "《声声慢》", author: "李清照", dynasty: "宋", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国卷", note: "高频考查" }],
        lines: [
            { text: "寻寻觅觅，冷冷清清，凄凄惨惨戚戚。", key: true, cue: "《声声慢》开篇十四叠字写愁绪的句子是", traps: { 凄: ["萋", "妻"] } },
            { text: "三杯两盏淡酒，怎敌他、晚来风急！", cue: "《声声慢》中写几杯淡酒抵不住晚风急吹、难以排遣愁绪的词句是", key: true, traps: { 盏: ["站", "浅"] } },
            { text: "满地黄花堆积，憔悴损，如今有谁堪摘？", cue: "《声声慢》中写满地菊花堆积凋残、如今无人采摘的词句是", key: true, traps: { 憔: ["瞧", "樵"] }, motifs: ["花名"] },
            { text: "梧桐更兼细雨，到黄昏、点点滴滴。", cue: "《声声慢》中写梧桐细雨、黄昏点滴的句子是", key: true },
            { text: "这次第，怎一个愁字了得！", key: true, cue: "《声声慢》结尾直抒愁怀的句子是", cont: true },
        ],
    },
    {
        key: "《书愤》·陆游", src: "《书愤》", author: "陆游", dynasty: "宋", stage: "high", genre: "poem",
        examObs: [{ y: 2025, q: "全国一卷", note: "楼船夜雪瓜洲渡，铁马秋风大散关" }],
        lines: [
            { text: "早岁那知世事艰，中原北望气如山。", cue: "《书愤》中写年轻时不谙世事艰难、北望中原豪气如山的两句是", key: true, motifs: ["比喻"] },
            { text: "楼船夜雪瓜洲渡，铁马秋风大散关。", key: true, cue: "《书愤》中追忆抗金壮景的一句(2025 全国一卷考查)", cont: true, highFreq: true },
            { text: "塞上长城空自许，镜中衰鬓已先斑。", cue: "《书愤》中自叹报国壮志落空、镜中双鬓已斑的句子是", key: true, traps: { 鬓: ["宾", "滨"] }, cont: true },
            { text: "出师一表真名世，千载谁堪伯仲间！", key: true, cue: "《书愤》结尾以诸葛亮自勉的句子是", traps: { 堪: ["斟", "甚"] }, cont: true },
        ],
    },
    {
        key: "《临安春雨初霁》·陆游", src: "《临安春雨初霁》", author: "陆游", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "小楼一夜听春雨，深巷明朝卖杏花。", key: true, cue: "《临安春雨初霁》中写江南春色的名句", motifs: ["花名","季节"], highFreq: true },
            { text: "矮纸斜行闲作草，晴窗细乳戏分茶。", cue: "《临安春雨初霁》中写客居杭州时闲来在短纸上写草书、晴窗下分茶消遣的两句是", key: true, cont: true, highFreq: true },
            { text: "素衣莫起风尘叹，犹及清明可到家。", cue: "《临安春雨初霁》中写诗人劝慰自己莫叹京城风尘、清明前还能赶回家的两句是", key: true, cont: true },
        ],
    },
    {
        key: "《念奴娇·过洞庭》·张孝祥", src: "《念奴娇·过洞庭》", author: "张孝祥", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "素月分辉，明河共影，表里俱澄澈。", key: true, cue: "《念奴娇·过洞庭》中写表里澄澈、肝胆晶莹的句子是" },
            { text: "悠然心会，妙处难与君说。", key: true, cue: "《念奴娇·过洞庭》中写妙悟难以言传的句子是" },
            { text: "短发萧骚襟袖冷，稳泛沧浪空阔。", cue: "《念奴娇·过洞庭》中写头发稀疏、衣袖生凉，却安稳泛舟于空阔湖面的两句是", key: true, traps: { 襟: ["今", "禁"], 沧: ["苍", "仓"] } },
        ],
    },
    {
        key: "《永遇乐·京口北固亭怀古》·辛弃疾", src: "《永遇乐·京口北固亭怀古》", author: "辛弃疾", dynasty: "宋", stage: "high", genre: "poem",
        examObs: [{ y: 0, q: "全国二卷", note: "金戈铁马，气吞万里如虎" }],
        lines: [
            { text: "千古江山，英雄无觅，孙仲谋处。", cue: "《永遇乐》开篇写江山依旧而英雄难觅的句子是", key: true },
            { text: "舞榭歌台，风流总被，雨打风吹去。", cue: "《永遇乐·京口北固亭怀古》中写昔日歌舞楼台与英雄业绩都被风雨吹打而去的词句是", key: true, traps: { 榭: ["谢", "税"] } },
            { text: "金戈铁马，气吞万里如虎。", key: true, cue: "《永遇乐》中写刘裕北伐气势的句子是", motifs: ["比喻"], highFreq: true },
            { text: "四十三年，望中犹记，烽火扬州路。", key: true, cue: "《永遇乐》中写北望烽火、追忆当年的句子是" },
            { text: "元嘉草草，封狼居胥，赢得仓皇北顾。", cue: "《永遇乐·京口北固亭怀古》中借刘义隆草率北伐、企图封狼居胥却仓皇败退的典故讽今的句子是", key: true, traps: { 胥: ["虚", "婿"] } },
            { text: "凭谁问：廉颇老矣，尚能饭否？", key: true, cue: "《永遇乐》结尾以廉颇自况的句子是", traps: { 廉: ["镰", "兼"], 颇: ["坡", "波"] } },
        ],
    },
    {
        key: "《菩萨蛮·书江西造口壁》·辛弃疾", src: "《菩萨蛮·书江西造口壁》", author: "辛弃疾", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "郁孤台下清江水，中间多少行人泪。", cue: "《菩萨蛮·书江西造口壁》中写郁孤台下的赣江水，其中多少是逃难行人的眼泪的两句是", key: true },
            { text: "青山遮不住，毕竟东流去。", key: true, cue: "《菩萨蛮》中写正义终不可阻挡的句子是" },
            { text: "江晚正愁余，山深闻鹧鸪。", cue: "《菩萨蛮·书江西造口壁》中写傍晚江上正愁苦、又听深山鹧鸪鸣叫的两句是", key: true },
        ],
    },
    {
        key: "《青玉案·元夕》·辛弃疾", src: "《青玉案·元夕》", author: "辛弃疾", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "东风夜放花千树，更吹落、星如雨。", key: true, cue: "《青玉案》中写元夕灯火如星雨的句子是", motifs: ["比喻"] },
            { text: "蛾儿雪柳黄金缕，笑语盈盈暗香去。", cue: "《青玉案·元夕》中写元宵女子头戴华丽饰物、谈笑盈盈带着暗香远去的词句是", key: true, traps: { 蛾: ["娥", "俄"] } },
            { text: "众里寻他千百度，蓦然回首，那人却在，灯火阑珊处。", key: true, cue: "《青玉案》结尾写蓦然回首的名句", traps: { 蓦: ["幕", "慕"], 阑: ["栏", "澜"] } },
        ],
    },
    {
        key: "《扬州慢》·姜夔", src: "《扬州慢》", author: "姜夔", dynasty: "宋", stage: "high", genre: "poem",
        lines: [
            { text: "淮左名都，竹西佳处，解鞍少驻初程。", cue: "《扬州慢》开篇点明扬州是淮左名都、竹西佳处，并写自己解鞍稍作停留的句子是", key: true, traps: { 鞍: ["按", "案"] } },
            { text: "过春风十里，尽荠麦青青。", key: true, cue: "《扬州慢》中写扬州劫后荒芜的句子是", traps: { 荠: ["齐", "济"] }, cont: true, highFreq: true },
            { text: "自胡马窥江去后，废池乔木，犹厌言兵。", cue: "《扬州慢》中写金兵南侵后，扬州废池乔木都厌谈战事的句子是", key: true },
            { text: "二十四桥仍在，波心荡、冷月无声。", key: true, cue: "《扬州慢》中写桥在月冷、物是人非的句子是" },
            { text: "念桥边红药，年年知为谁生。", cue: "《扬州慢》结句写桥边芍药年年盛开却无人欣赏的句子是", key: true, cont: true },
        ],
    },
    {
        key: "《朝天子·咏喇叭》·王磐", src: "《朝天子·咏喇叭》", author: "王磐", dynasty: "明", stage: "high", genre: "poem",
        lines: [
            { text: "喇叭，唢呐，曲儿小腔儿大。", key: true, cue: "《朝天子》中讽刺宦官装腔作势的句子是", traps: { 唢: ["锁", "琐"] }, motifs: ["乐器"] },
        ],
    },

    /* ================= 初中 · 高频必背篇目 ================= */
    {
        key: "《关雎》·佚名", src: "《关雎》", author: "佚名", dynasty: "先秦", stage: "junior", genre: "poem",
        lines: [
            { text: "关关雎鸠，在河之洲。", cue: "《关雎》开篇以水鸟和鸣起兴的句子是", key: true, traps: { 雎: ["睢", "准"], 洲: ["州", "舟"] } },
            { text: "窈窕淑女，君子好逑。", key: true, cue: "《关雎》中写文静美好的女子是君子佳偶的句子是", traps: { 逑: ["求", "球"] }, cont: true },
            { text: "琴瑟友之，钟鼓乐之。", key: true, cue: "《关雎》中写以琴瑟钟鼓亲近取悦淑女的两句", highFreq: true },
        ],
    },
    {
        key: "《蒹葭》·佚名", src: "《蒹葭》", author: "佚名", dynasty: "先秦", stage: "junior", genre: "poem",
        lines: [
            { text: "蒹葭苍苍，白露为霜。", key: true, cue: "《蒹葭》开篇起兴的句子是", traps: { 蒹: ["兼", "谦"], 葭: ["佳", "家"] } },
            { text: "所谓伊人，在水一方。", key: true, cue: "《蒹葭》中写心上人在水那头的句子是", cont: true },
        ],
    },
    {
        key: "《十五从军征》·佚名", src: "《十五从军征》", author: "佚名", dynasty: "汉", stage: "junior", genre: "poem",
        lines: [
            { text: "十五从军征，八十始得归。", key: true, cue: "《十五从军征》开篇写服役之久的句子是" },
            { text: "遥看是君家，松柏冢累累。", cue: "《十五从军征》中写老兵远望自家所在、却见松柏丛中坟墓累累的两句是", key: true, traps: { 冢: ["棕", "锺"] } },
        ],
    },
    {
        key: "《木兰诗》·北朝民歌", src: "《木兰诗》", author: "北朝民歌", dynasty: "北朝", stage: "junior", genre: "poem",
        lines: [
            { text: "东市买骏马，西市买鞍鞯，南市买辔头，北市买长鞭。", key: true, cue: "《木兰诗》中写四处采办行装、互文见义的四句", motifs: ["互文"] },
            { text: "万里赴戎机，关山度若飞。", key: true, cue: "《木兰诗》中写木兰奔赴战场的句子", traps: { 戎: ["戍", "戒"], 度: ["渡"] }, motifs: ["比喻"] },
            { text: "将军百战死，壮士十年归。", key: true, cue: "《木兰诗》中写征战漫长惨烈的句子是", motifs: ["互文"] },
            { text: "开我东阁门，坐我西阁床。", key: true, cue: "《木兰诗》中写木兰归家开阁入室、互文见义的两句", motifs: ["互文"] },
            { text: "当窗理云鬓，对镜帖花黄。", key: true, cue: "《木兰诗》中写木兰当窗对镜梳妆的两句", motifs: ["互文", "对偶"] },
            { text: "雄兔脚扑朔，雌兔眼迷离。", cue: "《木兰诗》结尾以雄兔雌兔脚乱眼迷、难以分辨作比的两句是", key: true, traps: { 朔: ["溯", "塑"] } },
        ],
    },
    {
        key: "《卖炭翁》·白居易", src: "《卖炭翁》", author: "白居易", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "满面尘灰烟火色，两鬓苍苍十指黑。", cue: "《卖炭翁》中写卖炭翁满脸尘灰烟火色、两鬓斑白十指乌黑的两句是", key: true, traps: { 鬓: ["宾", "滨"] } },
            { text: "可怜身上衣正单，心忧炭贱愿天寒。", key: true, cue: "《卖炭翁》中写矛盾心理、令人心酸的句子是" },
            { text: "一车炭，千余斤，宫使驱将惜不得。", cue: "《卖炭翁》中写一车炭重千余斤，却被宫使强行牵走、老翁心疼却无可奈何的句子是", key: true, traps: { 驱: ["躯", "区"] } },
            { text: "半匹红纱一丈绫，系向牛头充炭直。", key: true, cue: "《卖炭翁》中写宫使强行掠夺的句子是" },
        ],
    },
    {
        key: "《饮酒·其五》·陶渊明", src: "《饮酒·其五》", author: "陶渊明", dynasty: "晋", stage: "junior", genre: "poem",
        lines: [
            { text: "问君何能尔？心远地自偏。", cue: "《饮酒》中自问何以能如此、答以心境高远则地自偏的句子是", key: true },
            { text: "采菊东篱下，悠然见南山。", key: true, cue: "《饮酒》中写物我两忘的千古名句", cont: true, traps: { 篱: ["离", "璃"] }, motifs: ["花名"] },
            { text: "山气日夕佳，飞鸟相与还。", cue: "《饮酒(其五)》中写傍晚山间云气美好、飞鸟结伴归巢的两句是", key: true, cont: true },
            { text: "此中有真意，欲辨已忘言。", cue: "《饮酒》结句写景中自有真意、欲说而忘言的句子是", key: true, cont: true },
        ],
    },
    {
        key: "《送杜少府之任蜀州》·王勃", src: "《送杜少府之任蜀州》", author: "王勃", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "海内存知己，天涯若比邻。", key: true, cue: "《送杜少府》中写友情不受距离阻隔的名句", traps: { 涯: ["崖", "崖"] }, motifs: ["对偶", "比喻"] },
        ],
    },
    {
        key: "《次北固山下》·王湾", src: "《次北固山下》", author: "王湾", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "客路青山外，行舟绿水前。", cue: "《次北固山下》中写旅人旅途在青山之外、行舟于绿水之前的两句是" },
            { text: "潮平两岸阔，风正一帆悬。", cue: "《次北固山下》中写春潮平阔、顺风悬帆的句子是", key: true, cont: true, traps: { 悬: ["县", "县"] }, highFreq: true },
            { text: "海日生残夜，江春入旧年。", key: true, cue: "《次北固山下》中写新旧交替、时序更迭的名句", cont: true, highFreq: true },
            { text: "乡书何处达？归雁洛阳边。", cue: "《次北固山下》中写家书不知何时送达、托北归大雁带到洛阳的两句是", key: true, cont: true, traps: { 雁: ["燕", "彦"] } },
        ],
    },
    {
        key: "《使至塞上》·王维", src: "《使至塞上》", author: "王维", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "征蓬出汉塞，归雁入胡天。", cue: "《使至塞上》中诗人以随风飘飞的蓬草、北归大雁自比的两句是", key: true, traps: { 蓬: ["篷", "篷"], 雁: ["燕", "彦"] } },
            { text: "大漠孤烟直，长河落日圆。", key: true, cue: "《使至塞上》中被王国维赞为「千古壮观」的名句" },
        ],
    },
    {
        key: "《闻王昌龄左迁龙标遥有此寄》·李白", src: "《闻王昌龄左迁龙标遥有此寄》", author: "李白", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "我寄愁心与明月，随君直到夜郎西。", key: true, cue: "《闻王昌龄左迁》中托月寄愁的句子是", traps: { 郎: ["朗", "廊"] } },
        ],
    },
    {
        key: "《望岳》·杜甫", src: "《望岳》", author: "杜甫", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "造化钟神秀，阴阳割昏晓。", key: true, cue: "《望岳》中写泰山神奇秀丽、分割明暗的句子是", traps: { 割: ["害", "谷"] } },
            { text: "会当凌绝顶，一览众山小。", key: true, cue: "《望岳》中写俯瞰一切的雄心的句子是" },
        ],
    },
    {
        key: "《春望》·杜甫", src: "《春望》", author: "杜甫", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "国破山河在，城春草木深。", key: true, cue: "《春望》开篇写国都残破而山河依旧、春城草木荒芜的两句" },
            { text: "感时花溅泪，恨别鸟惊心。", key: true, cue: "《春望》中借花鸟写忧国伤时的句子是" },
            { text: "烽火连三月，家书抵万金。", key: true, cue: "《春望》中写战乱家信珍贵的句子是", traps: { 抵: ["低", "底"] }, cont: true },
        ],
    },
    {
        key: "《登飞来峰》·王安石", src: "《登飞来峰》", author: "王安石", dynasty: "宋", stage: "junior", genre: "poem",
        lines: [
            { text: "飞来山上千寻塔，闻说鸡鸣见日升。", cue: "《登飞来峰》中写飞来峰上高塔千寻、传说鸡鸣时可见日出的两句是", key: true },
            { text: "不畏浮云遮望眼，自缘身在最高层。", key: true, cue: "《登飞来峰》中写高瞻远瞩、无惧阻挠的句子是" },
        ],
    },
    {
        key: "《酬乐天扬州初逢席上见赠》·刘禹锡", src: "《酬乐天扬州初逢席上见赠》", author: "刘禹锡", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "沉舟侧畔千帆过，病树前头万木春。", key: true, cue: "《酬乐天》中蕴含新事物必取代旧事物哲理的名句", traps: { 畔: ["叛", "拌"] }, motifs: ["比喻", "对偶"] },
            { text: "巴山楚水凄凉地，二十三年弃置身。", key: true, cue: "《酬乐天扬州初逢席上见赠》中交代贬谪之地偏僻与时间之久的两句", highFreq: true },
            { text: "今日听君歌一曲，暂凭杯酒长精神。", cue: "《酬乐天扬州初逢席上见赠》中写今日听友人吟诗一曲、暂且借杯酒振作精神的两句是", key: true, traps: { 暂: ["崭", "渐"] } },
        ],
    },
    {
        key: "《赤壁》·杜牧", src: "《赤壁》", author: "杜牧", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "东风不与周郎便，铜雀春深锁二乔。", key: true, cue: "《赤壁》中假设东风不助周瑜的句子是", traps: { 雀: ["鹊", "崔"], 乔: ["桥", "侨"] } },
        ],
    },
    {
        key: "《泊秦淮》·杜牧", src: "《泊秦淮》", author: "杜牧", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "烟笼寒水月笼沙，夜泊秦淮近酒家。", cue: "《泊秦淮》中写烟雾月色笼罩秦淮寒水沙洲、夜晚停船靠近酒家的两句是", key: true, traps: { 笼: ["茏", "拢"] }, motifs: ["互文"] },
            { text: "商女不知亡国恨，隔江犹唱后庭花。", key: true, cue: "《泊秦淮》中借歌女讽喻时政的句子是", traps: { 犹: ["尤", "忧"] }, cont: true },
        ],
    },
    {
        key: "《夜雨寄北》·李商隐", src: "《夜雨寄北》", author: "李商隐", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "君问归期未有期，巴山夜雨涨秋池。", cue: "《夜雨寄北》中写对方询问归期而自己归期未定、巴山夜雨涨满秋池的两句是", key: true, traps: { 涨: ["张", "帐"] } },
            { text: "何当共剪西窗烛，却话巴山夜雨时。", key: true, cue: "《夜雨寄北》中想象重逢情景的句子是", cont: true },
        ],
    },
    {
        key: "《无题·相见时难别亦难》·李商隐", src: "《无题·相见时难别亦难》", author: "李商隐", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "春蚕到死丝方尽，蜡炬成灰泪始干。", key: true, cue: "《无题》中以春蚕蜡烛喻至死不渝深情的句子是", traps: { 蜡: ["腊", "猎"], 炬: ["距", "巨"] }, motifs: ["比喻"] },
            { text: "晓镜但愁云鬓改，夜吟应觉月光寒。", cue: "《无题》中写诗人设想对方晨起照镜愁鬓改、夜晚吟诗觉月寒的两句是", key: true, traps: { 鬓: ["宾", "滨"] }, cont: true },
            { text: "蓬山此去无多路，青鸟殷勤为探看。", cue: "《无题》中写对方所居蓬莱仙山不远、愿青鸟殷勤探看的两句是", key: true, traps: { 蓬: ["篷", "篷"] }, cont: true },
        ],
    },
    {
        key: "《游山西村》·陆游", src: "《游山西村》", author: "陆游", dynasty: "宋", stage: "junior", genre: "poem",
        lines: [
            { text: "莫笑农家腊酒浑，丰年留客足鸡豚。", cue: "《游山西村》中写农家腊酒虽浑、丰年待客鸡肉猪肉丰盛的两句是", key: true, traps: { 腊: ["蜡", "猎"], 豚: ["炖", "循"] }, highFreq: true },
            { text: "山重水复疑无路，柳暗花明又一村。", key: true, cue: "《游山西村》中写绝处逢生的名句", cont: true, motifs: ["对偶"] },
        ],
    },
    {
        key: "《己亥杂诗·其五》·龚自珍", src: "《己亥杂诗·其五》", author: "龚自珍", dynasty: "清", stage: "junior", genre: "poem",
        lines: [
            { text: "浩荡离愁白日斜，吟鞭东指即天涯。", cue: "《己亥杂诗(其五)》中写浩荡离愁中日落西斜、挥鞭东指便如天涯的两句是", key: true, traps: { 涯: ["崖", "崖"] } },
            { text: "落红不是无情物，化作春泥更护花。", key: true, cue: "《己亥杂诗》中以落花自喻、写奉献精神的名句", cont: true, motifs: ["比喻"], highFreq: true },
        ],
    },
    {
        key: "《雁门太守行》·李贺", src: "《雁门太守行》", author: "李贺", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "黑云压城城欲摧，甲光向日金鳞开。", key: true, cue: "《雁门太守行》中写大军压境的句子是", traps: { 摧: ["催", "崔"] }, motifs: ["颜色"] },
            { text: "报君黄金台上意，提携玉龙为君死。", cue: "《雁门太守行》中写将士为报君王黄金台知遇之恩、愿提剑战死沙场的两句是", key: true },
        ],
    },
    {
        key: "《渔家傲·天接云涛连晓雾》·李清照", src: "《渔家傲·天接云涛连晓雾》", author: "李清照", dynasty: "宋", stage: "junior", genre: "poem",
        lines: [
            { text: "天接云涛连晓雾，星河欲转千帆舞。", key: true, cue: "《渔家傲》中写海天相接、星河千帆的句子是" },
            { text: "我报路长嗟日暮，学诗谩有惊人句。", cue: "《渔家傲·天接云涛连晓雾》中写词人答告路长日暮、学诗空有惊人句的两句是", key: true, traps: { 谩: ["漫", "蔓"] } },
            { text: "风休住，蓬舟吹取三山去。", key: true, cue: "《渔家傲》结尾写乘舟直上仙山的句子是", traps: { 蓬: ["篷", "篷"] } },
        ],
    },
    {
        key: "《水调歌头·明月几时有》·苏轼", src: "《水调歌头·明月几时有》", author: "苏轼", dynasty: "宋", stage: "junior", genre: "poem",
        lines: [
            { text: "不知天上宫阙，今夕是何年。", cue: "《水调歌头·明月几时有》中词人遥问天上宫殿今夜是何年的两句是", key: true, traps: { 阙: ["缺", "阕"] } },
            { text: "又恐琼楼玉宇，高处不胜寒。", key: true, cue: "《水调歌头》中写担心天上宫阙太高寒的两句", highFreq: true },
            { text: "人有悲欢离合，月有阴晴圆缺，此事古难全。", key: true, cue: "《水调歌头》中写人生难以圆满的句子是" },
            { text: "但愿人长久，千里共婵娟。", key: true, cue: "《水调歌头》中遥寄祝愿的名句", traps: { 婵: ["蝉", "禅"], 娟: ["绢", "捐"] } },
        ],
    },
    {
        key: "《天净沙·秋思》·马致远", src: "《天净沙·秋思》", author: "马致远", dynasty: "元", stage: "junior", genre: "poem",
        lines: [
            { text: "枯藤老树昏鸦，小桥流水人家，古道西风瘦马。", cue: "《天净沙·秋思》中连用三组名词勾勒深秋黄昏萧瑟凄凉景象的句子是", key: true, traps: { 藤: ["腾", "滕"], 鸦: ["鸭", "雅"] } },
            { text: "夕阳西下，断肠人在天涯。", key: true, cue: "《天净沙》中直抒游子愁绪的句子是", traps: { 肠: ["长", "常"], 涯: ["崖", "崖"] }, cont: true },
        ],
    },
    {
        key: "《观沧海》·曹操", src: "《观沧海》", author: "曹操", dynasty: "汉", stage: "junior", genre: "poem",
        lines: [
            { text: "东临碣石，以观沧海。", cue: "《观沧海》开篇写诗人东登碣石山、眺望沧海的两句是", key: true, traps: { 碣: ["竭", "揭"], 沧: ["苍", "仓"] } },
            { text: "秋风萧瑟，洪波涌起。", cue: "《观沧海》中写秋风萧瑟、海浪翻涌的两句是", key: true, traps: { 萧: ["箫", "潇"] }, motifs: ["季节"] },
            { text: "日月之行，若出其中；星汉灿烂，若出其里。", key: true, cue: "《观沧海》中写吞吐日月的大海的句子是" },
        ],
    },
    {
        key: "《龟虽寿》·曹操", src: "《龟虽寿》", author: "曹操", dynasty: "汉", stage: "junior", genre: "poem",
        lines: [
            { text: "老骥伏枥，志在千里。", key: true, cue: "《龟虽寿》中写老当益壮的句子是", traps: { 骥: ["冀", "翼"], 枥: ["沥", "历"] } },
            { text: "烈士暮年，壮心不已。", cue: "《龟虽寿》中写有志之士虽老而壮志不衰的一句", key: true, traps: { 暮: ["幕", "墓"] } },
            { text: "盈缩之期，不但在天；养怡之福，可得永年。", key: true, cue: "《龟虽寿》中写寿命不全由天定的句子是", traps: { 怡: ["贻", "饴"] }, cont: true },
        ],
    },
    {
        key: "《早春呈水部张十八员外》·韩愈", src: "《早春呈水部张十八员外》", author: "韩愈", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "天街小雨润如酥，草色遥看近却无。", key: true, cue: "《早春呈水部》中写早春草色若隐若现的名句", traps: { 酥: ["苏", "稣"] }, motifs: ["比喻"] },
        ],
    },
    {
        key: "《钱塘湖春行》·白居易", src: "《钱塘湖春行》", author: "白居易", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "几处早莺争暖树，谁家新燕啄春泥。", key: true, cue: "《钱塘湖春行》中写早春禽鸟的句子是", traps: { 莺: ["鹰", "莹"], 燕: ["雁", "宴"], 啄: ["逐", "琢"] } },
            { text: "乱花渐欲迷人眼，浅草才能没马蹄。", cue: "《钱塘湖春行》中写野花渐多令人眼花、春草初生刚能没过马蹄的两句是", key: true, traps: { 蹄: ["啼", "缔"] }, cont: true },
            { text: "最爱湖东行不足，绿杨阴里白沙堤。", cue: "《钱塘湖春行》中写诗人最爱湖东美景、在绿杨荫里的白沙堤流连忘返的两句是", key: true, traps: { 堤: ["提", "题"] }, motifs: ["颜色"] },
        ],
    },
    {
        key: "《出师表》·诸葛亮", src: "《出师表》", author: "诸葛亮", dynasty: "三国", stage: "junior", genre: "prose",
        lines: [
            { text: "亲贤臣，远小人，此先汉所以兴隆也。", key: true, cue: "《出师表》中总结前汉兴隆原因的句子是" },
            { text: "受任于败军之际，奉命于危难之间。", key: true, cue: "《出师表》中写自己临危受命的句子是" },
            { text: "亲小人，远贤臣，此后汉所以倾颓也。", key: true, cue: "《出师表》中总结后汉倾颓原因的句子是", traps: { 倾: ["顷", "隧"] } },
            { text: "苟全性命于乱世，不求闻达于诸侯。", key: true, cue: "《出师表》中写诸葛亮本志的句子是" },
            { text: "三顾臣于草庐之中，咨臣以当世之事。", cue: "《出师表》中写先帝三次到草庐拜访、向自己询问当世大事的两句是", key: true, traps: { 咨: ["资", "姿"] } },
            { text: "今当远离，临表涕零，不知所言。", key: true, cue: "《出师表》结尾写临别涕零的句子是", traps: { 涕: ["梯", "递"] } },
        ],
    },
    {
        key: "《桃花源记》·陶渊明", src: "《桃花源记》", author: "陶渊明", dynasty: "晋", stage: "junior", genre: "prose",
        lines: [
            { text: "芳草鲜美，落英缤纷。", key: true, cue: "《桃花源记》中写桃花林景色绚烂的句子是" },
            { text: "阡陌交通，鸡犬相闻。", cue: "《桃花源记》中写田间小路纵横交错、鸡鸣狗叫互相听见的两句是", key: true, traps: { 阡: ["千", "迁"] } },
            { text: "屋舍俨然，有良田、美池、桑竹之属。", cue: "《桃花源记》中写房屋整齐、有良田美池桑竹之类的句子是", key: true, traps: { 俨: ["严", "岩"] } },
            { text: "黄发垂髫，并怡然自乐。", key: true, cue: "《桃花源记》中写老人孩童安乐的句子是", traps: { 髫: ["条", "髻"], 怡: ["贻", "饴"] } },
            { text: "此人一一为具言所闻，皆叹惋。", cue: "《桃花源记》中写桃源人听完渔人讲述外界之事后都感叹惋惜的句子是", key: true, traps: { 惋: ["婉", "宛"] } },
        ],
    },
    {
        key: "《小石潭记》·柳宗元", src: "《小石潭记》", author: "柳宗元", dynasty: "唐", stage: "junior", genre: "prose",
        lines: [
            { text: "斗折蛇行，明灭可见。", key: true, cue: "《小石潭记》中写溪流曲折的句子是" },
            { text: "青树翠蔓，蒙络摇缀，参差披拂。", cue: "《小石潭记》中写青树翠蔓相互覆盖缠绕、参差垂拂的句子是", key: true, traps: { 缀: ["辍", "坠"], 蔓: ["漫", "曼"] } },
            { text: "潭中鱼可百许头，皆若空游无所依。", key: true, cue: "《小石潭记》中写潭水清澈见底的句子是", motifs: ["比喻"] },
            { text: "凄神寒骨，悄怆幽邃。", key: true, cue: "《小石潭记》中写气氛凄清的句子是", traps: { 邃: ["遂", "燧"] } },
        ],
    },
    {
        key: "《醉翁亭记》·欧阳修", src: "《醉翁亭记》", author: "欧阳修", dynasty: "宋", stage: "junior", genre: "prose",
        lines: [
            { text: "峰回路转，有亭翼然临于泉上者，醉翁亭也。", key: true, cue: "《醉翁亭记》中写醉翁亭形胜的句子是", traps: { 翼: ["冀", "冀"] } },
            { text: "若夫日出而林霏开，云归而岩穴暝。", key: true, cue: "《醉翁亭记》中写朝暮景致变化的句子是", traps: { 霏: ["菲", "绯"], 暝: ["冥", "瞑"] } },
            { text: "醉翁之意不在酒，在乎山水之间也。", key: true, cue: "《醉翁亭记》中点明饮酒真意的句子是" },
            { text: "醉能同其乐，醒能述以文者。", cue: "《醉翁亭记》结尾自述醉能同乐、醒能作文的句子是", key: true },
            { text: "临溪而渔，溪深而鱼肥。", key: true, cue: "《醉翁亭记》中写就溪捕鱼、溪深鱼肥的两句", highFreq: true },
        ],
    },
    {
        key: "《岳阳楼记》·范仲淹", src: "《岳阳楼记》", author: "范仲淹", dynasty: "宋", stage: "junior", genre: "prose",
        examObs: [{ y: 0, q: "全国卷", note: "先天下之忧而忧（高频）" }],
        lines: [
            { text: "衔远山，吞长江，浩浩汤汤，横无际涯。", cue: "《岳阳楼记》中写洞庭湖连结远山、吞吐长江、水势浩大无边的句子是", key: true, traps: { 涯: ["崖", "崖"] } },
            { text: "不以物喜，不以己悲。", key: true, cue: "《岳阳楼记》中写旷达胸襟的句子是" },
            { text: "阴风怒号，浊浪排空；日星隐曜，山岳潜形。", key: true, cue: "《岳阳楼记》中写洞庭风雨阴惨的句子是", traps: { 曜: ["耀", "濯"], 号: ["嚎", "毫"] } },
            { text: "沙鸥翔集，锦鳞游泳。", cue: "《岳阳楼记》中写沙鸥时而飞翔聚集、美丽的鱼儿游动的两句是", key: true, traps: { 鳞: ["邻", "麟"] } },
            { text: "长烟一空，皓月千里。", cue: "《岳阳楼记》中写大片烟雾消散、明月普照千里的句子是", key: true, traps: { 皓: ["浩", "洁"] } },
            { text: "居庙堂之高则忧其民，处江湖之远则忧其君。", key: true, cue: "《岳阳楼记》中写无论身处朝堂还是江湖都心系君民的两句" },
            { text: "先天下之忧而忧，后天下之乐而乐。", key: true, cue: "《岳阳楼记》中写以天下为己任的名句", motifs: ["对偶"] },
        ],
    },
    {
        key: "《爱莲说》·周敦颐", src: "《爱莲说》", author: "周敦颐", dynasty: "宋", stage: "junior", genre: "prose",
        lines: [
            { text: "予独爱莲之出淤泥而不染，濯清涟而不妖。", key: true, cue: "《爱莲说》中写莲高洁不媚俗的句子是", traps: { 濯: ["擢", "耀"], 涟: ["连", "链"] }, motifs: ["花名"] },
        ],
    },
    {
        key: "《陋室铭》·刘禹锡", src: "《陋室铭》", author: "刘禹锡", dynasty: "唐", stage: "junior", genre: "prose",
        lines: [
            { text: "斯是陋室，惟吾德馨。", key: true, cue: "《陋室铭》点明主旨的句子是", traps: { 馨: ["磬", "罄"] } },
            { text: "苔痕上阶绿，草色入帘青。", cue: "《陋室铭》中写青苔上阶、草色映帘的句子是", key: true },
            { text: "谈笑有鸿儒，往来无白丁。", key: true, cue: "《陋室铭》中写往来者皆博学之士、无浅陋之人的两句", motifs: ["对偶"] },
        ],
    },
    {
        key: "《曹刿论战》·《左传》", src: "《曹刿论战》", author: "《左传》", dynasty: "先秦", stage: "junior", genre: "prose",
        lines: [
            { text: "一鼓作气，再而衰，三而竭。", key: true, cue: "《曹刿论战》中「一鼓作气」成语出处的句子是" },
        ],
    },
    {
        key: "《邹忌讽齐王纳谏》·《战国策》", src: "《邹忌讽齐王纳谏》", author: "《战国策》", dynasty: "汉", stage: "junior", genre: "prose",
        examObs: [{ y: 2023, q: "新高考I卷", note: "吾妻之美我者，私我也(待核)" }],
        lines: [
            { text: "吾妻之美我者，私我也。", key: true, cue: "《邹忌讽齐王纳谏》中写妻偏爱自己的原因的句子是" },
            { text: "能谤讥于市朝，闻寡人之耳者，受下赏。", cue: "《邹忌讽齐王纳谏》中写能在公共场所批评议论、传到君王耳朵里的受下等奖赏的句子是", key: true, traps: { 谤: ["磅", "傍"] } },
            { text: "门庭若市，时时而间进。", key: true, cue: "《邹忌讽齐王纳谏》中写齐王纳谏初期进谏者众多、数月后渐少的两句", highFreq: true },
        ],
    },
    {
        key: "《送东阳马生序》·宋濂", src: "《送东阳马生序》", author: "宋濂", dynasty: "明", stage: "junior", genre: "prose",
        lines: [
            { text: "余则缊袍敝衣处其间。", cue: "《送东阳马生序》中写作者穿着破旧衣袍处在富家子弟之间的句子是", key: true, traps: { 敝: ["弊", "蔽"] } },
        ],
    },
    /* ===== v1.2.2 新增篇目(按用户要求整套收录, 避免单句成篇) ===== */
    {
        key: "《沁园春·长沙》·毛泽东", src: "《沁园春·长沙》", author: "毛泽东", dynasty: "现代", stage: "high", genre: "poem",
        lines: [
            { text: "独立寒秋，湘江北去，橘子洲头。", key: true, cue: "《沁园春·长沙》开篇点明时令、地点与行踪的三句" },
            { text: "看万山红遍，层林尽染；漫江碧透，百舸争流。", key: true, cue: "《沁园春·长沙》中写湘江秋景色彩绚烂、百舸竞发的句子", highFreq: true, motifs: ["颜色", "季节"] },
            { text: "怅寥廓，问苍茫大地，谁主沉浮？", key: true, cue: "《沁园春·长沙》中由景生情、发出谁主沉浮之问的三句" },
            { text: "恰同学少年，风华正茂；书生意气，挥斥方遒。", key: true, cue: "《沁园春·长沙》中追忆同学少年风采的句子" },
        ],
    },
    {
        key: "《行路难·其一》·李白", src: "《行路难》", author: "李白", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "金樽清酒斗十千，玉盘珍羞直万钱。", key: true, cue: "《行路难》开篇写酒宴丰盛奢华的两句" },
            { text: "停杯投箸不能食，拔剑四顾心茫然。", key: true, cue: "《行路难》中写面对盛宴却难以下咽、拔剑茫然的两句", highFreq: true },
            { text: "欲渡黄河冰塞川，将登太行雪满山。", key: true, cue: "《行路难》中以冰塞黄河、雪满太行喻仕途艰难的两句" },
            { text: "长风破浪会有时，直挂云帆济沧海。", key: true, cue: "《行路难》结尾写终将乘风破浪、直济沧海的两句", highFreq: true },
        ],
    },
    {
        key: "《望天门山》·李白", src: "《望天门山》", author: "李白", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "天门中断楚江开，碧水东流至此回。", key: true, cue: "《望天门山》中写天门山被楚江冲开、碧水回旋的两句" },
            { text: "两岸青山相对出，孤帆一片日边来。", key: true, cue: "《望天门山》中写两岸青山对峙、孤帆自日边而来的两句", highFreq: true },
        ],
    },
    {
        key: "《虞美人·春花秋月何时了》·李煜", src: "《虞美人》", author: "李煜", dynasty: "五代", stage: "high", genre: "poem",
        lines: [
            { text: "春花秋月何时了？往事知多少。", key: true, cue: "《虞美人》开篇以春花秋月发问、追忆往事的两句", motifs: ["花名", "季节"] },
            { text: "小楼昨夜又东风，故国不堪回首月明中。", key: true, cue: "《虞美人》中写东风又起、不忍回望故国的两句" },
            { text: "雕栏玉砌应犹在，只是朱颜改。", key: true, cue: "《虞美人》中写宫殿犹在而容颜已改的两句" },
            { text: "问君能有几多愁？恰似一江春水向东流。", key: true, cue: "《虞美人》结尾以春水喻愁的两句", highFreq: true, motifs: ["比喻"] },
        ],
    },
];

/* ---------------- 派生: 句子全集(附邻句/篇目信息) ---------------- */

export interface MlgxLine {
    text: string;
    norm: string;
    src: string;
    author: string;
    pieceKey: string;
    stage: MlgxStage;
    genre: "poem" | "prose";
    examCount: number;              // 真题考查次数(篇目级) —— 页面显示「近年高考考查」徽标
    key?: boolean;
    highFreq?: true;                // v1.2.2: 该句本身被真题考过(句级, 比 examCount 更精确)
    cue?: string;
    traps?: Record<string, string[]>;
    motifs?: MlgxMotif[];           // v1.2.0: 主题名词标签(星宿/乐器/花名/季节/颜色)
    motifOnly?: true;               // v1.2.0: 仅作主题语料, 不参与常规出题
    neighbor?: { prev?: string; next?: string };   // 同篇相邻句
    contig?: boolean;               // 与数组前一句原文紧邻且同自然段(= MlgxLineV2.cont)
}

/* ============================================================================
 * v1.2.0 主题语料(类飞花令): 句中必须**真的出现**该主题的名词, 只描写不算
 * ----------------------------------------------------------------------------
 * 判定规则与正反例见 docs/mlgx/mlgx_motif_corpus.md:
 *   ❌「转轴拨弦」轴/弦是部件  ❌「无边落木」句中没有「秋」  ❌「桃花潭水」是地名
 *   ✅「玉笛」「琵琶」「万里悲秋」
 * stage=primary 的篇目标 motifOnly, 只作主题/飞花令语料, 不进入常规 8 题 ——
 * 否则高考玩家会在正式局里抽到《咏鹅》《春晓》。
 * ========================================================================== */
const MOTIF_PIECES: MlgxPiece[] = [
    {
        key: "《秋夕》·杜牧", src: "《秋夕》", author: "杜牧", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "天阶夜色凉如水，卧看牵牛织女星。", cue: "《秋夕》中写石阶夜色清凉如水、宫女卧看牵牛织女星的两句是", key: true, motifs: ["星宿"] }],
    },
    {
        key: "《哥舒歌》·西鄙人", src: "《哥舒歌》", author: "西鄙人", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "北斗七星高，哥舒夜带刀。", cue: "《哥舒歌》中写北斗七星高悬、哥舒翰夜里带刀巡逻的两句是", key: true, motifs: ["星宿"] }],
    },
    {
        key: "《赠卫八处士》·杜甫", src: "《赠卫八处士》", author: "杜甫", dynasty: "唐", stage: "high", genre: "poem",
        lines: [{ text: "人生不相见，动如参与商。", cue: "《赠卫八处士》中写人生别后难相见、动辄如参商二星此出彼没的两句是", key: true, motifs: ["星宿"] }],
    },
    {
        key: "《迢迢牵牛星》·佚名", src: "《迢迢牵牛星》", author: "佚名", dynasty: "汉", stage: "high", genre: "poem",
        lines: [{ text: "迢迢牵牛星，皎皎河汉女。", cue: "《迢迢牵牛星》中写牵牛星遥远、织女星明亮的两句是", key: true, motifs: ["星宿"] }],
    },
    {
        key: "《春夜洛城闻笛》·李白", src: "《春夜洛城闻笛》", author: "李白", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "谁家玉笛暗飞声，散入春风满洛城。", cue: "《春夜洛城闻笛》中写不知谁家玉笛声暗传、随春风散满洛阳城的两句是", key: true, motifs: ["乐器", "季节"] }],
    },
    {
        key: "《凉州词》·王之涣", src: "《凉州词》", author: "王之涣", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "羌笛何须怨杨柳，春风不度玉门关。", cue: "《凉州词》中写羌笛何必吹奏哀怨的《折杨柳》、春风都吹不到玉门关的两句是", key: true, motifs: ["乐器", "季节"] }],
    },
    {
        key: "《白雪歌送武判官归京》·岑参", src: "《白雪歌送武判官归京》", author: "岑参", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [
            { text: "中军置酒饮归客，胡琴琵琶与羌笛。", cue: "《白雪歌送武判官归京》中写主帅帐中摆酒送归客、奏起胡琴琵琶羌笛的两句是", key: true, motifs: ["乐器"] },
            { text: "忽如一夜春风来，千树万树梨花开。", cue: "《白雪歌送武判官归京》中写塞外飞雪如一夜春风、催开千万棵梨花树的名句是", key: true, motifs: ["花名", "季节", "比喻"], highFreq: true },
            { text: "将军角弓不得控，都护铁衣冷难着。", key: true, cue: "《白雪歌送武判官归京》中写边塞奇寒、将军与都护皆难开弓着甲的两句", motifs: ["互文"] },
        ],
    },
    {
        key: "《渔家傲·秋思》·范仲淹", src: "《渔家傲·秋思》", author: "范仲淹", dynasty: "宋", stage: "junior", genre: "poem",
        lines: [{ text: "羌管悠悠霜满地。", cue: "《渔家傲·秋思》中写羌笛声悠长、寒霜铺满大地的词句是", key: true, motifs: ["乐器", "季节"] }],
    },
    {
        key: "《忆秦娥》·李白", src: "《忆秦娥》", author: "李白", dynasty: "唐", stage: "high", genre: "poem",
        lines: [{ text: "箫声咽，秦娥梦断秦楼月。", cue: "《忆秦娥》中写箫声呜咽、秦娥梦断秦楼月色的词句是", key: true, motifs: ["乐器"] }],
    },
    {
        key: "《寄扬州韩绰判官》·杜牧", src: "《寄扬州韩绰判官》", author: "杜牧", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "二十四桥明月夜，玉人何处教吹箫。", cue: "《寄扬州韩绰判官》中写二十四桥明月夜色、问友人何处教人吹箫的两句是", key: true, motifs: ["乐器"] }],
    },
    {
        key: "《月夜忆舍弟》·杜甫", src: "《月夜忆舍弟》", author: "杜甫", dynasty: "唐", stage: "high", genre: "poem",
        lines: [{ text: "戍鼓断人行，边秋一雁声。", cue: "《月夜忆舍弟》中写戍鼓声断绝行人、边地秋夜传来孤雁啼声的两句是", key: true, motifs: ["乐器", "季节"] }],
    },
    {
        key: "《晓出净慈寺送林子方》·杨万里", src: "《晓出净慈寺送林子方》", author: "杨万里", dynasty: "宋", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "接天莲叶无穷碧，映日荷花别样红。", cue: "《晓出净慈寺送林子方》中写莲叶无边延伸至天边、荷花在阳光下格外红艳的两句是", key: true, motifs: ["花名", "颜色"] }],
    },
    {
        key: "《过故人庄》·孟浩然", src: "《过故人庄》", author: "孟浩然", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "待到重阳日，还来就菊花。", cue: "《过故人庄》中写诗人与友人约定重阳日再来赏菊的两句是", key: true, motifs: ["花名"] }],
    },
    {
        key: "《题都城南庄》·崔护", src: "《题都城南庄》", author: "崔护", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "人面桃花相映红。", cue: "《题都城南庄》中写女子面容与桃花互相映衬、显得格外红艳的一句是", key: true, motifs: ["花名", "颜色"] }],
    },
    {
        key: "《惠崇春江晚景》·苏轼", src: "《惠崇春江晚景》", author: "苏轼", dynasty: "宋", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "竹外桃花三两枝，春江水暖鸭先知。", cue: "《惠崇春江晚景》中写竹林外桃花初开、春江水暖鸭子最先感知的两句是", key: true, motifs: ["花名", "季节"] }],
    },
    {
        key: "《游园不值》·叶绍翁", src: "《游园不值》", author: "叶绍翁", dynasty: "宋", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "满园春色关不住，一枝红杏出墙来。", cue: "《游园不值》中写满园春色关不住、一枝红杏探出墙来的两句是", key: true, motifs: ["花名", "季节"] }],
    },
    {
        key: "《赏牡丹》·刘禹锡", src: "《赏牡丹》", author: "刘禹锡", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "唯有牡丹真国色，花开时节动京城。", cue: "《赏牡丹》中写只有牡丹才是真正的国色、花开时轰动京城的两句是", key: true, motifs: ["花名"] }],
    },
    {
        key: "《赠刘景文》·苏轼", src: "《赠刘景文》", author: "苏轼", dynasty: "宋", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "荷尽已无擎雨盖，菊残犹有傲霜枝。", cue: "《赠刘景文》中写荷花凋尽、菊花开残仍留傲霜枝头的两句是", key: true, motifs: ["花名"] }],
    },
    /* 说明: 《春晓》《观刈麦》虽是天然的"季节"语料, 但前者属考纲外小学篇目、
       后者在既有版本中已被明确删除(core.test.ts 有回归锁), 故不回流。 */
    {
        key: "《秋词》·刘禹锡", src: "《秋词》", author: "刘禹锡", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "自古逢秋悲寂寥，我言秋日胜春朝。", cue: "《秋词》中写古人逢秋悲伤寂寥、而诗人认为秋日胜过春朝的两句是", key: true, motifs: ["季节"] }],
    },
    {
        key: "《邯郸冬至夜思家》·白居易", src: "《邯郸冬至夜思家》", author: "白居易", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "邯郸驿里逢冬至，抱膝灯前影伴身。", cue: "《邯郸冬至夜思家》中写客居邯郸驿站逢冬至、抱膝灯前只有影子相伴的两句是", key: true, motifs: ["季节"] }],
    },
    {
        key: "《咏鹅》·骆宾王", src: "《咏鹅》", author: "骆宾王", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "白毛浮绿水，红掌拨清波。", cue: "《咏鹅》中写白毛浮在绿水、红掌拨动清波的两句是", key: true, motifs: ["颜色"] }],
    },
    {
        key: "《咏柳》·贺知章", src: "《咏柳》", author: "贺知章", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "碧玉妆成一树高，万条垂下绿丝绦。", cue: "《咏柳》中把柳树比作碧玉妆成、万千柳条如绿丝带垂下的两句是", key: true, motifs: ["颜色"] }],
    },
    {
        key: "《渔歌子》·张志和", src: "《渔歌子》", author: "张志和", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "青箬笠，绿蓑衣，斜风细雨不须归。", cue: "《渔歌子》中写渔人戴青斗笠穿绿蓑衣、在斜风细雨中不愿归去的句子是", key: true, motifs: ["颜色"] }],
    },
    {
        key: "《别董大》·高适", src: "《别董大》", author: "高适", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "千里黄云白日曛，北风吹雁雪纷纷。", cue: "《别董大》中写千里黄云遮日、北风吹雁大雪纷飞的两句是", key: true, motifs: ["颜色"] }],
    },
    {
        key: "《暮江吟》·白居易", src: "《暮江吟》", author: "白居易", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "一道残阳铺水中，半江瑟瑟半江红。", cue: "《暮江吟》中写残阳铺照江面、江水一半碧绿一半通红的两句是", key: true, motifs: ["颜色"] }],
    },
    {
        key: "《绝句》·杜甫", src: "《绝句》", author: "杜甫", dynasty: "唐", stage: "primary", genre: "poem", motifOnly: true,
        lines: [{ text: "两个黄鹂鸣翠柳，一行白鹭上青天。", cue: "《绝句》中写黄鹂在翠柳间鸣叫、白鹭飞上青天的两句是", key: true, motifs: ["颜色"] }],
    },
    {
        key: "《江城子·密州出猎》·苏轼", src: "《江城子·密州出猎》", author: "苏轼", dynasty: "宋", stage: "junior", genre: "poem",
        lines: [{ text: "会挽雕弓如满月，西北望，射天狼。", cue: "《江城子·密州出猎》中写词人愿挽满弓如满月、向西北射落天狼星的句子是", key: true, motifs: ["星宿"] }],
    },
    {
        key: "《出塞》·王昌龄", src: "《出塞》", author: "王昌龄", dynasty: "唐", stage: "junior", genre: "poem",
        lines: [{ text: "秦时明月汉时关，万里长征人未还。", cue: "《出塞》中写秦汉时明月边关依旧、万里出征的将士仍未归还的两句是", key: true, motifs: ["互文"] }],
    },
];

export const MLGX_PIECES: MlgxPiece[] = [...CORE_PIECES, ...MOTIF_PIECES];

export const MLGX_LINES: MlgxLine[] = MLGX_PIECES.flatMap((p) => {
    const examCount = p.examObs?.length ?? 0;
    return p.lines.map((l, i) => ({
        text: l.text,
        norm: normalizeLine(l.text),
        src: p.src,
        author: p.author,
        pieceKey: p.key,
        stage: p.stage,
        genre: p.genre,
        examCount,
        key: l.key,
        highFreq: l.highFreq,
        cue: l.cue,
        traps: l.traps,
        motifs: l.motifs,
        motifOnly: p.motifOnly,
        neighbor: {
            prev: i > 0 ? p.lines[i - 1].text : undefined,
            next: i < p.lines.length - 1 ? p.lines[i + 1].text : undefined,
        },
        contig: i > 0 && p.lines[i].cont === true,
    }));
});

/** 去除所有非汉字字符(标点/空白) */
export function normalizeLine(s: string): string {
    return s.replace(/[^\u4e00-\u9fff]/g, "");
}

/** 点选飞花令候选令字池(运行时按库内命中数过滤) */
export const FLOWER_COMMON_POOL = ["花", "月", "春", "风", "山", "水", "江", "天", "人", "来", "愁", "心"];
export const FLOWER_HARD_POOL = ["霜", "梦", "泪", "帆", "柳", "舟", "雪", "夜", "云", "明", "归", "生", "白", "寒"];

/** 统计某字在句库中出现的句子数 */
export function countLinesWith(char: string): number {
    return MLGX_LINES.filter((l) => l.norm.includes(char)).length;
}
