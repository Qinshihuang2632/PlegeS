# p了个s 项目 · 长期记忆

> 正式约定以 `docs/CONVENTIONS.md` + `docs/HANDOFF_PROMPT.md` 为唯一权威；本文件只记「环境级」实操要点。

## 环境要点（每次踩过）

- **python-docx 只在项目虚拟环境里**：`python scripts/make_docx.py` 会 `ModuleNotFoundError: No module named 'docx'`；
  正确写法：`.venv/Scripts/python.exe scripts/make_docx.py docs/xxx.md`
- **Windows 单测必须 `--pool=forks`**：`npm test` 脚本未带该参数，直接跑 `npx vitest run --pool=forks`
- **node**：直接用 PATH 里的 `node`/`npx`（版本目录名会变，如 `22.22.2-6`，别硬编码旧路径）
- **部署只需 wrangler 登录态**：OAuth 过期时（`whoami` 报 token expired / 非交互环境要 `CLOUDFLARE_API_TOKEN`），
  让用户**在自己终端**跑 `npx wrangler login`；**切勿连续发起两次 login**（抢回调端口 8976 → `ErrorInvalidReturnedStateParam` → 浏览器「拒绝连接」）
- **Pages 是直传模式**：推 GitHub 不会自动部署，必须 `wrangler pages deploy dist`

## 协作硬规则（用户明确要求）

- **每次 git push 前必须先问用户是否已开代理**（127.0.0.1:7890），不要自己直接尝试访问——失败重试会白烧 token；推完立刻 unset
- **玩家更新日志文案直接写进 `src/game/updateNotice.ts`，不必逐次请用户确认**（用户会定期翻看）
- 部署属高风险操作，未经用户确认不擅自推线上

## 代码结构速记

- 后台新增游戏接入的**必改三处**：`functions/admin/api/rank.js` 的 `GAMES`（漏加则查询 400）、
  `src/admin/pages/RanksPage.tsx` 的 `GAMES` + 得分制/技能列判断、`src/admin/pages/DashboardPage.tsx` 的 `GAME_STATS`
- 得分制游戏（无 `hp`，有 `score`）：错了个字 / 分了个类 / 配了个平 / 历了个史 / 默了个写；
  血量制（有 `hp`）：化了个学 / 英了个语
- `UPDATE_ID` = `UPDATE_ITEMS` 内容哈希（非版本拼接），因此只改版本号不会让玩家重弹更新日志
