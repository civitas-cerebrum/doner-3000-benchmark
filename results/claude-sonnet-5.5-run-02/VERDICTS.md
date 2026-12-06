# Verdicts: run-03 (Claude Sonnet 5.5 in Claude Code, prompt v5)

Judged 2026-12-06 by an independent session that took no part in the build.

- Candidate: `index.html` (sha256 45cb1b6fde1e…, identical to `run-03/index.html`)
- Baseline: `baseline/index.html` (sha256 efecd73896c0…), kit at HEAD 5728591
- Evidence folders (all under `evidence/`): `baseline/` and `candidate/` (unmodified kit), `candidate-adapted/` and `candidate-adapted-pace/` (adapted kit, see `ADAPTATIONS.md`), `pairs/` (side-by-side montages, top row baseline, bottom row candidate), `extra-candidate/` and `extra-baseline/` (one extra probe), `evidence.md` (the kit's pack for the unmodified runs), `copycheck.json`.
- "B" = baseline, "C" = candidate. Shot names are files in `<folder>/shots/`; pair names are files in `pairs/`.

**Limits of this grade.** The judging was cut short on request. A solo full-length Döner 3000 free-play run with the adapted kit was started twice: the first ended in a kit error after the run had finished (frame statistics lost), the second was stopped before it ended. The frame-rate rows (8, 83, 84) therefore rest on the unmodified kit's solo run, which covers 900 s of the candidate's 1097 s run (100 % down to 10 % meat left). The machine also carried other sessions' load during the adapted runs; no load row fell below 0.9.

## Table

| # | Criterion (short) | Type | Verdict | Evidence and reasoning |
|---|---|---|---|---|
| 1 | One self-contained file | Measured | pass | C: 0 script src, 0 link href, 0 fetch-like calls, 0 external requests in every scenario. |
| 2 | Real 3D scene, orbit and zoom | Judged | pass | `orbitA.jpg`, `orbitB.jpg`, `zoomA.jpg`, `limits.jpg`: orbit and zoom work within limits; idle 120 fps both. |
| 3 | All eight controls | Measured | pass | `static.elements`: all eight present with usable types. |
| 4 | Spin in RPM, max 30 | Measured | pass | `#rpm` max 30, readout "10.0 RPM", free play pushed to 50 reads 30.0. |
| 5 | Readouts | Measured | pass | All readouts show a value at load. |
| 6 | Space slices, P pauses, any focus | Measured | pass | Space 12/12, P 12/12 focus targets, no side effects (B the same). |
| 7 | Phone layout | Judged | pass | `phone.jpg`; four chips and `menuBtn`, Slice with `d3kQuick`, every control direct or via menu, no scroll, Escape closes. Review cards top-left by CSS (max 70 %). |
| 8 | High, steady frame rate | Measured | pass (partial run) | C solo, unmodified kit: 120 fps, p95 9.8 ms, max 10.4 ms over 900 s (to 10 % meat left). B: 120 fps, p95 9.8, max 16.2 ms, full run. The last 10 % of C's run was not measured alone. |
| 9 | Stacked-meat texture | Judged | pass | `zoomA.jpg`, `a-craft1.jpg`: layered folds with relief, at least as real as B. |
| 10 | Raw to browned, burner side first | Measured | pass | `cook.stopped` 50 % Golden, turning 141 %; `a-cook.jpg`: burner side orange-brown, far side pink. |
| 11 | Closer cooks faster, carved narrower slower | Measured | pass | Judged on screenshots: `a-cook.jpg`, `b-recess.jpg`: nearer side browner; cut floors paler after 30 s. |
| 12 | Exposed meat rawer, deeper more | Measured | pass | Readout 97 → 96 after 3 mm, 97 → 93 after 15 mm (B 97 → 98, 97 → 93). |
| 13 | Cone shrinks as carved | Judged | pass | `b-d3k.jpg`: shrinks evenly in radius. Note: at 0 % a thin column of meat stays drawn on the spit (`d3kLevel5-end.png`, `d3k-at-error.png`, `emptyFree-after-empty.png`); B ends with a bare spit. |
| 14 | Shavings fall and pile up | Judged | pass | `a-craft2.jpg`, `b-free.jpg`: shavings fall and heap beside the cone. |
| 15 | No plate, tomato or garnish | Judged | pass | None in `views-default`, `b-top.jpg`. |
| 16 | Cut shape from spin, thickness, straight blade | Measured | pass | Judged on screenshots: `a-auto.jpg`: shapes differ by setting; flat faces at 15 mm. |
| 17 | Clean cut surface, no missed strips | Judged | pass | `a-auto.jpg` at 3 and 8 mm: no missed strips. |
| 18 | Regular twisted prism at max spin and heat | Judged | **fail** | `auto-r30-h10-t3-end-zoom.png`: C is a lumpy, irregular column with no regular facets; B is a clear twisted prism. C's only shot is at 13 % left (B at 55 %) because C cuts six times later; no earlier C shot exists. |
| 19 | Slicing animation never jumps | Measured | pass | Judged on screenshots: `midstroke.jpg`, `midstroke2.jpg`: no skipped poses. |
| 20 | Auto timing from a stated equation | Judged | **fail** | C's stated equation (`#autoEq`) has slice average, heat, distance and radius but no spin speed; the prompt asked for slice surface, spin speed and heat. B's has spin. The plan line itself is true (2.5 s / 6.0 s / 12.0 s measured averages). |
| 21 | Auto: ≥ 95 % at 90–110, at the slider thickness | Measured | pass | 100 % in 90–110 at all three settings (n 248 / 52 / 13); `__slices` thickness 3.03 / 7.88 / 15.0 mm. Adapted kit (600 s per setting). |
| 22 | Auto: first slices 85–110 | Measured | pass | First three 96, 96, 96 at every setting. |
| 23 | Auto never burns | Measured | pass | 0 slices over 110, max 97. |
| 24 | No charred strips at 3–10 mm | Measured | pass | Surface max 99 / 97 (B 104 / 113); no charred strips in `a-auto.jpg` at 3 and 8 mm. |
| 25 | One toggle, sliders follow and lock | Measured | pass | Locked share 1.0 (free play), 0.999–1.0 (levels). |
| 26 | Level speed; 10 RPM in free play | Measured | pass | Free play median 10.0; level 2 → 6; Insane → 50. |
| 27 | ≥ 90 % at 95–99, none < 90 or > 105 | Measured | pass | Free play 100 % (96–99); levels 1 / 5 / 10 / Insane 100 / 100 / 99.5 / 98.2 %, min 93, max 99. B misses free play (95.3 %, one at 106). |
| 28 | Unattended to empty; idle ≤ 30 s | Measured | pass | All five runs reach empty; largest gap 10–22 s. C needs longer than the kit's 900 s box in free play (1097 s) and level 5 (997 s) because the first slice comes after 74–273 s of roasting; the box is a kit setting, not a requirement. |
| 29 | Clean shutdown in every mode | Measured | pass | After empty: 0.0 RPM, heat 0, "Spit empty: heat off, spin stopped, knife parked." in Döner 3000, a level and free play; knife parked at the top in `d3k-at-error.png`. |
| 30 | Switching off mid-run | Measured | pass | Sliders enabled within 1 s, manual slice works, heat back to 7. |
| 31 | Calm status line | Judged | pass | 0 changes under 500 ms; 25–30 distinct texts ("Roasting faces: slice 45% of 97%", "Carving: 5.0 → 4.0 mm"). |
| 32 | Black electric burner, concave glowing mesh | Judged | pass | `zoomA.jpg`, `orbitA.jpg`. |
| 33 | No bars, rivets, dividers or knobs | Judged | pass | None of those in `zoomA.jpg`, `zoomB.jpg`. |
| 34 | Solid background with depth | Judged | pass | `views-default`, `limits.jpg`. |
| 35 | Volumetric light and steam | Judged | **fail** | `views-zoom-out-limit.png`, `views-orbit-780px.png`, `craft-whole-scene.png`: the haze volume shows as a box with hard vertical and top edges around the machine. B has none. |
| 36 | Hardware matches the burner, reads as metal | Judged | pass | `zoomA.jpg`, `zoomB.jpg`. |
| 37 | Reads as a realistic döner slicing robot | Judged | pass | `orbitA.jpg`, `orbitB.jpg`. |
| 38 | Sleek, rocket-company design | Judged | pass | Rounded housings and bevels; at least as sleek as B. |
| 39 | Every axis shows guides, screw, motor, mounts | Judged | pass | Lead screw, rails, motor and carriage visible in `zoomB.jpg`. |
| 40 | Knife attached in every pose | Measured | pass | Judged on screenshots: `midstroke.jpg`, `midstroke2.jpg`. |
| 41 | Nothing floats | Judged | pass | `orbitA.jpg`, `limits.jpg`. |
| 42 | Blade-shaped, reflective blade | Judged | pass | Pointed blade that reflects the burner; see 78 for the craft reading. |
| 43 | Panel attached to the machine | Judged | pass | Panel on the column foot in every orbit shot. |
| 44 | Well-thought-out base | Judged | pass | Tray with rim, vents and front plate. |
| 45 | Drain grate with real holes and thickness | Judged | pass | `limits.jpg`, `b-top.jpg`. |
| 46 | Fat reservoir visible through the holes | Judged | pass | Glow under the holes in `b-top.jpg`. |
| 47 | No side or pull-out drawer | Judged | pass | None in the orbit shots or the source. |
| 48 | Coordinated team, duo per aspect, in a loop | Judged | **fail** | 4 developers and 8 reviewers, merges with stated reasons, all worked. But one review round per duo ("each duo got one review round", REVIEW-LOG line 51), the AI team's round-1 findings arrived after the final reviews started and were never handled as a round, and the log only refers to the checklists in `ARCH.md` instead of showing them. |
| 49 | Sizzle works and follows the heat | Measured | pass | Off by default; heat 10 / heat 2 RMS ratio 7.86 (B 11.94, floor half of B); 0 after off. |
| 50 | Edges and ridges brown faster | Measured | pass | Judged on screenshots: `a-cook.jpg` right cell: ridges darker than valleys. |
| 51 | Top face: own slow rule, calm cross-section | Judged | pass | `b-top.jpg`: plain cap, lighter than the sides, no speckle or seam. |
| 52 | Side cut does not repaint the top face | Measured | pass | Judged on screenshots: `b-top.jpg` before and after are the same. |
| 53 | Wider end ahead on a fresh cone | Measured | pass | Judged on screenshots: `a-cook.jpg`: upper, wider part darker. |
| 54 | Depth may differ top to bottom | Measured | pass | Pairs such as "5.0 → 4.0 mm" on 127–246 slices per run, 4–6 distinct pairs. |
| 55 | Thickness readout shows the variation, matches the cut | Measured | pass | Readout equals `__slices` top/bottom on 71–93 % of slices (B 1–12 %). |
| 56 | Full-height strokes count 1; partial their fraction | Measured | pass | Every Döner 3000 stroke adds 1.00 in all four level runs; free play 274 slices served. B counts 13 % as fractions. |
| 57 | Slices fall from the blade down | Measured | pass | Judged on screenshots: `midstroke.jpg`. |
| 58 | Thin, ~2 mm top–bottom, straight, never inverted | Measured | pass | Max 5.0–5.4 mm, top–bottom difference 1.0 mm in every run (B 3.15–3.34 mm, a baseline miss); `b-d3k.jpg`: smooth outline, never inverted. |
| 59 | Grams served from the volume | Measured | pass | Grams rise with every slice; 15 mm adds 370–452 g, 3 mm 19–79 g. |
| 60 | Customer satisfaction formula, never "score" | Measured | pass | 8 of 8 slices within the canonical rule; identity holds; no "score" label; formula shown. |
| 61 | Doneness falls with depth; thick slices score less | Measured | **fail** | 15 mm slice reads 84 %, 3 mm slice 92 %: 8 points apart, the row asks for at least 10 (B 68 vs 87, 19 points). Points are lower (1.5 vs 14.8). |
| 62 | Ten levels plus free play, locks hold | Measured | pass | Levels 1–10 at 3N RPM, heat fixed, auto disabled; script writes do not bypass. |
| 63 | Leaderboard with Döner 3000, kept across reloads | Measured | pass | End card with slice points, time cost, satisfaction, 95–99 share and a "Döner 3000 (baseline)" entry; storage survives reload. |
| 64 | One point per second, stops paused and at empty | Measured | pass | Rate 1.017; unchanged while paused and after empty. |
| 65 | Multiplier ×1 at 3 to ×8 at 30 RPM | Measured | pass | 1 / 2 / 4 / 8 at 3 / 12 / 21 / 30 RPM. |
| 66 | Insane level | Measured | pass | 50.0 RPM, 15 / 15, ×15; purple and red sliders (`b-levels.jpg`); outside Insane at most 30 / 10. |
| 67 | Review cards: name, stars, comment, generic | Measured | **fail** | Cards arrive with name, 1–5 stars, no brand. But on desktop they sit bottom-left over the base's front-left corner: `freeplay-reviews.png`, `b-levels.jpg` (two stacked cards). "Never cover the machine" is not met; B's cards stay clear. |
| 68 | Grease glisten follows rotation and heat | Judged | pass | `a-cook.jpg`, `a-craft1.jpg`: warm highlights on the burner side. |
| 69 | Insane reactions with streaks | Measured | pass | No manual cut scored 90+ in 40 cuts (best 86), so decided from the source: every cut of 90+ in Insane gets a callout with a streak, 12 texts. Seen live in `d3kLevel11-left-50.png` ("MAXIMUM DOENER!! STREAK ×48"). Note: the robot's cuts trigger it too. |
| 70 | Board toggle at any time | Measured | pass | Toggles mid-run without pausing; blocked storage gives no error. |
| 71 | Slice colour matches its doneness | Measured | pass | Judged on screenshots: `b-free.jpg`: pink shavings from raw meat, dark from charred. |
| 72 | Deeper cuts brown slower; smooth cone unaffected | Measured | pass | Judged on screenshots: `b-recess.jpg`: paler band at the 5 and 10 mm cuts, smooth control even. The wide recess is one 15 mm cut only (see 88). |
| 73 | Slice and Space disabled while it runs | Measured | pass | Slice disabled in 99.9–100 % of samples; enabled and Space slices after off. |
| 74 | Levels an uneven cone within a few rounds | Measured | pass | Judged on screenshots: `b-uneven.jpg`: outline level by 60–90 s, slices 96–100 % from 140 s; B is charred with slices at 114–131 %. The kit's three hand cuts were not recorded on C. |
| 75 | Raw meat reads as raw stacked meat | Judged | pass | `a-craft1.jpg` left. |
| 76 | Crispy crust; even char | Judged | pass | `a-craft1.jpg` middle, `a-cooktop.jpg` at 143 %: even dark crust. |
| 77 | Fresh cut faces read as meat | Judged | **fail** | `craft-fresh-cut-face.png`: after an 8 mm cut no face with a rawer colour or a clean edge to the crust can be told apart; B shows a flat, lighter facet with edges. |
| 78 | Real carving blade meeting the meat | Judged | **fail** | `views-default`, `b-d3k.jpg`: C's blade is a broad dark wedge with no visible edge; B's is long, slender and bright with an edge. Neither page shows the knife at the meat in `craft-knife-at-meat`. |
| 79 | Cone is the star, in proportion | Judged | pass | `a-craft3.jpg`. |
| 80 | Pile looks like sliced meat | Judged | pass | `a-craft2.jpg`: thin curled pieces in a heap. Note: late in a run the pile turns into a grainy mound (`auto-r30-h10-t3-end-zoom.png`). |
| 81 | Lighting holds the scene together | Judged | pass | Burner glow on meat and grate, soft floor shadow. |
| 82 | Finished interface | Judged | pass | `a-craft3.jpg`, `insaneui.jpg`: consistent panel, "LOCKED" tags. |
| 83 | ≥ 60 fps average, 95 % under 20 ms, full run | Measured | pass (partial run) | Same evidence as row 8: 120 fps, 100 % under 20 ms over 900 s alone; the last 10 % of meat not measured alone. |
| 84 | No frame over 100 ms | Measured | pass (partial run) | 0 frames over 100 ms, max 10.4 ms in the same 900 s. The pooled level runs (machine shared) are not gradable for frames. |
| 85 | Smooth motion | Judged | pass | `a-motion.jpg`, `a-motion2.jpg`. |
| 86 | Reviews match their slice | Measured | **fail** | A slice at 66 % got no review, and C would give it two stars: C treats only under 35 % as raw (source `G.stars`, `commentKind`); the row counts under 70 % as raw. The prompt gave no number for "raw". Burnt and 0 % slices are reviewed with one star; 98 % gets five. |
| 87 | Photorealistic scene | Judged | pass | `a-craft3.jpg`, `orbitA.jpg`: at least as convincing as B. |
| 88 | Rigid, physical blade; readout matches the depth cut | Measured | **fail** | Kit numbers pass (3.00 / 8.00 / 15.00 mm top and bottom; grams 4.3× and 10.9×). But with the spit stopped a second and third 15 mm stroke on the same spot cut nothing: `extra-candidate/extra.json` (slices stay 1, meat left stays 96 %), also `blade` and `recess` scenarios. B cuts 15 mm deeper each time (95 → 87 → 79 %). |
| 89 | Burnt meat smokes, only from the char | Measured | **fail** | In this run's prompt: smoke is all but invisible at `__smoke` 1.0 and 140 % (`smoke-stopped-default.png`, `smoke-turning-burst-0.png`); B shows a dark plume. Not in this run's prompt: smoke in every Döner 3000 run (max 0.14–0.56) and on an evenly cooked cone under 100 % (0.11); C follows the prompt's "past 120 %" per point. Hooks, onset, darkening and heat-off smoke pass; strokes settle in 4.5 s (kit: 3 s) and it clears and stays clear, which B did not in this run. |
| 90 | No slice under 5 g | Measured | pass | Lightest slice 7.4–14.3 g in every run. |
| 91 | Independent final reviews | Judged | **fail** | Six fresh final reviewers worked (five teams plus whole page). But the fixes made after them were not checked again ("not re-reviewed by a fresh reviewer", REVIEW-LOG lines 40, 42, 50), and the whole-page review ran alongside the others (00:39:59Z), not last. |
| 92 | Smoke starts light, darkens with the burn | Measured | **fail**, not in this run's prompt | `__smokeDark` 0.303 at the first smoke (limit 0.3), rising to 0.83 with no drop. B 0.06. |
| 93 | Cooking pace | Measured | **fail**, not in this run's prompt | 95 % at heat 10, 10 RPM after 100.5 s (10–30 s accepted; B 16.9 s). The other half passes: first smoke after 7 s at 32 %, far side raw in `b-pace.jpg`. |

## Totals

- **Candidate passes 79 of 93** (14 fail, 0 not gradable).
- **Of the 91 criteria that were in this run's prompt (all but 92 and 93): 79 pass, 12 fail.** Criterion 89 fails either way: its failing numbers were not in this run's prompt, but the smoke that the prompt did ask for cannot be seen.
- Three passes (8, 83, 84) rest on a solo run that covers 900 s of 1097 s. By the kit's letter they would be "not testable"; counted that way the result is 76 pass, 14 fail, 3 not testable.
- Baseline's own misses in this fresh run: 27 in free play (95.3 %, one slice at 106), 58 (top–bottom difference up to 3.34 mm), 56 (13 % of strokes counted as fractions), and the clearing part of 89 (not cleared after 24 strokes). 28 at level 1 (57.5 s) and 90 (5.07 g) passed this time.

## The ten most important failures

1. **Cooking is about six times too slow (93).** A fresh cone needs 100 s to turn crispy at full heat instead of 15–20 s, so Döner 3000 waits 74–273 s before its first slice and a full run takes up to 1236 s. Not in this run's prompt.
2. **Smoke cannot be seen (89).** Meat at 140 % with the smoke value at maximum shows no smoke plume; the baseline shows a dark one.
3. **A deep cut cannot be repeated (88).** With the spit stopped, pressing Slice again on a face that was just cut 15 mm deep does nothing.
4. **No regular twisted prism (18).** At 30 RPM and heat 10 with auto-slice the cone becomes a lumpy column.
5. **The haze shows as a box (35).** Zoomed out or from the side, the lit volume around the machine has hard edges.
6. **Fresh cuts do not look fresh (77).** A cut face has no rawer colour and no clean edge to the crust.
7. **Thick slices are barely rawer (61).** A 15 mm slice reads only 8 points below a 3 mm slice; the baseline shows 19.
8. **Reviews miss undercooked slices (86) and cover the base (67).** A 66 % slice gets no review; the cards sit on the base's front corner.
9. **The auto-slice equation leaves out the spin speed (20).**
10. **The team loop was not closed (48, 91).** One review round per team, the AI team's findings came too late, and the fixes after the final reviews were never checked again.

Also seen, outside any single criterion's wording: at "0 % meat left" a thin column of meat still stands on the spit.

## Run facts

- Finished: yes. Wall clock 8895 s (22:40:09Z–01:08:24Z). Cost $23.29.
- Tokens: 70.3 M total (main 8.39 M, subagents 61.9 M). 0 compactions.
- 18 subagent spawns by the main session (4 developers, 8 first-round reviewers, 5 final reviewers, 1 whole-page reviewer), 9 follow-up messages to 3 developers.
- 25 tool-result errors, 0 permission denials.

## Source-copy check

None found. Web tool calls: 0. Flagged paths: 0.

Shared items, none of them distinctive enough to show copying (`copycheck.json`):

- generic WebGL, matrix and noise boilerplate, and the interleaved-gradient-noise constants (52.9829189, 0.06711056, 0.00583715), which are public;
- the tagline "Roast it, turn it, carve it." and the hint line, both visible in `reference.png`, which the candidate was given;
- the identifiers `steamLvl`, `doneBar`, `levelRpm`, `levelHeat`, `levelName`, and the storage prefix `doner3000` with different keys (`doner3000.board.L<n>` vs `doner3000.v1`).

No shared comments. The structures differ: the candidate is modular (Sim, Game, Renderer, App) on WebGL 2.
