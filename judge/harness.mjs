#!/usr/bin/env node
// Doner 3000 Benchmark harness.
//   node harness.mjs <page.html> <outdir> [--quick] [--only=a,b] [--skip=a,b]
// Drives ONE page through fixed scenarios using only the public interface named in PROMPT.md
// (element ids, window.__score / __reviews / __reactions, Space / P keys, canvas drag and wheel)
// and writes <outdir>/evidence.json plus screenshots in <outdir>/shots/.
// It records; it never decides a verdict.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flags = Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [PAGE_ARG, OUT_ARG] = argv.filter(a => !a.startsWith('--'));
if (!PAGE_ARG || !OUT_ARG) { console.error('usage: node harness.mjs <page.html> <outdir> [--quick] [--only=a,b] [--skip=a,b] [--headed]'); process.exit(2); }
const PAGE = path.resolve(PAGE_ARG), OUT = path.resolve(OUT_ARG), SHOTS = path.join(OUT, 'shots');
const QUICK = !!flags.quick;
fs.mkdirSync(SHOTS, { recursive: true });

const PW_DIR = process.env.PLAYWRIGHT_DIR || path.join(HERE, 'node_modules');
const { chromium } = createRequire(path.join(path.resolve(PW_DIR), 'noop.js'))('playwright');
const CHANNEL = process.env.HARNESS_CHANNEL ?? 'chromium';
const ARGS = flags.args ? String(flags.args).split(',') : process.env.HARNESS_CHROMIUM_ARGS ? process.env.HARNESS_CHROMIUM_ARGS.split(/[ ,]+/).filter(Boolean) : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const URL_ = 'file://' + PAGE;
const T = (full, quick) => (QUICK ? quick : full);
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
  const near = id => { const e = $(id); if (!e) return null; const l = document.querySelector(`label[for="${id}"]`); return ((l && l.textContent) || (e.closest('label') || e.parentElement || e).textContent || '').trim().replace(/\s+/g, ' '); };
  const snap = () => { try { return window.__score ? JSON.parse(JSON.stringify(window.__score)) : null; } catch (e) { return { unserialisable: String(e) }; } };
  const chip = id => { const e = $(id); return e ? ((e.closest('.chip') || e.parentElement || e).textContent || '').trim().replace(/\s+/g, ' ') : null; };
  H.read = () => ({ hRpm: txt('hRpm'), hHeat: txt('hHeat'), hDone: txt('hDone'), hDoneChip: chip('hDone'), hServed: txt('hServed'), hGrams: txt('hGrams'), hScore: txt('hScore'), hCrisp: txt('hCrisp'), hLeft: txt('hLeft'), d3kInfo: txt('d3kInfo'),
    thkText: near('thk'), autoText: near('auto'), rpm: $('rpm') && { v: $('rpm').value, dis: $('rpm').disabled }, heat: $('heat') && { v: $('heat').value, dis: $('heat').disabled }, thk: $('thk') && { v: $('thk').value, dis: $('thk').disabled },
    auto: $('auto') && { on: $('auto').checked, dis: $('auto').disabled }, d3k: $('d3k') && { on: $('d3k').checked, dis: $('d3k').disabled }, level: $('level') && $('level').value,
    score: snap(), nReviews: Array.isArray(window.__reviews) ? window.__reviews.length : null, nReactions: Array.isArray(window.__reactions) ? window.__reactions.length : null, now: performance.now() - H.t0 });
  let lastS = null, lastSl, lastSc = null, lastInfo, started = false;
  setInterval(() => {
    const now = performance.now() - H.t0, s = txt('hServed'), sc = snap(), sl = sc && sc.slices;
    if (started && (s !== lastS || sl !== lastSl)) H.events.push({ t: now, served: s, crisp: txt('hCrisp'), grams: txt('hGrams'), done: txt('hDone'), left: txt('hLeft'), rpm: txt('hRpm'), heat: txt('hHeat'), hScore: txt('hScore'), thkText: near('thk'), info: txt('d3kInfo'), sc, prev: lastSc, nReviews: Array.isArray(window.__reviews) ? window.__reviews.length : null, nReactions: Array.isArray(window.__reactions) ? window.__reactions.length : null });
    started = true; lastS = s; lastSl = sl; lastSc = sc;
    const i = txt('d3kInfo'); if (i !== lastInfo) { H.info.push({ t: now, text: i }); lastInfo = i; if (H.info.length > 5000) H.info.splice(0, 1000); }
  }, 40);
  let lf = 0; const loop = t => { if (lf) H.frames.push(+(t - lf).toFixed(2)); lf = t; if (H.frames.length > 300000) H.frames.splice(0, 100000); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
};
const BLOCK_STORAGE = () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); };

