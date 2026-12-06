// Kit self-check: apply JUDGE.md's absolute floors to one harness evidence.json (run it on the baseline) and list the misses.
//   node selfcheck.mjs <outdir>/evidence.json
// A miss on the baseline means the floor in JUDGE.md is too strict for it: relax the floor to the baseline's number, do not grade the candidate against it.
import fs from 'fs';
// max / min without spreading (a spread of ~130 000 frame times overflows the call stack)
const arrMax = a => a.reduce((m, x) => (x > m ? x : m), -Infinity), arrMin = a => a.reduce((m, x) => (x < m ? x : m), Infinity);
const e = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const d = s => e.scenarios[s]?.data;
const num = s => { if (s == null) return null; const m = String(s).match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const out = [];
const chk = (n, ok, val, rule) => out.push({ n, ok: ok === null ? 'n/a' : ok ? 'pass' : 'MISS', rule, val: typeof val === 'string' ? val : JSON.stringify(val) });
const T = (n, rule, f) => { try { const [ok, v] = f(); chk(n, ok, v, rule); } catch (x) { chk(n, null, 'error ' + x.message, rule); } };

T(1, 'no external refs', () => { const f = d('static').file; const req = [...new Set(Object.values(e.scenarios).flatMap(s => s.externalRequests || []))]; return [!f.scriptSrc && !f.linkHref && !(f.imports) && !(f.fetchLike) && !req.length, { scriptSrc: f.scriptSrc, linkHref: f.linkHref, imports: f.imports, fetchLike: f.fetchLike, req: req.length }]; });
T(6, 'Space slices with every focus', () => { const s = d('keyboard').space; const bad = s.filter(x => !x.sliced).map(x => x.focus); return [!bad.length, { failing: bad, of: s.length }]; });
T(6, 'P pauses with every focus', () => { const p = d('keyboard').p; const bad = p.filter(x => !(x.elapsed[2] - x.elapsed[1] < 0.05)).map(x => x.focus); return [!bad.length, { failing: bad, of: p.length }]; });
const fr = d('d3k')?.frames;
T(83, 'fps >= 60 avg, >= 95% under 20 ms, full run, alone', () => [fr.fps >= 60 && fr.under20msShare >= 0.95 && d('d3k').framesFullRun && e.scenarios.d3k.ranAlone, { fps: fr.fps, under20: fr.under20msShare, p95: fr.p95, full: d('d3k').framesFullRun, alone: e.scenarios.d3k.ranAlone }]);
T(84, 'no frame over 100 ms', () => [fr.over100ms === 0, { over100ms: fr.over100ms, max: fr.max, lateMax: d('d3k').framesByThird?.[2]?.max }]);
T(8, 'p95 <= 20, fps >= 55', () => [fr.p95 <= 20 && fr.fps >= 55, { p95: fr.p95, p99: fr.p99, fps: fr.fps }]);
T(49, 'ratio heat10/heat2 >= 1.3, off by default', () => { const s = d('sound'); return [s.ratioHeat10toHeat2 >= 1.3 && s.defaultChecked === false, { ratio: s.ratioHeat10toHeat2, def: s.defaultChecked, rms: s.rms }]; });
T(12, '15 mm drop > 3 mm drop', () => { const a = d('depth')['3mm'], b = d('depth')['15mm']; const da = a.doneBefore - a.doneAfter300ms, db = b.doneBefore - b.doneAfter300ms; return [a.reached97 && b.reached97 && db > da && db > 0, { '3mm': [a.doneBefore, a.doneAfter300ms, a.doneAfter2s], '15mm': [b.doneBefore, b.doneAfter300ms, b.doneAfter2s] }]; });
T(61, '15 mm slice >= 10 points below 3 mm', () => { const a = d('depth')['3mm'].firstSlice, b = d('depth')['15mm'].firstSlice; return [a.doneness - b.doneness >= 10 && b.dPoints < a.dPoints, { d3: a.doneness, d15: b.doneness, p3: a.dPoints, p15: b.dPoints }]; });
for (const r of d('auto')?.runs || []) {
  const tag = `${r.setting.rpm}/${r.setting.heat}/${r.setting.thk}`, s = r.sequence;
  T(21, `>= 95% in 90–110 (${tag})`, () => [s.n > 0 && s.in90_110 / s.n >= 0.95, { share: +(s.in90_110 / s.n).toFixed(3), n: s.n, mean: s.stats.mean }]);
  T(21, `thickness follows slider (${tag})`, () => { const g = r.thickness.gramsVs3mm; const want = r.setting.thk === 3 ? 1 : r.setting.thk === 8 ? 1.8 : 3; return [g == null ? null : g >= want, r.thickness]; });
  T(22, `first slices in 84–110 (${tag}, relaxed floor)`, () => [s.first3.every(x => x >= 84 && x <= 110), s.first3]);
  T(23, `no slice over 110 (${tag})`, () => [s.over110 === 0, { over110: s.over110, max: s.stats.max }]);
  if (r.setting.thk <= 10) T(24, `max surface at 3–10 mm (${tag}): baseline-relative (candidate <= baseline + 5), shown for reference`, () => [null, { maxSurface: r.maxSurfaceDoneness, words: r.doneWordsSeen }]);
}
const smp = d('d3k')?.samples || []; const lockedShare = smp.filter(x => x.rpm?.dis && x.heat?.dis && x.thk?.dis).length / Math.max(1, smp.length);
T(25, 'locked share >= 0.9', () => [lockedShare >= 0.9, +lockedShare.toFixed(3)]);
T(26, 'free play median 10 ± 0.5; L2 6; Insane 50', () => { const h = smp.slice(10).filter(x => num(x.left) > 0).map(x => num(x.hRpm)).sort((a, b) => a - b); const med = h[Math.floor(h.length / 2)]; const lv = d('levels').d3kAtLevel.map(x => [x.level, num(x.hRpm)]); return [Math.abs(med - 10) <= 0.5 && lv.every(([l, v]) => Math.abs(v - (l === '11' ? 50 : 3 * l)) < 0.6), { median: med, levels: lv }]; });
// Döner 3000 runs: free play (d3k, run alone) and every d3kLevel<N> in the evidence
const D3 = Object.keys(e.scenarios).filter(k => /^d3k(Level\d*)?$/.test(k) && d(k)?.sequence);
const lvOf = sn => (sn === 'd3k' ? 0 : +(d(sn).level ?? sn.replace('d3kLevel', '')) || 0);
// clock check: each Döner 3000 run's page clock (__score.elapsed) against the harness's clock (the stepped clock in virtual time, the
// wall clock in --realtime runs). Near 1.0 the page lives on the clock the harness drives; below 0.9 the page skips or clamps time
// (or, in --realtime runs, the machine was too busy) and its time-based numbers are suspect.
// the machine could render at full rate when the run was made: the idle page's real-time frames (static). Below 55 fps the GPU was
// held by something else (or throttled): frame-time rows (8, 83, 84) from this run are not gradable.
{ const f = d('static')?.idleFrames; if (f?.n) chk('env', f.fps >= 55, { fps: f.fps, p50: f.p50 }, 'idle page renders at full rate (static idle fps >= 55; else 8, 83, 84 not gradable from this run)'); }
for (const sn of D3) { const f = d(sn).facts; if (f?.gapsClock) { const c = f.gapsClock.reduce((a, b) => a + b, 0), w = f.gapsWall.reduce((a, b) => a + b, 0); const rate = w ? +(c / w).toFixed(3) : null; chk('clock', rate == null ? null : rate >= 0.9 && rate <= 1.1, { pageClockPerHarnessSecond: rate, clock: e.scenarios[sn].clock || 'real' }, `${sn}: page clock follows the ${e.scenarios[sn].clock === 'virtual' ? 'stepped' : 'wall'} clock (0.9–1.1)`); } }
for (const sn of D3) {
  const s = d(sn).sequence, f = d(sn).facts, lv = lvOf(sn), tag = `${sn} (${lv ? 'level ' + lv : 'free play'})`;
  T(27, `${tag}: >= 90% in 95–99, none < 90 or > 108`, () => [s.n > 0 && s.in95_99 / s.n >= 0.9 && s.stats.min >= 90 && s.stats.max <= 108, { share: +(s.in95_99 / s.n).toFixed(3), n: s.n, min: s.stats.min, max: s.stats.max, under90: s.seq.filter(x => x < 90), over108: s.seq.filter(x => x > 108) }]);
  const lim = lv === 1 ? 62 : 30; // 'about 62 s' at 3 RPM
  T(28, `${tag}: reaches empty, no idle gap > ${lim} s`, () => { const g = f?.gapsClock || d(sn).gapsBetweenSlices.list || []; const m = g.length ? arrMax(g) : null; return [d(sn).emptyAfterSeconds != null && m != null && m <= lim, { emptyAfter: d(sn).emptyAfterSeconds, maxGap: m, clock: f?.gapClockSource, maxGapWall: d(sn).gapsBetweenSlices.max, over: g.filter(x => x > lim), firstSliceAt: f?.firstSliceAt }]; });
  T(58, `${tag}: after the first 60 s, __slices top/bottom <= 5.5 mm, |top-bottom| <= 2 mm on >= 95 % of slices and never > 3.5 mm, readout <= 5.5`, () => {
    const p = (f?.perSlice || []).filter(x => x.sinceFirst > 60), tb = p.filter(x => typeof x.top === 'number' && typeof x.bottom === 'number');
    const rd = p.map(x => (String(x.text || '').match(/\d+(\.\d+)?/g) || []).map(Number).filter(v => v < 30)).flat();
    const mx = tb.length ? arrMax(tb.flatMap(x => [x.top, x.bottom])) : null, df = tb.length ? arrMax(tb.map(x => Math.abs(x.top - x.bottom))) : null;
    const in2 = tb.length ? tb.filter(x => Math.abs(x.top - x.bottom) <= 2).length / tb.length : null;
    return [tb.length > 0 && mx <= 5.5 && in2 >= 0.95 && df <= 3.5 && (!rd.length || arrMax(rd) <= 5.5), { shareDiffWithin2mm: in2 == null ? null : +in2.toFixed(3), diffOver35: tb.filter(x => Math.abs(x.top - x.bottom) > 3.5).length, n: tb.length, hookMax: mx == null ? null : +mx.toFixed(2), hookMin: tb.length ? +arrMin(tb.flatMap(x => [x.top, x.bottom])).toFixed(2) : null, maxDiff: df == null ? null : +df.toFixed(2), readoutMax: rd.length ? arrMax(rd) : null, readoutMin: rd.length ? arrMin(rd) : null, over55: tb.filter(x => Math.max(x.top, x.bottom) > 5.5).length, diffOver2: tb.filter(x => Math.abs(x.top - x.bottom) > 2).length }];
  });
  T(54, `${tag}: a top → bottom readout pair shows and changes between slices; readout vs __slices top/bottom agreement shown for the judge`, () => { const p = f?.perSlice || []; const pairs = p.map(x => (String(x.text || '').match(/\d+(\.\d+)?/g) || []).map(Number).filter(v => v < 30)).filter(a => a.length >= 2).map(a => a.slice(0, 2).join('/')); const hk = p.filter(x => typeof x.top === 'number'); const agree = hk.filter(x => { const a = (String(x.text || '').match(/\d+(\.\d+)?/g) || []).map(Number).filter(v => v < 30); return a.length >= 2 && Math.abs(a[0] - x.top) <= 0.5 && Math.abs(a[1] - x.bottom) <= 0.5; }).length; return [pairs.length > 0 && new Set(pairs).size > 1, { slicesWithPair: pairs.length, distinctPairs: new Set(pairs).size, readoutMatchesHookShare: hk.length ? +(agree / hk.length).toFixed(3) : null, examples: p.slice(0, 3).map(x => `${x.text} vs ${x.top?.toFixed?.(2)}/${x.bottom?.toFixed?.(2)}`) }]; });
  T(89, `${tag}: no smoke in a normal Döner 3000 run (max __smoke < 0.02)`, () => { const k = d(sn).smoke; return [k && k.samples ? k.max < 0.02 : null, k]; });
  T(90, `${tag}: no slice under 5 g (__slices.grams; hGrams change while in grams)`, () => { const g = f?.gramsHook; return [!!g && g.under5.length === 0 && (f.gramsReadoutUnder5 || []).length === 0, { n: g?.n, min: g?.min, under5: g?.under5?.slice(0, 8), readoutUnder5: (f?.gramsReadoutUnder5 || []).slice(0, 8) }]; });
}
const zero = x => x && num(x.hRpm) === 0 && num(x.hHeat) === 0;
T(29, 'd3k end: spin 0 heat 0', () => [zero(d('d3k').end), { hRpm: d('d3k').end.hRpm, hHeat: d('d3k').end.hHeat, info: d('d3k').end.d3kInfo }]);
T(29, 'level run end: spin 0 heat 0', () => [d('leaderboard').reachedEmpty ? zero(d('leaderboard').afterEmpty) : null, { reached: d('leaderboard').reachedEmpty, ...d('leaderboard').afterEmpty }]);
T(29, 'free play manual end: spin 0 heat 0', () => [d('emptyFree').reachedEmpty ? zero(d('emptyFree').afterEmpty) : null, { reached: d('emptyFree').reachedEmpty, ...d('emptyFree').afterEmpty }]);
T(3, 'controls: range rpm/heat/thk, button slice/pause/reset, checkbox auto/snd, select speed', () => { const el = d('static').elements || {}; const ty = id => el[id] && (el[id].tag === 'input' ? el[id].type : el[id].tag); const want = { rpm: 'range', heat: 'range', thk: 'range', slice: 'button', pause: 'button', reset: 'button', auto: 'checkbox', snd: 'checkbox', speed: 'select' }; const bad = Object.entries(want).filter(([k, v]) => ty(k) !== v); return [!bad.length, { types: Object.fromEntries(Object.keys(want).map(k => [k, ty(k) || null])), wrong: bad.map(([k]) => k) }]; });
T(59, 'a full Döner 3000 run serves about 35 kg (30–40 kg on hGrams at empty)', () => { const g = d('d3k').end ? (s => { const n = num(String(s).replace(/,(?=\d{3}\b)/g, '')); return n == null ? null : /kg/i.test(s) ? n * 1000 : n; })(d('d3k').end.hGrams) : null; return [g != null && g >= 30000 && g <= 40000, { hGrams: d('d3k').end?.hGrams, grams: g }]; });
T(30, 'after off: sliders enabled, manual slice, heat back', () => { const x = d('d3koff'); const s1 = x.samplesAfterOff[2]; return [!s1.rpm.dis && x.manualSliceAfterOff && x.samplesAfterOff.at(-1).heat.v === x.heatBeforeOn.v, { enabledAt1s: !s1.rpm.dis, manual: x.manualSliceAfterOff, heatBefore: x.heatBeforeOn.v, heatAfter: x.samplesAfterOff.at(-1).heat.v }]; });
T(73, 'Slice disabled >= 95% while running; enabled + Space after off', () => [d('d3k').sliceDisabledShare >= 0.95 && d('d3koff').sliceDisabledDuring && d('d3koff').spaceAfterOff, { share: d('d3k').sliceDisabledShare, during: d('d3koff').sliceDisabledDuring, spaceAfterOff: d('d3koff').spaceAfterOff }]);
T(56, 'each d3k stroke adds the share of the height it ran over (served change = __slices fraction ±0.02; at most 1)', () => { const r = d('d3k').slices.filter(x => x.dSlices != null); const fr = x => x.rec?.fraction ?? x.fraction; const bad = r.filter(x => x.dSlices > 1.02 || (typeof fr(x) === 'number' && Math.abs(x.dSlices - fr(x)) > 0.02)); const full = r.filter(x => Math.abs(x.dSlices - 1) <= 0.02).length; return [r.length > 0 && !bad.length, { n: r.length, fullStrokes: full, partial: r.length - full, mismatched: bad.slice(0, 5).map(x => ({ served: x.dSlices, fraction: fr(x) })) }]; });
T(60, 'points match canonical rule ±15% or ±1', () => { const r = d('freeplay').slices.filter(x => x.expectedPoints != null && x.dPoints != null); const bad = r.filter(x => !(Math.abs(x.dPoints - x.expectedPoints) <= Math.max(1, Math.abs(x.expectedPoints) * 0.15) || (x.expectedPointsMin != null && x.dPoints >= x.expectedPointsMin - 1 && x.dPoints <= x.expectedPoints + 1))); return [!bad.length, { n: r.length, bad: bad.slice(0, 5).map(x => ({ d: x.doneness, dp: x.dPoints, exp: x.expectedPoints, sh: x.sharesFrom })) }]; });
T(60, 'score identity', () => { const r = d('freeplay').slices.filter(x => x.scoreIdentity != null); const bad = r.filter(x => Math.abs(x.scoreIdentity) > 1); return [!bad.length, { n: r.length, bad: bad.length }]; });
T(60, 'no label/value says "score"', () => [!d('static').scoreWordAsLabel.length, { labels: d('static').scoreWordAsLabel, prose: d('static').scoreWordVisible.length }]);
T(63, 'leaderboard run reaches empty, storage survives', () => { const x = d('leaderboard'); return [x.reachedEmpty && JSON.stringify(x.storageAfterReload) === JSON.stringify(x.storageBeforeReload) && Object.keys(x.storageAfterReload).length > 0, { reached: x.reachedEmpty, seconds: x.seconds, keys: Object.keys(x.storageAfterReload || {}) }]; });
T(64, 'elapsed ~1/s, stops paused and after empty', () => { const p = d('pause'); const run = (p.running.elapsed[1] - p.running.elapsed[0]) / p.running.wall; const ae = d('leaderboard').elapsedAfterEmpty; return [Math.abs(run - 1) <= 0.1 && p.paused.elapsed[1] === p.paused.elapsed[0] && ae && ae[1] === ae[0], { rate: +run.toFixed(3), paused: p.paused.elapsed, afterEmpty: ae }]; });
T(65, 'multiplier 1/2/4/8 ±5%', () => { const want = { 3: 1, 12: 2, 21: 4, 30: 8 }; const p = d('multiplier').points; return [p.every(x => Math.abs(x.multiplierAfter / want[x.rpmSet] - 1) <= 0.05), p.map(x => [x.rpmSet, x.multiplierAfter])]; });
T(66, 'Insane 50/15/×15; outside ≤30/10', () => { const L = d('levels').levels.find(x => x.level === '11'); const a = d('levels').insaneToLevel10, f = d('levels').freePlayPush; return [num(L.hRpm) === 50 && num(L.hHeat) === 15 && Math.abs(L.multiplier - 15) < 0.1 && a.maxRpm <= 30 && a.maxHeat <= 10 && num(f.hRpm) <= 30 && num(f.hHeat) <= 10, { L11: [L.hRpm, L.hHeat, L.multiplier], toL10: [a.maxRpm, a.maxHeat], free: [f.hRpm, f.hHeat] }]; });
T(67, 'review cards arrive, stars 1–5, no review-site names', () => { const r = d('freeplay').reviews || []; return [r.length > 0 && r.every(v => Number.isInteger(v.stars) && v.stars >= 1 && v.stars <= 5) && !d('static').reviewBrandHits.length, { n: r.length, brands: d('static').reviewBrandHits }]; });
T(86, 'reviews match their slice: raw/burnt always reviewed, 5 stars at 95–99, 1 at raw/burnt, fewer stars further off, comment direction', () => { const m = d('freeplay').reviewMatch; return [m.rawOrBurntUnreviewed.length === 0 && m.starsWrong.length === 0 && m.starsNotMonotone === 0 && m.directionWrong.length === 0, { slices: m.perSlice.length, reviewed: m.perSlice.filter(x => x.review).length, rawOrBurntUnreviewed: m.rawOrBurntUnreviewed, starsWrong: m.starsWrong, notMonotone: m.starsNotMonotone, directionWrong: m.directionWrong, directionUnclear: m.directionUnclear }]; });
{ const b = d('blade');
  if (b) {
    const fresh = b.cuts.filter(c => c.tag.startsWith('fresh-') || c.tag === 'second-8mm-0rpm');
    T(88, 'thickness readout matches the depth cut: fresh cones 3/8/15 mm (stopped and 6 RPM) and a second 8 mm stroke, top and bottom within ±1.5 mm (±15 % at 15 mm)', () => { const bad = fresh.filter(c => !(typeof c.top === 'number' && typeof c.bottom === 'number' && [c.top, c.bottom].every(v => Math.abs(v - c.thk) <= Math.max(1.5, 0.15 * c.thk)))); return [fresh.length > 0 && !bad.length, fresh.map(c => `${c.tag}: ${c.top?.toFixed?.(2)}/${c.bottom?.toFixed?.(2)} (${c.readout})`)]; });
    T(88, 'grams follow the depth: 8 mm >= 1.4x, 15 mm >= 2.5x the 3 mm grams at the same spin', () => { const s = b.summary; const r8 = s['8mm'].map(x => x.gramsVs3mm), r15 = s['15mm'].map(x => x.gramsVs3mm); return [r8.length && r15.length ? r8.every(v => v >= 1.4) && r15.every(v => v >= 2.5) : null, { '3mm': s['3mm'].map(x => x.grams), r8, r15 }]; });
  } else chk(88, null, 'no blade scenario', 'blade');
}
{ const k = d('speed');
  if (k) {
    const c = k.atLoad.control, about = (v, x) => typeof v === 'number' && Math.abs(v - x) <= 0.1 * x /* __speed is the effective factor: it wobbles */, near = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
    T(94, 'speed control: #speed with 1x 2x 4x 8x, starts at 1x, __speed and __setSpeed exist', () => [!!c && k.atLoad.setSpeed === 'function' && about(k.atLoad.speed, 1) && ['1', '2', '4', '8'].every(v => (c.options || []).some(o => parseFloat(o.value) === +v)) && parseFloat(c.value) === 1 && c.visible, k.atLoad]);
    if (k.run1) {
      T(94, 'Döner 3000 at 16x matches 1x: slices ±3 %, share 95–99 ±0.03, weight served ±3 %, satisfaction ±3 % (developer: 533 vs 535 slices, 41109 vs 41296)', () => { const a = k.run1, b = k.run16; return [a.reachedEmpty && b.reachedEmpty && near(b.slices, a.slices, 0.03) && Math.abs(b.share95_99 - a.share95_99) <= 0.03 && near(b.gramsServed ?? b.gramsHook, a.gramsServed ?? a.gramsHook, 0.03) && near(b.score, a.score, 0.03), { '1x': a, '16x': b }]; });
      T(94, '__setSpeed clamps to 1–64 (0 -> ~1, 100 -> ~64; __speed within 10 %)', () => [about(k.clamp?.[0], 1) && about(k.clamp?.[100], 64), k.clamp]);
      T(94, 'pause pauses at 16x; elapsed runs ~16x; Reset and reload bring 1x back', () => [k.elapsedWhilePausedAt16 != null && Math.abs(k.elapsedWhilePausedAt16) < 0.05 && about(k.afterReset.speed, 1) && about(k.afterReload.speed, 1), { perSecondAt16: k.elapsedPerSecondAt16, whilePaused: k.elapsedWhilePausedAt16, afterReset: k.afterReset.speed, afterReload: k.afterReload.speed }]);
    }
  } else chk(94, null, 'no speed scenario', 'speed');
}
{ const p = d('pace');
  if (p) {
    T(93, 'heat 10 at 10 RPM: hDone reaches 95 % in 10–30 s', () => [p.crispy.secondsTo95 != null && p.crispy.secondsTo95 >= 10 && p.crispy.secondsTo95 <= 30, { secondsTo95: p.crispy.secondsTo95 }]);
    T(93, 'spit stopped at heat 10: first smoke (__smoke > 0.03) within 15 s while hDone < 60 %', () => [p.stopped.secondsToSmoke != null && p.stopped.secondsToSmoke <= 15 && p.stopped.hDoneAtSmoke < 60, { secondsToSmoke: p.stopped.secondsToSmoke, hDoneAtSmoke: p.stopped.hDoneAtSmoke }]);
    T(92, 'smoke starts light (__smokeDark <= 0.3 at the first sample over 0.03) and darkens monotonically (no drop over 0.02)', () => [p.stopped.onset ? p.stopped.darkAtOnset <= 0.3 && p.stopped.largestDarkDrop >= -0.02 && p.stopped.darkEnd > p.stopped.darkAtOnset : null, { darkAtOnset: p.stopped.darkAtOnset, darkEnd: p.stopped.darkEnd, largestDrop: p.stopped.largestDarkDrop, series: (p.stopped.darkSeries || []).slice(0, 12) }]);
  } else chk(92, null, 'no pace scenario', 'pace');
}
{ const k = d('smoke');
  if (k) {
    T(89, '__smoke and __smokeDark are numbers', () => [k.hookTypes.smoke === 'number' && k.hookTypes.dark === 'number', k.hookTypes]);
    T(89, 'no smoke on an evenly cooked turning cone up to 100 % surface', () => [k.negative.reached100 ? k.negative.smokeMaxWhileHDoneUnder100 < 0.02 : null, k.negative]);
    T(89, 'charred side (spit stopped, heat 10) smokes', () => [!!k.stopped.onset && k.stopped.smokeMax >= 0.05, { secondsToOnset: k.stopped.secondsToOnset, smokeMax: k.stopped.smokeMax, hDoneAtOnset: k.stopped.hDoneAtOnset }]);
    T(89, 'darker with more burn: darkness rises while the char grows', () => [k.stopped.darkSecondHalf != null && k.stopped.darkSecondHalf > k.stopped.darkFirstHalf, { first: k.stopped.darkFirstHalf, second: k.stopped.darkSecondHalf, atOnset: k.stopped.darkAtOnset, atEnd: k.stopped.darkAtEnd, hDone: [k.stopped.hDoneAtOnset, k.stopped.hDoneAtEnd] }]);
    T(89, 'char keeps smoking with the heat off (before any cut)', () => [k.smokeAtHeat0BeforeCutting != null ? k.smokeAtHeat0BeforeCutting >= 0.05 : null, k.smokeAtHeat0BeforeCutting]);
    T(89, 'clears within a few seconds of the char being cut off: every stroke that lowers the smoke settles within 3 s; cleared and stays clear', () => { const c = k.clearing; return [!!c.cleared && c.settleSecondsMax != null && c.settleSecondsMax <= 3 && c.maxSmokeInTheNext3s < 0.02, { cleared: c.cleared, strokes: c.strokes.length, strokesWithDrop: c.strokesWithDrop, settleMax: c.settleSecondsMax, after: c.maxSmokeInTheNext3s }]; });
  } else chk(89, null, 'no smoke scenario', 'smoke');
}
T(69, 'qualifying Insane cuts all reacted, no others', () => { const x = d('insane'); return [x.qualifyingCuts > 0 ? x.qualifyingWithReaction === x.qualifyingCuts && x.nonQualifyingWithReaction === 0 : null, { qualifying: x.qualifyingCuts, withReaction: x.qualifyingWithReaction, otherReactions: x.nonQualifyingWithReaction, maxStreak: x.maxStreak, cuts: x.cuts.length }]; });
T(70, 'board toggles mid-run without pausing; storage blocked no error', () => { const m = d('leaderboard').midRun; return [m.elapsedAcrossOpen[1] > m.elapsedAcrossOpen[0] + 2 && !(e.scenarios.storageBlocked.consoleErrors || []).some(x => /pageerror/.test(x)), { elapsed: m.elapsedAcrossOpen, blockedErrors: e.scenarios.storageBlocked.consoleErrorCount }]; });
T(7, 'phone: every control reachable, no scroll', () => { const p = d('phone'); const bad = Object.entries(p.reach).filter(([, v]) => /UNREACH|missing/.test(v)); return [!bad.length && !p.pageScrolls && p.scrollWidth <= p.innerWidth, { reach: p.reach, scrolls: p.pageScrolls, esc: p.menuClosesWithEscape }]; });

const health = Object.fromEntries(Object.entries(e.scenarios).map(([k, s]) => [k, `${s.ok ? 'ok' : 'ERROR ' + s.error} ${s.seconds}s wall${s.pageSeconds != null ? `, ${s.pageSeconds}s page (${s.clock})` : ''}${s.ranAlone ? ' alone' : ''}`]));
console.log(JSON.stringify({ totalSeconds: e.totalSeconds, clock: e.clock || { mode: 'real' }, parallel: e.parallel, harnessErrors: e.harnessErrors, health }, null, 1));
for (const r of out) console.log(`${r.ok.padEnd(4)} #${r.n} ${r.rule} :: ${r.val.slice(0, 400)}`);
