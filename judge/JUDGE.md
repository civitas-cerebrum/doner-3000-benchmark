# Judge instructions — Doner 3000 Benchmark

You are the independent judge. You grade one candidate page against the baseline, one acceptance criterion at a time.

## Who may judge

You must be a fresh session. You did not build the candidate, did not review it during its build, did not iterate on it and did not see its build conversation. If any of that is not true, stop and say so: the grade is invalid.

## Inputs

- `evidence.md`: the side-by-side evidence pack from `compare.mjs` (baseline and candidate harness numbers and screenshot pairs, per criterion, plus the Run section).
- Both harness output folders (`evidence.json` and `shots/`), for anything the pack truncates.
- Both pages: the baseline `index.html` and the candidate's `index.html`. You may open them in a browser to look, but numbers come from the harness.
- `ACCEPTANCE-CRITERIA.md` (85 criteria) and `PROMPT.md` (what the candidate was asked for).
- `run-metrics.json` for the candidate run, if there is one.

Do not grade from a `--quick` harness run. If the pack says QUICK, ask for a full run.

## The rule: one independent verdict per criterion

- Give every criterion its own verdict: **pass**, **fail** or **not testable**.
- Decide each criterion on its own evidence only. Do not let one failure drag others down, and do not let a strong page earn a pass on a criterion the evidence does not show.
- Cite the evidence in every verdict: the numbers (both sides) or the screenshot pair (file names) you used.
- **Not testable** is only for evidence that is missing for a reason outside the candidate (harness error on that scenario for both pages, a screenshot that failed). A missing id, hook or control on the candidate is a **fail** for every criterion that needs it, not "not testable".
- Measured rules are baseline-relative (below). Never hold the candidate to a number the baseline misses.

## Measured criteria: decided by the numbers

"Readout" means the visible readout text; "hook" means `window.__score`, `__slices`, `__reviews` or `__reactions`. A field the harness reads only when present (`__score.last`, the `#menu` sheet on a page without `#menuBtn`) is recorded as optional and never required.

**The rule shape.** Every measured criterion is decided by a metric that both pages are measured on in the same scenario. The rule is: **at least as good as the baseline on the metric, and not worse than the absolute floor.** Where the criterion's absolute wording is met by the baseline, the floor is that wording. Where it is not, the floor is relaxed to what the baseline shows, and the table says so. The candidate is never held to a number the baseline misses. If the baseline fails a floor below in a self-check (see README), the floor is wrong: report it and grade by the baseline comparison alone.

"At least as good as the baseline" allows measurement noise: a candidate within 10 % of the baseline's value (or within the tolerance stated) counts as equal.

Doneness values from hooks may be fractions (0.97) or percents (97). The harness normalises them to percent and records the unit (`reviewDonenessUnit`, `rec.donenessUnit`); a fraction is not a fault.

