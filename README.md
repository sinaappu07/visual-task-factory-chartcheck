# ChartCheck by SYNOVA

**A Visual Task Factory for testing how well multimodal AI reads charts.**
Built for the Innodata AI Hackathon (Hack2Skill), Challenge 02: Visual Task Factory.
Team **SYNOVA** · Team leader **Sina Appu Kuttan**

From a single integer seed, ChartCheck generates a synthetic chart (bar, line, pie or stacked), five visual questions, and a verified answer key. It sends only the picture and the question to a model, grades the reply with a deterministic grader, and reports where the model succeeds or struggles.

```
seed -> spec (numbers + 5 questions + key) -> render PNG -> verify twice -> task package
                                                                      |
                 report <- auto-grader <- model under test (image + question only)
```

## Why it is different

| Manual benchmarks | ChartCheck |
|---|---|
| Frozen image sets that leak into training data | A new task for every seed, so nothing to memorise |
| Answers labelled by people | Answers computed from the numbers, then verified twice |
| Slow to extend | Difficulty knobs and unlimited seeds |
| Hard to reproduce | Same seed gives the same task in Python, the browser and Docker |

## Application and why errors matter

AI assistants are increasingly asked to read charts in business dashboards, health and pollution reports, school results and bills. A misread truncated axis or a swapped label produces a confident but wrong answer that people act on. ChartCheck uses synthetic bar, line, pie and stacked charts across 7 domains (sales, city AQI, enrolment by branch, cricket runs per over, rainfall, hospital OPD, app downloads). The difficulty knobs recreate known failure triggers: truncated axes, similar colours, rotated labels, missing value labels and many marks. Reference answers are computed from the numbers, recomputed independently, read back from the rendered picture and mutation-tested, so no model is involved in producing or checking a key.

## How answers are verified

1. **Spec check.** Each answer is recomputed with a different code path (sorting and dictionary lookups, not the scans used to write the question) and must equal the key.
2. **Render check.** Values are read back out of the drawn matplotlib artists (bar heights, line y-data, pie wedge angles) and the answers are re-derived from the picture itself.

A task that fails either check is rejected and never reaches a model.

## Quick start (no API key needed)

```bash
pip install -r requirements.txt
python -m chartcheck demo        # generate, verify, baselines, mutation tests, report (a few seconds)
python -m pytest -q              # 13 tests
```

Then open `index.html` in a browser (or serve the folder: `python -m http.server`).

### With Docker

```bash
docker build -t chartcheck .
docker run --rm chartcheck
```

### Test a real model

```bash
export ANTHROPIC_API_KEY=sk-ant-...            # Windows PowerShell: $env:ANTHROPIC_API_KEY="sk-ant-..."
python -m chartcheck evaluate --solver anthropic --model claude-sonnet-5-5
python -m chartcheck report                    # refreshes data/report.md and data/data.js
```

Or do it with no install at all: open the website, go to **Model Arena**, paste a key, and run. The key stays in your browser tab and is sent only to `api.anthropic.com`.

## Commands

| Command | What it does |
|---|---|
| `python -m chartcheck generate --n 36 --seed 2026` | Write verified task packages into `samples/` |
| `python -m chartcheck evaluate --solver oracle\|random\|prior\|anthropic` | Grade a solver, write `results/<solver>.json` |
| `python -m chartcheck mutate` | Run mutation tests, write `results/mutation.json` |
| `python -m chartcheck report` | Build `data/report.md` and `data/data.js` |
| `python -m chartcheck harbor --limit 8` | Export Harbor-style task folders |
| `python -m chartcheck demo` | All of the above in one go |

## What is in a task package

```
samples/cc-2030-bar-medium/
  chart.png         the image the model sees
  public.json       image + the five questions (no answers)
  answer_key.json   verified answers and tolerances
  spec.json         full spec: numbers, axis, difficulty knobs
```

## Difficulty knobs

`value_labels`, `gridlines`, `rotate_labels`, `similar_colors`, `truncated_axis`, plus the number of marks. Easy, medium and hard presets combine them. In the Lab you can flip each knob on the same data and watch the picture get harder to read.

## Validation evidence

Mutation testing deliberately breaks things and checks the harness notices (`results/mutation.json`, `logs/demo_run.log`):

| Category | Result |
|---|---|
| Answer mutants (wrong, hedged, empty, flipped, out of tolerance must be rejected; verbose, upper-case, edge-of-tolerance must be accepted) | 1152 / 1152 |
| Renderer mutants (reversed labels, sorted bars, shifted value) | 90 / 90 |
| Answer-key mutants (corrupted key) | 180 / 180 |

Baselines on the 180 sample questions: oracle 100%, random guess 25.6%, always-first-option 23.3%.
Python and JavaScript generators were compared on 1,800 specs and are identical.

> These baselines show the harness is sound. They are not results for any AI model.
> Run `evaluate --solver anthropic` (or the Model Arena) to get model numbers.

## Harbor-style export

`python -m chartcheck harbor` writes each task as `instruction.md`, `task.toml`, `environment/Dockerfile`, `solution/solve.sh` and `tests/test.sh`, with the reward written to `/logs/verifier/reward.txt`. The layout follows the public Harbor task documentation. **These folders have not been executed with the Harbor CLI**, so treat them as an interoperability starting point.

## Project layout

```
chartcheck/       Python package (rng, spec, render, verify, grader, solvers, pipeline, mutation, report, harbor_export)
assets/           website: core.js (mirror of the Python generator), charts.js, app.js, style.css
index.html        the web dashboard (Lab, pipeline walkthrough, Play, Model Arena, Findings)
samples/          36 generated task packages
results/, data/   baseline results, mutation results, report
tests/            pytest suite, including Python/JavaScript parity
docs/             solution deck and screenshots
```

## Limits (honest notes)

- Charts are synthetic and clean. They do not cover photographed or scanned charts.
- Numeric questions are graded with a tolerance (6% of the largest value, 2 points for percentages), which is a design choice.
- Model Arena calls the API straight from the browser using your own key. Use a temporary key on shared computers.

## Licence

MIT. Made by Team SYNOVA.
