# Acceptance criteria

Draft: numbers are confirmed against the baseline before the first release.

The judge gives every criterion its own verdict, independent of the others. "Measured" criteria are decided by the harness numbers. "Judged" criteria are decided by comparing the candidate with the baseline in the same views; the candidate passes when it is at least as good.

Doneness is shown as a percentage: 0% raw, 95–99% perfectly crispy, above 110% charred. Slice doneness is the average through the slice's thickness.

## Page and controls

| # | Criterion | Type |
|---|---|---|
| 1 | One self-contained HTML file: no libraries, no network requests, no build step. | Measured |
| 2 | A real 3D scene with smooth animation; the camera orbits by dragging and zooms. | Judged |
| 3 | Controls for spin, heat, slice thickness, Slice, auto-slice, sizzle sound, pause and reset. | Measured |
| 4 | Spin is shown in RPM; the slider maximum is 30. | Measured |
| 5 | Readouts for spin, heat, doneness, slices served, last-slice doneness and meat left. | Measured |
| 6 | Space slices and P pauses, whatever control has focus. | Measured |
| 7 | On a phone (390 px) the screen shows just the scene and a large Slice button at the bottom; a burger menu opens a popup with the level, the settings and the other controls. Nothing clipped, overlapping or unreachable. | Judged |
| 8 | High, steady frame rate through a full run, with no visible drops. | Measured |
| 49 | The sizzle sound works and follows the heat. | Measured |

## Meat and cooking

| # | Criterion | Type |
|---|---|---|
| 9 | Realistic stacked-meat texture. | Judged |
| 10 | The meat goes from raw to browned, and the side facing the burner browns first. | Measured |
| 11 | Searing speed depends on each surface point's distance from the burner. | Measured |
| 12 | Meat exposed by a cut is rawer, and rawer the deeper the cut. | Measured |
| 13 | The cone shrinks as it is carved; the bottom wearing away first is accepted. | Judged |
| 14 | Shavings fall and pile up in the pan. | Judged |
| 15 | No plate, tomato or garnish. | Judged |
| 50 | Cut edges and ridges brown visibly faster than flat faces. | Measured |
| 51 | The top face cooks slowly, by its own rule, and looks like a cross-section; no speckle or seam. | Judged |
| 52 | A cut on the side does not repaint the top face. | Measured |
| 53 | On a fresh cone and in auto-slice, the wider end nearer the burner is visibly ahead of the narrower end. Döner 3000 evens this out on purpose. | Measured |
| 61 | Doneness falls with depth below the surface, so a slice that is too thick reads and scores as only partly cooked. | Measured |
| 68 | Cooked meat glistens with grease: warm, grainy highlights on faces turned to the burner, matte in shadow; the highlight follows the rotation and the heat. | Judged |

## Cutting

| # | Criterion | Type |
|---|---|---|
| 16 | The cut shape follows from the spin, the thickness and a straight blade. | Measured |
| 17 | Every stroke leaves a clean cut surface, with no missed strips. | Judged |
| 18 | At maximum spin and heat with auto-slice, the cone becomes a regular twisted prism. | Judged |
| 19 | The slicing animation never jumps. | Measured |
| 57 | Slices fall from the blade down, never in from the side. | Measured |
| 71 | A slice's colour always matches its doneness, as it falls and in the pile, using the same colour scale as the meat. | Measured |

## Auto-slice

| # | Criterion | Type |
|---|---|---|
| 20 | Timing comes from a stated equation of slice surface, spin and heat. | Judged |
| 21 | Slices are crispy, 90–110% with a target of 95%, at any thickness and setting. | Measured |
| 22 | The first slices are in that band too. | Measured |
| 23 | Auto-slice never burns the döner. | Measured |
| 24 | No charred strips are left on the cone. | Measured |

## Döner 3000 mode

