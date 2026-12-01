# 冠军经理（Champion Manager）

一款足球卡牌经理游戏：抽卡、收集、交易、组建 11 人阵容，并参与排行榜。

当前项目是接入 **Lamps 创作者平台** 后的发布版本，使用平台云存档、排行榜与新版激励视频能力。

- 作品 ID：`694bcd6d-db57-4024-a898-875c3d61d0d5`
- 当前预览版本：`0.1.14`
- 游戏入口：根目录 `index.html`
- 技术形态：纯静态 HTML / CSS / JavaScript，无构建步骤、无框架依赖

---

## 1. 功能概览

| 模块 | 说明 |
| --- | --- |
| 足球卡包 | 五大联赛混合包 + 英超 / 西甲 / 德甲 / 意甲 / 法甲标准包；519 张基础卡，每包 5 张；SR+ / SSR+ / UR 保底 |
| 卡册 | 已拥有、重复卡、可交易、已锁定、展示卡、全部图鉴等视图；支持筛选、排序、回收 |
| 球员市场 | 买入、寄售、求购、成交记录；卡片保护与展示卡限制 |
| 收藏阵容 | 多阵型选择、实时战力、保存阵容、阵容海报（截屏保存） |
| 排行榜 | 阵容能力榜、账户总价值榜；接入平台排行榜 |
| 云存档 | 完整 PUBLIC 进度同步到平台；换设备可恢复 |
| 激励视频 | 看广告领卡包 / 游戏币；仅平台确认 `ok: true` 时发奖 |
| 消息与公告 | 公告列表、详情、交易通知；公告链接与图片有域名白名单 |
| 管理员模式 | 独立本地数据，用于预览抽卡与卡册，不参与公开市场与排行 |
| 海报 | 卡册 / 阵容 / 开包海报；当前平台不支持本地保存图片，提示玩家截屏 |

> 说明：经理竞技场、传奇卡册入口在当前发布版本中已隐藏。原因与恢复条件见「已知限制」。

---

## 2. Lamps 平台能力

| 能力 | 入口 | 说明 |
| --- | --- | --- |
| 云存档 | `window.LampsPlatform.saveGameProgress` / `getGameProgress` | 保存完整 PUBLIC 存档；启动时后台读取，云端优先 |
| 排行榜 | `window.LampsPlatform.submitLeaderboardScore` / `getLeaderboard` / `getMyLeaderboardRecord` / `getLeaderboardInfo` | `lineup` 与 `wealth` 两个榜；平台榜优先，失败时回退本地 |
| 激励视频 | `window.LampsGame.showRewardedVideo` | 新版权威入口；只认 `res.ok === true`；超时 180 秒 |
| 开发工具 | `window.LampsDevTool` | 仅本地调试页使用，不随游戏逻辑发布 |

进度与榜单仍挂在 `LampsPlatform` 上；激励视频只挂在 `LampsGame` 上，不写入 `LampsPlatform`。

### 2.1 启动脚本顺序

`index.html` 中的平台脚本顺序固定：

```text
lamps-config.js
lamps-bridge.js
lamps-platform.js
lamps-bridge_todo.js
js/lamps-sandbox-bridge.js        # 通用 sandbox callHost
js/lamps-game-progress.js         # LampsPlatform 云存档
js/lamps-game-leaderboard.js      # LampsPlatform 排行榜
js/game-rewarded-video-bridge.js  # 激励视频 bridge（官方 v19）
js/game-rewarded-video-platform.js# LampsGame.showRewardedVideo（官方 v19）
lamps-ship-hide.js
js/script-01.js                   # 游戏主逻辑
js/image-guard.js                 # 卡图加载超时保护
```

`lamps-sandbox-bridge.js` 已提供 `callHost`；激励视频 bridge 检测到已有 `callHost` 时不会覆盖，符合官方 skill 说明。

---

## 3. 目录结构

