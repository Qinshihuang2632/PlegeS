# p了个s 项目交接 Prompt(给接手模型的完整指令)

> 生成时间:2026-10-03(基于提交 b324b23 重写)
> 用途:本项目「p了个s」的后续开发、更新、维护交由你(接手模型)完成。请通读本文档后再动手,所有约定必须遵守。
> **全部正式约定以 `docs/platform/CONVENTIONS.md` 为唯一权威**(含约定变更记录);本文档是「项目全景 + 各游戏进度 + 已知坑 + 操作守则」。两者同源同效。

---

## 一、项目概览

「p了个s」是**高考知识主题小游戏合集平台**,部署在 Cloudflare Pages + Functions + KV,生产域名 **ps.lingben.top**。当前 **7 款游戏全部可玩**(三档难度独立榜单,手游/端游榜单分开):

| 游戏 | 缩写 | 版本(2026-10-03) | 玩法一句话 |
|------|------|------|------|
| 化了个学 | hlgx | **v2.3.15** | 羊了个羊式消除,296 种物质、8 类别、四档难度、有机酸双身份 |
| 英了个语 | ylgy | **v1.6.3** | 交叉单词网格填词(课标词库三档),草稿模式,AI 单词判定(DeepSeek) |
| 错了个字 | clgz | **v1.3.1** | 手写易错字(腾讯云 OCR 判定):文字题干 / 27 条目看图写名称 / 古诗文名句挖空 |
| 分了个类 | flgl | **v1.2.0** | 传送带式物质分类,拖入 8 类,满载到点判负 |
| 配了个平 | plgp | **v1.0.8** | 方程式配平闯关,比例解判错,111 条审定题库 |
| 历了个史 | llgs | **v1.3.1** | 事件卡点选+方位按键插入时间轴,240 条题库,困难同年并列 |
| 默了个写 | mlgx | **v1.1.1** | 古诗文默写记忆:句对匹配/字池拼句(自由拼句)/篇章复原/缺字飞花令,全程点选无键盘 |
| 平台 | — | **v2.9.9** | 合集主界面/排行榜/后台管理/建议反馈/更新日志弹窗 |

**核心铁律:七款游戏 + 平台各自独立版本号,互不继承,严禁混淆。** 位置:
- 化了个学:`APP_VERSION` 与平台 `PLATFORM_VERSION` 同在 `src/version.ts`
- 英了个语:`src/games/ylgy/version.ts` 的 `YLGY_VERSION`
- 错了个字:`src/games/clgz/version.ts` 的 `CLGZ_VERSION`
- 分了个类:`src/games/flgl/version.ts` 的 `FLGL_VERSION`
- 配了个平:`src/games/plgp/version.ts` 的 `PLGP_VERSION`
- 默了个写:`src/games/mlgx/version.ts` 的 `MLGX_VERSION`
- 历了个史:`src/games/llgs/version.ts` 的 `LLGS_VERSION`

**新建游戏的文件缩写必须先问用户(v2.5.5 起强制)。** 历史:英了个语由 `ws` 改名 `ylgy`(`/ws` 重定向、`?game=ws` 兼容)。

---

## 二、技术栈与目录结构

```
Vite + React 19 + TypeScript(strict)+ Tailwind CSS v4 + shadcn/ui + React Router 7
Cloudflare Pages Functions(纯 JS)+ KV(binding=RANKINGS)+ wrangler
Vitest(当前 186 项测试全绿;Windows 下必须加 --pool=forks)
```

