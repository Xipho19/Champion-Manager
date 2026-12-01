---
name: lamps-game-status-bar
version: "19"
description: 在 Lamps 小游戏子页面中预留状态栏高度。向父页面调用 getStatusBarInfo 取具体像素，失败时用子页面自己的 env()。用户要躲开刘海、状态栏或给 HUD 垫顶时使用。
---

# 本包文件

两个文件都要，按下面顺序放入子页面。游戏逻辑只调用 `window.LampsGame.applyStatusBarSafeTop` 和 `window.LampsGame.getStatusBarInfo`。

| 文件 | 作用 |
| --- | --- |
| `assets/game-status-bar-bridge.js` | 向父页面发请求、收父页面回包 |
| `assets/game-status-bar-platform.js` | 暴露 `applyStatusBarSafeTop`、`getStatusBarInfo`，并自带 env() 兜底 |

# Usage

- JS Path: `window.LampsGame.applyStatusBarSafeTop()`
- JS Path: `window.LampsGame.getStatusBarInfo()`
- 返回 `Promise`。始终 `ok: true`，并带具体像素 `data.height`，不会 reject。
- 先用子页面自己的 `env(safe-area-inset-top)` 垫上，再向父页面要 `getStatusBarInfo`。父页面回了有效高度就覆盖，超时或失败继续用 env()。
- 不要自己调用 `callHost`，也不要自己向父页面发状态栏相关消息。
- TypeScript 工程用 `(window as any).LampsGame`。

# Constraints

- 按顺序放入 `assets/game-status-bar-bridge.js`、`assets/game-status-bar-platform.js`。子页面已暴露这两个方法时，不要重复放入。
- 子页面已有 `callHost` 时，仍要放入本包两个文件；bridge 不会覆盖已有 `callHost`。
- 子页面必须自己有兜底，不可完全依赖父页面。父页面超时、失败、返回 0、或不在 iframe 里，都用子页面读到的 `env()`。
- 子页面 HTML 的 viewport 要带 `viewport-fit=cover`，否则自己的 `env()` 经常是 0。
- `data.height` 是可以直接用来预留的 CSS 像素。只垫 HUD（分数、返回、标题、按钮），不要整页或 canvas 背景再垫一次。
- 本包加载后会立刻执行一次 `applyStatusBarSafeTop`，把高度写到 `--sat`。HUD 用 `padding-top: var(--sat, 0px)`。
- 画布 / 自绘游戏用 `data.height` 下移 HUD 和点击热区，不要改设计分辨率。
- 向父页面等待回包的超时是 1.5 秒。不要改回 15 秒，否则首屏会空等。
- 转屏后再调用一次 `applyStatusBarSafeTop`。
- 当前父页面只返回高度。`getStatusBarInfo` 是状态栏信息接口，高度只是其中一项；子页面只读 `data.height`。
- 不要在子页面再实现一套原生状态栏计算，也不要把 `env()` 写死成 44 / 47 / 59。

# Parameters

入参与返回的 JSON Schema 见 [schema.json](references/schema.json)。

## applyStatusBarSafeTop()

无参数。先用 env() 写入 `--sat`，再向父页面要高度；父页面有效则覆盖。

## getStatusBarInfo()

无参数。向父页面要状态栏信息，失败回退 env()。只返回高度，不写 `--sat`。

# Returns

- Type: `Promise<{ ok: true, data: { height: number } }>`

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| ok | boolean | 始终 `true`。有父页面高度或 env() 兜底都会给出具体数字 |
| data.height | number | CSS 像素，可直接用于 `padding-top`。两边都读不到时为 `0` |

```json
{
  "ok": true,
  "data": {
    "height": 47
  }
}
```

# Examples

HUD 躲开状态栏：

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

```css
html, body, canvas { width: 100%; height: 100%; }
.hud { padding-top: var(--sat, 0px); }
```

脚本放入后会自动设置 `--sat`。转屏时再设一次：

```javascript
window.addEventListener("orientationchange", function () {
  window.LampsGame.applyStatusBarSafeTop();
});
```

画布游戏取具体高度：

```javascript
async function layoutHud() {
  const res = await window.LampsGame.getStatusBarInfo();
  const top = res.data.height;
  drawHud(0, top);
}
```

# 放入页面的代码

顺序固定：bridge、platform。这是子页面用来找父页面的代码，不要改协议字段。

## game-status-bar-bridge.js

