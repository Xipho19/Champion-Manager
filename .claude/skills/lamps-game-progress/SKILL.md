---
name: lamps-game-progress
version: "19"
description: 在 Lamps 小游戏中通过 window.LampsPlatform.saveGameProgress 保存进度、getGameProgress 读取当前用户最新一条进度；用于接入存档读写、设计最小进度数据及控制读写成本。用户要存档、读档、续关或同步进度时使用。执行中有疑问必须向用户确认，禁止猜测，禁止查看或模仿其他项目。
---

# 游戏进度

优先使用 `window.LampsPlatform.saveGameProgress` / `getGameProgress` 保存和恢复当前用户进度。结合游戏实际功能选择保存内容和时机，接入进度能力不代表需要自动保存。

游戏逻辑只调用这两个方法；不要自己调用 `callHost`，也不要用 `localStorage` / `fetch` 充当云端进度。云进度是正式档，本机只做缓存，普通浏览器没有平台能力时才纯本机。TypeScript 工程用 `(window as any).LampsPlatform`。

# 执行约束

接入或修改存档期间，对保存内容、时机、存档结构、恢复方式或任何实现细节存在疑问时，必须向用户提问确认后再继续。不允许自行猜测，也不允许查看或模仿用户的其他项目实现方案。

# 本包文件

两个文件都要，按下面顺序放入页面。游戏逻辑只调用 `window.LampsPlatform.saveGameProgress` 和 `window.LampsPlatform.getGameProgress`。

| 文件 | 作用 |
| --- | --- |
| `assets/game-progress-bridge.js` | 提供 `callHost` 和 sandbox 回包 |
| `assets/game-progress-platform.js` | 暴露 `saveGameProgress`、`getGameProgress` |

按顺序放入 `assets/game-progress-bridge.js`、`assets/game-progress-platform.js`。页面已暴露这两个方法时，不要重复放入。

# 接口

- JS Path: `window.LampsPlatform.saveGameProgress(progress)`
- JS Path: `window.LampsPlatform.getGameProgress()`
- 返回 `Promise<{ ok: boolean, message?: string, data?: object | null }>`。失败用 `ok: false` 给出，不会 reject。

| 操作 | 调用 | 成功结果 |
| --- | --- | --- |
| 读取 | `window.LampsPlatform.getGameProgress()` | `ok === true`；有进度时看 `data.record.gamePayload`，无进度时 `data` 为 `null` 或没有 `record` |
| 保存 | `window.LampsPlatform.saveGameProgress(progress)` | `ok === true`，`data` 为 `{ _id, action }`，`action` 为 `insert` 或 `update`；未能写入时 `data` 为 `null` |

- **一条进度**：每个用户、每个游戏只有当前这一条最新进度，没有存档位编号，也不能按字段拆成多条。一起恢复、一起保存、单游戏有多个模式或存档的内容放进同一个对象。
- **覆盖**：每次保存都会完整替换这一条进度，不会合并对象字段。必须从当前有效数据构造完整快照，不能只提交某个功能的局部字段。设置、关卡进度、已选项如果都要保留，同一次写入里都要带上。
- **内容**：`progress` 必须是普通对象，例如 `{ level, score }`。直接传对象，不要 `JSON.stringify`，也不要用 `localStorage` 的字符串充当进度。未带 `game_payload` / `payload` 时，平台会包成 `{ game_payload: progress }`；已自行包装时不再二次包装。读取结果在 `record.gamePayload`（驼峰），不要读 `game_payload`。
- **体积**：云存档不限制上限。建议存档内容控制在 3MB 以内；超过 3MB 也能上传，但仍应先删冗余，不要为了变大而堆数据。
- **结果**：先判断 `ok`，只有 `true` 表示调用成功。读取成功且没有 `record`（或 `data` 为 `null`）才表示没有进度，按新开局处理。读取失败（`ok === false`）不能当成无存档，也不能自动写回默认值或用本机档直接续玩：拦住续玩，直到云读成功，或玩家明确选择只用本机。空对象 `{}` 仍是有效进度，不能用 `if (!payload)` 把空对象当成无存档。保存成功且真正写入时才提示已保存；`ok === true` 但 `data` 为 `null` 表示未能写入。失败时展示或记录 `res.message`，不要无条件循环重试。

## saveGameProgress(progress)

| 参数名 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| progress | object | 是 | 游戏自定义进度，例如 `{ level, score }`。也可直接传 `{ game_payload: {...} }` |

## getGameProgress()

无参数。

入参与返回的 JSON Schema 见 [schema.json](references/schema.json)。

# Returns

- Type: `Promise<{ ok: boolean, message?: string, data?: object | null }>`

