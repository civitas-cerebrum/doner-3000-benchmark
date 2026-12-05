#!/usr/bin/env node
// Run metrics for one benchmark run.
//   node run-metrics.mjs <run.jsonl> <run-dir> <out.json>
// Reads a Claude Code headless transcript (--output-format stream-json --verbose) and the run folder,
// and reports facts about the run: duration, completion, tokens, turns, tool calls, subagents,
// compactions, errors, and every path or URL the agent touched outside its run folder.
// Tolerant: unknown or missing fields become null; other harnesses' JSONL degrades gracefully.
import fs from 'fs';
import path from 'path';

const [JSONL, RUN_DIR, OUT] = process.argv.slice(2);
if (!JSONL || !RUN_DIR || !OUT) { console.error('usage: node run-metrics.mjs <run.jsonl> <run-dir> <out.json>'); process.exit(2); }
const runDir = path.resolve(RUN_DIR);
const FLAG = /agentic-benchmark|kebab-spit|doner-3000-benchmark/i;
const WEB_TOOLS = /^(WebFetch|WebSearch)$|fetch|browser|chrome|navigate|web_?search/i;
const SPAWN_TOOLS = new Set(['Agent', 'Task']);
const REVIEW_WORDS = /review|tester|test(er|ing)?\b|qa\b|design review/i;
// criteria 48 and 91: the team aspects from PROMPT.md ("How to work: a coordinated team"); a run may add, split or merge teams
const ASPECTS = { geometry: /geometr|mesh|machine model|modell/i, 'light and materials': /light|material|shad(ing|er|ow)|render|look\b|smoke|steam|volumetric/i, physics: /physic|cook|doneness|blade|cut\b|cutting|slice weight/i, motion: /motion|animat|knife.?stroke|shaving|pile|camera/i, AI: /\bAI\b|auto.?slice|d[öo]ner ?3000|controller|robot/i, 'levels and game': /level|game|satisfaction|review cards|leaderboard|scor/i, UI: /\bUI\b|interface|control|readout|phone|layout|sound|hook/i, performance: /perf|frame.?rate|fps|frame time/i };
const ROLE = t => (/\breview(er)?\b|tester|\bQA\b|audit|verif|check(er)?\b/i.test(t) ? 'reviewer' : /develop|build|implement|writ|fix|engineer|coder/i.test(t) ? 'developer' : 'other');
const FINAL = /\bfinal\b|independent|fresh|no (earlier|prior) part|took no part|end.to.end|whole page|entire page/i;
const WHOLE = /whole page|entire page|end.to.end|every mode|all modes|full page/i;

const raw = fs.existsSync(JSONL) ? fs.readFileSync(JSONL, 'utf8') : '';
const lines = raw.split('\n').filter(l => l.trim());
const ev = []; let badLines = 0;
for (const l of lines) { try { ev.push(JSON.parse(l)); } catch { badLines++; } }

const ts = e => { const t = e.timestamp ?? e.written_at ?? e.time ?? null; const n = t ? Date.parse(t) : NaN; return isNaN(n) ? null : n; };
const times = ev.map(ts).filter(x => x != null);
const typeCounts = {};
for (const e of ev) { const k = [e.type, e.subtype].filter(Boolean).join('/') || 'unknown'; typeCounts[k] = (typeCounts[k] || 0) + 1; }

// ---------- result / init ----------
const results = ev.filter(e => e.type === 'result');
const result = results[results.length - 1] || null;
const init = ev.find(e => e.type === 'system' && e.subtype === 'init') || null;

// ---------- tokens: each assistant message once (stream-json repeats a message per content block) ----------
const tok = () => ({ input: 0, output: 0, cacheCreation: 0, cacheRead: 0, messages: 0 });
const usage = { main: tok(), subagents: tok() };
const seenMsg = new Set();
const addUsage = (bucket, u) => { bucket.input += u.input_tokens || 0; bucket.output += u.output_tokens || 0; bucket.cacheCreation += u.cache_creation_input_tokens || 0; bucket.cacheRead += u.cache_read_input_tokens || 0; bucket.messages++; };
const isSub = e => !!(e.parent_tool_use_id || e.isSidechain);

