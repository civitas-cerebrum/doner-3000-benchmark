# Build the Döner 3000

Build an interactive 3D simulation of a döner slicing robot, as one self-contained HTML file named `index.html`. The attached image `reference.png` shows the quality, layout and look to match or exceed. It is a picture of a finished build; it is not a substitute for the requirements below.

This is a single request. Nobody will answer questions or give feedback afterwards, so make every decision yourself and deliver the finished page.

## How to work: a development pair

Work as a pair, not alone.

- **Developer**: writes and fixes the page.
- **Tester and design reviewer**: a separate agent that never edits the page. It opens the running page in a real browser, drives it, measures it against every requirement here, takes screenshots, judges the look against `reference.png`, and sends back a ranked list of findings with evidence.

Loop: the developer builds, the reviewer tests the running page, the developer fixes, the reviewer re-tests. Continue until the reviewer has no findings left against this document, or four full review rounds have passed. The reviewer measures for itself and does not take the developer's word for anything.

Keep a file `REVIEW-LOG.md` next to `index.html`: for each round, the reviewer's findings and what the developer changed in response.

Never leave the page in a broken state: load it and exercise every mode with zero console errors before each hand-over.

## Hard constraints

- One file, `index.html`. No libraries, no frameworks, no CDN, no network requests, no build step. It must run when opened from disk.
- Raw WebGL for the 3D scene. No external images, fonts, models or sounds: generate everything in code.
- A high, steady frame rate on a laptop through a whole run. No visible frame drops.
- Usable on a 390 px wide phone screen: the scene on top, controls below, nothing clipped or overlapping.

## The scene

A commercial döner robot standing on a floor in front of a solid dark background that still has depth (a soft gradient and a contact shadow, not a flat fill).

**The meat.** A tall cone of stacked meat on a vertical spit, wider at the top, on a round base plate. Realistic layered-meat texture with a greasy sheen: warm, grainy highlights on the faces turned towards the burner, matte in shadow; the sheen follows the rotation and the heat. Nothing on top of the cone: no tomato, no garnish, no plate.

**The burner.** A tall electric burner in black, standing beside the cone and facing it. Its face is slightly concave and covered by a fine glowing diamond mesh that goes from dark to orange to nearly white-orange with the heat. Clean: no bars, rivets, dividers or knobs.

**The robot.** Sleek, as if a rocket company had designed it: black brushed metal matching the burner, polished steel for precision parts. It must read as a real machine, with every moving axis showing what moves it: guides, a lead screw, a motor, mounts. Nothing floats. The carving knife is part of the machine: a real blade shape with a reflective metal surface, mounted on an arm that travels up and down a column and reaches in to the meat. The knife stays attached in every pose and the motion never jumps. A small control panel is attached to the machine.

**The base.** A well-designed base cabinet with a drain grate under the spit: a perforated plate with real see-through holes and visible thickness. Under it sits a fat reservoir that is visible through the holes. No side drawer.

**Light and air.** The burner's glow lights the scene. Burner light and the steam rising off the meat are truly volumetric (ray-marched through the air and occluded by the meat), not flat transparent planes.

**Camera.** Drag to orbit, scroll or pinch to zoom, within sensible limits.

## The simulation

**Cooking.**
- Doneness is a number per point of the meat surface: 0% raw, 95–99% perfectly crispy, above 110% charred. Colour runs from raw pink through golden and crispy brown to charred.
- Only the side facing the burner cooks, so the meat browns as it turns.
- Searing speed depends on each surface point's distance from the burner: closer cooks faster. On a cone, the wider end therefore gets visibly ahead of the narrower end. Cut edges and ridges that stick out brown faster than flat faces.
- Doneness falls off with depth below the surface. Meat exposed by a cut is rawer, and rawer the deeper the cut. A slice's doneness is the average through its thickness, so a slice that is too thick is only partly cooked.
- The top face of the cone cooks slowly by its own rule and looks like a cross-section of the stack. Cutting the side must not repaint it.

**Cutting.**
- The blade is a straight edge. A stroke travels down the cone while the spit turns, and the shape left behind follows from the spin speed, the slice thickness and the straight blade. Every stroke leaves a clean cut face with no missed strips.
- At high spin and heat with automatic slicing, the cone becomes a regular twisted prism.
- The cone shrinks as it is carved, until the spit is empty.
- Shavings peel off at the blade and fall straight down from it into a pile on the grate. Each shaving's colour matches the doneness of the meat it was cut from, using the same colour scale as the meat, and stays that colour in the pile.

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
| `reset` | Button: load a fresh raw cone |
| `level` | Select: `Free play` (value 0), levels 1–10, and `Insane` (value 11) |
| `boardBtn` | Button: show or hide the leaderboard |