```javascript
/**
 * 状态栏预留：子页面和父页面的请求通道。
 * 只负责向父页面发 call、收 call-result。
 */
(function (global) {
  "use strict";

  var sandboxWaiters = {};
  var messageHooked = false;
  var SANDBOX_CHANNEL = "hoorah-minigame-sandbox";

  function asObject(raw) {
    if (raw == null) return null;
    if (typeof raw === "string") {
      var text = raw.trim();
      if (!text) return null;
      try {
        return JSON.parse(text);
      } catch (_) {
        return null;
      }
    }
    if (typeof raw === "object") return raw;
    return null;
  }

  function onWindowMessage(event) {
    var data = event && event.data;
    if (typeof data === "string") {
      data = asObject(data);
    }
    if (!data || typeof data !== "object") return;
    if (data.channel !== SANDBOX_CHANNEL) return;
    if (data.type === "call-result" && data.requestId && sandboxWaiters[data.requestId]) {
      var waiter = sandboxWaiters[data.requestId];
      delete sandboxWaiters[data.requestId];
      if (waiter.timer) {
        try {
          clearTimeout(waiter.timer);
        } catch (_) {}
      }
      waiter.resolve(data);
    }
  }

  function installMessageHook() {
    if (messageHooked) return;
    messageHooked = true;
    try {
      global.addEventListener("message", onWindowMessage);
    } catch (_) {}
  }

  function nextRequestId() {
    return Date.now() + "_" + Math.random().toString(36).slice(2, 10);
  }

  function callHost(method, payload, timeoutMs) {
    installMessageHook();
    var id = nextRequestId();
    return new Promise(function (resolve, reject) {
      sandboxWaiters[id] = {
        resolve: resolve,
        reject: reject,
        timer: setTimeout(function () {
          if (!sandboxWaiters[id]) return;
          delete sandboxWaiters[id];
          reject(new Error("call timeout " + method));
        }, timeoutMs || 15000),
      };
      try {
        var target = global.parent && global.parent !== global ? global.parent : global;
        target.postMessage(
          {
            channel: SANDBOX_CHANNEL,
            type: "call",
            method: method,
            requestId: id,
            payload: payload || {},
          },
          "*"
        );
      } catch (err) {
        delete sandboxWaiters[id];
        reject(err);
      }
    });
  }

  var api = global.__HOORAH_LAMPS_BRIDGE__ || {};
  if (typeof api.callHost !== "function") {
    installMessageHook();
    api.callHost = callHost;
  }
  global.__HOORAH_LAMPS_BRIDGE__ = api;
})(typeof window !== "undefined" ? window : globalThis);
```

## game-status-bar-platform.js

```javascript
/**
 * 状态栏预留的游戏入口。
 * 向父页面要状态栏信息；父页面失败时用子页面自己的 env()。
 * 游戏代码只调 window.LampsGame.getStatusBarInfo / applyStatusBarSafeTop。
 */
(function (global) {
  "use strict";

  var HOST_TIMEOUT_MS = 1500;
  var SAT_VAR = "--sat";

  function bridge() {
    return global.__HOORAH_LAMPS_BRIDGE__;
  }

  function isUsableHeight(value) {
    return typeof value === "number" && isFinite(value) && value > 0;
  }

  function readEnvHeight() {
    var height = 0;
    try {
      var doc = global.document;
      if (!doc || !doc.documentElement) return 0;
      var probe = doc.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText =
        "position:absolute;visibility:hidden;pointer-events:none;" +
        "padding-top:constant(safe-area-inset-top);" +
        "padding-top:env(safe-area-inset-top, 0px);";
      doc.documentElement.appendChild(probe);
      height = parseFloat(global.getComputedStyle(probe).paddingTop) || 0;
      if (probe.parentNode) probe.parentNode.removeChild(probe);
    } catch (_) {
      height = 0;
    }
    return isUsableHeight(height) ? height : 0;
  }

  function applySat(px) {
    var height = typeof px === "number" && isFinite(px) && px > 0 ? px : 0;
    try {
      var root = global.document && global.document.documentElement;
      if (root && root.style) {
        root.style.setProperty(SAT_VAR, height + "px");
      }
    } catch (_) {}
    return height;
  }

  function pickParentHeight(msg) {
    if (!msg || msg.ok === false || !msg.data || typeof msg.data !== "object") {
      return null;
    }
    var height = Number(msg.data.height);
    return isUsableHeight(height) ? height : null;
  }

  function askParent() {
    var b = bridge();
    if (!b || typeof b.callHost !== "function") {
      return Promise.resolve(null);
    }
    return b
      .callHost("getStatusBarInfo", {}, HOST_TIMEOUT_MS)
      .then(pickParentHeight)
      .catch(function () {
        return null;
      });
  }

  function getStatusBarInfo() {
    var envHeight = readEnvHeight();
    return askParent().then(function (parentHeight) {
      var height = parentHeight != null ? parentHeight : envHeight;
      return {
        ok: true,
        data: { height: height },
      };
    });
  }

  function applyStatusBarSafeTop() {
    applySat(readEnvHeight());
    return getStatusBarInfo().then(function (res) {
      applySat(res.data.height);
      return res;
    });
  }

  var api = global.LampsGame || {};
  api.getStatusBarInfo = getStatusBarInfo;
  api.applyStatusBarSafeTop = applyStatusBarSafeTop;
  if (!api.bridge) api.bridge = bridge;
  global.LampsGame = api;

  try {
    applyStatusBarSafeTop();
  } catch (_) {}
})(typeof window !== "undefined" ? window : globalThis);
```
