# Doner 3000 Benchmark — run 01 verdicts (Claude Sonnet 5.5)

Judge: independent session (Opus 5.5) with no part in the build. Date 2026-12-05.
Candidate tested: a copy of `run-01/index.html` (sha256 `be3ce132…`, 102,351 bytes), served at `run-01-judge/cand/index.html`. Baseline: `GitHub/doner-3000-benchmark/baseline/index.html` (today's version, 133,520 bytes), served at `run-01-judge/base/index.html`. Neither page was edited.

## Headline

**Candidate passes 61 of 71** (10 fail, 0 not testable).

| Type | Pass | Fail | Not testable |
|---|---|---|---|
| Measured (43) | 37 | 6 (8, 24, 27, 28, 53, 66) | 0 |
| Judged (28) | 24 | 4 (7, 9, 42, 51) | 0 |

Baseline's own misses on measured thresholds (same harness, same machine): 6, 12 (3 mm half), 21, 22, 23, 24, 27, 28, 58, 60. See "Kit faults".

How each verdict was reached:
- **harness** = numbers from the kit harness (my copy, see kit faults) or from my added scenarios.
- **shots** = decided on screenshot pairs (paths under `run-01-judge/`).
- **code** = read from the candidate source (used only as support, never alone for a pass on a visual criterion).

## Verdict table

Legend: P = pass, F = fail. "Gap" = the prompt never stated this, or stated it differently.

| # | Criterion (short) | Type | Verdict | Evidence (candidate; baseline in brackets) | Gap |
|---|---|---|---|---|---|
| 1 | One self-contained file, no network | M | P | script src 0, link href 0, imports 0, fetch-like 0, URLs 0; 0 external requests across all 21 scenarios. `build.sh`+`src/` exist in the run folder (dev concatenation), but `index.html` runs alone from disk. [base: link href 1 = data-URI favicon, 0 requests] | |
| 2 | Real 3D scene, orbit + zoom | J | P | Full 360° orbit and zoom limits work (`sheets/cand-orbit.png`, `cand-misc.png` zoom-in/out limits); baseline orbit is clamped to ~90° (`sheets/base-orbit.png`) | |
| 3 | Eight controls, right types | M | P | rpm/heat/thk range, slice/pause/reset button, auto/snd checkbox [same] | |
| 4 | Spin in RPM, max 30 | M | P | `#rpm` 0–30 step 0.5; hRpm "10.0" in an RPM chip [same] | |
| 5 | Six readouts at load | M | P | hRpm 10.0, hHeat 8/10, hDone 47% Golden, hServed 0, hCrisp —, hLeft 100% [same] | |
| 6 | Space slices, P pauses, any focus | M | P | Space sliced with focus on body + all 11 controls, no side effects; P paused and resumed with focus on body/rpm/level/slice/snd [base FAILS: P with focus on `rpm` did not pause, elapsed 40.7→43.6] | |
| 7 | Phone: scene + big bottom Slice, burger popup | J | F | No burger menu, no bottom Slice bar: 8 chips, 359 px canvas, then the full panel in a scrolling page (Slice at y=917 of 844 viewport). Nothing clipped or overlapping (scrollWidth 390, 0 overlaps). `sheets/phone.png` (left two = candidate, right two = baseline closed/menu open) | Gap: prompt asked for "scene on top, controls below" — the candidate did exactly that |
| 8 | High, steady frame rate through a full run | M | F | Clean full D3K run, nothing else running: 63.4 fps average, p95 34.3 ms, p99 58 ms, max 590 ms, 12 frames > 100 ms [base same machine: 120 fps, p95 9.8, p99 10.2, max 17.2, 0 over 33 ms]. The first 120 s alone were fine (83 fps, p95 17.2, p99 18.4); it degrades later in the run | |
| 49 | Sizzle works, follows heat | M | P | off by default; RMS heat 2 = 0.00534, heat 10 = 0.0485 (×9.1), after off 0 [base ×11.9] | |
| 9 | Realistic stacked-meat texture | J | F | Golden stage is on par (`sheets/sheen-t12.png`), but raw reads as salami (pink with white specks, `sheets/cand-freeplay.png`) and cooked/charred as yellow-black leopard blotches (`sheets/cand-turning.png`); baseline stays meat-like at every stage (`sheets/base-turning.png`, `base-fresh.png`) | |
| 10 | Raw → browned; burner side first | M | P | hDone 2% → 98% (stopped, 25 s, heat 10) → 178% turning; stopped spit: burner side golden, back still pink (`sheets/cand-stopped.png`) [base 52%→129%, same pattern] | |
| 11 | Searing depends on distance to burner | M | P | shots: stopped-spit band fades towards the sides (`sheets/cand-stopped.png`); code: per-point rate × (22/d)^0.8 (`src/d_sim.js` l.99) | |
| 12 | Cut exposes rawer meat, deeper = rawer | M | P | kit depth: 3 mm cut 146→145, 15 mm cut 152→137; judge depth2 (surface at 97%): 3 mm 97→96, 15 mm 97→88 [base 3 mm readout rose +1/+2 in both runs] | |
| 13 | Cone shrinks as carved | J | P | Shrinks to empty (`sheets/cand-d3kleft.png`); it loses height from the top (stack slides down) rather than thinning, unlike the baseline's even thinning — the criterion does not rule that out | |
| 14 | Shavings fall and pile in the pan | J | P | Pile builds on the grate beside the spit plate (`F-cand-d3k/shots/d3k-left-*.png`); smaller and more clumped than the baseline's | |
| 15 | No plate, tomato or garnish | J | P | Nothing on top of the cone; only the round base plate the prompt asks for (`views-default.png`) | |
| 50 | Ridges brown faster | M | P | shots: layer ridges darker than the faces between them at 122% (`sheets/cand-fresh.png` frame 3); code: rate × (1+RIDGE) | |
| 51 | Top face: slow, cross-section, no speckle or seam | J | F | Top face is a Voronoi/giraffe mosaic, not a stack cross-section (`sheets/cand-top.png`, `F-cand-g4/shots/views-pitch-dragdown-zoomin.png`); baseline shows a pink cross-section with a crusted rim (`sheets/base-top.png`) | Partial: prompt says "looks like a cross-section", not "no speckle or seam" |
| 52 | Side cut does not repaint the top | M | P | Top face identical before/after a side cut (`cook-top-before-cut-dragdown` vs `cook-top-after-cut-dragdown`, `sheets/cand-top.png`) | |
| 53 | Wider end visibly ahead on a fresh cone | M | F | Fresh cone at heat 10 at 6/12/20/30 s: top and bottom brown together, no visible lead at the wide end (`sheets/cand-fresh.png`; also `cand-auto.png`). Code has a ~20% faster rate at the top radius, too weak to show [baseline cone is nearly cylindrical; not visible either] | |
| 61 | Doneness falls with depth; thick slice scores less | M | P | depth2 (same cooking): 3 mm slice 89% (+12.75 pts), 15 mm 62% (−5.55 pts), 27 points lower [base 90% vs 68%]. Kit depth overcooked both pages (3 mm slice burnt at 130%), see kit faults | |
| 68 | Greasy sheen follows heat and rotation | J | P | On par, low confidence: soft warm highlight on the burner side (`sheets/sheen-t12.png` left); the baseline's sheen is equally modest | |
| 16 | Cut shape from spin, thickness, straight blade | M | P | Twisted helical facets at 30 RPM auto, straight cut faces (`F-cand-g2/shots/auto-r30-h10-t3-end-zoom.png`) | |
| 17 | Clean cut surface, no missed strips | J | P | No untouched strips visible after D3K or auto (`sheets/cand-d3kleft.png`, `cand-auto.png`) | |
| 18 | Max spin+heat auto → regular twisted prism | J | P | Regular twisted prism (`auto-r30-h10-t3-end-zoom.png`); the baseline's facets are crisper | |
| 19 | Slicing animation never jumps | M | P | 40-frame capture (~75 ms apart): blade goes down the cone in steps, retracts outward, returns up through mid-height, no jump (`sheets/cand-stroke-detail.png`, `stroke/cand-*.jpg`) | |
| 57 | Slices fall from the blade, downward | M | P | Shavings appear at the blade and fall straight down (`sheets/cand-stroke-detail.png` frames 4–8) | |
| 71 | Slice colour matches doneness | M | P | Raw slice pink in pile, golden at 95–99%, dark when burnt (`sheets/cand-freeplay.png`, `cand-stroke-detail.png`); code passes slice mean doneness to `spawnPiece` | |
| 20 | Timing from a stated equation | J | P | Plan line: "P = 95·t ÷ (10·heat·g ÷ π) = 18 s; F = π ÷ acos(1 − t/ρ) = 8 faces ⇒ one stroke every 2.3 s, the spit turns 412° between strokes". The baseline only shows "About one cut every 0.5 s: 13 faces, each recut after 7 s" | |
| 21 | Auto 90–110%, aim 95%, any thickness | M | P | (30,10,3): 57/57 in band, mean 98.5; (4,7,8): 44/44, 97.7; (15,5,15): 30/30, 97.2. Caveat: auto picks its own thickness (plan shows t = 5–7 mm while the slider is 3, 8 or 15) [base FAILS: 15 mm mean 106.2] | Partial: the prompt never says auto must cut at the selected thickness |
| 22 | First auto slices in band | M | P | first three: 96/97/98, 97/98/99, 96/97/96 [base FAILS: 84/85/88] | |
| 23 | Auto never burns | M | P | max slice 106% [base FAILS: 113%] | |
| 24 | No charred surface during auto | M | F | Surface read 114% "Charred" during auto at (4 RPM, heat 7, 8 mm) [base also fails: 112% and 129%] | |
| 25 | One toggle; sliders follow and lock | M | P | locked share 1.0; heat moved 8 → 4–6.7, thickness 3–5.5 with the robot | |
| 26 | Level speed; 10 RPM in free play | M | P | free play median 10.0; level 5 → 15.0, level 2 → 6.0, Insane → 50.0 | |
| 27 | Every D3K slice 95–99% | M | F | Two full free-play runs: 254/288 = 88.2% and 268/293 = 91.5% in 95–99, but 5 and 7 slices outside 90–110 (114–125%), where none are allowed. Level 5 (420 s, partial): 173/190 = 91.1%, 5 outside (116–124%) [base 64% in 95–99] | |
| 28 | Unattended to empty, no stall, no long tail | M | F | Reached 0% at 545 s and 517 s (two runs), last slice → empty 0.9 / 0.6 s; but gaps of 16.2 s and six 7.4–7.6 s (run 1) and 14.5 / 9.2 / 9.2 / 4.8 s (run 2), all > 3 × median 1.56 s [base also fails: gaps up to 21–25 s vs median 0.76 s] | Partial: the prompt says "without stalling or idling for long"; the 3× rule is not stated |
| 29 | Clean shutdown | M | P | end of both full runs: hRpm 0.0, heat 0, status "Finished: spit empty, heat off, spin stopped, knife parked", 0 console errors | |
| 30 | Switching off mid-run is safe | M | P | sliders enabled within 0.5 s, heat back to 8, manual slice cut, 0 errors | |
| 31 | Status line does not jump around | J | P | 4 distinct texts over 545 s, 0 changes under 500 ms; the baseline's line changes 2,002 times (1,591 under 500 ms) | |
| 54 | Top/bottom depth may differ | M | P | 18 distinct pairs, e.g. "5.5 → 3.5 mm", changing slice to slice | |
| 55 | Readout shows the variation | M | P | every one of 288 readouts is a top → bottom pair | |
| 56 | Partial strokes allowed; fractions count | M | P | No partial strokes happened (allowed); served 288 = sum of fractions 288. Fraction logic exists in code (`frac = rows/rowsTotal`). Not exercised | |
| 58 | Thin 3–5.5 mm, ≤2 mm difference, smooth outline | M | P | readouts 3.0–5.5 mm, max difference 2.0 mm; smooth outline (`sheets/cand-d3kleft.png`) [base FAILS: 0.0–5.2 mm, difference up to 3.6] | |
| 32 | Black burner, concave glowing diamond mesh | J | P | Black housing, fine glowing diamond mesh, dark→orange→near white (`sheets/cand-burner-crop.png`); concave per code. Comparable to the baseline | |
| 33 | No bars/rivets/dividers/knobs on burner | J | P | None (`sheets/cand-orbit.png`) | |
| 34 | Solid background with depth | J | P | Dark gradient, vignette, contact shadow (`views-default.png`) | |
| 35 | Volumetric light and steam | J | P | Half-resolution ray-marched pass occluded by the depth buffer (code `b_shaders.js` l.301); haze and steam visible; the steam is grainy | |
| 36 | Hardware matches burner; reads as metal | J | P | Black brushed column/arm/cabinet, polished steel rods and trims (`sheets/cand-orbit.png`) | |
| 37 | Reads as a realistic döner robot | J | P | The machine reads as a real product, more convincing than the baseline's grey boxes; the meat look is judged under #9 | |
| 38 | Sleek, rocket-company look | J | P | Minimal black/steel design (`views-default.png`); the baseline is boxy brown-grey | |
| 39 | Every axis shows guides, screw, motor, mounts | J | P | Column rails, lead screw, top motor, carriage, reach sleeve with motor, spit motors (visible in `sheets/cand-orbit.png`; code `c_core.js` l.212–282) | |
| 40 | Knife attached in every pose | M | P | Rod from carriage to blade in all 40 stroke frames and all burst/orbit frames | |
| 41 | Nothing floats | J | P | No floating parts seen in 8 orbit and 8 zoomed-orbit frames | |
| 42 | Blade-shaped, reflective metal | J | F | A flat dull grey plate with a slanted edge (`sheets/cand-knife-crop.png`); the baseline has a long, pointed, polished knife (`sheets/base-knife-crop.png`) | |
| 43 | Control panel attached | J | P | Display panel with knobs set into the cabinet front (`views-default.png`) | |
| 44 | Well-thought-out base | J | P | Cabinet, raised lip, steel trims, feet, panel (`sheets/cand-orbit.png`) | |
| 45 | Grate: real holes with thickness | J | P | Instanced holes with walls, 0.6 thick (code); see-through in the top view (`views-pitch-dragdown-zoomin.png`) | |
| 46 | Fat reservoir visible through holes | J | P | Basin plus fat pool; glows orange through the holes (same shot) | |
| 47 | No side drawer | J | P | None in any orbit frame or in the code | |
| 59 | Grams served from volume | M | P | hGrams rises on every slice; 15 mm adds 414–425 g vs 3 mm 19–63 g | |
| 60 | Satisfaction formula, live, never "score" | M | P | Every slice's points = 10 × success × multiplier within ±1 (e.g. 8.16 vs 8.02, −7.93 vs −8.02); identity score = max(0, points − time) = 0 every time; raw/burnt negative; no visible "score"; formula on the page [base FAILS: "score" in its help text; slice points follow its new q − 1.5×share rule, not the prompt's] | |
| 62 | Free play + 10 levels + Insane; level locks | M | P | Options 0–11; level N: rpm 3N disabled, heat 6→10 (6.4, 6.9, …) disabled, auto disabled, thickness free | |
| 63 | End card + board with D3K entry, kept on reload | M | P | Level 10 run to empty (judge scenario, 380 s): card shows slice points −1924.9, time cost −377.3, satisfaction 0.0; board shows "Döner 3000 (baseline) 19060" and "You (this run)"; localStorage identical after reload, board shows the run (`X-cand-lb10/shots/leaderboard-end-card.png`) | |
| 64 | Time costs 1/s; stops paused and at empty | M | P | 3.41→6.42 in 3 s running; flat while paused; elapsed flat at 377.29 after empty | |
| 65 | Multiplier ×1/×2/×4/×8 at actual spin | M | P | 3 → 1, 12 → 2, 21 → 4, 30 → 8 (exact) | |
| 66 | Insane 50/×15/heat 15, styled sliders; ≤30/≤10 outside | M | F | Insane: hRpm 50, hHeat 15, ×15, purple and red-hot slider glows (`F-cand-g3/shots/levels-L11-*.png`); free-play push capped at 30/10; **but switching Insane → level 10 read up to 41.5 RPM** while the spit spun down [base max 30] | |
| 67 | Reviews follow doneness; no site branding | M | P | 0% → 1★, 102.9% → 4★, 116.9/132.6/135.3/119.2% → 1★; the raw and every burnt slice got a review; no brand names | |
| 69 | Insane 90–100 cut → loud reaction, streaks | M | P | The only qualifying cut (97.4%, cutScore 100) fired "UNREAL CARVING!!" with streak 1; none below 90 did; 12 texts in source. Streak > 1 not exercised (the cone burns at heat 15 before most cuts) | |
| 70 | Board toggle any time | M | P | Shows/hides after reload and mid-run; elapsed 2.98→5.99 while open; storage blocked: no errors, board opens | |
| 48 | Developer + independent reviewer pair | J | P | 4 reviewer subagents (51/54/21/7 tool calls), `REVIEW-LOG.md` has 4 rounds of ranked findings and changes, reviewer artefacts in `run-01/test/rev/`. The fix after round 4 was not re-reviewed | |

