---
name: lamps-game-player-info
version: "19"
description: 在 Lamps 小游戏中通过 window.LampsGame.getPlayerInfo 向父页面读取当前玩家昵称和头像。无参数。成功时 data 为 { nickname, avatar }，字段可能是空字符串。接入前必须先告知用户可能拿不到头像和昵称，并请用户提供获取不到时如何处理；未得到答复前禁止写代码。用户要展示玩家资料、头像、昵称时使用。
---

# 玩家信息

优先使用 `window.LampsGame.getPlayerInfo()` 读取当前玩家的昵称和头像。这是平台下发的资料，不要在游戏里让玩家自己填写昵称。

游戏逻辑只调用这一个方法；不要自己调用 `callHost`，也不要用 `fetch` / 自建登录去拿头像昵称。TypeScript 工程用 `(window as any).LampsGame`。

# 接入前必须先问用户（必须遵守）

`getPlayerInfo` **可以合法拿不到头像和昵称**：`ok === true` 时 `data.nickname`、`data.avatar` 仍可能是空字符串。非 App、父页面尚未带上资料时都会这样。空字符串不是调用失败。

**在放入脚本、改游戏逻辑、写展示代码之前，必须先完成下面两步，缺一不可：**

1. **告知用户**：获取玩家信息时，有可能拿不到头像，也有可能拿不到昵称。
2. **请用户明确给出**：拿不到头像时怎么处理、拿不到昵称时怎么处理。

用户还没答复前：

- **禁止开始写代码**，不要放 bridge / platform，不要改 HUD、结算页或任何展示逻辑。
- **不要自行处理。** 禁止自己决定补「玩家」「游客」、用本地默认头像、隐藏整块资料、跳过展示、把空当成失败重试，或编造假资料。

用户给出方案后，才按他的方案接入和编写空结果分支。调用失败（`ok === false`）也不要拿本地假资料顶上；展示或记录 `res.message`，后续怎么走若用户没说，同样先问。

# 本包文件

两个文件都要，按下面顺序放入页面。游戏逻辑只调用 `window.LampsGame.getPlayerInfo`。

| 文件 | 作用 |
| --- | --- |
| `assets/game-player-info-bridge.js` | 提供 `callHost` 和 sandbox 回包 |
| `assets/game-player-info-platform.js` | 暴露 `getPlayerInfo` |

按顺序放入 `assets/game-player-info-bridge.js`、`assets/game-player-info-platform.js`。页面已暴露该方法时，不要重复放入。子页面已有 `callHost` 时，仍要放入本包两个文件；bridge 不会覆盖已有 `callHost`。

# 接口

- JS Path: `window.LampsGame.getPlayerInfo()`
- 无参数。
- 返回 `Promise<{ ok: boolean, message?: string, data: { nickname: string, avatar: string } }>`。失败用 `ok: false` 给出，不会 reject。

| 情况 | 判定 | 游戏侧 |
| --- | --- | --- |
| 调用成功且有资料 | `ok === true`，`nickname` / `avatar` 非空 | 按返回值展示 |
| 调用成功但资料为空 | `ok === true`，对应字段为 `""` | **按接入前用户已确认的方案处理，不要自行改** |
| 调用失败 | `ok === false` | 展示或记录 `message`，不要当成有资料，也不要自己补默认值 |

入参与返回的 JSON Schema 见 [schema.json](references/schema.json)。

# Returns

- Type: `Promise<{ ok: boolean, message?: string, data: { nickname: string, avatar: string } }>`

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| ok | boolean | `true` 表示调用成功。成功时字段仍可能为空 |
| message | string | 失败文案 |
| data.nickname | string | 玩家昵称。没有时为 `""` |
| data.avatar | string | 玩家头像 URL。没有时为 `""` |

有资料：

```json
{
  "ok": true,
  "data": {
    "nickname": "小明",
    "avatar": "https://example.com/avatar.png"
  }
}
```

空内容（合法成功，按接入前用户确认的方案处理）：

```json
{
  "ok": true,
  "data": {
    "nickname": "",
    "avatar": ""
  }
}
```

# Examples

只有用户已经说明「拿不到头像 / 昵称怎么处理」之后，才写下面这类代码。空结果分支必须用用户给的方案，不要在注释里再猜。

```javascript
const res = await window.LampsGame.getPlayerInfo();
if (!res.ok) {
  console.error(res.message);
  return;
}
const nickname = res.data.nickname;
const avatar = res.data.avatar;
if (!nickname || !avatar) {
  // 按用户接入前确认的方案处理。不要在这里自行补默认名或默认图。
}
```

# 放入页面的代码

顺序固定：bridge、platform。这是子页面用来找父页面的代码，不要改协议字段。

## game-player-info-bridge.js

```javascript
/**
 * 玩家信息 Bridge。只保留 callHost 与 sandbox 回包。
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

## game-player-info-platform.js

```javascript
/**
 * 玩家信息的游戏入口。只暴露 getPlayerInfo。
 * 底层走 window.__HOORAH_LAMPS_BRIDGE__.callHost。游戏代码只调 window.LampsGame。
 */
(function (global) {
  "use strict";

  function bridge() {
    return global.__HOORAH_LAMPS_BRIDGE__;
  }

  function pickText(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function emptyData() {
    return { nickname: "", avatar: "" };
  }

  function normalizeHostResult(msg) {
    if (!msg || msg.ok === false) {
      return {
        ok: false,
        message: (msg && msg.message) || "获取玩家信息失败",
        data: emptyData(),
      };
    }
    var raw = msg.data && typeof msg.data === "object" ? msg.data : {};
    return {
      ok: true,
      data: {
        nickname: pickText(raw.nickname),
        avatar: pickText(raw.avatar),
      },
    };
  }

  function getPlayerInfo() {
    var b = bridge();
    if (!b || typeof b.callHost !== "function") {
      return Promise.resolve({
        ok: false,
        message: "玩家信息能力暂不可用",
        data: emptyData(),
      });
    }
    return b
      .callHost("getPlayerInfo", {})
      .then(normalizeHostResult)
      .catch(function (err) {
        return {
          ok: false,
          message: err && err.message ? err.message : String(err),
          data: emptyData(),
        };
      });
  }

  var api = global.LampsGame || {};
  api.getPlayerInfo = getPlayerInfo;
  if (!api.bridge) api.bridge = bridge;
  global.LampsGame = api;
})(typeof window !== "undefined" ? window : globalThis);
```
