---
name: lamps-game-leaderboard
version: "19"
description: 在 Lamps 小游戏中通过 window.LampsPlatform.submitLeaderboardScore 提交榜单得分、getLeaderboard 读取前 50 名、getMyLeaderboardRecord 读取当前玩家最佳排名、getLeaderboardInfo 读取榜单总人数。方法均可选传入 gameRankType 区分多榜单；提交时可另传 dataLoad 自定义对象，拉榜时从 list / record 读回。用户要上报分数、展示排行榜时使用。
---

# 本包文件

两个文件都要，按下面顺序放入页面。游戏逻辑只调用 `window.LampsPlatform.submitLeaderboardScore`、`window.LampsPlatform.getLeaderboard`、`window.LampsPlatform.getMyLeaderboardRecord` 和 `window.LampsPlatform.getLeaderboardInfo`。

| 文件 | 作用 |
| --- | --- |
| `assets/game-leaderboard-bridge.js` | 提供 `callHost` 和 sandbox 回包 |
| `assets/game-leaderboard-platform.js` | 暴露 `submitLeaderboardScore`、`getLeaderboard`、`getMyLeaderboardRecord`、`getLeaderboardInfo` |

# Usage

- JS Path: `window.LampsPlatform.submitLeaderboardScore(score, gameRankType?, dataLoad?)`
- JS Path: `window.LampsPlatform.getLeaderboard(gameRankType?)`
- JS Path: `window.LampsPlatform.getMyLeaderboardRecord(gameRankType?)`
- JS Path: `window.LampsPlatform.getLeaderboardInfo(gameRankType?)`
- 返回 `Promise`。失败用 `ok: false` 给出，不会 reject。
- 不要自己调用 `callHost`，也不要用 `localStorage` / `fetch` 充当云端榜单。
- TypeScript 工程用 `(window as any).LampsPlatform`。

# Constraints

- 按顺序放入 `assets/game-leaderboard-bridge.js`、`assets/game-leaderboard-platform.js`。页面已暴露这些方法时，不要重复放入。
- `submitLeaderboardScore` 只接受整数得分。小数会被截成整数；无法转成数字时返回 `ok: false`。
- `gameRankType` 可选。不传或空串走默认榜，与旧调用 `submitLeaderboardScore(score)` / `getLeaderboard()` / `getMyLeaderboardRecord()` / `getLeaderboardInfo()` 一致。传入后只读写该类型的榜。提交和查询同一张榜时必须用同一个值。不同类型互不影响。自己选定稳定字符串，例如 `"weekly"`、`"hard"`，不要每次随机。
- `dataLoad` 可选，必须是普通对象，不要传数组或基本类型。不传则不保存自定义数据。写入成功后，`getLeaderboard` 的 `list[i].dataLoad`、`getMyLeaderboardRecord` 的 `record.dataLoad` 会带回这份对象；历史记录没有时该字段不存在。得分未超过历史最高时不会更新 `dataLoad`。
- 读取榜单看 `res.data.list`。`ok === true` 且 `list` 为空表示暂无上榜记录。用 `isCurrentUser` 判断是否为当前玩家。需要自定义数据时读 `item.dataLoad`。
- 读取当前玩家最佳排名看 `res.data.record`。无记录时 `record` 为 `null`。
- 读取榜单信息看 `res.data.totalCount`，表示该榜上的总人数。`getLeaderboard` 最多返回前 50 名，总人数以 `getLeaderboardInfo` 为准。
- `submitLeaderboardScore` 成功写入时 `data` 为 `{ score, action }`，`action` 为 `insert` 或 `update`；未能写入时 `data` 为 `null`。
- 这是排行榜，不是存档，也不是战绩上报。存档走 `saveGameProgress`，战绩走 `reportGameResult`。
- 失败时展示或记录 `res.message`，不要无条件循环重试。

# Parameters

入参与返回的 JSON Schema 见 [schema.json](references/schema.json)。

## submitLeaderboardScore(score, gameRankType?, dataLoad?)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| score | number | 是 | 整数得分，不能有小数 |
| gameRankType | string | 否 | 榜单类型。不传走默认榜 |
| dataLoad | object | 否 | 自定义数据，普通对象。不传则不保存 |

