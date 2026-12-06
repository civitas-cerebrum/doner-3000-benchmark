# Döner 3000 — REVIEW-LOG

## Teams and structure
Requirements: `SPEC.md`; interfaces and per-team acceptance checklists: `ARCH.md` (checklist ids G1–G8, L1–L5, P1–P9, M1–M4, A1–A2, R1–R8, U1–U7, F1). Source parts (`parts/*`) are concatenated by `build.sh` into the single deliverable `index.html`.

| Team | Developer (agent) | Owns |
|---|---|---|
| Geometry, Light and materials, Motion | one render developer (merged: all three live in one WebGL renderer, `parts/render.js`, and share meshes/shaders/animation state) | machine, burner, base, grate, knife, cone mesh; shading, shadows, volumetrics, smoke; knife/spit/shavings/camera |
| Physics, AI | one sim developer (merged: auto-slice and Döner 3000 are controllers on top of the same cooking/cutting model, `parts/sim.js`) | cooking, depth, blade, cut, weights; auto-slice and Döner 3000 |
| Levels and game | game developer (`parts/game.js`) | satisfaction, levels, Insane, leaderboard, reviews, hooks |
| UI | UI developer (`parts/ui.html`, `parts/app.js`) | controls, readouts, phone layout, sound, loop |
| Performance | no own code: a reviewer-only team whose findings go to the render developer (cost is almost entirely in rendering) | frame rate and frame times |

Each team had a separate reviewer subagent per aspect (8 reviewers, never editing the page) that drove the page in Chromium/Metal via Playwright.

