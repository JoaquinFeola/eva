# AGENTS.md

EVA is a Claude Code mod (plugin with a hooks module). This repo is also the local marketplace `eva` it installs from (`eva@eva`, user scope).

## Layout
- `.claude-plugin/marketplace.json`: local marketplace, points to `plugins/eva`.
- `plugins/eva/hooks/register.tsx`: the mod. Hooks, tools (`mcp__eva__*`), `/eva`, meters, checkpoint.
- `plugins/eva/hooks/stack.ts`: stack detection and stack → plugins catalog. Pure, no engine calls.
- `plugins/eva/hooks/look.ts`: dark theme, the same night as the site (`.eva/design/design.md`). `make-colors.js` is generated: never edit it.
- `plugins/eva/hooks/character.ts`: EVA's character and her four moods. The site draws the same body and faces in `page.html`, moved by `site/assets/eva.js`: change both.
- `plugins/eva/hooks/register.test.ts`: tests (`claude-code/testing`).
- `plugins/eva/browser/check.mjs`: opens a local page in the installed browser and reports what is broken. The `check_screen` tool runs it and `hooks/screen.ts` writes its report. Node only.
- `plugins/eva/skills/<name>/`: on-demand skills. `design` has `references/`: concrete examples there get copied literally, so keep them away from common products.
- `plugins/eva/evals/<case>/`: behavior evals (prompt, fixture, graders). `results/` is gitignored.
- `benchmarks/`: `run.mjs` compares with and without EVA and writes `<version>.json`. Never edit the JSON by hand. The site reads it.
- `plugins/eva/types/index.d.ts`: engine types.
- `changelog/<version>.md`: release notes, one file per version (frontmatter `version`, `date`, `title`). Source for GitHub Releases and the site. `changelog/es/` has the Spanish versions, only for the site; one that is missing is shown in English.
- `site/`: the GitHub Pages site. `build.mjs` turns README, changelog and benchmarks into `site/dist/` (gitignored), in English and in Spanish (`es/`); templates in `page.html`, its text in both languages in `i18n.mjs` (a new benchmark case needs a title there), styles in `style.css`, drawings and fonts in `assets/`, EVA's behavior in `assets/eva.js`, what she says in `VOICE` (`i18n.mjs`, recorded by `voice.mjs` into `assets/voice/`: record again after changing a line), tests in `build.test.mjs` and `eva.test.mjs`. No dependencies.
- `.github/workflows/release.yml` + `.github/scripts/changelog.mjs`: on push to main, runs the tests and then releases the plugin.json version if its tag doesn't exist; then publishes the site to Cloudflare with Wrangler (`site/wrangler.jsonc`, eva.altamaquina.com) and to Pages for old links. PRs run the tests and validate. Claude Code and Wrangler are pinned there: raise them on purpose.
- `.eva/`: project memory (state, decisions, glossary, specs). `checkpoint.json` is written by EVA, don't edit.

## Commands
- Tests: `claude plugin test plugins/eva` (must pass with no failures). CI runs them on Linux: in tests use paths like `/p/...`, never `C:/...`.
- Screen check tests: `node --test plugins/eva/browser/check.test.mjs` (needs Chrome, Edge or Chromium).
- Evals: `claude plugin eval plugins/eva --scaffold --no-publish --allow-tools mcp__eva__generate_image mcp__eva__check_screen Edit Write`. They use the usage limit: run them when the rules, skills or tool descriptions change, with `--case <name>` for one. No Bash in `allowed_tools`: Windows has no sandbox for it and the run is refused.
- Benchmarks: `node benchmarks/run.mjs` before a release that changes rules, skills or tools, with `--only <case>` for what the change affects (a full run can use up the 5-hour limit); copy its table to the changelog.
- Bump `version` in `plugins/eva/.claude-plugin/plugin.json` on each release and add `changelog/<version>.md` (CI fails without it).
- Check the changelog: `node .github/scripts/changelog.mjs`.
- Site: `node --test site/build.test.mjs site/eva.test.mjs` and `node site/build.mjs`.

## Conventions
- Run the commands above one at a time, never in parallel: on 2026-12-25 the browser tests, four browsers at once plus the plugin tests, coincided with a graphics card failure that restarted the user's computer. The browser tests have no concurrency on purpose.
- A change to `README.md` or `benchmarks/README.md` also goes in its `README.es.md`.
- Everything user-facing in the plugin is in English. `.eva/` docs are in Spanish.
- Use the terms in `.eva/glossary.md` exactly.
- Large changes get a spec in `.eva/specs/<name>.md` first.
- Context limit: minimum 200k, default 350k. Never write below 200k.
- Outside a project (no `.eva/`, `.git` or stack file) EVA writes nothing.
- Keep it light: no dependencies, no abstractions without a second use.
