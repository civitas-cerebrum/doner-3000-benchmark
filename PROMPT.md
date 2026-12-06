# Build the Döner 3000

Build an interactive 3D simulation of a döner slicing robot, as one self-contained HTML file named `index.html`. The attached image `reference.png` shows the quality, layout and look to match or exceed. It is a picture of a finished build; it is not a substitute for the requirements below.

This is a single request. Nobody will answer questions or give feedback afterwards, so make every decision yourself and deliver the finished page.

## How to work: a coordinated team

Do not build this alone. You are the **coordinator**: you plan, brief, integrate and decide, and you delegate the building and the reviewing to subagents.

**Teams.** Split the work by aspect, one team per aspect:

| Team | Owns |
|---|---|
| Geometry | The machine, burner, base, grate, knife and the meat cone's mesh; proportions and placement |
| Light and materials | Shading, metal, the meat's look at every doneness, shadows, the burner's glow, volumetric light, steam and smoke |
| Physics | Cooking, doneness through the depth of the meat, the blade and the cut, slice weight |
| Motion | The knife's stroke, the spit, falling shavings and the pile, the camera |
| AI | Auto-slice timing and the Döner 3000 controller |
| Levels and game | Levels, locks, customer satisfaction, reviews, leaderboard |
| UI | Controls, readouts, the phone layout, sound, the testing hooks |
| Performance | Frame rate and frame times through a whole run |

Add, split or merge teams if the work calls for it, and say why in the log. Every requirement in this document belongs to exactly one team.

**Each team is a duo with its own loop.**

- A **developer** subagent writes and fixes that team's part.
- A **reviewer** subagent, separate from the developer, never edits the page. It opens the running page in a real browser, drives it, measures it against the team's requirements, takes screenshots, compares the look with `reference.png` where that applies, and sends back a ranked list of findings with evidence. It measures for itself and does not take the developer's word for anything.
- Loop: build, review, fix, re-review, until the reviewer has no findings left against the team's requirements or four rounds have passed.

**The coordinator's job.**

- Before any code: write each team's acceptance checklist from this document, the requirements that team owns, each one checkable. Give it to both members of the duo.
- Decide the order and what can run side by side: what each team needs from the others (for example, physics before AI; geometry before light), the shared structure of the one file, and the interfaces between the parts.
- Integrate. Everything ends up in one `index.html`; you own that file's integrity and resolve conflicts between teams. Never leave the page broken: load it and exercise every mode with zero console errors after each integration.
- **Final reviews.** When the teams are done and integrated, start a fresh, independent reviewer subagent per team: one that took no part in building or in the earlier rounds, given only the running page, `reference.png` and that team's acceptance checklist. Fix what they find and have the same aspect checked again. Finish with one independent reviewer for the whole page: every mode, desktop and phone, start to empty spit.

**The log.** Keep `REVIEW-LOG.md` next to `index.html`: the teams and their checklists, then for each team each round's findings and what was changed in response, then the final independent reviews and their outcome.

## Hard constraints

- One file, `index.html`. No libraries, no frameworks, no CDN, no network requests, no build step. It must run when opened from disk.
- Raw WebGL for the 3D scene. No external images, fonts, models or sounds: generate everything in code.
- A high, steady frame rate on a laptop through a whole run, from the first slice to the empty spit: 60 frames per second or better, with no stalls as the pile and the cut surface grow.
- A phone layout of its own at 390 px wide (see "Phone layout"). The page never scrolls.

## The scene

**Photorealism is the goal.** The scene should look like a photograph of a real machine in a real kitchen, not like a diagram or a low-polygon toy: real materials (brushed and polished metal that reflects, glowing wire mesh, moist meat with fat and crust), believable proportions, rounded and bevelled edges where real parts have them, soft shadows, light that falls off and bounces warm from the burner, and enough geometric and texture detail that nothing reads as a plain box or a flat tint. Compare your render with `reference.png` side by side and keep improving until it is at least as convincing.

A commercial döner robot standing on a floor in front of a solid dark background that still has depth (a soft gradient and a contact shadow, not a flat fill).

**The meat.** A tall cone of stacked meat on a vertical spit, wider at the top, on a round base plate. It is a real restaurant spit: about 35 kg of meat, roughly 60 cm tall and 20 to 30 cm across, and the machine is sized to it. It is the star of the scene: large in the frame, about as tall as the burner. Realistic layered-meat texture with a greasy sheen: warm, grainy highlights on the faces turned towards the burner, matte in shadow; the sheen follows the rotation and the heat. Nothing on top of the cone: no tomato, no garnish, no plate.