Keyboard: Space slices and P pauses, whichever control has focus.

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

Auto-slice times the strokes itself so that every slice comes off crispy. The timing must come from a stated equation of the slice surface, the spin speed and the heat; show the resulting plan in a line under the toggle. Slices should come off at 90–110% done, aiming at 95%, including the first ones, at any setting. It must never burn the döner or leave charred strips on the cone. Auto-slice is available in free play only.

## Döner 3000 mode

One toggle hands the whole machine to the robot. It sets spin, heat, slice thickness and timing itself; the sliders follow what it does and are locked while it runs.

- The goal is perfection: every slice 95–99% done.
- It carves at the selected level's spin speed, and at 10 RPM in free play.
- Slices are thin, 3–5.5 mm. Because the cone cooks unevenly along its height, the cut depth may differ between the top and the bottom of a stroke by up to 2 mm, and the thickness readout shows that ("5.0 → 3.0 mm"). Each cut face stays straight along the height, and the cone's outline stays smooth, never torn or stepped.
- It runs unattended until the spit is empty, without stalling or idling for long, then shuts down cleanly (heat off, spin stopped, knife parked) and says so.
- Switching it off mid-run hands control back safely.
- Its status line says what it is doing and does not flicker.

## The game

**Customer satisfaction.** This is the page's rating; the word "score" does not appear anywhere on the page.

    customer satisfaction = sum over slices of (10 × success × speed multiplier) − 1 point per second

- Success of a slice runs from 1 (the meat is 95–99% done through and through) down through 0 to −1. It falls linearly to 0 at 70% and at 110% doneness and keeps falling beyond, so raw and burnt beef subtract. A stroke that covers only part of the cone's height counts as that fraction of a slice.
- The speed multiplier uses the spit's actual speed at the moment of the cut: ×1 at 3 RPM, doubling every 9 RPM, ×8 at 30 RPM, and ×15 at 50 RPM.
- Time costs one point per second while a run is going, not while paused, and stops when the spit is empty.
- It never shows below 0. State the formula on the page.

**Levels.** Free play leaves every control to the player and is not recorded. Levels 1–10 fix the spin at 3 RPM per level (3, 6, … 30) and fix the heat, rising from 6 at level 1 to 10 at level 10. A level locks the spin and heat sliders and disables auto-slice; the player chooses the slice thickness and when to slice. A run starts with a fresh cone and ends when the spit is empty.

**Insane.** The top level: 50 RPM, multiplier ×15, heat fixed at 15, which is exactly 1.5 times the heating power of 10. Its locked heat slider glows red-hot and its spin slider glows purple. A player's cut that rates 90–100 out of 100 triggers a big, loud callout such as "THE CHEF'S CRAZY!!", from a pool of at least ten, with a streak counter for consecutive hits. Outside Insane, spin never exceeds 30 RPM and heat never exceeds 10.

**Leaderboard.** When the spit is empty, a card shows the result (slice points, time cost, customer satisfaction) and the leaderboard for the level just played: the player's past runs, and Döner 3000's entry, which is its last completed run at that level or a built-in baseline if it has never run there. Keep the top ten per level in the browser's local storage, and survive storage being unavailable. The `boardBtn` button shows or hides the leaderboard at any time, including mid-run, without pausing.

**Customer reviews.** While playing, review cards drop in now and then: an invented name, one to five stars, and a short comment. Stars and comment follow how the slice was actually cooked: five stars for a 95–99% slice, fewer the further off it is, one star and fitting words for raw or burnt. A raw or burnt slice always gets its review. Use a generic card design with no real review site's name, logo or colours. Reviews do not change customer satisfaction and never cover the machine.

## For automated testing

Expose these on `window`, kept up to date:

- `__score` = `{score, multiplier, lastCut, slicePoints, timePenalty, slices, avgSuccess, grams, burntGrams, rawGrams, elapsed, level, mode}`
- `__reviews` = array of `{stars, text, doneness, slice}`
- `__reactions` = array of `{text, cutScore, streak, slice}`

## Deliver

- `index.html`
- `REVIEW-LOG.md`

Finish with a short summary of what was built and what the reviewer's last round found.
