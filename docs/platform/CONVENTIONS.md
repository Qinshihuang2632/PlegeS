# p了个s 项目约定(持久化文档)

> 建立日期:2026-08-21
> 目的:将散落在 `HANDOFF_PROMPT.md`(交接 Prompt)与 `platform_log.md`(维护方法)中的全部既有约定集中成一份独立文档,持久化保存,供任何接手者/模型随时查阅执行。
> 权威性:本文档与 `HANDOFF_PROMPT.md` 同源同效;若两者出现出入,以最新一次 git 提交中的表述为准并在本文档「约定变更记录」补记。
> 使用方式:动手改任何代码/文档前先通读本文档;每条约定都源自实际教训,不是建议,是硬性要求。

---

## 一、版本号约定(核心铁律)

1. **六线独立**:化了个学 / 英了个语 / 错了个字 / 分了个类 / 配了个平 / 平台各自维护独立版本号,互不继承,严禁混淆。
2. **改哪个游戏,只递增哪个游戏的版本号**;平台层面的改动才递增平台版本号。
3. 版本号唯一来源(界面显示必须与其一致):

| 对象 | 版本号位置 | 常量 |
|------|-----------|------|
| 化了个学 | `src/version.ts` | `APP_VERSION` |
| 平台 | `src/version.ts` | `PLATFORM_VERSION` |
| 英了个语 | `src/games/ylgy/version.ts` | `YLGY_VERSION` |
| 错了个字 | `src/games/clgz/version.ts` | `CLGZ_VERSION` |
| 分了个类 | `src/games/flgl/version.ts` | `FLGL_VERSION` |
| 配了个平 | `src/games/plgp/version.ts` | `PLGP_VERSION` |

4. **版本号显示约定**(v2.3.8/v2.4.3 确立):任意游戏任意界面下方都显示**该游戏自己**的版本号(排行榜、玩法介绍弹窗底部、局内 footer 均按当前游戏显示,不得误显其他游戏版本)。
5. 缩写固定:化了个学=hlgx、英了个语=**ylgy**(v1.4.9 起,由历史遗留的 `ws` 改名;旧链接 `/ws`、旧参数 `?game=ws` 重定向兼容)、错了个字=clgz、分了个类=flgl、配了个平=plgp、诗了个句=slgj(开发中)、**历了个史=llgs**(v2.9.0 上线)。
6. **新建游戏的文件缩写必须先问用户**(v2.5.5 起):命名前弹窗让用户给出缩写,用户确认后才建 `src/games/<缩写>/`、`functions/<缩写>/`、路由、KV 键——不得自行拟定。

## 二、开发 / 测试 / 构建 / 部署流程

```bash
npm run dev          # 本地 Vite 开发
npm run dev:pages    # wrangler pages dev dist --kv=RANKINGS(本地模拟线上)
npm test             # Vitest(已内置 --pool=forks, Windows 勿用默认线程池!)
npm run test:api     # node scripts/qa/api_selftest.mjs(API 契约自测)
npm run build        # tsc -b && vite build(产出 dist/)
npx wrangler pages deploy dist --project-name=hua-liao-ge-xue --branch=main   # 部署生产
```

**发布流程(六步固定顺序,不可跳过)**:

1. 改代码 → 跑 `vitest run --pool=forks` 全量测试通过;
2. `npm run build` 构建通过;
3. `npx wrangler pages deploy dist --project-name=hua-liao-ge-xue --branch=main` 部署;
4. **线上验证**:抓 https://ps.lingben.top 的 JS bundle 确认版本号/新功能生效(CDN 有缓存,用 `?t=时间戳` 破缓存);
5. 更新对应游戏日志 + 平台日志(见「文档与日志约定」),`python scripts/tools/make_docx.py` 生成 docx;
6. 提交 git(**提交前必须按「Git 约定」弹窗询问用户**)。

## 三、Git 同步与提交约定

1. **每次更新必须 git 同步**(2026-08-16 起强制):任何改动(代码/文档/日志)完成后立即 `git add` + `git commit` + `git push`,禁止只存本地。——教训:曾因长期未同步导致日志被双重转码损坏且不可逆(f0510ff 修复)。
2. **提交前必须弹窗询问用户两件事**(2026-08-17 起强制):
   - ① 是否已开启临时代理(127.0.0.1:7890)。用户确认后配置 `git config http.proxy http://127.0.0.1:7890`(同时配 https.proxy),**推送完成后立即 unset 撤销**;
   - ② 用户是否已实际检查问题确实修改完成——防止版本号空转/未部署/未验证的无效版本更迭。
