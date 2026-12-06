# Grading kit

Grades a candidate page against the baseline and grades the run that produced it. Five pieces:

| File | What it does |
|---|---|
| `harness.mjs` | Drives one page through fixed scenarios with Playwright and writes `evidence.json` plus screenshots. Same steps for the baseline and the candidate. |
| `run-metrics.mjs` | Reads the agent's headless transcript and run folder and writes the run facts (time, finished, tokens, compactions, subagents, no-peeking evidence). |
| `compare.mjs` | Merges baseline and candidate evidence (and run metrics) into one side-by-side pack per criterion. It decides nothing. |
| `selfcheck.mjs` | Applies JUDGE.md's absolute floors to one evidence file, to check the kit against the baseline. |
| `JUDGE.md` | Instructions for the independent judge session that gives the 93 verdicts: one row per criterion with its evidence and pass rule. |

## Requirements

Node 18 or later and Playwright with its Chromium. Playwright is resolved from `PLAYWRIGHT_DIR` (a `node_modules` folder), default `judge/node_modules`:

```sh
export PLAYWRIGHT_DIR=/path/to/node_modules   # a folder with playwright installed
```

Chromium is launched with channel `chromium` and `--use-angle=metal --enable-gpu --ignore-gpu-blocklist` (macOS GPU). Override for other machines:

```sh
HARNESS_CHANNEL=""                                   # use Playwright's default headless shell
HARNESS_CHROMIUM_ARGS="--use-gl=angle --enable-gpu"  # space- or comma-separated
node harness.mjs page.html out --args=--use-angle=swiftshader,--enable-unsafe-swiftshader
```

## 1. Grade a candidate (one command)

```sh
node grade.mjs /path/to/candidate/index.html runs/candidate
```