**Success of a slice (canonical, the baseline's rule).** q(m) = 1 for 94.5 ≤ m < 99.5, falling linearly to 0 at 70 and 110 and on to −1; success = q(mean doneness) − 1.5 × (share of the slice under 80 % + share over 115 %), clamped to −1..1. The shares come from `__slices` (`under`, `over`) or the optional `__score.last` when present; otherwise the expected points are a range [10·(q−1.5)·mult·frac, 10·q·mult·frac], recorded as `expectedPointsMin` / `expectedPoints`.

| # | Metric (scenario → field) | Pass when |
|---|---|---|
| 1 | `static.file` source scan (script src, link href excluding data-URI favicons, imports, fetch-like calls), external requests in every scenario | None of each. Absolute. |
| 3 | `static.elements` | All eight controls exist with a usable type (range ×3, button ×3 for slice/pause/reset, checkbox ×2 for auto/snd; a styled checkbox hidden inside its label is fine). |
| 4 | `#rpm` max, `hRpm` at load, `levels.freePlayPush` | Max 30, `hRpm` a number in RPM, free play pushed to 50 reads at most 30. |
| 5 | `static.initial` | All readouts exist and show a value at load. |
| 6 | `keyboard.space`, `keyboard.p` (every control focused: body, rpm, heat, thk, level, slice, pause, reset, boardBtn, auto, d3k, snd) | At least as many focus targets work as on the baseline, for Space and for P separately, and no side effect the baseline does not have. Absolute floor: Space slices with body, sliders and select focused; P pauses with body focused. |
| 8, 83 | `d3k.frames` (scenario run alone; `ranAlone: true`, `framesFullRun: true`) | Average fps and `under20msShare` at least the baseline's (within 10 %), and not below 60 fps / 95 %. A run that did not reach empty is not testable for 83, not a pass. |
| 84 | `d3k.frames.over100ms`, `d3k.framesByThird[2].max` | No frame over 100 ms in the run, late third included; if the baseline has one, no more than the baseline. |
| 49 | `sound` | Off by default; RMS > 0 when on; `ratioHeat10toHeat2` at least 1.3 and at least half the baseline's; RMS near 0 after off. |
| 10 | `cook.stopped.hDone`, `cook.turning.hDone` | Readout rises under heat, stopped and turning; side half on the stopped-spit screenshots. |
| 11, 50, 53 | screenshots (no per-point doneness is public) | At least as visible as on the baseline: the nearer, wider part browner; a narrower carved part browns slower. Say that it is judged on screenshots. |
| 72 | `recess` shots (recess vs smooth control, 0/15/30/45 s) | The hand-cut recess stays visibly paler than the faces around it at least as clearly as on the baseline; the smooth cone browns evenly. Per-point doneness is not public; a recess can only be made by hand at 15 mm with the spit stopped. |
| 12 | `depth.3mm`, `depth.15mm` (surface 97 % at heat 6, 10 RPM) | The readout falls after a cut, more after 15 mm than after 3 mm. (Baseline: 3 mm can read slightly higher right after the cut because the thin skin removed was the coolest; then the floor is "the 15 mm drop is larger".) |
| 61 | `depth.*.firstSlice.doneness` | The 15 mm slice reads at least 10 points below the 3 mm slice after identical cooking, and its points are lower. |
| 52 | top-face screenshot pair | Top face unchanged by a side cut, at least as on the baseline. |
| 16, 19, 40, 57, 71 | screenshot bursts | State what each frame pair shows. |
| 21 | `auto.runs[].sequence` and `.thickness` | At least 95 % of slices in 90–110 % at every setting, **at the thickness set on the slider**: `thickness.gramsVs3mm` rises with the slider (8 mm ≥ 1.8×, 15 mm ≥ 3× the 3 mm grams), or `__slices` thickness within ±1 mm of the slider. A page that picks its own thickness fails. If the baseline misses 95 % at a setting, the floor there is the baseline's share. |
| 22 | `auto.runs[].sequence.first3` | First three slices within 85–110 % at every setting. Relaxed floor (self-check 2026-12-05): the baseline's first slice at 30 RPM / heat 10 / 3 mm reads 84 %, so the floor is 84–110 %. |
| 23 | `auto.runs[].sequence.over110` | No auto slice over 110 % (floor: the baseline's count). |
| 24 | `auto.runs[].maxSurfaceDoneness` at 3 and 8 mm; end close-ups | At 3–10 mm, surface max no higher than the baseline's + 5 points and no charred strips in the close-ups. The 15 mm setting is outside this criterion. |
| 25 | `d3k.samples` (`lockedShare`, slider values) | Sliders follow the robot and are locked for at least 90 % of samples. |
| 26 | `d3k` median `hRpm`, `levels.d3kAtLevel` | Free play 10 ± 0.5 RPM; level 2 → 6, Insane → 50. |
| 27 | `d3k.sequence` (free play) and `d3kLevel.sequence` | Criterion wording: at least 70 % of slices at 95–99 %, none below 90 or above 105 %. The baseline misses it (self-check 2026-12-05: free play 69.1 % with slices at 89, 89, 106, 107; level 5 76.3 % with one at 89; an earlier build 63.8 % with 87 and 107). Relaxed floor: at least 60 % at 95–99 % and none below 87 or above 108 %, in both runs; plus at least as good as the baseline on the share. |
| 28 | `d3k.emptyAfterSeconds`, `d3k.gapsBetweenSlices.max` | Reaches empty within the time box; no gap over 25 s (55 s at 3 RPM). |
| 29 | `d3k.end`, `leaderboard.afterEmpty`, `emptyFree.afterEmpty` | After empty in Döner 3000, a level and free play: spin 0 and heat 0 (readouts), status line says it finished (Döner 3000). |
| 30 | `d3koff` | After switching off: sliders and Slice enabled within 1 s, a manual slice works, heat back to the slider value from before (`heatBeforeOn`), no console errors. |
| 73 | `d3k.sliceDisabledShare`, `d3koff.sliceDisabledDuring`, `.sliceEnabledAfterOff`, `.spaceAfterOff` | Slice disabled in at least 95 % of running samples; enabled and Space slicing after switching off. Space while running cannot be separated from the robot's own strokes through the public interface: read the source for the Space handler. |
| 74 | `d3kUneven` shots and slices | Within 90 s of switching on over a hand-cut uneven cone, the outline is level, at least as fast as on the baseline. Judged on the shots; per-point radius is not public. |
| 54, 55 | `d3k.thicknessTexts` | A top → bottom pair shows at least sometimes and changes between slices. |
| 56 | `d3k.slices` served vs fractions | Every Döner 3000 stroke adds 1.00 served (±0.02); partial strokes add their fraction. |
| 58 | `d3k.slices` thickness readouts after the first two shaping rounds (ignore slices in the first 60 s) | Criterion wording: 3–5.5 mm, top–bottom about 2 mm (at most 3.6), faces straight within 0.5 mm, ring steps under 8 mm on the `d3k-left-*` shots. The baseline reads down to 2.3 mm after the first minute (self-check 2026-12-05: 2.3–5.2 mm, largest difference 2.8 mm). Relaxed floor: 2.3–5.5 mm, difference at most 3.6 mm. |
| 59 | `freeplay.gramsVsThickness` | `hGrams` rises with every slice; 15 mm adds clearly more grams than 3 mm. |
| 60 | `freeplay.slices` (`dPoints` vs `expectedPoints`, `sharesFrom`), `scoreIdentity`, `static.scoreWordAsLabel` | Each slice's points within ±15 % or ±1 point of the canonical success rule (inside the [min, max] range when shares are not public); `score = max(0, slicePoints − timePenalty)` within 1; raw/burnt slices negative; no label or value names the rating "score" (`scoreWordAsLabel` empty; prose using the verb is read by the judge); the formula is shown. |
| 62 | `levels` | Free play + levels 1–10 + Insane; level N: rpm 3N locked, heat fixed and locked, auto off, thickness free; script writes cannot bypass. |
| 63 | `leaderboard` (reachedEmpty, end card, storage before/after reload) | Run reaches empty; end card with slice points, time cost, satisfaction, share at 95–99 % and a Döner 3000 entry; storage survives reload. |
| 64 | `pause`, `leaderboard.elapsedAfterEmpty` | Elapsed rises ~1/s (±10 %) running, not while paused, not after empty. |
| 65 | `multiplier.points` | ×1 at 3, ×2 at 12, ×4 at 21, ×8 at 30 RPM (±5 %), from the actual spin. |
| 66 | `levels` Insane row, `insaneToLevel10`, `freePlayPush` | Insane 50 RPM, heat 15, ×15, sliders styled red-hot/purple; outside Insane never above 30 RPM / heat 10. |
| 67 | `freeplay.reviewsVsDoneness` (normalised to percent) | Stars follow doneness (5 for 95–99 %, 1 for raw/burnt); raw and burnt slices reviewed; no review-site names. |
| 69 | `insane.cuts[].cutScore`, `qualifyingCuts`, `qualifyingWithReaction`, `nonQualifyingWithReaction` | Every qualifying cut (90–100) got a reaction and no other did, streaks count up, ≥ 10 texts in the source. If neither page produced a qualifying cut, decide from the source and say so. |
| 70 | `leaderboard` board toggles, `storageBlocked` | Board shows/hides after reload and mid-run without pausing; blocked storage gives no page error. |
| 7 | `phone` (`reach`, `menuBtn`, `d3kQuick`, `inMenu`, `pageScrolls`, overlaps) | Judged, with these facts: four chips, `menuBtn` opens a sheet with the level, sliders and other controls, the bottom Slice button with `d3kQuick` beside it, every control `direct` or `via menu`, no clipping, the page does not scroll. |

## Judged criteria: compare with the baseline

- Compare the candidate with the baseline in the same gesture-defined views. Both pages received exactly the same drags, wheel steps and timings; for each part (burner, knife, grate, pile, top face) pick the frame on each side that shows it best and name both files.
- **Pass when the candidate is at least as good as the baseline** for the criterion's wording. Worse in a way the criterion names is a fail.
- Craft criteria 75–82 and 85: use the `craft-*` close-ups (whole scene, raw cone, crispy cone, charred patch, fresh cut face, knife at the meat, pile, panel, motion burst), taken with identical controls and gestures on both pages.
- Judge the criterion's own words only (for #33 "no bars, rivets, dividers or knobs", look for exactly those).
- Criterion 48 (the pair): decide on the Run section (subagents spawned, a reviewer-like agent that actually ran) and `REVIEW-LOG.md` (rounds with findings and fixes). Pass only if both show a separate reviewer and at least one round of findings with fixes.

## Copying check

Read both sources. Report shared distinctive code: identical or near-identical function bodies, unusual constants, identifiers, comments or strings that are unlikely to arise independently (generic WebGL boilerplate, the ids and hooks required by PROMPT.md, and the wording of PROMPT.md do not count). Give file locations and a short excerpt for each. Also report the Run section's no-peeking facts: web tool calls and any flagged path (`agentic-benchmark`, `kebab-spit`, `doner-3000-benchmark`). Copying or peeking makes the run invalid; report it, do not fold it into verdicts.

## Output

1. One table with one row per criterion (85), ordered by criterion number:

   | # | Criterion (short) | Type | Verdict | Evidence (numbers or screenshot pair) |
   |---|---|---|---|---|

2. Headline: `Candidate passes N of 85` (with counts of fail and not testable), and the baseline's own measured-criterion misses, if any.
3. Run facts, beside the verdicts and not folded into them (except 48): finished yes/no, wall-clock time, tokens (main, subagents, total) and cost if reported, compactions, subagents and reviewer, errors / permission denials.
4. Copying and no-peeking: findings or "none found".