3. **部署与验证先行**(2026-08-17 起强制):涉及线上表现的功能,先部署并线上验证(确认 bundle 版本号)再提交 git。——教训:2026-08-17 版本号先提交未部署,线上停留旧版。
4. **贡献人认定**:版本更新未提及贡献者时,一律默认只有 **ps**(项目所有者);有他人参与必须在日志中注明。

## 四、文档与日志约定

1. **日志双份同步**:每个版本更新都要写两处:
   - 对应游戏 `docs/xxx_summary_report.md`——版本历史**正序追加在文件末尾**(最早的版本在最前);
   - 平台 `docs/platform/platform_log.md`——「历史进程」表格末尾**追加一行**(日期、小游戏、版本、概要、**贡献人**;平台行一律 ps,游戏行未提及他人默认 ps,有人参与照实列全如「ps、在下雨」)。
2. 每次更新 md 日志后运行 `python scripts/tools/make_docx.py docs/xxx.md` 同步生成 .docx(md + docx 双份)。
3. docs/ 下文档编码一律 UTF-8;不要用会触发编码转换的工具反复另存(历史乱码事故根源)。
4. **接手模型纪律**:接手后先读 `docs/platform/platform_log.md`(历史+约定)与本文档再动手;高风险操作(清榜/删数据/改密钥/重部署)必须先向用户确认,宁可多确认,不擅自推线上或改数据。
5. **贡献人双处同步约定(2026-08-30 确立, 2026-09-05 强化)**:此后所有**非本人(ps)贡献人**对更新有贡献时,必须在**日志(贡献人列/版本条目)**与**主界面「特别鸣谢」弹窗**(`src/platform/HubPage.tsx` 内硬编码列表)两处同时同步 Ta 的贡献——新增条目或在既有条目中补充本次游戏版本与内容,缺一不可,不得只记日志。

## 五、安全约定(绝不违反)

1. **生产 `ADMIN_TOKEN` 绝不以明文出现在对话/代码/日志/commit 中**。写入方式:`wrangler pages secret put ADMIN_TOKEN`(生产);本地用 `.dev.vars`(已 gitignore)。
2. **违禁词表双份必须同步**:`src/shared/badwords.ts`(前端)与 `functions/_lib/badwords.js`(后端),任何一侧增删词都要同步另一侧。
3. **`scripts/qa/verify_prod.mjs` 保持非破坏性**:绝不清榜,收尾仅按唯一测试昵称自删测试痕迹并断言真实数据原样保留(可连续重跑)。
4. 排行榜删除/清空等破坏性操作仅限管理后台(令牌登录)执行,且全程写审计日志。

## 六、排行榜 API 通用约定(三游戏一致)

1. 防刷与校验:提交限频 3s/IP(超限 429,统一用 `windowRate`);昵称清洗(trim / 去控制字符 / ≤10 字 / 含违禁词 400 / 过滤 `< >`);开局一次性令牌 + 服务端计时校验;成绩用时下限与各项上限(clamp)按游戏/难度独立设置(失败局 hp=0 放宽);同名放开(靠上榜时间区分);单榜上限 200 条。**具体数字一律以 `functions/<g>/api/rank.js` 与 `src/games/<g>/core.ts` 常量为准,本节不复述(见 §十三)。**
2. KV 键分布(勿改):
   - 化了个学:裸键 `easy` / `normal` / `challenge` / `extreme`
   - 英了个语:`ylgy:easy` / `ylgy:normal` / `ylgy:hard`(v1.4.9 由 `ws:` 改名,线上旧键 `ws:*` 已复制迁移、保留未删)
   - 错了个字:`clgz:all`
   - 分了个类:`flgl:easy` / `flgl:normal` / `flgl:hard`
   - 配了个平:`plgp:easy` / `plgp:normal` / `plgp:hard`
   - 建议反馈:`feedback`(上限 500 条,超出丢最旧)
