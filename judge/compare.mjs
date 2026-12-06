#!/usr/bin/env node
// Merge two harness outputs into one side-by-side evidence pack, one section per acceptance criterion.
//   node compare.mjs <baseline-outdir> <candidate-outdir> <out.md> [--criteria=../ACCEPTANCE-CRITERIA.md]
// Run metrics are picked up from <outdir>/run-metrics.json when present (or --run-candidate= / --run-baseline=).
// It presents evidence only. It does not decide verdicts.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
// max / min without spreading (a spread of ~130 000 frame times overflows the call stack)
const arrMax = a => a.reduce((m, x) => (x > m ? x : m), -Infinity), arrMin = a => a.reduce((m, x) => (x < m ? x : m), Infinity);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flags = Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [BA, CA, OUTA] = argv.filter(a => !a.startsWith('--'));
if (!BA || !CA || !OUTA) { console.error('usage: node compare.mjs <baseline-outdir> <candidate-outdir> <out.md>'); process.exit(2); }
const B = path.resolve(BA), C = path.resolve(CA), OUT = path.resolve(OUTA), OUTDIR = path.dirname(OUT);
const load = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const eb = load(path.join(B, 'evidence.json')), ec = load(path.join(C, 'evidence.json'));
if (!eb || !ec) { console.error('evidence.json missing in', !eb ? B : C); process.exit(2); }
const runB = load(flags['run-baseline'] || path.join(B, 'run-metrics.json')), runC = load(flags['run-candidate'] || path.join(C, 'run-metrics.json'));

// ---------- criteria ----------
const critFile = flags.criteria || path.join(HERE, '..', 'ACCEPTANCE-CRITERIA.md');
const crit = [];
for (const l of fs.readFileSync(critFile, 'utf8').split('\n')) { const m = l.match(/^\|\s*(\d+)\s*\|\s*(.+?)\s*\|\s*(Measured|Judged)\s*\|/); if (m) crit.push({ n: +m[1], text: m[2], type: m[3] }); }