`grade.mjs` hashes `../baseline/index.html` (sha256, first 16 hex) and looks for `runs/baseline-<sha>/evidence.json`. If it exists and was made by the same harness (the evidence's `harness.sha256` covers `harness.mjs` and `vclock.mjs`), the baseline is **not** re-measured; otherwise it runs the harness on the baseline once and stores it there. Then it runs the harness on the candidate (`--parallel=4`) and writes `runs/candidate/evidence.md` with `compare.mjs`, plus `grade-run.json` (wall times, cache hit or miss). Options: `--baseline=path` (or `DONER_BASELINE`), `--parallel=N`, `--remeasure` (ignore the cache). A changed baseline page or a changed harness gives a new key, so stale baseline numbers are never reused. Frame times (8, 83, 84) are compared across machines only if the cached baseline was measured on the same machine; re-measure (`--remeasure`) on a new machine.

The harness itself, for one page:

```sh
node harness.mjs ../baseline/index.html runs/baseline
node harness.mjs /path/to/candidate/index.html runs/candidate
```

### Virtual time

By default every scenario runs on a **stepped clock** (`vclock.mjs`, an init script loaded before the page): `requestAnimationFrame`, `performance.now`, `Date.now` / `new Date()`, `setTimeout` and `setInterval` are replaced, and the harness advances the page in fixed 1/60 s frames as fast as the CPU allows. Timers fire in due order between frames; `Math.random` is seeded (same sequence for every page). While stepping, the device pixel ratio is lowered to 0.1 through CDP (the frame is fill-rate bound otherwise); every screenshot restores the ratio and renders one frame first, so shots are full resolution. A page needs no hook for this: it sees an ordinary clock that runs fast. Not virtualised: `AudioContext.currentTime`, event `timeStamp`, CSS animations and transitions, `requestIdleCallback`, workers. The page's own clock is checked against the stepped one in every Döner 3000 run (`#clock` rows in the self-check, 0.9–1.1); a page whose clock does not follow is graded from a `--realtime` run.

Real time only where the real time is the thing measured:

| Scenario | Clock | Why |
|---|---|---|
| `d3k` frame samples | real, three 60 s windows (`--framesample=s`) at the start, at 50 % left and at 15 % left of the fast-forwarded free-play run. `d3k` runs beside the pool; during each window every other scenario holds still between steps (`poolHeld`), so the sample is taken alone | criteria 8, 83, 84 are frame times; the rest of the run is stepped |
| `motion` | stepped setup, real 8-shot burst; alone, before the pool | criterion 85 judges motion as rendered |
| `static` idle frames | real, 5 s; alone, before the pool | idle frame times |
| `sound` | real clock throughout (no stepped clock); alone, before the pool, so its page does not render during a frame sample | audio runs on the audio clock; loudness does not depend on load |
| everything else | stepped | numbers come from the page's own state, not from frame rate |

**Pace-agnostic waits.** A page may cook slower or faster than the baseline. Waits for a state (cooked, crispy, burnt, 97 % surface, the first auto slice) wait for the condition in page time, capped at the baseline-sized nominal time × 6 (`--pacecap=n`); fixed cooking waits (free play, views, motion, cook) cook for the nominal time and then on until the surface reads at least 90 % (80 % for motion). Every such wait is recorded in the scenario's `paces` (seconds, or `null` and a note when the cap was reached), so a slow page is reported, not timed out. Auto-slice is watched for 100 s from its first slice. In Insane, if the first five cuts stay under 70 %, the harness lets the surface reach 90 % before cutting on.

**Slices.** A slice event is recorded 250 ms (page time) after the first change, with the settled readouts and hooks: a page may update `__slices` and its readouts a few frames apart. A second slice inside the window closes it at once. If a press gives no slice within 4 s (a page may ignore Slice while a stroke runs), Slice is pressed again, up to 3 more times 2 s apart; `how.presses` and the scenario's `repressedSlices` record it. The thickness readout and the plan line have no ids in the prompt: the harness reads the control's label and, if that holds no length in mm (thickness) or time in seconds (plan line), the nearest ancestor up to 4 levels that does.

**Browsers.** Each scenario gets its own Chromium (contexts of one browser share its GPU process, which serialises parallel stepping), closed as soon as the scenario ends; SIGINT, SIGTERM and SIGHUP close every open one.

Time boxes are page (simulated) seconds: a Döner 3000 run gets 3600 s at level 1, 3000 s at levels 2–3, 2400 s elsewhere (the 35 kg baseline needs about 2150 s at level 1, about 1000 s at level 10 and 870 s in Insane). A wall-clock safety limit (2400 s per Döner 3000 run, 1800 s for `speed`, 1200 s for `leaderboard` and `emptyFree`, 900 s otherwise) stops a page that hangs the stepper.

**Wall time.** On the 35 kg baseline (82e8ed29) one page takes 2359 s with `--parallel=4` (2026-12-06, 10-core Mac shared with other jobs, load average 16–22): the Döner 3000 runs set the length (level 1: 2140 page seconds in 1655 s wall; level 5: 1420 s; Insane: 1199 s; free play: 1090 s including 180 s of real-time samples; the `speed` scenario's 1× run plus 16× run: 886 s). The page's cost per stepped frame grows with the heap of shavings: about 1 ms per frame on a fresh spit, 9 ms at 14 kg, more near 35 kg; stepping cannot go faster than the page's own work per frame. A 15 kg-class page (bf12346f) takes 501–549 s. With a cached baseline, grading a candidate is one page run plus the pack. When other jobs hold the GPU, the real-time parts slow down and frame rates fall (one run on 2026-12-06 sampled 30 fps on both the idle page and Döner 3000, against 120 fps an hour earlier): the self-check's `#env` row flags it, and such a run is not gradable for 8, 83, 84.

`--realtime` runs the old way (the page's real clock, `pace` alone as well, whole-run frame times): about 40 minutes per page. Use it to check equivalence or for a page that breaks under the stepped clock.

### Page speed control (criterion 94)

The `speed` scenario reads `#speed`, `window.__speed` and `window.__setSpeed`, checks the clamp (`__setSpeed(0)` → 1, `__setSpeed(100)` → 64), and runs the same Döner 3000 free-play run at 1× and at 16× (both on the stepped clock, so only the page's factor differs). The harness does not use the page's speed-up for grading: the stepped clock already removes the waiting, and at 16× each frame carries 16 times the simulation, so the gain in wall time is the per-frame work skipped: on the 35 kg baseline a whole free-play run took about 170 s of wall time at 16× against about 900 s at 1× (probe, one page alone). It is not used for grading, because the harness's observations run on page time (slice events polled every 40 ms, readouts every second, `__smoke` every 0.5 s): at 16× several slices would fall into one poll and per-slice evidence (27, 56, 58, 90) would be lost. Using it would mean reading every slice from `__slices` after the run instead of polling; that is the next step if grading time must drop further for 35 kg pages. The stepped clock stays the one mechanism every scenario uses, so older candidates and pages with a broken speed control grade the same way.

Run the baseline and the candidate on the same machine, with nothing else heavy running: frame times are compared. Options:

- `--quick`: smoke run, about 5 minutes, short time boxes. For checking the kit, never for grading.
- `--only=static,levels` / `--skip=d3k`: run a subset of scenarios.
- `--parallel=N`: run up to N scenarios at once after the real-time scenarios. **`static`, `d3k` and `motion` (and `pace` with `--realtime`) always run alone and one after another, before the pool starts**, whatever N is; criteria 8, 83 and 84 are graded only from a `d3k` record with `ranAlone: true`. Stepped scenarios do not depend on load: sharing the machine slows them, never changes their numbers. Never grade frame times from a run made while another harness or GPU job ran on the same machine.
- `--realtime`: no stepped clock (see above). `--framesample=s`: length of each real-time frame sample (default 60). `--lowdpr=x`: pixel ratio while stepping (default 0.1). `--vfps=n`: stepped frame rate (default 60; changing it changes the page's step sizes, not for grading).
- `--d3kmax=s`: Döner 3000 time box in page seconds for every Döner 3000 run (default 2400 in free play and from level 4 up, 3000 at levels 2–3, 3600 at level 1). `--d3klevels=1,5,10,11`: the levels that get a full Döner 3000 run of their own (`d3kLevel<N>` scenarios; default 1, 5, 10 and Insane = 11; `all` runs 1–11). Criterion 27 says "at every level": the default samples the slowest, a middle, the fastest regular level and Insane; use `all` for a full sweep.
- `--lblevel=n`, `--lbmax=s`: level and time box of the leaderboard run (default Insane, 1800 page seconds).
- `--budget=s`: override every scenario's time box (debugging).
- `--headed`: show the browser.

The harness uses only the public interface from `PROMPT.md`: the control and readout ids (including the phone's `menuBtn`, `menu` and `d3kQuick`), `window.__score`, `__slices`, `__reviews`, `__reactions`, `__smoke`, `__smokeDark`, the Space and P keys, and drag and wheel on the largest canvas. It also reads `window.__score.last` when present; that is recorded as optional, not required. Hook doneness may be a fraction or a percent: it is normalised to percent and the unit recorded. The desktop viewport is 1600 × 1000. A missing id or hook is recorded in each scenario's `missing` list; the run continues. Every scenario runs in a fresh browser context (fresh storage) with a time box, and records console errors, page errors and every non-file network request. The page's clock is the stepped clock described above; no page hook is needed for it.

Scenarios and what they record:

| Scenario | Records |
|---|---|
| `static` | Runs alone. Source scan (script src, link href except data-URI favicons, imports, fetch-like calls, URLs), file hash and size, canvas context types, each id's element type, range min/max/step, level options, hook shapes, visible text containing "score", review-site names, idle frame times. |
| `freeplay` | A raw slice (heat 0, 15 mm), cooked slices, a burnt slice (waits for surface ≥ 115 %), then 3 mm and 15 mm slices. Per slice: doneness readout, grams, thickness readout, `__score` before and after, points change vs 10 × success × multiplier × fraction, the score identity, all `__reviews`, and `reviewMatch` (criterion 86): each slice paired with the review whose doneness matches it, stars, and underdone / overdone words in the comment. |
| `depth` | Two fresh cones cooked at heat 6, 10 RPM until the surface reads 97 %, then cut at 3 mm and 15 mm: surface doneness before, +0.3 s and +2 s, first and second slice doneness and points. (Replaces the earlier heat-10 version, which burnt the surface before the cut.) |
| `keyboard` | Space with focus on body and every control (sliced? side effects?), P with focus on every control as well (elapsed stops and resumes?). |
| `pause` | In level 1: elapsed and time penalty running, paused, resumed; slicing while paused; pause button label. |
| `reset` | Readouts before and after reset. |
| `auto` | Auto-slice at (30 RPM, heat 10, 3 mm), (4, 7, 8) and (15, 5, 15): plan text, per-slice doneness sequence, max surface doneness, doneness words, end shapes, and the thickness actually cut against the slider (grams per slice relative to the 3 mm setting, mm in the plan line, `__slices` thickness). |
| `d3k` | Döner 3000 in free play until empty (stepped, beside the pool): slider values and locks over time, thickness readouts, per-slice doneness and fractions, gaps, time to empty, status-line changes, end state, Slice disabled share, shots at 75/50/25/10 % left. Frame times from three real-time samples (`frameSampling`, `framesByThird` = start / mid / late, each with `slowFramesAtSeconds`); `frames` pools them; `framesFullRun` is true when all three were taken and the run reached empty. `--fsat=start,mid` picks samples (debugging). |\n| `motion` | Runs alone. Craft setup on the stepped clock, then an 8-shot burst 70 ms apart in real time (`craft-motion-*`, criterion 85) with the frame times during it. |\n| `speed` | Criterion 94: `#speed` options and value, `__speed`, `__setSpeed` at load; at 16× page seconds per harness second, and whether pause stops `elapsed`; the same Döner 3000 free-play run at 1× and at 16× (slices, share 95–99, grams, satisfaction, elapsed); speed after Reset and after a reload. A page without `__setSpeed` is recorded as missing. |
| `d3kLevel<N>` | The same run inside level N to empty (default N = 1, 5, 10, 11); frame times not graded. Each Döner 3000 run also records `facts`: gaps between slices on the page's own clock (`__score.elapsed`) and in wall time, time to the first slice, per slice `__slices` thicknessTop/Bottom, the thickness readout, grams from `__slices.grams` and from the `hGrams` change (criteria 28, 58, 90), and `smoke`: `__smoke` sampled every 0.5 s until empty (criterion 89: a normal run makes no smoke). |
| `d3kUneven` | Three 15 mm cuts with the spit stopped make an uneven cone; Döner 3000 is switched on over it; shots at 0/20/40/60/90 s and its slices (criterion 74). |
| `emptyFree` | Free play, manual 15 mm cuts at 30 RPM to empty; spin and heat after empty (criterion 29, every mode). |
| `recess` | Four fresh cones with the same roast (heat 6, 6 RPM): one 5 mm stroke, one 10 mm stroke, a deep recess (three 15 mm strokes), all with the spit stopped, and a smooth control. Bursts of 8 frames over one turn starting at 0, 15 and 30 s (criterion 72, judged). |
| `blade` | Criterion 88: fresh cones, one manual stroke each at 3, 8 and 15 mm with the spit stopped and at 6 RPM, then a second 8 mm stroke on the same spot: `__slices` thicknessTop/Bottom, the thickness readout, grams. Then a ridged cone (deep recess) carved at 3 mm while turning, with orbit strips before and after. |
| `smoke` | Criterion 89: a turning cone at heat 7 up to 100 % surface (no smoke expected), then the spit stopped at heat 10 until the burner side chars black and smokes (`__smoke`, `__smokeDark` and `hDone` every second, orbit strip), a burst over one turn at 10 RPM, then the heat off (smoke must persist without heat) and 15 mm strokes with 5 s of samples after each until `__smoke` < 0.02: per stroke the time for the smoke to settle, and whether it stays clear. |
| `pace` | Criteria 92 and 93: a fresh cone at heat 10 and 10 RPM, seconds until `hDone` reads 95 %; a fresh cone with the spit stopped at heat 10, sampled every second for 30 s (to 10 s after the first smoke, at most 45 s): seconds to the first `__smoke` > 0.03, `hDone` then, `__smokeDark` at onset and after; orbit strip. |
| `craft` | Fixed close-ups for 75–82 and 85, identical controls and gestures on both pages: whole scene, raw cone, crispy cone, fresh cut face, knife at the meat, pile, charred patch, panel (the motion burst is the `motion` scenario). |
| `d3koff` | Switches Döner 3000 off mid-run: Slice disabled while running, slider and Slice state after, spin and heat after (vs the heat before it was switched on), a manual slice, Space after off. |
| `levels` | Every level: slider values and locks, readouts, multiplier, auto-slice lock, Insane slider styles and shots; Döner 3000 inside levels 2 and Insane; free play pushed to 50 RPM / heat 15; Insane → level 10 limits. |
| `insane` | Up to 40 thin cuts in Insane, starting at once and cutting every 0.3–0.9 s so cuts qualify before the cone chars: doneness, cut score (`lastCut`) per cut, qualifying cuts with and without a reaction, streaks, a reaction screenshot. |
| `multiplier` | Multiplier and points at 3, 12, 21, 30 RPM. |
| `leaderboard` | A player run to empty in Insane (thick slices, 10 min box): spin and heat after empty, end card text and shot, elapsed after empty, localStorage before and after reload, board toggle after reload and mid-run (elapsed keeps running). |
| `storageBlocked` | Same page with localStorage throwing: errors, a slice, the board. |
| `sound` | Loudness (RMS from an analyser tapped onto the page's audio output) off, on at heat 2, heat 10, off again. |
| `phone` | 390 × 844: horizontal overflow, page scroll, clipped or covered controls, overlaps, screenshots. Opens `menuBtn` when present and records, per control, how it is reached (`direct`, `via menu`, `via d3kQuick`, `UNREACHABLE`), whether Slice stays uncovered with the sheet open and whether Escape closes it. A page without `menuBtn` is measured as it is (controls below the scene). |
| `views` | Fixed gestures after carving: mid-stroke burst, orbit strip (8 × 130 px), drag up/down, zoomed-in orbit strip, top, zoom and pitch limits. Each judged view (burner, knife, grate, pile, top face, rear) is picked from these frames, the same frames for both pages. |
| `cook` | Spit stopped at heat 10 (one side faces the burner) with an orbit strip, then turning; top face before and after a side cut. |

## Kit self-check (after any change to the kit, the baseline or the criteria)

Run the full harness on the baseline and apply JUDGE.md's floors to it:

```sh
node harness.mjs ../baseline/index.html runs/selfcheck --parallel=4
node selfcheck.mjs runs/selfcheck/evidence.json
```

Every measured floor should pass on the baseline. A miss means the baseline itself does not meet the rule: do not relax the rule silently. Record the criterion and the baseline's numbers in its JUDGE.md row (the judge then grades that criterion by the baseline comparison alone) and decide with the maintainer whether the criterion's wording or the baseline is wrong. Do not edit the baseline page while the self-check runs: each scenario reloads the file, so a change mid-run mixes two versions (record `shasum -a 256` before and after).

## 2. Collect the run metrics (candidate)

Start the agent headless with a JSONL transcript, for example `claude -p "$(cat PROMPT.md)" --output-format stream-json --verbose > run-01.out.jsonl`, in an empty run folder. Then:

```sh
node run-metrics.mjs run-01.out.jsonl /path/to/run-01 runs/candidate/run-metrics.json
```

It reports: wall-clock time (first to last event, and the result event's `duration_ms` / `duration_api_ms`); completion (success result, error, max turns, or no result event = killed or still running; `index.html` present and its size; `REVIEW-LOG.md` and its round count); tokens (input, output, cache creation, cache read; main session, subagents, total; each message counted once) and `total_cost_usd`; turns; tool calls by tool; subagents spawned and whether a reviewer-like agent ran; `teams` for criteria 48 and 91: every spawn with its order, aspect (geometry, light and materials, physics, motion, AI, levels and game, UI, performance) and role (developer / reviewer) by keyword, whether it actually worked, SendMessage continuations, and the final reviews (fresh reviewer spawns after the last developer spawn or flagged final/independent, whole-page or per team); from `REVIEW-LOG.md` the headings, checklist items, per-aspect headings, final-review headings and stated team changes; compactions; tool errors and permission denials; web tool calls, URLs, and every path touched outside the run folder, with paths mentioning `agentic-benchmark`, `kebab-spit` or `doner-3000-benchmark` flagged. Missing fields come out as `null`, so other harnesses' JSONL still gives what it can.

## 3. Build the evidence pack

```sh
node compare.mjs runs/baseline runs/candidate runs/evidence.md
```

`run-metrics.json` in either output folder is picked up automatically (or pass `--run-candidate=file`). The pack has a harness-health table, one section per criterion with both sides' numbers and screenshot pairs, the Run section and the copying-check inputs.

## 4. Judge

Start a fresh session that took no part in building the candidate. Give it `JUDGE.md`, `runs/evidence.md`, both output folders, both pages, `ACCEPTANCE-CRITERIA.md` and `PROMPT.md`. It returns a 93-row verdict table with a headline count, the run facts beside it, and a copying check.

## Criteria the harness cannot measure through the public interface

The page's internal geometry and per-point doneness are not public, so these "Measured" criteria are decided on screenshots or on the source instead of numbers: 11, 16, 19, 40, 50, 52, 53, 57, 71, 72, 74 (and the spatial halves of 10, 24, 58, 88 and 89: straight faces and a never-inverted outline, ridges taken off by the blade, where the smoke rises, and that released smoke does not swirl with the spit). Criteria 48 and 91 come from the run metrics and `REVIEW-LOG.md`, not from the page.