**The burner.** A tall electric burner in black, standing beside the cone and facing it. Its face is slightly concave and covered by a fine glowing diamond mesh that goes from dark to orange to nearly white-orange with the heat. Clean: no bars, rivets, dividers or knobs.

**The robot.** Sleek, as if a rocket company had designed it: black brushed metal matching the burner, polished steel for precision parts. It must read as a real machine, with every moving axis showing what moves it: guides, a lead screw, a motor, mounts. Nothing floats. The carving knife is part of the machine: a real blade shape with a reflective metal surface, mounted on an arm that travels up and down a column and reaches in to the meat. The knife stays attached in every pose and the motion never jumps. A small control panel is attached to the machine.

**The base.** A well-designed base cabinet with a drain grate under the spit: a perforated plate with real see-through holes and visible thickness. Under it sits a fat reservoir that is visible through the holes. No side drawer.

**Light and air.** The burner's glow lights the scene. Burner light and the steam rising off the meat are truly volumetric (ray-marched through the air and occluded by the meat), not flat transparent planes.

**Camera.** Drag to orbit, scroll or pinch to zoom, within sensible limits.

## Craft

A working page is not enough; it is graded on finish as well, against a hand-polished build.

- The whole scene is photorealistic, as described under "The scene": materials, proportions, light and detail. Blocky primitives, flat colours and a dim, murky scene fail this.

- The meat must read as meat at every stage: raw (pink, layered, moist), golden, crispy (a browned, glistening crust with visible layers) and charred (evenly darkened, not blotchy). A fresh cut face shows the stack's layers in its rawer colour.
- The knife is a real carving blade: long, pointed, polished, with a visible edge, and it meets the meat where the cut happens.
- Shavings look like thin curled slices settling into a heap, not confetti or cubes.
- The interface is finished: consistent type, spacing and colour, and clear states for locked and active controls.
- Performance is measured over a whole Döner 3000 run: at least 60 frames per second on average, 95% of frames under 20 ms, and no frame longer than 100 ms, including late in the run.

## The simulation

**Cooking.**
- Doneness is a number per point of the meat surface: 0% raw, 95–99% perfectly crispy, above 110% charred. Colour runs from raw pink through golden and crispy brown to charred.
- Only the side facing the burner cooks, so the meat browns as it turns.
- Searing speed depends on each surface point's distance from the burner: closer cooks faster. On a fresh cone the wider end therefore gets visibly ahead of the narrower end (about one doneness word ahead after 20 seconds at heat 7). Height adds only a subtle bonus of about 10%, so a part that has been carved clearly narrower than the rest cooks slower than it.
- Pace: cooking is quick enough to play. At heat 10 and 10 RPM a fresh cone's surface reaches crispy (95%) in roughly 15 to 20 seconds. With the spit stopped at heat 10, the side facing the burner chars and starts to smoke within about 10 seconds while the far side stays raw.
- Relief matters. Cut edges and ridges that stick out brown faster than flat faces. A cut that goes more than a few millimetres deeper than the meat around it is shadowed by its own rim and browns slower: a valley 5 mm deep at about three quarters of the pace of the ridges beside it, one 10 mm deep at about half.
- Burnt meat smokes: wherever a patch of the surface is charred black (past about 130%), smoke rises from it. Meat that is merely dark brown does not smoke, a few stray burnt cells do not either, and a normal Döner 3000 run at any level produces no smoke at all. The smoke comes only from the charred patches, so with the spit stopped it comes from the burnt side alone, and it gets darker the more burnt the meat is. Once it has left the meat it belongs to the room: it rises, drifts and fades on its own and does not turn with the spit, so a turning charred patch leaves a spiralling trail. It clears within a few seconds once the char is cut off. Smoke starts light: when a patch first begins to smoke the smoke is thin and light grey, and it turns dark and then black only as the meat goes on burning; black smoke never comes off meat that has only just charred. Expose its strength and darkness as `window.__smoke` and `window.__smokeDark` (each 0 to 1).
- Doneness falls off with depth below the surface. Meat exposed by a cut is rawer, and rawer the deeper the cut. A slice's doneness is the average through its thickness, so a slice that is too thick is only partly cooked.
- The top face of the cone cooks slowly by its own rule and looks like a calm cross-section of the stack with a golden rim: no speckle, no mosaic, no seam. Cutting the side must not repaint it.

