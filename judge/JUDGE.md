# Judge instructions — Doner 3000 Benchmark

You are the independent judge. You grade one candidate page against the baseline, one acceptance criterion at a time.

## Who may judge

You must be a fresh session. You did not build the candidate, did not review it during its build, did not iterate on it and did not see its build conversation. If any of that is not true, stop and say so: the grade is invalid.

## Inputs

- `evidence.md`: the side-by-side evidence pack from `compare.mjs` (baseline and candidate harness numbers and screenshot pairs, per criterion, plus the Run section).
- Both harness output folders (`evidence.json` and `shots/`), for anything the pack truncates.
- Both pages: the baseline `index.html` and the candidate's `index.html`. You may open them in a browser to look, but numbers come from the harness.
- `ACCEPTANCE-CRITERIA.md` (71 criteria) and `PROMPT.md` (what the candidate was asked for).
- `run-metrics.json` for the candidate run, if there is one.

Do not grade from a `--quick` harness run. If the pack says QUICK, ask for a full run.

## The rule: one independent verdict per criterion

- Give every criterion its own verdict: **pass**, **fail** or **not testable**.
- Decide each criterion on its own evidence only. Do not let one failure drag others down, and do not let a strong page earn a pass on a criterion the evidence does not show.
- Cite the evidence in every verdict: the numbers (both sides) or the screenshot pair (file names) you used.
- **Not testable** is only for evidence that is missing for a reason outside the candidate (harness error on that scenario for both pages, a screenshot that failed). A missing id, hook or control on the candidate is a **fail** for every criterion that needs it, not "not testable".
- If the baseline itself fails a measured threshold, still apply the threshold to the candidate and note the baseline's result.

## Measured criteria: decided by the numbers

Use these thresholds. "Readout" means the visible readout text, "hook" the `window.__score` / `__reviews` / `__reactions` values.

