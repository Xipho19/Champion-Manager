---
name: lamps-request
version: "19"
description: 在 Lamps 小游戏中通过 window.LampsGame.request 向父页面申请发起 GET 或 POST。用户要请求业务接口时使用。
---

# 本包文件

两个文件都要，按下面顺序放入子页面。游戏逻辑只调用 `window.LampsGame.request`。

| 文件 | 作用 |
| --- | --- |
| `assets/request-bridge.js` | 向父页面发请求、收父页面回包 |
| `assets/request-platform.js` | 暴露 `request` |

# Usage

- JS Path: `window.LampsGame.request(options)`
- 返回 `Promise`。失败用 `ok: false` 给出，不会 reject。父页面回包前一直 pending。
- 不要自己调用 `callHost`，也不要自己向父页面发请求相关消息。
- TypeScript 工程用 `(window as any).LampsGame`。

# Constraints

- 按顺序放入 `assets/request-bridge.js`、`assets/request-platform.js`。子页面已暴露 `LampsGame.request` 时，不要重复放入。
- 本能力只挂在 `window.LampsGame` 上，不要写到 `window.LampsPlatform`。进度、榜单仍走 `LampsPlatform`。
- 子页面已有激励视频的 `callHost` 时，仍要放入本包两个文件；bridge 不会覆盖已有 `callHost`。
- 严禁使用 `window.fetch` 或 `XMLHttpRequest`。业务请求必须调用 `window.LampsGame.request`。
- `method` 只允许 `"get"` 或 `"post"`。`url` 必须是完整 http(s) 地址。
- POST 必须带 `header["Content-Type"]`。
- `res.ok === true` 只表示父页面已回包。业务是否成功看 `res.data.code`，`0` 才是成功。
- 响应体在 `res.data.data.data`，是 URL Encode，使用前必须 `decodeURIComponent`。
- 失败时展示 `res.message` 或 `res.data.msg`。不要无条件循环重试。
- 本包把等待父页面回包的超时设为 30 秒。
- 同一参数的返回结果应优先保存在状态中复用，避免重复渲染触发。

# Parameters

入参与返回的 JSON Schema 见 [schema.json](references/schema.json)。

## request(options)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| url | string | 是 | 完整 http(s) URL |
| method | string | 是 | `"get"` 或 `"post"` |
| data | object | 否 | GET 时拼到 URL query；POST 时按 Content-Type 编码为 form 或 JSON body |
| header | object | 否 | 请求头。POST 必须带 Content-Type |

# Returns

- Type: `Promise<{ ok: boolean, message?: string, data?: object | null }>`

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| ok | boolean | `true` 表示父页面已完成本次请求并回包 |
| message | string | 父页面调用失败时的文案 |
| data | object \| null | 成功回包时的业务结果；调用失败为 `null` |

### 成功回包时 data

```json
{
  "code": 0,
  "msg": "",
  "data": {
    "status": 200,
    "statusText": "OK",
    "data": "<URL-encoded response body>"
  }
}
```

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| data.code | number | `0` 表示业务成功 |
| data.data.status | number | HTTP 状态码 |
| data.data.statusText | string | HTTP 状态文本 |
| data.data.data | string | URL Encode 后的响应体，需 `decodeURIComponent` |

### `data.code`

| code | 含义 |
| --- | --- |
| 0 | 成功 |
| 801 | 参数解析失败（url/method 为空或缺少 Content-Type） |
| -1001 | 请求超时 |
| -1200 | SSL 错误 |
| -1009 | 网络不可达 |
| -1000 | 域名无法解析 |
| 100 | 未知网络错误 |

# Examples

GET：

```javascript
window.LampsGame.request({
  url: "https://api.example.com/v1/data",
  method: "get",
  data: { page: "1", size: "20" },
  header: { "Content-Type": "application/json" },
}).then(function (res) {
  if (!res.ok) {
    showToast(res.message);
    return;
  }
  if (!res.data || res.data.code !== 0) {
    showToast((res.data && res.data.msg) || "请求失败");
    return;
  }
  var body = decodeURIComponent((res.data.data && res.data.data.data) || "");
  console.log(res.data.data.status, body);
});
```

POST JSON：

```javascript
async function submitScore(payload) {
  const res = await window.LampsGame.request({
    url: "https://api.example.com/v1/submit",
    method: "post",
    data: payload,
    header: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    showToast(res.message || "请求失败");
    return null;
  }
  if (!res.data || res.data.code !== 0) {
    showToast((res.data && res.data.msg) || "请求失败");
    return null;
  }
  return JSON.parse(decodeURIComponent((res.data.data && res.data.data.data) || "{}"));
}
```

POST form：

```javascript
window.LampsGame.request({
  url: "https://api.example.com/v1/login",
  method: "post",
  data: { username: "admin", password: "123456" },
  header: { "Content-Type": "application/x-www-form-urlencoded" },
});
```

# 放入页面的代码

顺序固定：bridge、platform。按这个顺序复制 `assets/request-bridge.js`、`assets/request-platform.js`。下文与这两个文件一致。

## request-bridge.js

```javascript
/**
 * 业务请求：子页面和父页面的请求通道。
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

## request-platform.js

```javascript
/**
 * 业务请求的游戏入口。只暴露 request。
 * 向父页面申请发请求。游戏代码只调 window.LampsGame。
 */
(function (global) {
  "use strict";

  var REQUEST_TIMEOUT_MS = 30000;

  function bridge() {
    return global.__HOORAH_LAMPS_BRIDGE__;
  }

  function normalizeHostResult(msg) {
    var data = msg && msg.data && typeof msg.data === "object" ? msg.data : null;
    if (!msg || msg.ok === false) {
      return {
        ok: false,
        message: (msg && msg.message) || (data && data.msg) || "请求失败",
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
        message: "请求能力暂不可用",
        data: null,
      });
    }
    return b
      .callHost(method, payload || {}, timeoutMs)
      .then(normalizeHostResult)
      .catch(function (err) {
        return {
          ok: false,
          message: err && err.message ? err.message : String(err),
          data: null,
        };
      });
  }

  function asObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
    return value;
  }

  function pickOptions(options) {
    if (!options || typeof options !== "object") return {};
    var payload = {};
    if (typeof options.url === "string") payload.url = options.url;
    if (typeof options.method === "string") payload.method = options.method;
    var data = asObject(options.data);
    if (data) payload.data = data;
    var header = asObject(options.header);
    if (header) payload.header = header;
    return payload;
  }

  function request(options) {
    return callHost("request", pickOptions(options), REQUEST_TIMEOUT_MS);
  }

  var api = global.LampsGame || {};
  api.request = request;
  if (!api.bridge) api.bridge = bridge;
  global.LampsGame = api;
})(typeof window !== "undefined" ? window : globalThis);
```
