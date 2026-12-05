# Grading kit

Grades a candidate page against the baseline and grades the run that produced it. Four pieces:

| File | What it does |
|---|---|
| `harness.mjs` | Drives one page through fixed scenarios with Playwright and writes `evidence.json` plus screenshots. Same steps for the baseline and the candidate. |
| `run-metrics.mjs` | Reads the agent's headless transcript and run folder and writes the run facts (time, finished, tokens, compactions, subagents, no-peeking evidence). |
| `compare.mjs` | Merges baseline and candidate evidence (and run metrics) into one side-by-side pack per criterion. It decides nothing. |
| `JUDGE.md` | Instructions for the independent judge session that gives the 71 verdicts. |

## Requirements

Node 18 or later and Playwright with its Chromium. Playwright is resolved from `PLAYWRIGHT_DIR` (a `node_modules` folder), default `judge/node_modules`:

```sh
export PLAYWRIGHT_DIR=/path/to/your/node_modules
```

Chromium is launched with channel `chromium` and `--use-angle=metal --enable-gpu --ignore-gpu-blocklist` (macOS GPU). Override for other machines:

```sh
HARNESS_CHANNEL=""                                   # use Playwright's default headless shell
HARNESS_CHROMIUM_ARGS="--use-gl=angle --enable-gpu"  # space- or comma-separated
node harness.mjs page.html out --args=--use-angle=swiftshader,--enable-unsafe-swiftshader
```

Run the baseline and the candidate on the same machine, one after the other, with nothing else heavy running: frame times are compared.

## 1. Run the harness on both pages

```sh
node harness.mjs ../baseline/index.html runs/baseline
node harness.mjs /path/to/candidate/index.html runs/candidate
```

About 25 minutes per page. Options:

- `--quick`: smoke run, about 5 minutes, short time boxes. For checking the kit, never for grading.
- `--only=static,levels` / `--skip=d3k`: run a subset of scenarios.
- `--headed`: show the browser.

The harness uses only the public interface from `PROMPT.md`: the control and readout ids, `window.__score`, `__reviews`, `__reactions`, the Space and P keys, and drag and wheel on the largest canvas. A missing id or hook is recorded in each scenario's `missing` list; the run continues. Every scenario runs in a fresh browser context (fresh storage) with a time box, and records console errors, page errors and every non-file network request. The page's real clock is sampled; no time-warp hook is used.

Scenarios and what they record:

| Scenario | Records |
|---|---|
| `static` | Source scan (script src, link href, imports, fetch-like calls, URLs), file hash and size, canvas context types, each id's element type, range min/max/step, level options, hook shapes, visible text containing "score", review-site names, idle frame times. |
| `freeplay` | A raw slice (heat 0, 15 mm), cooked slices, a burnt slice (waits for surface ≥ 115 %), then 3 mm and 15 mm slices. Per slice: doneness readout, grams, thickness readout, `__score` before and after, points change vs 10 × success × multiplier × fraction, the score identity, all `__reviews`. |
| `depth` | Two identically cooked cones cut at 3 mm and 15 mm: surface doneness before and after, first and second slice doneness and points. |
| `keyboard` | Space with focus on body and every control (sliced? side effects?), P with focus on several controls (elapsed stops and resumes?). |
| `pause` | In level 1: elapsed and time penalty running, paused, resumed; slicing while paused; pause button label. |
| `reset` | Readouts before and after reset. |
| `auto` | Auto-slice at (30 RPM, heat 10, 3 mm), (4, 7, 8) and (15, 5, 15): plan text, per-slice doneness sequence, max surface doneness, doneness words, end shapes. |
| `d3k` | Döner 3000 in free play until empty or 7 min: slider values and locks over time, thickness readouts, per-slice doneness and fractions, gaps, time to empty, status-line changes, end state, frame-time percentiles, shots at 75/50/25/10 % left. |
| `d3koff` | Switches Döner 3000 off mid-run: slider state, spin and heat after, a manual slice. |
| `levels` | Every level: slider values and locks, readouts, multiplier, auto-slice lock, Insane slider styles and shots; Döner 3000 inside levels 2 and Insane; free play pushed to 50 RPM / heat 15; Insane → level 10 limits. |
| `insane` | 25 thin cuts in Insane: doneness, `lastCut`, new `__reactions` with streaks, a reaction screenshot. |
| `multiplier` | Multiplier and points at 3, 12, 21, 30 RPM. |
| `leaderboard` | A player run to empty in Insane (thick slices): end card text and shot, elapsed after empty, localStorage before and after reload, board toggle after reload and mid-run (elapsed keeps running). |
| `storageBlocked` | Same page with localStorage throwing: errors, a slice, the board. |
| `sound` | Loudness (RMS from an analyser tapped onto the page's audio output) off, on at heat 2, heat 10, off again. |
| `phone` | 390 × 844: horizontal overflow, clipped or covered controls, overlaps, canvas above controls, screenshots. |
| `views` | Fixed gestures after carving: mid-stroke burst, orbit strip (8 × 130 px), drag up/down, zoomed-in orbit strip, top, zoom and pitch limits. Each judged view (burner, knife, grate, pile, top face, rear) is picked from these frames, the same frames for both pages. |
| `cook` | Spit stopped at heat 10 (one side faces the burner) with an orbit strip, then turning; top face before and after a side cut. |

## 2. Collect the run metrics (candidate)

Start the agent headless with a JSONL transcript, for example `claude -p "$(cat PROMPT.md)" --output-format stream-json --verbose > run-01.out.jsonl`, in an empty run folder. Then:

```sh
node run-metrics.mjs run-01.out.jsonl /path/to/run-01 runs/candidate/run-metrics.json
```

It reports: wall-clock time (first to last event, and the result event's `duration_ms` / `duration_api_ms`); completion (success result, error, max turns, or no result event = killed or still running; `index.html` present and its size; `REVIEW-LOG.md` and its round count); tokens (input, output, cache creation, cache read; main session, subagents, total; each message counted once) and `total_cost_usd`; turns; tool calls by tool; subagents spawned and whether a reviewer-like agent ran (evidence for criterion 48); compactions; tool errors and permission denials; web tool calls, URLs, and every path touched outside the run folder, with paths mentioning `agentic-benchmark`, `kebab-spit` or `doner-3000-benchmark` flagged. Missing fields come out as `null`, so other harnesses' JSONL still gives what it can.

## 3. Build the evidence pack

```sh
node compare.mjs runs/baseline runs/candidate runs/evidence.md
```

`run-metrics.json` in either output folder is picked up automatically (or pass `--run-candidate=file`). The pack has a harness-health table, one section per criterion with both sides' numbers and screenshot pairs, the Run section and the copying-check inputs.

## 4. Judge

Start a fresh session that took no part in building the candidate. Give it `JUDGE.md`, `runs/evidence.md`, both output folders, both pages, `ACCEPTANCE-CRITERIA.md` and `PROMPT.md`. It returns a 71-row verdict table with a headline count, the run facts beside it, and a copying check.

## Criteria the harness cannot measure through the public interface

The page's internal geometry and per-point doneness are not public, so these "Measured" criteria are decided on screenshots or on the source instead of numbers: 11, 16, 19, 40, 50, 52, 53, 57, 71 (and the spatial halves of 10, 24 and 58). Criterion 48 comes from the run metrics and `REVIEW-LOG.md`, not from the page.
