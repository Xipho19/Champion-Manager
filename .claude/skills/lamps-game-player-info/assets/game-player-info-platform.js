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