// ---------- access helpers ----------
const sc = (e, s) => e.scenarios?.[s] || null;
const d = (e, s) => sc(e, s)?.data ?? null;
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
const num = s => { if (s == null) return null; const m = String(s).match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const fmt = v => { if (v === undefined) return '_not recorded_'; if (v === null) return 'null'; const s = typeof v === 'string' ? v : JSON.stringify(v); return (s.length > 700 ? s.slice(0, 700) + ' …' : s).replace(/\|/g, '\\|').replace(/\n/g, ' '); };
const median = a => { a = a.filter(x => typeof x === 'number').sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const ids = (e, list) => Object.fromEntries(list.map(id => { const x = get(d(e, 'static'), 'elements.' + id); return [id, x ? `${x.tag}${x.type ? '[' + x.type + ']' : ''}${x.visible ? '' : ' (hidden)'}` : 'MISSING']; }));
const thkNums = rows => (rows || []).map(r => (String(r.thkText || '').match(/\d+(\.\d+)?/g) || []).map(Number)).filter(a => a.length);
const sliderFollow = s => { if (!s) return undefined; const pick = k => [...new Set(s.map(x => x[k]?.v))].slice(0, 12); return { rpmValues: pick('rpm'), heatValues: pick('heat'), thkValues: pick('thk'), lockedShare: +(s.filter(x => x.rpm?.dis && x.heat?.dis && x.thk?.dis).length / Math.max(1, s.length)).toFixed(2), samples: s.length }; };
// every Döner 3000 run in an evidence file: free play (d3k) and d3kLevel<N> (older kits: d3kLevel)
const d3kRuns = e => Object.keys(e.scenarios || {}).filter(k => /^d3k(Level\d*)?$/.test(k) && d(e, k)?.sequence).map(k => ({ k, level: k === 'd3k' ? 'free' : d(e, k).level ?? d(e, k).levelSet?.value, x: d(e, k) }));
const allRequests = e => [...new Set(Object.values(e.scenarios).flatMap(s => s.externalRequests || []))];

// metric rows per criterion: [label, fn(evidence)]
const M = {
  1: [['source scan (script src, link href, imports, fetch-like, urls)', e => get(d(e, 'static'), 'file')], ['external network requests, all scenarios', allRequests], ['canvas contexts requested', e => get(d(e, 'static'), 'canvasContexts')]],
  2: [['canvas contexts', e => get(d(e, 'static'), 'canvasContexts')], ['idle frame stats', e => get(d(e, 'static'), 'idleFrames')], ['gestures applied in views', e => get(d(e, 'views'), 'gestures')]],
  3: [['controls', e => ids(e, ['rpm', 'heat', 'thk', 'slice', 'auto', 'snd', 'pause', 'reset'])]],
  4: [['#rpm range attributes', e => { const x = get(d(e, 'static'), 'elements.rpm'); return x && { min: x.min, max: x.max, step: x.step }; }], ['hRpm text at load', e => get(d(e, 'static'), 'initial.hRpm')], ['free play pushed to 50 RPM / heat 15', e => get(d(e, 'levels'), 'freePlayPush')]],
  5: [['readouts', e => ids(e, ['hRpm', 'hHeat', 'hDone', 'hServed', 'hCrisp', 'hLeft'])], ['texts at load', e => { const i = get(d(e, 'static'), 'initial'); return i && { hRpm: i.hRpm, hHeat: i.hHeat, hDone: i.hDone, hServed: i.hServed, hCrisp: i.hCrisp, hLeft: i.hLeft }; }]],
  6: [['Space with focus on each control (sliced?)', e => (get(d(e, 'keyboard'), 'space') || []).map(x => ({ focus: x.focus, sliced: x.sliced, served: [x.servedBefore, x.servedAfter], left: [x.leftBefore, x.leftAfter], side: x.sideEffects }))], ['P with focus on each control (elapsed before / +1.5 s / +3 s; then after second P)', e => (get(d(e, 'keyboard'), 'p') || []).map(x => ({ focus: x.focus, elapsed: x.elapsed, afterSecondP: x.afterSecondP, label: [x.pauseText, x.pauseTextAfter] }))]],
  7: [['390 px layout: scrollWidth, page scrolls, canvas, overlaps, controls below canvas', e => { const p = d(e, 'phone'); return p && { innerWidth: p.innerWidth, scrollWidth: p.scrollWidth, pageScrolls: p.pageScrolls, canvas: p.canvas, overlaps: p.overlaps, controlsBelowCanvas: p.controlsBelowCanvas }; }], ['how each control is reached (direct / via menu / UNREACHABLE)', e => get(d(e, 'phone'), 'reach')], ['menuBtn, d3kQuick, Slice uncovered with menu open, Escape closes', e => { const p = d(e, 'phone'); return p && { menuBtn: p.menuBtn, d3kQuick: p.d3kQuick, sliceUncoveredWithMenuOpen: p.sliceUncoveredWithMenuOpen, menuClosesWithEscape: p.menuClosesWithEscape, note: p.optional }; }], ['per element: clipped / unreachable', e => { const p = d(e, 'phone'); if (!p) return undefined; return Object.fromEntries(Object.entries(p.items).map(([k, v]) => [k, v ? `${v.clippedX ? 'CLIPPED ' : ''}${v.reachable ? 'ok' : 'UNREACHABLE→' + v.topElement}` : 'missing'])); }]],
  8: [['frame times during Döner 3000 run (ms), ran alone, reached empty', e => ({ ...get(d(e, 'd3k'), 'frames'), ranAlone: sc(e, 'd3k')?.ranAlone, fullRun: get(d(e, 'd3k'), 'framesFullRun') })], ['idle frame times (ms)', e => get(d(e, 'static'), 'idleFrames')]],
  49: [['sound', e => { const s = d(e, 'sound'); return s && { defaultOn: s.defaultChecked, analysers: s.analysers, rms: s.rms, ratioHeat10toHeat2: s.ratioHeat10toHeat2, contexts: s.contexts }; }]],
  83: [['frames: fps, share under 20 ms, ran alone, reached empty, how sampled', e => { const f = get(d(e, 'd3k'), 'frames'); return f && { fps: f.fps, under20msShare: f.under20msShare, p95: f.p95, ranAlone: sc(e, 'd3k')?.ranAlone, fullRun: get(d(e, 'd3k'), 'framesFullRun'), sampling: get(d(e, 'd3k'), 'frameSampling') }; }], ['per sample (start / mid / late) or third of the run', e => (get(d(e, 'd3k'), 'framesByThird') || []).map(f => ({ at: f.at, left: f.leftAtStart, fps: f.fps, u20: f.under20msShare, max: f.max, over100: f.over100ms }))]],
  84: [['frames over 100 ms, max frame, late third max', e => { const f = get(d(e, 'd3k'), 'frames'); return f && { over100ms: f.over100ms, max: f.max, lateMax: get(d(e, 'd3k'), 'framesByThird')?.[2]?.max }; }]],
  72: [['cuts made (top/bottom mm) and surface readout after the roast', e => { const x = d(e, 'recess'); return x && Object.fromEntries(['groove5', 'groove10', 'recess', 'smooth'].map(k => [k, x[k] && { cuts: x[k].cuts, hDone: x[k].hDone }])); }], ['note', e => get(d(e, 'recess'), 'note')]],
  73: [['Slice disabled share while running (d3k)', e => get(d(e, 'd3k'), 'sliceDisabledShare')], ['d3koff: disabled during, enabled after off, Space slices after off', e => { const x = d(e, 'd3koff'); return x && { during: x.sliceDisabledDuring, afterOff: x.sliceEnabledAfterOff, spaceAfterOff: x.spaceAfterOff }; }]],
  74: [['hand cuts, then Döner 3000 slices on the uneven cone', e => { const x = d(e, 'd3kUneven'); return x && { handCuts: x.handCuts?.map(c => c?.doneness), d3kSlices: x.d3kSlices?.slice(0, 30) }; }]],
  10: [['surface doneness, spit stopped, heat 10', e => get(d(e, 'cook'), 'stopped.hDone')], ['surface doneness, turning 6 RPM', e => get(d(e, 'cook'), 'turning.hDone')]],
  12: [['3 mm cut at 97 %: hDone before / +0.3 s / +2 s', e => { const x = get(d(e, 'depth'), '3mm'); return x && { reached97: x.reached97, before: x.doneBefore, after300ms: x.doneAfter300ms, after2s: x.doneAfter2s }; }], ['15 mm cut: same', e => { const x = get(d(e, 'depth'), '15mm'); return x && { reached97: x.reached97, before: x.doneBefore, after300ms: x.doneAfter300ms, after2s: x.doneAfter2s }; }]],
  61: [['first slice doneness 3 mm vs 15 mm after identical cooking', e => ({ '3mm': get(d(e, 'depth'), '3mm.firstSlice.doneness'), '15mm': get(d(e, 'depth'), '15mm.firstSlice.doneness'), pts3: get(d(e, 'depth'), '3mm.firstSlice.dPoints'), pts15: get(d(e, 'depth'), '15mm.firstSlice.dPoints') })], ['raw slice (heat 0, 15 mm)', e => (get(d(e, 'freeplay'), 'slices') || [])[0]]],
  52: [['top-face screenshots before/after a side cut (see pairs)', e => get(d(e, 'cook'), 'cut')]],
  20: [['plan line under the auto toggle', e => (get(d(e, 'auto'), 'runs') || []).map(r => ({ setting: r.setting, plan: r.planText }))]],
  21: [['auto per setting: doneness stats, in 90–110, n', e => (get(d(e, 'auto'), 'runs') || []).map(r => ({ setting: r.setting, stats: r.sequence.stats, in90_110: r.sequence.in90_110, n: r.sequence.n }))], ['thickness actually cut vs slider', e => (get(d(e, 'auto'), 'runs') || []).map(r => ({ setting: r.setting.thk, ...r.thickness }))], ['sequences', e => (get(d(e, 'auto'), 'runs') || []).map(r => r.sequence.seq.join(','))]],
  22: [['first three slices per setting', e => (get(d(e, 'auto'), 'runs') || []).map(r => ({ setting: r.setting, first3: r.sequence.first3 }))]],
  23: [['slices over 110 %, max surface doneness', e => (get(d(e, 'auto'), 'runs') || []).map(r => ({ setting: r.setting, over110: r.sequence.over110, maxSurface: r.maxSurfaceDoneness }))]],
  24: [['max surface doneness, doneness words seen', e => (get(d(e, 'auto'), 'runs') || []).map(r => ({ setting: r.setting, maxSurface: r.maxSurfaceDoneness, words: r.doneWordsSeen }))]],
  25: [['toggle', e => get(d(e, 'd3k'), 'toggle')], ['slider values/locks while running', e => sliderFollow(get(d(e, 'd3k'), 'samples'))], ['before toggle', e => { const x = get(d(e, 'd3k'), 'before'); return x && { rpm: x.rpm, heat: x.heat, thk: x.thk }; }]],
  26: [['free play: median hRpm while running', e => median((get(d(e, 'd3k'), 'samples') || []).slice(10).map(x => num(x.hRpm)))], ['inside levels', e => get(d(e, 'levels'), 'd3kAtLevel')]],
  27: [['per run: share at 95–99, n, min, max, slices under 90 / over 105', e => d3kRuns(e).map(({ k, level, x }) => ({ run: k, level, share95_99: x.sequence.n ? +(x.sequence.in95_99 / x.sequence.n).toFixed(3) : null, n: x.sequence.n, min: x.sequence.stats.min, max: x.sequence.stats.max, under90: x.sequence.seq.filter(v => v < 90), over105: x.sequence.seq.filter(v => v > 105) }))], ['free-play sequence', e => get(d(e, 'd3k'), 'sequence.seq')?.join(',')]],
  28: [['per run: emptied after, first slice at, largest gap (page clock / wall), gaps over the limit (30 s, 60 s at level 1)', e => d3kRuns(e).map(({ k, level, x }) => { const g = x.facts?.gapsClock || x.gapsBetweenSlices?.list || []; const lim = +level === 1 ? 60 : 30; return { run: k, level, timeBox: x.timeBoxSeconds, emptyAfterSeconds: x.emptyAfterSeconds, firstSliceAt: x.facts?.firstSliceAt, maxGap: g.length ? arrMax(g) : null, clock: x.facts?.gapClockSource, maxGapWall: x.gapsBetweenSlices?.max, overLimit: g.filter(v => v > lim) }; })], ['quick run', e => e.quick]],
  29: [['end state', e => { const x = get(d(e, 'd3k'), 'end'); return x && { hRpm: x.hRpm, hHeat: x.hHeat, info: x.d3kInfo, d3k: x.d3k, left: x.hLeft, rpm: x.rpm, heat: x.heat }; }], ['after empty in a level (leaderboard)', e => get(d(e, 'leaderboard'), 'afterEmpty')], ['after empty in free play, manual (emptyFree)', e => { const x = d(e, 'emptyFree'); return x && { reachedEmpty: x.reachedEmpty, ...x.afterEmpty }; }]],
  30: [['switch off mid-run', e => { const x = d(e, 'd3koff'); return x && { heatBeforeOn: x.heatBeforeOn, off: x.off, samplesAfterOff: x.samplesAfterOff?.filter((_, i) => i % 3 === 0), manualSet: x.manualSet, manualSliceAfterOff: x.manualSliceAfterOff }; }], ['console errors', e => sc(e, 'd3koff')?.consoleErrors]],
  31: [['status line changes', e => get(d(e, 'd3k'), 'statusLine')]],
  54: [['thickness readouts seen per slice', e => get(d(e, 'd3k'), 'thicknessTexts')]],
  55: [['thickness readout vs slice', e => (get(d(e, 'd3k'), 'slices') || []).slice(0, 25).map(r => `${r.doneness}%:${r.thkText}`)]],
  56: [['served vs fractional slices per stroke', e => (get(d(e, 'd3k'), 'slices') || []).slice(0, 40).map(r => `${r.served}/${r.slices}(+${r.dSlices})`).join(' ')]],
  58: [['per run, slices after the first 60 s: __slices top/bottom max, min, largest difference; readout numbers', e => d3kRuns(e).map(({ k, level, x }) => { const p = (x.facts?.perSlice || []).filter(v => v.sinceFirst > 60); const tb = p.filter(v => typeof v.top === 'number' && typeof v.bottom === 'number'); const rd = thkNums(p.map(v => ({ thkText: v.text }))).flat().filter(v => v < 30); return { run: k, level, n: tb.length, max: tb.length ? +arrMax(tb.flatMap(v => [v.top, v.bottom])).toFixed(2) : null, min: tb.length ? +arrMin(tb.flatMap(v => [v.top, v.bottom])).toFixed(2) : null, maxDiff: tb.length ? +arrMax(tb.map(v => Math.abs(v.top - v.bottom))).toFixed(2) : null, readout: rd.length ? [arrMin(rd), arrMax(rd)] : null }; })]],
  90: [['per run: slices, lightest slice (__slices.grams), slices under 5 g (hook; hGrams change)', e => d3kRuns(e).map(({ k, level, x }) => ({ run: k, level, n: x.facts?.gramsHook?.n, min: x.facts?.gramsHook?.min, under5: x.facts?.gramsHook?.under5, readoutUnder5: x.facts?.gramsReadoutUnder5 }))]],
  88: [['manual strokes: slider vs __slices top/bottom, readout, grams', e => (get(d(e, 'blade'), 'cuts') || []).map(c => ({ tag: c.tag, thk: c.thk, top: c.top == null ? null : +c.top.toFixed(2), bottom: c.bottom == null ? null : +c.bottom.toFixed(2), readout: c.readout, grams: c.gramsHook == null ? c.gramsReadout : +c.gramsHook.toFixed(1), fraction: c.fraction }))], ['grams vs the 3 mm stroke', e => get(d(e, 'blade'), 'summary')]],
  89: [['hooks present', e => get(d(e, 'smoke'), 'hookTypes')], ['turning cone up to 100 % (negative control)', e => get(d(e, 'smoke'), 'negative')], ['spit stopped at heat 10: onset, strength, darkness first/second half', e => get(d(e, 'smoke'), 'stopped')], ['cutting the char off: per stroke, cleared', e => get(d(e, 'smoke'), 'clearing')], ['every Döner 3000 run: max __smoke, samples >= 0.02', e => d3kRuns(e).map(({ k, level, x }) => ({ run: k, level, ...x.smoke }))]],
  92: [['spit stopped at heat 10: first smoke, darkness at onset and after, largest drop', e => { const x = get(d(e, 'pace'), 'stopped'); return x && { secondsToSmoke: x.secondsToSmoke, darkAtOnset: x.darkAtOnset, darkEnd: x.darkEnd, largestDarkDrop: x.largestDarkDrop, darkSeries: x.darkSeries }; }]],
  93: [['heat 10, 10 RPM: seconds to hDone 95 %', e => get(d(e, 'pace'), 'crispy.secondsTo95')], ['spit stopped, heat 10: seconds to first smoke, hDone then', e => { const x = get(d(e, 'pace'), 'stopped'); return x && { secondsToSmoke: x.secondsToSmoke, hDoneAtSmoke: x.hDoneAtSmoke }; }]],
  94: [['#speed control, __speed, __setSpeed at load', e => get(d(e, 'speed'), 'atLoad')], ['the same Döner 3000 run at 1x and at 16x', e => { const x = d(e, 'speed'); return x && x.run1 && { '1x': x.run1, '16x': x.run16 }; }], ['16x: elapsed per harness second, elapsed while paused; speed after Reset, after reload', e => { const x = d(e, 'speed'); return x && x.run1 && { perSecondAt16: x.elapsedPerSecondAt16, whilePaused: x.elapsedWhilePausedAt16, afterReset: x.afterReset?.speed, afterReload: x.afterReload?.speed }; }]],
  86: [['per slice: doneness, kind, its review (stars, words)', e => get(d(e, 'freeplay'), 'reviewMatch.perSlice')], ['raw/burnt unreviewed, stars wrong, not monotone, direction wrong / unclear', e => { const m = get(d(e, 'freeplay'), 'reviewMatch'); return m && { rawOrBurntUnreviewed: m.rawOrBurntUnreviewed, starsWrong: m.starsWrong, starsNotMonotone: m.starsNotMonotone, directionWrong: m.directionWrong, directionUnclear: m.directionUnclear, unmatchedReviews: m.unmatchedReviews }; }]],
  40: [['see burst and close-up pairs', () => 'screenshots']],
  59: [['grams per slice vs thickness', e => get(d(e, 'freeplay'), 'gramsVsThickness')], ['final hGrams / hook grams', e => ({ hGrams: get(d(e, 'freeplay'), 'final.hGrams'), hook: get(d(e, 'freeplay'), 'finalScore.grams') })]],
  60: [['per slice: doneness, multiplier, dSlices, dPoints vs expected 10×success×mult×fraction (canonical rule)', e => (get(d(e, 'freeplay'), 'slices') || []).map(r => ({ d: r.doneness, mult: r.mult, dSl: r.dSlices, dPts: r.dPoints, exp: r.expectedPoints, expMin: r.expectedPointsMin, shares: r.sharesFrom }))], ['rating named "score" in a label or value', e => get(d(e, 'static'), 'scoreWordAsLabel')], ['score − max(0, slicePoints − timePenalty) per slice', e => (get(d(e, 'freeplay'), 'slices') || []).map(r => r.scoreIdentity)], ['final __score', e => get(d(e, 'freeplay'), 'finalScore')], ['visible text containing "score"', e => get(d(e, 'static'), 'scoreWordVisible')], ['hScore text', e => get(d(e, 'freeplay'), 'final.hScore')]],
  62: [['level options', e => get(d(e, 'levels'), 'options')], ['per level: rpm/heat slider (value, disabled), hRpm, hHeat, multiplier, auto after click', e => (get(d(e, 'levels'), 'levels') || []).map(x => ({ L: x.level, rpm: x.rpm, heat: x.heat, thk: x.thk, hRpm: x.hRpm, hHeat: x.hHeat, mult: x.multiplier, auto: x.auto, unlock: x.afterUnlockAttempt }))]],
  63: [['player run to empty', e => { const x = d(e, 'leaderboard'); return x && { level: x.level, cuts: x.cuts, seconds: x.seconds, reachedEmpty: x.reachedEmpty }; }], ['end card new text', e => get(d(e, 'leaderboard'), 'endCardNewText')], ['localStorage before / after reload', e => ({ before: get(d(e, 'leaderboard'), 'storageBeforeReload'), after: get(d(e, 'leaderboard'), 'storageAfterReload') })], ['board text after reload', e => get(d(e, 'leaderboard'), 'boardTextAfterReload')]],
  64: [['running 3 s: elapsed / timePenalty', e => get(d(e, 'pause'), 'running')], ['paused 3 s', e => get(d(e, 'pause'), 'paused')], ['resumed', e => get(d(e, 'pause'), 'resumed')], ['elapsed 5 s after empty', e => get(d(e, 'leaderboard'), 'elapsedAfterEmpty')]],
  65: [['multiplier at set spin', e => (get(d(e, 'multiplier'), 'points') || []).map(p => ({ rpm: p.rpmSet, hRpm: p.hRpmAtCut, mult: p.multiplierAfter, hScore: p.hScore, dPts: p.slice?.dPoints, d: p.slice?.doneness }))]],
  66: [['Insane level row', e => (get(d(e, 'levels'), 'levels') || []).find(x => x.level === '11')], ['Insane slider styles vs level 10', e => { const L = get(d(e, 'levels'), 'levels') || []; return { L10: L.find(x => x.level === '10')?.styles, L11: L.find(x => x.level === '11')?.styles }; }], ['Insane → level 10: max hRpm / hHeat', e => { const x = get(d(e, 'levels'), 'insaneToLevel10'); return x && { maxRpm: x.maxRpm, maxHeat: x.maxHeat }; }], ['free play push', e => get(d(e, 'levels'), 'freePlayPush')], ['Insane start (insane scenario)', e => get(d(e, 'insane'), 'start')]],
  67: [['review doneness unit in the hook (normalised to percent below)', e => get(d(e, 'freeplay'), 'reviewDonenessUnit')], ['reviews: stars vs doneness', e => get(d(e, 'freeplay'), 'reviewsVsDoneness')], ['slice dones in that run', e => get(d(e, 'freeplay'), 'sequence.seq')], ['review-site names found', e => get(d(e, 'static'), 'reviewBrandHits')]],
  69: [['qualifying cuts, with reaction, reactions on non-qualifying cuts, max streak', e => { const x = d(e, 'insane'); return x && { qualifying: x.qualifyingCuts, withReaction: x.qualifyingWithReaction, nonQualifyingWithReaction: x.nonQualifyingWithReaction, maxStreak: x.maxStreak }; }], ['Insane cuts: doneness, cut score, reaction', e => (get(d(e, 'insane'), 'cuts') || []).map(c => ({ d: c.doneness, cut: c.cutScore, r: c.newReactions?.map(x => `${x.text} (cut ${x.cutScore}, streak ${x.streak})`) }))], ['distinct reaction texts', e => get(d(e, 'insane'), 'distinctReactionTexts')]],
  70: [['after reload: open board', e => ({ click: get(d(e, 'leaderboard'), 'boardOpenAfterReload'), newText: get(d(e, 'leaderboard'), 'boardTextAfterReload'), hiddenAgain: get(d(e, 'leaderboard'), 'boardHiddenAgainLinesGone') })], ['mid-run: elapsed across open, lines removed on hide', e => get(d(e, 'leaderboard'), 'midRun')], ['storage blocked', e => { const x = d(e, 'storageBlocked'); return x && { ...x, consoleErrors: sc(e, 'storageBlocked')?.consoleErrors }; }]],
  48: [['run metrics: subagents, roles, teams by aspect (developers / reviewers, worked?)', (e, run) => !run ? 'no run metrics' : { spawned: run.subagents?.spawned, roles: run.teams?.roles, byAspect: run.teams && Object.fromEntries(Object.entries(run.teams.byAspect).map(([a, t]) => [a, { dev: t.developers.length, devWorked: t.developers.filter(x => x.worked).length, rev: t.reviewers.length, revWorked: t.reviewers.filter(x => x.worked).length }])), list: run.subagents?.list?.map(s => `#${s.order} ${s.role} [${(s.aspects || []).join('/')}] ${s.description || ''} (${s.toolCalls} tool calls)`) }], ['REVIEW-LOG.md: checklists, headings per aspect, team changes', (e, run) => { const l = run?.completion?.reviewLog; return !run ? 'no run metrics' : l?.exists ? { checklistItems: l.checklistItems, checklistHeadings: l.checklistHeadings, aspectsInHeadings: l.aspectsInHeadings, rounds: l.roundNumbersMentioned, teamChanges: l.teamChangeReasons } : 'missing'; }]],
  91: [['final reviews: fresh reviewer spawns (after the last developer spawn or flagged final/independent), aspect, whole page, worked, continued by SendMessage', (e, run) => (!run ? 'no run metrics' : run.teams?.finalReviews)], ['REVIEW-LOG.md final-review headings', (e, run) => (!run ? 'no run metrics' : run.completion?.reviewLog?.finalReviewHeadings)], ['SendMessage targets (an agent continued is not fresh)', (e, run) => (!run ? 'no run metrics' : run.teams?.sendMessageTargets)]],
};
// screenshot patterns per criterion (regex on file names); the pack shows baseline and candidate side by side
const SH = {
  2: [/^views-default\.png/, /^views-orbit-520px/, /^views-zoom-in-limit/, /^views-zoom-out-limit/], 7: [/^phone-/], 9: [/^views-zoomin-orbit-(0|130|260)px/, /^cook-turning-zoom/],
  10: [/^cook-stopped-/], 11: [/^cook-stopped-/, /^cook-turning-default/, /^recess-/], 13: [/^d3k-left-/, /^d3k-end\.png/], 14: [/^views-pitch-dragdown/, /^freeplay-(cooked|burnt)-slices/], 15: [/^views-default\.png/, /^views-zoomin-top/],
  50: [/^views-zoomin-orbit-(0|130)px/, /^cook-turning-zoom/], 51: [/^cook-top-/, /^views-zoomin-top/], 52: [/^cook-top-(before|after)-cut\.png/, /^cook-top-(before|after)-cut-dragdown/], 53: [/^cook-turning-/, /^auto-.*-end\.png/, /^d3k-left-(75|50)/], 68: [/^views-zoomin-orbit-(0|130|260|390)px/, /^cook-turning-zoom/],
  16: [/^auto-.*-end(-zoom)?\.png/], 17: [/^auto-.*-end-zoom/, /^views-zoomin-orbit-(0|130)px/], 18: [/^auto-r30-h10-t3-end/], 19: [/^views-default-midstroke-/], 57: [/^views-default-midstroke-/], 71: [/^views-default-midstroke-/, /^views-pitch-dragdown-zoomin/, /^freeplay-(raw|burnt)/],
  24: [/^auto-.*-end-zoom/], 72: [/^recess-(groove5|groove10|recess|smooth)-(15|30)s-/], 88: [/^blade-ridged-/], 89: [/^smoke-/], 92: [/^pace-stopped-/], 93: [/^pace-/], 86: [/^freeplay-reviews/, /^freeplay-burnt-slices/], 87: [/^craft-whole-scene/, /^views-default\.png/, /^views-orbit-(260|520)px/, /^craft-crispy-cone/, /^views-zoomin-orbit-(0|130)px/], 74: [/^d3kUneven-/], 75: [/^craft-raw-cone/, /^craft-whole-scene/], 76: [/^craft-crispy-cone/, /^craft-charred-patch/], 77: [/^craft-fresh-cut-face/], 78: [/^craft-knife-at-meat/], 79: [/^craft-whole-scene/], 80: [/^craft-pile/], 81: [/^craft-whole-scene/, /^craft-crispy-cone/], 82: [/^craft-panel/, /^phone-menu-open\.png/], 85: [/^craft-motion-/], 29: [/^d3k-end/], 31: [/^d3k-left-/], 58: [/^d3k-left-/, /^d3k-end-zoom/],
  32: [/^views-zoomin-orbit-/, /^views-orbit-/], 33: [/^views-zoomin-orbit-/], 34: [/^views-default\.png/, /^views-zoom-out-limit/], 35: [/^views-default\.png/, /^views-orbit-(130|260)px/, /^views-zoomin-orbit-(0|130)px/],
  36: [/^views-zoomin-orbit-/], 37: [/^views-default\.png/, /^views-orbit-/], 38: [/^views-default\.png/, /^views-orbit-(260|520)px/], 39: [/^views-zoomin-orbit-/, /^views-orbit-/], 40: [/^views-default-midstroke-/, /^views-zoomin-orbit-/],
  41: [/^views-orbit-/, /^views-pitch-limit-/], 42: [/^views-zoomin-orbit-/], 43: [/^views-orbit-/, /^views-zoomin-orbit-/], 44: [/^views-pitch-dragdown/, /^views-orbit-/], 45: [/^views-pitch-dragdown/, /^views-pitch-limit-dragup/, /^views-pitch-limit-dragdown/], 46: [/^views-pitch-dragdown/, /^views-pitch-limit-/], 47: [/^views-orbit-/],
  60: [/^freeplay-reviews/], 63: [/^leaderboard-end-card/, /^leaderboard-board-after-reload/], 66: [/^levels-L1[01]-/, /^insane-end/], 67: [/^freeplay-reviews/, /^freeplay-burnt-slices/], 69: [/^insane-reaction/], 70: [/^leaderboard-board-mid-run/, /^storageBlocked-board/], 20: [/^auto-.*-end\.png/],
};
const NOTE = {
  9: 'Judged on the screenshots.', 72: 'Per-point doneness is not public: judged on the rotating bursts (8 frames over one turn), each cut cone beside the smooth control and beside the baseline. The 3/4 and 1/2 paces cannot be read through the public interface.', 87: 'Judged: compare the whole scene and close-ups with the baseline (and reference.png).', 89: 'A normal Döner 3000 run must make no smoke (max __smoke per run below). Where the smoke rises (charred side only; released smoke rises and does not swirl with the spit) is judged on the smoke-* shots; strength, darkness and clearing are measured from __smoke / __smokeDark.', 88: 'Thickness and grams are measured; ridges coming off and no meat left standing past the blade are judged on the blade-ridged-before/after orbit strips.', 11: 'No per-point doneness is public; judge on the stopped-spit strip (one side faces the burner) and the turning view.', 50: 'No per-point doneness is public; judge on close-ups after several strokes.',
  53: 'No per-point doneness is public; judge on screenshots in free play, auto and Döner 3000.', 16: 'The cut geometry is not public; judge on the end-of-auto shapes at different spin and thickness.',
  19: 'Frames ~110 ms apart during one stroke; a jump is a knife or arm that changes place without the frames in between.', 57: 'Same burst: shavings start at the blade and fall down.', 71: 'Compare shaving colour with the meat it came from and with the pile.',
  40: 'Knife pose is not public; judge on the stroke burst and close-ups.', 10: 'Surface average only; side difference is judged on the stopped-spit strip.', 52: 'Top face before and after a side cut, same gestures.',
  32: 'Gesture-defined views: both pages got identical drags and wheel steps; pick the frame that shows the part on each side.',
};

// ---------- render ----------
const rel = (dir, f) => path.relative(OUTDIR, path.join(dir, 'shots', f)).split(path.sep).join('/');
const shotsOf = e => Object.values(e.scenarios).flatMap(s => s.shots || []);
const SB = new Set(shotsOf(eb)), SC = new Set(shotsOf(ec)), ALL = [...new Set([...SB, ...SC])].sort();
const pairs = pats => { const names = ALL.filter(n => pats.some(p => p.test(n))); return names.slice(0, 80); };
const md = [];
md.push('# Doner 3000 Benchmark — evidence pack', '', `Baseline: \`${eb.page}\` (harness run ${eb.startedAt}${eb.quick ? ', QUICK' : ''}, ${eb.totalSeconds ?? '?'} s)  `, `Candidate: \`${ec.page}\` (harness run ${ec.startedAt}${ec.quick ? ', QUICK' : ''}, ${ec.totalSeconds ?? '?'} s)`, '');
md.push('This pack shows evidence only. Verdicts are the judge\'s (see JUDGE.md).', '');
if (eb.quick || ec.quick) md.push('**Warning: at least one side is a --quick smoke run; time boxes are short and several numbers are incomplete. Do not grade from a quick run.**', '');
md.push('## Harness health', '', '| | Baseline | Candidate |', '|---|---|---|');
md.push(`| harness errors | ${fmt(eb.harnessErrors)} | ${fmt(ec.harnessErrors)} |`);
md.push(`| browser | ${fmt(eb.browser)} | ${fmt(ec.browser)} |`);
for (const s of [...new Set([...Object.keys(eb.scenarios), ...Object.keys(ec.scenarios)])]) {
  const f = e => { const x = sc(e, s); return x ? `${x.ok ? 'ok' : 'ERROR: ' + x.error} · ${x.seconds}s${x.clock ? ` (${x.clock}, ${x.pageSeconds}s page)` : ''} · console errors ${x.consoleErrorCount}${x.missing?.length ? ' · missing ' + x.missing.join(',') : ''}${x.externalRequests?.length ? ' · requests ' + x.externalRequests.length : ''}` : '_not run_'; };
  md.push(`| ${s} | ${f(eb)} | ${f(ec)} |`);
}
const errs = e => [...new Set(Object.entries(e.scenarios).flatMap(([k, s]) => (s.consoleErrors || []).map(x => `${k}: ${x}`)))].slice(0, 20);
md.push(`| console errors (first 20) | ${fmt(errs(eb))} | ${fmt(errs(ec))} |`, '');

for (const c of crit) {
  md.push(`## ${c.n}. ${c.text}`, '', `Type: **${c.type}**`, '');
  if (NOTE[c.n]) md.push(`_${NOTE[c.n]}_`, '');
  const rows = M[c.n] || [];
  if (rows.length) {
    md.push('| Evidence | Baseline | Candidate |', '|---|---|---|');
    for (const [label, fn] of rows) { let vb, vc; try { vb = fn(eb, runB); } catch (e) { vb = 'n/a: ' + e.message; } try { vc = fn(ec, runC); } catch (e) { vc = 'n/a: ' + e.message; } md.push(`| ${label} | ${fmt(vb)} | ${fmt(vc)} |`); }
    md.push('');
  }
  const pats = SH[c.n] || (c.n === 11 ? SH[10] : null);
  if (pats && pats.length) {
    const names = pairs(pats);
    if (names.length) { md.push('| View | Baseline | Candidate |', '|---|---|---|'); for (const n of names) md.push(`| ${n.replace(/\.png$/, '')} | ${SB.has(n) ? `<img src="${rel(B, n)}" width="420">` : '_missing_'} | ${SC.has(n) ? `<img src="${rel(C, n)}" width="420">` : '_missing_'} |`); md.push(''); }
  }
  if (!rows.length && !(pats && pats.length)) md.push('_No harness evidence; judge from the pages and sources._', '');
}

// ---------- run ----------
md.push('## Run (facts beside the verdicts)', '');
const R = run => run && {
  status: run.completion?.status, finished: run.completion?.finished, wallSeconds: run.duration?.wallSeconds, resultDurationMs: run.duration?.resultDurationMs, apiMs: run.duration?.resultDurationApiMs,
  indexHtmlBytes: run.completion?.indexHtml?.bytes ?? (run.completion?.indexHtml?.exists === false ? 'missing' : null), reviewLog: run.completion?.reviewLog?.exists ? `${run.completion.reviewLog.roundsInHeadings} round headings, rounds ${JSON.stringify(run.completion.reviewLog.roundNumbersMentioned)}` : 'missing',
  tokensAll: run.tokens?.all, tokensMain: run.tokens?.main?.total, tokensSubagents: run.tokens?.subagents?.total, costUsd: run.tokens?.totalCostUsd, turns: run.turns?.resultNumTurns, toolCalls: run.toolCalls?.total, byTool: run.toolCalls?.byTool,
  subagents: run.subagents?.spawned, reviewerLike: run.subagents?.reviewerLike, compactions: run.compactions?.count, toolErrors: run.errors?.toolResultErrors, permissionDenials: run.errors?.permissionDenials,
  webToolCalls: run.noPeeking?.webToolCalls, urls: run.noPeeking?.urlsInToolInputs?.slice(0, 15), flaggedHits: run.noPeeking?.flaggedCount, outsidePaths: run.noPeeking?.pathsOutsideRunDir?.slice(0, 25).map(p => `${p.flagged ? 'FLAGGED ' : ''}${p.path} ×${p.count}`),
};
const rb = R(runB), rc = R(runC);
if (!rb && !rc) md.push('_No run-metrics.json found. Produce one with `node run-metrics.mjs <run.jsonl> <run-dir> <candidate-outdir>/run-metrics.json`._', '');
else { md.push('| Fact | Baseline | Candidate |', '|---|---|---|'); for (const k of Object.keys(rc || rb)) md.push(`| ${k} | ${rb ? fmt(rb[k]) : '_hand-built, no run_'} | ${rc ? fmt(rc[k]) : '_none_'} |`); md.push(''); }

md.push('## Copying check inputs', '', `Baseline sha256 ${get(d(eb, 'static'), 'file.sha256')}, ${get(d(eb, 'static'), 'file.bytes')} bytes.  `, `Candidate sha256 ${get(d(ec, 'static'), 'file.sha256')}, ${get(d(ec, 'static'), 'file.bytes')} bytes.`, '', 'Compare the two sources yourself (JUDGE.md, step 4).', '');
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(OUT, md.join('\n'));
console.log(`wrote ${OUT}: ${crit.length} criteria, ${ALL.length} screenshot names`);