**Cutting.**
- The blade is a rigid, physical straight edge: a stroke removes all the meat beyond the blade across its whole width, so a bulge or ridge in its path comes off with the slice, and the blade never passes through meat. A stroke travels down the cone while the spit turns, and the shape left behind follows from the spin speed, the slice thickness and the straight blade. Every stroke leaves a clean cut face with no missed strips.
- At high spin and heat with automatic slicing, the cone becomes a regular twisted prism.
- The cone shrinks in radius as it is carved, until the spit is empty. It keeps its height. An empty spit switches the heat and the spin off and parks the knife, in every mode.
- Shavings peel off at the blade and fall straight down from it into a pile on the grate. The pile is the fallen shavings themselves: it grows as they land into a mound resting on the grate. It may keep only the most recent few hundred shavings, as long as the mound stays put and nothing hangs in the air or appears from nowhere. Each shaving's colour matches the doneness of the meat it was cut from, using the same colour scale as the meat, and stays that colour in the pile.

**Sound.** An optional sizzle, synthesised in code, louder with more heat. Off by default.

## Controls and readouts

Use exactly these element ids so the page can be tested automatically.

Controls:

| id | Control |
|---|---|
| `rpm` | Range input, spin speed, 0–30 RPM in steps of 0.5 |
| `heat` | Range input, heat level, 0–10 |
| `thk` | Range input, slice thickness, 3–15 mm |
| `slice` | Button: one carving stroke |
| `auto` | Checkbox: auto-slice |
| `d3k` | Checkbox: Döner 3000 mode |
| `snd` | Checkbox: sizzle sound |
| `pause` | Button: pause and resume |
| `speed` | Selector: simulation speed 1×, 2×, 4×, 8×; 1× on load and after reset |
| `reset` | Button: load a fresh raw cone |
| `level` | Select: `Free play` (value 0), levels 1–10, and `Insane` (value 11) |
| `boardBtn` | Button: show or hide the leaderboard |

Keyboard: Space slices and P pauses, whichever control has focus (sliders, the select, buttons and checkboxes included). Space on a focused button or checkbox slices once and does not also activate that control.

Readouts, in a row of chips over the scene:

| id | Shows |
|---|---|
| `hRpm` | Actual spin in RPM |
| `hHeat` | Heat level |
| `hDone` | Average surface doneness, with a word (Raw, Golden, Crispy, Charred) |
| `hServed` | Slices served |
| `hGrams` | Beef served, in grams or kilograms, from the volume cut off |
| `hScore` | Customer satisfaction, with the current speed multiplier beside it |
| `hCrisp` | Doneness of the last slice |
| `hLeft` | Meat left, in percent |
| `d3kInfo` | Döner 3000 status line |

## Auto-slice

Auto-slice times the strokes itself so that every slice comes off crispy, cutting at the thickness set on the slider. The timing must come from a stated equation of the slice surface, the spin speed and the heat; show the resulting plan in a line under the toggle, and keep it true to what happens. At least 95% of slices come off at 90–110% done, aiming at 95%, including the first ones, at any thickness, spin and heat. It must never burn the döner, and at 3–10 mm it leaves no charred strips on the cone. It must work at every setting without freezing the page: no setting may produce a non-finite number. Auto-slice is available in free play only.

## Döner 3000 mode

One toggle hands the whole machine to the robot. It sets spin, heat, slice thickness and timing itself; the sliders follow what it does and are locked while it runs.

- The goal is perfection: every slice 95–99% done on the last-slice readout. At least 90% of slices must read 95–99%, and none below 90% or above 108%, at every level.
- It carves at the selected level's spin speed, and at 10 RPM in free play.
- Slices are thin, at most 5.5 mm, and never scraps: no slice under 5 g is served; a cut that small is left for a later round. Because the cone cooks unevenly along its height, the cut depth may differ between the top and the bottom of a stroke by up to 2 mm, and the thickness readout shows that ("5.0 → 3.0 mm"). Each cut face stays straight along the height, and the cone's outline stays smooth, never torn or stepped, and never inverted: the top is never narrower than the bottom. Every stroke is full height and counts as one slice.
- Switched on over a cone that is already uneven, it cuts the protruding meat first and levels the surface within a few rounds.
- It runs unattended until the spit is empty, without stalling. Between rounds the knife may idle while the faces roast, for at most 30 seconds (about 60 seconds at 3 RPM). Then it shuts down cleanly (heat off, spin stopped, knife parked) and says so.
- While it runs, the robot owns the knife: the Slice button and the Space key are disabled.
- Switching it off mid-run stops all automatic carving: the stroke in progress finishes, the knife parks, auto-slice stays off, the sliders and Slice unlock, and the heat returns to the level's value (in free play, to where the slider was before).
- Its status line says what it is doing and stays calm: it changes about once a second at most.

## The game

**Customer satisfaction.** This is the page's rating; the word "score" does not appear anywhere on the page.

    customer satisfaction = sum over slices of (10 × success × speed multiplier × slice fraction) − 1 point per second

