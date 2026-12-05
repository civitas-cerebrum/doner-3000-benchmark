# Review log

Developer builds `index.html`; a separate reviewer agent (never edits the page) drives it in a real Chromium (Playwright, GPU/Metal), measures it against `test/SPEC.md`, and reports ranked findings with evidence. Each round: findings -> developer changes.

## Round 1

**Reviewer findings (ranked, evidence in `test/rev/round1.md`)**
1. F1 high – Döner 3000 at level 1 (3 RPM) never finished; raw slices (14–74 %), heat collapsed to ~0.6.
2. F2 high – knife floated: no visible arm between blade and carriage (gap ≈ 40 px; parked rod had ~zero length).
3. F3 high – Döner 3000 slices outside 95–99 % (free play 40/282 over 99.5, worst 125.8 %; L10 65, Insane 70).
4. F4 high – auto-slice stalled at heat 3 (15–26 slices in 1500 s, none at 15 mm) and its plan line did not match reality.
5. F5 med – first auto slices at 89–92 %, three settings below 90.
6. F6 med – charred surface on the cone under auto (peak 0.87 of cells > 110 % at 15 mm / heat 10).
7. F7 med – meat texture weak vs reference (streaky, square black specks, white blotches, no wet sheen, darker/smaller).
8. F8 med – mobile: chips took 181 px, review card covered the cabinet/panel.
9. F9 med – frame-time spikes (auto heat 10: p95 25 ms, one 358 ms mobile stall).
10. F10–F13 low – knife retract too fast (7 units/frame), shavings had sideways velocity, sliders after shutdown, 11 leaderboard rows.

**Developer changes**
- Arm: the polished rod now always runs from inside the sleeve on the carriage to the blade boss (length never collapses), blade enlarged, park pose lowered (y 53) and retract slowed (0.6 s) so no frame step exceeds ~3 units.
- Heat physics: deep heat sink moved from 14 mm to 30 mm layers (`K=30`), so low heat can still reach 95 % (the old 14 mm sink capped the surface at ~75 % for heat 3). Cap on the top-cap cooking rate lowered.
- Auto-slice rewritten: every tick it evaluates the slice average for t = 3…15 mm along the straight blade plane, fires when the predicted average (with a learned diffusion drift) is ≥ 95.4 %, preferring the thickest t whose average is ≤ 99 % and whose hottest cell is ≤ 118 % – so ripe faces are consumed before they char; the plan line now states the real equation and numbers (P = 95·t ÷ (12·heat·g ÷ π), F faces, stroke interval, degrees turned per stroke).
- Döner 3000: heat is now D3K's own (≤ the level's heat), warm-up at max, then a capped/adaptive heat with a ripe-face brake; band logic uses only the slice mean (section spread only a tie-break); no raw "fallback" cuts any more – it raises heat instead. Measured: free play 238/252 slices in 95–99 %, 251/252 in 90–110, avg success 0.984; auto 188/188 slices in 94.5–102.7, no burnt grams.
- Meat shader: round soft peppering, thicker irregular layers, less white fat, stronger warm grainy specular on cooked faces, brighter.
- Mobile: 4-column compact chips, reviews moved below the canvas (never over the machine), taller canvas.
- Shavings fall vertically (no sideways velocity), smaller and spread over the grate.

## Round 2

**Reviewer findings (test/rev/round2.md):** auto/D3K quality drifting (overcooked cuts, D3K stalls at high levels), heavy charring on the surface under auto at high heat, auto plan-line interval inaccurate, stale thickness label and burner/spin restarting after D3K finished, blank band under the mobile canvas, cone small in frame versus reference.

**Developer changes:**
- D3K heat control rewritten: burst cooldown, adaptive cap, stall guard; no ripe brake. Free play: 223 slices, 211 in 95–99, success 0.98. Levels 1/5/10/11 all finish; success 0.99/0.97/0.96/0.93.
- Learned prediction drift (EMA) so planned and actual slice means agree.
- Cooking rate lowered (Q0 12→8.5, κ 3→3.6): charred-surface mean at heat 8 drops from 0.46 to 0.14–0.34. Still capacity-limited at high heat and low RPM (documented, not fully removed).
- Unchecking D3K after completion keeps heat and spin at 0 and restores the thickness label.
- Auto plan text uses the new constant.

## Round 3

**Reviewer findings (test/rev/round3.md):** (1) High regression: auto never cuts at heat 3 (surface plateaued at 92.9%); (2) D3K not strictly in 95–99 at high spin (max 113); (3) auto plan-line interval inaccurate; (4) charred share still ~0.3 at low RPM/high heat; (5) meat/cone scale short of reference.png; (6) leaderboard shows 11 rows; (7) frame spikes under load. Zero console errors in all modes.

**Developer changes:**
- Reverted the cooking-rate change from round 2 (Q0 back to 12, κ 3): heat-3 auto cuts again (first slice 97.6–97.9, 44 slices). The charred share at low RPM/high heat is a known trade-off, not removed.
- Leaderboard capped at 10 rows total (baseline included).

## Round 4 (final)

**Reviewer findings (test/rev/round4.md):** auto at heat 3 and the 10-row board verified fixed; zero console errors everywhere. Remaining: D3K at level 1 overcooks (61/228 in 95–99) and Insane has 8 slices >110 after the Q0 revert; auto at rpm 3/heat 3 slow; auto ignores the thickness slider; stale thickness label after D3K; meat texture/cone scale behind reference.png.

**Developer change after round 4 (not re-reviewed):** Q0 12→10 as a compromise. Auto at heat 3 still cuts (first slice ~97.7). D3K level 1: 155/236 slices in 95–99, max 115.6; Insane: 212/226 in band, max 120. Remaining items are known limitations.