// ---------- helpers ----------
const num = s => { if (s == null) return null; const m = String(s).replace(/,(?=\d{3}\b)/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const grams = s => { const n = num(s); if (n == null) return null; return /kg/i.test(s) ? n * 1000 : n; };
const Q = d => d < 95 ? Math.max(-1, (d - 70) / 25) : d > 99 ? Math.max(-1, (110 - d) / 11) : 1; // success of a slice, PROMPT.md
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const stats = a => { a = a.filter(x => typeof x === 'number' && isFinite(x)); if (!a.length) return { n: 0 }; const m = a.reduce((x, y) => x + y, 0) / a.length; return { n: a.length, mean: +m.toFixed(2), min: Math.min(...a), max: Math.max(...a), sd: +Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length).toFixed(2) }; };
const frameStats = f => { f = f.filter(x => x > 0 && x < 5000); if (!f.length) return { n: 0 }; const tot = f.reduce((a, b) => a + b, 0); return { n: f.length, fps: +(1000 * f.length / tot).toFixed(1), p50: pct(f, 50), p95: pct(f, 95), p99: pct(f, 99), max: Math.max(...f), over33ms: f.filter(x => x > 33.4).length, over50ms: f.filter(x => x > 50).length, over100ms: f.filter(x => x > 100).length, seconds: +(tot / 1000).toFixed(1) }; };

class Run {
  constructor(name, ctx, page) { this.name = name; this.ctx = ctx; this.page = page; this.shots = []; this.errors = []; this.requests = []; this.missing = new Set(); this.notes = []; this.actions = []; }
  async exists(id) { const ok = await this.page.evaluate(id => !!document.getElementById(id), id).catch(() => false); if (!ok) this.missing.add(id); return ok; }
  read() { return this.page.evaluate(() => window.__harness ? window.__harness.read() : null); }
  async shot(name, opts = {}) { const file = `${this.name}-${name}.png`; try { await this.page.screenshot({ path: path.join(SHOTS, file), ...opts }); this.shots.push(file); } catch (e) { this.notes.push(`screenshot ${name} failed: ${e.message.split('\n')[0]}`); } return file; }
  async shotEl(id, name) { const file = `${this.name}-${name}.png`; try { await this.page.locator('#' + id).screenshot({ path: path.join(SHOTS, file), timeout: 3000 }); this.shots.push(file); } catch (e) { this.notes.push(`element screenshot ${id} failed: ${e.message.split('\n')[0]}`); } return file; }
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
  async waitEvent(n0, ms = 4000) { const t = Date.now(); while (Date.now() - t < ms) { const n = await this.page.evaluate(() => window.__harness.events.length); if (n > n0) return true; await sleep(60); } return false; }
  nEvents() { return this.page.evaluate(() => window.__harness.events.length); }
  events(from = 0) { return this.page.evaluate(f => window.__harness.events.slice(f), from); }
  async sliceAndWait(ms = 4000) { const n0 = await this.nEvents(); const how = await this.slice(); const ok = await this.waitEvent(n0, ms); await sleep(250); const ev = await this.events(n0); return { how, ok, ev }; }
  hooks() { return this.page.evaluate(() => ({ score: (() => { try { return JSON.parse(JSON.stringify(window.__score ?? null)); } catch { return 'unserialisable'; } })(), reviews: (() => { try { return JSON.parse(JSON.stringify(window.__reviews ?? null)); } catch { return 'unserialisable'; } })(), reactions: (() => { try { return JSON.parse(JSON.stringify(window.__reactions ?? null)); } catch { return 'unserialisable'; } })() })); }
  frames(reset) { return this.page.evaluate(r => { const f = window.__harness.frames.slice(); if (r) window.__harness.frames.length = 0; return f; }, reset); }
  visibleLines() { return this.page.evaluate(() => (document.body.innerText || '').split('\n').map(s => s.trim()).filter(Boolean)); }
  async canvasBox() { return this.page.evaluate(() => { let best = null, area = 0; for (const c of document.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(); if (r.width * r.height > area) { area = r.width * r.height; best = { x: r.x, y: r.y, w: r.width, h: r.height }; } } return best; }); }
  async drag(dx, dy, steps = 12) { const b = await this.canvasBox(); if (!b) return false; const x = b.x + b.w / 2, y = b.y + b.h / 2; await this.page.mouse.move(x, y); await this.page.mouse.down(); await this.page.mouse.move(x + dx, y + dy, { steps }); await this.page.mouse.up(); this.actions.push(`drag ${dx},${dy}`); return true; }
  async wheel(dy, n = 1) { const b = await this.canvasBox(); if (!b) return false; await this.page.mouse.move(b.x + b.w / 2, b.y + b.h / 2); for (let i = 0; i < n; i++) { await this.page.mouse.wheel(0, dy); await sleep(40); } this.actions.push(`wheel ${dy}x${n}`); return true; }
  async waitLeft(pred, ms) { const t = Date.now(); while (Date.now() - t < ms) { const r = await this.read(); if (pred(r)) return r; await sleep(500); } return null; }
}

const textDiff = (a, b) => { const A = new Set(a); return b.filter(x => !A.has(x)).slice(0, 80); };
const perSlice = evs => evs.map(e => {
  const d = num(e.crisp), sc = e.sc && typeof e.sc === 'object' ? e.sc : null, pv = e.prev && typeof e.prev === 'object' ? e.prev : null;
  const row = { t: +(e.t / 1000).toFixed(2), served: num(e.served), doneness: d, grams: grams(e.grams), left: num(e.left), rpm: num(e.rpm), thkText: e.thkText, hScore: e.hScore };
  if (sc) { row.slices = sc.slices; row.mult = sc.multiplier; row.lastCut = sc.lastCut; row.slicePoints = sc.slicePoints; row.timePenalty = sc.timePenalty; row.score = sc.score; row.elapsed = sc.elapsed; row.hookGrams = sc.grams; }
  if (sc && pv && typeof sc.slicePoints === 'number' && typeof pv.slicePoints === 'number') {
    row.dPoints = +(sc.slicePoints - pv.slicePoints).toFixed(3); row.dSlices = typeof sc.slices === 'number' && typeof pv.slices === 'number' ? +(sc.slices - pv.slices).toFixed(3) : null;
    if (d != null && typeof sc.multiplier === 'number') { const frac = row.dSlices != null && row.dSlices > 0 && row.dSlices <= 1 ? row.dSlices : 1; row.expectedPoints = +(10 * Q(d) * sc.multiplier * frac).toFixed(3); }
  }
  if (sc && typeof sc.score === 'number' && typeof sc.slicePoints === 'number' && typeof sc.timePenalty === 'number') row.scoreIdentity = +(sc.score - Math.max(0, sc.slicePoints - sc.timePenalty)).toFixed(3);
  return row;
});
const seqSummary = rows => { const d = rows.map(r => r.doneness).filter(x => x != null); return { n: d.length, seq: d, stats: stats(d), in90_110: d.filter(x => x >= 90 && x <= 110).length, in95_99: d.filter(x => x >= 95 && x <= 99).length, over110: d.filter(x => x > 110).length, under70: d.filter(x => x < 70).length, first3: d.slice(0, 3) }; };

// ---------- scenarios ----------
const S = {};

S.static = async r => {
  const p = r.page; await sleep(3000);
  const src = fs.readFileSync(PAGE, 'utf8');
  const urls = [...new Set((src.match(/https?:\/\/[^\s"'`)<>]+/g) || []))];
  const ids = ['rpm', 'heat', 'thk', 'slice', 'auto', 'd3k', 'snd', 'pause', 'reset', 'level', 'boardBtn', 'hRpm', 'hHeat', 'hDone', 'hServed', 'hGrams', 'hScore', 'hCrisp', 'hLeft', 'd3kInfo'];
  const elements = await p.evaluate(ids => Object.fromEntries(ids.map(id => { const e = document.getElementById(id); if (!e) return [id, null]; const r = e.getBoundingClientRect(); return [id, { tag: e.tagName.toLowerCase(), type: e.type || null, min: e.min ?? null, max: e.max ?? null, step: e.step ?? null, value: e.value ?? null, checked: e.checked ?? null, disabled: !!e.disabled, text: (e.textContent || '').trim().slice(0, 120), visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden', box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }]; })), ids);
  for (const [id, v] of Object.entries(elements)) if (!v) r.missing.add(id);
  const levelOptions = await p.evaluate(() => { const s = document.getElementById('level'); return s ? [...s.options].map(o => ({ value: o.value, text: o.text })) : null; });
  const hooks = await r.hooks();
  const lines = await r.visibleLines();
  const attrs = await p.evaluate(() => [...document.querySelectorAll('*')].flatMap(e => ['title', 'aria-label', 'placeholder', 'alt'].map(a => e.getAttribute(a)).filter(Boolean)));
  const scoreWord = [...lines, ...attrs].filter(l => /score/i.test(l));
  const brands = ['yelp', 'tripadvisor', 'trustpilot', 'google review', 'google maps', 'opentable', 'zomato', 'foursquare', 'lieferando', 'deliveroo', 'ubereats', 'uber eats'];
  const brandHits = brands.filter(b => src.toLowerCase().includes(b) || lines.join(' ').toLowerCase().includes(b));
  const gl = await p.evaluate(() => window.__harness.gl);
  await sleep(T(8000, 3000));
  const idle = frameStats(await r.frames(true));
  await r.shot('load');
  return {
    file: { bytes: src.length, sha256: crypto.createHash('sha256').update(src).digest('hex'), scriptSrc: (src.match(/<script[^>]*\bsrc\s*=/gi) || []).length, linkHref: (src.match(/<link[^>]*\bhref\s*=/gi) || []).length, importStmt: (src.match(/\bimport\s*(\(|[\w{*][^;]*from\s)/g) || []).length, fetchLike: (src.match(/\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|new\s+EventSource|importScripts/g) || []).length, urlsInSource: urls.slice(0, 40), siblingFiles: fs.readdirSync(path.dirname(PAGE)).slice(0, 50) },
    canvasContexts: gl, elements, levelOptions, hookTypes: { __score: typeof hooks.score, __scoreKeys: hooks.score && typeof hooks.score === 'object' ? Object.keys(hooks.score) : null, __reviews: Array.isArray(hooks.reviews) ? 'array' : typeof hooks.reviews, __reactions: Array.isArray(hooks.reactions) ? 'array' : typeof hooks.reactions },
    initial: await r.read(), scoreWordVisible: scoreWord, reviewBrandHits: brandHits, idleFrames: idle, title: await p.title(),
  };
};

S.freeplay = async r => {
  const out = { steps: [] };
  // 1. a deliberately raw slice: no heat, thickest slice, cut at once
  await r.setRange('heat', 0); await r.setRange('rpm', 6); await r.setRange('thk', 15); await sleep(800);
  out.steps.push({ step: 'raw', before: await r.read(), cut: (await r.sliceAndWait()).ok, after: await r.read() });
  await r.shot('raw-slice');
  // 2. ordinary cooking, then three slices
  await r.setRange('heat', 7); await r.setRange('rpm', 6); await r.setRange('thk', 6);
  await sleep(T(40000, 5000)); out.steps.push({ step: 'cooked-before', read: await r.read() });
  for (let i = 0; i < T(3, 2); i++) { await r.sliceAndWait(); await sleep(T(4000, 1000)); }
  await r.shot('cooked-slices');
  // 3. deliberately burnt: high heat, slow spin, wait for the surface to char, then a thin slice
  await r.setRange('heat', 10); await r.setRange('rpm', 4); await r.setRange('thk', 3);
  const charred = await r.waitLeft(x => num(x.hDone) >= 115, T(120000, 6000));
  out.steps.push({ step: 'burn-wait', reachedOver115: !!charred, read: await r.read() });
  await r.shot('burnt-before');
  for (let i = 0; i < 2; i++) { await r.sliceAndWait(); await sleep(1500); }
  await r.shot('burnt-slices');
  // 4. thickness vs grams: one 3 mm and one 15 mm slice in a row
  await r.setRange('thk', 3); await r.sliceAndWait(); await sleep(T(1200, 600)); await r.setRange('thk', 15); await r.sliceAndWait(); await sleep(T(6000, 2000));
  await r.shot('reviews');
  const rows = perSlice(await r.events());
  const hk = await r.hooks();
  const reviews = Array.isArray(hk.reviews) ? hk.reviews : [];
  return { ...out, slices: rows, sequence: seqSummary(rows), reviews, reviewsVsDoneness: reviews.map(v => ({ slice: v.slice, stars: v.stars, doneness: v.doneness, text: String(v.text).slice(0, 120) })), finalScore: hk.score, final: await r.read(),
    gramsVsThickness: rows.map((x, i) => ({ slice: i + 1, thkText: x.thkText, dGrams: i ? +((x.grams ?? 0) - (rows[i - 1].grams ?? 0)).toFixed(1) : x.grams })) };
};

S.depth = async r => {
  // two fresh cones cooked identically, cut once at 3 mm and once at 15 mm; second cut right after shows the exposed meat
  const res = {};
  for (const thk of [3, 15]) {
    if (thk === 15) { await r.page.reload(); await sleep(1500); }
    await r.setRange('rpm', 10); await r.setRange('heat', 10); await r.setRange('thk', thk);
    await sleep(T(30000, 6000));
    const before = await r.read(); const c1 = await r.sliceAndWait(); await sleep(300); const after = await r.read(); await sleep(1700); const after2s = await r.read();
    await r.shot(`after-${thk}mm`);
    const c2 = await r.sliceAndWait();
    res[thk + 'mm'] = { doneBefore: num(before.hDone), doneAfter300ms: num(after.hDone), doneAfter2s: num(after2s.hDone), firstSlice: perSlice(c1.ev)[0] || null, secondSlice: perSlice(c2.ev)[0] || null };
  }
  return res;
};

S.keyboard = async r => {
  const out = { space: [], p: [] };
  await r.setRange('heat', 7); await r.setRange('rpm', 8); await r.setRange('thk', 4); await sleep(1500);
  const targets = QUICK ? ['body', 'rpm', 'slice', 'level'] : ['body', 'rpm', 'heat', 'thk', 'level', 'slice', 'pause', 'reset', 'boardBtn', 'auto', 'd3k', 'snd'];
  for (const t of targets) {
    if (t !== 'body' && !(await r.exists(t))) { out.space.push({ focus: t, missing: true }); continue; }
    await r.page.evaluate(t => { if (t === 'body') { document.activeElement && document.activeElement.blur(); } else document.getElementById(t).focus(); }, t);
    const st0 = await r.read(); const n0 = await r.nEvents();
    const focused = await r.page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));
    await r.key('Space'); const got = await r.waitEvent(n0, 3500); await sleep(300); const st1 = await r.read();
    out.space.push({ focus: t, focused, sliced: got, servedBefore: st0.hServed, servedAfter: st1.hServed, leftBefore: st0.hLeft, leftAfter: st1.hLeft, sideEffects: { auto: [st0.auto?.on, st1.auto?.on], d3k: [st0.d3k?.on, st1.d3k?.on], level: [st0.level, st1.level], paused: [st0.score?.elapsed, st1.score?.elapsed] } });
    // undo any toggle the Space caused so the next target starts from the same state
    if (st1.auto?.on && !st0.auto?.on) await r.setCheck('auto', false);
    if (st1.d3k?.on && !st0.d3k?.on) await r.setCheck('d3k', false);
    await sleep(T(1800, 1200));
  }
  for (const t of QUICK ? ['body', 'rpm'] : ['body', 'rpm', 'level', 'slice', 'snd']) {
    if (t !== 'body' && !(await r.exists(t))) { out.p.push({ focus: t, missing: true }); continue; }
    await r.page.evaluate(t => { if (t === 'body') { document.activeElement && document.activeElement.blur(); } else document.getElementById(t).focus(); }, t);
    const a = await r.read(); await r.key('p'); await sleep(1500); const b = await r.read(); await sleep(1500); const c = await r.read();
    const pausedProbe = { elapsed: [a.score?.elapsed, b.score?.elapsed, c.score?.elapsed], pauseText: await r.page.evaluate(() => document.getElementById('pause')?.textContent.trim()) };
    await r.key('p'); await sleep(1500); const d = await r.read();
    out.p.push({ focus: t, ...pausedProbe, afterSecondP: d.score?.elapsed, pauseTextAfter: await r.page.evaluate(() => document.getElementById('pause')?.textContent.trim()), hRpm: [a.hRpm, c.hRpm, d.hRpm] });
  }
  return out;
};

S.pause = async r => {
  const out = {};
  const lv = await r.setLevel(1); out.level = lv; await r.setRange('thk', 6);
  await sleep(4000);
  const a = await r.read(); await sleep(3000); const b = await r.read();
  out.running = { wall: 3, elapsed: [a.score?.elapsed, b.score?.elapsed], timePenalty: [a.score?.timePenalty, b.score?.timePenalty], hScore: [a.hScore, b.hScore] };
  out.pauseClick = await r.click('pause'); await sleep(500);
  const c = await r.read(); await r.shot('paused-1'); await sleep(1500); await r.shot('paused-2'); await sleep(1500); const d = await r.read();
  const n0 = await r.nEvents(); await r.slice(); const slicedWhilePaused = await r.waitEvent(n0, 2000);
  out.paused = { wall: 3, elapsed: [c.score?.elapsed, d.score?.elapsed], timePenalty: [c.score?.timePenalty, d.score?.timePenalty], hRpm: [c.hRpm, d.hRpm], pauseText: await r.page.evaluate(() => document.getElementById('pause')?.textContent.trim()), slicedWhilePaused };
  await r.click('pause'); await sleep(3000); const e = await r.read();
  out.resumed = { elapsed: [d.score?.elapsed, e.score?.elapsed], hRpm: e.hRpm };
  return out;
};

S.reset = async r => {
  await r.setRange('heat', 10); await r.setRange('rpm', 10); await r.setRange('thk', 10); await sleep(T(12000, 6000));
  await r.sliceAndWait(); await sleep(1500); await r.sliceAndWait();
  const before = await r.read(); await r.shot('before');
  const click = await r.click('reset'); await sleep(1200); const after = await r.read(); await r.shot('after');
  return { click, before, after };
};

S.auto = async r => {
  const settings = QUICK ? [[30, 10, 3]] : [[30, 10, 3], [4, 7, 8], [15, 5, 15]];
  const res = [];
  for (const [rpm, heat, thk] of settings) {
    if (res.length) { await r.page.reload(); await sleep(1500); }
    await r.setRange('rpm', rpm); await r.setRange('heat', heat); await r.setRange('thk', thk);
    const on = await r.setCheck('auto', true); await sleep(1500);
    const plan = (await r.read()).autoText;
    let maxDone = 0, words = new Set(); const t0 = Date.now();
    while (Date.now() - t0 < T(100000, 20000)) { const x = await r.read(); maxDone = Math.max(maxDone, num(x.hDone) ?? 0); const w = (x.hDoneChip || x.hDone || '').match(/\b(raw|golden|crispy|charred|burnt)\b/gi); if (w) w.forEach(v => words.add(v.toLowerCase())); if (num(x.hLeft) === 0) break; await sleep(500); }
    const tag = `r${rpm}-h${heat}-t${thk}`;
    await r.shot(tag + '-end'); await r.wheel(-150, 4); await sleep(800); await r.shot(tag + '-end-zoom'); await r.drag(260, 0); await sleep(800); await r.shot(tag + '-end-zoom-orbit');
    const rows = perSlice(await r.events());
    res.push({ setting: { rpm, heat, thk }, toggle: on, planText: plan, seconds: Math.round((Date.now() - t0) / 1000), sequence: seqSummary(rows), maxSurfaceDoneness: maxDone, doneWordsSeen: [...words], final: await r.read() });
  }
  return { runs: res };
};

S.d3k = async r => {
  const out = { samples: [], shotsAtLeft: {} };
  await sleep(1000); out.before = await r.read(); await r.frames(true);
  out.toggle = await r.setCheck('d3k', true);
  const t0 = Date.now(); let emptyAt = null, emptyPage = null; const marks = [75, 50, 25, 10];
  while (Date.now() - t0 < T(420000, 25000)) {
    const x = await r.read(); const left = num(x.hLeft);
    out.samples.push({ t: +((Date.now() - t0) / 1000).toFixed(1), rpm: x.rpm, heat: x.heat, thk: x.thk, thkText: x.thkText, hRpm: x.hRpm, hHeat: x.hHeat, left: x.hLeft, info: x.d3kInfo, d3k: x.d3k });
    for (const m of marks) if (left != null && left <= m && !out.shotsAtLeft[m]) { out.shotsAtLeft[m] = await r.shot(`left-${m}`); }
    if (left === 0 && emptyAt == null) { emptyAt = Date.now(); emptyPage = x.now / 1000; }
    if (emptyAt && Date.now() - emptyAt > 10000) break;
    await sleep(500);
  }
  out.seconds = Math.round((Date.now() - t0) / 1000); out.emptyAfterSeconds = emptyAt ? Math.round((emptyAt - t0) / 1000) : null;
  out.frames = frameStats(await r.frames(false));
  out.end = await r.read(); await r.shot('end'); await r.wheel(-150, 4); await sleep(600); await r.shot('end-zoom');
  const rows = perSlice(await r.events());
  const gaps = rows.slice(1).map((x, i) => +(x.t - rows[i].t).toFixed(2));
  const info = await r.page.evaluate(() => window.__harness.info);
  const infoGaps = info.slice(1).map((x, i) => x.t - info[i].t);
  return { ...out, slices: rows, sequence: seqSummary(rows), gapsBetweenSlices: { stats: stats(gaps), max: gaps.length ? Math.max(...gaps) : null }, lastSliceToEmpty: emptyPage != null && rows.length ? +(emptyPage - rows[rows.length - 1].t).toFixed(1) : null,
    thicknessTexts: [...new Set(rows.map(x => x.thkText))].slice(0, 60), statusLine: { changes: info.length, distinct: new Set(info.map(x => x.text)).size, changesUnder500ms: infoGaps.filter(g => g < 500).length, texts: [...new Set(info.map(x => x.text))].slice(0, 40) } };
};

S.d3koff = async r => {
  await sleep(800);
  await r.setCheck('d3k', true); await sleep(T(25000, 7000));
  const during = await r.read(); await r.shot('during');
  const off = await r.setCheck('d3k', false); const samples = [];
  for (let i = 0; i < T(8, 4); i++) { await sleep(500); samples.push(await r.read()); }
  await r.shot('after-off');
  const set = { rpm: await r.setRange('rpm', 5), heat: await r.setRange('heat', 4), thk: await r.setRange('thk', 9) };
  await sleep(T(2500, 1200)); const manual = await r.sliceAndWait();
  return { during, off, samplesAfterOff: samples.map(x => ({ t: x.now, rpm: x.rpm, heat: x.heat, thk: x.thk, hRpm: x.hRpm, hHeat: x.hHeat, info: x.d3kInfo, d3k: x.d3k, auto: x.auto })), manualSet: set, manualSliceAfterOff: manual.ok, final: await r.read() };
};

S.levels = async r => {
  const opts = await r.page.evaluate(() => { const s = document.getElementById('level'); return s ? [...s.options].map(o => o.value) : []; });
  const want = QUICK ? ['1', '10', '11'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
  const res = [];
  for (const v of want) {
    if (!opts.includes(v)) { res.push({ level: v, missingOption: true }); continue; }
    await r.setLevel(v); await sleep(v === '11' ? T(6000, 4500) : T(4000, 3000));
    const x = await r.read();
    const autoTry = await r.setCheck('auto', true); const autoAfter = (await r.read()).auto; if (autoAfter?.on) await r.setCheck('auto', false);
    const tryUnlock = { rpm: await r.setRange('rpm', 1), heat: await r.setRange('heat', 1) }; await sleep(300); const y = await r.read();
    // put back whatever the unlock attempt changed, so the next level starts from the level's own values
    if (!tryUnlock.rpm.disabled && x.rpm) await r.setRange('rpm', x.rpm.v); if (!tryUnlock.heat.disabled && x.heat) await r.setRange('heat', x.heat.v);
    const styles = await r.page.evaluate(() => Object.fromEntries(['rpm', 'heat'].map(id => { const e = document.getElementById(id); if (!e) return [id, null]; const c = getComputedStyle(e); return [id, { accentColor: c.accentColor, background: c.background.slice(0, 200), boxShadow: c.boxShadow, filter: c.filter, color: c.color, borderColor: c.borderColor, outline: c.outline, className: e.className }]; })));
    let shots = null;
    if (v === '10' || v === '11') shots = { rpm: await r.shotEl('rpm', `L${v}-rpm-slider`), heat: await r.shotEl('heat', `L${v}-heat-slider`), panel: await r.shot(`L${v}`) };
    res.push({ level: v, rpm: x.rpm, heat: x.heat, thk: x.thk, hRpm: x.hRpm, hHeat: x.hHeat, multiplier: x.score?.multiplier, hookLevel: x.score?.level, mode: x.score?.mode, hScore: x.hScore, left: x.hLeft, auto: autoAfter, autoClick: autoTry, afterUnlockAttempt: { rpm: y.rpm, heat: y.heat }, styles, shots });
  }
  // Döner 3000 inside a level carves at the level speed
  const d3kAtLevel = [];
  for (const v of QUICK ? ['2'] : ['2', '11']) { if (!opts.includes(v)) continue; await r.setLevel(v); await sleep(1000); await r.setCheck('d3k', true); await sleep(T(7000, 5000)); const x = await r.read(); d3kAtLevel.push({ level: v, hRpm: x.hRpm, rpm: x.rpm, heat: x.heat, hHeat: x.hHeat, info: x.d3kInfo }); await r.setCheck('d3k', false); await sleep(800); }
  // limits outside Insane: try to push free play beyond 30 RPM and heat 10, and leave Insane for level 10
  await r.setLevel(0); await sleep(500);
  const push = { rpm: await r.setRange('rpm', 50), heat: await r.setRange('heat', 15) }; await sleep(T(5000, 3000));
  const free = await r.read();
  let afterInsane = null;
  if (opts.includes('11') && opts.includes('10')) { await r.setLevel(11); await sleep(T(4000, 2500)); await r.setLevel(10); const ss = []; for (let i = 0; i < T(8, 4); i++) { await sleep(500); const z = await r.read(); ss.push({ hRpm: num(z.hRpm), hHeat: num(z.hHeat) }); } afterInsane = { maxRpm: Math.max(...ss.map(s => s.hRpm ?? 0)), maxHeat: Math.max(...ss.map(s => s.hHeat ?? 0)), samples: ss }; }
  return { options: opts, levels: res, d3kAtLevel, freePlayPush: { set: push, hRpm: free.hRpm, hHeat: free.hHeat, rpm: free.rpm, heat: free.heat }, insaneToLevel10: afterInsane };
};

S.insane = async r => {
  const lv = await r.setLevel(11); await r.setRange('thk', 3); await sleep(T(5000, 3500));
  const st = await r.read(); const cuts = []; let shot = false;
  for (let i = 0; i < T(25, 5); i++) {
    const h0 = (await r.hooks()).reactions; const n0 = Array.isArray(h0) ? h0.length : 0;
    const c = await r.sliceAndWait(5000); await sleep(400);
    const h = await r.hooks(); const newR = Array.isArray(h.reactions) ? h.reactions.slice(n0) : [];
    if (newR.length && !shot) { await r.shot('reaction'); shot = true; }
    const row = perSlice(c.ev).slice(-1)[0] || null;
    cuts.push({ i, doneness: row?.doneness ?? null, lastCut: h.score?.lastCut ?? null, newReactions: newR, hRpm: row?.rpm });
    await sleep(T(1000 + (i % 3) * 600, 600));
  }
  const h = await r.hooks(); await r.shot('end');
  const texts = Array.isArray(h.reactions) ? h.reactions.map(x => x.text) : [];
  return { level: lv, start: { hRpm: st.hRpm, hHeat: st.hHeat, multiplier: st.score?.multiplier, rpm: st.rpm, heat: st.heat }, cuts, reactions: h.reactions, distinctReactionTexts: [...new Set(texts)].length, hypeVisibleText: (await r.visibleLines()).filter(l => /!/.test(l)).slice(0, 10) };
};

S.multiplier = async r => {
  const res = [];
  await r.setRange('heat', 5); await r.setRange('thk', 5);
  for (const rpm of QUICK ? [3, 30] : [3, 12, 21, 30]) {
    await r.setRange('rpm', rpm); await sleep(T(4500, 3500));
    const before = await r.read(); const c = await r.sliceAndWait(); const row = perSlice(c.ev)[0] || null; const after = await r.read();
    res.push({ rpmSet: rpm, hRpmAtCut: before.hRpm, multiplierBefore: before.score?.multiplier, multiplierAfter: after.score?.multiplier, hScore: after.hScore, slice: row });
    await sleep(1500);
  }
  return { points: res };
};

S.leaderboard = async r => {
  const opts = await r.page.evaluate(() => { const s = document.getElementById('level'); return s ? [...s.options].map(o => o.value) : []; });
  const lv = opts.includes('11') ? '11' : opts.includes('10') ? '10' : null; const out = { level: lv };
  if (!lv) { out.note = 'no level option 10 or 11'; return out; }
  await r.setLevel(lv); await r.setRange('thk', 15); await sleep(2000);
  const startLines = await r.visibleLines(); const t0 = Date.now(); let cuts = 0, x;
  while (Date.now() - t0 < T(240000, 20000)) { const c = await r.sliceAndWait(5000); cuts++; x = await r.read(); if (num(x.hLeft) === 0) break; if (!c.ok) await sleep(300); }
  out.cuts = cuts; out.seconds = Math.round((Date.now() - t0) / 1000); out.reachedEmpty = num(x?.hLeft) === 0;
  if (out.reachedEmpty) {
    await sleep(2000); const e0 = await r.read(); await r.shot('end-card');
    out.endCardNewText = textDiff(startLines, await r.visibleLines());
    out.dialogs = await r.page.evaluate(() => [...document.querySelectorAll('[role=dialog],dialog')].map(d => ({ visible: d.getBoundingClientRect().width > 0 && getComputedStyle(d).visibility !== 'hidden' && getComputedStyle(d).display !== 'none', text: d.innerText.trim().slice(0, 600) })));
    await sleep(5000); const e1 = await r.read(); out.elapsedAfterEmpty = [e0.score?.elapsed, e1.score?.elapsed]; out.scoreAfterEmpty = [e0.score?.score, e1.score?.score]; out.finalHooks = e1.score;
  }
  out.storageBeforeReload = await r.page.evaluate(() => { try { return Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k).slice(0, 2000)])); } catch (e) { return 'error: ' + e.message; } });
  await r.page.reload(); await sleep(2000);
  out.storageAfterReload = await r.page.evaluate(() => { try { return Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k).slice(0, 2000)])); } catch (e) { return 'error: ' + e.message; } });
  await r.setLevel(lv); await sleep(800);
  const l0 = await r.visibleLines(); out.boardOpenAfterReload = await r.click('boardBtn'); await sleep(800); await r.shot('board-after-reload');
  out.boardTextAfterReload = textDiff(l0, await r.visibleLines());
  await r.click('boardBtn'); await sleep(800); out.boardHiddenAgainLinesGone = textDiff(await r.visibleLines(), l0).length === 0 ? 'same as before opening' : textDiff(l0, await r.visibleLines());
  // mid-run toggle must not pause
  await r.setLevel(1); await sleep(3000);
  const a = await r.read(); await r.click('boardBtn'); await sleep(3000); const b = await r.read(); await r.shot('board-mid-run');
  const l1 = await r.visibleLines(); await r.click('boardBtn'); await sleep(800); const l2 = await r.visibleLines(); await r.shot('board-mid-run-hidden');
  out.midRun = { elapsedAcrossOpen: [a.score?.elapsed, b.score?.elapsed], hRpm: [a.hRpm, b.hRpm], linesRemovedOnHide: textDiff(l2, l1).slice(0, 40) };
  return out;
};

S.storageBlocked = async r => {
  await sleep(1500); const a = await r.read();
  await r.setLevel(1); await sleep(1500); await r.setRange('thk', 8);
  const c = await r.sliceAndWait(); await sleep(1500);
  const l0 = await r.visibleLines(); const b = await r.click('boardBtn'); await sleep(800); await r.shot('board');
  return { initial: { hRpm: a?.hRpm, hServed: a?.hServed }, sliced: c.ok, boardClick: b, boardText: textDiff(l0, await r.visibleLines()), final: await r.read() };
};

S.sound = async r => {
  await r.setRange('rpm', 6); await r.setRange('heat', 2); await sleep(1500);
  const rms = () => r.page.evaluate(() => (window.__harness.rms ? window.__harness.rms() : []));
  const sample = async n => { const v = []; for (let i = 0; i < n; i++) { const x = await rms(); v.push(x.length ? Math.max(...x.map(y => y.rms)) : null); await sleep(150); } return v; };
  const offBefore = await sample(4);
  const defaultChecked = await r.page.evaluate(() => document.getElementById('snd')?.checked ?? null);
  const on = await r.setCheck('snd', true); await sleep(3000);
  const low = await sample(10); const ctxState = await rms();
  await r.setRange('heat', 10); await sleep(4000); const high = await sample(10);
  const off = await r.setCheck('snd', false); await sleep(1500); const afterOff = await sample(6);
  const avg = a => { a = a.filter(x => x != null); return a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(5) : null; };
  return { defaultChecked, toggle: on, offToggle: off, analysers: await r.page.evaluate(() => window.__harness.audio), contexts: ctxState, rms: { beforeOn: avg(offBefore), heat2: avg(low), heat10: avg(high), afterOff: avg(afterOff) }, ratioHeat10toHeat2: avg(low) ? +(avg(high) / avg(low)).toFixed(2) : null };
};

S.phone = async r => {
  await sleep(2500); await r.shot('viewport'); await r.shot('fullpage', { fullPage: true });
  const ids = ['rpm', 'heat', 'thk', 'slice', 'auto', 'd3k', 'snd', 'pause', 'reset', 'level', 'boardBtn', 'hRpm', 'hHeat', 'hDone', 'hServed', 'hGrams', 'hScore', 'hCrisp', 'hLeft', 'd3kInfo'];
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
  await r.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(500); await r.shot('scrolled-bottom');
  await r.page.evaluate(() => window.scrollTo(0, 0));
  return m;
};

// fixed gesture-defined camera views; both pages get the same gestures, the judge picks the frame that shows each part
S.views = async r => {
  await r.setRange('rpm', 10); await r.setRange('heat', 10); await r.setRange('thk', 8);
  await sleep(T(20000, 5000));
  for (let i = 0; i < T(6, 2); i++) { await r.sliceAndWait(); await sleep(T(2500, 800)); }
  const burst = []; await r.slice(); for (let i = 0; i < 6; i++) { burst.push(await r.shot(`default-midstroke-${i}`)); await sleep(110); }
  await sleep(1500); await r.shot('default');
  const strip = [];
  for (let i = 1; i <= 8; i++) { await r.drag(130, 0); await sleep(500); strip.push(await r.shot(`orbit-${i * 130}px`)); }
  await r.drag(0, -220); await sleep(500); const pitchA = await r.shot('pitch-dragup-220px');
  await r.drag(0, 440); await sleep(500); const pitchB = await r.shot('pitch-dragdown-220px');
  await r.wheel(-150, 6); await sleep(600); const lowZoom = await r.shot('pitch-dragdown-zoomin');
  await r.drag(0, -220); await sleep(500);
  const zstrip = [];
  for (let i = 0; i < 8; i++) { if (i) await r.drag(130, 0); await sleep(500); zstrip.push(await r.shot(`zoomin-orbit-${i * 130}px`)); }
  await r.drag(0, -260); await sleep(500); const topZoom = await r.shot('zoomin-top-dragup-260px');
  await r.wheel(400, 15); await sleep(600); const zoomOutMax = await r.shot('zoom-out-limit');
  await r.wheel(-400, 30); await sleep(600); const zoomInMax = await r.shot('zoom-in-limit');
  await r.drag(0, 3000, 30); await sleep(400); const pitchLimitDown = await r.shot('pitch-limit-dragdown');
  await r.drag(0, -6000, 30); await sleep(400); const pitchLimitUp = await r.shot('pitch-limit-dragup');
  return { gestures: r.actions, burst, orbitStrip: strip, pitch: { dragUp: pitchA, dragDown: pitchB, dragDownZoomIn: lowZoom }, zoomStrip: zstrip, topZoom, limits: { zoomOutMax, zoomInMax, pitchLimitDown, pitchLimitUp },
    guide: { defaultMidCarve: burst, burnerCloseUp: zstrip, knifeArmCloseUp: zstrip, grateReservoirCloseUp: [lowZoom, pitchB], topFace: [topZoom, pitchA], pile: [lowZoom, pitchB], rearOrbit: strip, phone: 'phone-*.png' } };
};

// cooking pattern with the spit stopped, then turning, plus top-face before/after a side cut
S.cook = async r => {
  const out = {};
  await r.setRange('rpm', 0); await r.setRange('heat', 10); await r.setRange('thk', 12);
  await sleep(T(25000, 6000)); out.stopped = await r.read();
  out.stoppedShots = [await r.shot('stopped-default')];
  for (let i = 1; i <= 3; i++) { await r.drag(260, 0); await sleep(400); out.stoppedShots.push(await r.shot(`stopped-orbit-${i * 260}px`)); }
  await r.drag(-780, 0); await sleep(300);
  await r.setRange('rpm', 6); await sleep(T(30000, 5000)); out.turning = await r.read();
  await r.shot('turning-default'); await r.wheel(-150, 4); await sleep(500); await r.shot('turning-zoom');
  await r.drag(0, -260); await sleep(500); await r.shot('top-before-cut'); await r.drag(0, 520); await sleep(500); await r.shot('top-before-cut-dragdown');
  await r.drag(0, -520); await sleep(300);
  const c = await r.sliceAndWait(); out.cut = perSlice(c.ev)[0] || null; await sleep(600);
  await r.shot('top-after-cut'); await r.drag(0, 520); await sleep(500); await r.shot('top-after-cut-dragdown');
  out.afterCut = await r.read();
  return out;
};

// ---------- runner ----------
const ORDER = ['static', 'freeplay', 'depth', 'keyboard', 'pause', 'reset', 'auto', 'd3k', 'd3koff', 'levels', 'insane', 'multiplier', 'leaderboard', 'storageBlocked', 'sound', 'phone', 'views', 'cook'];
const BUDGET = { static: [60, 30], freeplay: [300, 90], depth: [150, 60], keyboard: [150, 60], pause: [60, 40], reset: [60, 40], auto: [420, 80], d3k: [480, 70], d3koff: [90, 45], levels: [200, 60], insane: [150, 50], multiplier: [80, 40], leaderboard: [330, 90], storageBlocked: [60, 40], sound: [60, 40], phone: [60, 40], views: [180, 90], cook: [150, 70] };
const only = flags.only ? String(flags.only).split(',') : null, skip = flags.skip ? String(flags.skip).split(',') : [];
const plan = ORDER.filter(n => (!only || only.includes(n)) && !skip.includes(n));

// a scenario cut off by its time box keeps running against a closed context; its late failures are expected
process.on('unhandledRejection', e => { if (!/closed|Target|detached/i.test(String(e && e.message))) console.error('late error:', String(e && e.message || e).split('\n')[0]); });
const browser = await chromium.launch({ channel: CHANNEL || undefined, args: ARGS, headless: !flags.headed });
const evidence = { page: PAGE, url: URL_, startedAt: new Date().toISOString(), quick: QUICK, browser: { channel: CHANNEL, args: ARGS, version: browser.version() }, harness: { file: path.basename(fileURLToPath(import.meta.url)), sha256: crypto.createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 16) }, scenarios: {}, harnessErrors: [] };
const save = () => fs.writeFileSync(path.join(OUT, 'evidence.json'), JSON.stringify(evidence, null, 1));

for (const name of plan) {
  const t0 = Date.now(); log('scenario', name);
  const ctxOpts = name === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext(ctxOpts);
  await ctx.addInitScript(RECORDER);
  if (name === 'storageBlocked') await ctx.addInitScript(BLOCK_STORAGE);
  const page = await ctx.newPage();
  const r = new Run(name, ctx, page);
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') r.errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', e => r.errors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
  ctx.on('request', q => { const u = q.url(); if (!/^(file|data|blob|about):/.test(u)) r.requests.push(u.slice(0, 200)); });
  const rec = { ok: false };
  try {
    await page.goto(URL_, { waitUntil: 'load', timeout: 30000 });
    await sleep(500);
    const budget = (QUICK ? BUDGET[name][1] : BUDGET[name][0]) * 1000;
    let timer; const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`time box ${budget / 1000}s exceeded`)), budget); });
    rec.data = await Promise.race([S[name](r), timeout]); clearTimeout(timer);
    rec.ok = true;
  } catch (e) {
    rec.error = String(e && e.message || e).split('\n')[0];
    evidence.harnessErrors.push(`${name}: ${rec.error}`);
    try { await r.shot('at-error'); } catch {}
  }
  rec.seconds = Math.round((Date.now() - t0) / 1000); rec.consoleErrors = r.errors.slice(0, 50); rec.consoleErrorCount = r.errors.length; rec.externalRequests = r.requests; rec.missing = [...r.missing]; rec.shots = r.shots; rec.notes = r.notes;
  evidence.scenarios[name] = rec;
  await ctx.close().catch(() => {});
  save(); log(' ', name, rec.ok ? 'ok' : 'ERROR ' + rec.error, `${rec.seconds}s`, `console errors ${r.errors.length}`, `shots ${r.shots.length}`, rec.missing.length ? 'missing ' + rec.missing.join(',') : '');
}
await browser.close();
evidence.finishedAt = new Date().toISOString();
evidence.totalSeconds = Math.round((Date.parse(evidence.finishedAt) - Date.parse(evidence.startedAt)) / 1000);
save();
log('done', evidence.totalSeconds + 's', 'harness errors:', evidence.harnessErrors.length);