3. 平台分离:mobile / desktop 榜单分开,排名仅同平台比较。
4. 排序规则:
   - 化了个学:hp↓ → 消除组数(clears)↓ → 用时↑ → 技能使用次数(tools)↑;0 心无组数旧记录按用时降序;
   - 英了个语:hp↓ → 填写字母数(clears)↓ → 用时↑ → 技能使用次数↑;
   - 错了个字:得分(score)↓ → 用时↑;
   - 分了个类:正确数(score)↓ → 用时↑(score 上限 clamp 20);
   - 配了个平:答对数(score)↓ → 用时↑ → 提示使用(tools)↑(score 上限 clamp 8)。

## 七、后台管理与审计约定

1. `/admin` 独立 SPA(入口 admin/index.html),ADMIN_TOKEN 令牌登录。
2. 模块:**数据看板**(七款游戏榜单条目统计)/ **榜单管理**(七款游戏独立 tab:查看 / 搜索 / 单条删除 / 清空单难度 / 清空全部)/ 审计日志 / 会话管理 / 建议反馈 / 游玩记录 / **数据采集**(错了个字:管理员采集笔迹 + 玩家贡献样本)。
3. **后台接入一款新游戏必须改三处**(漏任何一处即功能缺失):`functions/admin/api/rank.js` 的 `GAMES`(漏加则查询直接 400)、
   `src/admin/pages/RanksPage.tsx` 的 `GAMES` 与得分制/技能列判断、`src/admin/pages/DashboardPage.tsx` 的 `GAME_STATS`。
4. **得分制 vs 血量制**(后台表格按此分支渲染,接错会显示「❤ undefined」):
   得分制(条目只有 `score`,无 `hp`)—— 错了个字 / 分了个类 / 配了个平 / 历了个史 / 默了个写;血量制(有 `hp`)—— 化了个学 / 英了个语。
5. **所有删除/清空操作必须写审计日志**(rank_delete_one / rank_clear_mode / rank_clear_all / feedback_delete_one / feedback_clear / clgz_contrib_clear 等)。
6. 审计日志环形上限 500 条。

## 八、已知坑与技术注意(操作前必读)

