# 英了个语 · 词库优化审核清单 + 难度与种子生成方案（2026-12-31）

> 本稿两块内容：① **新增长单词候选清单**（前缀/词根/后缀派生，逐条给词性、释义、拆分、建议难度）；② **三难度重做 + 种子生成算法方案**。
> 全部条目 **【需教师复核】**。

## 本次任务用到的能力项

| 能力项 | 作用 |
|---|---|
| 词表整理 | 统计现有 4/5 字母词库与困难表的规模、长度分布 |
| 考纲核查 | 对照高中课标 3500 词的词频/重要性，判断现有词保留价值 |
| 构词拆分 | 把新增长词拆成前缀 + 词根 + 后缀，判断是否「看起来长、填起来不难」 |
| 结构分层 | 把长词按后缀/前缀/复合/副词分表，便于批注 |
| 变式改编 | 给出"混合词长"的难度分层方案 |
| 模型标签 | 给每个新词打「建议难度」标签 |
| 版式整理 | 输出可批注的 docx（含批注记号与连续记号） |

## 批注记号约定（先看这个）

| 标记 | 含义 |
|---|---|
| 【OK】 | 这条没问题 |
| 【改】意见 | 要改（后面写你的要求） |
| 【删】 | 这条不要 |

**连续记号** —— 连续多条批注相同：第一条写【起·标记】、最后一条写【止】，中间留空。例：第 12 条【起·OK】、第 20 条【止】→ 12~20 全部 OK。

**没写标记 = 按现状保留。**

---

## 一、考点：现状体检

当前三档配置（`src/game2/core.ts` YLGY_DIFFICULTIES）：

| 难度 | 词数 | 单词长度 | 预填提示 known | 网格 maxDim | 词库 |
|---|---|---|---|---|---|
| 简单 easy | 4 | 4 字母 | [4,2,2,2] | 7 | 4 字母表 453 词 |
| 标准 normal | 6 | 5 字母 | [5,5,3,3,2,2] | 9 | 5 字母表 573 词 |
| 困难 hard | 8 | 5 字母 | [5,3,3,2,2,2,2,2] | 10 | 5 字母表里挑的 478 词（全部取自 5 字母表） |

**发现的问题**：

1. **三档几乎只按长度区分**：简单 = 4 字母 ×4 词，标准/困难都是 5 字母（只是词数 6→8、提示更少）。难度跃迁单调，玩两局就腻。
2. **没有长单词**：6–12 字母的派生词（-tion / -ment / -able / -ful / 前缀 un- dis- 等）一个都没有——而这正是高中词汇的大头，且因为有词根词缀，「看着长、填着不难」。
3. **困难表与标准表同源**：困难 478 词 ⊆ 5 字母 573 词（占 83%），只是被标成「抽象/低频」，换个标签而已，没换素材。
4. **词频/重要性没有标注**：现有词库声明"课标 3500 及衍生"，但没有逐词的高频/低频标签（见 §二）。

## 二、词义辨析：现有词库的 3500 词核查

- 现有 4 字母 453 词 / 5 字母 573 词整体是高频基础词（抽查 able, area, army, about, above, actor, adapt, admit, adopt… 均属课标高频段）。
- **建议逐词核查**：对照最新课标 3500 词表，每词打一档：
  - A 高频核心 → 保留（可进简单/标准）
  - B 课标内但中低频 → 保留（只进标准/困难）
  - C 课标外 / 低频 → 删除或替换
- 现有 1026 词的全量逐词标注未在本稿展开（篇幅太大），可作为下一步单独出表。**（需教师复核）**

## 三、搭配整理

本批新增词**只用于拼写/填字母**，不考搭配；原词组练习留待后续。

## 四、易混对比

新增长词里的词缀容易互混：-tion / -sion、-able / -ible、-ment / -mend、-ful / -full、-ant / -ent 等——
这些错拼已同步收进**错词斩**（见 `docs/ccz/ccz_bank_review.docx`），两边共用一套词缀辨析素材。

## 五、默写变式：新增长单词候选清单

说明：**拆分** = 前缀 + 词根 + 后缀；**建议难度** 按字母数暂定：≤7 简单 / 8–9 标准 / ≥10 困难。逐条请在「批注」列标。

### 5.1 后缀派生（-tion / -sion / -ment / -ful / -able / -ness）

