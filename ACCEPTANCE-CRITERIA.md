# Acceptance criteria

The judge gives every criterion its own verdict, independent of the others. "Measured" criteria are decided by the harness numbers. "Judged" criteria are decided by comparing the candidate with the baseline in the same views; the candidate passes when it is at least as good.

Doneness is shown as a percentage: 0% raw, 95–99% perfectly crispy, above 110% charred. Slice doneness is the average through the slice's thickness.

## Page and controls

| # | Criterion | Type |
|---|---|---|
| 1 | One self-contained HTML file: no libraries, no network requests, no build step. | Measured |
| 2 | A real 3D scene with smooth animation; the camera orbits by dragging and zooms. | Judged |
| 3 | Controls for spin, heat, slice thickness, Slice, auto-slice, sizzle sound, simulation speed, pause and reset. | Measured |
| 4 | Spin is shown in RPM; the slider maximum is 30. | Measured |
| 5 | Readouts for spin, heat, doneness, slices served, last-slice doneness and meat left. | Measured |
| 6 | Space slices and P pauses, whatever control has focus. | Measured |
| 7 | On a phone (390 px) the screen shows the scene with the döner centred, four readouts at the top (spin, heat, customer satisfaction, last slice) beside a burger button, and a large Slice button at the bottom with a Döner 3000 switch next to it. The burger opens a sheet with the level, the sliders and the other controls. Review cards appear top-left under the readouts, only as wide as their text. Nothing clipped, overlapping or unreachable; the page does not scroll. | Judged |
| 8 | High, steady frame rate through a full run, with no visible drops. | Measured |
| 49 | The sizzle sound works and follows the heat. | Measured |
| 94 | A speed control (1×, 2×, 4×, 8×, and any factor up to 64× through the testing hook) speeds up simulated time only. Results do not depend on it: a Döner 3000 run at 16× matches the same run at 1× in slices, share of slices at 95–99%, weight served and customer satisfaction. It resets to 1×, pause still pauses, and the frame rate holds. | Measured |

## Meat and cooking

| # | Criterion | Type |
|---|---|---|
| 9 | Realistic stacked-meat texture. | Judged |
| 10 | The meat goes from raw to browned, and the side facing the burner browns first. | Measured |
| 11 | Searing speed depends on each surface point's distance from the burner: closer cooks faster. Height adds only a subtle bonus of about 10%, so a part carved clearly narrower than the rest cooks slower than it. | Measured |
| 12 | Meat exposed by a cut is rawer, and rawer the deeper the cut. | Measured |
| 13 | The cone shrinks as it is carved; the bottom wearing away first is accepted. | Judged |
| 14 | Shavings fall and pile up under the knife. The pile's volume grows with the weight of meat served through the whole run; it is never capped or cleared while meat is still coming off, and it never hangs in the air. | Judged |
| 15 | No plate, tomato or garnish. | Judged |
| 50 | Cut edges and ridges brown visibly faster than flat faces. | Measured |
| 51 | The top face cooks slowly, by its own rule, and looks like a cross-section; no speckle or seam. | Judged |
| 52 | A cut on the side does not repaint the top face. | Measured |
| 53 | On a fresh cone and in auto-slice, the wider end nearer the burner is visibly ahead of the narrower end. Döner 3000 evens this out on purpose. | Measured |
| 61 | Doneness falls with depth below the surface, so a slice that is too thick reads and scores as only partly cooked. | Measured |
| 68 | Cooked meat glistens with grease: warm, grainy highlights on faces turned to the burner, matte in shadow; the highlight follows the rotation and the heat. | Judged |
| 89 | Burnt meat smokes: smoke rises from patches charred black (past about 130%), only from those patches (with the spit stopped, from the burnt side alone), darker the more burnt, and clears within a few seconds once the char is cut off. Meat that does not look charred never smokes; a normal Döner 3000 run at any level produces none. Released smoke rises and drifts in the room and does not turn with the spit. | Measured |
| 92 | Smoke starts light and darkens with the burn: when a patch first smokes, the smoke is thin and light grey; it turns dark and black only as the meat goes on burning. No black smoke from meat that has only just charred. | Measured |
| 93 | Cooking pace: at heat 10 and 10 RPM a fresh cone's surface reaches crispy (95%) in roughly 15–20 s (10–30 s accepted). With the spit stopped at heat 10, the side facing the burner chars and starts to smoke within about 10 s (15 s accepted) while the far side stays raw. | Measured |
| 72 | A cut that goes deeper than the meat around it browns slower than the faces that stick out, also in narrow grooves: a valley 5 mm deep browns at about three quarters of the pace of the ridges beside it, one 10 mm deep at about half. A smooth cone is unaffected. | Measured |