1. **Vitest 在 Windows 必须 `--pool=forks`**(默认线程池会挂起);偶有残留 node 进程,用 `taskkill //F //T //PID` 清整棵进程树(workerd 会不断重启)。
2. **本地验证**:`npx wrangler pages dev dist --kv=RANKINGS --persist-to .wrangler/state --port 8799`,用完必须杀掉进程树(端口 8799 常被占用)。
3. **CDN 缓存**:部署后线上可能延迟生效,验证用 `?t=时间戳` 破缓存;压缩后 JS 变量名/字符串会变(minCover 变 `.55`、函数名被内联),检测功能用**行为特征码**而非名称。
4. **curl 中文乱码**:git-bash 下 curl 中文输出乱码,线上验证用 Node fetch。
5. **路由白名单 `public/_routes.json`**:新增任何路径必须加进去(现有:/hlgx/api/*、/hlgx/hua、/hlgx/rank、/ylgy/api/*、/ylgy、/ws(旧链接,SPA 重定向兼容)、/clgz/api/*、/clgz、/flgl/api/*、/flgl、/plgp/api/*、/plgp、/api/feedback、/admin/*),漏加则线上 404。
6. **git 代理是临时的**:推完必须 `git config --unset http.proxy`(及 https.proxy),不留全局配置。
7. **日志日期时区**:fmtDate 固定 Asia/Shanghai。
8. 错了个字判定调参:用控制台 `__clgzSnapshot()` 查看墨迹/字形 ASCII 快照与 cover/stray 详情;**不要加面积比上限**(v1.0.5 教训,误伤认真写粗笔画的玩家)。
9. **`scripts/tools/make_docx.py` 必须用项目虚拟环境的 Python**:系统 `python` 没有 python-docx,直接跑会 `ModuleNotFoundError: No module named 'docx'`;
   正确写法 `.venv/Scripts/python.exe scripts/tools/make_docx.py docs/xxx.md`。
10. **`npm test` 脚本未带 `--pool=forks`**:Windows 下手动跑 `npx vitest run --pool=forks`(见第 1 条)。
11. **node 路径不要硬编码**:`~/.workbuddy/binaries/node/versions/` 下的目录名会变(如 `22.22.2` → `22.22.2-6`),用 PATH 里的 `node`/`npx`。
12. **wrangler 登录态(2026-12-04 踩过)**:OAuth 令牌约 3 个月过期,过期后 `wrangler pages deploy` 在非交互环境直接报
    `CLOUDFLARE_API_TOKEN` 缺失 → **让用户在自己的终端跑一次 `npx wrangler login`**。
    **切勿连续发起两次 login**:两个流程抢同一个回调端口 8976,用户点了旧标签页就会报 `ErrorInvalidReturnedStateParam`,
    浏览器显示「拒绝连接」。另可用 `CLOUDFLARE_API_TOKEN` 环境变量,但**绝不要用户把 token 贴进对话**。
13. **Pages 是直传模式**:推 GitHub **不会**触发自动部署,必须 `wrangler pages deploy dist`;因此「已提交」≠「已上线」,核验看 bundle。
14. **线上核对的缓存坑**:`?t=时间戳` 对 **HTML** 不一定生效(第 3 条只解决了静态资源)。若第一次抓到的是旧 HTML,
    它引用的旧 bundle 在新部署里已删除 → 抓到 404 → 所有字符串检测全 false,极易误判「部署没生效」。
    **正解**:`fetch` 时带 `Cache-Control: no-cache` + `Pragma: no-cache`,并同时比对本次部署的 preview 域名。

## 九、新增游戏标准模式(参考错了个字上线流程)

新增一款游戏需同步完成:

0. **先问用户要文件缩写**(v2.5.5 起,见「版本号约定」第 6 条),用户给出后再动手命名;
1. `src/games/<缩写>/` 游戏目录(含 `version.ts` 独立版本常量、core 纯逻辑、页面、玩法介绍组件);
2. `functions/xxx/api/rank.js` 独立榜单 API(复用 `_lib/` 的 ranklib/ratelimit/badwords/auth/audit);
3. `public/_routes.json` 白名单加新路径;
4. RankPage 的 GAMES 配置加 tab;HubPage 加卡片 + 玩法介绍子页;
5. `docs/xxx_summary_report.md` 独立日志(正序)+ platform_log.md 追加行 + make_docx 生成 docx;
6. 前端跳转/直链参数用该游戏缩写(如 `?game=clgz`)。

## 九、音效约定(五游戏统一)

1. 全站共用一套 Web Audio 合成引擎 `src/shared/audio.ts`(零音频文件), 静音状态(`HLGX_Audio.isMuted()`)全站共享, 各游戏顶栏都有 🔊/🔇 切换按钮。
2. 新增游戏必须接入四类语义音: 答对 → `correct()`、答错/扣血 → `wrong()`、通关 → `win()`、失败 → `lose()`(语义别名映射到 clear/hurt/win/lose); 流程上避免重复触发(如不可在未填满时播错误音)。
3. 该引擎为化了个学 v1.0 迁移而来, 新音效直接在此文件扩展。

## 常规更新路径(2026-09-05 用户确立)

此后每一次更新的标准流程(四步, 顺序固定):

1. **改代码**:在用户要求下完成代码修改与自测(全量测试通过);
2. **实机确认**:向用户确认「已实机测试更新已实现」(用户实际体验/检查通过);
3. **玩家版更新日志**:生成一版**面向玩家的更新日志文本**(写入 `src/shared/updateNotice.ts` 的 `UPDATE_ITEMS`, 玩家视角措辞, 不写内部术语)交用户确认;
4. **git 同步**:在 2、3 均确认后, 提醒用户打开临时代理, 完成提交推送, 完成后清除代理配置。

配套机制:**更新日志弹窗**(v2.9.3)——玩家打开平台时, 若 `UPDATE_ID`(平台+各游戏版本拼接)较 localStorage 记忆有变化, 弹出一次更新日志, 可 ✕/「知道了」关闭, 关闭后不再弹(直到下次更新); 弹窗数据源即第 3 步确认的 `UPDATE_ITEMS`。另注意:用户未发指令前**不需要主动 git 同步、不需要弹窗询问代理**(2026-09-05 用户约定)。

---

## AI 检测接入约定(2026-08-30 起, 用户确立)

英了个语 v1.6.0 起引入 AI 单词检测, 管理后台「AI 检测」页可实时配置。接入约定(代码内置于 `functions/_lib/aicheck.js`, 改动前必读):

1. **配置来源优先级**:KV `ylgy:ai:config`(管理后台实时修改, 对局中即时生效, 无需重新部署) → 回退环境变量 `DEEPSEEK_API_KEY`(初始部署用)。
2. **Provider 映射**:新 AI 提供商必须兼容 OpenAI `/chat/completions` 协议(baseURL + 默认模型), 在 `AI_PROVIDERS` 表登记后即可在管理后台选择;不兼容的协议拒绝接入。
3. **Prompt 契约(固定)**:输入单词 → 输出 JSON `{"is_word": true|false, "pos": "词性缩写", "zh": "中文释义 ≤18 字"}`。
4. **响应契约(固定, 前端依赖)**:`detectWord()` 统一返回 `{ok:true, isWord, pos?, zh?}` 或 `{ok:false, msg}`——`ok:false` 时前端自动回退词库判定(旧行为), 保证 AI 不可用不阻塞游戏。
5. **实时性约定**:对局中玩家每填满一个「非参考答案」词即实时异步调用(不阻塞输入);15 秒超时;同词结果 KV 缓存 24h;每 IP 每分钟限频 20 次。
6. **安全**:API Key 只存 KV/环境变量, 不下发前端;管理端展示一律脱敏(前4+****+后4);每次保存/测试写审计日志(`ai_config_update` / `ai_config_test`)。
7. **游戏侧判定契约(ylgy v1.6.0)**:填满单词先与生成时参考答案比对(一致 → 变绿锁定, 零延迟);不同才走 AI——真实单词 → 仅提示释义不锁定可删改;非真实单词 → 扣血红 2 秒;AI 不可用 → 回退词库判定。

---

## 十、AI 助手开工清单(每次接手先读这一节)

> 由来(2026-12-04 用户确立):上下文被压缩后,助手容易忘掉环境细节与协作习惯而重复犯错。
> 因此把「工具链坑 + 协作硬规则」沉淀到本文档,要求**每次开工按此清单过一遍**,不依赖短期记忆。

1. **先读什么**:本文档(§二 流程 / §八 已知坑 / 本节)+ `docs/platform/HANDOFF_PROMPT.md`(§六 已知坑、§八 待办清单)。
   两份同源同效;**以最新 git 提交中的表述为准**。
2. **版本号归属**:改哪个游戏只递增哪个游戏的版本号;平台侧(主界面/排行榜/管理后台/通用件)改动才动 `PLATFORM_VERSION`。
   新建游戏的文件缩写**必须先问用户**。
3. **工具链三件事**:`make_docx` 用 `.venv/Scripts/python.exe`;单测加 `--pool=forks`;`node`/`npx` 用 PATH 里的,不写死版本目录。
4. **发布链路**:确认 wrangler 登录态(过期请用户自己 `wrangler login`,**别连发两次**)→ `npm run deploy`(Pages 直传,推 GitHub 不会自动部署)
   → 线上核 bundle 版本(`fetch` 带 `no-cache`,光靠 `?t=` 不够)。
5. **git**:`push` 前**先问用户代理是否已打开**(127.0.0.1:7890),用 `-c http.proxy=... -c https.proxy=...` 临时指定,
   推完确认无残留;失败**不要反复重试**,如实报「本地已提交待推送」。
6. **更新日志**:玩家视角文案**直接写**进 `src/shared/updateNotice.ts`,不必逐次请用户确认(用户会定期翻看);
   只列本批、不写内部术语。
7. **文档双份**:md 改动后跑 `make_docx` 生成同名 docx;平台日志追加行(含贡献人)+ 对应游戏 `docs/<缩写>_summary_report.md` 正序追加。
8. **测试即门禁**:`npx vitest run --pool=forks` 全绿 + `node scripts/qa/api_selftest.mjs` 全绿 + `npm run build` 通过,缺一不提交。
9. **不猜,先看**:涉及题库/原句/年份等知识性内容一律以用户审定为准;看不清、测不准就如实说「不确定」,不编数据。
10. **高风险先确认**:清榜/删数据/改密钥/**重部署**属高风险,先向用户确认;不擅自推线上、不擅自改线上数据。

## 十一、约定变更记录

| 日期 | 约定 | 说明 |
|------|------|------|
| 2026-08-16 | 每次更新必须 git 同步 | 日志双重转码损坏事故教训 |
| 2026-08-17 | 提交前弹窗问代理 + 实际检查;部署与验证先行 | v2.3.8 先提交未部署教训 |
| 2026-08-17 | 版本号显示约定(任意界面显示该游戏版本) | v2.3.8 / v2.4.3 确立 |
| 2026-08-21 | 本文档建立,全部约定集中持久化 | 整理自 HANDOFF_PROMPT.md + platform_log.md |
| 2026-08-21 | 英了个语缩写 ws→ylgy 全量改名;新建游戏缩写必须先问用户 | v1.4.9 / 平台 v2.5.5 |
| 2026-08-21 | 建议反馈新增「鸣谢意愿」问询,随建议提交后台展示 | 平台 v2.5.5 |
| 2026-08-21 | 平台日志历史进程表新增「贡献人」列(补全 64 行历史) | 平台 v2.5.5 |
| 2026-08-30 | 非 ps 贡献人的贡献必须同步到主界面「特别鸣谢」弹窗, 不得只记日志 | 楠鸢贡献(题库扩容/分了个类调整)同步时确立 |
| 2026-09-05 | 贡献人双处同步强化: 日志贡献人列与特别鸣谢栏必须同时更新, 缺一不可 | 历了个史 v1.0.0 wcx 贡献时强化 |
| 2026-09-05 | 常规更新路径四步(改码→实机确认→玩家版日志确认→代理同步) + 玩家端更新日志弹窗 | 更新弹窗上线(平台 v2.9.3) |
| 2026-08-30 | AI 检测接入约定(provider 映射/prompt 与响应契约/KV 配置/降级/安全) | 英了个语 v1.6.0 + 管理端 AI 设置页(平台 v2.8.4) |
| 2026-12-04 | 新增「§十 AI 助手开工清单」+ 补充工具链坑(§八 9~14) | 上下文压缩后遗忘环境细节会重复犯错;把 make_docx 虚拟环境、`--pool=forks`、wrangler 登录 state 冲突、Pages 直传、HTML 缓存等沉淀成固定清单,开工先读 |
| 2026-12-04 | 玩家更新日志文案由助手直接写入,不再逐次请用户确认 | 用户明确要求(会定期翻看 `src/shared/updateNotice.ts`) |
| 2026-12-04 | `git push` 前必须先问用户代理是否已开,禁止直接尝试访问后反复重试 | 代理未开时会连不上,重试白烧 token |
| 2026-12-31 | 新增 §十三「变量统一(单一数据源)规范」; §六 第 1 条改为引用代码常量(原 60s 限频/≥10s 描述已过期) | 排查旧用例滞后时发现 5 处跨端配置漂移(历了个史分数上限/配了个平提示上限/playlog 白名单/更新日志映射/提交限频 500), 用户要求固化变量统一 |

## 十二、种子化（可复现关卡）规范（2026-12-30 用户确立）

> 用户原话：「要把关卡生成逻辑像我的世界那样种子化，这是我们规范游戏开发的必由之路」。
> 目的：①每日一关「全站同一套题」；②以后可做 fixseed 复盘 / 分享种子 / 回放；③测试可复现。

1. **统一 RNG 工具** `src/shared/rng.ts`（`hashSeed` / `mulberry32` / `rngFromSeed`）；
   `daily.ts` 里的重复实现迁过去，全平台只留这一份。
2. **核心逻辑（`core.ts` 等）不得直接调用 `Math.random`**：
   所有影响「题目内容 / 布局 / 顺序 / 答案」的随机，必须来自传入的 `rng: () => number = Math.random` 参数；
   工具、提示等局内随机同样走该 rng（保证同种子 + 同操作 → 同结果）。
   - 允许的例外：函数签名的默认值 `rng = Math.random`、纯表现层（动效抖动/延迟等，不影响状态）。
   - 检查：`grep -n "Math.random" src/games/*/core*.ts` 应只出现在默认参数行。
3. **开局接口形态**：`newGame(mode, rng?)`；页面创建 rng：
   - 每日一关：`rng = rngFromSeed("llgs-seed:" + YYYY-MM-DD)`（日期种子，全站同题）
   - 普通模式：`crypto` 随机 seed（预留 URL `?seed=` 复现/分享）
4. **验收测试**（每游戏必须有）：同 seed 调两次 `newGame` → 结果深度相等；不同 seed 不同；
   固定 seed 模拟一局操作 → 结果确定。
5. **新游戏开发强制项**：`core` 必须接受 rng 注入，否则不算完成开发（见「九、新增游戏标准模式」）。

## 十三、变量统一（单一数据源）规范（2026-12-31 用户确立）

> 起因：2026-12-31 排查发现同一组数值在多处各写一份后漂移——历了个史困难 6 张事件卡但后端分数上限仍写 5（困难成绩被截成 5 分）；配了个平提示每局 2 次但后端上限写 16；游玩记录接口白名单漏了默了个写（上报全被 400 拒收）；更新日志的版本映射漏了英了个语/配了个平（新条目会被静默过滤）；化了个学/错了个字提交限频用 `countIncr` 传 3 秒（KV 的 `expirationTtl` 下限 60 秒 → 本地/线上提交直接 500）。
> 用户要求：「在开发固化约定里加上一条要统一变量设置」。

1. **单一数据源（SSOT）**：同一含义的数值 / 清单 / 文案只能有一处权威定义，其他位置必须引用它，禁止复制字面量。
   - 业务常量权威在前端 core：`src/games/<缩写>/core.ts`（每局题数/卡数、提示上限、模式表、HP、ROUND_*、HINT_LIMIT 等）；
   - 全局清单权威在 `src/shared/`：`daily.ts`（`DAILY_GAMES` / `DAILY_MODES`）、`badwords.ts`（违禁词）、`rng.ts`（随机工具）；
   - 后端通用件权威在 `functions/_lib/`：`ranklib.js`（排序/模式）、`ratelimit.js`（限频实现）、`badwords.js`（须与前端逐词一致）；
   - 版本号唯一来源仍为 §一 的 version.ts 表；`src/shared/updateNotice.ts` 的 `CURRENT_VERSION` 映射必须包含全部七款游戏标签，否则新更新条目会被静默过滤。
2. **禁止魔法数字**：接口里的上限/阈值/白名单（`SCORE_MAX`、`TOOLS_MAX`、`CLEARS_MAX`、`FILLS_MAX`、`MIN_SECS`、`SUBMIT_TTL`、`RANK_LIMIT`、昵称长度、限频窗口、游戏清单等）必须命名成常量，并在行内注释注明依据（对接哪个 core 常量或哪条约定），不得直接写裸数字。
3. **改动联动清单**（改任何阈值/清单前逐项过一遍）：
   - 先 `grep` 全仓该数值/名称（`src`、`functions`、`scripts/qa`、`docs`），确认所有出现点；
   - 依次同步：`core.ts` 常量 → 页面结算提交字段/文案 → `functions/<g>/api/rank.js` 的校验与 clamp → 其他接口白名单（`profile` / `scores` / `daily` / `playlog` / `admin`）→ `src/shared/daily.ts` 与 `functions/api/daily.js` → `updateNotice.ts` → 相关文档；
   - 新增游戏或新增按游戏区分的字段时，必须补齐所有「按游戏列举」的清单：`DAILY_GAMES`、`DAILY_MODES`、`functions/api/{playlog,daily,profile,scores}.js`、`functions/admin/api/rank.js`、`RankPage` / 后台 `RanksPage` / `DashboardPage`、`updateNotice.CURRENT_VERSION`。
4. **自动校验（不许绕过）**：`src/shared/configConsistency.test.ts` 读 `functions/` 源码与前端常量逐项对照（游戏清单、每日难度表、违禁词双端、各游戏分数/提示上限、`SUBMIT_TTL`/`RANK_LIMIT`、限频实现方式、更新日志映射完整）。今后凡新增跨端共享变量，必须同时在该测试加一条断言；`npm test` 全绿才算完成。
5. **KV 平台限制**：`countIncr()` 的 `expirationTtl` 必须 ≥60 秒（Cloudflare KV 硬下限，传更小值 put 抛 400 → 接口 500）。需要 <60 秒的短窗口（如榜单提交 3 秒防连点）一律用 `windowRate()`，它会自行把 KV TTL 钳到 60 秒。
6. **测试与 QA 脚本不得滞后**：`scripts/qa/api_selftest.mjs`、`e2e_local.mjs`、`verify_prod.mjs` 检查的是「当前契约」。任何影响接口契约/阈值/路由/字段的改动，必须在同一版本内同步更新相关脚本（或删除过时用例）；不允许提交必然会失败的脚本。改完后用对应命令实跑一遍再提交。