```
src/
├── App.tsx                   # 游戏路由(/ /hlgx/hua /rank/:game(旧 /hlgx/rank 跳转) /ylgy /clgz /flgl /plgp /llgs /mlgx; /ws 重定向)
├── version.ts                # APP_VERSION + PLATFORM_VERSION
├── games/                    # 七款游戏(各自 core 纯逻辑 + 页面 + Rules + version.ts)
│   ├── hlgx/                 # 化了个学: core.ts 棋盘/消除; HuaPage / GameRules / useGame /
│   │                         #   substances.ts(296 种物质 8 类别, flgl 共用) / palette / game-ui / core.test.ts
│   ├── ylgy/                 # 英了个语(core/words/meanings/meanings5/YlgyPage/YlgyRules)
│   ├── clgz/                 # 错了个字
│   │   ├── ClgzPage.tsx      # 三题型题面分支(古诗文挖空 → 图示 → 文字)
│   │   ├── HandwritingPad.tsx# 手写板(onImage 导出 PNG / hintText / hideActions / onStrokesChange)
│   │   ├── artifacts.tsx     # 27 个图示条目 {node, tip}(15 张 Commons 图 + 12 个手绘 SVG)
│   │   ├── chars.ts          # 各科字库; 语文 353 条 = 40 静态 + buildPoemChars() 自动派生
│   │   ├── contribution.ts   # 笔迹贡献清洗/抽稀/隐私最小化
│   │   ├── clgzAi.ts         # 手写识别前端接口
│   │   └── ClgzRules.tsx / version.ts
│   ├── flgl/                 # 分了个类(core 传送带分类 / FlglPage / FlglRules / version)
│   ├── plgp/                 # 配了个平(core / equations 方程式库 / parse 化学式解析 / PlgpPage / version)
│   ├── mlgx/                 # 默了个写
│   │   ├── bank.ts           # 题库 100 篇/361 句: examObs 真题记录 + key 句 + cue + traps + cont 紧邻
│   │   ├── core.ts           # 四题型生成/判定/血量/提示/错题列表; EXAM_WEIGHT=2, JUNIOR_WEIGHT=0.5
│   │   └── MlgxPage.tsx / MlgxRules.tsx / version.ts
│   └── llgs/                 # 历了个史(core 排序模型 / bank / LlgsPage / LlgsRules / version)
├── platform/                 # 平台页: HubPage 大厅 / SubjectPage 学科 / RankPage 榜单 / DailyPage 每日一关 /
│                             #   MyPage 我的档案 / UpdatesPage 更新日志 / SupportPage 激励作者 / AtlasPage 图鉴 /
│                             #   NotFoundPage + 共用组件 LevelNav / ReadyOverlay / FirstTimeGuide / NameEntryDialog /
│                             #   NameConfirmDialog / RankPartToggle / HubPages(规则·反馈·鸣谢)
├── shared/                   # 全站共用: playerProfile / daily / rng / updateNotice / subjects / audio /
│                             #   badwords / platform / playlog / GameRules(+ seed.test / badwords.test)
├── lib/                      # rankToken.ts(开局令牌) / rankUid.ts / utils(cn)
├── admin/                    # 管理后台(RequireAuth + AdminLayout + pages/*)
│   └── pages: Dashboard/Ranks/Feedback/Logs/Sessions/AiSettings/PlayLog/ClgzData(数据采集)
├── lib/                      # rankToken.ts(开局令牌) / utils(cn)
functions/
├── [[path]].js               # SPA 回退(按 public/_routes.json 白名单放行)
├── _lib/                     # ranklib / ratelimit(windowRate 时间窗) / badwords / auth / audit
│                             # gamesess(一次性会话令牌) / aicheck(DeepSeek) / tencentOcr(腾讯手写 OCR)
├── hlgx/ ylgy/ clgz/ flgl/ plgp/ llgs/ mlgx/   # 各游戏 api/(rank.js 必带, session.js 防刷令牌)
├── api/feedback.js / api/playlog.js
public/
├── _routes.json              # ★ 新路由必须加入 include 白名单, 否则线上 404(见已知坑)
├── 404.html
└── img/clgz/                 # 图形题素材(Commons 标准图 + CREDITS.txt)
docs/                         # 全部文档(平台日志/各游戏报告/计划/复盘/交接)
clgz-character-data/          # 手写笔迹训练数据(samples/images 已 gitignore, 红线不入 git)
```

---

## 三、开发与发布约定(操作级)

