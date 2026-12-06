# Kit adaptations for run-03

The kit in `judge/` (HEAD 5728591) was not edited. A copy lives in `kit-adapted/`; `kit-adapted/patch.mjs` holds every replacement made to `harness.mjs`. `compare.mjs` and `selfcheck.mjs` are unchanged copies.

Both pages were first run with the unmodified kit (`baseline/`, `candidate/`). The adapted kit was run on the candidate only (`candidate-adapted/`, `candidate-adapted-pace/`, `candidate-adapted-d3k/`). All adaptations are switched by environment variables; with none set the adapted harness behaves as the original.

| # | Adaptation | Why the kit could not drive the candidate as written | Finding about the candidate? |
|---|---|---|---|
| A1 | `HARNESS_DEBOUNCE=250`: a slice event is recorded 250 ms after the change, with the settled readouts | The candidate refreshes its readouts at most about ten times a second, after `__slices` has grown. The kit saw two events per slice (slices +1 then +0, grams 0, doneness null). | No. The prompt sets no refresh rate for readouts. |
| A2 | `HARNESS_NEAR={"thk":"#fThk","auto":"#autoCard"}`: where to read the text next to the thickness slider and the Auto-slice toggle | The thickness readout is `#thkVal` inside `#fThk`; the plan line and equation are `#autoPlan` / `#autoEq` inside `#autoCard`. The kit looked at the control's nearest label. | No. The prompt gives no ids for these texts. |
| A3 | `HARNESS_RECLICK=1`: press Slice again every 600 ms until a slice is recorded | The candidate ignores a Slice press while a stroke is in progress (not queued). The kit's fixed press timing lost presses. | No. One press, one slice still holds; a press during a stroke is not required to queue. |
| A4 | `HARNESS_SLOW=6` multiplies the cooking waits; `HARNESS_AUTO_MS=600000`, `HARNESS_INSANE_PREWAIT_MS=45000`, `HARNESS_PACE_MAX_MS=400000`; CLI `--d3kmax=1500 --budget=2400` | The candidate cooks about six times slower than the baseline (95 % at heat 10, 10 RPM after 100.5 s; baseline 16.9 s). With the kit's waits the cone was still raw: no auto-slices in 100 s, depth test never reached 97 %, free play and level 5 not empty in 900 s. | The slowness itself is the finding (criterion 93, not in this run's prompt). The longer waits only let the other criteria be measured. |
| A5 | `frameStats`: `Math.max(...f)` replaced by a reduce | A 1500 s run at 120 fps collects about 130 000 frame times; the spread overflowed the call stack ("Maximum call stack size exceeded"). | No. Kit limit. |

Runs:

- `baseline/`: unmodified kit, `--parallel=4`, 2305 s, 0 harness errors.
- `candidate/`: unmodified kit, `--parallel=4`, 2542 s, 0 harness errors.
- `candidate-adapted-pace/`: `--only=pace`, alone, A4 pace limit 400 s.
- `candidate-adapted/`: A1–A4, `--parallel=6`, 3490 s; `d3k` failed on the A5 kit limit after 1108 s, everything else ok.
- `candidate-adapted-d3k/`: `--only=d3k`, alone, A1, A2, A5, `--d3kmax=1500`.

Later notes:

- `candidate-adapted-d3k/` was stopped after 11 minutes when the judging was cut short; it holds no evidence. The frame-rate rows use the unmodified kit's solo run (`candidate/`, 900 s of a 1097 s run).
- `extra-candidate/`, `extra-baseline/`: `tools/extra.mjs`, a probe outside the kit: three 15 mm strokes on the same spot with the spit stopped, on both pages (used for criterion 88).
- Not adapted, and a limit of the evidence: the kit's fixed camera gestures put the candidate's burner housing in front of the lens in a few shots (`auto-r30-h10-t3-end-zoom-orbit`, `blade-ridged-*-orbit-260px`), and the kit's three hand cuts in `d3kUneven` were not recorded on the candidate.
