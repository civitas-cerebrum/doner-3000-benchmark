#!/usr/bin/env node
// One command to grade a candidate: harness on the candidate, the baseline's evidence from the cache, then the evidence pack.
//   node grade.mjs <candidate/index.html> <outdir> [--baseline=../../../doner-3000-benchmark/baseline/index.html] [--parallel=4] [--remeasure] [harness flags]
// Baseline cache: runs/baseline-<sha256 of the baseline file, 16 hex>/ holds the baseline's evidence.json and shots. It is reused as long
// as both the baseline file and the harness (harness.mjs + vclock.mjs, recorded in evidence.harness.sha256) are unchanged; otherwise,
// or with --remeasure, the baseline is measured again first. The candidate is always measured.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flags = Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [CAND, OUTA] = argv.filter(a => !a.startsWith('--'));
if (!CAND || !OUTA) { console.error('usage: node grade.mjs <candidate/index.html> <outdir> [--baseline=path] [--parallel=N] [--remeasure]'); process.exit(2); }
const BASE = path.resolve(flags.baseline || process.env.DONER_BASELINE || path.join(HERE, '..', 'baseline', 'index.html'));
if (!fs.existsSync(BASE)) { console.error('baseline not found:', BASE, '(pass --baseline=path)'); process.exit(2); }
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const harnessSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE, 'harness.mjs'))).update(fs.readFileSync(path.join(HERE, 'vclock.mjs'))).digest('hex').slice(0, 16);
const pass = Object.entries(flags).filter(([k]) => !['baseline', 'remeasure'].includes(k)).map(([k, v]) => (v === true ? `--${k}` : `--${k}=${v}`));
if (!flags.parallel) pass.push('--parallel=4');
const run = (page, out) => { const t = Date.now(); const r = spawnSync(process.execPath, [path.join(HERE, 'harness.mjs'), page, out, ...pass], { stdio: 'inherit' }); if (r.status) process.exit(r.status); return Math.round((Date.now() - t) / 1000); };

const bsha = sha(BASE).slice(0, 16), bdir = path.join(HERE, 'runs', `baseline-${bsha}`), bev = path.join(bdir, 'evidence.json');
let cached = false;
if (!flags.remeasure && fs.existsSync(bev)) { const e = JSON.parse(fs.readFileSync(bev, 'utf8')); cached = e.harness?.sha256 === harnessSha && !e.quick === !flags.quick; if (!cached) console.log(`baseline cache ${bdir} was made by harness ${e.harness?.sha256}${e.quick ? ' (quick)' : ''}; this harness is ${harnessSha}: re-measuring`); }
const times = {};
if (cached) { console.log(`baseline: cached evidence ${bdir}`); const h = JSON.parse(fs.readFileSync(bev, 'utf8')).host; if (h !== os.hostname()) console.log(`WARNING: cached baseline measured on ${h || 'an unknown host'}, not this machine: frame times (8, 83, 84) are not comparable; use --remeasure`); } else { console.log(`baseline: measuring ${BASE} into ${bdir}`); fs.rmSync(bdir, { recursive: true, force: true }); times.baselineSeconds = run(BASE, bdir); }
const out = path.resolve(OUTA);
times.candidateSeconds = run(path.resolve(CAND), out);
const r = spawnSync(process.execPath, [path.join(HERE, 'compare.mjs'), bdir, out, path.join(out, 'evidence.md')], { stdio: 'inherit' });
fs.writeFileSync(path.join(out, 'grade-run.json'), JSON.stringify({ baseline: BASE, baselineSha256: sha(BASE), baselineEvidence: bdir, baselineCached: cached, harness: harnessSha, ...times, at: new Date().toISOString() }, null, 1));
console.log(`done: candidate ${times.candidateSeconds}s${cached ? ', baseline from cache' : `, baseline ${times.baselineSeconds}s`}; pack ${path.join(out, 'evidence.md')}`);
process.exit(r.status || 0);