### 常规更新四步(详见 CONVENTIONS.md)
1. **改代码** → `npm run build`(tsc strict,未用变量会报错)+ `npm test`(必须全绿)
2. **部署先行**:`npm run deploy`(wrangler pages deploy dist --project-name=hua-liao-ge-xue),让用户在**真机**(手机+电脑)验证;部署后再提交,保证「git 版本=线上版本」
3. **玩家更新日志**:改 `src/shared/updateNotice.ts` 的 `UPDATE_ITEMS` —— **只列本批改动**(旧批条目清除,用户已明确要求);玩家视角一句话,不写内部术语;文案交用户确认。`UPDATE_ID` 是内容哈希,条目不变不重弹
4. **git 同步**(用户说「同步」后做):`git add -A` → commit(中文长信息:版本号+要点①②③+测试数+已部署验证)→ 代理 `git config --local http.proxy http://127.0.0.1:7890` → `git push origin main` → `git config --local --unset http.proxy`(用户会开代理;直连经常失败,代理偶发也失败——失败时如实告知「本地提交待推」,下次再推)

### 文档同步(每次更新必做)
- `docs/platform/platform_log.md` 末尾**追加一行**(日期/游戏/版本/概要/贡献人),重跑 `python scripts/tools/make_docx.py docs/platform/platform_log.md`;「当前状态」区的平台版本与各游戏版本同步刷新
- 各游戏大版本在 `docs/<缩写>_summary_report.md` 追加(七个游戏各有 session 报告;mlgx 已有)
- 贡献人双处同步:日志 + 主界面「特别鸣谢」弹窗(有他人贡献时)

### 新增游戏标准六步
① `src/games/<缩写>/`(core 纯逻辑+测试 / Page / Rules / 独立 version.ts)→ ② `functions/<缩写>/api/rank.js`(必须带 session 令牌、按约定限频、昵称清洗违禁词、按难度最短用时 MIN_SECS、单榜 200)→ ③ `public/_routes.json` 加 `"/<缩写>"` 与 `"/<缩写>/api/*"` → ④ RankPage 的 GAMES/接口/模式/版本号四连锁 + HubPage 卡片/玩法 tab/空卡槽减一 → ⑤ 独立日志 docs/<缩写>_summary_report.md → ⑥ platform_log 行 + docx。**缩写先问用户。**

### 平台通用件(全部复用,勿另起炉灶)
排行榜 API 家族(rank+session)、`fetchRankToken(game, mode)`、昵称 localStorage key `hlgx_name`(全站共享)、`NameEntryDialog`(首登)/`NameConfirmDialog`(改名二次确认)/`RankPartToggle`(参与开关,确认后重开本局)、`HLGX_Audio`(correct/wrong/win/lose)、`detectPlatform()`(手游/端游)、结算「超越 N 名玩家/失败重试/错题回顾」样式、`reportPlayLog`(未上榜游玩上报)。限频现状(v2.9.18 起):提交间隔统一 3s(一律 windowRate, 勿用 countIncr 传 <60s);开局令牌申领 60 次/分/IP/游戏。

---

## 四、各游戏开发进度与要点

### 化了个学(hlgx)v2.3.15 —— 平台根基
- 玩法:消除同类物质(羊了个羊式),296 物质/8 类,简单/标准/困难/挑战,血量/计时/技能(提示)/有机酸双身份;移动端棋盘按净宽缩放居中,卡面字体放大,括号名称两行
- 关键文件:`src/games/hlgx/*`;榜单 `/hlgx/api/rank`,KV `hlgx:*`
- 状态:稳定,无待办

### 英了个语(ylgy)v1.6.3 —— AI 文本判定
- 玩法:交叉单词网格,三档难度;v1.6.2 草稿模式(草稿层不触发判定);v1.6.3 AI 检测可靠性修复:
  - 填满且与参考答案不同 → 调 `/ylgy/api/ai`(DeepSeek,`functions/_lib/aicheck.js`,KV `ylgy:ai:config`,后台可配即时生效)
  - 真实但非答案词 → 只弹释义提示建议更换,**不锁定不扣血**;非真实词 → 扣血;AI 不可用 → 提示稍后再试,**绝不回退词库锁定**(历史事故:dream 被静默锁定致交叉词提示拼出 mhoot 死路,已修)
  - 前端检测请求 **20s 兜底超时**(曾发生挂死「AI 检测中…」永不结束);词结果 24h 缓存