```text
.
├── index.html                  # 游戏入口
├── index.original.html         # 原始单文件备份（仅参考，不加载）
├── index.single.html           # 单文件构建产物（gitignore）
├── lamps-config.js             # workSessionId / gameId
├── lamps-bridge.js             # 原生 bridge（广告状态、网络、track）
├── lamps-platform.js           # LampsPlatform 基础能力（track/report 等）
├── lamps-bridge_todo.js        # 平台兼容层（ColorboxAI / VaFuSDK 适配）
├── lamps-ship-hide.css / .js   # 发布环境隐藏项与文本过滤
├── lamps-devtool.html          # 官方本地 mock 调试页（不要上传）
├── js/
│   ├── script-01.js            # 主游戏逻辑、MockServer、云存档/榜单接入
│   ├── lamps-sandbox-bridge.js # 官方 sandbox callHost
│   ├── lamps-game-progress.js
│   ├── lamps-game-leaderboard.js
│   ├── game-rewarded-video-bridge.js
│   ├── game-rewarded-video-platform.js
│   ├── image-guard.js
│   ├── script-02.js            # 旧竞技场计时（当前未加载）
│   ├── script-03.js            # 旧竞技场 iframe（当前未加载）
│   ├── script-04.js            # 旧传奇卡册（当前未加载）
│   ├── runtime-config.js       # 旧运行配置（当前未加载）
│   └── runtime-adapter.js      # 旧 remote/stub 适配（当前未加载）
├── css/                        # style-01 ~ style-15
├── assets/inline/              # 内联提取资源
├── vendor/                     # 旧 VaFuSDK 文件（Lamps 下由兼容层提供，不动态加载）
├── .claude/skills/             # Lamps 官方 v19 技能包（12 个）
├── .lamps/
│   ├── auth-key                # 平台认证 Key（gitignore，禁止提交）
│   └── work-session-id         # 作品 ID
└── 游戏说明.md                  # 原始入库说明
```

---

## 4. 本地运行

项目是纯静态站点，建议用 HTTP 打开（不要直接双击 `index.html`）：

```bash
cd "冠军经理"
python -m http.server 8080 --bind 127.0.0.1
```

浏览器访问：

```text
http://127.0.0.1:8080/index.html
```

### 4.1 本地 mock 调试（平台能力）

```text
http://127.0.0.1:8080/lamps-devtool.html
```

调试页会：

- 以 iframe 加载游戏入口并注入 `hoorah=1`
- 提供「日志」「VIP 设置」悬浮按钮
- mock 云存档、排行榜、激励视频、玩家信息、状态栏等 call

在父页面控制台查看调用日志：

```js
LampsDevTool.getCallLogs()
LampsDevTool.getCallLogs(["showRewardedVideo", "saveGameProgress", "submitLeaderboardScore"])
LampsDevTool.clearCallLogs()
```

> `lamps-devtool.html` 只用于本地调试，不要作为游戏入口上传，也不要打进发布包。

---

## 5. 云存档设计

- 存档范围：完整 PUBLIC 状态
  - 钱包、卡包、卡册、阵容、保底、交易/订单、保护、展示卡、通知、领奖记录等
- 存储结构：

```js
{
  schemaVersion: 3,
  savedAt: 1796106387252,
  publicState: { /* MockServer PUBLIC state */ }
}
```

- 平台会把对象包装为 `game_payload`，读取时从 `record.gamePayload.publicState` 取回。
- 写入：状态变化后 3 秒防抖；状态未变化不重复写。
- 读取：启动时后台读取，不阻塞首屏；云端有档时覆盖本机并刷新界面。
- 失败：提示一次「云存档读取失败，已先用本机存档，稍后自动重试」，10 秒后自动重试；不阻塞游戏。
- 清除：管理员重置时会上传空状态。

---

## 6. 排行榜设计

- 榜单类型：`lineup`（阵容能力）、`wealth`（账户总价值）
- 提交：
  - `lineup`：仅 11 人有效阵容时提交
  - `wealth`：卡册估值 + 游戏币
  - `dataLoad` 携带阵型、人数、均值、卡册价值、游戏币等展示信息
- 读取：
  - 优先 `LampsPlatform.getLeaderboard` / `getMyLeaderboardRecord` / `getLeaderboardInfo`
  - 平台能力不可用时回退本地 MockServer 榜单
- 页面文案：平台榜显示「平台排行榜 · 共 N 位经理上榜」

---

## 7. 激励视频设计

- 入口：`window.LampsGame.showRewardedVideo({ source })`
- 场景 `source`：
  - `pack_reward`：首页 / 补包弹窗看广告领卡包
  - `coins_reward`：钱包看广告领游戏币
  - `reward`：通用外部调用
- 发奖条件：仅 `res.ok === true`；广告开始播放、调用发出都不算
- 失败：展示 `res.message`；没有则使用「观看视频失败，请重试」
- 并发：同一时间只允许一条流程；`code === "2005"` 时 10 秒内禁止再次发起
- 超时：等待父页面回包 180 秒（`AD_TIMEOUT_MS = 180000`）
- 不再使用 `LampsPlatform.showRewardedVideo`，也不再依赖 VaFuSDK 的广告播放方法

---

## 8. 构建单文件并上传

平台支持上传单个 HTML 或 ZIP。当前发布采用单文件：

1. 把 `index.html` 中所有本地 `<link rel="stylesheet">` 与 `<script src>` 按原顺序内联。
2. 输出 `index.single.html`（已在 `.gitignore` 中）。
3. 确认没有遗留 `./` 本地引用。
4. 调用开放平台上传接口：