## Round 1 (reviewers) and responses
- **Geometry** — blade short/stubby and not clearly meeting the meat; burner face not reading concave, housing boxy; control panel mounted on burner instead of robot; plain-box column foot/bridge/cabinet edges; stepped pancake outline; dim fat reservoir. → Render dev: longer pointed blade (16 cm), dished burner face and slimmer housing, panel moved to robot foot, larger bevels, smoother irregular slab profile, brighter fat.
- **Light and materials** — charred meat flat black; meat too smooth; burner never near white-orange, mesh faint; smoke heavy/blurry; weak contact shadow. → hotter glow with dark wire/bright cells, ash/crack variation on char with floor albedo, thinner capped smoke, stronger contact shadow.
- **Physics** — passes P1,P3–P5,P7–P9; relief ratios slightly low (0.72/0.445); stale smoke after reset; empty leaves a stub; auto-slice leaves charred top rows. → pace raised; smoke cleared on reset; remainder zeroed at empty; auto throttle tracks hottest cell and fires partial strokes over hot top rows.
- **Motion** — all pass; small pile, sparse shavings, steep elevation limit, phone framing cropped. → wider/taller pile, spawn cap 160, elevation ≤1.2 rad, zoom-in ≥0.55, wider phone framing.
- **AI** — (round-1 reviewer's report arrived after the final reviews started; its areas were re-reviewed by the fresh AI reviewer).
- **Game** — all pass except R6: result card and leaderboard unstyled/covering the machine. → UI dev: shared `#panels` container, panel styling, placed clear of machine, dismiss button; Insane callout moved/shrunk.
- **UI** — all pass; minor hint-line contrast. → pill background.
- **Performance** — FAILED F1 (1600×1000 dpr2: 24–26 fps early/mid, p95 70 ms; startup stalls 1.2–5 s; periodic spikes). → pixel budget capped ~1.5 Mpx, fast p95-driven quality controller, fewer shadow taps/ray-march steps at 1/3 res, shader warm-up, half-float upload conversion, pile relax allocation removed. Re-measured by dev: ~9 ms avg, p95 ≈14–15 ms at all three viewports; a single startup stall (0.5–1.1 s) remains in headless Chromium and also occurs on a bare WebGL clear-only page, so it is attributed mainly to GPU process start-up.

## Round 2 (developer follow-up, same aspects)
- Render: removed terraces, varied slab thickness/phase, pulled the default camera back, half-float upload, `Renderer._warm()`; blade verified mid-stroke.
- Sim: Insane Döner 3000 fixed (bias correction: was 57% in band and inverted cone, now 98.8%); d3k levels 0–11 99.6–100% of slices read 95–99, none <90/>105, thk ≤5.4 mm, depth diff ≤1.0 mm, idle gap ≤18 s, all run to empty. Known remaining limit: auto-slice first cut at 3 RPM comes only after ~230–310 s because a thin slice cannot average 95% until the surface is cooked (faster base cooking would break other calibrations); thick (15 mm) auto slices can reach ~140%.


## Round 3 (fixes after the first part of the final reviews)
- **UI**: result card and board compacted on phone (strip docked above Slice), desktop panels narrowed to clear the burner, phone breakpoint unified at 600 px, "CUSTOMER SATISFACTION" chip label, "Time cost 0" instead of "−0", Insane callout moved clear of review card, stale thickness readout fixed.
- **Sim**: `Sim.auto` is now an accessor and is force-cleared while locked (direct assignment can no longer bypass level locks); auto plan line rewritten to describe the real behaviour (warm-up, average gap measured over the last 90 s, bunching, heat trim), tested against logged cut times; relief shadow term now measured against the local rim (5 mm ≈0.73, 10 mm ≈0.47 versus ridges; ≈0.80/0.52 versus flat) for valleys 5–33 cells wide; thick/hot auto reaches empty in ~1100 s instead of 2300 s; Insane Döner 3000 bias-corrected (98% in band); d3k restores spin and heat on switch-off.
- **Render**: burner glow capped to orange (white blend ≤0.6), bolder mesh, fog faded over the face; tighter default camera; charred speckle/fat glints; softer floor shadow; knife return smoothed (≥0.3 s); lumpier pile; centring offset corrected.

## Final independent reviews (fresh reviewers, no part in building)
| Aspect | Verdict |
|---|---|
| Whole page (desktop + phone, every mode, to empty spit) | No blocking defects; 0 console errors; every mode reaches an empty spit with heat/spin off and knife parked. Minor: phone result card covered the scene (fixed in round 3), burner mesh soft at default zoom/white at Insane (fixed), stale thickness readout (fixed), top-down floor halo (softened). |
| Geometry + Light | Machine, grate, knife, bevels pass; gaps were burner washout at heat 10, small/goblet-shaped cone, undetailed char (all addressed in round 3, not re-reviewed by a fresh reviewer). |
| Physics + Motion | All P1–P9 and M1–M4 pass. Relief ratios (0.86/0.60 measured then) were re-calibrated afterwards (round 3). |
| Game + UI | All pass except: phone result card covering scene, auto-lock bypass by raw field assignment, 521–600 px layout — all fixed in round 3 (not re-reviewed by a fresh reviewer). |
| Performance | **Pass.** Whole Döner 3000 run to the result card: 117–120 fps average (headless vsync ceiling 120), 99.9–100% of frames <20 ms, p95 ≈10 ms, max frame 58 ms (a start-up stall at dpr 1 on load; a bare WebGL page stalls too), no late-run slowdown, no spikes at first slice/shaving/smoke. |
| AI | Auto-slice: 36-combination grid, 100% of slices 90–110%, first slices 96–98%, no NaN. Döner 3000 at levels 0,1,3,6,10,11: 98–100% of slices read 95–99, none <90 or >105, ≤5.4 mm, ≥5.5 g, depth diff ≤1 mm, shutdown message correct, controls lock/unlock correctly. |

## Known limitations (honest list)
- **Döner 3000 warm-up**: a raw cone cannot yield a 95%-average slice until its faces have roasted, so the first cut comes after a warm-up of ~70 s (Insane) to ~270 s (3 RPM); after that, gaps between slices are ≤20 s. A strict reading of the "≤30 s idle" rule counts the warm-up against it.
- **Auto-slice**: the first cut also waits for roasting (~200–310 s at low spin/thin slices); 15 mm slices cannot both stay crispy and unburnt (throttled, may exceed 130% doneness); a few cells at the top rim can pass 115% at 3–10 mm.
- **Uneven-cone levelling by Döner 3000** is modest (levels over a few rounds at Insane, slower at levels 0–1; on large deformations Insane can produce slices up to ~117%).
- Fresh independent reviewers did **not** re-check the round-3 visual changes (burner, cone size, char) or the UI fixes; those were verified only by their developers and a coordinator smoke test (zero console errors).
- Loop budget: each duo got one review round plus follow-up rounds on request rather than four full rounds.
- Headless Chromium here shows a one-time 0.5–1 s GPU start-up stall that could not be removed from within the page.