- 关键文件:`src/games/ylgy/*`;`functions/ylgy/api/rank.js`+`ai.js`
- 状态:稳定;测试含 lcg 种子随机用例

### 错了个字(clgz)v1.4.1 —— AI 手写判定(核心难点)
- 判定链:手写 Canvas → 白底 560px PNG → `/clgz/api/ai` → **腾讯云 GeneralHandwritingOCR**(`functions/_lib/tencentOcr.js`,TC3-HMAC-SHA256 手写零依赖签名;KV `clgz:ocr:config`;后台「AI 检测」页配 SecretId/SecretKey/Region)。**关键字段坑已修复:云响应字段 TextDetections(不是 TextItems);前端契约字段 recognized(不是 text)**。免费额度 1000 次/月,超量计费——长期方案见 ML 计划
- 三题型(ClgzPage 题面分支:cur.from → artifact → 文字):
  1. **文字题干**(语文易错字词/生物/史地等):显示 word 与目标字大字
  2. **图形题**(v1.2.x):27 条目看图写名称中的字。`artifacts.tsx` 键=题库 word;每条目 `{node, tip}`;tip 类别必须写清(仪器名称/工具名称/器材名称/实验操作名称/图形名称/图中标记名称/生物名称/发育时期名称/磁场特殊物质/光线汇聚点)——物品图写物品名、操作图写操作名;素材 15 张来自 Wikimedia Commons(CREDITS.txt)+12 个手绘 SVG;`HandwritingPad` 支持 `hintText` 覆盖占位语(图示/古诗文题不泄露字形)
  3. **古诗文挖空**(v1.3.0/1.3.1):语文科目并入 `buildPoemChars()` 自动派生(见下),题面给出处《篇名》+原文目标字挖空□,玩家凭记忆手写
- **语文科目 = 40 条静态易错字词 + 313 条古诗文派生 = 353 条**(`chars.ts` 引入 `@/games/mlgx/bank`):每句 traps 全量 + `POEM_KEY_EXTRAS`(约 90 句人工挑的主旨句关键字)。**改默了个写题库即自动同步,勿再手动维护字表**
- **玩家自愿贡献笔迹(v1.4.0 采集 / v1.4.1 选项修正 / 平台 v2.9.10 后台面板)**:结算页默认**不勾选**,玩家选「匿名贡献」或「实名贡献」(两者**并列互斥**,不是递进)后上传本局归一化笔画点序列 —— 不采集昵称(除非实名)、IP、UA、精确时间。接口 `POST /clgz/api/strokes`(限频/字段白名单重建/KV 日期分片),`GET` 供主界面「特别鸣谢」**实时**展示(无需发布操作);后台「数据采集 → 玩家贡献」页可查看/导出 JSONL/删除分片。方案与隐私红线见 `docs/clgz/clgz_handwriting_contribution.md`
- **v1.3.2 修复**:判错提示曾把目标字直接回显(等于告诉答案),现只回显玩家自己写成的字
- 判定收紧历史:v1.0.4 收紧/v1.0.5 放松/最终 v1.1.4 删除像素重合度算法(handwriting.ts 已删),AI 为唯一判定;OCR 不可用时提示重试,绝不本地判分
- 后台「数据采集」页(`/admin/clgzdata`):笔迹采集(复用手写框,IndexedDB,导出 JSONL 存 `clgz-character-data/samples/`,gitignore)+识别测试(调腾讯 OCR 统计命中率导出报告)

### 分了个类(flgl)v1.2.0 —— 传送带分类
- 玩法:296 物质传送,拖入类别按钮;难度越高类别越全/出牌越快(困难 4 卡位);v1.2.0 出卡计时从卡片真正进入传送带才开始(冻结期 spawnIn 不递减);115° 斜纹动画周期对齐
- 文件:`src/games/flgl/*`;KV `flgl:*`。状态:稳定

### 配了个平(plgp)v1.0.8 —— 配平答题
- 111 条审定方程式;简单点选系数,标准/困难手填;比例解判错(最简整数比);结算错题展示(完整正确方程式);方程卡两行结构+自适应不超卡面
- 文件:`src/games/plgp/*`;KV `plgp:*`。状态:稳定