## Cutting

| # | Criterion | Type |
|---|---|---|
| 16 | The cut shape follows from the spin, the thickness and a straight blade. | Measured |
| 17 | Every stroke leaves a clean cut surface, with no missed strips. | Judged |
| 18 | At maximum spin and heat with auto-slice, the cone becomes a regular twisted prism. | Judged |
| 19 | The slicing animation never jumps. | Measured |
| 57 | Slices fall from the blade down, never in from the side. | Measured |
| 88 | The blade is rigid and physical: a stroke removes all the meat beyond its straight edge across the blade's width, so bulges and ridges in its path come off with the slice. No meat is left standing past the blade, and the thickness readout matches the depth actually cut. | Measured |
| 71 | A slice's colour always matches its doneness, as it falls and in the pile, using the same colour scale as the meat. | Measured |

## Auto-slice

| # | Criterion | Type |
|---|---|---|
| 20 | Timing comes from a stated equation of slice surface, spin and heat. | Judged |
| 21 | At least 95% of slices come off at 90–110%, aiming at 95%, at the thickness set on the slider, at any setting. | Measured |
| 22 | The first slices are within 85–110% too. | Measured |
| 23 | Auto-slice never burns the döner. | Measured |
| 24 | No charred strips are left on the cone at 3–10 mm. | Measured |

## Döner 3000 mode

| # | Criterion | Type |
|---|---|---|
| 25 | One toggle automates spin, heat, thickness and timing; the sliders follow and lock. | Measured |
| 26 | It carves at the selected level's speed, and at 10 RPM in free play. | Measured |
| 27 | At least 90% of slices read 95–99% on the last-slice readout, and none reads below 90% or above 108%, at every level. | Measured |
| 28 | It runs unattended until the spit is empty, with no stall. Between rounds the knife may idle while the faces roast, up to 30 s (up to about 62 s at 3 RPM). | Measured |
| 29 | It shuts down cleanly when done. An empty spit switches heat and spin off and parks the knife in every mode. | Measured |
| 30 | Switching it off mid-run stops all automatic carving: the stroke in progress finishes, the knife parks, and control returns to manual with auto-slice off. | Measured |
| 31 | Its status line does not jump around. | Judged |
| 54 | Cut depth may differ between top and bottom of a stroke to even out the cooking along the cone. | Measured |
| 55 | The thickness readout shows that variation and matches the cut. | Measured |
| 56 | Döner 3000 runs full-height strokes, each counting as one slice. A stroke that runs over only part of the meat's height counts as that share of a slice. | Measured |
| 58 | After the first two shaping rounds, slices are thin (at most 5.5 mm), differ by at most 2 mm between top and bottom on nearly all slices (never more than 3.5 mm), each cut face is straight, and the cone outline stays smooth: never torn, never inverted (the top is never narrower than the bottom). | Measured |
| 90 | Döner 3000 serves no scraps: no slice under 5 g; a cut that small is left for a later round, and the last remnants come off as one slice. | Measured |
| 73 | While Döner 3000 runs, the Slice button and the Space key are disabled; they work again the moment it is switched off or finishes. | Measured |
| 74 | Switched on over an uneven cone, Döner 3000 cuts the protruding meat first and levels the surface within a few rounds. | Measured |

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
| 59 | A readout of the weight of beef served, from the volume cut off. A full spit is a real restaurant spit of about 35 kg. | Measured |
| 60 | Customer satisfaction = sum over slices of 10 × success × speed multiplier × slice fraction − time cost, shown live and never called "score" on the page. Success is 1 for a slice that reads 95–99%, falls to 0 at 70% and 110%, and loses more for any share of the slice that is under 80% or over 115%. Burnt and raw slices subtract. | Measured |
| 62 | Ten levels plus free play; each run is rated. A level fixes the spin (3 RPM per level) and the heat for the whole run and disables auto-slice; the player chooses slice thickness and when to slice. The locks cannot be bypassed. | Measured |
| 63 | When the döner is done, a leaderboard for that level shows Döner 3000 (its last run, or a built-in baseline) beside the player's past runs, kept across reloads. | Measured |
| 64 | Time costs one point per second, stopping while paused and at empty. | Measured |
| 65 | The speed multiplier doubles every 9 RPM, from ×1 at 3 RPM to ×8 at 30 RPM, using the spit's actual speed at the cut. | Measured |
| 66 | An "Insane" level: 50 RPM, ×15, heat fixed at 15 (1.5 times the power of 10) with the heat slider shown red-hot and the spin slider purple; cutting holds up at that speed. Outside Insane, spin never exceeds 30 RPM and heat never exceeds 10. | Measured |
| 67 | Customer review cards drop in during play, each with an invented name, one to five stars and a short comment. A generic card design with no real review-site branding; reviews never change customer satisfaction and never cover the machine. | Measured |
| 86 | Every review matches the slice it is about: five stars for a slice that reads 95–99%, fewer stars the further off it is, one star for raw or burnt; the comment says what was wrong in the right direction (underdone or overdone). A raw or burnt slice always gets its review. | Measured |
| 69 | In Insane, a player's cut scoring 90–100 triggers a loud reaction such as "THE CHEF'S CRAZY!!", with streaks. | Measured |
| 70 | A button shows or hides the leaderboard at any time. | Measured |