| 属性名 | 类型 | 说明 |
| --- | --- | --- |
| ok | boolean | `true` 表示调用成功 |
| message | string | 失败文案 |
| data | object \| null | 成功时的业务数据；失败或无进度时可能为 `null` |

### saveGameProgress 成功 data

```json
{
  "_id": "...",
  "action": "insert"
}
```

`action` 为 `insert` 或 `update`。未能写入时 `data` 为 `null`。

### getGameProgress 有进度时 data

```json
{
  "record": {
    "_id": "...",
    "gamePayload": { "level": 3, "score": 120 },
    "userId": "...",
    "updatedAt": "2026-10-05T08:06:52.638Z"
  }
}
```

游戏进度在 `record.gamePayload`。`record` 上的 `_id`、`userId`、`updatedAt` 由平台返回，不要改这些字段来当存档内容。无进度时 `data` 为 `null`。

# 使用场景

用户希望刷新页面或退出后重新进入时继续玩，可用进度能力恢复必要内容。只在业务需要恢复进度、选择或设置时接入，按下表确定保存内容与时机。游戏禁止用户自由内容输入；进度里也不要存昵称、自由文本或用户自行键入的内容。

| 场景 | 保存的最小数据 | 保存时机 | 恢复方式 |
| --- | --- | --- | --- |
| 关卡、剧情或模拟经营续玩 | 当前关卡/章节/回合、必要分支选择、无法由其它字段重建的角色或经营状态 | 完成关卡、回合结算、关键选择或用户点击保存时；不逐帧保存 | 进入时提供继续入口，读取 `gamePayload` 后恢复检查点；关卡资源和静态规则重新加载 |
| 选择、收藏、排序或自定义组合 | 选中项的稳定 ID，必要的顺序、分组、位置和用户自定义字段 | 用户确认选择、排序结束或点击保存时 | 按 ID 获取详情，恢复用户关系与顺序；失效或已删除条目提示用户处理 |
| 多步骤配置、向导或操作流程 | 当前检查点、已完成步骤、各步必要输入（仅限预设选项）和继续操作所需的用户决定 | 确认步骤、完成阶段或主动暂存时 | 打开相应流程后校验已存输入，再继续未完成步骤；流程定义和进度比例重新获取或计算 |
| 用预设素材摆放的方案 | 必要元素 ID/位置/关系、可编辑配置 | 用户确认保存方案；需要持续保护未手动保存的搭配时，再合并编辑变化自动保存 | 打开对应界面时恢复可编辑数据；素材详情和渲染结果按需重建，不存整个画布运行状态或预览 Base64 |
| 个人设置 | 用户实际修改且需保留的音乐、音效、显示或操作偏好 | 用户确认设置或合并同次设置变更后 | 需要这些设置时读取并与当前默认值合并，只应用已支持的字段 |
| 有限的个人记录或结果回顾 | 业务确需保留的少量历史选择、个人结果摘要及必要时间信息 | 一次操作完成或结果确定后 | 用户打开记录页时按需读取；限制条数或时间范围，详情可重取时只存 ID |

这些内容共用这一条进度：同一次恢复、同一节奏保存的数据放一起。产品如果提供多个手动存档入口，或者提供多个存档档位，可以使用存档对象多个字段保存，最终也只能覆盖一条最新进度；覆盖前让用户明确选择。

进度用于恢复个人内容。流程涉及正式提交、奖励、交易或排名时，完成状态以对应业务接口为准，不能仅因恢复了进度就重新提交、发放奖励、上报战绩或认定上榜成功。

# 保存时机选择

- **无需恢复就不保存**：一次性小游戏、即时结果页或临时交互若没有续玩或设置恢复需求，不添加存档或自动保存。
- **明确节点足够就按节点保存**：在关卡完成、回合结算、检查点、用户点击保存、确认步骤或应用设置时保存。节点已经覆盖恢复需求时，不额外增加定时器或监听所有状态变化。若产品约定点击保存才生效，未确认的编辑不自动覆盖正式进度。
- **确有中途保护需求才持续自动保存**：例如检查点间隔较长且需要恢复中途进度；仅对需要保护的内容启用，结合可恢复的有效状态和可接受的进度损失选择触发时机，再合并连续变化。页面其他功能不因此一并启用自动保存。

# 重置、提交与旧进度

- **重新开始或清空进度**：当前只有保存和读取，没有删除接口。业务需要清空时，明确约定并保存可识别的空状态（例如 `{ level: 1 }` 或带 `reset: true` 的对象）；写入空对象仍是已有进度，不会让读取变成无记录。用户确认重置后，先停旧自动保存并处理在途写入，再保存空状态；只有 `ok === true` 且确实写入后才提示云端已清空，失败保留原内容和待处理状态。
- **正式提交后的草稿式进度**：仅在业务接口确认提交成功后，按产品需要更新或清空对应进度，防止下次恢复出已提交内容；只清理本次提交的快照，不能清掉提交期间新增的编辑。业务提交成功而进度清理失败时分别反馈，不因清理失败重复提交业务、重复发奖或重复上报战绩。
- **游戏升级后的兼容**：恢复时兼容已知旧字段，对兼容数据的缺省字段补默认值；不兼容或无法识别的格式保留原进度并提示，不自动用默认值覆盖。仅在确有多种格式需要区分时在进度对象里增加业务版本字段，不强制所有进度加版本或迁移框架。