### 历了个史(llgs)v1.3.1 —— 时间轴排序
- 240 条课标事件;点选卡+方位按键(简单标准左右 2 键;困难加四角构成同年并列);列模型 cols[][];对则锁定、错可再调、不扣血(每局必通关,提交次数即失误)
- 文件:`src/games/llgs/*`;KV `llgs:*`。**注意:前台排行榜页(llgs 得分列)与后台榜单管理均已有 llgs;但后台榜单/看板未接 mlgx(见待办)**

### 默了个写(mlgx)v1.1.1 —— 古诗文默写记忆(最新)
- 四题型,全点选无键盘:
  1. 句对匹配:给上句/下句 4 选 1,干扰项优先同篇/同作者
  2. 字池拼句(v1.1.1 改版):**不显示字数槽位**,目标句标点直接印在答题行上,点选汉字自由填入各段(点标点移光标),整句逐字判定——考句读记忆
  3. 篇章复原:原文紧邻连续 4 句乱序按序点选
  4. 缺字飞花令(v1.1.1 改版):每句挖去一个字显示□(命中句挖令字、干扰句挖它字),凭记忆勾选**缺的字恰为令字**的句子——旧版「找含令字的句子」被用户否掉(纯眼力无记忆价值)
- 题库 `src/games/mlgx/bank.ts`:100 篇 361 句(高中课标 72 篇 + 初中必背高频;小学篇目已清出;删过长亭送别/老子八章/季氏/孟子一则/逍遥游/谏逐客书/观刈麦——用户指定)。每句:`key` 主旨句 / `cue` 理解性题干 / `traps` 易错字→干扰字 / **`cont` 紧邻标记**:只有原文紧邻且同自然段的相邻句才能出接句/排序题(曾出过琵琶行下句判定错误等严重事故,已用回归测试锁死);篇章复原只取 cont 连续窗口
- 抽取权重:`EXAM_WEIGHT=2`(2017 改革以来真题考过篇目×2,锚点:2026 全国二卷琵琶行/2025 全国一卷望海潮·书愤等 15+ 条,部分年份待核)、`JUNIOR_WEIGHT=0.5`(初中篇目为高中一半)、篇内 key 句 70% 优先;标准/困难字池混入同篇其他句的字
- 一局 8 题 3 血提示 2 次;结算**错题回顾**(逐条列正确答案);排行榜 v1.1.0(三档独立、令牌、超越数、失败重试,排序 得分↓用时↑提示↓);「近年高考考查」徽标
- 文件:`src/games/mlgx/*`、`functions/mlgx/api/*`;KV `mlgx:*`
- **题库待批注稿:`docs/mlgx/mlgx_review_priority.md`(+docx, 260 条待批;已处理 6 条列在顶部)等用户批注**——知识性内容(原句/cue/易错字/年份)一律以用户审定为准,不要擅自改

### 平台 v2.9.9
- 主界面:7 游戏卡 + **2 个「敬请期待」空槽**;「玩法介绍」弹窗七个子页;「建议反馈」(昵称+内容+鸣谢意愿,POST /api/feedback);「特别鸣谢」;「更新日志」弹窗(只弹一次)
- 管理后台 `/admin`(ADMIN_TOKEN 登录):数据看板/**榜单管理**/建议反馈/审计日志/会话管理/AI 检测(双作用域:英了个语 DeepSeek + 错了个字腾讯 OCR)/游玩记录/数据采集
- **v2.9.9 已补齐 mlgx 后台接入**(原「已知缺口」关闭):`functions/admin/api/rank.js` GAMES 增 `mlgx`(前缀 `mlgx:`、三档、排序 得分↓→用时↑→提示↑)、RanksPage 增 tab、Dashboard GAME_STATS 增统计
- **v2.9.9 顺手修复**:后台得分制判断原只含 clgz/flgl,配了个平/历了个史误走血量分支显示「❤ undefined」;现统一为得分制(配了个平/默了个写标注「答对 N 题」),技能列按游戏是否含 `tools` 显示

---

## 五、数据与机器学习计划(错了个字识别)

