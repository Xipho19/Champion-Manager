---
name: lamps-dev-tool
version: "19"
description: 接入 Lamps 平台能力后，用本地开发工具 mock 父页面，验证游戏是否真正向宿主发出 call、接入Lamps的功能是否正常生效。新建 lamps-devtool.html，iframe 引用游戏入口，启动本地 http 端口后打开做功能测试。无法自动测试或自动测试失败时，启动端口并告知用户如何手动用开发工具调试。用户要测试接入是否成功、验证存档/榜单/激励视频/VIP/状态栏/玩家信息、使用 lamps 开发工具或 lamps-dev-tool 或 用户需要预览访问 时使用。
---

# Lamps 开发工具

本 skill 只做**本地 mock 验证**，不替代正式 App。接入进度、榜单、激励视频、VIP、状态栏、玩家信息或业务请求后，必须用它确认子页面已经把 call 打到宿主，而不是只看代码写了 API。

不要把 `lamps-devtool.html` 当成游戏入口，也不要把它当 `index.html` 上传。

# 不要改玩法来迁就测试（必须遵守）

**不要改游戏玩法来迁就测试。** 测试只验证已经按各能力 skill 接入的功能。不要为了点到某个按钮、凑出一条日志去改关卡、加测试入口、改奖励或改交互。

正确按照对应能力 skill 接入后，本测试工具理应可以正常使用。能力 skill 例如 `lamps-game-progress`、`lamps-game-leaderboard`、`lamps-game-rewarded-video`、`lamps-game-status-bar`、`lamps-game-player-info`、`lamps-game-vip-card`、`lamps-request`。

若已实现的能力和测试工具无法调通，按这个顺序处理，不要先改游戏、也不要先改工具：

1. **先核对能力实现是否与对应 skill 一致。** 完整阅读该能力 skill，核对调用入口、方法名、参数、结果判定。不一致：只按该 skill 修正接入，仍不要改玩法。
2. **若实现已与对应 skill 一致，仍调不通：视为开发工具的问题。** 不要修改开发工具的代码，不要自己实现一套 mock，不要为了绕过工具去改游戏。向用户说明：能力已按 skill 接入，但本地开发工具未能调通，请平台侧检查开发工具。

**排行榜无法调试通过时：** 必须对照**最新** `lamps-game-leaderboard` skill 核对差异。尤其检查是否仍在用 UA 是否包含 `LampsSDK` 做门禁（`hasLampsSdkUa`）。最新 skill 已取消该校验；旧代码会在普通浏览器里直接返回「排行榜暂不可用」或空榜，看起来像工具没通。发现仍有该校验时，只按最新 skill 替换接入文件，不要改玩法，也不要改开发工具。

# 工具作用

远端脚本：`https://l1.hoorahgo.com/lamps/creator/qa/lamps-dev-tool.js`

宿主页引入后，自动承接 iframe 子页面按 Play 协议发来的 `call`，公开方法挂在 `window.LampsDevTool`。本地用 http 服务打开；`file://` 打不开通道。

已 mock：

| 方法 | 行为 |
| --- | --- |
| `saveGameProgress` / `getGameProgress` | sessionStorage，只保留一份最新存档 |
| `submitLeaderboardScore` / `getLeaderboard` / `getMyLeaderboardRecord` / `getLeaderboardInfo` | 按 `gameRankType` 分桶 |
| `showRewardedVideo` | 父页面弹窗；完成 / 不完成分别回成功 / 失败 |
| `getVipCardSaleInfo` / `buyVipCard` / `getVipStatus` / `getPlayerPaidVipOrder` | VIP 设置面板 + 购买弹窗 |
| `getStatusBarInfo` | 固定返回 `{ height: 44 }` |
| `getPlayerInfo` | 返回 `{ nickname, avatar }`。字段可能是空字符串，这是合法结果，不要当成接入失败 |
| `request` | 未实现，日志记 `mock 未实现` |

工具还会给同域 iframe 注入 UA 标记 `LampsSDK`，并给 iframe `src` 补 `hoorah=1`，满足子页面 `inLamps` / 榜单门禁。

# 执行流程

按顺序做完，不要只生成 HTML 就结束。

## 1. 定位游戏入口

游戏入口必须是游戏根目录下的 `index.html`（见 `lamps-game-hard-requirements`）。