## getLeaderboard(gameRankType?)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| gameRankType | string | 否 | 与提交时一致。不传读取默认榜 |

## getMyLeaderboardRecord(gameRankType?)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| gameRankType | string | 否 | 与提交时一致。不传读取默认榜上的当前玩家记录 |

## getLeaderboardInfo(gameRankType?)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| gameRankType | string | 否 | 与提交时一致。不传读取默认榜信息 |

# Returns

- Type: `Promise<{ ok: boolean, message?: string, data?: object | null }>`

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| ok | boolean | `true` 表示调用成功 |
| message | string | 失败文案 |
| data | object \| null | 成功时的业务数据；失败或未能写入时可能为 `null` |

### submitLeaderboardScore 成功 data

```json
{
  "score": 120,
  "action": "insert"
}
```

`action` 为 `insert` 或 `update`。

### getLeaderboard 成功 data

```json
{
  "list": [
    { "rank": 1, "nickname": "玩家A", "score": 980, "isCurrentUser": false, "dataLoad": { "level": 3 } },
    { "rank": 2, "nickname": "玩家B", "score": 870, "isCurrentUser": true }
  ]
}
```

最多 50 条，按得分从高到低。`isCurrentUser` 为 `true` 表示当前玩家自己。无记录时 `list` 为空数组。提交时带了 `dataLoad` 的条目会带回该对象；没有自定义数据时该字段不存在。

### getMyLeaderboardRecord 成功 data

```json
{
  "record": {
    "rank": 12,
    "nickname": "玩家B",
    "score": 870,
    "isCurrentUser": true,
    "dataLoad": { "level": 3 }
  }
}
```

无记录时 `record` 为 `null`。

### getLeaderboardInfo 成功 data

```json
{
  "totalCount": 128
}
```

`totalCount` 为该榜上的总人数。无人上榜时为 `0`。

# Examples

提交得分并读取排行榜：

```javascript
const submitted = await LampsPlatform.submitLeaderboardScore(120);
if (!submitted.ok) {
  console.error(submitted.message);
}

const board = await LampsPlatform.getLeaderboard();
if (!board.ok) {
  console.error(board.message);
} else {
  console.log(board.data.list);
}

const mine = await LampsPlatform.getMyLeaderboardRecord();
if (!mine.ok) {
  console.error(mine.message);
} else if (!mine.data || !mine.data.record) {
  console.log("暂无上榜记录");
} else {
  console.log(mine.data.record);
}

const info = await LampsPlatform.getLeaderboardInfo();
if (!info.ok) {
  console.error(info.message);
} else {
  console.log(info.data.totalCount);
}
```

结算后上报，打开榜单页展示：

```javascript
async function reportScore(score) {
  const submitted = await window.LampsPlatform.submitLeaderboardScore(score);
  if (!submitted.ok) {
    showToast(submitted.message || "上报得分失败");
    return;
  }
  // submitted.data.action 为 insert 或 update
}

async function showLeaderboard() {
  const board = await window.LampsPlatform.getLeaderboard();
  if (!board.ok) {
    showToast(board.message || "读取榜单失败");
    return [];
  }
  return (board.data && board.data.list) || [];
}

async function showMyBest() {
  const mine = await window.LampsPlatform.getMyLeaderboardRecord();
  if (!mine.ok) {
    showToast(mine.message || "读取最佳排名失败");
    return null;
  }
  return mine.data && mine.data.record ? mine.data.record : null;
}

reportScore(state.score).then(function () {
  return showLeaderboard();
}).then(function (list) {
  renderLeaderboard(list);
});
```

指定榜单类型（周榜、难度榜等）。提交和查询必须用同一个 `gameRankType`：

```javascript
const RANK_TYPE = "weekly";

const submitted = await LampsPlatform.submitLeaderboardScore(120, RANK_TYPE);
if (!submitted.ok) {
  console.error(submitted.message);
}

const board = await LampsPlatform.getLeaderboard(RANK_TYPE);
if (board.ok) {
  console.log(board.data.list);
}

const mine = await LampsPlatform.getMyLeaderboardRecord(RANK_TYPE);
if (mine.ok && mine.data && mine.data.record) {
  console.log(mine.data.record);
}

const info = await LampsPlatform.getLeaderboardInfo(RANK_TYPE);
if (info.ok) {
  console.log(info.data.totalCount);
}
```