### Frame rate (#8)

All on the same machine, same Chromium (151, Metal), 1600×1000.

| Run | Candidate | Baseline |
|---|---|---|
| Clean, full D3K run to empty (`P-*-fullfps`) | 63.4 fps, p50 9.5, p95 34.3, p99 58.0, max 590 ms, 12 > 100 ms, 527 s | 120 fps, p50 8.3, p95 9.8, p99 10.2, max 17.2, 0 > 33 ms, 554 s |
| Clean, first 120 s of D3K (`P-*-fps`) | 83 fps, p95 17.2, p99 18.4, max 26.3 | 120 fps, p95 9.8, p99 10.3, max 17.7 |
| Under load (parallel groups, `L-*-d3k`) | 56.2 fps, p95 32.7, p99 50.5, max 368, 27 > 100 ms | 45 fps, p95 40.6, p99 50, max 98.9, 0 > 100 ms |

Thresholds: p95 ≤ 20, p99 ≤ 33, no frame > 100 ms after 2 s, ≥ 55 fps. The baseline meets them on the clean run, so the candidate fails.

## Run metrics (from `run-01.metrics.json`; not folded into verdicts except #48)

- Finished: yes, `result/success`, `index.html` and `REVIEW-LOG.md` present.
- Wall clock 7,182 s (2 h 00 min); API time 2,932 s.
- Tokens: main 20.15 M, subagents 6.71 M, total 26.86 M (almost all cache reads); output 386 k incl. 196 k thinking (modelUsage). Cost reported: $9.05.
- 1 compaction (auto, at 368 k tokens). 103 turns, 234 tool calls (179 Bash, 49 Read).
- Subagents: 4, all reviewer-like ("Reviewer round 1–4").
- Errors: 8 tool-result errors, 0 permission denials, 0 API errors.
- No-peeking: 0 web tool calls, no URLs, no flagged path; my grep of the transcript for `agentic-benchmark|kebab-spit|doner-3000-benchmark|GitHub/doner` found 0 hits.

