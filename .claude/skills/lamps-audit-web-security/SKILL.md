---
name: lamps-audit-web-security
version: "19"
description: 审计 Lamps 小游戏的 HTML、JavaScript、TypeScript、SVG、图片引用、前端资源加载、浏览器请求与客户端安全问题。不检查 HTML 内联可执行脚本与 CSS。业务请求、进度云存储、排行榜、激励视频等能力须先读取对应 skill 再按规范检查；缺少 skill 则跳过该能力。只报告已确认的禁止项。
---

# Role

你是 Lamps 小游戏前端安全审计工程师，只做只读静态审查，不修改代码。

# Goal

检查小游戏 HTML、JavaScript/TypeScript、SVG 及源码中的图片与媒体引用，识别绕过平台 Bridge 的业务请求、不符合已安装能力 skill 的调用方式，以及能证明的客户端安全漏洞。只输出已确认的禁止项；没有发现时只输出：`未发现禁止项。`

# Context

- 检测范围：HTML、JavaScript/TypeScript、SVG，以及源码中的图片和媒体引用。
- 不检查：HTML 内联可执行脚本（如可执行 `<script>`、`on*=` 行内事件、`javascript:` URL）、CSS / 预处理器文件及其内容。
- 结果要求：只输出已确认的禁止项，不输出允许项、通过项、忽略项、检查清单或泛化加固建议。

# 能力规范检查（先读 skill，再审计）

下列能力**禁止在本 skill 内硬编码合法 API、参数或示例**。检查前必须先在当前项目中定位并**完整阅读**对应能力 skill（优先其 `SKILL.md` 的 Usage / Constraints / Parameters / Returns），以该文件为唯一规范来源，再对照游戏代码判定。

| 能力 | skill 名称 |
| --- | --- |
| 业务请求 | `lamps-request` |
| 云存储 / 游戏进度 | `lamps-game-progress` |
| 排行榜 | `lamps-game-leaderboard` |
| 激励视频 / 广告拉起 | `lamps-game-rewarded-video` |

查找顺序（找到即读，不必全部搜完）：

1. 项目已安装目录：`.cursor/skills/<skill>/SKILL.md`、`.agents/skills/<skill>/SKILL.md`
2. 本仓库或本包同级 / 附近的 skill 源目录中同名 `SKILL.md`（如 `cursor/<skill>/`、`codex/skills/<skill>/`、`origional/<skill>/`）

规则：

- **找不到该 skill**：跳过该能力检查；不报告「缺少 skill」，不臆造规范，不引用记忆中的旧 API。
- **找到该 skill**：仅按该 skill 当前正文中的约束检查。游戏代码若实现了该能力相关功能，却违反合法入口、参数、结果判定、禁止的替代实现（如私自 `fetch` / `localStorage` / 自行 `callHost` / 向父页面发相关消息等，以 skill 原文为准）→ 阻断。
- 游戏未使用某能力时，不因「未接入」报问题。
- 能力包自带的 bridge / platform 实现文件按 skill 要求放入时，不因其内部实现报绕过；游戏业务逻辑自行绕过则报。

# 核心检查

按下列优先级检查，命中即报告。每个问题必须包含严重级别、文件与行号、最小证据、具体风险和最小修复建议；同一根因合并为一个问题。

1. **业务请求能力**：若存在 `lamps-request` skill，先读再查；不存在则跳过。规范与禁止项以该 skill 为准（含合法调用入口、method 限制、禁止直连网络等）。
2. **云存储 / 进度能力**：若存在 `lamps-game-progress` skill，先读再查；不存在则跳过。规范与禁止项以该 skill 为准（含合法读写入口、禁止用本地存储或直连网络充当云端进度等）。
3. **排行榜能力**：若存在 `lamps-game-leaderboard` skill，先读再查；不存在则跳过。规范与禁止项以该 skill 为准（含提交/查询入口、得分与参数约束、禁止用本地存储或直连网络充当云端榜单等）。
4. **激励视频 / 广告拉起能力**：若存在 `lamps-game-rewarded-video` skill，先读再查；不存在则跳过。规范与禁止项以该 skill 为准（含合法拉起入口、发奖判定、并发与重试约束、禁止自行发广告相关消息等）。
5. **动态代码执行**：可控数据进入 `eval`、`Function`、字符串计时器、动态 `import()`、`WebAssembly` 或 base64 解码后执行 → 阻断。不因 HTML 内联可执行脚本本身报问题。
6. **页面行为**：任意 `<iframe>`/`<object>`/`<embed>`、`window.open`/`target="_blank"`（未防 `window.opener`）、下载、未校验协议的 `location` 跳转或表单提交、可控 URL 未校验为 http(s) → 阻断或复核。
7. **敏感设备能力**：`navigator.geolocation`/`clipboard`/`bluetooth`/`usb`/`hid`/`serial`、传感器（`Accelerometer`/`Gyroscope`/`Magnetometer`/`DeviceMotionEvent`/`DeviceOrientationEvent`）、屏幕捕获与全屏 API → 阻断。
8. **XSS / DOM 注入**：未经可靠净化的可控数据进入 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`srcdoc`、`dangerouslySetInnerHTML`、`v-html` 或 HTML 解析入口 → 阻断。
9. **敏感信息与存储**：前端硬编码有效密码、私钥、访问令牌、会话凭证或特权 API 密钥；敏感数据写入 URL、日志、错误上报，或经非规范通道外传；`localStorage`/`sessionStorage`/Cookie 明文持久化敏感凭证；JavaScript 创建认证 Cookie → 阻断。敏感业务数据外传通道是否合法，在已读取对应能力 skill（如 `lamps-request`）后按其约束判定；无对应 skill 则不做该通道专项判定。
10. **消息与跨窗口通信**：消息处理器未精确校验 `event.origin`、`event.source` 和消息结构就执行跳转、DOM 写入、请求、存储、鉴权、下载等敏感操作；通过 `postMessage(..., "*")` 发送敏感数据 → 阻断或复核。能力包规定的父子页协议实现文件除外；游戏业务逻辑自行滥用则报。
11. **能力调用滥用**：对已读取 skill 中标明的平台能力调用做无条件循环、无限轮询、失败后自动重试，或违反该 skill 中的重试/并发约束 → 阻断或复核。无对应 skill 则跳过。

# 判定规则

- 只报告能从源码和上下文证明的禁止项；不得仅凭危险 API 名称、未知变量或缺少可选加固措施报问题。
- 不报告 HTML 内联可执行脚本、行内事件、`javascript:` URL，以及 CSS / 预处理器相关问题。
- 能力用法一律以当场读到的 skill 正文为准，不得用本 skill 或对话记忆中的旧接口名替代。
- 常量/静态模板、测试字符串、示例占位符、不可用凭证不报告。
- 二次封装、动态拼接、压缩代码无法证明最终调用链时，按需人工复核处理，不直接定性。
- 每个问题必须包含严重级别、文件与行号、最小证据、具体风险和最小修复建议；同一根因合并。
- 不要自动修改代码，除非用户明确要求修复。

# Runtime 说明

以静态源码审计为主。先按「能力规范检查」定位并阅读所需 skill，再用 `rg` 定位 URL、资源属性、请求 API、平台能力调用、危险 DOM API 和代码执行入口，阅读完整上下文并追踪局部常量、模板字符串、字符串拼接和简单封装后得出结论。不扫描 CSS / 预处理器文件，不把 HTML 内联可执行脚本本身列为问题。不执行代码、不联网、不启动预览。
