# 课间十分钟 · 上线说明

## 本地预览

在 Node.js 22.13+ 或 24+ 下执行 `npm ci` 和 `npm run dev -- --host 127.0.0.1`。开发服务器只为 /api/campus 注入内存 SQLite，进程退出后清空。普通窗口与无痕窗口可模拟两位玩家。开发预览不需要 Cloudflare 登录或远端凭据。

- 执行 `node --test scripts/qa/campus.test.mjs` 验证票数、房间、超时、好友成绩和签名范围。
- 执行 `npm run build`、`npm test -- --pool=forks` 和 `npx wrangler pages functions build --outdir node_modules/.tmp/functions`。
- 微信内的真实 JS-SDK 分享依赖公众号及线上域名。localhost 上只验证浏览器行为与配置降级。

## 目标项目

保留 RANKINGS 现有绑定。由项目维护者在目标账号单独准备 D1，并把以下配置填入目标 wrangler.toml。预览环境应使用独立数据库。没有绑定时两款联机游戏提示未配置，其他三款仍可玩。

```toml
[[d1_databases]]
binding = "CAMPUS_DB"
database_name = "pleges-campus"
database_id = "<目标账号实际 D1 ID>"
migrations_dir = "migrations"
```

发布前在目标账号对该库执行 `npx wrangler d1 migrations apply pleges-campus --remote`，确认 0001_campus.sql 已执行。Pages 发布时同时包含 functions、dist 及 public/_routes.json 生成的路由。勿将密钥写入仓库。

## 微信

在公众号后台将 ps.lingben.top 配为 JS 接口安全域名，按微信要求放置域名验证文件，并检查调用端出口 IP 白名单。若公众号要求固定出口 IP，应由维护者提供受控的固定出口。Pages 设置 WECHAT_APP_ID 和 WECHAT_ORIGIN（https://ps.lingben.top，无尾斜线），通过密钥设置 WECHAT_APP_SECRET。若 WRANGLER 配置管理普通变量，将两项普通变量加入对应环境的 [vars]。

进入 /campus/relay 会自动创建房间并将 room 写入地址。微信内首次建房后整页替换到房间 URL，避免 iOS 微信签名沿用旧入口。通过带 room 的链接进入只读取已有房间。游戏中直接用右上角分享给好友或朋友圈，无需按页面按钮。其他四款自动生成 challenge，判卷和课堂使用同一随机序列，高考模拟器共享挑战号并各自存档，撞了个答按北京时间统一出题和计票。JS-SDK 仅接收签名参数，公众号票据缓存在 D1。没有配置时仍可转发原始 URL。

public/img/campus 下的 5 张竖版图为通用海报，二维码指向主域的游戏入口。游戏内展开「分享链接与海报」会生成当前挑战海报。正式域名的接力海报包含真实房间号，其他域名的接力海报只打开主站入口。方图供微信分享使用。

## 数据范围

- 撞了个答每浏览器每玩法每天记一组结果。猜热门的 10 张预设票仅参与显示和分数计算，单独标注。每日记录在后续开题时分批清理。
- 房间链接作为访问凭据，持有链接的人能接棒或查看回放。48 小时后不可访问，后续开房分批清理。未接入内容审核，公开运营前应评估涂鸦与留言的举报、限流及内容治理需求。
- 好友成绩保留 7 天，按浏览器随机标识摘要去重，仅显示人数和最高分。三款单人游戏的分数由客户端上报，仅用于好友间娱乐，不接入正式排行。匿名标识不提供跨设备账户认证。
- 页面不轮询数据库。刷新房间或成绩时按需查询。D1 负责条件写入和唯一键，避免 KV 的最终一致性导致重复接棒。