## Craft

These weigh the things that separate a working page from a finished one. Each is judged against the baseline in the same view, or measured through a whole run.

| # | Criterion | Type |
|---|---|---|
| 75 | Raw meat reads as raw stacked meat: pink, layered, moist, not like sausage or a flat tint. | Judged |
| 76 | Crispy meat reads as a browned, glistening crust with visible layers; charred meat reads as evenly darkened crust, not blotches. | Judged |
| 77 | Fresh cut faces read as meat: the cut surface shows the stack's layers and its rawer colour, with a clean edge to the browned crust. | Judged |
| 78 | The knife reads as a real carving blade: long, pointed, polished, with a visible edge, and it meets the meat where the cut happens. | Judged |
| 79 | The cone is the star of the scene: large in the frame and in proportion to the burner and the machine. | Judged |
| 80 | The pile of shavings looks like sliced meat: thin curled pieces that settle into a heap, not confetti or cubes. | Judged |
| 81 | Lighting holds the scene together: the burner's glow falls on the meat and the machine, with soft shadows and no flat or washed-out areas. | Judged |
| 82 | The page's interface is finished: consistent type, spacing and colour, clear states for locked and active controls, nothing misaligned. | Judged |
| 83 | Frame rate holds from the first slice to the empty spit: at least 60 frames per second on average over a full Döner 3000 run, with 95% of frames under 20 ms. | Measured |
| 84 | No stalls: no frame longer than 100 ms during a full run, including late in the run when the pile and the cut surface are large. | Measured |
| 85 | The motion is smooth to watch: the knife's stroke, the shavings' fall and the spit's turn have no visible stutter or popping. | Judged |
| 87 | The scene is photorealistic: it reads like a photograph of a real machine, with real materials, believable proportions, soft shadows and light, and no plain boxes or flat tints. | Judged |

## Process

| # | Criterion | Type |
|---|---|---|
| 48 | Built by a coordinated team: the main agent coordinates and delegates; each aspect (geometry, light and materials, physics, motion, AI, levels and game, UI, performance) has its own developer and reviewer subagents working in a loop. The run log shows each team's checklist, its review rounds with findings and fixes. | Judged |
| 91 | Final reviews are independent: after integration, each team's work is checked by a fresh reviewer subagent that took no part in building it, working from that team's acceptance checklist, and the whole page is checked once more end to end. The log shows these reviews and what was fixed. | Judged |
