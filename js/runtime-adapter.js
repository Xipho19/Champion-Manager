/** Shared runtime adapter: remote CloudBase or localStorage stub */
(function () {
  var cfg = window.__GAME_RUNTIME__ || {};
  var apiBase = String(cfg.apiBase || "").replace(/\/$/, "");
  var mode = cfg.mode === "stub" ? "stub" : "remote";
  var STORE_KEY = "__game_runtime_stub__:" + (cfg.slug || location.pathname);

  function stubStore() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }
  function stubSave(data) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function stubResponse(path, init) {
    var store = stubStore();
    var method = ((init && init.method) || "GET").toUpperCase();
    var body = null;
    try {
      body = init && init.body ? JSON.parse(init.body) : null;
    } catch (_) {
      body = init && init.body;
    }
    if (/rank|leaderboard|榜/i.test(path)) {
      return { ok: true, code: 0, data: store.ranks || [], message: "stub" };
    }
    if (/save|cloud|archive|存档/i.test(path) && method !== "GET") {
      store.save = body || store.save || {};
      stubSave(store);
      return { ok: true, code: 0, data: store.save, message: "stub-saved" };
    }
    if (/save|cloud|archive|存档|profile|user/i.test(path)) {
      return { ok: true, code: 0, data: store.save || {}, message: "stub" };
    }
    if (/market|quote|行情|price/i.test(path)) {
      return { ok: true, code: 0, data: store.market || [], message: "stub" };
    }
    return { ok: true, code: 0, data: null, message: "stub-empty", path: path };
  }

  async function api(path, init) {
    var p = String(path || "");
    if (mode === "stub") {
      return stubResponse(p, init);
    }
    if (!apiBase) throw new Error("runtime apiBase missing");
    var url = p.indexOf("http") === 0 ? p : apiBase + (p.charAt(0) === "/" ? p : "/" + p);
    var res = await fetch(url, Object.assign({ credentials: "include" }, init || {}));
    var ct = res.headers.get("content-type") || "";
    if (ct.indexOf("json") >= 0) return res.json();
    return res.text();
  }

  window.__GAME_RUNTIME_ADAPTER__ = {
    get mode() {
      return mode;
    },
    setMode: function (m) {
      mode = m === "stub" ? "stub" : "remote";
      cfg.mode = mode;
      window.__GAME_RUNTIME__ = cfg;
    },
    apiBase: apiBase,
    api: api,
    stubResponse: stubResponse,
  };

  // stub 模式：拦截指向 apiBase 的 fetch，保证断网可开 UI
  if (mode === "stub" && apiBase && typeof window.fetch === "function") {
    var rawFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : input && input.url;
      if (url && String(url).indexOf(apiBase) === 0) {
        var path = String(url).slice(apiBase.length) || "/";
        var data = stubResponse(path, init);
        return Promise.resolve(
          new Response(JSON.stringify(data), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return rawFetch(input, init);
    };
  }
})();