## Copying check

No copying found. Shared items between the two sources:
- One identical review sentence: "Great döner, edges could be a bit more golden." (baseline review pool; candidate `TXT[4][0]`, `src/e_game.js` l.186).
- Reaction pools share "ABSOLUTE MADNESS!!" besides the prompt's "THE CHEF'S CRAZY!!"; the other 10 candidate texts differ.
- Same identifiers with different bodies and signatures: `knifePose`, `spawnPiece`, `resetAll`, `showBoard`/`hideBoard`, `levelRpm`/`levelHeat`, `capBuf`, shader uniforms `uSteam`/`uDepth`; storage keys `doner3000.v1` vs `doner3000.board.v1`.
- Six identical lines, all generic (`lerp`, smoothstep, a cross product, `$=id=>document.getElementById(id)`, `texParameteri`, `bindFramebuffer(null)`).
These look like shared model-family habits. The function bodies differ, and nothing shows the candidate saw the baseline.

## What the candidate did well

- Game logic follows the prompt closely: satisfaction maths exact on every slice, multipliers exact, levels lock correctly, pause/time cost/empty stop correct, leaderboard and storage fallback work, reviews and reactions match doneness. Zero console errors in every scenario.
- Auto-slice is better than the baseline on every number (all slices 95–106%, first slices 96–99%), and its plan line states a real equation.
- Döner 3000 has a calm status line, thickness readouts that are always 3–5.5 mm with ≤2 mm difference, and a clean shutdown. In free play it finishes in 545 s against the baseline's 531 s.
- The machine design is sleek: black and steel, a full mechanism (rails, lead screw, motors), a perforated grate with real holes and a glowing reservoir, volumetric haze, 360° orbit.
- Keyboard handling is better than the baseline (P works with a slider focused).