- 多文件游戏：入口就是该游戏自己根目录的 `index.html`，不是仓库根、不是 `src/` / `dist/` / `public/`。
- iframe 的 `src` 必须能从宿主页相对路径打开这个入口。
- 找不到入口时停下来问用户，不要猜。

## 2. 新建 `lamps-devtool.html`

写在**游戏根目录**（和 `index.html` 同级）。已有同名文件且内容符合下面模板时，不要覆盖。

脚本必须用上面的远端 URL，不要把 `lamps-dev-tool.js` 拷进游戏目录，不要改成本地相对路径。

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Lamps Dev Tool</title>
    <script src="https://l1.hoorahgo.com/lamps/creator/qa/lamps-dev-tool.js"></script>
    <style>
      html,
      body {
        margin: 0;
        height: 100%;
        background: #07060a;
      }
      iframe {
        display: block;
        width: 100%;
        height: 100%;
        border: 0;
      }
    </style>
  </head>
  <body>
    <iframe src="./index.html" allow="autoplay; fullscreen; gamepad"></iframe>
  </body>
</html>
```

约束：

- `iframe src` 用相对路径指向游戏入口，默认 `./index.html`。入口不在同级时改相对路径，例如 `./game/index.html`。
- 不要写成 `file://`，不要写成另一个源的绝对 URL（跨源后无法注入 UA，子页面会认为不在 Lamps 内）。
- 宿主只引入这一份远端脚本和一个 iframe。不要再包一层自己的 mock。

## 3. 启动本地 http 端口

在**包含 `lamps-devtool.html` 的目录**启动任意静态 http 服务，让宿主页和游戏入口同域。不限定工具：本机已有的即可，能用浏览器打开 `http://127.0.0.1:<端口>/lamps-devtool.html` 就算成功。不要用 `file://` 直接打开文件。

默认端口 `8080`。被占用则换 `8081`、`8765`、`18080`。尽量绑定 `127.0.0.1`。Agent 先看本机有什么（`node` / `python` / `php` / Live Server），有哪个用哪个，不要为启动端口去安装新工具。

### macOS 常用

```bash
# Node（已装 npm）
npx --yes serve -l 8080

# Python
python3 -m http.server 8080 --bind 127.0.0.1

# PHP
php -S 127.0.0.1:8080
```

### Windows 常用

```powershell
# Node（已装 npm）
npx --yes serve -l 8080

# Python
python -m http.server 8080 --bind 127.0.0.1

# PHP
php -S 127.0.0.1:8080
```

Cursor / VS Code 已装 Live Server 时，也可对 `lamps-devtool.html` 用 Live Server 打开。不要用资源管理器双击、`start lamps-devtool.html` 或 `open lamps-devtool.html` 直接打开文件。

确认：

1. 页面不是空白，iframe 里能看到游戏。
2. 父页面控制台有 `[LampsDevTool] 已启动`。
3. 右下角出现「日志」「VIP设置」两个悬浮按钮。
4. iframe 地址被补上 `hoorah=1`。

脚本 404、控制台报错、没有悬浮按钮：先检查远端脚本 URL 和 http 服务根目录，不要继续点游戏。

## 4. 功能测试

先扫游戏代码，只测**已经接入**的方法。代码里没有的不要当失败。不要为了测到而改玩法或加测试专用入口。不要只静态读代码就报「接入成功」。

- **能自动操作游戏并读到父页面日志**：走 4.1，测完再按第 5、6 步交付。
- **当前 Agent 无法自动化测试，或已经尝试自动化但失败**：走 4.2。必须把端口启动起来交给用户手动调试，不要假装测过，也不要因此改玩法。

### 4.1 能自动化时

必须在浏览器里真实操作。父页面的 `window.LampsDevTool` 才是判定依据；游戏 iframe 里没有这个对象。

在**父页面**执行：

```javascript
window.LampsDevTool.getCallLogs()
window.LampsDevTool.getCallLogs(["saveGameProgress", "getGameProgress"])
```

每条记录看：`method`、`status`（`pending` / `success` / `failure`）、`ok`、`message`、`payload`、`data`。

也可用右下角「日志」面板核对。测下一组前可 `window.LampsDevTool.clearCallLogs()`。

有浏览器工具时：打开宿主 URL → 在游戏里点到会发 call 的入口 → 用父页面 CDP/`Runtime.evaluate` 读 `LampsDevTool.getCallLogs()`。激励视频和 VIP 购买弹窗在父页面，不要点到 iframe 里面找。

测试步骤和通过条件见 4.3。

