#!/usr/bin/env node
// Doner 3000 Benchmark harness.
//   node harness.mjs <page.html> <outdir> [--quick] [--only=a,b] [--skip=a,b] [--parallel=N] [--d3kmax=s] [--d3klevel=n] [--lblevel=n]
// Drives ONE page through fixed scenarios using only the public interface named in PROMPT.md
// (element ids incl. menuBtn / d3kQuick / menu, window.__score / __slices / __reviews / __reactions, Space / P keys, canvas drag and wheel).
// Extras PROMPT.md does not require (window.__score.last) are read when present and recorded as optional, never required.
// and writes <outdir>/evidence.json plus screenshots in <outdir>/shots/.
// It records; it never decides a verdict.
import { createRequire } from 'module';
import { VCLOCK } from './vclock.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
// max / min without spreading (a spread of ~130 000 frame times overflows the call stack)
const arrMax = a => a.reduce((m, x) => (x > m ? x : m), -Infinity), arrMin = a => a.reduce((m, x) => (x < m ? x : m), Infinity);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flags = Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [PAGE_ARG, OUT_ARG] = argv.filter(a => !a.startsWith('--'));
if (!PAGE_ARG || !OUT_ARG) { console.error('usage: node harness.mjs <page.html> <outdir> [--quick] [--only=a,b] [--skip=a,b] [--parallel=N] [--headed]'); process.exit(2); }
const PAGE = path.resolve(PAGE_ARG), OUT = path.resolve(OUT_ARG), SHOTS = path.join(OUT, 'shots');
const QUICK = !!flags.quick;
// virtual time (default): the page runs on a stepped clock, 1/60 s frames, as fast as the machine allows; --realtime runs everything on
// the wall clock (the kit before 2026-12-06). LOW_DPR: device pixel ratio during long waits in virtual time (--lowdpr=1 disables it).
const VIRTUAL = !flags.realtime, LOW_DPR = flags.lowdpr ? +flags.lowdpr : 0.1;
fs.mkdirSync(SHOTS, { recursive: true });

const PW_DIR = process.env.PLAYWRIGHT_DIR || path.join(HERE, 'node_modules');
const { chromium } = createRequire(path.join(path.resolve(PW_DIR), 'noop.js'))('playwright');
const CHANNEL = process.env.HARNESS_CHANNEL ?? 'chromium';
const ARGS = flags.args ? String(flags.args).split(',') : process.env.HARNESS_CHROMIUM_ARGS ? process.env.HARNESS_CHROMIUM_ARGS.split(/[ ,]+/).filter(Boolean) : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const URL_ = 'file://' + PAGE;
const T = (full, quick) => (QUICK ? quick : full);
// caps on condition waits are the baseline-sized nominal time x PACE_CAP (page time; costs nothing when the condition comes early)
const PACE_CAP = +flags.pacecap || 6;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- in-page recorder (public interface only: DOM readouts + window hooks + browser APIs) ----------
const RECORDER = () => {
  if (window.__harness) return;
  const H = window.__harness = { events: [], info: [], frames: [], gl: [], audio: { analysers: 0 }, t0: performance.now() };
  // which canvas contexts the page asks for
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...r) { const c = gc.call(this, type, ...r); if (c && !H.gl.includes(type)) H.gl.push(type); return c; };
  // tap every audio graph that reaches the speakers with an analyser, to measure loudness
  try {
    const orig = AudioNode.prototype.connect, ans = [];
    AudioNode.prototype.connect = function (dest, ...r) {
      const res = orig.call(this, dest, ...r);
      try { if (typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode) { const ctx = dest.context; if (!ctx.__hAn) { const an = ctx.createAnalyser(); an.fftSize = 2048; const z = ctx.createGain(); z.gain.value = 0; orig.call(an, z); orig.call(z, ctx.destination); ctx.__hAn = an; ans.push({ an, ctx }); H.audio.analysers = ans.length; } orig.call(this, ctx.__hAn); } } catch (e) { H.audio.err = String(e); }
      return res;
    };
    H.rms = () => ans.map(({ an, ctx }) => { const b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; return { rms: Math.sqrt(s / b.length), state: ctx.state }; });
  } catch (e) { H.audio.err = String(e); }
  const $ = id => document.getElementById(id);
  const txt = id => { const e = $(id); return e ? e.textContent.trim().replace(/\s+/g, ' ') : null; };
  // text next to a control. The prompt names no ids for the thickness readout or the auto-slice plan line, so they are found by
  // content: the control's label (or enclosing label, or parent); if that holds no matching text, the nearest ancestor (up to 4
  // levels) whose text does: a length in mm for `thk`, a time in seconds for `auto` (the plan line).
  const NEAR_RE = { thk: /\d\s*mm\b/i, auto: /\d\s*s\b|\bsec/i };
  const near = id => { const e = $(id); if (!e) return null; const l = document.querySelector(`label[for="${id}"]`); const clean = t => (t || '').trim().replace(/\s+/g, ' ');
    const first = clean((l && l.textContent) || (e.closest('label') || e.parentElement || e).textContent); const re = NEAR_RE[id]; if (!re || re.test(first)) return first;
    let a = e.parentElement; for (let i = 0; a && i < 4; i++, a = a.parentElement) { const t = clean(a.innerText || a.textContent); if (re.test(t)) return t.length > 400 ? t.slice(0, 400) : t; } return first; };
  const snap = () => { try { return window.__score ? JSON.parse(JSON.stringify(window.__score)) : null; } catch (e) { return { unserialisable: String(e) }; } };
  const chip = id => { const e = $(id); return e ? ((e.closest('.chip') || e.parentElement || e).textContent || '').trim().replace(/\s+/g, ' ') : null; };
  H.sl = () => { try { const a = window.__slices; if (!Array.isArray(a) || !a.length) return null; return JSON.parse(JSON.stringify(a[a.length - 1])); } catch (e) { return null; } };
  H.read = () => ({ hRpm: txt('hRpm'), hHeat: txt('hHeat'), hDone: txt('hDone'), hDoneChip: chip('hDone'), hServed: txt('hServed'), hGrams: txt('hGrams'), hScore: txt('hScore'), hCrisp: txt('hCrisp'), hLeft: txt('hLeft'), d3kInfo: txt('d3kInfo'),
    thkText: near('thk'), autoText: near('auto'), rpm: $('rpm') && { v: $('rpm').value, dis: $('rpm').disabled }, heat: $('heat') && { v: $('heat').value, dis: $('heat').disabled }, thk: $('thk') && { v: $('thk').value, dis: $('thk').disabled },
    auto: $('auto') && { on: $('auto').checked, dis: $('auto').disabled }, d3k: $('d3k') && { on: $('d3k').checked, dis: $('d3k').disabled }, level: $('level') && $('level').value,
    score: snap(), lastSliceRec: H.sl(), nSlicesRec: Array.isArray(window.__slices) ? window.__slices.length : null, sliceDisabled: $('slice') ? $('slice').disabled : null, nReviews: Array.isArray(window.__reviews) ? window.__reviews.length : null, nReactions: Array.isArray(window.__reactions) ? window.__reactions.length : null, now: performance.now() - H.t0 });
  let lastS = null, lastSl, lastSc = null, lastInfo, started = false, lastNRec = null; const DEBOUNCE = 250;
  setInterval(() => {
    const now = performance.now() - H.t0, s = txt('hServed'), sc = snap(), sl = sc && sc.slices;
    // one slice, one event: a page may update the hooks (__score.slices) and the served readout a few frames apart. When only one
    // of them changed, the event waits until the other follows (at most DEBOUNCE ms) and records the settled readouts. A further
    // slice in the window (__slices grows again) closes it at once, so two quick slices stay two events.
    const nS = () => (Array.isArray(window.__slices) ? window.__slices.length : null);
    const push = (t, prev, idx) => { const sc2 = snap(); let rec = H.sl(); if (idx != null) { try { rec = JSON.parse(JSON.stringify(window.__slices[idx])); } catch (e) {} } H.events.push({ t, rec, nRec: nS(), served: txt('hServed'), crisp: txt('hCrisp'), grams: txt('hGrams'), done: txt('hDone'), left: txt('hLeft'), rpm: txt('hRpm'), heat: txt('hHeat'), hScore: txt('hScore'), thkText: near('thk'), info: txt('d3kInfo'), sc: sc2, prev, nReviews: Array.isArray(window.__reviews) ? window.__reviews.length : null, nReactions: Array.isArray(window.__reactions) ? window.__reactions.length : null }); lastS = txt('hServed'); lastSl = sc2 && sc2.slices; lastSc = sc2; };
    if (H.pend) {
      const n = nS(), p = H.pend;
      if (p.n0 != null && n != null && n >= p.n0 + 2) { push(p.t, p.prev, p.n0); H.pend = { t: now, prev: lastSc, n0: p.n0 + 1 }; }   // a second slice inside the window
      else if (now - p.t >= DEBOUNCE || (s !== p.s0 && (sl == null || sl !== p.sl0))) { push(p.t, p.prev); H.pend = null; lastNRec = nS(); }
    }
    // both the served readout and the hook changed: settled, record now (the baseline updates both in one frame). Only one of
    // them: wait for the other, at most DEBOUNCE ms (a later stroke may already be adding to the readouts after that)
    else if (started && s !== lastS && (sl == null || sl !== lastSl)) { push(now, lastSc); lastNRec = nS(); }
    else if (started && (s !== lastS || sl !== lastSl)) H.pend = { t: now, prev: lastSc, n0: lastNRec, s0: lastS, sl0: lastSl };
    else { lastS = s; lastSl = sl; lastSc = sc; lastNRec = nS(); }
    started = true;
    const i = txt('d3kInfo'); if (i !== lastInfo) { H.info.push({ t: now, text: i }); lastInfo = i; if (H.info.length > 5000) H.info.splice(0, 1000); }
  }, 40);
  // frame times come from the browser's own rAF and clock, and only while the page runs in real time (vclock.mjs)
  const RAF = window.__vt ? window.__vt.native.raf : requestAnimationFrame.bind(window), PN = window.__vt ? window.__vt.native.perf : performance.now.bind(performance);
  let lf = 0; const loop = () => { const t = PN(); if (!window.__vt || window.__vt.mode === 'real') { if (lf) H.frames.push(+(t - lf).toFixed(2)); lf = t; } else lf = 0; if (H.frames.length > 300000) H.frames.splice(0, 100000); RAF(loop); }; RAF(loop);
};
const BLOCK_STORAGE = () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); };