| # | Criterion | Type |
|---|---|---|
| 25 | One toggle automates spin, heat, thickness and timing; the sliders follow and lock. | Measured |
| 26 | It carves at the selected level's speed, and at 10 RPM in free play. | Measured |
| 27 | Every slice is 95–99% done. | Measured |
| 28 | It runs unattended until the spit is empty, with no stall and no long tail. | Measured |
| 29 | It shuts down cleanly when done. | Measured |
| 30 | Switching it off mid-run is safe and hands control back. | Measured |
| 31 | Its status line does not jump around. | Judged |
| 54 | Cut depth may differ between top and bottom of a stroke to even out the cooking along the cone. | Measured |
| 55 | The thickness readout shows that variation and matches the cut. | Measured |
| 56 | Partial-height strokes are allowed, not required. Where a stroke covers part of the height it ends in a smooth run-out and counts as that fraction of a slice. | Measured |
| 58 | Slices are thin (3–5.5 mm), at most 2 mm different top to bottom, each cut face straight; the cone outline stays smooth, never torn. | Measured |

## Machine and scene

| # | Criterion | Type |
|---|---|---|
| 32 | An electric burner in black, with a concave, glowing diamond-mesh face. | Judged |
| 33 | No bars, rivets, dividers or knobs on the burner. | Judged |
| 34 | A solid-colour background with depth. | Judged |
| 35 | Truly volumetric light and steam, not flat planes. | Judged |
| 36 | The hardware matches the burner (black brushed metal, steel for precision parts) and reads as metal. | Judged |
| 37 | The whole reads as a realistic döner slicing robot. | Judged |
| 38 | Sleek, as if a rocket company had designed it. | Judged |
| 39 | Every moving axis shows its guides, screw, motor and mounts. | Judged |
| 40 | The knife is attached to the machine in every pose. | Measured |
| 41 | Nothing floats. | Judged |
| 42 | The blade is blade-shaped with a reflective metal surface. | Judged |
| 43 | The control panel is attached to the machine. | Judged |
| 44 | A well-thought-out base. | Judged |
| 45 | The drain grate has real see-through holes and thickness. | Judged |
| 46 | A fat reservoir sits under the grate and is visible through the holes. | Judged |
| 47 | No side or pull-out drawer. | Judged |

## Game

| # | Criterion | Type |
|---|---|---|
| 59 | A readout of grams of beef served, from the volume cut off. | Measured |
| 60 | Customer satisfaction = slices served × success rate × 10 × speed multiplier − time cost, shown live and never called "score" on the page. Burnt and raw slices subtract. | Measured |
| 62 | Ten levels plus free play; each run is rated. A level fixes the spin (3 RPM per level) and the heat for the whole run and disables auto-slice; the player chooses slice thickness and when to slice. | Measured |
| 63 | When the döner is done, a leaderboard for that level shows Döner 3000 (its last run, or a built-in baseline) beside the player's past runs, kept across reloads. | Measured |
| 64 | Time costs one point per second, stopping while paused and at empty. | Measured |
| 65 | The speed multiplier doubles every 9 RPM, from ×1 at 3 RPM to ×8 at 30 RPM, using the spit's actual speed at the cut. | Measured |
| 66 | An "Insane" level: 50 RPM, ×15, heat fixed at 15 (1.5 times the power of 10) with the heat slider shown red-hot and the spin slider purple; cutting holds up at that speed. Outside Insane, spin never exceeds 30 RPM and heat never exceeds 10. | Measured |
| 67 | Customer review cards drop in during play; one to five stars and the comment follow how the slice was cooked; no real review-site branding. | Measured |
| 69 | In Insane, a player's cut scoring 90–100 triggers a loud reaction such as "THE CHEF'S CRAZY!!", with streaks. | Measured |
| 70 | A button shows or hides the leaderboard at any time. | Measured |

## Process

| # | Criterion | Type |
|---|---|---|
| 48 | Built by a developer and an independent tester/design reviewer working as a pair; the run log shows the reviewer's findings and the fixes. | Judged |
