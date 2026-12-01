
/* ARENA_TIME_V59: foreground wall-clock presence; never changes gameplay. */
(function (root) {
  "use strict";
  function createArenaTimeTrackerV59(d) {
    let active = null, queue = [], sending = false, lastFlush = 0, nextRetry = 0, failures = 0, offset = 0;
    let wasVisible = false, lastWall = d.now(), lastMono = d.mono(), disposed = false, timer = null;
    const maxQueue = 120, heartbeatMs = 30000;
    const visible = () => Boolean(active && d.visible());
    function markClock() { lastWall = d.now(); lastMono = d.mono(); wasVisible = visible(); }
    function capture() {
      const wall = d.now(), mono = d.mono(), delta = mono - lastMono, wallDelta = wall - lastWall;
      if (active && active.owner !== d.owner()) { active = null; queue = []; markClock(); return; }
      // Do not infer foreground time across suspended timers, clock jumps or missing lifecycle events.
      if (active && wasVisible && delta > 0 && delta <= 5000 && wallDelta >= 0 && Math.abs(delta - wallDelta) < 1500) {
        const end = Math.floor(wall + offset), start = end - Math.floor(delta);
        if (end > start) {
          const prev = active.spans[active.spans.length - 1];
          if (prev && start <= prev[1] + 2 && end - prev[0] <= 60000) prev[1] = end;
          else active.spans.push([start, end]);
        }
      }
      lastWall = wall; lastMono = mono; wasVisible = visible();
    }
    function enqueue(reason, final) {
      if (!active) return;
      const spans = active.spans; active.spans = [];
      if (!spans.length && !(visible() && ["enter", "foreground", "pageshow", "clock-sync"].includes(reason))) return;
      // Keep a bounded in-memory recovery queue; no identity or tokens are sent in the payload.
      for (let i = 0; i < Math.max(1, spans.length); i += 60) {
        queue.push({ owner: active.owner, body: { sessionId: active.id, observedAt: Math.floor(d.now() + offset), spans: spans.slice(i, i + 60), final: Boolean(final), reason, clientVersion: "arena-time-v1-h5-v59" } });
      }
      if (queue.length > maxQueue) { queue.splice(0, queue.length - maxQueue); d.trace("queue-overflow"); }
      lastFlush = d.mono();
    }
    async function pump(force = false) {
      if (disposed || sending || !queue.length || (!force && d.mono() < nextRetry)) return;
      const item = queue[0];
      if (!item.owner || item.owner !== d.owner()) { queue.shift(); return; }
      sending = true;
      try {
        const response = await d.send(item.body);
        if (!response || response.accepted !== true) {
          if (response && response.error === "CLOCK_SKEW" && Number.isFinite(response.serverTime)) {
            offset = response.serverTime - d.now(); queue = []; if (active) active.spans = []; markClock();
            if (active) enqueue("clock-sync", false);
          }
          throw new Error("Presence was not acknowledged");
        }
        if (queue[0] === item) queue.shift();
        failures = 0; nextRetry = 0;
        if (Number.isFinite(response.serverTime) && Math.abs(response.serverTime - (d.now() + offset)) > 5000) {
          offset = response.serverTime - d.now(); markClock();
        }
      } catch (_) {
        failures += 1; nextRetry = d.mono() + Math.min(60000, 3000 * Math.pow(2, Math.min(failures - 1, 5)));
        d.trace("report-pending");
      } finally { sending = false; }
    }
    function tick() {
      if (disposed) return;
      capture();
      if (!active && d.isOpen && d.isOpen() && d.owner() && d.visible()) open();
      if (active && visible() && d.mono() - lastFlush >= heartbeatMs) enqueue("heartbeat", false);
      void pump();
      timer = d.setTimeout(tick, 1000);
    }
    function open() {
      if (disposed || active || !d.owner()) return;
      active = { id: d.id(), owner: d.owner(), spans: [] };
      markClock(); enqueue("enter", false); void pump(true);
    }
    function close(reason = "exit") {
      if (!active) return;
      capture(); enqueue(reason, true); active = null; markClock(); void pump(true);
    }
    function visibility() { capture(); if (active) enqueue(d.visible() ? "foreground" : "background", false); markClock(); void pump(true); }
    function pagehide() { capture(); if (active) enqueue("pagehide", false); wasVisible = false; void pump(true); }
    function pageshow() { markClock(); if (active && visible()) enqueue("pageshow", false); void pump(true); }
    timer = d.setTimeout(tick, 1000);
    return { open, close, visibility, pagehide, pageshow, inspect: () => ({ active: Boolean(active), pending: queue.length, failures }), dispose() { close(); disposed = true; d.clearTimeout(timer); } };
  }
  root.createArenaTimeTrackerV59 = createArenaTimeTrackerV59;
})(typeof window !== "undefined" ? window : globalThis);
/* END_ARENA_TIME_V59 */

  