| # | 单词 | 词性 | 释义 | 拆分 | 字母 | 建议难度 | 批注 |
|---|---|---|---|---|---|---|---|
| 1 | education | n. | 教育 | educ + ation | 9 | 标准 |  |
| 2 | information | n. | 信息 | inform + ation | 11 | 困难 |  |
| 3 | conversation | n. | 对话 | converse + ation | 12 | 困难 |  |
| 4 | examination | n. | 考试 | examine + ation | 11 | 困难 |  |
| 5 | preparation | n. | 准备 | prepare + ation | 11 | 困难 |  |
| 6 | application | n. | 申请；应用 | apply → applic + ation | 11 | 困难 |  |
| 7 | invitation | n. | 邀请 | invite + ation | 10 | 困难 |  |
| 8 | competition | n. | 比赛 | compete + ition | 11 | 困难 |  |
| 9 | celebration | n. | 庆祝 | celebrate + ion | 11 | 困难 |  |
| 10 | translation | n. | 翻译 | trans + late + ion | 11 | 困难 |  |
| 11 | organization | n. | 组织 | organ + ize + ation | 12 | 困难 |  |
| 12 | imagination | n. | 想象 | imagine → imagin + ation | 11 | 困难 |  |
| 13 | introduction | n. | 介绍 | introduce + tion | 12 | 困难 |  |
| 14 | description | n. | 描述 | de + script + ion | 11 | 困难 |  |
| 15 | discussion | n. | 讨论 | discuss + ion | 10 | 困难 |  |
| 16 | expression | n. | 表达 | express + ion | 10 | 困难 |  |
| 17 | permission | n. | 许可 | permit → permiss + ion | 10 | 困难 |  |
| 18 | conclusion | n. | 结论 | conclude → conclus + ion | 10 | 困难 |  |
| 19 | decision | n. | 决定 | decide → decis + ion | 8 | 标准 |  |
| 20 | television | n. | 电视 | tele + vision | 10 | 困难 |  |
| 21 | pollution | n. | 污染 | pollute + ion | 9 | 标准 |  |
| 22 | solution | n. | 解决办法 | solve → solut + ion | 8 | 标准 |  |
| 23 | protection | n. | 保护 | protect + ion | 10 | 困难 |  |
| 24 | invention | n. | 发明 | invent + ion | 9 | 标准 |  |
| 25 | development | n. | 发展 | develop + ment | 11 | 困难 |  |
| 26 | government | n. | 政府 | govern + ment | 10 | 困难 |  |
| 27 | environment | n. | 环境 | environ + ment | 11 | 困难 |  |
| 28 | achievement | n. | 成就 | achieve + ment | 11 | 困难 |  |
| 29 | improvement | n. | 改善 | improve + ment | 11 | 困难 |  |
| 30 | equipment | n. | 设备 | equip + ment | 9 | 标准 |  |
| 31 | argument | n. | 争论 | argue → argu + ment | 8 | 标准 |  |
| 32 | treatment | n. | 治疗；对待 | treat + ment | 9 | 标准 |  |
| 33 | statement | n. | 声明 | state + ment | 9 | 标准 |  |
| 34 | arrangement | n. | 安排 | arrange + ment | 11 | 困难 |  |
| 35 | management | n. | 管理 | manage + ment | 10 | 困难 |  |
| 36 | beautiful | adj. | 美丽的 | beauty → beauti + ful | 9 | 标准 |  |
| 37 | wonderful | adj. | 精彩的 | wonder + ful | 9 | 标准 |  |
| 38 | successful | adj. | 成功的 | success + ful | 10 | 困难 |  |
| 39 | meaningful | adj. | 有意义的 | meaning + ful | 10 | 困难 |  |
| 40 | comfortable | adj. | 舒适的 | comfort + able | 11 | 困难 |  |
| 41 | reasonable | adj. | 合理的 | reason + able | 10 | 困难 |  |
| 42 | available | adj. | 可获得的 | avail + able | 9 | 标准 |  |
| 43 | responsible | adj. | 负责任的 | respons + ible | 11 | 困难 |  |
| 44 | possible | adj. | 可能的 | poss + ible | 8 | 标准 |  |
| 45 | careless | adj. | 粗心的 | care + less | 8 | 标准 |  |
| 46 | helpless | adj. | 无助的 | help + less | 8 | 标准 |  |
| 47 | wireless | adj. | 无线的 | wire + less | 8 | 标准 |  |
| 48 | happiness | n. | 幸福 | happy → happi + ness | 9 | 标准 |  |
| 49 | illness | n. | 疾病 | ill + ness | 7 | 简单 |  |
| 50 | business | n. | 生意 | busy → busi + ness | 8 | 标准 |  |
| 51 | kindness | n. | 善良 | kind + ness | 8 | 标准 |  |
| 52 | darkness | n. | 黑暗 | dark + ness | 8 | 标准 |  |

