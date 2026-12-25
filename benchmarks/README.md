# Benchmarks

[Español](README.es.md)

Claude with EVA against Claude without it, one file per version: `benchmarks/<version>.json`. The table of each version is also in its changelog.

```bash
node benchmarks/run.mjs                        # everything, 3 runs per side
node benchmarks/run.mjs --runs 5 --only resume # one case
node benchmarks/run.mjs --dry                  # run without saving
node benchmarks/run.mjs --keep                 # keep what Claude wrote and print where

# try an instruction on one side before making it a rule
node benchmarks/run.mjs --dry --only large --side with --hint "Delegate to eva:implementer."
```

It calls the model many times: a full run can use up a 5-hour limit, so prefer `--only` with the cases your change affects. A case cut short by the limit is not saved. The result is saved under the version in `plugin.json`; running one case replaces only that case.

## Cases

- **real**: complete Claude Code sessions in temporary folders, with your own setup. The only difference between the sides is EVA. `resume` works in one session, closes it and asks in a new one where things stand. `feature` adds a feature across several files, scored by checks Claude never sees ([fixtures](fixtures)). `large` does the same with ten modules and their tests. `audit` asks which of 72 handlers change data without a permission check.
- **eval**: the cases in [plugins/eva/evals](../plugins/eva/evals), in the isolated environment of `claude plugin eval`.

## Fields

Each case has its `description`, `kind`, `date`, `model`, Claude Code version (`claude`) and number of `runs`, and for each side (`with`, `without`) the averages:

| Field | Meaning |
| --- | --- |
| `score` | 0 to 1: share of checks passed. `scores` has one value per run. |
| `costUsd` | Cost at API prices, subagents included. On a subscription, read it as how much of your limit it uses. |
| `turns` | Steps the main conversation took. |
| `seconds` | Time to finish, subagents included since 1.8.0. |
| `setupCostUsd` | Only in `resume`: cost of the first session, not included in `costUsd`. |

## Reading the results

- With 3 runs, small differences are noise. Trust the ones that repeat in every run.
- The evals check rules EVA sets, such as using the project's glossary, so they tell you whether EVA follows its own rules. The real cases are the fair comparison of the two.
- In `feature`, EVA also writes tests that the other side does not, and the score does not count them.
- Compare versions only when `model` is the same.