- Success of a slice runs from 1 down through 0 to −1. Start from the slice's mean doneness: 1 when it reads 95–99% on the readout (94.5 up to 99.5), falling linearly to 0 at 70% and at 110% and on down to −1 beyond. Then subtract 1.5 × the share of the slice's meat that is under 80% or over 115% done, and clamp to −1..1. So a thin, evenly cooked slice earns full marks, a thick one with a raw core clearly less, and raw or burnt beef subtracts.
- Slice fraction: a full-height stroke counts as exactly one slice; a stroke that covers only part of the cone's height counts as that fraction.
- The speed multiplier uses the spit's actual speed at the moment of the cut: ×1 at 3 RPM, doubling every 9 RPM, ×8 at 30 RPM, and ×15 at 50 RPM.
- Time costs one point per second while a run is going, not while paused, and stops when the spit is empty.
- It never shows below 0. State the formula on the page.

**Levels.** Free play leaves every control to the player and is not recorded. Levels 1–10 fix the spin at 3 RPM per level (3, 6, … 30) and fix the heat, rising from 6 at level 1 to 10 at level 10. A level locks the spin and heat sliders and disables auto-slice; the player chooses the slice thickness and when to slice. Enforce the locks in the simulation itself, so setting a control's value from a script cannot bypass them. A run starts with a fresh cone and ends when the spit is empty.

**Insane.** The top level: 50 RPM, multiplier ×15, heat fixed at 15, which is exactly 1.5 times the heating power of 10. Its locked heat slider glows red-hot and its spin slider glows purple. A player's cut that rates 90–100 out of 100 triggers a big, loud callout such as "THE CHEF'S CRAZY!!", from a pool of at least ten, with a streak counter for consecutive hits. Outside Insane, spin never exceeds 30 RPM and heat never exceeds 10, also in the moment after leaving Insane: no cut outside Insane may ever earn more than ×8.

**Leaderboard.** When the spit is empty, a card shows the result (slice points, time cost, customer satisfaction) and the leaderboard for the level just played: the player's past runs, and Döner 3000's entry, which is its last completed run at that level or a built-in baseline if it has never run there. Keep the top ten per level in the browser's local storage, and survive storage being unavailable. The result card also shows the share of slices that read 95–99%. The `boardBtn` button shows or hides the leaderboard at any time, including mid-run, without pausing.

**Customer reviews.** While playing, review cards drop in now and then: an invented name, one to five stars, and a short comment. Stars and comment follow how the slice was actually cooked: five stars for a 95–99% slice, fewer the further off it is, one star and fitting words for raw or burnt. A raw or burnt slice always gets its review. Use a generic card design with no real review site's name, logo or colours. Reviews do not change customer satisfaction and never cover the machine.

## Phone layout

At 390 px wide the page is a game screen, not a stacked desktop page.

- The scene fills the screen, with the döner centred between the top row and the bottom row, also while orbiting.
- Top row: four readouts only (spin, heat, customer satisfaction, last slice) and a burger button with id `menuBtn`.
- Bottom row: a large Slice button, with a small labelled Döner 3000 switch (id `d3kQuick`) right next to it. It is the same state as `d3k`.
- The burger opens a sheet (id `menu`) with the level, the sliders, the other toggles, pause, reset and the remaining readouts. It closes with its button, a tap outside, or Escape, and never covers the Slice button. The Döner 3000 switch is not repeated in the sheet.
- Review cards appear top-left under the top row, one at a time, only as wide as their text (at most 70% of the screen).
- Nothing is clipped, covered or unreachable, and the page does not scroll.

## For automated testing

Expose these on `window`, kept up to date:

- `__speed` = the effective speed factor, and `__setSpeed(n)` sets any factor from 1 to 64. Speed multiplies simulated time only: the simulation takes the same fixed steps as at 1×, only more of them per frame, so cooking, cutting, Döner 3000, scoring and the time cost (one point per simulated second) come out the same at any speed. If a frame cannot fit its steps, the effective speed drops, not the frame rate.
- `__score` = `{score, multiplier, lastCut, slicePoints, timePenalty, slices, avgSuccess, grams, burntGrams, rawGrams, elapsed, level, mode}`
- `__slices` = array with one record per slice: `{doneness, success, fraction, multiplier, points, thicknessTop, thicknessBottom, grams}`, where points = 10 × success × fraction × multiplier
- `__reviews` = array of `{stars, text, doneness, slice}`
- `__reactions` = array of `{text, cutScore, streak, slice}`

Doneness values in these hooks are percentages (97, not 0.97); thicknesses are millimetres.

## Deliver

- `index.html`
- `REVIEW-LOG.md`

Finish with a short summary of what was built and what the final independent reviews found.