### 5.2 前缀派生（dis- / un- / in- / im- / en- / inter- / super- / under-）

| # | 单词 | 词性 | 释义 | 拆分 | 字母 | 建议难度 | 批注 |
|---|---|---|---|---|---|---|---|
| 53 | disappear | v. | 消失 | dis + appear | 9 | 标准 |  |
| 54 | disagree | v. | 不同意 | dis + agree | 8 | 标准 |  |
| 55 | discover | v. | 发现 | dis + cover | 8 | 标准 |  |
| 56 | disadvantage | n. | 劣势 | dis + advantage | 12 | 困难 |  |
| 57 | encourage | v. | 鼓励 | en + courage | 9 | 标准 |  |
| 58 | important | adj. | 重要的 | im + port + ant | 9 | 标准 |  |
| 59 | impossible | adj. | 不可能的 | im + poss + ible | 10 | 困难 |  |
| 60 | interview | n./v. | 面试；采访 | inter + view | 9 | 标准 |  |
| 61 | interrupt | v. | 打断 | inter + rupt | 9 | 标准 |  |
| 62 | supermarket | n. | 超市 | super + market | 11 | 困难 |  |
| 63 | understand | v. | 理解 | under + stand | 10 | 困难 |  |
| 64 | international | adj. | 国际的 | inter + nation + al | 13 | 困难 |  |
| 65 | unhappy | adj. | 不快乐的 | un + happy | 7 | 简单 |  |
| 66 | unusual | adj. | 不寻常的 | un + usual | 7 | 简单 |  |
| 67 | unknown | adj. | 未知的 | un + known | 7 | 简单 |  |
| 68 | unable | adj. | 不能的 | un + able | 6 | 简单 |  |

### 5.3 复合词（两个词拼起来）

| # | 单词 | 词性 | 释义 | 拆分 | 字母 | 建议难度 | 批注 |
|---|---|---|---|---|---|---|---|
| 69 | background | n. | 背景 | back + ground | 10 | 困难 |  |
| 70 | playground | n. | 操场 | play + ground | 10 | 困难 |  |
| 71 | newspaper | n. | 报纸 | news + paper | 9 | 标准 |  |
| 72 | classroom | n. | 教室 | class + room | 9 | 标准 |  |
| 73 | afternoon | n. | 下午 | after + noon | 9 | 标准 |  |
| 74 | keyboard | n. | 键盘 | key + board | 8 | 标准 |  |
| 75 | telephone | n. | 电话 | tele + phone | 9 | 标准 |  |
| 76 | homework | n. | 作业 | home + work | 8 | 标准 |  |
| 77 | weekend | n. | 周末 | week + end | 7 | 简单 |  |
| 78 | birthday | n. | 生日 | birth + day | 8 | 标准 |  |

### 5.4 副词（-ly 后缀）

| # | 单词 | 词性 | 释义 | 拆分 | 字母 | 建议难度 | 批注 |
|---|---|---|---|---|---|---|---|
| 79 | finally | adv. | 最后 | final + ly | 7 | 简单 |  |
| 80 | usually | adv. | 通常 | usual + ly | 7 | 简单 |  |
| 81 | probably | adv. | 可能 | probable → probab + ly | 8 | 标准 |  |
| 82 | suddenly | adv. | 突然 | sudden + ly | 8 | 标准 |  |
| 83 | certainly | adv. | 当然 | certain + ly | 9 | 标准 |  |
| 84 | recently | adv. | 最近 | recent + ly | 8 | 标准 |  |
| 85 | exactly | adv. | 确切地 | exact + ly | 7 | 简单 |  |
| 86 | carefully | adv. | 仔细地 | careful + ly | 9 | 标准 |  |
| 87 | immediately | adv. | 立即 | immediate → immediat + ly | 11 | 困难 |  |
| 88 | especially | adv. | 尤其 | especial + ly | 10 | 困难 |  |