# 只存恢复必需的数据

按“下次恢复需要什么”选择字段：只保存无法可靠重建的用户进度、必要选择和个人设置。按字段白名单构造对象，不把整个页面 state、store 或接口响应传给 `saveGameProgress`。

引用已有数据时优先只存稳定 ID 及必要关系、顺序或自定义字段，不保存完整对象或列表响应。例如：

```javascript
const progress = {
  selectedIds: selectedItems.map(item => item.id),
};
await window.LampsPlatform.saveGameProgress(progress);
// 恢复时按 ID 获取详情；业务需要保留排序时，按 selectedIds 的顺序展示。
```

- **必要内容完整保留**：详情无法重新获取且恢复必需时，保存最少必要字段；名称仅在需要保留当时显示内容，或无可靠 ID 且仅用于展示时保存，不能替代稳定 ID。不可重建的进度字段不能静默截断。
- **排除冗余与临时状态**：不存可计算值、可重取数据、静态配置、loading、弹窗开关、动画/逐帧状态、DOM、组件实例、请求缓存或调试日志。业务确需历史记录时限定保留范围，避免无限追加；不存 token、密码、Cookie 等敏感凭证，也不存用户自由输入文本。

# 最小读写示例

以下示例保存关卡进度。实际页面在读取入口和保存事件中根据 `ok` 展示结果，并保留失败时的用户进度。不要用 try/catch 代替 `ok` 判断：这两个方法失败时不会 reject。

保存并读取最新进度：

```javascript
const saved = await LampsPlatform.saveGameProgress({
  level: 3,
  score: 120,
});
if (!saved.ok) {
  console.error(saved.message);
}

const latest = await LampsPlatform.getGameProgress();
if (!latest.ok) {
  console.error(latest.message);
} else if (!latest.data || !latest.data.record) {
  console.log("暂无进度");
} else {
  console.log(latest.data.record.gamePayload);
}
```

开局读档，过关后存档：

```javascript
async function loadProgress() {
  const res = await window.LampsPlatform.getGameProgress();
  if (!res.ok) {
    return { status: "cloud-error", message: res.message || "读取进度失败" };
  }
  if (!res.data || !res.data.record) {
    return { status: "empty" }; // 暂无进度，按新开局处理
  }
  return { status: "ok", payload: res.data.record.gamePayload };
}

async function saveProgress(state) {
  const progress = {
    level: state.level,
    score: state.score,
    items: state.items,
  };
  const res = await window.LampsPlatform.saveGameProgress(progress);
  if (!res.ok) {
    showToast(res.message || "保存进度失败");
    return;
  }
  if (!res.data) {
    showToast("保存未写入");
    return;
  }
  // res.data.action 为 insert 或 update
}

loadProgress().then(function (result) {
  if (result.status === "cloud-error") {
    // 拦住续玩，直到云读成功或玩家明确选择只用本机
    blockContinue(result.message);
    return;
  }
  if (result.status === "empty") {
    startNewGame();
    return;
  }
  resumeGame(result.payload);
});
```

保存时先构造白名单对象再传入；读取成功且存在 `record` 后才使用 `gamePayload`，校验所用字段的类型和范围，只提取白名单字段。使用能可靠往返还原的类型；大整数 ID 保留字符串，日期或特殊类型按业务显式转换。序列化失败或可能丢失必要字段时不提交残缺数据。

已自行包装 `game_payload` 时，平台不再二次包装：

```javascript
await window.LampsPlatform.saveGameProgress({
  game_payload: {
    level: 5,
    score: 800,
  },
});
```

新接入直接传游戏对象即可，不必再包一层。

# 读写成本与恢复时序