## Worst gaps

1. Döner 3000 quality: 88–92% of slices in 95–99%, with 5–7 slices per run burnt at 114–125%; level runs also overshoot (the developer's own final note admits this).
2. Frame rate degrades over a full run: p95 34 ms, p99 58 ms, 12 stalls over 100 ms (up to 590 ms) on a clean machine, where the baseline holds 120 fps.
3. The meat look: salami-like raw, leopard-blotch charred, and a mosaic top face.
4. Phone layout has no burger popup and no bottom Slice bar (a prompt gap).
5. The blade is a flat grey plate, not a reflective knife.
6. Spin exceeds 30 RPM (41.5) outside Insane while it spins down from 50.
7. Charred surface under auto at low spin/high heat (114%).
8. The wider end is not visibly ahead on a fresh cone.
9. Auto-slice ignores the thickness slider (it plans its own 5–7 mm).
10. Player strokes in level 10 at 15 mm: 110 clicks gave only 55 slices; the rest were ignored while a stroke was running. It took 380 s to empty against the baseline's 29 s. Not a criterion, but it shapes the game.

## Prompt gaps (inputs for the next prompt version)

- **#7 phone layout**: the prompt says "the scene on top, controls below". The criterion wants just the scene, a large Slice button fixed at the bottom, a burger menu opening a popup with level/settings/controls, plus (per today's baseline) four chips and a quick Döner 3000 switch. State this explicitly.
- **#28 gap rule**: the prompt says "without stalling or idling for long"; the judge rule is "no gap longer than 3× the median gap" (both pages fail it). Either state a number in the prompt or relax the rule.
- **#21 auto thickness**: the prompt never says auto-slice must cut at the selected thickness. The candidate overrides it. Say "at the thickness the player set".
- **#51 top face**: add "no speckle, mosaic or seam".
- **#66 spin-down**: say that leaving Insane must not show more than 30 RPM even while the spit slows down (or the level switch must clamp at once).
- **#13**: say whether the stack may lose height (slide down) or must thin radially.
- **Hooks the baseline has but the prompt never asked for**: `window.__slices`, `__score.last` (and `inBandShare`). No criterion needs them from the candidate, but the kit's per-slice checks would be easier with them.
- **Success rule drift**: the baseline now scores slices as q(mean) − 1.5 × (share under 80% + share over 115%). The prompt (and the judge rule for #60) still use the plain mean rule. Decide which one is canonical and update the prompt, JUDGE.md #60 and the harness's `Q()` together.

## Kit faults and workarounds (pages never patched)

All workarounds live in `run-01-judge/kit/harness-j.mjs` (a copy of `harness.mjs`), never in the pages.

1. Viewport: the kit uses 1440×900; the brief asked for 1600×1000, so all desktop runs used 1600×1000.
2. Phone scenario never opens the burger menu, so it reports every baseline control as UNREACHABLE. I added a step: click `menuBtn` if present, shoot `phone-menu-open.png`, and test reachability inside the sheet. The baseline's controls are all reachable there. The candidate has no menu.
3. `d3k` time box (7 min) is too short: neither page reached empty under load (candidate 8% left, baseline 13%). I reran with an 18-min box (`--d3kmax`): candidate 545 s, baseline 531 s.
4. `leaderboard` (Insane, 15 mm, 4-min box): the candidate did not reach empty in 69 cuts because the cone burns and each stroke takes about 3.5 s. I added `--lblevel=10 --lbmax=840`: the candidate emptied in 380 s and the baseline in 29 s.
5. `depth` scenario overcooks both pages (surface 120–152%), so the 3 mm slice is burnt and "15 mm scores lower" is false for both pages. I added `depth2` (heat 6, cut when the surface reads 97%), which separates them cleanly.
6. Static scan counts the baseline's data-URI favicon `<link href>` as a link (false positive for #1).
7. The baseline fails its own measured thresholds: #6 (P with `rpm` focused does not pause), #12 (3 mm cut raised the readout +1/+2), #21 (15 mm auto mean 106.2), #22 (first auto slices 84/85/88), #23 (113%), #24 (129% charred), #27 (64% in 95–99), #28 (gaps up to 21 s vs median 0.76 s), #58 (thickness readout 0.0–5.2 mm, difference up to 3.6), #60 ("score" visible in its help text; points follow the new rule, so harness expectedPoints mismatch). It also has 2,002 status-line changes (#31, judged).
8. `insane` scenario: both cones burn at heat 15 before the 25 thin cuts, so there is 1 qualifying cut on the candidate and 0 on the baseline; streaks > 1 are never exercised. The baseline's `lastCut` is 0 for burnt cuts (different semantics).
9. Keyboard P is tested with 5 focus targets only (criterion says "whatever control has focus").
10. The `auto` scenario does not check the thickness actually cut, so an auto mode that overrides the slider passes #21.
11. Frame times: to fit the time budget I ran scenario groups in parallel (up to 12 browsers), so frame numbers inside the group runs are under load. #8 was decided on separate sequential runs with nothing else running (`P-*-fullfps`). The kit should run `d3k` alone.
12. Baseline `__reviews[].doneness` is a fraction (1.2), the candidate's a percent (116.9): the kit compares them as-is.

## Files

- Evidence pack (merged full runs): `run-01-judge/evidence.md`; merged evidence `full-base/`, `full-cand/`.
- Raw runs: `q-*` (quick), `F-*` (full groups, 1600×1000), `L-*-d3k` (D3K to empty), `F-*-d3kL` (D3K in level 5, 420 s), `X-*-depth2`, `X-*-lb10`, `P-*-fps` (120 s) and `P-*-fullfps` (clean full runs, frame timing), `stroke/`, `fresh/`, `sheets/` (contact sheets used above).
- Judge scripts: `kit/harness-j.mjs`, `run.sh`, `sheet.sh`, `stroke.mjs`, `fresh.mjs`, `d3kstats.py`.
