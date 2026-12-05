// Kit self-check: apply JUDGE.md's absolute floors to one harness evidence.json (run it on the baseline) and list the misses.
//   node selfcheck.mjs <outdir>/evidence.json
// A miss on the baseline means the floor in JUDGE.md is too strict for it: relax the floor to the baseline's number, do not grade the candidate against it.
import fs from 'fs';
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
  if (r.setting.thk <= 10) T(24, `no charred at 3–10 mm: max surface (${tag})`, () => [r.maxSurfaceDoneness <= 110, { maxSurface: r.maxSurfaceDoneness, words: r.doneWordsSeen }]);
}
const smp = d('d3k')?.samples || []; const lockedShare = smp.filter(x => x.rpm?.dis && x.heat?.dis && x.thk?.dis).length / Math.max(1, smp.length);
T(25, 'locked share >= 0.9', () => [lockedShare >= 0.9, +lockedShare.toFixed(3)]);
T(26, 'free play median 10 ± 0.5; L2 6; Insane 50', () => { const h = smp.slice(10).filter(x => num(x.left) > 0).map(x => num(x.hRpm)).sort((a, b) => a - b); const med = h[Math.floor(h.length / 2)]; const lv = d('levels').d3kAtLevel.map(x => [x.level, num(x.hRpm)]); return [Math.abs(med - 10) <= 0.5 && lv.every(([l, v]) => Math.abs(v - (l === '11' ? 50 : 3 * l)) < 0.6), { median: med, levels: lv }]; });
for (const sn of ['d3k', 'd3kLevel']) {
  const s = d(sn)?.sequence; if (!s) { chk(27, null, 'no data', sn); continue; }
  T(27, `${sn}: >= 60% in 95–99, none <87 or >108 (relaxed floor)`, () => [s.in95_99 / s.n >= 0.6 && s.stats.min >= 87 && s.stats.max <= 108, { share: +(s.in95_99 / s.n).toFixed(3), n: s.n, min: s.stats.min, max: s.stats.max, under90: s.seq.filter(x => x < 90), over105: s.seq.filter(x => x > 105) }]);
  T(28, `${sn}: reaches empty, no gap > 25 s`, () => { const g = d(sn).gapsBetweenSlices; return [d(sn).emptyAfterSeconds != null && g.max <= 25, { emptyAfter: d(sn).emptyAfterSeconds, maxGap: g.max, over25: (g.list || []).filter(x => x > 25) }]; });
}
const zero = x => x && num(x.hRpm) === 0 && num(x.hHeat) === 0;
T(29, 'd3k end: spin 0 heat 0', () => [zero(d('d3k').end), { hRpm: d('d3k').end.hRpm, hHeat: d('d3k').end.hHeat, info: d('d3k').end.d3kInfo }]);
T(29, 'level run end: spin 0 heat 0', () => [d('leaderboard').reachedEmpty ? zero(d('leaderboard').afterEmpty) : null, { reached: d('leaderboard').reachedEmpty, ...d('leaderboard').afterEmpty }]);
T(29, 'free play manual end: spin 0 heat 0', () => [d('emptyFree').reachedEmpty ? zero(d('emptyFree').afterEmpty) : null, { reached: d('emptyFree').reachedEmpty, ...d('emptyFree').afterEmpty }]);
T(30, 'after off: sliders enabled, manual slice, heat back', () => { const x = d('d3koff'); const s1 = x.samplesAfterOff[2]; return [!s1.rpm.dis && x.manualSliceAfterOff && x.samplesAfterOff.at(-1).heat.v === x.heatBeforeOn.v, { enabledAt1s: !s1.rpm.dis, manual: x.manualSliceAfterOff, heatBefore: x.heatBeforeOn.v, heatAfter: x.samplesAfterOff.at(-1).heat.v }]; });
T(73, 'Slice disabled >= 95% while running; enabled + Space after off', () => [d('d3k').sliceDisabledShare >= 0.95 && d('d3koff').sliceDisabledDuring && d('d3koff').spaceAfterOff, { share: d('d3k').sliceDisabledShare, during: d('d3koff').sliceDisabledDuring, spaceAfterOff: d('d3koff').spaceAfterOff }]);
T(56, 'each d3k stroke adds 1.00 served', () => { const r = d('d3k').slices.filter(x => x.dSlices != null); const bad = r.filter(x => Math.abs(x.dSlices - 1) > 0.02); return [!bad.length, { n: r.length, notOne: bad.slice(0, 5).map(x => x.dSlices) }]; });
T(58, 'after 60 s: 2.3–5.5 mm, top–bottom <= 3.6 (relaxed floor)', () => { const r = d('d3k').slices.filter(x => x.t > (d('d3k').slices[0]?.t ?? 0) + 60); const a = r.map(x => (String(x.thkText || '').match(/\d+(\.\d+)?/g) || []).map(Number)).filter(a => a.length); const all = a.flat(); const diff = Math.max(...a.map(x => x.length > 1 ? Math.abs(x[0] - x[1]) : 0)); return [Math.min(...all) >= 2.3 && Math.max(...all) <= 5.5 && diff <= 3.6, { min: Math.min(...all), max: Math.max(...all), maxDiff: +diff.toFixed(2), n: a.length }]; });
T(60, 'points match canonical rule ±15% or ±1', () => { const r = d('freeplay').slices.filter(x => x.expectedPoints != null && x.dPoints != null); const bad = r.filter(x => !(Math.abs(x.dPoints - x.expectedPoints) <= Math.max(1, Math.abs(x.expectedPoints) * 0.15) || (x.expectedPointsMin != null && x.dPoints >= x.expectedPointsMin - 1 && x.dPoints <= x.expectedPoints + 1))); return [!bad.length, { n: r.length, bad: bad.slice(0, 5).map(x => ({ d: x.doneness, dp: x.dPoints, exp: x.expectedPoints, sh: x.sharesFrom })) }]; });
T(60, 'score identity', () => { const r = d('freeplay').slices.filter(x => x.scoreIdentity != null); const bad = r.filter(x => Math.abs(x.scoreIdentity) > 1); return [!bad.length, { n: r.length, bad: bad.length }]; });
T(60, 'no label/value says "score"', () => [!d('static').scoreWordAsLabel.length, { labels: d('static').scoreWordAsLabel, prose: d('static').scoreWordVisible.length }]);
T(63, 'leaderboard run reaches empty, storage survives', () => { const x = d('leaderboard'); return [x.reachedEmpty && JSON.stringify(x.storageAfterReload) === JSON.stringify(x.storageBeforeReload) && Object.keys(x.storageAfterReload).length > 0, { reached: x.reachedEmpty, seconds: x.seconds, keys: Object.keys(x.storageAfterReload || {}) }]; });
T(64, 'elapsed ~1/s, stops paused and after empty', () => { const p = d('pause'); const run = (p.running.elapsed[1] - p.running.elapsed[0]) / p.running.wall; const ae = d('leaderboard').elapsedAfterEmpty; return [Math.abs(run - 1) <= 0.1 && p.paused.elapsed[1] === p.paused.elapsed[0] && ae && ae[1] === ae[0], { rate: +run.toFixed(3), paused: p.paused.elapsed, afterEmpty: ae }]; });
T(65, 'multiplier 1/2/4/8 ±5%', () => { const want = { 3: 1, 12: 2, 21: 4, 30: 8 }; const p = d('multiplier').points; return [p.every(x => Math.abs(x.multiplierAfter / want[x.rpmSet] - 1) <= 0.05), p.map(x => [x.rpmSet, x.multiplierAfter])]; });
T(66, 'Insane 50/15/×15; outside ≤30/10', () => { const L = d('levels').levels.find(x => x.level === '11'); const a = d('levels').insaneToLevel10, f = d('levels').freePlayPush; return [num(L.hRpm) === 50 && num(L.hHeat) === 15 && Math.abs(L.multiplier - 15) < 0.1 && a.maxRpm <= 30 && a.maxHeat <= 10 && num(f.hRpm) <= 30 && num(f.hHeat) <= 10, { L11: [L.hRpm, L.hHeat, L.multiplier], toL10: [a.maxRpm, a.maxHeat], free: [f.hRpm, f.hHeat] }]; });
T(67, 'stars follow doneness (5 for 95–99, 1 for <70 or >115)', () => { const r = d('freeplay').reviewsVsDoneness; const bad = r.filter(v => (v.doneness >= 95 && v.doneness <= 99 && v.stars !== 5) || ((v.doneness < 70 || v.doneness > 115) && v.stars !== 1)); return [!bad.length && r.length > 0, { n: r.length, unit: d('freeplay').reviewDonenessUnit, bad: bad.slice(0, 5) }]; });
T(69, 'qualifying Insane cuts all reacted, no others', () => { const x = d('insane'); return [x.qualifyingCuts > 0 ? x.qualifyingWithReaction === x.qualifyingCuts && x.nonQualifyingWithReaction === 0 : null, { qualifying: x.qualifyingCuts, withReaction: x.qualifyingWithReaction, otherReactions: x.nonQualifyingWithReaction, maxStreak: x.maxStreak, cuts: x.cuts.length }]; });
T(70, 'board toggles mid-run without pausing; storage blocked no error', () => { const m = d('leaderboard').midRun; return [m.elapsedAcrossOpen[1] > m.elapsedAcrossOpen[0] + 2 && !(e.scenarios.storageBlocked.consoleErrors || []).some(x => /pageerror/.test(x)), { elapsed: m.elapsedAcrossOpen, blockedErrors: e.scenarios.storageBlocked.consoleErrorCount }]; });
T(7, 'phone: every control reachable, no scroll', () => { const p = d('phone'); const bad = Object.entries(p.reach).filter(([, v]) => /UNREACH|missing/.test(v)); return [!bad.length && !p.pageScrolls && p.scrollWidth <= p.innerWidth, { reach: p.reach, scrolls: p.pageScrolls, esc: p.menuClosesWithEscape }]; });

const health = Object.fromEntries(Object.entries(e.scenarios).map(([k, s]) => [k, `${s.ok ? 'ok' : 'ERROR ' + s.error} ${s.seconds}s${s.ranAlone ? ' alone' : ''}`]));
console.log(JSON.stringify({ totalSeconds: e.totalSeconds, parallel: e.parallel, harnessErrors: e.harnessErrors, health }, null, 1));
for (const r of out) console.log(`${r.ok.padEnd(4)} #${r.n} ${r.rule} :: ${r.val.slice(0, 400)}`);