- 目标:用自训小模型(浏览器端 ONNX,零边际成本)替代腾讯 OCR(免费 1000 次/月,超量计费)
- 完整计划:`docs/clgz/clgz_ml_plan.md`(隐私红线/按书写人划分/影子模式/红线指标);**M1 已落地**(后台数据采集页 + clgz-character-data 本地存储 + 渲染脚本 `scripts/clgz/render_clgz_samples.py`)
- 现状:用户已导出第一批(39 字×2 条,correct/finger/ps 手机指写)待入库;数据放 `clgz-character-data/samples/*.jsonl`
- 学校算力(北邮普惠算力):推荐 JupyterLab(GPU) 或 PyTorch 2.1 镜像,0.5 卡足够;训练脚本待数据齐后编写(计划:按书写人切分/设备风格增广/ONNX 导出/int8 量化 <300KB)
- 当前判定口径:腾讯 OCR 文本包含目标字 → 正确;写错提示识别结果;难辨认提示重写

---

## 六、已知坑(踩过的,务必绕开)

1. **`public/_routes.json` 白名单**:新增 SPA 路由(/mlgx 曾因此 404)必须把 `"/<路径>"` 和 `"/<路径>/api/*"` 加进 include,否则 Pages 走静态 404
2. **Windows Git Bash heredoc 截断**:长 heredoc(尤其含中文/引号/`${}`)会被截断或展开;写脚本一律用 Write 工具写成 `.py` 文件再 `python xxx.py`,完成后删除;`python -c "..."` 双引号内 `${}` 会被 bash 展开,禁用
3. **tsc strict 未用变量**:build 前删掉没用的 import/变量(常见 unused 报错)
4. **更新日志弹窗**:`UPDATE_ITEMS` 只列本批(用户明确要求;曾因保留旧条目导致「日志没更新」);`UPDATE_ID` 为内容哈希
5. **云端函数响应字段坑**:腾讯 OCR 是 `TextDetections`;前端契约字段 `recognized`;改字段先全局搜消费方
6. **mlgx `cont` 紧邻机制**:题库新增句子必须逐对核实原文紧邻才标 `cont`,否则接句/排序会给出错误答案(严重);任何题库改动先跑 `npm test`(mlgx 测试含紧邻/掩码/加权/统计等不变量)
7. **错了个字图形题**:`artifacts.tsx` 以题库 `word` 为键;新增图示条目必须同时给 `tip` 类别;素材放 `public/img/clgz/` 并登记 CREDITS.txt(Commons 自由许可图优于网络图搜——后者水印/答非所问)
8. **古诗文字表自动派生**:`chars.ts` 引入 `@/games/mlgx/bank`,改 mlgx 题库即同步;不要再手动改语文古诗文条目
9. **KV TTL 下限 60s**:短窗口限频用 `windowRate`(已实现),别用 KV TTL 做秒级窗口
10. **代理与推送**:git 推送经常失败(直连 reset/代理未开);推完必须 `--unset http.proxy`;失败要如实报告「本地已提交待推送」
11. **静态资源 CDN 传播延迟**:部署后立即 curl 图片可能 404,稍等重试
12. **版本号注释**:各 version.ts 顶部注释是发布记录,新版本必须追加一行说明,界面版本号随之更新
13. **旧版清理**:删除过期的内测/临时脚本(scripts/_patch_*.py 这类一次性补丁用完即删,不要提交)
14. **`make_docx.py` 要用项目虚拟环境**:系统 `python` 没有 python-docx,会 `ModuleNotFoundError: No module named 'docx'`;
    正确写法 `.venv/Scripts/python.exe scripts/tools/make_docx.py docs/xxx.md`
15. **wrangler 登录别连发两次**:OAuth 约 3 个月过期,过期后非交互环境直接报缺 `CLOUDFLARE_API_TOKEN`;
    让用户**在自己的终端**跑一次 `npx wrangler login`。连发两次会抢同一个回调端口 8976,用户点了旧标签页就报
    `ErrorInvalidReturnedStateParam`、浏览器显示「拒绝连接」
16. **Pages 直传 + HTML 缓存**:推 GitHub **不会**自动部署(必须 `wrangler pages deploy dist`);
    线上核对时 `?t=` 对 HTML 不一定生效,`fetch` 要带 `Cache-Control: no-cache`,否则会抓到旧 HTML → 旧 bundle 已删 → 404 → 误判「没部署成功」