提交时带自定义数据，拉榜时从条目上读回：

```javascript
const submitted = await LampsPlatform.submitLeaderboardScore(120, "weekly", {
  level: 3,
  avatar: "a.png",
});
if (!submitted.ok) {
  console.error(submitted.message);
}

const board = await LampsPlatform.getLeaderboard("weekly");
if (board.ok) {
  (board.data.list || []).forEach(function (item) {
    console.log(item.rank, item.score, item.dataLoad);
  });
}
```

# 放入页面的代码

顺序固定：bridge、platform。按这个顺序复制 `assets/game-leaderboard-bridge.js`、`assets/game-leaderboard-platform.js`。下文与这两个文件一致。

## game-leaderboard-bridge.js

```javascript
/**
 * 游戏榜单 Bridge。只保留 callHost 与 sandbox 回包。
 * 不要 request、track、激励视频。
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

## game-leaderboard-platform.js

```javascript
/**
 * 游戏榜单的游戏入口。只暴露 submitLeaderboardScore、getLeaderboard、getMyLeaderboardRecord、getLeaderboardInfo。
 * 底层走 window.__HOORAH_LAMPS_BRIDGE__.callHost。游戏代码只调 window.LampsPlatform。
 */
(function (global) {
  "use strict";

  function bridge() {
    return global.__HOORAH_LAMPS_BRIDGE__;
  }

  function normalizeHostResult(msg) {
    if (!msg || msg.ok === false) {
      return {
        ok: false,
        message: (msg && msg.message) || "调用失败",
        data: null,
      };
    }
    return {
      ok: true,
      data: msg.data == null ? null : msg.data,
    };
  }

  function callHost(method, payload) {
    var b = bridge();
    if (!b || typeof b.callHost !== "function") {
      return Promise.resolve({
        ok: false,
        message: "榜单能力暂不可用",
        data: null,
      });
    }
    return b.callHost(method, payload || {}).then(normalizeHostResult).catch(function (err) {
      return {
        ok: false,
        message: err && err.message ? err.message : String(err),
        data: null,
      };
    });
  }

  function toLeaderboardScore(score) {
    if (typeof score === "number" && isFinite(score)) return Math.trunc(score);
    if (typeof score === "string" && String(score).trim()) {
      var parsed = Number(score);
      if (isFinite(parsed)) return Math.trunc(parsed);
    }
    return null;
  }

  function toGameRankType(value) {
    if (typeof value !== "string") return "";
    return String(value).trim();
  }

  function withGameRankType(payload, gameRankType) {
    var type = toGameRankType(gameRankType);
    if (type) payload.gameRankType = type;
    return payload;
  }

  function toDataLoad(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value;
  }

  function withDataLoad(payload, dataLoad) {
    var data = toDataLoad(dataLoad);
    if (data) payload.dataLoad = data;
    return payload;
  }

  function submitLeaderboardScore(score, gameRankType, dataLoad) {
    var normalized = toLeaderboardScore(score);
    if (normalized == null) {
      return Promise.resolve({
        ok: false,
        message: "得分必须是整数",
        data: null,
      });
    }
    return callHost(
      "submitLeaderboardScore",
      withDataLoad(withGameRankType({ score: normalized }, gameRankType), dataLoad)
    );
  }

  function getLeaderboard(gameRankType) {
    return callHost("getLeaderboard", withGameRankType({}, gameRankType));
  }

  function getMyLeaderboardRecord(gameRankType) {
    return callHost(
      "getMyLeaderboardRecord",
      withGameRankType({}, gameRankType)
    );
  }

  function getLeaderboardInfo(gameRankType) {
    return callHost("getLeaderboardInfo", withGameRankType({}, gameRankType));
  }

  var api = global.LampsPlatform || {};
  api.submitLeaderboardScore = submitLeaderboardScore;
  api.getLeaderboard = getLeaderboard;
  api.getMyLeaderboardRecord = getMyLeaderboardRecord;
  api.getLeaderboardInfo = getLeaderboardInfo;
  if (!api.bridge) api.bridge = bridge;
  global.LampsPlatform = api;
})(typeof window !== "undefined" ? window : globalThis);
```
