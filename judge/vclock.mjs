// Virtual clock for the grading harness: an init script that runs before any page script and replaces the page's time sources
// (performance.now, Date.now / new Date(), requestAnimationFrame / cancelAnimationFrame, setTimeout / setInterval / clear*)
// with one clock that has two modes:
//   virtual (default): time stands still until the harness calls window.__vt.step(ms); step advances in fixed frames of 1/60 s,
//     firing due timers in order and then the rAF callbacks of that frame, so a page runs as fast as the CPU and GPU allow, with
//     deterministic 16.67 ms frames. Every few frames step yields to the browser's event loop (microtasks, compositing, GC).
//   real: the same callbacks are driven by the browser's own rAF and a 4 ms pump, and time flows with the wall clock
//     (continuing from the virtual time, never jumping back). Used only where real time is the thing measured.
// Nothing here knows the page: it works for any page that animates with rAF and reads time from performance.now or Date.
// Not virtualised: AudioContext.currentTime (audio keeps the real clock; pages that schedule sound with it do not hang),
// event.timeStamp, CSS animations and transitions, requestIdleCallback, Web Workers.
export const VCLOCK = (opts) => {
  if (window.__vt) return;
  const N = { raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), perf: performance.now.bind(performance), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window), ci: window.clearInterval.bind(window), date: Date, dnow: Date.now.bind(Date) };
  const FRAME = 1000 / (opts && opts.fps || 60), YIELD_EVERY = (opts && opts.yieldEvery) || 8;
  const epoch = N.dnow();
  let real = false, vNow = N.perf(), base = vNow, nBase = vNow, ids = 1, frames = 0, pumping = false;
  const now = () => (real ? base + (N.perf() - nBase) : vNow);
  const timers = new Map(); // id -> {due, fn, args, every}
  let rafQ = new Map();
  const runTimers = upto => {
    for (let guard = 0; guard < 100000; guard++) {
      let best = null; for (const [id, t] of timers) if (t.due <= upto && (!best || t.due < best[1].due || (t.due === best[1].due && id < best[0]))) best = [id, t];
      if (!best) return; const [id, t] = best;
      if (t.every != null) t.due += Math.max(t.every, 1); else timers.delete(id);
      try { typeof t.fn === 'function' ? t.fn(...t.args) : (0, eval)(String(t.fn)); } catch (e) { setTimeoutNative(() => { throw e; }); }
    }
  };
  const setTimeoutNative = f => N.st(f, 0);
  const runRaf = ts => { const q = rafQ; rafQ = new Map(); frames++; for (const cb of q.values()) { try { cb(ts); } catch (e) { setTimeoutNative(() => { throw e; }); } } };
  // real-mode drivers
  const pumpRaf = () => { if (!real) { pumping = false; return; } N.raf(() => { if (!real) { pumping = false; return; } runTimers(now()); runRaf(now()); pumpRaf(); }); };
  let pumpT = null;
  const setReal = on => {
    if (on === real) return; const t = now();
    if (on) { base = t; nBase = N.perf(); real = true; if (!pumping) { pumping = true; pumpRaf(); } pumpT = N.si(() => runTimers(now()), 4); }
    else { vNow = t; real = false; if (pumpT) N.ci(pumpT); pumpT = null; }
  };
  window.requestAnimationFrame = cb => { const id = ids++; rafQ.set(id, cb); return id; };
  window.cancelAnimationFrame = id => { rafQ.delete(id); };
  window.setTimeout = (fn, ms = 0, ...args) => { const id = ids++; timers.set(id, { due: now() + Math.max(0, +ms || 0), fn, args }); return id; };
  window.setInterval = (fn, ms = 0, ...args) => { const id = ids++; const e = Math.max(+ms || 0, 1); timers.set(id, { due: now() + e, fn, args, every: e }); return id; };
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  performance.now = () => now();
  const D = function (...a) { if (!(this instanceof D)) return new N.date(epoch + (now() - nBase0)).toString(); return a.length ? new N.date(...a) : new N.date(epoch + (now() - nBase0)); };
  const nBase0 = vNow;
  D.prototype = N.date.prototype; D.now = () => Math.floor(epoch + (now() - nBase0)); D.parse = N.date.parse; D.UTC = N.date.UTC;
  window.Date = D;
  // deterministic Math.random (mulberry32), so a virtual-time run repeats exactly
  if (opts && opts.seed != null) { let a = opts.seed >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  window.__vt = {
    get mode() { return real ? 'real' : 'virtual'; }, get now() { return now(); }, get frames() { return frames; }, frame: FRAME, native: N,
    real: on => setReal(!!on),
    // advance virtual time by ms in fixed frames; returns the frames run
    step: async ms => {
      if (real) return 0; const target = vNow + ms; let n = 0;
      while (vNow + FRAME <= target + 1e-6) {
        vNow += FRAME; runTimers(vNow); runRaf(vNow); n++;
        if (n % YIELD_EVERY === 0) await new Promise(r => N.st(r, 0)); else await null;
      }
      if (target > vNow) { vNow = target; runTimers(vNow); }
      await new Promise(r => N.st(r, 0));
      return n;
    },
  };
};