### 4.2 无法自动化或自动化失败时（交给用户手动调试）

游戏已经接入了某一项或多项 Lamps 平台能力，但当前 Agent 没法自动点游戏、读不到日志，或自动测试已经失败时，**必须**做完下面三件事：

1. 第 2、3 步照做：写好 `lamps-devtool.html` 并启动本地 http 端口。服务保持开着，不要测完就关。
2. 明确告诉用户：平台已经提供开发工具，可以调试游戏有没有成功接入 Lamps；当前无法自动完成验证，建议你打开调试页做手动开发调试。
3. 一次性写清：工具有哪些能力、怎么访问调试页、**当前这款游戏**要测哪些用例、在调试工具里预期看到什么。

不要只丢一个 URL。不要让用户自己猜测什么。用例必须来自当前游戏已接入的能力和真实入口（按钮文案、结算、复活、继续游戏等），对照 4.3 改写成可操作步骤。

交给用户时用这个结构：

```markdown
平台已经提供 Lamps 开发工具，用来在本地 mock 父页面、调试游戏接入是否成功。当前无法自动完成验证，建议你手动打开调试页操作游戏。

## 如何访问

- 调试页：http://127.0.0.1:<端口>/lamps-devtool.html
- 必须用这个地址打开。不要直接打开游戏的 index.html，也不要用文件方式打开。
- 页面右下角有「日志」「VIP设置」。激励视频和 VIP 购买弹窗会出现在游戏画面上方（父页面），不在 iframe 里。

## 调试工具有哪些能力

- 游戏进度：保存 / 读取最新一条存档（本机 sessionStorage）
- 排行榜：提交得分、拉榜、查自己的记录、查总人数
- 激励视频：弹出模拟广告，可点「完成广告」或「不完成广告」
- VIP：设置是否可买、价格、是否已有月卡；购买时弹出模拟支付
- 状态栏：返回高度 44
- 玩家信息：返回 nickname / avatar，字段可能为空
- 调用日志：右下角「日志」可看每次 call 的成功 / 失败和参数

## 当前游戏建议测试的用例

（只列已接入的能力。每条写：在游戏里点什么 → 调试工具里应看到什么）
```

每条用例必须同时有「游戏内操作」和「调试工具预期」。按 4.3 填，不要写空泛的「测一下排行榜」。

### 4.3 各能力测试用例与预期效果

| 能力 | 游戏内操作（改成当前游戏的真实入口） | 调试工具里的预期效果 |
| --- | --- | --- |
| 进度 | 触发存档 / 读档，例如过关结算、点继续游戏 | 「日志」出现 `saveGameProgress` 或 `getGameProgress`，状态成功；刷新后再进游戏应能读到刚才的进度 |
| 榜单 | 打出分数并提交、打开排行榜 | 「日志」出现 `submitLeaderboardScore` / `getLeaderboard` / `getMyLeaderboardRecord` / `getLeaderboardInfo` 且成功；榜上能看到本地玩家 |
| 激励视频 | 点复活、解锁等看广告入口 | 父页面弹出激励视频框；点「完成广告」后游戏应发奖，日志成功；点「不完成广告」不发奖，日志失败码 `NOT_REWARDED` |
| 状态栏 | 进入游戏即可 | 「日志」出现 `getStatusBarInfo`，`data.height` 为 44；顶部按钮不被挡住 |
| 玩家信息 | 打开会展示昵称/头像的界面 | 「日志」出现 `getPlayerInfo` 且成功；`data.nickname` / `data.avatar` 可能为空字符串，空也算通道通了 |
| VIP | 先点父页面「VIP设置」打开「允许购买 VIP」，再进游戏购买入口 | 游戏按 `canBuy` 展示 VIP；购买时父页面弹出模拟购买框；支付成功后日志 `buyVipCard` 成功 |
| 业务请求 | 触发会发业务请求的界面 | 「日志」出现 `request`；开发工具对该方法回 `mock 未实现`，只能证明 call 已发出 |

榜单调不通时，先对照最新 `lamps-game-leaderboard` skill，尤其检查是否已取消 UA 含 `LampsSDK` 的校验。

激励视频：同一时间只能有一条。未关弹窗又点一次，会收到 `code: "2005"`。这是 mock 的正确行为，不要当成接入失败。

VIP：购买页默认应隐藏。把「允许购买 VIP」关掉后刷新，游戏必须继续隐藏 VIP 入口。这是在测游戏有没有遵守 `canBuy`，不是测工具。

