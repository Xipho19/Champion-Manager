/**
 * 卡图加载超时保护：远程卡图超过 4 秒未完成时抛 error，
 * 复用游戏已有的重试与卡图加载失败降级逻辑。
 * 只处理已开始加载的卡图，跳过尚未触发的 lazy 图片。
 */
(function () {
  "use strict";
  var TIMEOUT_MS = 4000;
  var records = new WeakMap();

  function isCardArt(img) {
    return img && img.matches && img.matches(".card-art,.mini-card-art,.slot-card-art");
  }

  function check(img) {
    if (!isCardArt(img)) return;
    if (img.complete) {
      records.delete(img);
      return;
    }
    // 尚未开始加载的 lazy 图片不做超时处理，避免误判为失败
    if (!img.currentSrc && img.loading === "lazy") return;
    var src = img.currentSrc || img.src || "";
    if (!src) return;
    var record = records.get(img);
    if (!record || record.src !== src) {
      records.set(img, { src: src, at: Date.now() });
      return;
    }
    if (Date.now() - record.at < TIMEOUT_MS) return;
    records.delete(img);
    try {
      img.dispatchEvent(new Event("error"));
    } catch (_) {
      if (typeof img.onerror === "function") img.onerror();
    }
  }

  function scan(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var list = scope.querySelectorAll(".card-art,.mini-card-art,.slot-card-art");
    for (var i = 0; i < list.length; i++) check(list[i]);
    if (root && isCardArt(root)) check(root);
  }

  function boot() {
    scan(document);
    setInterval(function () { scan(document); }, 2000);
    if (typeof MutationObserver === "function") {
      new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes || [];
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (node && node.nodeType === 1) scan(node);
          }
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