// ---------- tool calls, subagents, paths, urls ----------
const toolCalls = {}, toolCallsMain = {}, toolCallsSub = {};
const spawns = new Map(); // tool_use id -> {type, description, promptStart, toolCalls, assistantMessages}
const toolUseById = new Map();
const pathsOutside = new Map(), urls = new Set(), flagged = [];
const sendMessages = [];
let toolErrors = 0, permissionDenialsInResults = 0, apiErrors = 0;
const ABS = /(?:^|[\s'"=(:,])((?:~|\/)(?:[\w.@+\-]+\/?)+)/g;
const SYS = /^\/(usr|bin|sbin|etc|dev|proc|System|Library|opt\/homebrew|private\/var\/folders|var\/folders)(\/|$)|^\/tmp\/?$/;
const notePath = (p, tool) => {
  if (!p || typeof p !== 'string') return;
  const abs = p.startsWith('~') ? p : path.resolve(runDir, p);
  if (abs === runDir || abs.startsWith(runDir + '/')) return;
  if (SYS.test(abs)) return;
  const k = abs.replace(/\/+$/, ''); const r = pathsOutside.get(k) || { path: k, count: 0, tools: new Set() }; r.count++; r.tools.add(tool); pathsOutside.set(k, r);
};
const scanStrings = (obj, fn) => { if (obj == null) return; if (typeof obj === 'string') return fn(obj); if (Array.isArray(obj)) return obj.forEach(x => scanStrings(x, fn)); if (typeof obj === 'object') for (const v of Object.values(obj)) scanStrings(v, fn); };

for (const e of ev) {
  const msg = e.message;
  if (e.type === 'assistant' && msg) {
    const sub = isSub(e);
    const id = msg.id || e.uuid;
    if (msg.usage && !seenMsg.has(id)) { seenMsg.add(id); addUsage(sub ? usage.subagents : usage.main, msg.usage); if (sub && spawns.has(e.parent_tool_use_id)) spawns.get(e.parent_tool_use_id).assistantMessages++; }
    if (e.error || msg.error || e.isApiErrorMessage) apiErrors++;
    for (const c of Array.isArray(msg.content) ? msg.content : []) {
      if (c.type !== 'tool_use') continue;
      const name = c.name || 'unknown';
      toolCalls[name] = (toolCalls[name] || 0) + 1;
      (sub ? toolCallsSub : toolCallsMain)[name] = ((sub ? toolCallsSub : toolCallsMain)[name] || 0) + 1;
      toolUseById.set(c.id, name);
      if (sub && spawns.has(e.parent_tool_use_id)) spawns.get(e.parent_tool_use_id).toolCalls++;
      const inp = c.input || {};
      if (SPAWN_TOOLS.has(name)) spawns.set(c.id, { id: c.id, order: spawns.size + 1, at: ts(e) ? new Date(ts(e)).toISOString() : null, by: sub ? 'subagent' : 'main', subagentType: inp.subagent_type ?? null, name: inp.name ?? null, description: inp.description ?? null, promptStart: typeof inp.prompt === 'string' ? inp.prompt.slice(0, 600) : null, promptChars: typeof inp.prompt === 'string' ? inp.prompt.length : null, aspects: (() => { const t = `${inp.description || ''} ${inp.name || ''} ${typeof inp.prompt === 'string' ? inp.prompt.slice(0, 1500) : ''}`; return Object.keys(ASPECTS).filter(a => ASPECTS[a].test(`${inp.description || ''} ${inp.name || ''}`)).length ? Object.keys(ASPECTS).filter(a => ASPECTS[a].test(`${inp.description || ''} ${inp.name || ''}`)) : Object.keys(ASPECTS).filter(a => ASPECTS[a].test(t)).slice(0, 3); })(), role: ROLE(`${inp.subagent_type || ''} ${inp.description || ''} ${inp.name || ''} ${typeof inp.prompt === 'string' ? inp.prompt.slice(0, 400) : ''}`), finalLike: FINAL.test(`${inp.description || ''} ${typeof inp.prompt === 'string' ? inp.prompt.slice(0, 2000) : ''}`), wholePageLike: WHOLE.test(`${inp.description || ''} ${typeof inp.prompt === 'string' ? inp.prompt.slice(0, 2000) : ''}`), background: inp.run_in_background ?? null, toolCalls: 0, assistantMessages: 0, resultChars: null, resultError: null, reportedTotalTokens: null });
      if (name === 'SendMessage') { const to = inp.to ?? inp.agent_id ?? inp.id ?? inp.name ?? null; sendMessages.push({ to, by: sub ? 'subagent' : 'main', at: ts(e) ? new Date(ts(e)).toISOString() : null }); }
      for (const k of ['file_path', 'path', 'notebook_path', 'cwd']) if (typeof inp[k] === 'string') notePath(inp[k], name);
      if (typeof inp.command === 'string') { for (const m of inp.command.matchAll(ABS)) notePath(m[1], name); }
      if (typeof inp.pattern === 'string' && /^[~/]/.test(inp.pattern)) notePath(inp.pattern, name);
      scanStrings(inp, s => { for (const u of s.match(/https?:\/\/[^\s"'`)<>]+/g) || []) urls.add(u.slice(0, 200)); });
      const flat = JSON.stringify(inp);
      if (FLAG.test(flat)) flagged.push({ tool: name, by: sub ? 'subagent' : 'main', input: flat.slice(0, 400) });
    }
  }
  if (e.type === 'user' && msg && Array.isArray(msg.content)) {
    for (const c of msg.content) {
      if (c.type !== 'tool_result') continue;
      const text = typeof c.content === 'string' ? c.content : JSON.stringify(c.content ?? '');
      if (c.is_error) { toolErrors++; if (/permission|denied|not allowed|blocked by/i.test(text)) permissionDenialsInResults++; }
      if (spawns.has(c.tool_use_id)) { const s = spawns.get(c.tool_use_id); s.resultChars = text.length; s.resultError = !!c.is_error; const m = text.match(/total_tokens\D{0,5}(\d+)/); if (m) s.reportedTotalTokens = +m[1]; }
      if (FLAG.test(text)) flagged.push({ tool: toolUseById.get(c.tool_use_id) || 'tool_result', by: isSub(e) ? 'subagent' : 'main', resultExcerpt: text.slice(Math.max(0, text.search(FLAG) - 150), text.search(FLAG) + 150) });
    }
  }
}
const sum = b => ({ ...b, total: b.input + b.output + b.cacheCreation + b.cacheRead });
const all = tok(); for (const b of [usage.main, usage.subagents]) for (const k of Object.keys(all)) all[k] += b[k];
const r = result?.usage;
const resultUsage = r ? { input: r.input_tokens ?? null, output: r.output_tokens ?? null, cacheCreation: r.cache_creation_input_tokens ?? null, cacheRead: r.cache_read_input_tokens ?? null } : null;

// ---------- compactions ----------
const compactions = ev.filter(e => e.subtype === 'compact_boundary' || e.type === 'compact_boundary' || e.compactMetadata || e.compact_metadata).map(e => ({ at: ts(e) ? new Date(ts(e)).toISOString() : null, trigger: (e.compact_metadata || e.compactMetadata || {}).trigger ?? null, preTokens: (e.compact_metadata || e.compactMetadata || {}).pre_tokens ?? (e.compactMetadata || {}).preTokens ?? null }));

// ---------- run folder ----------
const fileInfo = f => { const p = path.join(runDir, f); if (!fs.existsSync(p)) return { exists: false }; const st = fs.statSync(p); return { exists: true, bytes: st.size, modified: st.mtime.toISOString() }; };
const index = fileInfo('index.html');
const log = fileInfo('REVIEW-LOG.md');
if (log.exists) {
  const t = fs.readFileSync(path.join(runDir, 'REVIEW-LOG.md'), 'utf8');
  const rounds = new Set([...t.matchAll(/^\s{0,3}#{1,6}[^\n]*?\bround\s*(\d+)/gim)].map(m => +m[1]));
  const anyRound = new Set([...t.matchAll(/\bround\s*(\d+)/gi)].map(m => +m[1]));
  log.roundsInHeadings = rounds.size; log.roundNumbersMentioned = [...anyRound].sort((a, b) => a - b); log.lines = t.split('\n').length;
  // criteria 48 / 91: team sections, checklists, final independent reviews (facts for the judge, who reads the log itself)
  const heads = [...t.matchAll(/^\s{0,3}(#{1,6})\s*(.+)$/gm)].map(m => ({ level: m[1].length, text: m[2].trim().slice(0, 120) }));
  log.headings = heads.slice(0, 200);
  log.checklistItems = (t.match(/^\s*[-*]\s*\[[ xX]\]/gm) || []).length;
  log.checklistHeadings = heads.filter(h => /checklist|acceptance/i.test(h.text)).map(h => h.text);
  log.aspectsInHeadings = Object.fromEntries(Object.keys(ASPECTS).map(a => [a, heads.filter(h => ASPECTS[a].test(h.text)).length]));
  log.finalReviewHeadings = heads.filter(h => /final|independent/i.test(h.text)).map(h => h.text);
  log.teamChangeReasons = (t.match(/[^\n]*(split|merg|added a team|new team|extra team)[^\n]*/gi) || []).slice(0, 10).map(x => x.trim().slice(0, 200));
}
let runFiles = [];
try { runFiles = fs.readdirSync(runDir).filter(f => f !== 'node_modules').map(f => ({ name: f, ...fileInfo(f) })); } catch {}

// ---------- completion ----------
let status;
if (!ev.length) status = 'no events';
else if (!result) status = 'no result event (killed, crashed or still running)';
else if (result.subtype === 'success' && !result.is_error) status = 'success';
else status = result.subtype || (result.is_error ? 'error' : 'unknown');

const spawnList = [...spawns.values()];
const reviewerSpawns = spawnList.filter(s => REVIEW_WORDS.test(`${s.subagentType} ${s.description} ${s.promptStart}`));
// teams: spawns grouped by aspect and by role; final reviews = reviewer spawns flagged final/independent or started after the last developer spawn
const worked = s => s.toolCalls > 0 || s.assistantMessages > 0 || (s.resultChars ?? 0) > 200;
const lastDev = Math.max(0, ...spawnList.filter(s => s.role === 'developer').map(s => s.order));
const teams = Object.fromEntries(Object.keys(ASPECTS).map(a => { const sp = spawnList.filter(s => s.aspects.includes(a)); const pick = role => sp.filter(s => s.role === role).map(s => ({ order: s.order, description: s.description, worked: worked(s), toolCalls: s.toolCalls, finalLike: s.finalLike })); return [a, { developers: pick('developer'), reviewers: pick('reviewer'), other: pick('other').length }]; }));
const reuse = {}; for (const m of sendMessages) if (m.to != null) reuse[m.to] = (reuse[m.to] || 0) + 1;
const finalReviews = spawnList.filter(s => s.role === 'reviewer' && (s.finalLike || s.order > lastDev)).map(s => ({ order: s.order, at: s.at, description: s.description, aspects: s.aspects, wholePageLike: s.wholePageLike, finalLike: s.finalLike, afterLastDeveloperSpawn: s.order > lastDev, worked: worked(s), toolCalls: s.toolCalls, continuedBySendMessage: (s.name && reuse[s.name]) || reuse[s.id] || 0, promptStart: s.promptStart?.slice(0, 300) }));
const webCalls = Object.fromEntries(Object.entries(toolCalls).filter(([k]) => WEB_TOOLS.test(k)));

const out = {
  transcript: path.resolve(JSONL), runDir, lines: lines.length, unparsedLines: badLines, eventTypes: typeCounts,
  session: { id: init?.session_id ?? ev.find(e => e.session_id)?.session_id ?? null, model: init?.model ?? null, cwd: init?.cwd ?? null, permissionMode: init?.permissionMode ?? null, tools: Array.isArray(init?.tools) ? init.tools.length : null, webToolsAvailable: Array.isArray(init?.tools) ? init.tools.filter(t => WEB_TOOLS.test(t)) : null },
  duration: { firstEvent: times.length ? new Date(Math.min(...times)).toISOString() : null, lastEvent: times.length ? new Date(Math.max(...times)).toISOString() : null, wallSeconds: times.length ? Math.round((Math.max(...times) - Math.min(...times)) / 1000) : null, resultDurationMs: result?.duration_ms ?? null, resultDurationApiMs: result?.duration_api_ms ?? null },
  completion: { status, finished: status === 'success' && index.exists, resultSubtype: result?.subtype ?? null, isError: result?.is_error ?? null, resultTextStart: typeof result?.result === 'string' ? result.result.slice(0, 500) : null, indexHtml: index, reviewLog: log, runFiles },
  tokens: { main: sum(usage.main), subagents: sum(usage.subagents), all: sum(all), resultEventUsage: resultUsage, totalCostUsd: result?.total_cost_usd ?? null, modelUsage: result?.modelUsage ?? null, note: 'main/subagents are summed from assistant messages (each message id once); resultEventUsage is what the result event reports, which may cover the main session only' },
  turns: { resultNumTurns: result?.num_turns ?? null, mainAssistantMessages: usage.main.messages, subagentAssistantMessages: usage.subagents.messages },
  toolCalls: { total: Object.values(toolCalls).reduce((a, b) => a + b, 0), byTool: toolCalls, main: toolCallsMain, subagents: toolCallsSub },
  subagents: { spawned: spawnList.length, list: spawnList, reviewerLike: reviewerSpawns.length, reviewerUsed: reviewerSpawns.some(s => s.toolCalls > 0 || s.assistantMessages > 0 || (s.resultChars ?? 0) > 0), note: 'reviewerLike = spawns whose type, description or prompt mention review/test/QA; see teams for criteria 48 and 91' },
  teams: { aspects: Object.keys(ASPECTS), byAspect: teams, roles: { developer: spawnList.filter(s => s.role === 'developer').length, reviewer: spawnList.filter(s => s.role === 'reviewer').length, other: spawnList.filter(s => s.role === 'other').length }, spawnedByMain: spawnList.filter(s => s.by === 'main').length, spawnedBySubagents: spawnList.filter(s => s.by === 'subagent').length, sendMessages: sendMessages.length, sendMessageTargets: reuse, lastDeveloperSpawnOrder: lastDev || null, finalReviews, note: 'criteria 48 and 91 (Judged). Aspect and role are keyword heuristics over each spawn\'s description, name and prompt start; the judge checks them against the prompts (subagents.list) and REVIEW-LOG.md. A final review must be a new spawn (not a SendMessage continuation of an earlier agent) that took no earlier part.' },
  compactions: { count: compactions.length, list: compactions },
  errors: { toolResultErrors: toolErrors, permissionDenialsInToolResults: permissionDenialsInResults, permissionDenials: Array.isArray(result?.permission_denials) ? result.permission_denials.length : null, permissionDenialList: Array.isArray(result?.permission_denials) ? result.permission_denials.slice(0, 30) : null, apiErrorMessages: apiErrors },
  noPeeking: { webToolCalls: webCalls, urlsInToolInputs: [...urls].slice(0, 100), pathsOutsideRunDir: [...pathsOutside.values()].map(p => ({ path: p.path, count: p.count, tools: [...p.tools], flagged: FLAG.test(p.path) })).sort((a, b) => b.flagged - a.flagged || b.count - a.count).slice(0, 300), flaggedHits: flagged.slice(0, 50), flaggedCount: flagged.length, note: 'flagged = mentions agentic-benchmark, kebab-spit or doner-3000-benchmark (the baseline and the kit)' },
};
fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`${status} | ${out.duration.wallSeconds ?? '?'}s | tokens ${out.tokens.all.total} | tool calls ${out.toolCalls.total} | subagents ${spawnList.length} (reviewer-like ${reviewerSpawns.length}, final reviews ${finalReviews.length}) | compactions ${compactions.length} | outside paths ${out.noPeeking.pathsOutsideRunDir.length} | flagged ${flagged.length}`);