## 5. 判定

对每个已接入方法给出一种结果：

| 结果 | 含义 |
| --- | --- |
| 通过 | 日志里出现该方法，`status === "success"` 且 `ok === true`（激励视频按完成/不完成的预期匹配） |
| 未触发 | 代码里有调用，但这次操作没打到宿主。只在现有玩法入口再试；不要加测试按钮。仍没有则写明点了什么、日志没有该方法 |
| 接入与 skill 不一致 | 对照能力 skill 后发现方法名、参数或结果判定不对。只按该 skill 修正接入，不要改玩法 |
| 开发工具问题 | 实现已与对应 skill 一致，但仍调不通。向用户说明，不要改开发工具、不要自己 mock、不要改游戏 |
| 跳过 | 代码未接入，不测 |
| 已交给用户手动调试 | 走了 4.2：端口已启动，已告知访问方式和当前游戏用例。不要写成「通过」 |

`showRewardedVideo` 点「不完成广告」得到 `ok: false` / `NOT_REWARDED` 算**通过**（通道通了）。只有弹窗没出现、或日志没有该方法，才算未触发；此时仍先核对 skill，一致则报开发工具问题。

页面能玩但日志始终为空：先确认是否用 http 打开了 `lamps-devtool.html`、iframe 是否相对路径、游戏是否直接打开了 `index.html` 而不是宿主页。这些都正确、且能力实现已与 skill 一致时，报开发工具问题，不要改游戏玩法。

## 6. 交付

走了 4.1（自动化测完）时，用中文表格报告，不要只说「测过了」：

| 能力 | 方法 | 结果 | 证据 |
| --- | --- | --- | --- |
| 游戏进度 | saveGameProgress | 通过 | status=success，action=insert |

同时写明：

1. 宿主地址（`http://127.0.0.1:<端口>/lamps-devtool.html`）
2. iframe 指向的游戏入口
3. 未测项和原因（没接入 / 没点到 / 接入与 skill 不一致 / 开发工具问题）
4. 判定为开发工具问题时：写明已核对哪份能力 skill、实现一致、工具未能调通；不要改工具代码

走了 4.2（无法自动化或自动测试失败）时：不要交自动化通过表。按 4.2 的结构写给用户，必须包含调试页 URL、工具能力、当前游戏用例和预期效果。本地 http 服务保持开着，告诉用户测完再关。

测完不要删 `lamps-devtool.html`（方便下次测）。不要把该文件改成游戏入口。自动化测完后可以停本地 http 服务；交给用户手动调试时不要停。

# 父页面 API

只在宿主页调用。游戏逻辑不要依赖这些方法。

```javascript
LampsDevTool.getCallLogs()
LampsDevTool.getCallLogs(["showRewardedVideo"])
LampsDevTool.getCallLogTypes()
LampsDevTool.clearCallLogs()
LampsDevTool.clearAll()
LampsDevTool.getProgress()
LampsDevTool.getLeaderboard("default_rank")
LampsDevTool.getVipSettings()
LampsDevTool.setVipSettings({ monthForSale: true, hasMonthVip: false })
LampsDevTool.hideButtons()
LampsDevTool.showButtons()
```

VIP 价格单位是分。`setVipSettings({ monthForSale: false })` 后，`getVipCardSaleInfo` 的 `canBuy` 为 false。

# 禁止事项

- **不要改游戏玩法来迁就测试。** 正确按各能力 skill 接入后，测试工具理应可以正常使用。
- 已接入平台能力但无法自动化测试、或自动测试失败时：必须启动端口，建议用户手动用开发工具调试，并告知工具能力、访问方式和当前游戏的测试用例与预期效果。不要假装测过。
- 调不通时先检查能力实现是否与对应 skill 一致。一致则为开发工具问题：只向用户说明，不要修改开发工具的代码，不要自己实现 mock。
- 排行榜无法调试通过时，对照最新 `lamps-game-leaderboard` skill；尤其检查是否已取消 UA 含 `LampsSDK` 的校验。
- 不要用 `file://` 打开宿主页或游戏。
- 不要让 iframe 指向正式线上包来「代替」本地验证；测的是当前工作区刚接入的代码。
- 不要修改 `lamps-dev-tool.js`，也不要本地再实现一套 mock。
- 不要因为本地 mock 成功就声称正式 App / 云接口已通。
- 不要把 `lamps-devtool.html` 当作开放平台上传入口。
