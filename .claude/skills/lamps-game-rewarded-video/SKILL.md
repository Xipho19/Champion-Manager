---
name: lamps-game-rewarded-video
version: "19"
description: 在 Lamps 小游戏中向父页面申请播放激励视频。用户要复活、解锁或领取奖励前看广告时使用。发奖只认返回 ok 为 true。
---

# 本包文件

两个文件都要，按下面顺序放入子页面。游戏逻辑只调用 `window.LampsGame.showRewardedVideo`。

| 文件 | 作用 |
| --- | --- |
| `assets/game-rewarded-video-bridge.js` | 向父页面发请求、收父页面回包 |
| `assets/game-rewarded-video-platform.js` | 暴露 `showRewardedVideo` |

# Usage

- JS Path: `window.LampsGame.showRewardedVideo(options)`
- 返回 `Promise`。失败用 `ok: false` 给出，不会 reject。父页面回包前一直 pending。
- 不要自己调用 `callHost`，也不要自己向父页面发广告相关消息。
- TypeScript 工程用 `(window as any).LampsGame`。

# Constraints

- 按顺序放入 `assets/game-rewarded-video-bridge.js`、`assets/game-rewarded-video-platform.js`。子页面已暴露 `LampsGame.showRewardedVideo` 时，不要重复放入。
- 本能力只挂在 `window.LampsGame` 上，不要写到 `window.LampsPlatform`。进度、榜单仍走 `LampsPlatform`。页面里已经在调用 `window.LampsPlatform.showRewardedVideo` 的，继续用原来的调用；只有新接入激励视频时才用本包。
- 子页面已有进度或榜单的 `callHost` 时，仍要放入本包两个文件；bridge 不会覆盖已有 `callHost`。
- 只在 `res.ok === true` 时发奖。调用发出去了、广告开始播放了都不发奖。
- 游戏标识由父页面补齐，子页面不要传 `gameId`、`workSessionId`，也不要编造。
- 子页面一般只传 `source`，告诉父页面这次是哪个场景。
- 同一时间只允许向父页面申请一条激励流程。返回 `code` 为 `"2005"` 时，不要再次调用、不要发奖、不要立刻重试。
- 失败时展示 `res.message`。除进行中以外，失败后可以再次向父页面申请。
- 玩家看广告可能要几十秒，本包把等待父页面回包的超时设为 180 秒。不要改回 15 秒。

# Parameters

入参与返回的 JSON Schema 见 [schema.json](references/schema.json)。

## showRewardedVideo(options)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| source | string | 否 | 告诉父页面的场景名，缺省 `"None"`。例如 `"revive"`、`"unlock"` |

# Returns

- Type: `Promise<{ ok: boolean, code?: string, message?: string, data?: object | null }>`

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| ok | boolean | `true` 表示父页面确认可发奖 |
| code | string | 失败原因 |
| message | string | 可直接展示给用户的失败文案 |
| data | object \| null | 成功时为 `{ ok: true }`；失败为 `null` |

只看父页面返回的 `ok`。`ok` 不是 true 就不要发奖。

### `code`

| code | message |
| --- | --- |
| GAME_ID_REQUIRED | 缺少 gameId 或 workSessionId，无法播放激励视频 |
| UNAVAILABLE | 激励视频暂不可用 |
| APP_REQUIRED | 请在 App 内观看广告 |
| NOT_REWARDED | 需看完视频才能获得奖励 |
| REWARD_FLOW_FAILED | 观看视频失败，请重试 |
| 2001 | 广告能力未就绪 |
| 2002 | 广告能力不可用 |
| 2003 | 暂无可用广告 |
| 2004 | 暂无可用广告 |
| 2005 | 激励视频进行中 |
| 2006 | 广告位非法 |
| 2007 | 获取广告失败 |
| 2008 | 广告加载超时 |
| 2009 | 广告加载失败 |

有 `message` 时直接展示 `message`。没有时用「观看视频失败，请重试」。

# Examples

看完广告再发奖：

```javascript
window.LampsGame.showRewardedVideo().then(function (res) {
  if (res.ok) {
    grantReward();
    return;
  }
  showToast(res.message);
});
```

复活前带上场景名：

```javascript
window.LampsGame.showRewardedVideo({ source: "revive" }).then(function (res) {
  if (!res.ok) {
    showToast(res.message);
    return;
  }
  revivePlayer();
});
```

解锁道具：

```javascript
async function unlockByAd() {
  const res = await window.LampsGame.showRewardedVideo({ source: "unlock" });
  if (!res.ok) {
    showToast(res.message || "观看视频失败，请重试");
    return false;
  }
  unlockItem();
  return true;
}
```

# 放入页面的代码

顺序固定：bridge、platform。按这个顺序复制 `assets/game-rewarded-video-bridge.js`、`assets/game-rewarded-video-platform.js`。下文与这两个文件一致。

## game-rewarded-video-bridge.js

```javascript
/**
 * 激励视频：子页面和父页面的请求通道。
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

## game-rewarded-video-platform.js

```javascript
/**
 * 激励视频的游戏入口。只暴露 showRewardedVideo。
 * 向父页面申请播放。游戏代码只调 window.LampsGame。
 */
(function (global) {
  "use strict";

  var AD_TIMEOUT_MS = 180000;

  function bridge() {
    return global.__HOORAH_LAMPS_BRIDGE__;
  }

  function normalizeHostResult(msg) {
    var data = msg && msg.data && typeof msg.data === "object" ? msg.data : null;
    if (!msg || msg.ok === false) {
      return {
        ok: false,
        code: (data && data.code) || undefined,
        message: (msg && msg.message) || (data && data.message) || "激励视频暂不可用",
        data: null,
      };
    }
    return {
      ok: true,
      data: data,
    };
  }

  function callHost(method, payload, timeoutMs) {
    var b = bridge();
    if (!b || typeof b.callHost !== "function") {
      return Promise.resolve({
        ok: false,
        code: "UNAVAILABLE",
        message: "激励视频暂不可用",
        data: null,
      });
    }
    return b
      .callHost(method, payload || {}, timeoutMs)
      .then(normalizeHostResult)
      .catch(function (err) {
        return {
          ok: false,
          code: "UNAVAILABLE",
          message: err && err.message ? err.message : String(err),
          data: null,
        };
      });
  }

  function pickOptions(options) {
    if (!options || typeof options !== "object") return {};
    var payload = {};
    if (typeof options.source === "string") payload.source = options.source;
    return payload;
  }

  function showRewardedVideo(options) {
    return callHost("showRewardedVideo", pickOptions(options), AD_TIMEOUT_MS);
  }

  var api = global.LampsGame || {};
  api.showRewardedVideo = showRewardedVideo;
  if (!api.bridge) api.bridge = bridge;
  global.LampsGame = api;
})(typeof window !== "undefined" ? window : globalThis);
```
