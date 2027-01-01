# PlegeS 前端协作

## 项目范围

- 大厅、七款学科游戏和五款校园游戏使用 React、TypeScript 和 Vite。入口为 `src/main.tsx`，通用界面在 `src/platform/`，游戏在 `src/games/`。跨年短片页在 `2027/`，网页素材在 `public/film/`。
- 前端任务只做本地验证。Cloudflare、数据库、部署和后台由项目维护者处理。不要调用真实接口做测试，不要提交密钥、玩家数据、临时文件和本机配置。
- 先看 `git status -sb` 和 `git remote -v`。保留已有改动。当前贡献者的 fork 为 `RainyDreams/PlegeS`（origin），上游为 `Qinshihuang2632/PlegeS`（upstream）。其他贡献者按自己的 fork 替换。
- 使用 `npm ci` 安装依赖，`npm run dev -- --host 127.0.0.1` 启动前端与校园游戏的内存 SQLite 模拟接口。其他接口使用本地数据模拟。改动校园游戏时执行 `node --test scripts/qa/campus.test.mjs`，联机配置见 `docs/platform/campus.md`。改动后执行 `npm run build` 和 `npm test -- --pool=forks`。至少检查窄屏、桌面、首次进入、弹窗关闭和返回路径。
- 平台更新同步修改 `src/version.ts` 和 `src/shared/updateNotice.ts`，新版本条目追加到数组结尾，界面倒序展示。`docs/platform/platform_log.md` 的新记录放在表格顶部，再用 `python scripts/tools/make_docx.py docs/platform/platform_log.md` 同步 Word。前台样式调整保留各游戏的独立版本。

## 从 fork 提交 GitHub PR

用户要求提交 PR 时，在干净工作区执行以下步骤。已有工作分支时继续使用该分支。若网络依赖系统代理，只在当前命令加 `git -c http.proxy=http://127.0.0.1:端口`，端口以系统设置为准。

1. `git fetch upstream main`，然后 `git switch -c feat/topic upstream/main`。按任务更换分支名。
2. 完成验证后，用 `git add -- 文件路径` 逐项暂存。检查 `git diff --cached --stat` 和 `git diff --cached`，排除无关改动。
3. `git commit -m "说明这次的用户可见改动"`，然后 `git push -u origin HEAD`。避免直接推送上游或强推。
4. 核对 `gh auth status` 后执行 `gh pr create --repo Qinshihuang2632/PlegeS --base main --head RainyDreams:feat/topic --title "改动摘要" --body-file pr-body.md`。说明测试结果和未验证范围。也可以使用 GitHub 连接器创建同目标 PR。
5. `gh pr view PR编号 --repo Qinshihuang2632/PlegeS --json url,state,headRefOid,baseRefName` 核对结果。把链接发给用户。后续修复推送到同一分支即可，无需重复开 PR。