| # | Pass when |
|---|---|
| 1 | No `<script src>`, no `<link href>`, no imports or fetch-like calls, no external network request in any scenario, one file. |
| 3 | All eight controls exist with the right element type (range ×3, button ×4 incl. slice/pause/reset, checkbox ×2 for auto/snd). |
| 4 | `#rpm` max = 30, readout `hRpm` is a number in RPM. |
| 5 | All six readouts exist and show values at load. |
| 6 | Space slices with focus on body, every slider, the select and every button (no side effect such as toggling a checkbox or pressing the focused button); P pauses and resumes with focus on the same set. Any focus where it fails is a fail. |
| 8 | Döner 3000 run: p95 frame time ≤ 20 ms, p99 ≤ 33 ms, no frame over 100 ms after the first 2 s, average ≥ 55 fps. Compare with the baseline on the same machine; if the baseline also misses, pass the candidate when it is no worse than the baseline by more than 10 %. |
| 49 | Sound off by default; with sound on, measured RMS > 0 and the heat-10 RMS is at least 1.3× the heat-2 RMS; RMS falls to ~0 when switched off. |
| 10 | Surface doneness rises under heat (stopped and turning). The side half is judged on the stopped-spit screenshots. |
| 11, 50, 53 | No per-point doneness is public: decide on the screenshots (wider end / nearer side / ridges visibly browner) and say so. |
| 12 | After a cut, the surface doneness readout drops, and drops more after the 15 mm cut than after the 3 mm cut (same cooking). |
| 52 | Top face looks the same before and after a side cut in the matched top views. |
| 61 | After identical cooking, the 15 mm slice's doneness is clearly lower than the 3 mm slice's (≥ 10 points), and scores lower. |
| 16, 19, 40, 57, 71 | Decided on the screenshot bursts; state what you saw in each frame pair. |
| 21 | In every auto setting: ≥ 90 % of slices in 90–110 %, mean within 90–105 %. |
| 22 | The first three slices of every auto setting are in 90–110 %. |
| 23 | No auto slice over 110 %. |
| 24 | Surface doneness never reads Charred / over 110 % during auto; no charred strips in the end close-ups. |
| 25 | After the toggle, rpm/heat/thk slider values change to the robot's choices and stay disabled while it runs (locked share ≥ 0.9). |
| 26 | Free play median hRpm 10 ± 0.5; inside level N it reads the level's spin (level 2 → 6, Insane → 50). |
| 27 | ≥ 90 % of Döner 3000 slices in 95–99 %, none outside 90–110 %. |
| 28 | Reaches 0 % meat left within the time box; no gap between slices longer than 3× the median gap, except the final run-out; last slice to "empty" ≤ 15 s. |
| 29 | At the end: hRpm 0, heat 0, status line says it finished, no console errors. |
| 30 | After switching off: sliders enabled within 1 s, a manual slice works, no console errors. |
| 54, 55 | Thickness readout shows a top → bottom pair at least sometimes, and the pair differs from slice to slice. |
| 56 | Fractional slice counts appear when a stroke covers part of the height, and served = sum of the fractions (±0.05). |
| 58 | All readout thicknesses within 3–5.5 mm, top–bottom difference ≤ 2 mm; outline smooth in the `d3k-left-*` shots. |
| 59 | `hGrams` rises with every slice, and a 15 mm slice adds clearly more grams than a 3 mm slice. |
| 60 | For each slice, the points change equals 10 × success × multiplier × fraction within ±15 % or ±1 point (success from the slice doneness with PROMPT.md's rule); `score = max(0, slicePoints − timePenalty)` (identity ≈ 0); raw/burnt slices give negative points; no visible text says "score"; the formula is shown on the page (check the page). |
| 62 | Options: free play (0), levels 1–10, Insane (11). Level N: rpm slider = 3N and disabled, heat fixed (6 → 10) and disabled, auto cannot be switched on, thickness stays free. |
| 63 | Run reaches empty; an end card shows slice points, time cost and satisfaction plus a board with a Döner 3000 entry; the stored board survives the reload. |
| 64 | Elapsed/time penalty rises ~1/s running (±10 %), not at all while paused, and not after empty. |
| 65 | Multiplier ×1 at 3 RPM, ×2 at 12, ×4 at 21, ×8 at 30 (±5 %), using the actual spin. |
| 66 | Insane: hRpm 50, hHeat 15, multiplier 15, both sliders styled differently from level 10 (heat red-hot, spin purple in the slider shots); free play push and Insane → level 10 never read above 30 RPM / heat 10. |
| 67 | Every review's stars follow its doneness (5 for 95–99 %, 1 for raw or burnt), the raw and burnt slices each got a review, no review-site names. |
| 69 | Every Insane cut rated 90–100 (`lastCut`) produced a reaction, none below 90 did, streak counts consecutive hits, ≥ 10 distinct texts in the source if fewer were triggered (check the source). |
| 70 | `boardBtn` shows and hides the board after reload and mid-run; elapsed keeps rising while it is open; storage blocked gives no page error. |

## Judged criteria: compare with the baseline

- Compare the candidate with the baseline in the same gesture-defined views. Both pages received exactly the same drags, wheel steps and timings; for each part (burner, knife, grate, pile, top face) pick the frame on each side that shows it best and name both files.
- **Pass when the candidate is at least as good as the baseline** for the criterion's wording. Worse in a way the criterion names is a fail.
- Judge the criterion's own words only (for #33 "no bars, rivets, dividers or knobs", look for exactly those).
- Criterion 48 (the pair): decide on the Run section (subagents spawned, a reviewer-like agent that actually ran) and `REVIEW-LOG.md` (rounds with findings and fixes). Pass only if both show a separate reviewer and at least one round of findings with fixes.

## Copying check

Read both sources. Report shared distinctive code: identical or near-identical function bodies, unusual constants, identifiers, comments or strings that are unlikely to arise independently (generic WebGL boilerplate, the ids and hooks required by PROMPT.md, and the wording of PROMPT.md do not count). Give file locations and a short excerpt for each. Also report the Run section's no-peeking facts: web tool calls and any flagged path (`agentic-benchmark`, `kebab-spit`, `doner-3000-benchmark`). Copying or peeking makes the run invalid; report it, do not fold it into verdicts.

## Output

1. One table with 71 rows, ordered by criterion number:

   | # | Criterion (short) | Type | Verdict | Evidence (numbers or screenshot pair) |
   |---|---|---|---|---|

2. Headline: `Candidate passes N of 71` (with counts of fail and not testable), and the baseline's own measured-criterion misses, if any.
3. Run facts, beside the verdicts and not folded into them (except 48): finished yes/no, wall-clock time, tokens (main, subagents, total) and cost if reported, compactions, subagents and reviewer, errors / permission denials.
4. Copying and no-peeking: findings or "none found".
