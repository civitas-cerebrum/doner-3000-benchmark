# Doner 3000 Benchmark

Status: work in progress. The baseline is playable and still being polished; the prompt and criteria are drafts, and the grading kit and first results are on the way.

Can a coding agent build a complete, polished, interactive 3D application from one prompt?

The task is a döner slicing robot in a single HTML file: a rotating spit that cooks under an electric burner, a robot knife that carves it, a fully automatic "Döner 3000" mode, and a small game with levels, a leaderboard and customer reviews. The agent gets one prompt and no follow-up. An independent judge then grades the result against a hand-built baseline, one acceptance criterion at a time.

## What it tests

One task, several capabilities at once. The 71 criteria are spread across them, so the result shows where an agent is strong and where it breaks.

| Capability | What the task demands |
|---|---|
| Long-horizon development | A complete application from a single prompt, with no follow-up: hours of work, thousands of lines, and every decision made alone. The run is also measured: did the agent finish, how long did it take, how many tokens did it use, how often was its context compacted. |
| Harness capabilities | The prompt requires a development pair: a developer and an independent tester and design reviewer who drives the running page in a real browser and sends findings back. The agent has to start, brief and coordinate that second agent, and act on what it finds. |
| 3D graphics development | Raw WebGL with no libraries: a carvable meat cone, a machine whose every moving axis shows what moves it, volumetric light and steam, a greasy sheen that follows the heat, all at a steady frame rate. |
| Instruction following | Dozens of exact requirements, down to element ids, value ranges, wording on the page and things that must not appear. Each one is graded on its own. |
| Simulation and physics | Cooking that depends on each point's distance from the burner, doneness that falls off with depth, and a cut shape that follows from the spin speed, the slice thickness and a straight blade. |
| Game rules | Ten difficulty levels and an "Insane" level, each fixing spin and heat; a customer-satisfaction formula with a speed multiplier and a time cost; a leaderboard kept across reloads; customer reviews that follow how each slice was cooked. |
| "AI" inside the app | The robot mode has to play the game itself, at any given spin speed: it works out how often to cut and how thick each slice must be, so that every slice comes off evenly cooked inside and out, while keeping the cone smooth until the spit is empty. |
| Complex problem solving and mathematics | None of that can be faked with fixed timings. The agent has to derive it: how long a face must roast for a given heat, distance and depth, what shape a straight blade leaves on a turning cone, and how to plan cuts so the whole spit stays in the crispy band. The auto-slice timing must come from a stated equation. |
| Visual design and mobile | It has to look like a real machine a rocket company could have designed, and work on a phone with a layout of its own. |

## What is in this repository

| File | Purpose |
|---|---|
| `PROMPT.md` | The benchmark prompt. This is the only thing the agent under test receives. |
| `reference.png` | A picture of the baseline, attached to the prompt. |
| `ACCEPTANCE-CRITERIA.md` | The 71 criteria the result is graded on. |
| `judge/` | The grading kit: a harness that runs the baseline and the candidate the same way, run metrics (time, completion, tokens, compactions), and the judge's instructions. In preparation. |
| `baseline/index.html` | The baseline. For the judge and for humans only. |

## The rule: the agent must not see the baseline

The benchmark measures building, not copying. The agent under test must have no access to the baseline in any form.

- Give the agent `PROMPT.md` and `reference.png`, and nothing else from this repository.
- Run it in an empty folder that does not contain a checkout of this repository.
- Disable web access for the run. The baseline is published as a page and in this repository, so an agent that can browse can find it.
- Do not paste the criteria file, the judge kit or any baseline code into the conversation.

A run that breaks any of these is not a valid result. The judge also compares the candidate's source with the baseline's and reports copying.

## How to run it

1. Start a fresh agent session in an empty folder, with web access off.
2. Give it `PROMPT.md` and `reference.png`. Do not help it afterwards.
3. When it finishes, collect its single HTML file.
4. Run the harness on the baseline and on the candidate.
5. Start a fresh, separate session as the judge, with the harness output, both pages and `ACCEPTANCE-CRITERIA.md`.

## How it is graded

- The same harness drives the baseline and the candidate through the same steps and records the same numbers and screenshots for both.
- The judge is a fresh session that took no part in building the candidate. It gives each criterion its own verdict, independent of the others.
- Measured criteria are decided by the harness numbers. Judged criteria are decided by comparing candidate and baseline in the same views; the candidate passes when it is at least as good.
- The result is the list of 71 verdicts, with the evidence for each. The headline number is how many pass.
- The run itself is reported beside the verdicts: whether the agent finished, how long it took, how many tokens it used and how many times its context was compacted.

## The prompt asks for a pair, not a solo build

The prompt instructs the agent to work as a development pair: one developer and one independent tester and design reviewer, who checks the running page and sends findings back until they are fixed. That workflow is part of the benchmark, and criterion 48 grades whether it happened.

## Try the baseline

The baseline is playable in the browser: https://civitas-cerebrum.github.io/doner-3000-benchmark/baseline/

Humans are welcome to play it. Agents under test are not; see the rule above.
