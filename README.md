# EVA

[Español](README.es.md)

A Claude Code mod that helps you build products without running out of usage or losing your place between sessions.

The main model plans and reviews, cheaper models read and write the code, and the project's memory lives in your repo, so you can `/clear` at any time and pick up where you left off.

## Install

You need [Claude Code](https://claude.com/claude-code). In a terminal:

```bash
claude plugin marketplace add JoaquinFeola/eva
claude plugin install eva@eva
```

Open a new session in your project. EVA is written for Opus as the main model and says so once if you use another one.

## First session

- **In an existing project**, EVA detects the stack and asks one time for the project's scale, its context limit and which plugins to install. Plugins are installed for that project only.
- **In an empty folder**, tell Claude what you want to build. EVA asks for the vision, stack and scale, and creates the project memory. With a JavaScript or TypeScript stack it also asks for the package manager: pnpm (recommended), npm, yarn or bun.
- **In any other folder**, EVA does not write project files.

## What it does

| | |
| --- | --- |
| Delegation | `eva:reader` (Haiku) searches and reads. `eva:implementer` (Sonnet) writes the large changes. The main model decides, makes the small changes and reviews. |
| Memory | State, decisions, glossary and specs in `.eva/`, plus a checkpoint saved on every turn. |
| Context limit | Set per project: 350k tokens by default, 200k minimum. |
| Meters | Context, 5-hour and weekly usage, and cache, above the prompt and in the status line. |
| Skills | `eva:product` before planning, `eva:design` before interface work, `eva:copy` before text people read. They load only when needed. |
| Design | Before the first screen, Claude draws three directions of it and you choose by looking: one, a mix, or something else. The choice is saved in `.eva/design/` with the reasons and a copy of every version you approve, and new screens are built with it. If the project already has screens, it writes down their look and asks you to confirm it. |
| Images | `generate_image` with Cloudflare, Codex or Gemini. EVA asks which one on every request, and Claude can also draw it as SVG or code. Codex and Gemini can start from an image you already have. |
| Screen check | When a request changes a web screen, Claude asks before starting whether to check it at the end. If you say yes, it opens the screen, goes through its states and main action, and fixes what fails. It also measures text contrast and size, finds text that sticks out of its box, and lists the text sizes, typefaces and corners in use. |
| EVA, the character | A ball of yarn that keeps the thread of your work, above the prompt. Her face shows if she is waiting for you, working, stuck on an error or done. In a terminal she is a text face. |
| Theme | A night look in the desktop app: stars, hills and a house with its light on. |

## Commands

| Command | What it does |
| --- | --- |
| `/eva` | Shows usage, stack, package manager, suggested plugins, image providers and project memory. |
| `/eva limit 300k` | Changes the project's context limit. |
| `/eva clean` | Removes plugin installs of project folders that no longer exist. Projects on a disconnected drive are kept. |

## Files in your project

| File | Commit it? | What it holds |
| --- | --- | --- |
| `eva.json` | Yes | Scale, stack, package manager, image and screen check settings. |
| `.eva/state.md`, `decisions.md`, `glossary.md`, `specs/` | Yes | The project memory. |
| `.eva/design/` | Yes | The design in force (`design.md`), its history, each approved version and the drawn directions. |
| `.claude/settings.json` | Yes | Context limit and the project's plugins. |
| `.eva/checkpoint.json`, `.eva/local.json` | No, already ignored | What happened last and what this machine installed. |

## Screen check

It needs Node and Chrome, Edge or Chromium installed, and it only opens pages on your computer: `localhost` or an `.html` file of the project. It looks at the screen at phone and desktop width and reports console errors, failed requests, content that does not fit, buttons that are hard to tap, controls without a name and steps that do not work.

It runs without a window or your graphics card, one check at a time per session, and does not start with less than 1 GB of free memory (macOS does not report this reliably, so there it is not checked).

It measures contrast only where the background is a plain color: text over an image or a gradient is left for Claude to judge in the screenshot.

When Claude draws directions for you to choose from, the question is about the drawings: with a yes, it looks at them and fixes them before showing them to you.

If you said yes and the screen changed after the last check, or was never checked, EVA says so under the answer. To stop the question in a project, set this in `eva.json`; you can still ask for a check in your request:

```json
{ "verify": false }
```

## Image providers

Set up the ones you want. Claude's own drawings need no setup.

- **Cloudflare Workers AI**: free daily allowance. Run `npx wrangler login --scopes account:read user:read ai:write` once, or set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Images are saved as `.jpg`, and each result reports how much of the allowance EVA has used that day.
- **Codex**: install the Codex CLI and run `codex login`. On Windows, EVA runs it with Codex's `unelevated` sandbox, only for that image, because without a Windows sandbox Codex cannot save files.
- **Gemini**: set `GEMINI_API_KEY`.

To get a variation of an image, an edit or the same style, name a file in your project: "make a night version of `art/fox.png`". It has to be a PNG, JPG or WebP of up to 4 MiB, and it is sent to the provider you pick. Only Codex and Gemini accept one.

Keep keys in your environment, never in the repo. To choose which providers are offered and in what order:

```json
{ "bridges": { "images": ["cloudflare", "codex"] } }
```

## Development

```bash
git clone https://github.com/JoaquinFeola/eva.git
cd eva
# one at a time: some of them open browsers
claude plugin test plugins/eva           # tests
node --test plugins/eva/browser/check.test.mjs   # screen check, needs Chrome, Edge or Chromium
node real-test-cases/verify.mjs          # stack detection on sample projects
node .github/scripts/changelog.mjs       # changelog format
```

Evals check how Claude behaves with EVA and without it. They call the model, so they use your limit:

```bash
claude plugin eval plugins/eva --scaffold --no-publish --allow-tools mcp__eva__generate_image mcp__eva__check_screen Edit Write
```

[benchmarks](benchmarks/README.md) compares Claude with EVA and without it, version by version:

```bash
node benchmarks/run.mjs
```

The site ([eva.altamaquina.com](https://eva.altamaquina.com/)) is in English and Spanish, built from this README, `changelog/`, `benchmarks/` and their Spanish versions (`README.es.md`, `changelog/es/`, `benchmarks/README.es.md`). The site's own text is in `site/i18n.mjs`, with what EVA says out loud. After changing one of her lines, record it again with `node site/voice.mjs`: it uses your `npx wrangler login` and about 1,000 of Cloudflare's 10,000 free daily neurons. To build and preview it locally, then open `site/dist/index.html`:

```bash
node --test site/build.test.mjs site/eva.test.mjs
node site/build.mjs
```

The mod is in [plugins/eva/hooks/register.tsx](plugins/eva/hooks/register.tsx). [AGENTS.md](AGENTS.md) has the layout and conventions. The project docs in `.eva/` are in Spanish.

To release, bump `version` in `plugins/eva/.claude-plugin/plugin.json` and add `changelog/<version>.md`, with its Spanish version in `changelog/es/`. A push to `main` runs the tests and, if they pass, publishes the release and the site. The site goes to Cloudflare with Wrangler (`site/wrangler.jsonc`), and to GitHub Pages so old links keep working. The repository needs two secrets under Settings > Secrets and variables > Actions: `CLOUDFLARE_API_TOKEN`, made from the "Edit Cloudflare Workers" template for the `altamaquina.com` zone, and `CLOUDFLARE_ACCOUNT_ID`. Past versions are in [Releases](https://github.com/JoaquinFeola/eva/releases).

## License

[MIT](LICENSE). The site's fonts, Young Serif and Figtree, are under the SIL Open Font License (in `site/assets/`).