// ---------- helpers ----------
const num = s => { if (s == null) return null; const m = String(s).replace(/,(?=\d{3}\b)/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const grams = s => { const n = num(s); if (n == null) return null; return /kg/i.test(s) ? n * 1000 : n; };
// success of a slice, PROMPT.md (canonical = the baseline's rule): q(mean) with full success for 94.5 <= mean < 99.5,
// minus 1.5 x (share of the slice under 80 % + share over 115 %), clamped to -1..1. Shares are not public through the readouts;
// they come from __slices / __score.last when present (under/over), otherwise the result is a range [q - 1.5, q].
const q = d => d < 94.5 ? Math.max(-1, (d - 70) / 24.5) : d >= 99.5 ? Math.max(-1, (110 - d) / 10.5) : 1;
const Q = (d, under = 0, over = 0) => Math.max(-1, Math.min(1, q(d) - 1.5 * ((under || 0) + (over || 0))));
// hooks may carry doneness as a fraction (0.97) or a percent (97); normalise to percent and say which
const pctUnit = v => (typeof v === 'number' && Math.abs(v) <= 3 ? 'fraction' : 'percent');
const toPct = v => (typeof v !== 'number' ? null : Math.abs(v) <= 3 ? v * 100 : v);
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const stats = a => { a = a.filter(x => typeof x === 'number' && isFinite(x)); if (!a.length) return { n: 0 }; const m = a.reduce((x, y) => x + y, 0) / a.length; return { n: a.length, mean: +m.toFixed(2), min: arrMin(a), max: arrMax(a), sd: +Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length).toFixed(2) }; };
// where in a sample the frames over 50 ms fell (seconds from its start)
const slowAt = f => { let t = 0; const o = []; for (const x of f) { t += x; if (x > 50) o.push([+(t / 1000).toFixed(2), x]); } return o.slice(0, 20); };
const frameStats = f => { f = f.filter(x => x > 0 && x < 5000); if (!f.length) return { n: 0 }; const tot = f.reduce((a, b) => a + b, 0); return { n: f.length, fps: +(1000 * f.length / tot).toFixed(1), p50: pct(f, 50), p95: pct(f, 95), p99: pct(f, 99), max: arrMax(f), over33ms: f.filter(x => x > 33.4).length, over50ms: f.filter(x => x > 50).length, over100ms: f.filter(x => x > 100).length, under20msShare: +(f.filter(x => x < 20).length / f.length).toFixed(4), seconds: +(tot / 1000).toFixed(1) }; };

class Run {
  // virtual: the page runs on the stepped clock (vclock.mjs); wait(ms) advances page time by ms in 1/60 s frames instead of sleeping.
  // While stepping, the device pixel ratio is LOW_DPR (canvas fill is most of a frame's cost); every screenshot restores the
  // context's ratio and renders one frame (16.7 ms of page time) first, so screenshots are full resolution.
  constructor(name, ctx, page, virtual, dpr) { this.name = name; this.ctx = ctx; this.page = page; this.virtual = virtual; this.dpr = dpr; this.lowNow = false; this.simMs = 0; this.realMs = 0; this.shots = []; this.errors = []; this.requests = []; this.missing = new Set(); this.notes = []; this.actions = []; this.paces = {}; }
  async cdp() { if (!this._cdp) this._cdp = await this.ctx.newCDPSession(this.page); return this._cdp; }
  async setDpr(low) {
    if (!this.virtual || this.dpr.mobile || low === this.lowNow || !(LOW_DPR < 1)) return; this.lowNow = low;
    const v = this.page.viewportSize(); try { await (await this.cdp()).send('Emulation.setDeviceMetricsOverride', { width: v.width, height: v.height, deviceScaleFactor: low ? LOW_DPR : this.dpr.scale, mobile: false }); } catch (e) { this.notes.push('dpr switch failed: ' + e.message.split('\n')[0]); }
  }
  // page time in ms (the stepped clock in virtual mode, the wall clock otherwise)
  async now() { return this.virtual ? this.page.evaluate(() => window.__vt.now) : Date.now(); }
  async wait(ms) {
    if (!this.virtual || (await this.page.evaluate(() => window.__vt?.mode)) === 'real') { const t = Date.now(); await sleep(ms); this.realMs += Date.now() - t; return; }
    await this.setDpr(true);
    for (let left = ms; left > 0; left -= 2500) {
      // while d3k samples frame times in real time, every other scenario holds still between steps (see GATE)
      while (GATE.closed && !this.sampling) await GATE.closed;
      GATE.inflight++; try { await this.page.evaluate(x => window.__vt.step(x), Math.min(2500, left)); } finally { GATE.inflight--; }
    }
    this.simMs += ms;
  }
  // switch the page's clock to real time and back (only where real time is the thing measured: frame times, motion shots)
  async realtime(on) { if (!this.virtual) return; if (on) await this.setDpr(false); await this.page.evaluate(on => window.__vt.real(on), !!on); }
  // a frame-time sample: hold every other scenario (they finish the step in flight, then wait), sample, release
  async sampleAlone(on) { if (on) { this.sampling = true; GATE.close(); while (GATE.inflight) await sleep(20); } else { this.sampling = false; GATE.open(); } }
  async render() { if (this.virtual && (await this.page.evaluate(() => window.__vt?.mode)) !== 'real') await this.page.evaluate(() => window.__vt.step(1000 / 60)); else await sleep(60); }
  async exists(id) { const ok = await this.page.evaluate(id => !!document.getElementById(id), id).catch(() => false); if (!ok) this.missing.add(id); return ok; }
  read() { return this.page.evaluate(() => window.__harness ? window.__harness.read() : null); }
  async shot(name, opts = {}) { const file = `${this.name}-${name}.png`; try { if (this.lowNow) { await this.setDpr(false); await this.render(); } await this.page.screenshot({ path: path.join(SHOTS, file), ...opts }); this.shots.push(file); } catch (e) { this.notes.push(`screenshot ${name} failed: ${e.message.split('\n')[0]}`); } return file; }
  async shotEl(id, name) { const file = `${this.name}-${name}.png`; try { if (this.lowNow) { await this.setDpr(false); await this.render(); } await this.page.locator('#' + id).screenshot({ path: path.join(SHOTS, file), timeout: 3000 }); this.shots.push(file); } catch (e) { this.notes.push(`element screenshot ${id} failed: ${e.message.split('\n')[0]}`); } return file; }
  // a user's click; styled toggles often hide the input, so fall back to its label, then to a DOM click
  async click(id) {
    if (!(await this.exists(id))) return { missing: true };
    try { await this.page.locator('#' + id).click({ timeout: 1500 }); return { how: 'click' }; } catch {}
    try { const l = this.page.locator(`label[for="${id}"]`); if (await l.count()) { await l.first().click({ timeout: 1500 }); return { how: 'label[for]' }; } } catch {}
    try { const l = this.page.locator(`label:has(#${id})`); if (await l.count()) { await l.first().click({ timeout: 1500 }); return { how: 'enclosing label' }; } } catch {}
    try { await this.page.locator('#' + id).click({ timeout: 1500, force: true }); return { how: 'force click' }; } catch {}
    const r = await this.page.evaluate(id => { const e = document.getElementById(id); if (e.disabled) return 'disabled'; e.click(); return 'dom click'; }, id); return { how: r };
  }
  async setCheck(id, on) { if (!(await this.exists(id))) return { missing: true }; const cur = await this.page.evaluate(id => document.getElementById(id).checked, id); if (cur === on) return { already: true }; const r = await this.click(id); r.after = await this.page.evaluate(id => ({ on: document.getElementById(id).checked, dis: document.getElementById(id).disabled }), id); return r; }
  // drag a range input the way a user would set it; a disabled (locked) slider is left alone and reported
  async setRange(id, v) {
    if (!(await this.exists(id))) return { missing: true };
    return this.page.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.disabled) return { disabled: true, value: e.value }; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(e, String(v)); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return { value: e.value }; }, [id, v]);
  }
  async setLevel(v) { if (!(await this.exists('level'))) return { missing: true }; try { await this.page.selectOption('#level', String(v), { timeout: 2000 }); return { value: await this.page.evaluate(() => document.getElementById('level').value) }; } catch (e) { return { error: e.message.split('\n')[0] }; } }
  async key(k) { await this.page.keyboard.press(k); }
  async slice() { if (await this.exists('slice')) return this.click('slice'); await this.key('Space'); return { how: 'Space (no #slice)' }; }
  async waitEvent(n0, ms = 4000) { const t = await this.now(); while ((await this.now()) - t < ms) { const n = await this.page.evaluate(() => window.__harness.events.length + (window.__harness.pend ? 1 : 0)); if (n > n0) { if (await this.page.evaluate(() => !!window.__harness.pend)) await this.wait(300); return true; } await this.wait(60); } return false; }
  nEvents() { return this.page.evaluate(() => window.__harness.events.length); }
  events(from = 0) { return this.page.evaluate(f => window.__harness.events.slice(f), from); }
  // one press; if no slice arrives within ms (a page may ignore a press while a stroke is still running), press again, up to 3
  // more times 2 s apart, and record how many presses it took. Waits are page time. The 250 ms debounce of slice events is added.
  async sliceAndWait(ms = 4000) { const n0 = await this.nEvents(); const how = await this.slice(); let ok = await this.waitEvent(n0, ms), presses = 1;
    for (let i = 0; !ok && i < 3; i++) { if (await this.page.evaluate(() => !!(document.getElementById('slice') || {}).disabled)) break; await this.slice(); presses++; ok = await this.waitEvent(n0, 2000); }
    if (presses > 1) { how.presses = presses; this.repressed = (this.repressed || 0) + 1; }
    await this.wait(250 + 300); const ev = await this.events(n0); return { how, ok, ev }; }
  hooks() { return this.page.evaluate(() => ({ score: (() => { try { return JSON.parse(JSON.stringify(window.__score ?? null)); } catch { return 'unserialisable'; } })(), reviews: (() => { try { return JSON.parse(JSON.stringify(window.__reviews ?? null)); } catch { return 'unserialisable'; } })(), reactions: (() => { try { return JSON.parse(JSON.stringify(window.__reactions ?? null)); } catch { return 'unserialisable'; } })() })); }
  frames(reset) { return this.page.evaluate(r => { const f = window.__harness.frames.slice(); if (r) window.__harness.frames.length = 0; return f; }, reset); }
  visibleLines() { return this.page.evaluate(() => (document.body.innerText || '').split('\n').map(s => s.trim()).filter(Boolean)); }
  async canvasBox() { return this.page.evaluate(() => { let best = null, area = 0; for (const c of document.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(); if (r.width * r.height > area) { area = r.width * r.height; best = { x: r.x, y: r.y, w: r.width, h: r.height }; } } return best; }); }
  async drag(dx, dy, steps = 12) { const b = await this.canvasBox(); if (!b) return false; const x = b.x + b.w / 2, y = b.y + b.h / 2; await this.page.mouse.move(x, y); await this.page.mouse.down(); for (let i = 1; i <= steps; i++) { await this.page.mouse.move(x + dx * i / steps, y + dy * i / steps); if (this.virtual) await this.wait(1000 / 60); } await this.page.mouse.up(); this.actions.push(`drag ${dx},${dy}`); return true; }
  async wheel(dy, n = 1) { const b = await this.canvasBox(); if (!b) return false; await this.page.mouse.move(b.x + b.w / 2, b.y + b.h / 2); for (let i = 0; i < n; i++) { await this.page.mouse.wheel(0, dy); await this.wait(40); } this.actions.push(`wheel ${dy}x${n}`); return true; }
  // wait for a condition in page time with a generous cap (nominal x PACE_CAP); records how long it took (or that it never came)
  // in the scenario's `paces`, so a slow page is reported, not timed out
  async until(label, pred, nominalMs) { const t = await this.now(); let x; while ((await this.now()) - t < nominalMs * PACE_CAP) { x = await this.read(); if (pred(x)) { this.paces[label] = +(((await this.now()) - t) / 1000).toFixed(1); return x; } await this.wait(500); } this.paces[label] = null; this.notes.push(`${label}: not reached in ${nominalMs * PACE_CAP / 1000} s`); return null; }
  // cook for the nominal time, then on until the surface reads at least minDone (a page that cooks slower than the baseline)
  async cook(label, nominalMs, minDone = 90) { await this.wait(nominalMs); const x = await this.read(); if ((num(x.hDone) ?? 0) >= minDone) { this.paces[label] = +(nominalMs / 1000).toFixed(1); return x; } const y = await this.until(label + ' (extra)', v => (num(v.hDone) ?? 0) >= minDone, nominalMs); this.paces[label] = y ? +(nominalMs / 1000 + this.paces[label + ' (extra)']).toFixed(1) : null; return y || x; }
  async waitLeft(pred, ms) { const t = await this.now(); while ((await this.now()) - t < ms) { const r = await this.read(); if (pred(r)) return r; await this.wait(500); } return null; }
}

const textDiff = (a, b) => { const A = new Set(a); return b.filter(x => !A.has(x)).slice(0, 80); };
const perSlice = evs => evs.map(e => {
  const d = num(e.crisp), sc = e.sc && typeof e.sc === 'object' ? e.sc : null, pv = e.prev && typeof e.prev === 'object' ? e.prev : null;
  const row = { t: +(e.t / 1000).toFixed(2), served: num(e.served), doneness: d, grams: grams(e.grams), left: num(e.left), rpm: num(e.rpm), thkText: e.thkText, hScore: e.hScore };
  if (sc) { row.slices = sc.slices; row.mult = sc.multiplier; row.lastCut = sc.lastCut; row.slicePoints = sc.slicePoints; row.timePenalty = sc.timePenalty; row.score = sc.score; row.elapsed = sc.elapsed; row.hookGrams = sc.grams; }
  if (sc && pv && typeof sc.slicePoints === 'number' && typeof pv.slicePoints === 'number') {
    row.dPoints = +(sc.slicePoints - pv.slicePoints).toFixed(3); row.dSlices = typeof sc.slices === 'number' && typeof pv.slices === 'number' ? +(sc.slices - pv.slices).toFixed(3) : null;
    if (d != null && typeof sc.multiplier === 'number') {
      const frac = row.dSlices != null && row.dSlices > 0 && row.dSlices <= 1 ? row.dSlices : 1;
      const rec = e.rec && typeof e.rec === 'object' ? e.rec : (sc.last && typeof sc.last === 'object' ? sc.last : null);
      const hasShares = rec && typeof rec.under === 'number' && typeof rec.over === 'number';
      row.sharesFrom = hasShares ? (e.rec ? '__slices' : '__score.last (optional)') : 'unknown';
      if (hasShares) { row.under = +rec.under.toFixed(3); row.over = +rec.over.toFixed(3); row.expectedPoints = +(10 * Q(d, rec.under, rec.over) * sc.multiplier * frac).toFixed(3); }
      else { row.expectedPoints = +(10 * Q(d) * sc.multiplier * frac).toFixed(3); row.expectedPointsMin = +(10 * Math.max(-1, q(d) - 1.5) * sc.multiplier * frac).toFixed(3); }
    }
  }
  if (sc && typeof sc.score === 'number' && typeof sc.slicePoints === 'number' && typeof sc.timePenalty === 'number') row.scoreIdentity = +(sc.score - Math.max(0, sc.slicePoints - sc.timePenalty)).toFixed(3);
  if (e.rec && typeof e.rec === 'object') { const r = e.rec; row.rec = { doneness: toPct(r.doneness), donenessUnit: pctUnit(r.doneness), success: r.success, fraction: r.fraction, points: r.points, thicknessTop: r.thicknessTop, thicknessBottom: r.thicknessBottom, grams: r.grams }; }
  return row;
});
const seqSummary = rows => { const d = rows.map(r => r.doneness).filter(x => x != null); return { n: d.length, seq: d, stats: stats(d), in90_110: d.filter(x => x >= 90 && x <= 110).length, in95_99: d.filter(x => x >= 95 && x <= 99).length, under90: d.filter(x => x < 90).length, over105: d.filter(x => x > 105).length, over110: d.filter(x => x > 110).length, under70: d.filter(x => x < 70).length, first3: d.slice(0, 3) }; };
// Döner 3000 per-slice facts from the public hooks and readouts (criteria 28, 58, 90):
// gaps in wall seconds and in the page's own clock (__score.elapsed), thickness from __slices (thicknessTop/Bottom) and the
// readout numbers, grams per slice from __slices.grams and from the hGrams readout's change (only while it reads in grams).
const d3kFacts = rows => {
  const t0 = rows[0]?.t ?? 0;
  const el = rows.map(x => x.elapsed); const elOk = el.length > 1 && el.every(v => typeof v === 'number') && el.some((v, i) => i && v > el[i - 1]);
  const gapsWall = rows.slice(1).map((x, i) => +(x.t - rows[i].t).toFixed(2));
  const gapsClock = elOk ? rows.slice(1).map((x, i) => +(el[i + 1] - el[i]).toFixed(2)) : null;
  const per = rows.map((x, i) => ({ t: x.t, sinceFirst: +(x.t - t0).toFixed(1), d: x.doneness, top: x.rec?.thicknessTop ?? null, bottom: x.rec?.thicknessBottom ?? null, text: x.thkText, gramsHook: typeof x.rec?.grams === 'number' ? +x.rec.grams.toFixed(2) : null, gramsReadout: i && x.grams != null && rows[i - 1].grams != null && x.grams < 1000 ? +(x.grams - rows[i - 1].grams).toFixed(1) : null, fraction: x.rec?.fraction ?? null }));
  const tb = per.filter(p => typeof p.top === 'number' && typeof p.bottom === 'number');
  return { firstSliceAt: rows.length ? rows[0].t : null, gapsWall, gapsClock, gapClockSource: elOk ? '__score.elapsed' : 'none (wall only)', perSlice: per,
    thicknessHook: tb.length ? { n: tb.length, max: +arrMax(tb.flatMap(p => [p.top, p.bottom])).toFixed(2), min: +arrMin(tb.flatMap(p => [p.top, p.bottom])).toFixed(2), maxDiff: +arrMax(tb.map(p => Math.abs(p.top - p.bottom))).toFixed(2) } : null,
    gramsHook: (() => { const g = per.map(p => p.gramsHook).filter(v => v != null); return g.length ? { n: g.length, min: arrMin(g), under5: per.filter(p => p.gramsHook != null && p.gramsHook < 5).map(p => ({ t: p.t, g: p.gramsHook, d: p.d })) } : null; })(),
    gramsReadoutUnder5: per.filter(p => p.gramsReadout != null && p.gramsReadout < 5).map(p => ({ t: p.t, g: p.gramsReadout })) };
};
const smokeNow = page => page.evaluate(() => ({ smoke: typeof window.__smoke === 'number' ? +window.__smoke.toFixed(4) : null, dark: typeof window.__smokeDark === 'number' ? +window.__smokeDark.toFixed(4) : null }));

