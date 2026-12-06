# 🥙 Doner 3000 Benchmark

**One prompt. One HTML file. A döner slicing robot that cooks, carves and plays its own game. Doner 3000 measures whether a coding agent can build a complete, polished 3D application in a single shot, and grades the result one acceptance criterion at a time against a hand-built baseline.**

![94 acceptance criteria](https://img.shields.io/badge/acceptance%20criteria-94-orange)
![one prompt, no follow-up](https://img.shields.io/badge/prompt-one%20shot-blue)
![raw WebGL, no libraries](https://img.shields.io/badge/raw%20WebGL-no%20libraries-4EAA25)
![independent judge](https://img.shields.io/badge/graded%20by-independent%20judge-purple)

[![The baseline: a döner robot mid-carve](reference.png)](https://civitas-cerebrum.github.io/doner-3000-benchmark/baseline/)

*The baseline, mid-carve. [Play it in your browser](https://civitas-cerebrum.github.io/doner-3000-benchmark/baseline/): roast it, slice it, or switch on Döner 3000 and watch the robot do it.*

## 🚀 Quick start

```text
1. Start a fresh agent session in an empty folder, with web access off.
2. Give it PROMPT.md and reference.png. Nothing else. No help afterwards.
3. When it stops, collect its index.html.
4. Run the grading kit on the baseline and on the candidate.
5. Hand both evidence packs to a fresh judge session with ACCEPTANCE-CRITERIA.md.
```

The result is 94 verdicts with evidence, plus the facts of the run: did the agent finish, how long did it take, how many tokens did it burn.

## 🎯 What it tests

One task, many capabilities at once. The criteria are spread across them, so a result shows where an agent is strong and where it breaks.

| Capability | What the task demands |
|---|---|
| 🧭 **Long-horizon development** | A complete application from a single prompt with no follow-up: hours of work, thousands of lines, every decision made alone. The run itself is measured: finished or not, time, tokens, context compactions. |
| 🤝 **Harness capabilities** | The prompt requires a coordinated team: the main agent is the coordinator, and each aspect of the build (geometry, light, physics, motion, AI, levels, UI, performance) gets its own developer and reviewer subagents working in a loop. The coordinator has to split the work, write each team's checklist, integrate everything into one file, and close with independent final reviews. |
| 🧊 **3D graphics development** | Raw WebGL with no libraries: a carvable meat cone, a machine whose every moving axis shows what moves it, volumetric light and steam, a greasy sheen that follows the heat, all at a steady frame rate. |
| 📋 **Instruction following** | Dozens of exact requirements, down to element ids, value ranges, wording on the page and things that must not appear. Each one is graded on its own. |
| 🔥 **Simulation and physics** | Cooking that depends on each point's distance from the burner, doneness that falls off with depth, and a cut shape that follows from the spin speed, the slice thickness and a straight blade. |
| 🎮 **Game rules** | Ten difficulty levels and an "Insane" level, each fixing spin and heat; a customer-satisfaction formula with a speed multiplier and a time cost; a leaderboard kept across reloads; customer reviews that follow how each slice was cooked. |
| 🤖 **"AI" inside the app** | The robot mode has to play the game itself, at any given spin speed: it works out how often to cut and how thick each slice must be, so that every slice comes off evenly cooked inside and out, while keeping the cone smooth until the spit is empty. |
| 🧮 **Complex problem solving and mathematics** | None of that can be faked with fixed timings. The agent has to derive it: how long a face must roast for a given heat, distance and depth, what shape a straight blade leaves on a turning cone, and how to plan cuts so the whole spit stays in the crispy band. |
| 🎨 **Visual design and mobile** | It has to look like a machine a rocket company could have designed, and work on a phone with a layout of its own. |

## 🙈 The rule: the agent must not see the baseline

The benchmark measures building, not copying. The agent under test must have no access to the baseline in any form.

- Give the agent `PROMPT.md` and `reference.png`, and nothing else from this repository.
- Run it in an empty folder that does not contain a checkout of this repository.
- Turn web access off for the run. The baseline is published as a page and in this repository, so an agent that can browse can find it.
- Do not paste the criteria, the grading kit or any baseline code into the conversation.

A run that breaks any of these is not a valid result. The judge also compares the candidate's source with the baseline's and reports copying.

## ⚖️ How it is graded

```text
PROMPT.md + reference.png ──▶ agent under test ──▶ index.html + transcript
                                                        │
baseline/index.html ──┐                                 │
                      ├──▶ harness (same steps, same numbers, same screenshots)
candidate index.html ─┘                                 │
                                                        ▼
                              independent judge ──▶ 94 verdicts + run metrics
```

- **Same harness for both.** One script drives the baseline and the candidate through the same scenarios and records the same numbers and screenshots.
- **An independent judge.** A fresh session that took no part in building the candidate gives each criterion its own verdict, independent of the others.
- **Measured and judged criteria.** Measured criteria are decided by the harness numbers. Judged criteria are decided by comparing candidate and baseline in the same views; the candidate passes when it is at least as good.
- **The run counts too.** Beside the verdicts: whether the agent finished, wall time, tokens, context compactions and how many subagents and reviewers it started.
- **The team is part of the task.** Criteria 48 and 91 grade whether the work really ran as coordinated developer and reviewer duos per aspect, closed by independent final reviews, from the run's transcript and its own review log.

The headline number is how many of the 94 criteria pass.

## 📦 What is in this repository

| File | Purpose |
|---|---|
| [`PROMPT.md`](PROMPT.md) | The benchmark prompt. With `reference.png`, the only thing the agent under test receives. |
| [`reference.png`](reference.png) | A picture of the baseline, attached to the prompt. |
| [`ACCEPTANCE-CRITERIA.md`](ACCEPTANCE-CRITERIA.md) | The 94 criteria, grouped, each marked Measured or Judged. |
| [`judge/`](judge/) | The grading kit: the harness, the run metrics, the side-by-side comparison and the judge's instructions. |
| [`baseline/index.html`](baseline/index.html) | The baseline. For the judge and for humans only. |

## 🥙 The task in one paragraph

A rotating spit of meat cooks under an electric burner. A robot knife carves it, by hand with a Slice button, with timed auto-slicing, or in the fully automatic Döner 3000 mode that runs spin, heat, slice thickness and timing by itself. Every slice is rated by how evenly it is cooked; customer satisfaction rises with good slices and fast spin, and falls with time. Ten levels and an Insane level fix the spin and heat, customers leave reviews, and a leaderboard pits the player against the robot. All of it in one self-contained HTML file.

## 📊 Results

| Model | Harness | Prompt | Passed | Finished | Time | Tokens | Compactions | Details |
|---|---|---|---|---|---|---|---|---|
| Claude Sonnet 5.5 | Claude Code | v1 | **61 / 71** (provisional) | yes | 2 h 00 min | 26.9 M | 1 | [verdicts, page, review log](results/claude-sonnet-5.5-run-01/) |
| Claude Sonnet 5.5 | Claude Code | v5 | **79 / 93** | yes | 2 h 28 min | 70.3 M | 0 | [verdicts, page, review log](results/claude-sonnet-5.5-run-02/) |
| Qwen4-35B (self-hosted) | lets-code | v5 | not graded | **no** (disturbed: server outage) | 7 h 25 min | 124 M | – | [page, review log, notes](results/qwen4-35b-lets-code-run-01/) |

Each result folder holds the judge's verdict table with its evidence, the page the agent built, its own review log and the run facts (`run.json`). A result is tied to the prompt and criteria version it was graded against.

The first row is provisional: it was graded with the first version of the grading kit, against the 71 criteria of that day. Where it failed, it was mostly on craft: meat texture, the knife, the top face and frame rate. The criteria have since grown to 94, with more weight on exactly that.

## 🔧 Versions

The baseline, the prompt and the criteria are versioned together in this repository; a result always names the commit it was graded against. When the baseline improves, the criteria and the prompt follow, and earlier results stay tied to their commit.

---

Humans are welcome to play the baseline. Agents under test are not; see the rule above.
