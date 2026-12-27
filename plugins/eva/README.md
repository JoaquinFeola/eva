# EVA

A Claude Code mod for building products while spending less of your usage limit.

- **Orchestrator**: the main conversation (use Opus) plans, writes specs and reviews. It delegates to `eva:reader` (Haiku, reading) and `eva:implementer` (Sonnet, implementation).
- **State that is never lost**: `.eva/checkpoint.json` is saved on every message and turn; on compaction the summary goes to `.eva/state.md`. After a `/clear`, a shutdown or a power cut, the next conversation knows where it left off.
- **Context limit per project**: minimum 200k, default 350k. EVA asks when a project starts and saves it to `.claude/settings.json`. Change it with `/eva limit 300k`.
- **Declared project (1.1)**: EVA detects the stack, asks scale, limit and plugins in one go, saves `eva.json` and installs the chosen plugins for this project only (`mcp__eva__project_setup`). Outside a project (no `.eva/`, `.git` or stack file) it writes nothing. `/eva` shows scale, stack and suggested plugins.
- **New projects and services (1.2)**: in an empty folder EVA offers to start a project (`mcp__eva__project_start`: `eva.json`, `.eva/` memory, vision spec). It also detects services by dependency (Neon, Sentry, Auth0, Redis, PostHog...) and can add loose MCP servers (`dart` for Flutter) to `.mcp.json`.
- **Quality on demand and cleanup (1.3)**: the skills `eva:product`, `eva:design` and `eva:copy` load only when needed (`eva:design` brings references on looks, drawn directions, finish, the whole app, screens and states), and `/eva clean` removes plugin installs of project folders that no longer exist.
- **Package manager (2.1)**: a JavaScript or TypeScript project starts by choosing pnpm, npm, yarn or bun, saved as `packageManager` in `eva.json`. A lockfile or `package.json` that already says it wins, and then EVA does not ask.
- **Image bridges (1.4)**: `mcp__eva__generate_image` hands raster art to Cloudflare Workers AI (FLUX.1 schnell, free daily allowance, and each result reports the neurons used and how much of the 10,000 free neurons EVA has used today; `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, or just `npx wrangler login --scopes account:read user:read ai:write` once; always saved as `.jpg`), Codex (logged in with `codex login`) or Gemini (`GEMINI_API_KEY` in your environment), and works in any folder, project or not. EVA asks who makes the image on every request, listing the providers that are ready plus Claude (SVG or code); `reference` takes the path of an image in the folder (PNG, JPG or WebP, up to 4 MiB) to start from, with Codex and Gemini only. `bridges.images` in `eva.json` sets which ones are offered and in what order.
- **Screen check (2.0)**: when a request changes a web screen, Claude asks once whether to check it at the end. `mcp__eva__check_screen` opens the local page in the installed Chrome, Edge or Chromium (Node required), simulates its states, walks its main action and reports what is broken. If a check you wanted is missing or older than the last change, a line under the answer says so. `"verify": false` in `eva.json` stops the question.
- **Saved design (2.1)**: before a project's first screen, Claude draws three directions of it and you choose. The choice is saved in `.eva/design/`, with a copy of each version you approve, and new screens are built with it.
- **Meters**: context, 5-hour window, week and cache, in the status line and above the prompt. When the cache expires, it tells you `/clear` is safe.
- **EVA, the character**: a ball of yarn above the prompt whose face shows if she is waiting, working, stuck on an error or done. In a terminal, a text face.
- **Theme**: a night look in the desktop app: stars, hills and a house with its light on.
- `/eva`: usage details and project memory.

Project memory lives in `.eva/`: `state.md`, `decisions.md`, `glossary.md`, `specs/`, `design/`.