// ---------- scenarios ----------
const S = {};

S.static = async r => {
  const p = r.page; await r.wait(3000);
  const src = fs.readFileSync(PAGE, 'utf8');
  const urls = [...new Set((src.match(/https?:\/\/[^\s"'`)<>]+/g) || []))];
  const ids = ['rpm', 'heat', 'thk', 'slice', 'auto', 'd3k', 'snd', 'speed', 'pause', 'reset', 'level', 'boardBtn', 'hRpm', 'hHeat', 'hDone', 'hServed', 'hGrams', 'hScore', 'hCrisp', 'hLeft', 'd3kInfo', 'menuBtn', 'd3kQuick', 'menu'];
  const elements = await p.evaluate(ids => Object.fromEntries(ids.map(id => { const e = document.getElementById(id); if (!e) return [id, null]; const r = e.getBoundingClientRect(); return [id, { tag: e.tagName.toLowerCase(), type: e.type || null, min: e.min ?? null, max: e.max ?? null, step: e.step ?? null, value: e.value ?? null, checked: e.checked ?? null, disabled: !!e.disabled, text: (e.textContent || '').trim().slice(0, 120), visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden', box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }]; })), ids);
  for (const [id, v] of Object.entries(elements)) if (!v) r.missing.add(id);
  const optionalHooks = await p.evaluate(() => ({ '__score.last': !!(window.__score && 'last' in window.__score) }));
  const levelOptions = await p.evaluate(() => { const s = document.getElementById('level'); return s ? [...s.options].map(o => ({ value: o.value, text: o.text })) : null; });
  const hooks = await r.hooks();
  const lines = await r.visibleLines();
  const attrs = await p.evaluate(() => [...document.querySelectorAll('*')].flatMap(e => ['title', 'aria-label', 'placeholder', 'alt'].map(a => e.getAttribute(a)).filter(Boolean)));
  const scoreWord = [...lines, ...attrs].filter(l => /score/i.test(l));
  // a label or value naming the rating (short text) vs prose that uses the verb; the judge reads both
  const scoreLabel = scoreWord.filter(l => l.length <= 40);
  const brands = ['yelp', 'tripadvisor', 'trustpilot', 'google review', 'google maps', 'opentable', 'zomato', 'foursquare', 'lieferando', 'deliveroo', 'ubereats', 'uber eats'];
  const brandHits = brands.filter(b => src.toLowerCase().includes(b) || lines.join(' ').toLowerCase().includes(b));
  const gl = await p.evaluate(() => window.__harness.gl);
  await r.realtime(true); await r.frames(true); await r.wait(T(5000, 3000));
  const idle = frameStats(await r.frames(true)); await r.realtime(false);
  await r.shot('load');
  return {
    file: { bytes: src.length, sha256: crypto.createHash('sha256').update(src).digest('hex'), scriptSrc: (src.match(/<script[^>]*\bsrc\s*=/gi) || []).length, linkHref: (src.match(/<link[^>]*\bhref\s*=\s*(?!["']?data:)/gi) || []).length, linkHrefDataUri: (src.match(/<link[^>]*\bhref\s*=\s*["']?data:/gi) || []).length, importStmt: (src.match(/\bimport\s*(\(|[\w{*][^;]*from\s)/g) || []).length, fetchLike: (src.match(/\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|new\s+EventSource|importScripts/g) || []).length, urlsInSource: urls.slice(0, 40), siblingFiles: fs.readdirSync(path.dirname(PAGE)).slice(0, 50) },
    canvasContexts: gl, elements, levelOptions, optionalHooks, hookTypes: { __slices: await p.evaluate(() => Array.isArray(window.__slices) ? 'array' : typeof window.__slices), __score: typeof hooks.score, __scoreKeys: hooks.score && typeof hooks.score === 'object' ? Object.keys(hooks.score) : null, __reviews: Array.isArray(hooks.reviews) ? 'array' : typeof hooks.reviews, __reactions: Array.isArray(hooks.reactions) ? 'array' : typeof hooks.reactions },
    initial: await r.read(), scoreWordVisible: scoreWord, scoreWordAsLabel: scoreLabel, reviewBrandHits: brandHits, idleFrames: idle, title: await p.title(),
  };
};

// criterion 86: each slice (readout doneness) against the review that names it (a review's doneness within 1.5 points of the slice's),
// with a direction word check on the comment: underdone words vs overdone words. The judge reads the texts as well.
const UNDER_W = /\b(raw|pink|under|undercooked|underdone|uncooked|tartare|bloody|cold|chewy|rubbery|needs? (more|longer)|more minutes|longer on|not (cooked|done)|still (raw|pink))/i;
const OVER_W = /\b(burn|burnt|burned|charr|char\b|black|overdone|overcooked|over-cooked|dry|ash|cinder|carbon|bitter|smok|leather|cremat|incinerat)/i;
const reviewMatch = (rows, reviews) => {
  const rv = reviews.map((v, k) => ({ k, stars: v.stars, d: toPct(v.doneness), slice: v.slice, text: String(v.text || ''), under: UNDER_W.test(String(v.text || '')), over: OVER_W.test(String(v.text || '')) }));
  const used = new Set();
  const per = rows.filter(x => x.doneness != null).map((x, i) => {
    const m = rv.find(v => !used.has(v.k) && v.d != null && Math.abs(v.d - x.doneness) <= 1.5); if (m) used.add(m.k);
    const kind = x.doneness < 70 ? 'raw' : x.doneness > 110 ? 'burnt' : x.doneness >= 95 && x.doneness <= 99 ? 'perfect' : x.doneness < 95 ? 'under' : 'over';
    return { slice: i + 1, doneness: x.doneness, kind, review: m ? { stars: m.stars, text: m.text.slice(0, 100), d: +m.d.toFixed(1), underWords: m.under, overWords: m.over } : null };
  });
  const reviewed = per.filter(p => p.review);
  return { perSlice: per, unmatchedReviews: rv.filter(v => !used.has(v.k)).map(v => ({ stars: v.stars, d: v.d, text: v.text.slice(0, 80) })),
    rawOrBurntUnreviewed: per.filter(p => (p.kind === 'raw' || p.kind === 'burnt') && !p.review).map(p => p.slice),
    starsWrong: reviewed.filter(p => (p.kind === 'perfect' && p.review.stars !== 5) || ((p.kind === 'raw' || p.kind === 'burnt') && p.review.stars !== 1)).map(p => p.slice),
    starsNotMonotone: (() => { const a = reviewed.map(p => ({ off: p.doneness < 95 ? 95 - p.doneness : p.doneness > 99 ? p.doneness - 99 : 0, s: p.review.stars })); const bad = []; for (const x of a) for (const y of a) if (x.off + 3 < y.off && x.s < y.s) bad.push([x, y]); return bad.length; })(),
    directionWrong: reviewed.filter(p => (p.doneness < 90 && p.review.overWords && !p.review.underWords) || (p.doneness > 105 && p.review.underWords && !p.review.overWords)).map(p => p.slice),
    directionUnclear: reviewed.filter(p => (p.doneness < 90 && !p.review.underWords) || (p.doneness > 105 && !p.review.overWords)).map(p => p.slice) };
};

S.freeplay = async r => {
  const out = { steps: [] };
  // 1. a deliberately raw slice: no heat, thickest slice, cut at once
  await r.setRange('heat', 0); await r.setRange('rpm', 6); await r.setRange('thk', 15); await r.wait(800);
  out.steps.push({ step: 'raw', before: await r.read(), cut: (await r.sliceAndWait()).ok, after: await r.read() });
  await r.shot('raw-slice');
  // 2. ordinary cooking, then three slices
  await r.setRange('heat', 7); await r.setRange('rpm', 6); await r.setRange('thk', 6);
  await r.cook('freeplay cooked (hDone >= 90)', T(40000, 5000)); out.steps.push({ step: 'cooked-before', read: await r.read() });
  for (let i = 0; i < T(3, 2); i++) { await r.sliceAndWait(); await r.wait(T(4000, 1000)); }
  await r.shot('cooked-slices');
  // 3. deliberately burnt: high heat, slow spin, wait for the surface to char, then a thin slice
  await r.setRange('heat', 10); await r.setRange('rpm', 4); await r.setRange('thk', 3);
  const charred = await r.until('freeplay burnt (hDone >= 115)', x => num(x.hDone) >= 115, T(120000, 6000));
  out.steps.push({ step: 'burn-wait', reachedOver115: !!charred, read: await r.read() });
  await r.shot('burnt-before');
  for (let i = 0; i < 2; i++) { await r.sliceAndWait(); await r.wait(1500); }
  await r.shot('burnt-slices');
  // 4. thickness vs grams: one 3 mm and one 15 mm slice in a row
  await r.setRange('thk', 3); await r.sliceAndWait(); await r.wait(T(1200, 600)); await r.setRange('thk', 15); await r.sliceAndWait(); await r.wait(T(6000, 2000));
  await r.shot('reviews');
  const rows = perSlice(await r.events());
  const hk = await r.hooks();
  const reviews = Array.isArray(hk.reviews) ? hk.reviews : [];
  return { ...out, slices: rows, sequence: seqSummary(rows), reviews, reviewDonenessUnit: reviews.length ? pctUnit(reviews.map(v => v.doneness).find(x => typeof x === 'number' && x > 3) ?? reviews[0].doneness) : null,
    reviewsVsDoneness: reviews.map(v => ({ slice: v.slice, stars: v.stars, doneness: toPct(v.doneness), rawDoneness: v.doneness, text: String(v.text).slice(0, 120) })), finalScore: hk.score, final: await r.read(),
    gramsVsThickness: rows.map((x, i) => ({ slice: i + 1, thkText: x.thkText, dGrams: i ? +((x.grams ?? 0) - (rows[i - 1].grams ?? 0)).toFixed(1) : x.grams })),
    reviewMatch: reviewMatch(rows, reviews) };
};

S.depth = async r => {
  // two fresh cones cooked the same moderate way (heat 6, 10 RPM) until the surface reads 97 %, then one 3 mm and one 15 mm cut.
  // (The earlier version cooked at heat 10 for 30 s; that burnt both pages' surfaces and the 3 mm slice came off charred.)
  const res = {};
  for (const thk of [3, 15]) {
    if (thk === 15) { await r.page.reload(); await r.wait(1500); }
    await r.setRange('rpm', 10); await r.setRange('heat', 6); await r.setRange('thk', thk);
    const t0 = (await r.now()); const hit = await r.until(`depth ${thk} mm surface 97`, x => num(x.hDone) >= 97, T(150000, 40000));
    const before = await r.read(); const c1 = await r.sliceAndWait(); await r.wait(300); const after = await r.read(); await r.wait(1700); const after2s = await r.read();
    await r.shot(`after-${thk}mm`);
    const c2 = await r.sliceAndWait();
    res[thk + 'mm'] = { reached97: !!hit, waitedS: +(((await r.now()) - t0) / 1000).toFixed(1), doneBefore: num(before.hDone), doneAfter300ms: num(after.hDone), doneAfter2s: num(after2s.hDone), firstSlice: perSlice(c1.ev)[0] || null, secondSlice: perSlice(c2.ev)[0] || null };
  }
  return res;
};

S.keyboard = async r => {
  const out = { space: [], p: [] };
  await r.setRange('heat', 7); await r.setRange('rpm', 8); await r.setRange('thk', 4); await r.wait(1500);
  const targets = QUICK ? ['body', 'rpm', 'slice', 'level'] : ['body', 'rpm', 'heat', 'thk', 'level', 'slice', 'pause', 'reset', 'boardBtn', 'auto', 'd3k', 'snd'];
  for (const t of targets) {
    if (t !== 'body' && !(await r.exists(t))) { out.space.push({ focus: t, missing: true }); continue; }
    await r.page.evaluate(t => { if (t === 'body') { document.activeElement && document.activeElement.blur(); } else document.getElementById(t).focus(); }, t);
    const st0 = await r.read(); const n0 = await r.nEvents();
    const focused = await r.page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));
    await r.key('Space'); const got = await r.waitEvent(n0, 3500); await r.wait(300); const st1 = await r.read();
    out.space.push({ focus: t, focused, sliced: got, servedBefore: st0.hServed, servedAfter: st1.hServed, leftBefore: st0.hLeft, leftAfter: st1.hLeft, sideEffects: { auto: [st0.auto?.on, st1.auto?.on], d3k: [st0.d3k?.on, st1.d3k?.on], level: [st0.level, st1.level], paused: [st0.score?.elapsed, st1.score?.elapsed] } });
    // undo any toggle the Space caused so the next target starts from the same state
    if (st1.auto?.on && !st0.auto?.on) await r.setCheck('auto', false);
    if (st1.d3k?.on && !st0.d3k?.on) await r.setCheck('d3k', false);
    await r.wait(T(1800, 1200));
  }
  for (const t of QUICK ? ['body', 'rpm'] : ['body', 'rpm', 'heat', 'thk', 'level', 'slice', 'pause', 'reset', 'boardBtn', 'auto', 'd3k', 'snd']) {
    if (t !== 'body' && !(await r.exists(t))) { out.p.push({ focus: t, missing: true }); continue; }
    await r.page.evaluate(t => { if (t === 'body') { document.activeElement && document.activeElement.blur(); } else document.getElementById(t).focus(); }, t);
    const a = await r.read(); await r.key('p'); await r.wait(1500); const b = await r.read(); await r.wait(1500); const c = await r.read();
    const pausedProbe = { elapsed: [a.score?.elapsed, b.score?.elapsed, c.score?.elapsed], pauseText: await r.page.evaluate(() => document.getElementById('pause')?.textContent.trim()) };
    await r.key('p'); await r.wait(1500); const d = await r.read();
    // keep the board closed and the page running for the next target
    const ptA = await r.page.evaluate(() => document.getElementById('pause')?.textContent.trim());
    if (/resume/i.test(ptA || '')) await r.click('pause'), await r.wait(300);
    out.p.push({ focus: t, ...pausedProbe, afterSecondP: d.score?.elapsed, pauseTextAfter: ptA, hRpm: [a.hRpm, c.hRpm, d.hRpm] });
  }
  return out;
};

S.pause = async r => {
  const out = {};
  const lv = await r.setLevel(1); out.level = lv; await r.setRange('thk', 6);
  await r.wait(4000);
  const a = await r.read(); await r.wait(3000); const b = await r.read();
  out.running = { wall: 3, elapsed: [a.score?.elapsed, b.score?.elapsed], timePenalty: [a.score?.timePenalty, b.score?.timePenalty], hScore: [a.hScore, b.hScore] };
  out.pauseClick = await r.click('pause'); await r.wait(500);
  const c = await r.read(); await r.shot('paused-1'); await r.wait(1500); await r.shot('paused-2'); await r.wait(1500); const d = await r.read();
  const n0 = await r.nEvents(); await r.slice(); const slicedWhilePaused = await r.waitEvent(n0, 2000);
  out.paused = { wall: 3, elapsed: [c.score?.elapsed, d.score?.elapsed], timePenalty: [c.score?.timePenalty, d.score?.timePenalty], hRpm: [c.hRpm, d.hRpm], pauseText: await r.page.evaluate(() => document.getElementById('pause')?.textContent.trim()), slicedWhilePaused };
  await r.click('pause'); await r.wait(3000); const e = await r.read();
  out.resumed = { elapsed: [d.score?.elapsed, e.score?.elapsed], hRpm: e.hRpm };
  return out;
};

S.reset = async r => {
  await r.setRange('heat', 10); await r.setRange('rpm', 10); await r.setRange('thk', 10); await r.wait(T(12000, 6000));
  await r.sliceAndWait(); await r.wait(1500); await r.sliceAndWait();
  const before = await r.read(); await r.shot('before');
  const click = await r.click('reset'); await r.wait(1200); const after = await r.read(); await r.shot('after');
  return { click, before, after };
};

S.auto = async r => {
  const settings = QUICK ? [[30, 10, 3]] : [[30, 10, 3], [4, 7, 8], [15, 5, 15]];
  const res = [];
  for (const [rpm, heat, thk] of settings) {
    if (res.length) { await r.page.reload(); await r.wait(1500); }
    await r.setRange('rpm', rpm); await r.setRange('heat', heat); await r.setRange('thk', thk);
    const on = await r.setCheck('auto', true); await r.wait(1500);
    const plan = (await r.read()).autoText;
    let maxDone = 0, words = new Set(); const t0 = (await r.now());
    // 100 s of cutting counted from the first auto slice (a slow page may take long to the first one; that wait is reported)
    const first = await r.until(`auto r${rpm}-h${heat}-t${thk} first slice`, x => num(x.hServed) > 0, T(100000, 20000)); const t1 = first ? await r.now() : t0;
    while ((await r.now()) - t1 < T(100000, 20000)) { const x = await r.read(); maxDone = Math.max(maxDone, num(x.hDone) ?? 0); const w = (x.hDoneChip || x.hDone || '').match(/\b(raw|golden|crispy|charred|burnt)\b/gi); if (w) w.forEach(v => words.add(v.toLowerCase())); if (num(x.hLeft) === 0) break; await r.wait(500); }
    const tag = `r${rpm}-h${heat}-t${thk}`;
    await r.shot(tag + '-end'); await r.wheel(-150, 4); await r.wait(800); await r.shot(tag + '-end-zoom'); await r.drag(260, 0); await r.wait(800); await r.shot(tag + '-end-zoom-orbit');
    const rows = perSlice(await r.events());
    // the thickness actually cut vs the slider: grams per slice (public), the mm numbers in the plan line, and __slices thickness when present
    const dg = rows.map((x, i) => (x.grams != null ? +(x.grams - (i ? rows[i - 1].grams ?? 0 : 0)).toFixed(1) : null)).filter(x => x != null && x > 0);
    const recT = rows.map(x => x.rec && (x.rec.thicknessTop + x.rec.thicknessBottom) / 2).filter(x => typeof x === 'number' && isFinite(x));
    const thickness = { slider: thk, sliderAtEnd: num((await r.read()).thk?.v), planMm: ((plan || '').match(/(\d+(?:\.\d+)?)\s*mm/g) || []).slice(0, 6), gramsPerSliceMedian: dg.length ? pct(dg, 50) : null, slicesRecMedianMm: recT.length ? +pct(recT, 50).toFixed(2) : null, slicesRecSource: recT.length ? '__slices' : 'none' };
    res.push({ setting: { rpm, heat, thk }, thickness, toggle: on, planText: plan, seconds: Math.round(((await r.now()) - t0) / 1000), sequence: seqSummary(rows), maxSurfaceDoneness: maxDone, doneWordsSeen: [...words], final: await r.read() });
  }
  // thickness check across settings: median grams per slice relative to the 3 mm setting (more mm, more grams)
  const g3 = res.find(x => x.setting.thk === 3)?.thickness.gramsPerSliceMedian;
  for (const x of res) x.thickness.gramsVs3mm = g3 && x.thickness.gramsPerSliceMedian ? +(x.thickness.gramsPerSliceMedian / g3).toFixed(2) : null;
  return { runs: res };
};

// frame times (criteria 8, 83, 84): in virtual mode the free-play run is fast-forwarded and switched to real time for three bounded
// samples (--framesample=s, default 60 s each): right after the first slice, at 50 % meat left and at 15 % left. In --realtime mode
// the whole run is real time and every frame counts.
S.d3k = async (r, boxS, frameSamples) => {
  const out = { samples: [], shotsAtLeft: {} };
  const FS = (+flags.framesample || T(60, 8)) * 1000, fsDone = [], fsPlan = [['start', x => (num(x.hServed) || 0) > 0], ['mid', x => num(x.hLeft) != null && num(x.hLeft) <= 50], ['late', x => num(x.hLeft) != null && num(x.hLeft) <= 15]].filter(([k]) => !flags.fsat || String(flags.fsat).split(',').includes(k));
  let fs = null; const sampleFrames = !!frameSamples && r.virtual;
  await r.wait(1000); out.before = await r.read(); await r.frames(true);
  out.toggle = await r.setCheck('d3k', true);
  const t0 = (await r.now()); let emptyAt = null, emptyPage = null; const marks = [75, 50, 25, 10];
  const box = (boxS || +flags.d3kmax || T(900, 25)) * 1000;
  while ((await r.now()) - t0 < box) {
    const x = await r.read(); const left = num(x.hLeft); const sm = await smokeNow(r.page);
    out.samples.push({ smoke: sm.smoke, smokeDark: sm.dark, sliceDisabled: x.sliceDisabled, t: +(((await r.now()) - t0) / 1000).toFixed(1), rpm: x.rpm, heat: x.heat, thk: x.thk, thkText: x.thkText, hRpm: x.hRpm, hHeat: x.hHeat, left: x.hLeft, info: x.d3kInfo, d3k: x.d3k });
    for (const m of marks) if (left != null && left <= m && !out.shotsAtLeft[m]) { out.shotsAtLeft[m] = await r.shot(`left-${m}`); }
    if (left === 0 && emptyAt == null) { emptyAt = (await r.now()); emptyPage = x.now / 1000; }
    if (sampleFrames) {
      if (fs && ((await r.now()) - fs.t0 >= FS || left === 0)) { const f = await r.frames(true); fsDone.push({ at: fs.at, leftAtStart: fs.left, seconds: +(((await r.now()) - fs.t0) / 1000).toFixed(1), stats: { ...frameStats(f), slowFramesAtSeconds: slowAt(f) }, raw: f, poolHeld: GATE.holds > 0 }); await r.realtime(false); await r.sampleAlone(false); fs = null; }
      else if (!fs && fsDone.length < fsPlan.length && left !== 0 && fsPlan[fsDone.length][1](x)) { await r.sampleAlone(true); await r.realtime(true); await sleep(1000); /* settle: the pixel ratio was just restored and the page resized */ await r.frames(true); fs = { at: fsPlan[fsDone.length][0], left: x.hLeft, t0: await r.now() }; }
    }
    if (emptyAt && (await r.now()) - emptyAt > 10000) break;
    await r.wait(500);
  }
  if (fs) { const f = await r.frames(true); fsDone.push({ at: fs.at, leftAtStart: fs.left, seconds: +(((await r.now()) - fs.t0) / 1000).toFixed(1), stats: frameStats(f), raw: f }); await r.realtime(false); }
  out.timeBoxSeconds = box / 1000; out.seconds = Math.round(((await r.now()) - t0) / 1000); out.emptyAfterSeconds = emptyAt ? Math.round((emptyAt - t0) / 1000) : null;
  if (sampleFrames) {
    const fr = fsDone.flatMap(x => x.raw); out.frames = frameStats(fr); out.framesByThird = fsDone.map(x => ({ at: x.at, leftAtStart: x.leftAtStart, ...x.stats }));
    out.frameSampling = { mode: 'real-time samples in a fast-forwarded run', secondsEach: FS / 1000, samples: fsDone.map(x => ({ at: x.at, leftAtStart: x.leftAtStart, seconds: x.seconds, poolHeld: x.poolHeld })), note: 'other scenarios hold still during each sample' };
    out.framesFullRun = !!emptyAt && fsDone.length === fsPlan.length; // 83/84: a run that reached empty with all three samples, captured alone
  } else if (!r.virtual) {
    const fr = await r.frames(false); out.frames = frameStats(fr); out.framesByThird = [0, 1, 2].map(k => frameStats(fr.slice(Math.floor(k * fr.length / 3), Math.floor((k + 1) * fr.length / 3))));
    out.frameSampling = { mode: 'whole run in real time' }; out.framesFullRun = !!emptyAt;
  } else out.frameSampling = { mode: 'none (virtual time, frame times not measured in this run)' };
  out.end = await r.read(); await r.shot('end'); await r.wheel(-150, 4); await r.wait(600); await r.shot('end-zoom');
  const rows = perSlice(await r.events());
  const gaps = rows.slice(1).map((x, i) => +(x.t - rows[i].t).toFixed(2));
  const info = await r.page.evaluate(() => window.__harness.info);
  const infoGaps = info.slice(1).map((x, i) => x.t - info[i].t);
  const running = out.samples.filter(x => x.d3k?.on && num(x.left) > 0);
  out.sliceDisabledShare = running.length ? +(running.filter(x => x.sliceDisabled).length / running.length).toFixed(3) : null;
  out.level = (await r.read()).level;
  // criterion 89: a normal Döner 3000 run makes no smoke at all (sampled every 0.5 s while it runs, until empty)
  { const sv = out.samples.filter(x => num(x.left) > 0 && typeof x.smoke === 'number'); out.smoke = { samples: sv.length, max: sv.length ? arrMax(sv.map(x => x.smoke)) : null, over002: sv.filter(x => x.smoke >= 0.02).length, firstOver002At: sv.find(x => x.smoke >= 0.02)?.t ?? null, hook: typeof out.samples[0]?.smoke === 'number' ? 'number' : 'missing' }; }
  return { ...out, slices: rows, sequence: seqSummary(rows), gapsBetweenSlices: { stats: stats(gaps), max: gaps.length ? arrMax(gaps) : null, list: gaps }, lastSliceToEmpty: emptyPage != null && rows.length ? +(emptyPage - rows[rows.length - 1].t).toFixed(1) : null,
    facts: d3kFacts(rows), thicknessTexts: [...new Set(rows.map(x => x.thkText))].slice(0, 60), statusLine: { changes: info.length, distinct: new Set(info.map(x => x.text)).size, changesUnder500ms: infoGaps.filter(g => g < 500).length, texts: [...new Set(info.map(x => x.text))].slice(0, 40) } };
};

// full Döner 3000 runs inside levels (criterion 27 "at every level", 28 at 3 RPM, 58, 90); they run in the pool, frame times are not graded from them.
// Default levels 1 (3 RPM, slowest), 5, 10 (30 RPM) and Insane (11); --d3klevels=all runs 1-11, --d3klevels=2,7 any list.
const D3K_FREE = S.d3k; S.d3k = r => D3K_FREE(r, d3kBox(0), true);
const D3K_LEVELS = (flags.d3klevels === 'all' ? '1,2,3,4,5,6,7,8,9,10,11' : String(flags.d3klevels || flags.d3klevel || (QUICK ? '5' : '1,5,10,11'))).split(',').filter(Boolean);
// Döner 3000 time boxes in page (simulated) seconds, sized for a 35 kg spit (about 990 s at level 10, 2150 s at level 1)
// page-second boxes, about 1.5x the 35 kg baseline (level 1 ~2150 s, level 10 ~1000 s, Insane ~870 s); a box only stops a page that never empties
const d3kBox = lv => (+flags.d3kmax || T(+lv === 1 ? 3600 : (+lv === 2 || +lv === 3) ? 3000 : 2400, 60));
const d3kLevelBox = d3kBox;
for (const lv of D3K_LEVELS) S['d3kLevel' + lv] = async r => { const set = await r.setLevel(lv); await r.wait(1500); return { levelSet: set, level: lv, ...(await D3K_FREE(r, d3kLevelBox(lv), false)) }; };

// criterion 74: make the cone uneven by hand (thick cuts on one side), then hand over to Döner 3000 and watch it level the surface
S.d3kUneven = async r => {
  await r.setRange('rpm', 0); await r.setRange('heat', 8); await r.setRange('thk', 15); await r.wait(T(15000, 5000));
  const cuts = []; for (let i = 0; i < 3; i++) { const c = await r.sliceAndWait(); cuts.push(perSlice(c.ev)[0] || null); await r.wait(800); }
  await r.setRange('rpm', 10); await r.wait(1500); await r.shot('uneven-0s');
  await r.setCheck('d3k', true); const rows0 = (await r.events()).length; const shots = [];
  for (const t of [20, 40, 60, 90]) { await r.wait(T(t === 20 ? 20000 : t === 90 ? 30000 : 20000, 5000)); shots.push(await r.shot(`uneven-${t}s`)); }
  const rows = perSlice((await r.events()).slice(rows0));
  return { handCuts: cuts, d3kSlices: rows.map(x => ({ t: x.t, d: x.doneness, thk: x.thkText })), shots };
};

S.d3koff = async r => {
  await r.wait(800); const heatBeforeOn = (await r.read()).heat;
  await r.setCheck('d3k', true); await r.wait(T(25000, 7000));
  const during = await r.read(); await r.shot('during');
  // criterion 73: Slice and Space are disabled while it runs
  // (Space during the run is not separable from the robot's own strokes through public events; the disabled Slice button is recorded)
  const sliceDisabledDuring = during.sliceDisabled;
  const offAt = (await r.now()); const off = await r.setCheck('d3k', false); const samples = [];
  for (let i = 0; i < T(8, 4); i++) { await r.wait(500); samples.push(await r.read()); }
  await r.shot('after-off');
  const set = { rpm: await r.setRange('rpm', 5), heat: await r.setRange('heat', 4), thk: await r.setRange('thk', 9) };
  await r.wait(T(2500, 1200)); const manual = await r.sliceAndWait(); await r.wait(T(2500, 1200));
  await r.page.evaluate(() => document.activeElement && document.activeElement.blur()); const n1 = await r.nEvents(); await r.key('Space'); const spaceAfterOff = await r.waitEvent(n1, 4000);
  return { sliceDisabledDuring, sliceEnabledAfterOff: samples.length ? samples.map(x => x.sliceDisabled === false) : null, secondsToOffClick: +(((await r.now()) - offAt) / 1000).toFixed(1), heatBeforeOn, spaceAfterOff, during, off, samplesAfterOff: samples.map(x => ({ t: x.now, sliceDisabled: x.sliceDisabled, rpm: x.rpm, heat: x.heat, thk: x.thk, hRpm: x.hRpm, hHeat: x.hHeat, info: x.d3kInfo, d3k: x.d3k, auto: x.auto })), manualSet: set, manualSliceAfterOff: manual.ok, final: await r.read() };
};

S.levels = async r => {
  const opts = await r.page.evaluate(() => { const s = document.getElementById('level'); return s ? [...s.options].map(o => o.value) : []; });
  const want = QUICK ? ['1', '10', '11'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
  const res = [];
  for (const v of want) {
    if (!opts.includes(v)) { res.push({ level: v, missingOption: true }); continue; }
    await r.setLevel(v); await r.wait(v === '11' ? T(6000, 4500) : T(4000, 3000));
    const x = await r.read();
    const autoTry = await r.setCheck('auto', true); const autoAfter = (await r.read()).auto; if (autoAfter?.on) await r.setCheck('auto', false);
    const tryUnlock = { rpm: await r.setRange('rpm', 1), heat: await r.setRange('heat', 1) }; await r.wait(300); const y = await r.read();
    // put back whatever the unlock attempt changed, so the next level starts from the level's own values
    if (!tryUnlock.rpm.disabled && x.rpm) await r.setRange('rpm', x.rpm.v); if (!tryUnlock.heat.disabled && x.heat) await r.setRange('heat', x.heat.v);
    const styles = await r.page.evaluate(() => Object.fromEntries(['rpm', 'heat'].map(id => { const e = document.getElementById(id); if (!e) return [id, null]; const c = getComputedStyle(e); return [id, { accentColor: c.accentColor, background: c.background.slice(0, 200), boxShadow: c.boxShadow, filter: c.filter, color: c.color, borderColor: c.borderColor, outline: c.outline, className: e.className }]; })));
    let shots = null;
    if (v === '10' || v === '11') shots = { rpm: await r.shotEl('rpm', `L${v}-rpm-slider`), heat: await r.shotEl('heat', `L${v}-heat-slider`), panel: await r.shot(`L${v}`) };
    res.push({ level: v, rpm: x.rpm, heat: x.heat, thk: x.thk, hRpm: x.hRpm, hHeat: x.hHeat, multiplier: x.score?.multiplier, hookLevel: x.score?.level, mode: x.score?.mode, hScore: x.hScore, left: x.hLeft, auto: autoAfter, autoClick: autoTry, afterUnlockAttempt: { rpm: y.rpm, heat: y.heat }, styles, shots });
  }
  // Döner 3000 inside a level carves at the level speed
  const d3kAtLevel = [];
  for (const v of QUICK ? ['2'] : ['2', '11']) { if (!opts.includes(v)) continue; await r.setLevel(v); await r.wait(1000); await r.setCheck('d3k', true); await r.wait(T(7000, 5000)); const x = await r.read(); d3kAtLevel.push({ level: v, hRpm: x.hRpm, rpm: x.rpm, heat: x.heat, hHeat: x.hHeat, info: x.d3kInfo }); await r.setCheck('d3k', false); await r.wait(800); }
  // limits outside Insane: try to push free play beyond 30 RPM and heat 10, and leave Insane for level 10
  await r.setLevel(0); await r.wait(500);
  const push = { rpm: await r.setRange('rpm', 50), heat: await r.setRange('heat', 15) }; await r.wait(T(5000, 3000));
  const free = await r.read();
  let afterInsane = null;
  if (opts.includes('11') && opts.includes('10')) { await r.setLevel(11); await r.wait(T(4000, 2500)); await r.setLevel(10); const ss = []; for (let i = 0; i < T(8, 4); i++) { await r.wait(500); const z = await r.read(); ss.push({ hRpm: num(z.hRpm), hHeat: num(z.hHeat) }); } afterInsane = { maxRpm: arrMax(ss.map(s => s.hRpm ?? 0)), maxHeat: arrMax(ss.map(s => s.hHeat ?? 0)), samples: ss }; }
  return { options: opts, levels: res, d3kAtLevel, freePlayPush: { set: push, hRpm: free.hRpm, hHeat: free.hHeat, rpm: free.rpm, heat: free.heat }, insaneToLevel10: afterInsane };
};

S.insane = async r => {
  // the cone burns fast at heat 15: cut thin, start at once and cut often, so cuts qualify before the surface chars
  const lv = await r.setLevel(11); await r.setRange('thk', 3); await r.wait(T(1200, 1000));
  const st = await r.read(); const cuts = []; let shot = false;
  for (let i = 0; i < T(40, 8); i++) {
    const h0 = (await r.hooks()).reactions; const n0 = Array.isArray(h0) ? h0.length : 0;
    const c = await r.sliceAndWait(4000); await r.wait(250);
    const h = await r.hooks(); const newR = Array.isArray(h.reactions) ? h.reactions.slice(n0) : [];
    if (newR.length && !shot) { await r.shot('reaction'); shot = true; }
    const row = perSlice(c.ev).slice(-1)[0] || null;
    cuts.push({ i, doneness: row?.doneness ?? null, cutScore: h.score?.lastCut ?? null, sliceSuccess: row?.rec?.success ?? null, newReactions: newR.map(x => ({ text: x.text, cutScore: x.cutScore, streak: x.streak })), hRpm: row?.rpm });
    if (num((await r.read()).hLeft) === 0) break;
    // a page that cooks slower than the baseline: if five cuts in none reached 70 %, let the surface reach 90 % before going on
    if (i === 4 && !cuts.some(c => (c.doneness ?? 0) >= 70)) await r.until('insane surface 90 after raw cuts', x => num(x.hDone) >= 90, T(20000, 5000));
    await r.wait(T(300 + (i % 3) * 300, 300));
  }
  const h = await r.hooks(); await r.shot('end');
  const texts = Array.isArray(h.reactions) ? h.reactions.map(x => x.text) : [];
  const cs = cuts.map(c => c.cutScore).filter(x => typeof x === 'number');
  // a qualifying cut rates 90-100 out of 100; the cut score may be given as 0-100 or 0-1
  const qual = cuts.filter(c => typeof c.cutScore === 'number' && (c.cutScore > 1.5 ? c.cutScore >= 90 : c.cutScore >= 0.9));
  return { level: lv, start: { hRpm: st.hRpm, hHeat: st.hHeat, multiplier: st.score?.multiplier, rpm: st.rpm, heat: st.heat }, cuts, cutScores: cs, qualifyingCuts: qual.length, qualifyingWithReaction: qual.filter(c => c.newReactions.length).length, nonQualifyingWithReaction: cuts.filter(c => !qual.includes(c) && c.newReactions.length).length, maxStreak: Math.max(0, ...(h.reactions || []).map(x => +x.streak || 0)), reactions: h.reactions, distinctReactionTexts: [...new Set(texts)].length, hypeVisibleText: (await r.visibleLines()).filter(l => /!/.test(l)).slice(0, 10) };
};

// criterion 29 (every mode): manual free play to empty, then read spin and heat
S.emptyFree = async r => {
  await r.setRange('rpm', 30); await r.setRange('heat', 5); await r.setRange('thk', 15); await r.wait(1500);
  const t0 = (await r.now()); let cuts = 0, x; const box = T(900, 30) * 1000;
  while ((await r.now()) - t0 < box) { await r.sliceAndWait(5000); cuts++; x = await r.read(); if (num(x.hLeft) === 0) break; }
  const reached = num(x?.hLeft) === 0; await r.wait(8000); /* the spit may coast down */ const e = await r.read(); await r.shot('after-empty');
  return { cuts, seconds: Math.round(((await r.now()) - t0) / 1000), reachedEmpty: reached, afterEmpty: { hRpm: e.hRpm, hHeat: e.hHeat, rpm: e.rpm, heat: e.heat, d3kInfo: e.d3kInfo } };
};

// criterion 72: cuts deeper than the meat around them, then roast while turning. Per-point doneness is not public, so the evidence is
// rotating bursts (8 frames over one turn at 6 RPM) at fixed times, judged side by side with the baseline. Four fresh cones, same roast:
// one 5 mm and one 10 mm stroke with the spit stopped, a deep hand-cut recess (three 15 mm strokes, spit stopped), and a smooth control.
S.recess = async r => {
  const out = { note: 'each cone: spit stopped for the cuts (heat 0), then heat 6 at 6 RPM; bursts of 8 frames 1.25 s apart (one turn) starting at 0, 15 and 30 s. The cut faces the knife; one of the 8 frames shows it to the camera.' };
  for (const [kind, thk, n] of [['groove5', 5, 1], ['groove10', 10, 1], ['recess', 15, 3], ['smooth', 15, 0]]) {
    if (kind !== 'groove5') { await r.page.reload(); await r.wait(1500); }
    await r.setRange('rpm', 0); await r.setRange('heat', 0); await r.setRange('thk', thk); await r.wait(800);
    const cuts = []; for (let i = 0; i < n; i++) { const c = await r.sliceAndWait(); const row = perSlice(c.ev).slice(-1)[0]; cuts.push({ ok: c.ok, top: row?.rec?.thicknessTop ?? null, bottom: row?.rec?.thicknessBottom ?? null, readout: row?.thkText ?? null }); await r.wait(600); }
    await r.wheel(-150, 4); await r.wait(500);
    await r.setRange('heat', 6); await r.setRange('rpm', 6); const bursts = {};
    for (const t of QUICK ? [0, 15] : [0, 15, 30]) { if (t) await r.wait(T(5000, 3000)); /* a burst takes 10 s: bursts start 15 s apart */ const b = []; for (let i = 0; i < 8; i++) { b.push(await r.shot(`${kind}-${t}s-${i}`)); await r.wait(1250); } bursts[t] = b; }
    out[kind] = { cuts, bursts, hDone: (await r.read()).hDone };
  }
  return out;
};

// criterion 88: a rigid, physical straight blade. Fresh cones (heat 0), one manual stroke each at 3, 8 and 15 mm with the spit stopped and
// turning at 6 RPM: __slices thicknessTop / thicknessBottom and the thickness readout against the slider, and grams. Then a ridged cone (a deep
// recess cut with the spit stopped) carved at 3 mm while turning, with orbit strips before and after for the judged half (ridges come off, no meat
// left standing past the blade).
S.blade = async r => {
  const out = { cuts: [] };
  const fresh = async () => { await r.page.reload(); await r.wait(1500); await r.setRange('heat', 0); };
  const cut = async (tag, thk, rpm) => {
    await r.setRange('rpm', rpm); await r.setRange('thk', thk); await r.wait(rpm ? 1500 : 800);
    const g0 = grams((await r.read()).hGrams); const c = await r.sliceAndWait(6000); await r.wait(400); const x = await r.read(); const row = perSlice(c.ev).slice(-1)[0] || null;
    const rec = { tag, thk, rpm, ok: c.ok, top: row?.rec?.thicknessTop ?? null, bottom: row?.rec?.thicknessBottom ?? null, readout: x.thkText, gramsHook: row?.rec?.grams ?? null, gramsReadout: g0 != null && grams(x.hGrams) != null ? +(grams(x.hGrams) - g0).toFixed(1) : null, fraction: row?.rec?.fraction ?? null };
    out.cuts.push(rec); return rec;
  };
  const strip = async tag => { const f = []; for (let i = 0; i < 4; i++) { if (i) await r.drag(260, 0); await r.wait(400); f.push(await r.shot(`${tag}-orbit-${i * 260}px`)); } await r.drag(-780, 0); await r.wait(300); return f; };
  for (const rpm of [0, 6]) for (const thk of (QUICK ? [8] : [3, 8, 15])) { await fresh(); await cut(`fresh-${thk}mm-${rpm}rpm`, thk, rpm); }
  // the same spot twice, spit stopped: the second 8 mm stroke again reads about 8 mm
  await cut('second-8mm-0rpm', 8, 0);
  // a ridged cone: a deep recess with the spit stopped, then 3 mm strokes while turning take the ridges off
  await fresh(); for (let i = 0; i < 3; i++) await cut(`recess-${i + 1}`, 15, 0);
  await r.wheel(-150, 4); await r.wait(500); out.ridgedBefore = await strip('ridged-before');
  for (let i = 0; i < (QUICK ? 2 : 8); i++) { await cut(`over-ridge-${i + 1}`, 3, 6); await r.wait(300); }
  await r.setRange('rpm', 0); await r.wait(1200); out.ridgedAfter = await strip('ridged-after');
  const f = thk => out.cuts.filter(c => c.tag.startsWith(`fresh-${thk}mm`));
  // grams relative to the 3 mm stroke at the same spin
  const gOf = c => c.gramsHook ?? c.gramsReadout; const g3 = rpm => gOf(f(3).find(c => c.rpm === rpm) || {});
  out.summary = Object.fromEntries([3, 8, 15].map(t => [t + 'mm', f(t).map(c => ({ rpm: c.rpm, top: c.top == null ? null : +c.top.toFixed(2), bottom: c.bottom == null ? null : +c.bottom.toFixed(2), readout: c.readout, grams: gOf(c) == null ? null : +gOf(c).toFixed(1), gramsVs3mm: g3(c.rpm) ? +((gOf(c) || 0) / g3(c.rpm)).toFixed(2) : null }))]));
  return out;
};

// criteria 92 and 93: cooking pace and smoke onset, each on a fresh cone, sampled on the wall clock.
// 93a: heat 10 at 10 RPM, seconds until the hDone readout reaches 95 %. 93b / 92: spit stopped at heat 10, sampled every second for
// 30 s (longer, up to 45 s, until 10 s after the first smoke): seconds to the first __smoke > 0.03, hDone then, and __smokeDark
// at that moment and after it (92: starts light, then rises towards black). Far side staying raw: judged on pace-stopped-* shots.
S.pace = async r => {
  const out = {};
  await r.setRange('heat', 0); await r.setRange('rpm', 10); await r.setRange('thk', 5); await r.wait(1500);
  await r.setRange('heat', 10); let t0 = (await r.now()), hit = null; const crisp = [];
  while ((await r.now()) - t0 < T(60000, 30000) * PACE_CAP) { const x = await r.read(); const d = num(x.hDone), t = +(((await r.now()) - t0) / 1000).toFixed(2); crisp.push([t, d]); if (d != null && d >= 95) { hit = t; break; } await r.wait(250); }
  out.crispy = { secondsTo95: hit, samples: crisp.filter((_, i) => i % 4 === 0) };
  await r.shot('turning-at-95');
  await r.page.reload(); await r.wait(1500); await r.setRange('heat', 0); await r.setRange('rpm', 0); await r.wait(1500);
  await r.setRange('heat', 10); t0 = (await r.now()); const tr = []; let onset = null;
  while (true) { const t = ((await r.now()) - t0) / 1000; if (t > 45 || (t >= 30 && (!onset || t >= onset.t + 10))) break; const x = await r.read(); const s = await smokeNow(r.page); const row = { t: +t.toFixed(2), hDone: num(x.hDone), smoke: s.smoke, dark: s.dark }; tr.push(row); if (!onset && (s.smoke ?? 0) > 0.03) onset = row; await r.wait(Math.max(0, 1000 - (((await r.now()) - t0) % 1000))); }
  const after = onset ? tr.filter(x => x.t >= onset.t) : [];
  const drops = after.slice(1).map((x, i) => +((x.dark ?? 0) - (after[i].dark ?? 0)).toFixed(4)).filter(v => v < 0);
  out.stopped = { onset, secondsToSmoke: onset?.t ?? null, hDoneAtSmoke: onset?.hDone ?? null, darkAtOnset: onset?.dark ?? null, darkEnd: after.at(-1)?.dark ?? null, largestDarkDrop: drops.length ? arrMin(drops) : 0, darkSeries: after.map(x => x.dark), trace: tr };
  out.shots = [await r.shot('stopped-default')]; for (let i = 1; i <= 3; i++) { await r.drag(260, 0); await r.wait(300); out.shots.push(await r.shot(`stopped-orbit-${i * 260}px`)); }
  return out;
};

// criterion 94: the page's own speed control (id `speed`, window.__speed, window.__setSpeed(n) for 1-64). Only when the page has
// __setSpeed: the selector (options, default), pause at 16x, the same Döner 3000 free-play run at 1x and at 16x (both in virtual time,
// so the only difference is the page's factor), and whether Reset and a reload bring it back to 1x. Without __setSpeed: recorded
// as missing (a fail for 94 only; every other scenario runs on the virtual clock either way).
S.speed = async r => {
  const read = () => r.page.evaluate(() => { const e = document.getElementById('speed'); return { speed: typeof window.__speed === 'number' ? window.__speed : null, setSpeed: typeof window.__setSpeed, control: e ? { tag: e.tagName.toLowerCase(), value: e.value ?? null, options: e.options ? [...e.options].map(o => ({ value: o.value, text: o.text.trim() })) : null, visible: e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' } : null }; });
  const out = { atLoad: await read() };
  if (!out.atLoad.control) r.missing.add('speed');
  if (out.atLoad.setSpeed !== 'function') { r.missing.add('__setSpeed'); return out; }
  const el = async () => (await r.read()).score?.elapsed ?? null;
  // pause at 16x: page seconds per harness second running, then paused
  // clamping: 0 and 100 must land at 1 and 64 (__speed is the effective factor, which a page may lower under load: read, do not assume)
  out.clamp = {}; for (const v of [0, 100, 64, 1]) { await r.page.evaluate(v => window.__setSpeed(v), v); await r.wait(300); out.clamp[v] = (await read()).speed; }
  await r.page.evaluate(() => window.__setSpeed(16)); await r.wait(1000); out.at16 = await read();
  let a = await el(); await r.wait(2000); let b = await el(); out.elapsedPerSecondAt16 = a != null && b != null ? +((b - a) / 2).toFixed(2) : null;
  await r.click('pause'); await r.wait(500); a = await el(); await r.wait(2000); b = await el(); out.elapsedWhilePausedAt16 = a != null && b != null ? +(b - a).toFixed(3) : null; await r.click('pause');
  const run = async f => {
    await r.page.reload(); await r.wait(1500); await r.page.evaluate(f => window.__setSpeed(f), f); await r.wait(500); const sp = await read();
    await r.setCheck('d3k', true); const t0 = await r.now(); const box = d3kBox(0) * 1000 / f; let x;
    while ((await r.now()) - t0 < box) { x = await r.read(); if (num(x.hLeft) === 0) break; await r.wait(1000); }
    await r.wait(Math.max(200, 4000 / f)); x = await r.read(); const effective = (await read()).speed;
    const sl = await r.page.evaluate(() => (Array.isArray(window.__slices) ? window.__slices.map(s => ({ d: s.doneness, g: s.grams, f: s.fraction, p: s.points })) : []));
    const d = sl.map(s => toPct(s.d)).filter(v => typeof v === 'number');
    return { factor: f, speedHook: sp.speed, speedAtEnd: effective, gramsServed: grams(x.hGrams), reachedEmpty: num(x.hLeft) === 0, harnessSeconds: +(((await r.now()) - t0) / 1000).toFixed(1), slices: sl.length, served: num(x.hServed), share95_99: d.length ? +(d.filter(v => v >= 95 && v <= 99).length / d.length).toFixed(3) : null, gramsHook: +sl.reduce((q, s) => q + (s.g || 0), 0).toFixed(1), hGrams: grams(x.hGrams), score: x.score?.score ?? null, slicePoints: x.score?.slicePoints ?? null, elapsed: x.score?.elapsed ?? null };
  };
  out.run1 = await run(1); out.run16 = await run(16);
  await r.click('reset'); await r.wait(1000); out.afterReset = await read();
  await r.page.reload(); await r.wait(1000); out.afterReload = await read();
  return out;
};

// criterion 89: smoke from char past 120 %. Public: window.__smoke and __smokeDark (0..1, PROMPT.md), the hDone readout, screenshots.
// 1. negative control: a turning cone (heat 7, 6 RPM) cooked evenly up to a surface reading of 100 %: no smoke.
// 2. spit stopped at heat 10: the burner side chars; smoke onset, strength and darkness over time; orbit strip (smoke from that side only).
// 3. turning at 10 RPM: a burst over one turn (the smoke turns with the spit).
// 4. heat 0 (char keeps smoking without heat), 15 mm strokes with 5 s of samples after each until __smoke < 0.02: how fast it clears.
S.smoke = async r => {
  const has = await r.page.evaluate(() => ({ smoke: typeof window.__smoke, dark: typeof window.__smokeDark }));
  if (has.smoke !== 'number') r.missing.add('__smoke'); if (has.dark !== 'number') r.missing.add('__smokeDark');
  const trace = [], t0 = (await r.now());
  const sample = async phase => { const x = await r.read(); const s = await smokeNow(r.page); const row = { t: +(((await r.now()) - t0) / 1000).toFixed(2), phase, hDone: num(x.hDone), ...s }; trace.push(row); return row; };
  const out = { hookTypes: has };
  await r.setRange('rpm', 6); await r.setRange('heat', 7); await r.setRange('thk', 15);
  let last; const ta = (await r.now());
  while ((await r.now()) - ta < T(150000, 30000) * PACE_CAP) { last = await sample('turning'); if (last.hDone >= 100) break; await r.wait(1000); }
  const neg = trace.filter(x => x.phase === 'turning');
  out.negative = { reached100: (last?.hDone ?? 0) >= 100, hDoneMax: arrMax(neg.map(x => x.hDone ?? 0)), smokeMax: arrMax(neg.map(x => x.smoke ?? 0)), smokeMaxWhileHDoneUnder100: Math.max(0, ...neg.filter(x => (x.hDone ?? 0) < 100).map(x => x.smoke ?? 0)) };
  await r.shot('turning-100');
  await r.setRange('rpm', 0); await r.setRange('heat', 10);
  let onset = null; const tb = (await r.now());
  while ((await r.now()) - tb < T(180000, 30000)) { const s = await sample('stopped'); if (onset == null && (s.smoke ?? 0) > 0.02) onset = s; if (onset && s.t - onset.t >= T(40, 8)) break; await r.wait(1000); }
  const st = trace.filter(x => x.phase === 'stopped'), lit = st.filter(x => (x.smoke ?? 0) > 0.02);
  const half = Math.floor(lit.length / 2), avg = a => (a.length ? +(a.reduce((p, x) => p + (x.dark ?? 0), 0) / a.length).toFixed(3) : null);
  out.stopped = { onset, secondsToOnset: onset ? +(onset.t - st[0].t).toFixed(1) : null, smokeMax: Math.max(0, ...st.map(x => x.smoke ?? 0)), darkFirstHalf: avg(lit.slice(0, half)), darkSecondHalf: avg(lit.slice(half)), darkAtOnset: onset?.dark ?? null, darkAtEnd: st.at(-1)?.dark ?? null, hDoneAtOnset: onset?.hDone ?? null, hDoneAtEnd: st.at(-1)?.hDone ?? null };
  out.stoppedShots = [await r.shot('stopped-default')]; for (let i = 1; i <= 3; i++) { await r.drag(260, 0); await r.wait(400); out.stoppedShots.push(await r.shot(`stopped-orbit-${i * 260}px`)); }
  await r.drag(-780, 0); await r.wait(300); await r.wheel(-150, 3); await r.wait(400); out.stoppedShots.push(await r.shot('stopped-zoom')); await r.wheel(150, 3); await r.wait(300);
  await r.setRange('heat', 3); await r.setRange('rpm', 10); await r.wait(1500); out.turningBurst = []; for (let i = 0; i < 8; i++) { out.turningBurst.push(await r.shot(`turning-burst-${i}`)); await sample('turning-burst'); await r.wait(600); }
  // each stroke: smoke sampled for 5 s after the stroke ends; settle = time until 90 % of that stroke's drop has happened
  // (smoke follows the char with a lag; this measures the lag whichever stroke takes the last char)
  // heat off for the cutting, so the fresh faces cannot char again; char still smokes without heat (checked before the first stroke)
  await r.setRange('heat', 0); await r.wait(3000); out.smokeAtHeat0BeforeCutting = (await smokeNow(r.page)).smoke;
  await r.setRange('thk', 15); const strokes = []; let cleared = null;
  for (let i = 0; i < T(24, 5) && !cleared; i++) {
    const before = await smokeNow(r.page); const c = await r.sliceAndWait(6000); const tEnd = (await r.now()); const tr = [];
    while ((await r.now()) - tEnd < 5000) { const s = await sample('cutting'); tr.push({ dt: +(((await r.now()) - tEnd) / 1000 + 0.25).toFixed(2), s: s.smoke ?? null }); if (!cleared && (s.smoke ?? 1) < 0.02) cleared = { stroke: i + 1, secondsAfterStroke: tr.at(-1).dt }; await r.wait(150); }
    const s0 = before.smoke ?? null, s5 = tr.at(-1)?.s ?? null, drop = s0 != null && s5 != null ? s0 - s5 : null;
    const settle = drop != null && drop >= 0.02 ? (tr.find(x => x.s != null && x.s <= s0 - 0.9 * drop)?.dt ?? null) : null;
    strokes.push({ i: i + 1, ok: c.ok, smokeBefore: s0, smokeAfter5s: s5, drop: drop == null ? null : +drop.toFixed(4), settleSeconds: settle });
  }
  let rebound = 0; if (cleared) { for (let i = 0; i < 6; i++) { await r.wait(500); const s = await sample('after-clear'); rebound = Math.max(rebound, s.smoke ?? 0); } }
  await r.shot('after-clear');
  const settles = strokes.map(x => x.settleSeconds).filter(v => v != null);
  out.clearing = { strokes, cleared, maxSmokeInTheNext3s: cleared ? rebound : null, settleSecondsMax: settles.length ? arrMax(settles) : null, strokesWithDrop: settles.length };
  out.trace = trace.filter((x, i) => x.phase !== 'turning' || i % 3 === 0);
  return out;
};

// fixed close-ups for the craft criteria 75-82 and 85, taken with identical controls and gestures on both pages
S.craft = async r => {
  const z = async (name, wheel = 4) => { await r.wheel(-150, wheel); await r.wait(500); const f = await r.shot(name); await r.wheel(150, wheel); await r.wait(300); return f; };
  const out = {};
  await r.setRange('rpm', 6); await r.setRange('heat', 0); await r.setRange('thk', 8); await r.wait(1500);
  out.scene = await r.shot('whole-scene'); out.raw = await z('raw-cone');
  await r.setRange('heat', 7); await r.setRange('rpm', 10); await r.until('craft crispy 95', x => num(x.hDone) >= 95, T(150000, 30000));
  out.crispy = await z('crispy-cone');
  await r.setRange('rpm', 0); await r.wait(1200); const c = await r.sliceAndWait(); await r.wait(400); out.cutFace = await z('fresh-cut-face', 6);
  await r.setRange('rpm', 10); for (let i = 0; i < T(12, 3); i++) { await r.sliceAndWait(); await r.wait(400); }
  await r.slice(); await r.wait(150); out.knife = await z('knife-at-meat', 5);
  await r.drag(0, 200); await r.wait(500); out.pile = await z('pile', 4); await r.drag(0, -200); await r.wait(400);
  await r.setRange('rpm', 0); await r.setRange('heat', 10); await r.wait(T(40000, 8000)); out.charred = await z('charred-patch');
  out.panel = await r.shot('panel-full'); for (const id of ['panel', 'hud', 'menu']) if (await r.page.evaluate(id => !!document.getElementById(id), id)) out['panel-' + id] = await r.shotEl(id, 'panel-' + id);
  out.cutOk = c.ok;
  return out;
};

S.multiplier = async r => {
  const res = [];
  await r.setRange('heat', 5); await r.setRange('thk', 5);
  for (const rpm of QUICK ? [3, 30] : [3, 12, 21, 30]) {
    await r.setRange('rpm', rpm); await r.wait(T(4500, 3500));
    const before = await r.read(); const c = await r.sliceAndWait(); const row = perSlice(c.ev)[0] || null; const after = await r.read();
    res.push({ rpmSet: rpm, hRpmAtCut: before.hRpm, multiplierBefore: before.score?.multiplier, multiplierAfter: after.score?.multiplier, hScore: after.hScore, slice: row });
    await r.wait(1500);
  }
  return { points: res };
};

S.leaderboard = async r => {
  const opts = await r.page.evaluate(() => { const s = document.getElementById('level'); return s ? [...s.options].map(o => o.value) : []; });
  const lv = flags.lblevel ? String(flags.lblevel) : opts.includes('11') ? '11' : opts.includes('10') ? '10' : null; const out = { level: lv };
  if (!lv) { out.note = 'no level option 10 or 11'; return out; }
  await r.setLevel(lv); await r.setRange('thk', 15); await r.wait(2000);
  const startLines = await r.visibleLines(); const t0 = (await r.now()); let cuts = 0, x;
  const box = (+flags.lbmax || T(1800, 20)) * 1000; out.timeBoxSeconds = box / 1000;
  while ((await r.now()) - t0 < box) { const c = await r.sliceAndWait(5000); cuts++; x = await r.read(); if (num(x.hLeft) === 0) break; if (!c.ok) await r.wait(300); }
  out.cuts = cuts; out.seconds = Math.round(((await r.now()) - t0) / 1000); out.reachedEmpty = num(x?.hLeft) === 0;
  if (out.reachedEmpty) {
    await r.wait(2000); const e0 = await r.read(); await r.shot('end-card');
    out.endCardNewText = textDiff(startLines, await r.visibleLines());
    out.dialogs = await r.page.evaluate(() => [...document.querySelectorAll('[role=dialog],dialog')].map(d => ({ visible: d.getBoundingClientRect().width > 0 && getComputedStyle(d).visibility !== 'hidden' && getComputedStyle(d).display !== 'none', text: d.innerText.trim().slice(0, 600) })));
    await r.wait(5000); const e1 = await r.read(); out.elapsedAfterEmpty = [e0.score?.elapsed, e1.score?.elapsed]; out.scoreAfterEmpty = [e0.score?.score, e1.score?.score]; out.finalHooks = e1.score; out.afterEmpty = { hRpm: e1.hRpm, hHeat: e1.hHeat, rpm: e1.rpm, heat: e1.heat };
  }
  out.storageBeforeReload = await r.page.evaluate(() => { try { return Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k).slice(0, 2000)])); } catch (e) { return 'error: ' + e.message; } });
  await r.page.reload(); await r.wait(2000);
  out.storageAfterReload = await r.page.evaluate(() => { try { return Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k).slice(0, 2000)])); } catch (e) { return 'error: ' + e.message; } });
  await r.setLevel(lv); await r.wait(800);
  const l0 = await r.visibleLines(); out.boardOpenAfterReload = await r.click('boardBtn'); await r.wait(800); await r.shot('board-after-reload');
  out.boardTextAfterReload = textDiff(l0, await r.visibleLines());
  await r.click('boardBtn'); await r.wait(800); out.boardHiddenAgainLinesGone = textDiff(await r.visibleLines(), l0).length === 0 ? 'same as before opening' : textDiff(l0, await r.visibleLines());
  // mid-run toggle must not pause
  await r.setLevel(1); await r.wait(3000);
  const a = await r.read(); await r.click('boardBtn'); await r.wait(3000); const b = await r.read(); await r.shot('board-mid-run');
  const l1 = await r.visibleLines(); await r.click('boardBtn'); await r.wait(800); const l2 = await r.visibleLines(); await r.shot('board-mid-run-hidden');
  out.midRun = { elapsedAcrossOpen: [a.score?.elapsed, b.score?.elapsed], hRpm: [a.hRpm, b.hRpm], linesRemovedOnHide: textDiff(l2, l1).slice(0, 40) };
  return out;
};

S.storageBlocked = async r => {
  await r.wait(1500); const a = await r.read();
  await r.setLevel(1); await r.wait(1500); await r.setRange('thk', 8);
  const c = await r.sliceAndWait(); await r.wait(1500);
  const l0 = await r.visibleLines(); const b = await r.click('boardBtn'); await r.wait(800); await r.shot('board');
  return { initial: { hRpm: a?.hRpm, hServed: a?.hServed }, sliced: c.ok, boardClick: b, boardText: textDiff(l0, await r.visibleLines()), final: await r.read() };
};

S.sound = async r => {
  await r.setRange('rpm', 6); await r.setRange('heat', 2); await r.wait(1500);
  const rms = () => r.page.evaluate(() => (window.__harness.rms ? window.__harness.rms() : []));
  const sample = async n => { const v = []; for (let i = 0; i < n; i++) { const x = await rms(); v.push(x.length ? arrMax(x.map(y => y.rms)) : null); await r.wait(150); } return v; };
  const offBefore = await sample(4);
  const defaultChecked = await r.page.evaluate(() => document.getElementById('snd')?.checked ?? null);
  const on = await r.setCheck('snd', true); await r.wait(3000);
  const low = await sample(10); const ctxState = await rms();
  await r.setRange('heat', 10); await r.wait(4000); const high = await sample(10);
  const off = await r.setCheck('snd', false); await r.wait(1500); const afterOff = await sample(6);
  const avg = a => { a = a.filter(x => x != null); return a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(5) : null; };
  return { defaultChecked, toggle: on, offToggle: off, analysers: await r.page.evaluate(() => window.__harness.audio), contexts: ctxState, rms: { beforeOn: avg(offBefore), heat2: avg(low), heat10: avg(high), afterOff: avg(afterOff) }, ratioHeat10toHeat2: avg(low) ? +(avg(high) / avg(low)).toFixed(2) : null };
};

S.phone = async r => {
  await r.wait(2500); await r.shot('viewport'); await r.shot('fullpage', { fullPage: true });
  const ids = ['rpm', 'heat', 'thk', 'slice', 'auto', 'd3k', 'snd', 'speed', 'pause', 'reset', 'level', 'boardBtn', 'hRpm', 'hHeat', 'hDone', 'hServed', 'hGrams', 'hScore', 'hCrisp', 'hLeft', 'd3kInfo'];
  const m = await r.page.evaluate(ids => {
    const W = window.innerWidth, out = { innerWidth: W, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth, docHeight: document.documentElement.scrollHeight, items: {} };
    const canv = [...document.querySelectorAll('canvas')].map(c => c.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    out.canvas = canv ? { x: canv.x, y: canv.y + scrollY, w: canv.width, h: canv.height } : null;
    const vis = e => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05; };
    // a styled toggle hides its input; measure the visible thing a finger presses
    const hit = e => (e.type === 'checkbox' && !vis(e) && e.closest('label')) ? e.closest('label') : e;
    const rects = {};
    for (const id of ids) { const e0 = document.getElementById(id); if (!e0) { out.items[id] = null; continue; } const e = hit(e0); const r = e.getBoundingClientRect(); const box = { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; rects[id] = { box, e };
      out.items[id] = { box: [Math.round(box.x), Math.round(box.y), Math.round(box.w), Math.round(box.h)], visible: vis(e), clippedX: r.left < -0.5 || r.right > W + 0.5 }; }
    for (const id of ids) { const it = rects[id]; if (!it) continue; if (/^h[A-Z]/.test(id)) { out.items[id].reachable = 'n/a (readout)'; continue; } it.e.scrollIntoView({ block: 'center', inline: 'center' }); const r = it.e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); out.items[id].reachable = !!top && (it.e.contains(top) || top.contains(it.e) || (top.tagName === 'LABEL' && top.control === document.getElementById(id)) || (top.closest && top.closest('label') === it.e)); out.items[id].topElement = top ? (top.id || top.tagName.toLowerCase() + '.' + (top.className || '')).slice(0, 60) : null; }
    window.scrollTo(0, 0);
    const ov = [], ks = Object.keys(rects);
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const a = rects[ks[i]], b = rects[ks[j]]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue; const w = Math.min(a.box.x + a.box.w, b.box.x + b.box.w) - Math.max(a.box.x, b.box.x), h = Math.min(a.box.y + a.box.h, b.box.y + b.box.h) - Math.max(a.box.y, b.box.y); if (w > 1 && h > 1) ov.push([ks[i], ks[j], Math.round(w * h)]); }
    out.overlaps = ov; out.controlsBelowCanvas = canv ? ['rpm', 'heat', 'thk', 'slice'].filter(id => rects[id]).every(id => rects[id].box.y >= canv.y + scrollY + canv.height - 2) : null;
    return out;
  }, ids);
  await r.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await r.wait(500); await r.shot('scrolled-bottom');
  await r.page.evaluate(() => window.scrollTo(0, 0));
  m.pageScrolls = m.docHeight > (await r.page.evaluate(() => innerHeight)) + 1;
  // PROMPT.md phone layout: #menuBtn opens the sheet #menu, #d3kQuick sits beside Slice. A page without them is measured as it is (controls below the scene).
  m.menuBtn = await r.page.evaluate(() => !!document.getElementById('menuBtn'));
  m.d3kQuick = await r.page.evaluate(() => { const e = document.getElementById('d3kQuick'); if (!e) return null; const v = (e.type === 'checkbox' && e.closest('label')) ? e.closest('label') : e; const q = v.getBoundingClientRect(), s = document.getElementById('slice')?.getBoundingClientRect(); const top = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return { box: [q.x, q.y, q.width, q.height].map(Math.round), reachable: !!top && (v.contains(top) || top.contains(v)), besideSlice: !!s && Math.abs((q.y + q.height / 2) - (s.y + s.height / 2)) < Math.max(q.height, s.height) }; });
  const probe = list => r.page.evaluate(ids => Object.fromEntries(ids.map(id => { const e0 = document.getElementById(id); if (!e0) return [id, null]; const e = (e0.type === 'checkbox' && e0.closest('label')) ? e0.closest('label') : e0; e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); const top = q.width > 0 ? document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2) : null; return [id, { box: [q.x, q.y, q.width, q.height].map(Math.round), clippedX: q.left < -0.5 || q.right > innerWidth + 0.5, reachable: !!top && (e.contains(top) || top.contains(e) || (top.tagName === 'LABEL' && top.control === e0)) }]; })), list);
  const ctl = ['rpm', 'heat', 'thk', 'auto', 'd3k', 'snd', 'speed', 'pause', 'reset', 'level', 'boardBtn', 'slice'];
  if (m.menuBtn) {
    try { await r.page.locator('#menuBtn').click({ timeout: 2000 }); } catch (e) { r.notes.push('menu click failed ' + e.message.split('\n')[0]); }
    await r.wait(800); await r.shot('menu-open');
    m.inMenu = await probe(ctl); await r.shot('menu-open-after-scroll');
    m.sliceUncoveredWithMenuOpen = m.inMenu.slice?.reachable ?? null;
    await r.key('Escape'); await r.wait(600);
    m.menuClosesWithEscape = await r.page.evaluate(() => { const e = document.getElementById('menu'); if (!e) return null; const c = getComputedStyle(e), q = e.getBoundingClientRect(); return c.visibility === 'hidden' || c.display === 'none' || q.width === 0 || +c.opacity < 0.05; });
  }
  // how each control is reached: directly on the screen, through the menu sheet, or not at all
  m.reach = Object.fromEntries(ctl.map(id => { const d = m.items[id]; const viaMenu = m.inMenu?.[id]; if (!d && !viaMenu) return [id, 'missing']; if (d?.visible && d.reachable === true && !d.clippedX) return [id, 'direct']; if (viaMenu?.reachable && !viaMenu.clippedX) return [id, 'via menu']; if (id === 'd3k' && m.d3kQuick?.reachable) return [id, 'via d3kQuick']; return [id, 'UNREACHABLE']; }));
  m.optional = m.menuBtn ? null : 'no #menuBtn: measured as a page with the controls on the screen';
  return m;
};

// fixed gesture-defined camera views; both pages get the same gestures, the judge picks the frame that shows each part
S.views = async r => {
  await r.setRange('rpm', 10); await r.setRange('heat', 10); await r.setRange('thk', 8);
  await r.cook('views cooked (hDone >= 90)', T(20000, 5000));
  for (let i = 0; i < T(6, 2); i++) { await r.sliceAndWait(); await r.wait(T(2500, 800)); }
  const burst = []; await r.slice(); for (let i = 0; i < 6; i++) { burst.push(await r.shot(`default-midstroke-${i}`)); await r.wait(110); }
  await r.wait(1500); await r.shot('default');
  const strip = [];
  for (let i = 1; i <= 8; i++) { await r.drag(130, 0); await r.wait(500); strip.push(await r.shot(`orbit-${i * 130}px`)); }
  await r.drag(0, -220); await r.wait(500); const pitchA = await r.shot('pitch-dragup-220px');
  await r.drag(0, 440); await r.wait(500); const pitchB = await r.shot('pitch-dragdown-220px');
  await r.wheel(-150, 6); await r.wait(600); const lowZoom = await r.shot('pitch-dragdown-zoomin');
  await r.drag(0, -220); await r.wait(500);
  const zstrip = [];
  for (let i = 0; i < 8; i++) { if (i) await r.drag(130, 0); await r.wait(500); zstrip.push(await r.shot(`zoomin-orbit-${i * 130}px`)); }
  await r.drag(0, -260); await r.wait(500); const topZoom = await r.shot('zoomin-top-dragup-260px');
  await r.wheel(400, 15); await r.wait(600); const zoomOutMax = await r.shot('zoom-out-limit');
  await r.wheel(-400, 30); await r.wait(600); const zoomInMax = await r.shot('zoom-in-limit');
  await r.drag(0, 3000, 30); await r.wait(400); const pitchLimitDown = await r.shot('pitch-limit-dragdown');
  await r.drag(0, -6000, 30); await r.wait(400); const pitchLimitUp = await r.shot('pitch-limit-dragup');
  return { gestures: r.actions, burst, orbitStrip: strip, pitch: { dragUp: pitchA, dragDown: pitchB, dragDownZoomIn: lowZoom }, zoomStrip: zstrip, topZoom, limits: { zoomOutMax, zoomInMax, pitchLimitDown, pitchLimitUp },
    guide: { defaultMidCarve: burst, burnerCloseUp: zstrip, knifeArmCloseUp: zstrip, grateReservoirCloseUp: [lowZoom, pitchB], topFace: [topZoom, pitchA], pile: [lowZoom, pitchB], rearOrbit: strip, phone: 'phone-*.png' } };
};

// cooking pattern with the spit stopped, then turning, plus top-face before/after a side cut
S.cook = async r => {
  const out = {};
  await r.setRange('rpm', 0); await r.setRange('heat', 10); await r.setRange('thk', 12);
  await r.wait(T(25000, 6000)); out.stopped = await r.read();
  out.stoppedShots = [await r.shot('stopped-default')];
  for (let i = 1; i <= 3; i++) { await r.drag(260, 0); await r.wait(400); out.stoppedShots.push(await r.shot(`stopped-orbit-${i * 260}px`)); }
  await r.drag(-780, 0); await r.wait(300);
  await r.setRange('rpm', 6); await r.cook('cook turning (hDone >= 90)', T(30000, 5000)); out.turning = await r.read();
  await r.shot('turning-default'); await r.wheel(-150, 4); await r.wait(500); await r.shot('turning-zoom');
  await r.drag(0, -260); await r.wait(500); await r.shot('top-before-cut'); await r.drag(0, 520); await r.wait(500); await r.shot('top-before-cut-dragdown');
  await r.drag(0, -520); await r.wait(300);
  const c = await r.sliceAndWait(); out.cut = perSlice(c.ev)[0] || null; await r.wait(600);
  await r.shot('top-after-cut'); await r.drag(0, 520); await r.wait(500); await r.shot('top-after-cut-dragdown');
  out.afterCut = await r.read();
  return out;
};

// criterion 85: motion to watch. Set up in virtual time (a cooked cone, a few strokes), then in real time: a stroke and 8 frames
// ~70 ms apart (file names stay craft-motion-*). Runs alone: stutter is a real-time property.
S.motion = async r => {
  r.name = 'craft';
  await r.setRange('rpm', 10); await r.setRange('heat', 7); await r.setRange('thk', 8); await r.cook('motion cooked (hDone >= 80)', T(20000, 5000), 80);
  for (let i = 0; i < 3; i++) { await r.sliceAndWait(); await r.wait(600); }
  await r.realtime(true); await sleep(1500);
  const shots = []; await r.slice(); for (let i = 0; i < 8; i++) { shots.push(await r.shot(`motion-${i}`)); await sleep(70); }
  const f = await r.frames(true); await r.realtime(false); r.name = 'motion';
  return { shots, framesDuringBurst: frameStats(f) };
};

// ---------- runner ----------
const ORDER = ['static', 'd3k', 'motion', ...D3K_LEVELS.map(l => 'd3kLevel' + l), 'leaderboard', 'freeplay', 'depth', 'keyboard', 'pause', 'reset', 'auto', 'd3kUneven', 'd3koff', 'emptyFree', 'recess', 'blade', 'smoke', 'pace', 'speed', 'craft', 'levels', 'insane', 'multiplier', 'storageBlocked', 'sound', 'phone', 'views', 'cook'];
// Real time only where it is the thing measured:
//   static (5 s idle frame sample) and motion (criterion 85 burst) run alone, one after another, first; sound (real clock
//   throughout: audio is real time) runs after them, alone, so its page does not render during a frame sample.
//   d3k (free play; three real-time frame samples, criteria 8, 83, 84) runs beside the pool: during each sample every other
//   scenario holds still (GATE), so the sample is taken alone; between samples it is stepped like the rest.
// Everything else runs in virtual time; its numbers do not depend on machine load. --realtime: the old order, all of d3k and pace alone.
const ALONE = VIRTUAL ? ['static', 'motion', 'sound'] : ['static', 'd3k', 'motion', 'pace'];
const BESIDE = VIRTUAL ? ['d3k'] : [];
const NO_VCLOCK = ['sound'];
const BUDGET = { static: [60, 30], freeplay: [300, 90], depth: [360, 100], blade: [240, 90], smoke: [420, 120], pace: [150, 120], motion: [120, 60], speed: [400, 120], ...Object.fromEntries(D3K_LEVELS.map(l => ['d3kLevel' + l, [d3kLevelBox(l) + 120, 70]])), d3kUneven: [200, 70], emptyFree: [360, 60], recess: [300, 120], craft: [300, 90], keyboard: [260, 60], pause: [60, 40], reset: [60, 40], auto: [420, 80], d3k: [960, 70], d3koff: [90, 45], levels: [200, 60], insane: [200, 50], multiplier: [80, 40], leaderboard: [700, 90], storageBlocked: [60, 40], sound: [60, 40], phone: [60, 40], views: [180, 90], cook: [150, 70] };
const only = flags.only ? String(flags.only).split(',') : null, skip = flags.skip ? String(flags.skip).split(',') : [];
const plan = ORDER.filter(n => (!only || only.includes(n)) && !skip.includes(n));

// a scenario cut off by its time box keeps running against a closed context; its late failures are expected
process.on('unhandledRejection', e => { if (!/closed|Target|detached/i.test(String(e && e.message))) console.error('late error:', String(e && e.message || e).split('\n')[0]); });
// one browser per scenario: contexts of one browser share its GPU process, which serialises parallel stepping (3 shared: 2x slower each)
// Frame-time samples run while the pool is on hold: GATE.closed is a promise the other scenarios' steps wait on.
const GATE = { closed: null, release: null, inflight: 0, holds: 0, close() { if (!this.closed) { this.closed = new Promise(r => (this.release = r)); this.holds++; } }, open() { if (this.release) { this.release(); this.closed = null; this.release = null; } } };
const BROWSERS = new Set();
const launch = async () => { const b = await chromium.launch({ channel: CHANNEL || undefined, args: ARGS, headless: !flags.headed }); BROWSERS.add(b); b.on('disconnected', () => BROWSERS.delete(b)); return b; };
// release every Chromium at once on exit or interrupt (other jobs share the GPU)
const closeAll = () => Promise.all([...BROWSERS].map(b => b.close().catch(() => {})));
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { closeAll().finally(() => process.exit(130)); });
const browser = await launch();
const evidence = { page: PAGE, url: URL_, host: os.hostname(), startedAt: new Date().toISOString(), quick: QUICK, clock: VIRTUAL ? { mode: 'virtual', fps: +flags.vfps || 60, lowDpr: LOW_DPR } : { mode: 'real' }, browser: { channel: CHANNEL, args: ARGS, version: browser.version() }, harness: { file: path.basename(fileURLToPath(import.meta.url)), sha256: crypto.createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).update(fs.readFileSync(path.join(HERE, 'vclock.mjs'))).digest('hex').slice(0, 16) }, scenarios: {}, harnessErrors: [] };
const save = () => fs.writeFileSync(path.join(OUT, 'evidence.json'), JSON.stringify(evidence, null, 1));

const PAR = Math.max(1, +flags.parallel || 1); evidence.parallel = PAR;
async function runOne(name) {
  const t0 = Date.now(); log('scenario', name);
  const ctxOpts = name === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 };
  const own = await launch(), ctx = await own.newContext(ctxOpts);
  const virtual = VIRTUAL && !NO_VCLOCK.includes(name);
  if (virtual) await ctx.addInitScript(VCLOCK, { fps: +flags.vfps || 60, seed: 1 });
  await ctx.addInitScript(RECORDER);
  if (name === 'storageBlocked') await ctx.addInitScript(BLOCK_STORAGE);
  const page = await ctx.newPage();
  const r = new Run(name, ctx, page, virtual, { scale: ctxOpts.deviceScaleFactor, mobile: !!ctxOpts.isMobile });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') r.errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', e => r.errors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
  ctx.on('request', q => { const u = q.url(); if (!/^(file|data|blob|about):/.test(u)) r.requests.push(u.slice(0, 200)); });
  const rec = { ok: false };
  try {
    await page.goto(URL_, { waitUntil: 'load', timeout: 30000 });
    await r.wait(500);
    // wall-clock safety net per scenario; in virtual time the scenarios' own boxes are in page seconds, this only catches a hung page
    const budget = (flags.budget ? +flags.budget : !virtual ? (QUICK ? BUDGET[name][1] : BUDGET[name][0]) : /^d3k/.test(name) ? 2400 : name === 'speed' ? 1800 : name === 'leaderboard' || name === 'emptyFree' ? 1200 : 900) * 1000;
    let timer; const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`time box ${budget / 1000}s exceeded`)), budget); });
    rec.data = await Promise.race([S[name](r), timeout]); clearTimeout(timer);
    rec.ok = true;
  } catch (e) {
    rec.error = String(e && e.message || e).split('\n')[0];
    evidence.harnessErrors.push(`${name}: ${rec.error}`);
    try { await r.shot('at-error'); } catch {}
  }
  if (r.sampling) await r.sampleAlone(false);
  rec.seconds = Math.round((Date.now() - t0) / 1000); rec.clock = virtual ? 'virtual' : 'real'; rec.pageSeconds = Math.round(r.simMs / 1000); rec.realSeconds = Math.round(r.realMs / 1000); rec.consoleErrors = r.errors.slice(0, 50); rec.consoleErrorCount = r.errors.length; rec.externalRequests = r.requests; rec.missing = [...r.missing]; rec.paces = r.paces; rec.repressedSlices = r.repressed || 0; rec.shots = r.shots; rec.notes = r.notes;
  evidence.scenarios[name] = rec;
  await ctx.close().catch(() => {}); await own.close().catch(() => {});
  rec.ranAlone = ALONE.includes(name) || PAR === 1 || (BESIDE.includes(name) && rec.ok && (rec.data?.frameSampling?.samples || []).length > 0 && (rec.data.frameSampling.samples.every(x => x.poolHeld)));
  save(); log(' ', name, rec.ok ? 'ok' : 'ERROR ' + rec.error, `${rec.seconds}s wall, ${rec.pageSeconds}s page`, `console errors ${r.errors.length}`, `shots ${r.shots.length}`, rec.missing.length ? 'missing ' + rec.missing.join(',') : '');
}
for (const name of plan.filter(n => ALONE.includes(n))) await runOne(name);
const queue = plan.filter(n => !ALONE.includes(n) && !BESIDE.includes(n));
await Promise.all([...plan.filter(n => BESIDE.includes(n)).map(n => runOne(n)), ...Array.from({ length: PAR }, async () => { while (queue.length) await runOne(queue.shift()); })]);
await browser.close();
evidence.finishedAt = new Date().toISOString();
evidence.totalSeconds = Math.round((Date.parse(evidence.finishedAt) - Date.parse(evidence.startedAt)) / 1000);
save();
log('done', evidence.totalSeconds + 's', 'harness errors:', evidence.harnessErrors.length);
await closeAll();
