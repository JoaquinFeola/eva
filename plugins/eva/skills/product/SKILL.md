---
name: product
description: Use before planning a feature, screen or new project, to fix who it is for, what done means and what to write before code.
---

# Product

Do this before the first line of a plan. Keep each answer to a sentence or two.

## Frame
- **Who and what problem.** One person, one situation. "Freelancers who invoice in two currencies lose track of what they are owed" works. "Users who want to be productive" does not.
- **Done.** Observable checks someone else could run: "an empty account shows the import prompt", not "onboarding feels smooth".
- **Out of scope.** At least one thing you could plausibly build and will not. If nothing comes to mind, the scope is not clear yet.
- **Words.** Use the terms in `.eva/glossary.md` and the words the user said. Do not rename their concepts in the interface. Add a new product term to the glossary when you introduce it.

## Architecture by scale
Read `scale` in `eva.json`. If it is missing, ask once.
- prototype: the simplest thing that works. One repo, no extra layers.
- small: a monolith organized by feature, one database, simple deploy.
- growing: split modules when it hurts, not before. Measure before optimizing.

## What to write before code
| Task | Write first |
| --- | --- |
| Small (a fix, a string, a style) | Nothing. Do it. |
| Medium (a screen, an endpoint) | A short plan: files, contracts, definition of done. |
| Large (a feature, a module) | A spec in `.eva/specs/<name>.md`, then a plan. |
| New project | Vision, glossary, minimal architecture, first spec. |

A spec answers, in order: for whom and why; what done means; what is out of scope; contracts (types, endpoints, glossary names); files to touch.

## Plan, build, verify
1. Plan: the frame above and the table.
2. Build: delegate to `eva:implementer` with the spec path and the definition of done.
3. Verify: run the checks named in the spec, then read the diff against it.

If the same step fails twice for the same reason, stop patching. The plan is wrong. Go back to step 1 and change it.
