# REVIEW-LOG — Döner 3000

Coordinator: pi. Single deliverable `index.html` (assembled by `build.sh` from `src/`).
Interface contract: `CONTRACT.md`.

## Teams and acceptance checklists

Teams formed (with reasons):
1. **Engine & Scene** — geometry, light & materials, camera. (Geometry + Light + Motion-rendering merged: one renderer author owns all GL code.)
2. **Sim & Motion** — physics (cooking, doneness, cut, weights) + motion of spit/knife/shavings. (Physics + Motion merged: the cut engine and the stroke/spit motion are one state machine.)
3. **AI & Game** — auto-slice, Döner 3000 controller, levels, satisfaction, reviews, leaderboard, callouts.
4. **UI & Sound & Phone** — controls, readouts, keyboard, sound, phone layout, test-hook DOM side.
5. **Performance** — cross-cutting property of the assembled page; owned by the coordinator + final independent reviewers (no authorable part of its own).

### Engine & Scene checklist (E)
- E1 Page is one self-contained file, raw WebGL2, zero network requests, opens from disk.
- E2 Meat cone: tall, wider at top, on vertical spit, round base plate; ~as tall as burner; large in frame; nothing on top.
- E3 Layered meat texture, greasy sheen: warm grainy highlights burner-side, matte in shadow; sheen follows rotation+heat.
- E4 Burner: tall black unit beside cone, concave face, fine diamond mesh dark→orange→near-white with heat; no bars/rivets/knobs.
- E5 Robot: black brushed + polished steel; column, lead screw, motor, mounts, guides; nothing floats; real reflective carving blade on arm travelling a column into the meat; attached in every pose, no jumps; small control panel attached.
- E6 Base cabinet + drain grate: perforated plate, real see-through holes, visible thickness; fat reservoir visible through holes; no side drawer.
- E7 Dark background with depth (gradient + contact shadow), soft shadows, light fall-off, warm bounce from burner.
- E8 Burner glow + steam truly volumetric (ray-marched, occluded by meat), not flat planes.
- E9 Bevels/rounds on real parts; nothing reads as plain box or flat tint.
- E10 Side-by-side with reference.png: layout (top chips, right sidebar, review card, hint line) and convincingness ≥ reference.

### Sim & Motion checklist (P)
- P1 Per-point doneness 0–160%; words Raw/Golden/Cispy/Charred.
- P2 Only burner-facing side cooks; browning follows rotation.
- P3 Distance falloff: heat 7, 20 s → wide end one doneness word ahead of narrow; height bonus ≈10%.
- P4 Relief: ridges faster; valley 5 mm → 0.75×, 10 mm → 0.5× pace.
- P5 Depth falloff: cut meat rawer, rawer deeper; slice doneness = mean through thickness.
- P6 Top face: own slow rule, calm cross-section + golden rim, no speckle/seam; side cuts never repaint it.
- P7 Cut: rigid straight edge removes all meat beyond across full width; ridges come off; blade never through meat; clean face, no missed strips; twisted prism at high spin+heat+auto; shrinks to empty keeping height; empty → heat+spin off + knife parked in every mode.
- P8 Shavings peel at blade, fall straight into pile on grate; colour = source doneness, same ramp, fixed in pile.
- P9 Smoke only from charred patches (>130%) with real area; dark brown ≠ smoke; stray cells ≠ smoke; Döner 3000 runs never smoke; stopped spit → burnt side only; darker with char; room-space drift (spiral trail); clears in seconds when char cut; `__smoke`/`__smokeDark` 0–1.
- P10 Slice weight from cut volume; one record per slice with thicknessTop/Bottom.
- P11 Knife stroke descends smoothly, never jumps, always attached; spit speed = RPM; camera orbit/zoom within limits.

### AI & Game checklist (G)
- G1 Auto-slice: timing from stated equation (surface rate, RPM, heat); plan line under toggle; ≥95% slices 90–110% at any thickness/spin/heat incl. first; never burns; no char strips at 3–10 mm; free play only; no non-finite numbers at any setting.
- G2 Döner 3000: owns spin/heat/thk/timing; sliders follow + locked; ≥90% of slices read 95–99%, none <90 or >105 at every level; spin = level's (10 in free play); thk ≤ 5.5 mm; no slice < 5 g served (deferred); thickness readout "5.0 → 3.0 mm", top/bottom diff ≤ 2 mm; straight faces, smooth outline, never inverted; levels uneven cones within a few rounds; unattended until empty, no stalls; idle ≤30 s (60 s at 3 RPM); clean shutdown message; Slice/Space disabled while on; off mid-run: stroke finishes, park, auto off, unlock, heat restored; status line ≤1 change/s.
- G3 Levels: free play unlocked, unrecorded; 1–10 spin = 3×level, heat 6→10; locks enforced in the sim (script-set values cannot bypass).
- G4 Insane: 50 RPM, ×15, heat 15 = 1.5× power of 10; red/purple slider glows; callout pool ≥10 for cut score 90–100 with streak; outside Insane rpm ≤30 and heat ≤10 immediately after too; no >×8 cut outside Insane.
- G5 Satisfaction = Σ 10×success×multiplier×fraction − 1/s; never <0; formula stated on page; time cost only while running; stops at empty.
- G6 Leaderboard: result card at empty (points, time cost, satisfaction, 95–99% share); top-10/level in localStorage; Döner 3000 entry = last completed run at level else baseline; survives storage unavailable; boardBtn toggles any time incl. mid-run without pausing.
- G7 Reviews: name, 1–5 stars from cook quality (5 at 95–99; raw/burnt always reviewed, fitting words); generic card; no satisfaction effect; never cover machine.
- G8 Hooks exact shapes; doneness in %, thickness in mm.

### UI & Sound & Phone checklist (U)
- U1 Exact control ids + ranges (rpm 0–30 step 0.5, heat 0–10, thk 3–15); level select values 0..11; phone `d3kQuick` mirrored with `d3k`.
- U2 Readout ids hRpm hHeat hDone hServed hGrams hScore hCrisp hLeft d3kInfo in a chip row over the scene.
- U3 Space slices, P pauses, whichever control has focus; Space on focused button/checkbox slices once and does not activate it.
- U4 Phone 390 px: scene fills screen, döner centred between rows while orbiting; top row = 4 readouts + burger `menuBtn`; bottom = big Slice + `d3kQuick`; `menu` sheet (level, sliders, toggles, pause, reset, remaining readouts) closes by button/outside tap/Escape, never covers Slice, no d3k repeat; reviews top-left under top row, one at a time, ≤70% width; nothing clipped; no scrolling.
- U5 Sizzle synthesised in code, louder with heat, off by default.
- U6 Finished interface: consistent type/spacing/colour; locked vs active states clear; formula on page; hint line.

### Performance checklist (F) — coordinator + final reviewer
- F1 ≥60 fps average over a full run (first slice → empty spit); 95% of frames < 20 ms; no frame > 100 ms; no stalls as pile/cut surface grow.

## Round log

### Team Engine & Scene
- (pending)

### Team Sim & Motion
- (pending)

### Team AI & Game
- (pending)

### Team UI & Sound & Phone
- (pending)

### Final independent reviews
- (pending)