- **按需读**：只在进入续玩、打开需要进度的界面时读取，不启动时额外轮询，不随渲染或保存成功重复读。同一用户本局内复用在途请求或页面内结果；明确刷新时重新读取。失败不缓存成无进度，也不能用本机档自动续玩；缓存不等于云端最新值；写入成功后更新或失效缓存，写入前的旧读取不能回填旧值。
- **有变化才写**：只在必需字段变化时标记待保存；无变化不请求。可与上次成功读取或写入的进度对象比较，相同则跳过，失败不更新成功记录。
- **写入时序**：手动保存防重复点击，不重叠写，新变化留待下一次，旧请求成功不能清掉新变化。需要保留的内容在选定的保存节点写入，不只依赖页面关闭时的异步保存。
- **仅在启用持续自动保存时合并变化**：连续变化按需防抖或节流，至少间隔 3 秒，并按可接受的进度损失设置最长等待，避免持续操作一直推迟。3 秒是最小间隔，不是要求每 3 秒保存；无变化不写，手动保存或明确业务节点不必等待该间隔。仅按节点保存的功能无需实现这套调度。
- **先恢复再自动写回**：已启用自动保存且需要恢复时，在成功读取和校验前暂停自动写回，避免默认值覆盖已有数据；晚返回的读取不能覆盖新编辑。只有读取成功且无进度时才按新开局处理。读取失败时拦住续玩，不要进入新开局或自动用本机档续玩，直到云读成功或玩家明确选择只用本机。普通手动保存不要求先读取。
- **切换时清理**：组件卸载或重新开局时，清理定时器、监听、缓存和待写任务，忽略旧请求结果，避免旧的待保存内容覆盖新开局。忽略结果不能撤销已发出的写入；重置后回到同一进度时，也要避免旧在途写入覆盖新状态。
- **减少同步工作**：提交前仅构造最小对象一次并复用；不在输入、渲染或逐帧回调中反复深拷贝和计算体积。
- **验证实际成本**：云存档不限制上限，建议控制在 3MB 以内，超过 3MB 也能上传。按恢复需求设体积预算，检查完整进度的字节数、典型操作的请求次数和构造耗时，并确认精简后仍能恢复。超预算先删冗余，不默认引入压缩、分片或复杂框架；性能记录只记大小、耗时和结果，不记正文。

# 失败处理

Promise 完成不代表业务成功，只有 `ok === true` 且保存确实写入时才提示“已保存”。保存失败时展示 `res.message`、保留未保存内容。读取失败（`ok === false`）或字段校验失败不能当成无进度，也不能自动写回默认值。若本机有档、云读失败：拦住续玩，直到云读成功，或玩家明确选择只用本机。不要无条件循环重试。

| 结果 | 处理 |
| --- | --- |
| 读取 `ok === false` | 拦住续玩，提示云存档连接失败并提供重试；本机有档时不得自动用本机续玩，直到云读成功或玩家明确选择只用本机 |
| 读取 `ok === false`，`message` 含超时或「进度能力暂不可用」 | 同上；同时确认已按顺序放入本包两个 JS，且不要直接调 `callHost` |
| 保存 `ok === false` | 展示 `res.message`，检查传入的是普通对象，并保留未保存内容；停止当前自动请求 |
| 读取成功但没有 `record` | 按新开局处理，不要再自动写回默认进度覆盖 |
| 保存 `ok === true` 但 `data` 为 `null` | 视为未写入，提示并保留未保存内容 |

保存超时或网络中断时，结果可能尚未确认，不能断言云端没有写入。保留本次提交快照及后续编辑，暂停自动写；当前超时保护不会取消底层请求，不立即发起可能被旧请求覆盖的新写入。后续由用户触发核对或重试时，读取只能确认当时可见值，不能当作旧请求已结束的证明，也不能用读到的值覆盖新编辑。

失败后保留待保存状态，但暂停该失败操作的自动提交；不得由定时器或待写队列立即重发，也不无限重试。

# 放入页面的代码

顺序固定：bridge、platform。按这个顺序复制 `assets/game-progress-bridge.js`、`assets/game-progress-platform.js`。下文与这两个文件一致。

## game-progress-bridge.js

```javascript
/**
 * 游戏进度 Bridge。只保留 callHost 与 sandbox 回包。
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

## game-progress-platform.js

```javascript
/**
 * 游戏进度的游戏入口。只暴露 saveGameProgress、getGameProgress。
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
        message: "进度能力暂不可用",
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

  function pickProgressPayload(progress) {
    if (progress == null) return {};
    if (typeof progress !== "object") return progress;
    if (
      Object.prototype.hasOwnProperty.call(progress, "game_payload") ||
      Object.prototype.hasOwnProperty.call(progress, "game_paload") ||
      Object.prototype.hasOwnProperty.call(progress, "payload")
    ) {
      return progress;
    }
    return { game_payload: progress };
  }

  function saveGameProgress(progress) {
    return callHost("saveGameProgress", pickProgressPayload(progress));
  }

  function getGameProgress() {
    return callHost("getGameProgress", {});
  }

  var api = global.LampsPlatform || {};
  api.saveGameProgress = saveGameProgress;
  api.getGameProgress = getGameProgress;
  if (!api.bridge) api.bridge = bridge;
  global.LampsPlatform = api;
})(typeof window !== "undefined" ? window : globalThis);
```