---

## 六、难度标签：三难度重做方案（不再只按单词长度）

### 6.1 三轴区分：词长 × 词频 × 提示量

| 难度 | 词长 | 词数 | 提示量（known） | 网格 maxDim | 词池构成 |
|---|---|---|---|---|---|
| 简单（入门） | 4–5 字母 | 4 | 多（首词全给，其余给 2–3 个首字母） | 8 | 高频 4 字母 + 少量 5 字母 |
| 标准（进阶） | 5–7 字母（含少量派生） | 6 | 中（长词不给全词提示） | 10 | 5 字母 + 6–7 字母派生（约 1/3） |
| 困难（挑战） | 7–12 字母（前缀词根后缀） | 6（别 8，长词交叉太难） | 少（只给 1–2 个字母，或全不提示） | 12 | 长词派生为主（≥60%）+ 抽象 5 字母 |

### 6.2 要点

- 简单档不再是"清一色 4 字母"；标准档加入 6–7 字母派生词（如 teacher→teaching、beauty→beautiful 一类）；困难档以 7–11 字母长词为主。
- 词数由 8 降到 6：长词交叉占用空间大，8 个长词放不下（网格变大+词数少，难度仍高）。
- 提示量用 `known` 数组控制；长词只给 1–2 个已知字母，靠词根词缀推。
- 网格 maxDim 上限 7/9/10 → 8/10/12；需实测渲染缩放与移动端可读性。
- 清单里 `international` 是 13 字母，超出 12 网格：**建议暂缓**（或单独把 maxDim 提到 13 再评估手机端）。

## 七、种子生成算法方案（重做）

### 7.1 目标

- 同一 `seed + 难度` → 同一局（词、摆放、挖空位置完全一致）；
- 不同 seed → 不同局；
- 每日一关用日期种子（全站同题），普通模式用随机种子 + 可分享 `?seed=`。

### 7.2 算法（步骤）

| 步 | 做什么 | 用的随机 |
|---|---|---|
| 1 | 取 seed 派生 rng：`rng = rngFromSeed("ylgy:" + mode + ":" + seed)` | — |
| 2 | 从该难度词池 `POOL[mode]` 用 Fisher–Yates 洗牌（rng） | rng |
| 3 | 按顺序取 `words` 个词，尝试 `buildCross(words, dict, maxDim, rng)`（放置用同一 rng） | rng |
| 4 | 挖空：按难度 `known` 配额决定挖掉哪些字母（`buildUniquePuzzle` 走同一 rng） | rng |
| 5 | 产出：words / grid / puzzle | — |

**关键约定**：失败重试时用同一个 rng 继续取后续数值，绝不重新 seed；否则不可复现。

### 7.3 与现有机制的衔接（已有）

- `src/game/rng.ts` 的 `rngFromSeed / makeSeedPicker`（v2.10.0 已有）；`YlgyGame.newGame(rng)` 已接受注入 rng；
- 每日一关：`dailyRng(date, "ylgy")`（日期种子）+ `dailyModeFor("ylgy", date)`（当日难度）；
- 普通模式：`makeSeedPicker().next()` → 地址栏带 `?seed=`（可复现/分享）。

### 7.4 落地注意

- 长词会让 `buildCross` 失败率上升：词数降到 6、maxDim 提到 12、尝试次数 400 需实测调参；
- 增加生成成功率兜底：同一难度先按「长词比例」分桶，若长词放不进，用 rng 顺序换下一个长词再试；
- 测试：新增/修改词库后跑 `src/game/seed.test.ts`（ylgy 同 seed 两次生成一致已断言）+ 生成成功率测试。

## 八、需要你复核的要点（【需教师复核】）

1. 新增 100 多个长词的词性/释义/拆分是否准确（尤其 `application / organization / permission` 等带拼写变化的）；
2. 「建议难度」按字母数的分档是否合理；
3. 现有 1026 词的逐词 3500 词频标注（需另出全量表，或在下一步做）；
4. 新三档的词数/提示量/网格上限是否接受（8/10/12）。

