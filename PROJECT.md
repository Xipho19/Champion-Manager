# 拆分说明 · hupu-1787199598537

- 原始单文件备份：`index.original.html`
- 入口：`index.html`（引用 `css/`、`js/`、`vendor/`、`assets/`）
- 样式：15 个文件 → `css/style-XX.css`
- 脚本：4 个内联脚本 → `js/script-XX.js`
- 外链脚本：0（优先落到 `vendor/`）
- 内联 dataURI 抽出：1 个 → `assets/inline/`
- 远程静态资源：唯一 971 · 新下载 971 · 已存在 0 · 失败 0 → `vendor/`

## 本地预览

在本目录启动静态服务后打开 `index.html`，例如：

```bash
npx --yes serve -p 4173 .
# 或 python3 -m http.server 4173
```

建议用 http 而非 file://，避免部分浏览器对本地模块/字体的限制。

## 依赖接口（运行时本地化）

- **档位**：C（A=壳+云端主包 / B=动态脚本 / C=仅 API）
- **apiBase**：`https://ai-1787199598537-d7e096c1db8677e-1252166086.ap-shanghai.app.tcloudbase.com/api`
- **envId**：`ai-1787199598537-d7e096c1db8677e`
- **模式**：`js/runtime-config.js` → `window.__GAME_RUNTIME__.mode`（默认 `remote`，可改 `stub` 离线开 UI）
- **适配层**：`js/runtime-adapter.js`（`window.__GAME_RUNTIME_ADAPTER__.api`）
- **残留远程 JS**：无（可执行远程 .js 加载已清）
- **验收**：核心玩法可本地静态服务打开；排行榜/存档在 `remote` 下走原 CloudBase；`stub` 下降级 localStorage，不阻塞进首页。