17. **AI 助手的固定开工清单见 `docs/platform/CONVENTIONS.md` §十**(工具链三件事 / 发布链路 / git 代理 / 日志文案 / 文档双份 / 测试门禁),每次接手先过一遍

---

## 七、接手操作守则(与用户协作)

- **人格与语言**:全程中文;汇报先给结论再给细节;技术术语给出处(文件:行号)
- **重大改动先方案后动手**:玩法/题库/界面改版,先出设计稿或改动清单请用户确认(用户会逐条给意见);知识性内容(古诗文原句、cue、易错字、真题年份)必须用户审定
- **每次改动全流程**:改代码 → build+test → deploy → 请用户真机验证(手机+电脑各试关键交互)→ 玩家日志文案交用户确认 → 用户说「同步」再 git push(代理)
- **测试即门禁**:`npm test` 必须全绿;新增逻辑配 lcg 种子随机测试;题库类改动先跑完整性不变量
- **用户偏好摘要**:
  - 更新日志弹窗只列本批、玩家视角、简短
  - 每次更新必须同步 platform_log(+docx)与独立游戏日志
  - 移动端体验优先(标题不竖排、按钮不挤压、触屏尺寸)
  - 题库贴合高考实际出题模式(理解性默写、主旨句、易错字),不出偏难怪
  - 错题回顾/超越数/重试等平台惯例必须齐全
  - 隐私红线:玩家笔迹须明示同意+匿名化;训练数据不入 git
  - 项目是个人娱乐向、非商业,界面文案可轻松但要准确

---

## 八、当前待办清单

> **唯一待办来源：`docs/platform/TODO_PLAN.md`（2026-12-31 更新，只列未完成事项）**。
> 摘要：
> 1. 错词斩 `ccz`（等用户抽检 `docs/ccz/ccz_bank_review.docx` → 引擎 → 玩法 → 榜单；贡献者：明天见）
> 2. 默了个写题库批注落实（等用户在 `docs/mlgx/mlgx_review_priority.md` 批注）
> 3. 绑定引导剩余部分（结算页一次性提示「生成个人 ID」）
> 4. 每日一关防作弊加固（远期：非历了个史每日成绩免令牌上报，补会话令牌校验）
> 5. 无限飞花令 / 错了个字 ML 自训（等贡献数据）/ 其它新游戏候选
>
> 已完成（不再列）：每日一关 D1–D4、新手引导补齐、全游戏种子化 S0–S6（平台 v2.10.0，2026-12-31）；
> 账号体系 1–5 期（2026-12-29）；OCR 用量监控（v2.9.19）。

---

## 九、关键文件速查

| 想改什么 | 去哪 |
|---|---|
| 主界面卡片/玩法弹窗/反馈/鸣谢 | `src/platform/HubPage.tsx` |
| 玩家更新日志 | `src/shared/updateNotice.ts` |
| 平台/各游戏版本号 | 见第一节文件列表 |
| 排行榜前台 | `src/platform/RankPage.tsx` |
| 管理后台 | `src/admin/`(页面在 pages/,路由在 App.tsx,导航在 AdminLayout.tsx) |
| AI 配置(DeepSeek/腾讯 OCR) | 后台 AI 检测页 → KV `ylgy:ai:config` / `clgz:ocr:config`,即时生效 |
| 错了个字字库/图形素材 | `src/games/clgz/chars.ts` / `src/games/clgz/artifacts.tsx` + `public/img/clgz/` |
| 默了个写题库 | `src/games/mlgx/bank.ts`(含真题权重 examObs) |
| 各游戏后端 | `functions/<缩写>/api/{rank,session}.js` + `functions/_lib/` |
| 文档体系 | `docs/`(CONVENTIONS 权威约定 / platform_log 总日志 / 各游戏报告 / 计划 / 交接) |

> 最后:遇到不确定的产品/口径问题,先按既有惯例实现并**明确列出你的假设**,请用户确认;绝不在未部署/未测试的情况下提交版本号。