```bash
KEY=$(tr -d '\r\n' < .lamps/auth-key)
curl -X POST "https://lamps-api.hoorahgo.com/creator/openapi/upload" \
  -H "auth_key: $KEY" \
  -F "file=@index.single.html" \
  -F "worksSessionId=$(cat .lamps/work-session-id)"
```

成功返回：

```json
{
  "code": 200,
  "data": {
    "gameReviewId": "...",
    "workSessionId": "694bcd6d-db57-4024-a898-875c3d61d0d5"
  },
  "success": true
}
```

上传后进入平台 AI 质检；通过后预览版本才会更新。

### 认证 Key

- 从创作者平台「设置 → 开发设置 → 创建 Key」获取
- 本地放在 `.lamps/auth-key`（单行）
- **不要**提交到 git、不要写进游戏代码、不要发在对话里

---

## 9. 合规与安全

当前发布包已按平台质检要求处理：

- 无 `<iframe>`，无 `contentWindow/contentDocument` 访问
- 业务请求统一走 Lamps bridge，不直接使用 `fetch` / `XMLHttpRequest`
- 仅使用批准域名：`*.hoorahgo.com`、`*.lampsgame.com`
- 公告链接与图片增加域名白名单；非白名单链接降级为纯文本
- 公告链接不再使用 `target="_blank"`，改为受控打开
- 不再动态加载 `vendor/` 下的本地 SDK
- 卡图增加 4 秒超时保护，失败后走既有重试/降级
- 海报保存改为提示「请截屏保存」
- 搜索框仅用于本地筛选，不上传用户输入内容

---

## 10. 测试清单

### 平台能力

- [ ] 首屏：`getGameProgress` 成功，页面不阻塞
- [ ] 开包 / 交易 / 保存阵容后 3 秒内出现 `saveGameProgress`
- [ ] 刷新页面后卡包、卡册、阵容、钱包恢复
- [ ] 排行榜：`submitLeaderboardScore`、`getLeaderboard`、`getMyLeaderboardRecord`、`getLeaderboardInfo` 成功
- [ ] 激励视频完成：`showRewardedVideo` 返回 `ok: true`，奖励到账
- [ ] 激励视频取消：返回 `ok: false`，不发奖
- [ ] 广告进行中重复点击：不重复拉起

### 游戏功能

- [ ] 六种卡包切换、开包、保底计数
- [ ] 卡册筛选、排序、回收、保护
- [ ] 市场寄售、购买、求购、撤单
- [ ] 阵容保存、实时战力、阵容海报
- [ ] 卡册海报、开包海报；提示截屏
- [ ] 公告列表、详情、白名单链接

---

## 11. 已知限制与待办

1. **经理竞技场、传奇卡册当前隐藏**
   - 竞技场原实现使用 iframe + `contentWindow/contentDocument`，触发平台 SR-005
   - 传奇卡册依赖 `tcloudbase.com` 接口，触发平台 SR-002
   - 恢复方式：竞技场改为独立页 / 页内 DOM 视图；卡册完成域名报备或迁移接口
2. **当前游戏使用内置 MockServer**
   - `js/runtime-config.js`、`js/runtime-adapter.js` 未加载
   - 经济、市场、排行榜回退均为本地模拟数据
3. **卡图依赖远程 CDN**
   - 资源位于 `l1/l2/l3.hoorahgo.com`；网络异常时显示卡图占位
4. **排行榜为最高分制**
   - 平台只保留历史最高分，财富下降不会覆盖旧记录
5. **正式 App 需真机回归**
   - 本地 devtool 只验证沙箱协议，不替代真机

---

## 12. 版本记录

| 版本 | 内容 |
| --- | --- |
| 0.1.14 | 激励视频迁移到 `LampsGame.showRewardedVideo`；移除 `LampsPlatform` 广告入口；增加 2005 冷却；按场景传 `source` |
| 0.1.13 | 海报提示改为「请截屏保存」；公告链接/图片域名白名单，移除 `target="_blank"` |
| 0.1.12 | 接入云存档与平台排行榜；修复 SR-001 / SR-002 / SR-005；隐藏竞技场与传奇卡册；加入卡图超时保护 |
| 0.1.11 及以前 | 原始入库版本（Hupu 活动版） |

---

## 13. 技能包

`.claude/skills/` 下为 Lamps 官方 v19 技能包（12 个）：

```text
lamps-openapi
lamps-request
lamps-game-rewarded-video
lamps-audit-web-security
lamps-audit-and-integrate
lamps-game-hard-requirements
lamps-game-progress
lamps-game-leaderboard
lamps-game-status-bar
lamps-game-player-info
lamps-data-dictionary
lamps-dev-tool
```

每个 `SKILL.md` 的 `version` 均为 `"19"`。修改平台能力前，应先阅读对应技能，不要凭记忆编 API。
