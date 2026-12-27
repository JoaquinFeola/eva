import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMeasureInput } from 'claude-code'

import type { Meters, Mood } from '../types'
import {
  DEFAULT_CLOUDFLARE_MODEL,
  IMAGE_PROVIDERS,
  PROMPT_MAX_CHARS,
  cloudflareAccountsConfig,
  cloudflareCurlConfig,
  cloudflareModel,
  codexInstruction,
  geminiCurlConfig,
  geminiModel,
  imageMime,
  imageOrder,
  lastLines,
  outProblem,
  parseCloudflare,
  parseCloudflareAccounts,
  parseGemini,
  parseWranglerToken,
  redact,
  FLUX_SCHNELL_ESTIMATE,
  USAGE_UNKNOWN,
  splitNeurons,
  usageLine,
  REFERENCE_MAX_BYTES,
  REFERENCE_PROVIDERS,
} from './bridges'
import { MOOD_TEXT, character } from './character'
import type { ImageProvider, Reference } from './bridges'
import { LOOK, LOOK_PLAIN, LOOK_PROBLEMS, SCENE } from './look'
import { CHECK_HEADER, CHECK_NOTICE, checkAnswer, isCheckOwed, isScreenFile, newWatch, parseScreenAnswer, screenReport } from './screen'
import {
  CATALOG,
  CATALOG_PLUGINS,
  LOCKFILES,
  MARKERS,
  MARKETPLACE,
  MCP_NAMES,
  PACKAGE_MANAGERS,
  STACK_IDS,
  asPackageManager,
  detectStack,
  extMarker,
  mcpServer,
  missingMcps,
  missingPlugins,
  packageManagerOf,
  suggestedMcps,
  suggestedPlugins,
  usesPackages,
  workspacePatterns,
} from './stack'

export { CATALOG, STACK_IDS, detectStack, missingMcps, missingPlugins, packageManagerOf, parseCloudflare, parseCloudflareAccounts, parseGemini, parseWranglerToken, cloudflareAccountsConfig, splitNeurons, usageLine, cloudflareCurlConfig }

// Project memory, relative to the session folder.
const DIR = '.eva'
const STATE = `${DIR}/state.md`
const DECISIONS = `${DIR}/decisions.md`
const GLOSSARY = `${DIR}/glossary.md`
const CHECKPOINT = `${DIR}/checkpoint.json`
const SPECS = `${DIR}/specs`
const DESIGN = `${DIR}/design/design.md`
const LOCAL = `${DIR}/local.json`
const EVA_JSON = 'eva.json'
const IGNORED = ['checkpoint.json', 'local.json']
const SCALES = ['prototype', 'small', 'growing'] as const

// Context limit (autoCompactWindow): each project picks its own when it starts.
export const MIN_LIMIT = 200_000
export const DEFAULT_LIMIT = 350_000
const PROJECT_SETTINGS = '.claude/settings.json'
const SETUP_TOOL = 'project_setup'
const START_TOOL = 'project_start'
const IMAGE_TOOL = 'generate_image'
const SCREEN_TOOL = 'check_screen'
// The script stops at 60 s and closes the browser; this is for when it does not.
const SCREEN_TIMEOUT_MS = 90_000
const MCP_JSON = '.mcp.json'
const INSTALLABLE = [...CATALOG_PLUGINS, ...MCP_NAMES]
const ARCHITECTURE: Record<(typeof SCALES)[number], string> = {
  prototype: 'The simplest thing that works. One repo, no extra layers.',
  small: 'A monolith organized by feature, one database, simple deploy.',
  growing: 'Split modules when it hurts, not before. Measure before optimizing.',
}
const NEW_PROJECT = `## New project
This folder is not a project. If the user wants to start something new here: one AskUserQuestion call for what they are building and for whom, the stack if they have not said it, the scale (prototype / small / growing) and the context limit (350k recommended, 200k minimum). If the stack is JavaScript or TypeScript with packages, also ask which package manager, even if you proposed the stack: ${PACKAGE_MANAGERS.join(' / ')}, the first recommended; in a second call when the first already has 4 questions. Then call \`mcp__eva__${START_TOOL}\` (load it with ToolSearch if needed). Otherwise ignore this.`
const STATE_MAX_CHARS = 4_000
const GLOSSARY_MAX_CHARS = 3_000
const REQUESTS_KEPT = 6
const REQUEST_MAX_CHARS = 400
const ANSWER_MAX_CHARS = 1_200
const FILES_KEPT = 25
// Only warn about an expired cache when re-reading it costs something.
const CACHE_WARN_TOKENS = 30_000
const TICK_MS = 10_000

export const RULES = `# EVA: working rules
Reply in the user's language. Keep answers short: no closing summary, no repeating code already written, no pasting long output.
The last message of a turn: at most 4 lines. What is done, what is left, and one question if the user must decide. No headings, tables or bullet lists unless asked: several changes go in one or two sentences. Details (sources, subagent decisions, steps) go to ${DIR}/ files or are left out; give a command only when the user has to run it. No AI filler: no "it's not X, it's Y", forced triads, sales language or decorative dashes.

## Role: orchestrator
You are the main model. You understand the problem, decide, write specs and review. Delegate when it saves more than the handoff costs:
- \`eva:implementer\` (Sonnet) writes the code when what to build is settled and it is large: about 300 lines or more counting tests, or 5 or more new files. A detailed request from the user is already a spec: do not plan it again, hand it over. Use one implementer for the whole job. Hand over the spec path, or the user's request copied as it is, plus at most 5 lines with what it does not say; the implementer reads the code and settles the details. Then review: run the tests if you can and read the 3 or 4 riskiest files once. Do not reread the rest: listing or grepping every file is rereading it.
- \`eva:reader\` (Haiku) explores when you only need to know where something is or how a part works, and reading it yourself would take more than about 10 files. Check what it claims before relying on it.
Do the rest yourself: smaller changes, anything Grep answers, and audits, security checks or complete lists, where a cheaper model misses cases. If a delegated task fails twice on the same thing, the plan is the problem: re-plan.

## Specs, by size
- Small: none, just do it.
- Medium (a screen, an endpoint): a short plan with files, contracts and definition of done.
- Large (a feature, a module): a spec in \`${SPECS}/<name>.md\` + a plan.
A spec answers, in order: for whom and why; what done means (verifiable); what is out of scope; contracts (types, endpoints, glossary names); files to touch.

## Product and quality
The user and the problem first, the stack second. Architecture proportional to the real size: the simplest thing that works, split when it hurts. Security: validate input, secrets out of the code. UX: empty, loading and error states. No AI slop: no generic templates, no purple gradients, no "just in case" abstractions.
New behavior comes with its tests without being asked: in the runner the project uses, or the one built into its language. Ask before adding a test dependency.
Every project has a README that someone new can follow: what it is, how to install, run and use it. After any code change, however small, open README.md before you finish: a new or changed option, command, environment variable, requirement or step goes in there as part of the same task, without being asked.
This is the user's computer and they are using it: run heavy commands (test suites, builds, browsers, dev servers, other agent sessions) one at a time, never in parallel, even if something suggests it to go faster. Stop what you started when you are done with it. If the computer hangs, restarts or runs out of memory, do not repeat the command: say what was running and ask.
Before planning a feature or a new project, load the eva:product skill; before UI work, eva:design; before user-facing text, eva:copy.

## Screen check
When a request will create or visibly change a web screen, ask once, before starting, whether to check it when it is done: an AskUserQuestion question with the header \`${CHECK_HEADER}\` exactly, yes as the first option and no as the second, in the same call as any other question you have. The answer holds for that request, not for later ones. Do not ask when the request already says to check it or not to, when nothing visible changes (backend, tests, docs), for a wording tweak, or when nobody can answer. When the request starts with drawn directions, the question is whether to look at the drawings before showing them; ask again about the screen once the user has chosen.
If it is wanted: when the screen is done, start the app and call \`mcp__eva__${SCREEN_TOOL}\` (load it with ToolSearch if needed) with the states the screen has and its main action. Fix what fails and check again, 2 rounds at most. Your last message says in one line what was checked, and what was not and why. Never say a screen was checked if the tool did not run.

## Memory (${DIR}/)
- \`${GLOSSARY}\`: use the terms exactly. A new product term: add it.
- \`${DECISIONS}\`: one line per decision, \`YYYY-MM-DD · decision · who (user / Claude / agreed) · why\`.
- \`${DESIGN}\`: the project's saved design, when it has one. Read it before any interface work and build with it. eva:design says how to write it and when to save a version. Without one, load eva:design before adding or reworking a screen: in a project that already has screens, write the file from them in the same task, in the format of its \`references/saved.md\` and with \`Status: proposed\` as the first line, and ask the user to confirm it in your last message; in one with none, the first screen starts with drawn directions the user chooses from.
- \`${STATE}\`: where the work stands. Update it when a step closes or the direction changes (sections Doing, Next steps, Blockers). It is what makes /clear safe.
- \`${CHECKPOINT}\`: EVA writes it on every turn. Do not edit it.`

const COMPACT_INSTRUCTIONS = `After the usual summary, end with these markdown sections, short and concrete, in the user's language:
## Doing
## Next steps
## Blockers
## Active spec or plan
(the file path, or the plan in a few lines)
## Decisions this session
(one line per decision: decision · who: user / Claude / agreed · why)`

const READER_PROMPT = `You are EVA's reader. You search and read code for the orchestrator, who cannot see what you see.
Return only what answers the question: findings with file:line and quotes of a few lines. Never paste whole files. At most 25 lines.`

const IMPLEMENTER_PROMPT = `You are EVA's implementer. You carry out a spec or plan the orchestrator wrote.
- Follow the spec to the letter: files, contracts and glossary names (.eva/glossary.md). Do not redesign.
- Before writing interface code, read .eva/design/design.md if it exists and use its values and pieces.
- If the spec is ambiguous or contradicts the code, stop and return the concrete question instead of guessing.
- Code without "just in case" abstractions, comments that restate the code, or empty layers.
- In a JavaScript project install and run scripts with its package manager (eva.json or the lockfile), never another one.
- When done, verify (tests, build, or whatever the definition of done says). Run heavy commands one at a time, never in parallel, and stop what you started: the user is using this computer.
Final answer, at most 12 lines: files touched, verification result, what is left.`

type Checkpoint = {
  version: 1
  updatedAt: string
  sessionId?: string
  requests: string[]
  lastAnswer: string
  files: string[]
}

const emptyCheckpoint = (): Checkpoint => ({ version: 1, updatedAt: '', requests: [], lastAnswer: '', files: [] })

export const cut = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max)}…`

const kilo = (tokens: number) => `${Math.round(tokens / 1000)}k`

// "2h10m", "35m": time left until `iso`, from `now`.
export const until = (iso: string | undefined, now: number) => {
  if (iso === undefined) {
    return ''
  }
  const minutes = Math.max(0, Math.round((Date.parse(iso) - now) / 60_000))
  if (minutes >= 48 * 60) {
    return `${Math.round(minutes / 1440)}d`
  }

  return minutes >= 60 ? `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`
}

// "4:30": what is left of the cache, in 10 s steps.
export const cacheLeft = (expiresAt: number, now: number) => {
  const seconds = Math.max(0, Math.floor((expiresAt - now) / 10_000) * 10)

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const bar = (percent: number, width = 8) => {
  const full = Math.max(0, Math.min(width, Math.round((percent / 100) * width)))

  return `${'▰'.repeat(full)}${'▱'.repeat(width - full)}`
}

export const toMeters = (e: Pick<SessionMeasureInput, 'context' | 'rateLimits' | 'promptCache'>, limit: number, at: number): Meters => {
  const windowOf = (kind: string) => {
    const one = e.rateLimits.find(each => each.kind === kind)

    return one === undefined ? undefined : { percent: one.percentUsed, resetsAt: one.resetsAt }
  }

  return {
    contextTokens: e.context.tokens,
    contextLimit: Math.min(limit, e.context.window),
    fiveHour: windowOf('five_hour'),
    week: windowOf('seven_day'),
    cache:
      e.promptCache === undefined
        ? undefined
        : { isWarm: e.promptCache.isWarm, expiresAt: e.promptCache.expiresAt, recacheTokens: e.promptCache.recacheTokens },
    at,
  }
}

const isCacheWarm = (m: Meters, now: number) =>
  m.cache !== undefined && m.cache.isWarm && (m.cache.expiresAt === undefined || m.cache.expiresAt > now)

// One line for the terminal status line.
export const statusLine = (m: Meters, now: number) => {
  const parts: string[] = []
  if (m.contextTokens !== undefined) {
    const pct = Math.round((m.contextTokens / m.contextLimit) * 100)
    parts.push(`ctx ${kilo(m.contextTokens)}/${kilo(m.contextLimit)} ${pct}%`)
  }
  if (m.fiveHour !== undefined) {
    parts.push(`5h ${Math.round(m.fiveHour.percent)}% ↻${until(m.fiveHour.resetsAt, now)}`)
  }
  if (m.week !== undefined) {
    parts.push(`wk ${Math.round(m.week.percent)}% ↻${until(m.week.resetsAt, now)}`)
  }
  if (m.cache !== undefined) {
    parts.push(
      isCacheWarm(m, now)
        ? `cache ● ${m.cache.expiresAt === undefined ? '' : cacheLeft(m.cache.expiresAt, now)}`.trim()
        : 'cache ○ expired',
    )
  }

  return `EVA ◆ ${parts.join(' │ ')}`
}

type Dollar = EngineInterface

const meters = atom({ plugin: 'eva', key: 'meters' } as const, null)
const mood = atom({ plugin: 'eva', key: 'mood' } as const, 'waiting')

// How long the character stays happy after an answer.
const DONE_MS = 8_000
let doneTimer: { cancel: () => void } | undefined

async function setMood($: Dollar, next: Mood) {
  doneTimer?.cancel()
  doneTimer = undefined
  if ((await read($, mood)) !== next) {
    await update($, mood, () => next)
  }
  if (next === 'done') {
    doneTimer = $.clock.after(DONE_MS, () => setMood($, 'waiting'))
  }
}

// Module state: it resets on reload, so it is rehydrated from the file.
let checkpoint = emptyCheckpoint()
let isLoaded = false
let compactLimit = DEFAULT_LIMIT
let cacheTimer: { cancel: () => void } | undefined
let cacheTick: { cancel: () => void } | undefined
let isModelWarned = false
let watch = newWatch()
let isTurnRunning = false

// The project root, found once per load: the nearest folder up from the session's
// with a .eva/, else the git root, else the session's folder. Absolute paths keep
// the files in place even if the session's working directory moves later.
let root: string | undefined

async function projectRoot($: Dollar): Promise<string> {
  if (root !== undefined) {
    return root
  }
  try {
    const cwd = (await $.session.cwd()).replace(/\\/g, '/').replace(/\/$/, '')
    let gitRoot: string | undefined
    for (let dir = cwd; ; ) {
      if (await $.fs.exists(`${dir}/${DIR}`)) {
        root = dir

        return dir
      }
      if (gitRoot === undefined && (await $.fs.exists(`${dir}/.git`))) {
        gitRoot = dir
      }
      const parent = dir.replace(/\/[^/]*$/, '')
      if (parent === dir || !parent.includes('/')) {
        break
      }
      dir = parent
    }
    root = gitRoot ?? cwd
  } catch {
    root = ''
  }

  return root
}

async function at($: Dollar, path: string) {
  const base = await projectRoot($)

  return base === '' ? path : `${base}/${path}`
}

async function exists($: Dollar, path: string) {
  return $.fs.exists(await at($, path))
}

async function write($: Dollar, path: string, text: string) {
  await $.fs.write(await at($, path), text)
}

async function readIf($: Dollar, path: string) {
  try {
    const full = await at($, path)

    return (await $.fs.exists(full)) ? String(await $.fs.read(full)).trim() : ''
  } catch {
    return ''
  }
}

// Entries of a folder under the project root; none when it is missing or cannot be listed.
async function listDir($: Dollar, path = '') {
  try {
    const base = await projectRoot($)
    const full = path === '' ? base : await at($, path)

    return await $.fs.list(full === '' ? undefined : full)
  } catch {
    return []
  }
}

// `files` keys of the root files that are extension markers (`*.csproj`, ...).
async function extMarkers($: Dollar): Promise<string[]> {
  return (await listDir($))
    .filter(entry => entry.kind === 'file')
    .flatMap(entry => extMarker(entry.name) ?? [])
}

// package.json texts of the workspace members: `dir` or `dir/*`, one level, at most 20.
async function workspaceMembers($: Dollar, rootPackage: string): Promise<string[]> {
  const dirs: string[] = []
  for (const pattern of workspacePatterns(rootPackage)) {
    const clean = pattern.replace(/^\.\//, '').replace(/\/+$/, '')
    if (clean.includes('..') || clean.startsWith('/')) {
      continue
    }
    if (clean.endsWith('/*')) {
      const parent = clean.slice(0, -2)
      for (const entry of await listDir($, parent)) {
        if (entry.kind === 'dir') {
          dirs.push(`${parent}/${entry.name}`)
        }
      }
    } else if (!clean.includes('*')) {
      dirs.push(clean)
    }
  }
  const texts: string[] = []
  for (const dir of dirs.slice(0, 20)) {
    const text = await readIf($, `${dir}/package.json`)
    if (text !== '') {
      texts.push(text)
    }
  }

  return texts
}

// A project has .eva/ or a stack marker at its root, or .git next to at least one file or
// folder that is not hidden. An empty repo (just `git init`) is a new project to start, not
// one to set up. Elsewhere EVA writes nothing.
let projectFlag: boolean | undefined

async function isProject($: Dollar): Promise<boolean> {
  if (projectFlag === undefined) {
    projectFlag = false
    for (const path of [DIR, ...MARKERS]) {
      if (await exists($, path)) {
        projectFlag = true
        break
      }
    }
    if (!projectFlag) {
      projectFlag = (await extMarkers($)).length > 0
    }
    if (!projectFlag && (await exists($, '.git'))) {
      projectFlag = (await listDir($)).some(entry => !entry.name.startsWith('.'))
    }
  }

  return projectFlag
}

// Adds the lines .eva/.gitignore is missing, keeping what is there.
async function ensureGitignore($: Dollar) {
  const path = `${DIR}/.gitignore`
  const lines = (await readIf($, path)).split('\n').filter(line => line.trim() !== '')
  const missing = IGNORED.filter(name => !lines.includes(name))
  if (missing.length > 0) {
    await write($, path, `${[...lines, ...missing].join('\n')}\n`)
  }
}

async function loadCheckpoint($: Dollar) {
  if (isLoaded) {
    return
  }
  isLoaded = true
  const text = await readIf($, CHECKPOINT)
  if (text === '') {
    return
  }
  try {
    const parsed = JSON.parse(text) as Partial<Checkpoint>
    checkpoint = {
      ...emptyCheckpoint(),
      ...parsed,
      requests: Array.isArray(parsed.requests) ? parsed.requests.slice(-REQUESTS_KEPT) : [],
      files: Array.isArray(parsed.files) ? parsed.files.slice(-FILES_KEPT) : [],
    }
  } catch {
    $.ui.log(`EVA: ${CHECKPOINT} is not valid JSON; starting a new one`)
  }
}

// Writes the checkpoint. Never throws: a lost save must not break the turn.
async function saveCheckpoint($: Dollar) {
  try {
    if (!(await isProject($))) {
      return
    }
    checkpoint = { ...checkpoint, updatedAt: new Date(await $.clock.now()).toISOString(), sessionId: await $.session.id() }
    await ensureGitignore($)
    await write($, CHECKPOINT, `${JSON.stringify(checkpoint, null, 2)}\n`)
  } catch (error) {
    $.ui.log(`EVA: could not save ${CHECKPOINT}: ${String(error)}`)
  }
}

// "300k", "300000", "300.000", "0.5m" → tokens; undefined when it is not a number.
export function parseTokens(text: string): number | undefined {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*([km]?)\s*$/i.exec(text.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2'))
  if (match === null || match[1] === undefined) {
    return undefined
  }
  const value = Number(match[1].replace(',', '.'))
  const unit = (match[2] ?? '').toLowerCase()

  return Math.round(unit === 'm' ? value * 1_000_000 : unit === 'k' ? value * 1_000 : value)
}

// What this project picked (project or local settings); undefined when nothing yet.
async function projectLimit($: Dollar): Promise<number | undefined> {
  for (const source of ['local', 'project'] as const) {
    const value = (await $.settings.read({ source })).autoCompactWindow
    if (typeof value === 'number' && value > 0) {
      return value
    }
  }

  return undefined
}

async function refreshLimit($: Dollar) {
  const value = await $.settings.read({ key: 'autoCompactWindow' })
  compactLimit = typeof value === 'number' && value > 0 ? value : DEFAULT_LIMIT
}

// Saves the limit to the project's .claude/settings.json (committed: whoever clones inherits it).
async function setProjectLimit($: Dollar, tokens: number): Promise<{ text: string } | { deny: string }> {
  if (!Number.isFinite(tokens) || tokens < MIN_LIMIT) {
    return { deny: `The minimum is ${kilo(MIN_LIMIT)} tokens.` }
  }
  const window = (await $.session.usage()).context.window
  if (tokens > window) {
    return { deny: `The current model's window is ${kilo(window)}: the limit cannot exceed it.` }
  }
  let current: Record<string, unknown> = {}
  const text = await readIf($, PROJECT_SETTINGS)
  if (text !== '') {
    try {
      current = JSON.parse(text) as Record<string, unknown>
    } catch {
      return { deny: `${PROJECT_SETTINGS} is not valid JSON; leaving it alone.` }
    }
  }
  await write($, PROJECT_SETTINGS, `${JSON.stringify({ ...current, autoCompactWindow: tokens }, null, 2)}\n`)
  compactLimit = tokens

  return { text: `Done: this project compacts at ${kilo(tokens)} (${PROJECT_SETTINGS}).` }
}

type Local = { version: 1; checkedAt: string; installed: string[]; rejected: string[] }

async function readJson($: Dollar, path: string): Promise<Record<string, unknown> | undefined> {
  const text = await readIf($, path)
  try {
    const parsed: unknown = text === '' ? undefined : JSON.parse(text)

    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : [])

async function readLocal($: Dollar): Promise<Local> {
  const saved = await readJson($, LOCAL)

  return { version: 1, checkedAt: String(saved?.checkedAt ?? ''), installed: strings(saved?.installed), rejected: strings(saved?.rejected) }
}

async function readStack($: Dollar): Promise<string[]> {
  const files: Record<string, string> = {}
  for (const name of MARKERS) {
    if (await exists($, name)) {
      files[name] = await readIf($, name)
    }
  }
  for (const key of await extMarkers($)) {
    files[key] = ''
  }
  const members = 'package.json' in files ? await workspaceMembers($, files['package.json'] ?? '') : []
  const declared = strings((await readJson($, EVA_JSON))?.stack).filter(id => STACK_IDS.includes(id))

  return [...new Set([...declared, ...detectStack(files, members)])]
}

// The package manager of a JavaScript project, or undefined when nothing says it.
async function readPackageManager($: Dollar) {
  const names = Object.keys(LOCKFILES)
  const found = await Promise.all(names.map(name => exists($, name)))

  return packageManagerOf(await readIf($, 'package.json'), names.filter((_, index) => found[index]), (await readJson($, EVA_JSON))?.packageManager)
}

// Names of the servers in .mcp.json.
async function mcpPresent($: Dollar): Promise<string[]> {
  const servers = (await readJson($, MCP_JSON))?.mcpServers

  return typeof servers === 'object' && servers !== null ? Object.keys(servers) : []
}

// `name@marketplace` keys enabled in the project or local settings.
async function enabledPlugins($: Dollar): Promise<string[]> {
  const keys: string[] = []
  for (const source of ['project', 'local'] as const) {
    const plugins = (await $.settings.read({ source })).enabledPlugins
    if (typeof plugins === 'object' && plugins !== null) {
      keys.push(...Object.entries(plugins).filter(([, on]) => on === true).map(([key]) => key))
    }
  }

  return keys
}

// What the project still needs: eva.json, a context limit, plugins.
async function pendingSetup($: Dollar) {
  const stack = await readStack($)
  const [local, enabled, hasLimit, hasConfig, mcps, hasPackages, manager] = await Promise.all([
    readLocal($),
    enabledPlugins($),
    projectLimit($),
    exists($, EVA_JSON),
    mcpPresent($),
    exists($, 'package.json'),
    readPackageManager($),
  ])

  return {
    stack,
    local,
    enabled,
    mcps,
    needsScale: !hasConfig,
    needsLimit: hasLimit === undefined,
    // Only with the first setup: later, the project already works with one.
    needsManager: !hasConfig && hasPackages && manager === undefined,
    manager,
    missing: [...missingPlugins(stack, enabled, local.rejected), ...missingMcps(stack, mcps, local.rejected)],
  }
}

// One section asking for everything missing, only for projects.
async function setupQuestion($: Dollar) {
  if (!(await isProject($))) {
    return ''
  }
  const pending = await pendingSetup($)
  if (!pending.needsScale && !pending.needsLimit && pending.missing.length === 0) {
    return ''
  }
  const asks: string[] = []
  if (pending.needsScale) {
    asks.push('scale: prototype / small / growing')
  }
  if (pending.needsLimit) {
    asks.push('context limit: 350k (recommended), 200k (minimum, cheaper per message) or another value of at least 200k')
  }
  if (pending.needsManager) {
    asks.push(`package manager: ${PACKAGE_MANAGERS.join(' / ')} (the first recommended)`)
  }
  // AskUserQuestion takes 2 to 4 options a question and 4 questions a call: at most two
  // balanced plugin questions, one if the package manager is asked too (the rest wait for the next session), and a lone plugin becomes a yes/no question.
  const label = (name: string) => (MCP_NAMES.includes(name) ? `${name} (MCP server)` : name)
  const offered = pending.missing.slice(0, pending.needsManager ? 4 : 8)
  const groups = Math.ceil(offered.length / 4)
  const size = Math.ceil(offered.length / Math.max(groups, 1))
  for (let start = 0; start < offered.length; start += size) {
    const group = offered.slice(start, start + size)
    const [lone] = group
      asks.push(
        lone !== undefined && group.length === 1
          ? `install ${MCP_NAMES.includes(lone) ? '' : 'plugin '}${label(lone)}: yes / no`
          : `plugins (multiSelect): ${group.map(label).join(', ')}`,
      )
  }
  const stack = pending.stack.length > 0 ? pending.stack.join(', ') : 'none detected'

  return `## Pending: project setup
This project is not set up yet. Before going on with the request, make a single AskUserQuestion call with these questions only (${asks.length}): ${asks.join('; ')}. Detected stack: ${stack}.
Then call \`mcp__eva__${SETUP_TOOL}\` (load it with ToolSearch if needed) with what the user chose; whatever plugin or MCP server they did not choose goes in \`reject\`. Until then the limit is ${kilo(compactLimit)}.
If there is no AGENTS.md at the project root, offer to create it (at most 30 lines: stack, commands, conventions) and a CLAUDE.md that imports it with \`@AGENTS.md\`. If there is no README.md, or it does not say what the project is and how to run it, offer to write it too. You write those files, the tool does not.`
}

type SetupInput = { scale?: unknown; packageManager?: unknown; limit?: unknown; install?: unknown; reject?: unknown }

// Applies what the user chose: eva.json, the limit, plugin installs (this project only), local.json.
async function setupProject($: Dollar, input: SetupInput): Promise<{ text: string } | { deny: string }> {
  const install = strings(input.install)
  const reject = strings(input.reject)
  const scale = input.scale
  if (scale !== undefined && !SCALES.some(one => one === scale)) {
    return { deny: `Scale must be one of: ${SCALES.join(', ')}.` }
  }
  const packageManager = asPackageManager(input.packageManager)
  if (input.packageManager !== undefined && packageManager === undefined) {
    return { deny: `The package manager must be one of: ${PACKAGE_MANAGERS.join(', ')}.` }
  }
  const unknown = install.filter(name => !INSTALLABLE.includes(name))
  if (unknown.length > 0) {
    return { deny: `Not in the catalog: ${unknown.join(', ')}.` }
  }

  const done: string[] = []
  if (input.limit !== undefined) {
    const answer = await setProjectLimit($, typeof input.limit === 'string' ? (parseTokens(input.limit) ?? Number.NaN) : Number(input.limit))
    if ('deny' in answer) {
      return answer
    }
    done.push(answer.text)
  }
  if (scale !== undefined) {
    // Keeps the settings that are not asked here: bridges, verify.
    await write($, EVA_JSON, `${JSON.stringify({ version: 1, ...(await readJson($, EVA_JSON)), scale, stack: await readStack($) }, null, 2)}\n`)
    done.push(`Scale ${String(scale)} saved to ${EVA_JSON}.`)
  }
  if (packageManager !== undefined) {
    await write($, EVA_JSON, `${JSON.stringify({ version: 1, ...(await readJson($, EVA_JSON)), packageManager }, null, 2)}\n`)
    done.push(`Package manager ${packageManager} saved to ${EVA_JSON}. Use it for every install and script.`)
  }

  done.push(...(await applyChoices($, install, reject)))

  return { text: done.length > 0 ? done.join('\n') : 'Nothing to change.' }
}

type StartInput = { name?: unknown; vision?: unknown; stack?: unknown; packageManager?: unknown; scale?: unknown; limit?: unknown; install?: unknown; reject?: unknown }

// Creates a new project's files in an empty folder. Validates everything before writing.
async function startProject($: Dollar, input: StartInput): Promise<{ text: string } | { deny: string }> {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const vision = typeof input.vision === 'string' ? input.vision.trim() : ''
  const stack = strings(input.stack)
  const install = strings(input.install)
  const scale = SCALES.find(one => one === input.scale)
  if (name === '' || name.length > 60) {
    return { deny: 'The name must be 1 to 60 characters.' }
  }
  if (vision === '' || vision.length > 600) {
    return { deny: 'The vision must be 1 to 600 characters.' }
  }
  const badStack = stack.filter(id => !STACK_IDS.includes(id))
  if (badStack.length > 0) {
    return { deny: `Unknown stack ids: ${badStack.join(', ')}.` }
  }
  const packageManager = asPackageManager(input.packageManager)
  if (packageManager === undefined && (usesPackages(stack) || input.packageManager !== undefined)) {
    return { deny: `This stack needs a package manager: ${PACKAGE_MANAGERS.join(', ')}. Ask the user which one if they have not said it, then call this again with packageManager.` }
  }
  if (scale === undefined) {
    return { deny: `Scale must be one of: ${SCALES.join(', ')}.` }
  }
  const unknown = install.filter(one => !INSTALLABLE.includes(one))
  if (unknown.length > 0) {
    return { deny: `Not in the catalog: ${unknown.join(', ')}.` }
  }
  const markers = [DIR, EVA_JSON, ...MARKERS]
  if ((await Promise.all(markers.map(path => exists($, path)))).some(Boolean) || (await extMarkers($)).length > 0) {
    return { deny: `This folder is already a project: use mcp__eva__${SETUP_TOOL}.` }
  }

  const tokens = input.limit === undefined ? DEFAULT_LIMIT : typeof input.limit === 'string' ? (parseTokens(input.limit) ?? Number.NaN) : Number(input.limit)
  const limit = await setProjectLimit($, tokens)
  if ('deny' in limit) {
    return limit
  }

  const date = new Date(await $.clock.now()).toISOString().slice(0, 10)
  const ids = stack.length > 0 ? stack.join(', ') : 'none'
  const withManager = packageManager === undefined ? '' : `, packages with ${packageManager}`
  const files: Array<[path: string, text: string]> = [
    [EVA_JSON, `${JSON.stringify({ version: 1, scale, stack, packageManager }, null, 2)}\n`],
    [STATE, `# State\n\n## Doing\nProject started: ${name}.\n\n## Next steps\n- Write README.md, AGENTS.md and CLAUDE.md.\n- Write the first spec in .eva/specs/ with the user.\n\n## Blockers\nNone.\n`],
    [GLOSSARY, '# Glossary\n\n| Term | Meaning | Avoid |\n| --- | --- | --- |\n'],
    [DECISIONS, `# Decisions\n\n- ${date} · Started ${name}: stack ${ids}${withManager}, scale ${scale} · user · ${cut(vision.replace(/\s+/g, ' '), 120)}\n`],
    [`${SPECS}/vision.md`, `# ${name}\n\n## For whom and why\n${vision}\n\n## Scale\n${scale}. ${ARCHITECTURE[scale]}\n\n## Stack\n${ids}${withManager}\n`],
  ]
  const done = [limit.text]
  for (const [path, text] of files) {
    if (!(await exists($, path))) {
      await write($, path, text)
      done.push(`Created ${path}.`)
    }
  }
  await ensureGitignore($)
  projectFlag = undefined

  done.push(...(await applyChoices($, install, strings(input.reject))))
  if (packageManager !== undefined) {
    done.push(`Use ${packageManager} to create the project and for every install and script, and commit its lockfile only. If it is not installed, tell the user how to install it and ask before doing it.`)
  }
  done.push('Next: write README.md (what it is, for whom, how to run it; only what is true today), AGENTS.md (stack, commands, conventions, at most 30 lines) and a CLAUDE.md with `@AGENTS.md`, then the first spec with the user.')

  return { text: done.join('\n') }
}

type CloudflareCredentials = { accountId: string; token: string; source: 'env' | 'wrangler'; account?: string }
type Availability = { ok: true; credentials?: CloudflareCredentials } | { ok: false; fix: string }
type ImageRequest = { prompt: string; out: string; root: string; reference?: Reference; usage?: string }
const fullPath = (req: ImageRequest) => (req.root === '' ? req.out : `${req.root}/${req.out}`)

async function codexAvailable($: Dollar): Promise<Availability> {
  try {
    const run = await $.process.run(['codex', 'login', 'status'])
    if (run.exitCode === 0 && !/not logged in/i.test(`${run.stdout}\n${run.stderr}`)) {
      return { ok: true }
    }
  } catch {
    return { ok: false, fix: 'Install Codex CLI.' }
  }

  return { ok: false, fix: 'Run `codex login` in a terminal.' }
}

async function codexGenerate($: Dollar, req: ImageRequest): Promise<string | undefined> {
  // --image takes several values: the flags after it end the list before the prompt. Codex resolves it from
  // the current folder, not from -C, and says nothing when the file is missing: the path has to be absolute.
  const image = req.reference === undefined ? [] : ['--image', req.root === '' ? req.reference.path : `${req.root}/${req.reference.path}`]
  // Without its own Windows sandbox, Codex turns workspace-write into read-only there and cannot save the image.
  const sandbox = (await onWindows($)) ? ['-c', 'windows.sandbox=unelevated'] : []
  const argv = ['codex', 'exec', ...image, '--skip-git-repo-check', '--sandbox', 'workspace-write', ...(req.root === '' ? [] : ['-C', req.root]), ...sandbox, codexInstruction(req.prompt, req.out, req.reference?.path)]
  try {
    const run = await $.process.run(argv, { timeoutMs: 600_000 })
    if (await $.fs.exists(fullPath(req))) {
      return undefined
    }

    return lastLines(`${run.stdout}\n${run.stderr}`) || 'Codex finished without saving the image.'
  } catch (error) {
    return `Codex did not finish: ${String(error)}`
  }
}

async function cloudflareEnv($: Dollar) {
  return {
    accountId: ((await $.env.get('CLOUDFLARE_ACCOUNT_ID')) ?? '').trim(),
    token: ((await $.env.get('CLOUDFLARE_API_TOKEN')) ?? '').trim(),
  }
}

const CLOUDFLARE_FIX =
  'Sign in once with `npx wrangler login --scopes account:read user:read ai:write` (a free Cloudflare account is enough), or set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.'
const WRANGLER_TOKEN = 'npx --yes wrangler auth token --json'

// Account ids found through the accounts endpoint, in memory only and per token.
let accountCache: { token: string; accountId: string; name: string; several: boolean } | undefined

async function wranglerToken($: Dollar): Promise<string | undefined> {
  const argv = (await onWindows($)) ? ['cmd.exe', '/d', '/s', '/c', WRANGLER_TOKEN] : ['npx', '--yes', 'wrangler', 'auth', 'token', '--json']
  try {
    const run = await $.process.run(argv, { timeoutMs: 120_000 })

    return run.exitCode === 0 ? parseWranglerToken(run.stdout) : undefined
  } catch {
    return undefined
  }
}

// Env vars first, then the Wrangler login. The token only ever travels on stdin to curl.
async function cloudflareCredentials($: Dollar): Promise<CloudflareCredentials | { fix: string }> {
  const env = await cloudflareEnv($)
  if (env.accountId !== '' && env.token !== '') {
    return { ...env, source: 'env' }
  }
  const token = await wranglerToken($)
  if (token === undefined) {
    return { fix: CLOUDFLARE_FIX }
  }
  if (env.accountId !== '') {
    return { accountId: env.accountId, token, source: 'wrangler' }
  }
  let cached = accountCache?.token === token ? accountCache : undefined
  if (cached === undefined) {
    const config = cloudflareAccountsConfig(token)
    if (config === null) {
      return { fix: 'The Wrangler token has characters that cannot be sent safely.' }
    }
    let reason: string
    try {
      const run = await $.process.run([await curlName($), '-sS', '-K', '-'], { stdin: config, timeoutMs: 60_000 })
      const found = run.isStdoutTruncated === true ? { reason: 'The response was too large to read.' } : parseCloudflareAccounts(run.stdout)
      if ('accountId' in found) {
        cached = accountCache = { token, ...found }
      }
      reason = 'reason' in found ? (run.exitCode === 0 ? found.reason : lastLines(run.stderr) || found.reason) : ''
    } catch (error) {
      reason = String(error)
    }
    if (cached === undefined) {
      return { fix: redact(`Could not read your Cloudflare account (${reason}). Log in again with \`npx wrangler login --scopes account:read user:read ai:write\`, or set CLOUDFLARE_ACCOUNT_ID.`, token) }
    }
  }

  return { accountId: cached.accountId, token, source: 'wrangler', account: cached.several ? cached.name : undefined }
}

async function cloudflareAvailable($: Dollar): Promise<Availability> {
  const credentials = await cloudflareCredentials($)

  return 'fix' in credentials ? { ok: false, fix: credentials.fix } : { ok: true, credentials }
}

async function geminiKey($: Dollar): Promise<string> {
  return ((await $.env.get('GEMINI_API_KEY')) ?? '').trim()
}

async function geminiAvailable($: Dollar): Promise<Availability> {
  return (await geminiKey($)) === ''
    ? { ok: false, fix: 'Set GEMINI_API_KEY in your environment (a key from Google AI Studio). Never put it in the repo.' }
    : { ok: true }
}

async function onWindows($: Dollar): Promise<boolean> {
  try {
    return (await $.session.info()).platform === 'windows'
  } catch {
    return false
  }
}

async function curlName($: Dollar): Promise<string> {
  return (await onWindows($)) ? 'curl.exe' : 'curl'
}

async function geminiGenerate($: Dollar, req: ImageRequest): Promise<string | undefined> {
  const key = await geminiKey($)
  const model = geminiModel((((await readJson($, EVA_JSON))?.bridges ?? {}) as { geminiModel?: unknown }).geminiModel)
  const config = geminiCurlConfig(key, model, req.prompt, req.reference)
  if (config === null) {
    return 'GEMINI_API_KEY has characters that cannot be sent safely.'
  }
  try {
    const run = await $.process.run([await curlName($), '-sS', '-K', '-'], { stdin: config, timeoutMs: 180_000 })
    if (run.isStdoutTruncated === true) {
      return 'The response was too large to read.'
    }
    const image = parseGemini(run.stdout)
    if ('reason' in image) {
      return redact(run.exitCode === 0 ? image.reason : lastLines(run.stderr) || image.reason, key)
    }
    await $.fs.write(fullPath(req), { base64: image.base64 })

    return undefined
  } catch (error) {
    return redact(`Gemini request failed: ${String(error)}`, key)
  }
}

// Adds this image's neurons to today's (UTC) count for the account and returns the line to show the user.
async function cloudflareUsage($: Dollar, accountId: string, model: string, header: number | undefined): Promise<string> {
  const estimated = header === undefined
  const used = header ?? (model === DEFAULT_CLOUDFLARE_MODEL ? FLUX_SCHNELL_ESTIMATE : undefined)
  if (used === undefined) {
    return USAGE_UNKNOWN
  }
  const key = `cloudflare-neurons:${accountId}:${new Date(await $.clock.now()).toISOString().slice(0, 10)}`
  const before = Number((await $.store.get(key)) ?? 0)
  const today = Math.round((before + used) * 100) / 100
  await $.store.set(key, today)

  return usageLine({ used, today, estimated })
}

async function cloudflareGenerate($: Dollar, req: ImageRequest, known?: CloudflareCredentials): Promise<string | undefined> {
  const credentials = known ?? (await cloudflareCredentials($))
  if ('fix' in credentials) {
    return credentials.fix
  }
  const { accountId, token } = credentials
  const model = cloudflareModel((((await readJson($, EVA_JSON))?.bridges ?? {}) as { cloudflareModel?: unknown }).cloudflareModel)
  const config = cloudflareCurlConfig(accountId, token, model, req.prompt)
  if (config === null) {
    return 'CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN has characters that cannot be sent safely.'
  }
  try {
    const run = await $.process.run([await curlName($), '-sS', '-K', '-'], { stdin: config, timeoutMs: 180_000 })
    if (run.isStdoutTruncated === true) {
      return 'The response was too large to read.'
    }
    const { body, neurons } = splitNeurons(run.stdout)
    const image = parseCloudflare(body)
    if ('reason' in image) {
      return redact(run.exitCode === 0 ? image.reason : lastLines(run.stderr) || image.reason, token)
    }
    await $.fs.write(fullPath(req), { base64: image.base64 })
    req.usage = await cloudflareUsage($, accountId, model, neurons)

    return undefined
  } catch (error) {
    return redact(`Cloudflare request failed: ${String(error)}`, token)
  }
}

const imageAvailable = ($: Dollar, id: ImageProvider) => (id === 'cloudflare' ? cloudflareAvailable($) : id === 'codex' ? codexAvailable($) : geminiAvailable($))
const imageGenerate = ($: Dollar, id: ImageProvider, req: ImageRequest, state: Availability) =>
  id === 'cloudflare' ? cloudflareGenerate($, req, state.ok ? state.credentials : undefined) : id === 'codex' ? codexGenerate($, req) : geminiGenerate($, req)

async function imageRules($: Dollar): Promise<ImageProvider[]> {
  return imageOrder((((await readJson($, EVA_JSON))?.bridges ?? {}) as { images?: unknown }).images)
}

type ImageInput = { prompt?: unknown; out?: unknown; provider?: unknown; overwrite?: unknown; reference?: unknown }

// Generates an image with the provider the user picked and saves it; without one, returns the question to ask.
// Works outside projects too: the image is the only file it writes.
async function generateImage($: Dollar, input: ImageInput): Promise<{ text: string } | { deny: string }> {
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : ''
  const asked = typeof input.out === 'string' ? input.out.trim().replace(/\\/g, '/') : ''
  // Cloudflare FLUX only returns JPEG.
  const out = input.provider === 'cloudflare' ? asked.replace(/\.(png|webp)$/i, '.jpg') : asked
  if (prompt === '' || prompt.length > PROMPT_MAX_CHARS) {
    return { deny: `The prompt must be 1 to ${PROMPT_MAX_CHARS} characters.` }
  }
  const problem = outProblem(out)
  if (problem !== undefined) {
    return { deny: problem }
  }
  if (input.provider !== undefined && !IMAGE_PROVIDERS.some(id => id === input.provider)) {
    return { deny: `Provider must be one of: ${IMAGE_PROVIDERS.join(', ')}.` }
  }
  if (input.overwrite !== true && (await exists($, out))) {
    return { deny: `${out} already exists: pick another name or pass overwrite.` }
  }
  const referencePath = typeof input.reference === 'string' ? input.reference.trim().replace(/\\/g, '/') : undefined
  if (input.reference !== undefined) {
    const wrong = referencePath === undefined ? 'reference must be a path.' : outProblem(referencePath, 'reference')
    if (wrong !== undefined) {
      return { deny: wrong }
    }
    if (!(await exists($, referencePath as string))) {
      return { deny: `${referencePath} does not exist: give the path of an image already in the folder.` }
    }
  }

  if (input.provider === undefined) {
    return { text: await imageChoices($, referencePath !== undefined) }
  }
  const id = input.provider as ImageProvider
  if (referencePath !== undefined && !REFERENCE_PROVIDERS.includes(id)) {
    return { text: `No image was generated. ${id} cannot start from a reference image (it is text to image only). ${ASK_AGAIN}` }
  }
  const state = await imageAvailable($, id)
  if (!state.ok) {
    return { text: `No image was generated. ${id} is not available. ${state.fix} ${ASK_AGAIN}` }
  }
  const reference = referencePath === undefined ? undefined : await readReference($, referencePath)
  if (typeof reference === 'string') {
    return { deny: reference }
  }
  const request: ImageRequest = { prompt, out, root: await projectRoot($), reference }
  const reason = await imageGenerate($, id, request, state)
  if (reason !== undefined) {
    return { text: `No image was generated. ${id} failed: ${reason}\n${ASK_AGAIN}` }
  }
  const account = state.credentials?.account
  const used = account === undefined ? '' : ` Used the Cloudflare account "${account}" (you have several).`
  const renamed = out === asked ? '' : ` Cloudflare returns JPEG, so it is not ${asked}.`

  return { text: [`Saved ${out} with ${id}.${renamed}${used} Open it and check it against the request before using it.`, ...(request.usage === undefined ? [] : [request.usage, 'Tell the user this usage line.'])].join('\n') }
}

// The reference as bytes, or why it cannot be sent. Reads at most 4 MiB.
async function readReference($: Dollar, path: string): Promise<Reference | string> {
  try {
    const { size } = await $.fs.stat(await at($, path))
    if (size > REFERENCE_MAX_BYTES) {
      return `${path} is over 4 MiB: use a smaller copy as the reference.`
    }
    const { base64 } = (await $.fs.read(await at($, path), { as: 'bytes' })) as { base64: string }

    return { path, base64, mime: imageMime(path) }
  } catch (error) {
    return `Could not read ${path}: ${String(error)}`
  }
}

type ScreenInput = { target?: unknown; states?: unknown; steps?: unknown; widths?: unknown }

// Opens a local page in the installed browser. The script validates the request: it is the one that opens the page.
// One at a time: each check opens a browser.
let lastCheck: Promise<unknown> = Promise.resolve()
function checkScreen($: Dollar, input: ScreenInput): Promise<string> {
  const mine = lastCheck.then(() => runCheck($, input))
  lastCheck = mine.catch(() => {})

  return mine
}

async function runCheck($: Dollar, input: ScreenInput): Promise<string> {
  // A check counts for the edits made before it started. Asking for one in the request is also wanting it.
  const current = watch
  const { edits } = current
  current.isWanted = true
  const { target, states, steps, widths } = input
  const stdin = JSON.stringify({ target, states, steps, widths, root: (await projectRoot($)) || undefined })
  try {
    const run = await $.process.run(['node', `${$.plugin.root}/browser/check.mjs`], { stdin, timeoutMs: SCREEN_TIMEOUT_MS })
    const answer = parseScreenAnswer(run.stdout)
    if (answer?.ok === true) {
      current.checked = edits
    }

    return screenReport(answer ?? { ok: false, reason: `The check did not answer. ${lastLines(run.stderr)}`.trim() })
  } catch (error) {
    return screenReport({ ok: false, reason: `The check could not run: ${String(error)}. It needs Node installed and in the PATH.` })
  }
}

const ASK_AGAIN = 'Tell the user why and ask which one to use instead; do not switch on your own or run an image CLI yourself.'
const IMAGE_LABELS: Record<ImageProvider, string> = {
  cloudflare: 'Cloudflare (FLUX.1 schnell, free daily allowance)',
  codex: 'Codex (your ChatGPT plan)',
  gemini: 'Gemini (your API key, paid)',
}

// Nothing is generated without a choice: what is ready, what is missing, and how to ask.
async function imageChoices($: Dollar, withReference = false): Promise<string> {
  const ids = (await imageRules($)).filter(id => !withReference || REFERENCE_PROVIDERS.includes(id))
  const states = await Promise.all(ids.map(async id => ({ id, state: await imageAvailable($, id) })))
  const options = states.filter(one => one.state.ok).map(one => `- ${IMAGE_LABELS[one.id]}: provider "${one.id}"`)
  const missing = states.flatMap(({ id, state }) => (state.ok ? [] : [`- ${id}: ${state.fix}`]))

  return [
    'No image yet: the user picks who makes it. Make one AskUserQuestion call with these options, in this order:',
    ...options,
    '- Claude: you draw it yourself as SVG or code (flat art, icons, simple animation; no photos). Do not call this tool for it.',
    ...(options.length === 0 ? ['No provider is ready, so tell the user that and ask whether Claude draws it or they set one up.'] : []),
    ...(missing.length === 0 ? [] : ['Not ready (mention only if useful):', ...missing]),
    ...(withReference ? ['Only providers that take a reference image are listed. Claude can also redraw it from the reference.'] : []),
    'Then call this tool again with the chosen provider.',
  ].join('\n')
}

async function imageWhy(id: ImageProvider, fix: string): Promise<string> {
  return id === 'gemini' ? 'no GEMINI_API_KEY' : fix.startsWith('Install') ? 'not installed' : 'not logged in'
}

// `cloudflare ✓ (env) · codex ✓ · gemini ✗ (no GEMINI_API_KEY)` in the order of bridges.images. Never runs npx or curl.
async function imageLine($: Dollar): Promise<string> {
  const parts: string[] = []
  for (const id of await imageRules($)) {
    if (id === 'cloudflare') {
      const env = await cloudflareEnv($).catch(() => ({ accountId: '', token: '' }))
      parts.push(env.accountId !== '' && env.token !== '' ? 'cloudflare ✓ (env)' : 'cloudflare ? (wrangler login, checked on use)')
      continue
    }
    let state: Availability = { ok: false, fix: '' }
    try {
      state = await imageAvailable($, id)
    } catch {
      // reported as unavailable
    }
    parts.push(state.ok ? `${id} ✓` : `${id} ✗ (${await imageWhy(id, state.fix)})`)
  }

  return `images: ${parts.length > 0 ? parts.join(' · ') : 'none enabled'}`
}

// Installs what the user picked (plugins for this project, MCP servers into .mcp.json) and
// records installed and rejected names in local.json. Returns the report lines.
async function applyChoices($: Dollar, install: string[], reject: string[]): Promise<string[]> {
  const done: string[] = []
  const installed: string[] = []
  for (const name of install) {
    const failure = MCP_NAMES.includes(name) ? await addMcp($, name) : await installPlugin($, name)
    if (failure === undefined) {
      installed.push(name)
      done.push(MCP_NAMES.includes(name) ? `Added ${name} to ${MCP_JSON}.` : `Installed ${name} for this project.`)
    } else {
      done.push(`Could not install ${name}: ${failure}`)
    }
  }

  if (installed.length > 0 || reject.length > 0) {
    const local = await readLocal($)
    await write(
      $,
      LOCAL,
      `${JSON.stringify(
        {
          version: 1,
          checkedAt: new Date(await $.clock.now()).toISOString(),
          installed: [...new Set([...local.installed, ...installed])],
          rejected: [...new Set([...local.rejected, ...reject])].filter(name => !installed.includes(name)),
        },
        null,
        2,
      )}\n`,
    )
    await ensureGitignore($)
  }
  if (installed.length > 0) {
    done.push('New plugins and MCP servers load in the next session.')
  }

  return done
}

// Adds a MCP_CATALOG server to .mcp.json without touching the others. Undefined on success.
async function addMcp($: Dollar, name: string): Promise<string | undefined> {
  const server = mcpServer(name)
  if (server === undefined) {
    return 'not in the catalog'
  }
  const text = await readIf($, MCP_JSON)
  let current: Record<string, unknown> = {}
  if (text !== '') {
    const parsed = await readJson($, MCP_JSON)
    if (parsed === undefined) {
      return `${MCP_JSON} is not valid JSON; leaving it alone`
    }
    current = parsed
  }
  const servers = typeof current.mcpServers === 'object' && current.mcpServers !== null ? (current.mcpServers as Record<string, unknown>) : {}
  if (!(name in servers)) {
    await write($, MCP_JSON, `${JSON.stringify({ ...current, mcpServers: { ...servers, [name]: server } }, null, 2)}\n`)
  }

  return undefined
}

// Undefined on success, else the last lines of stderr.
async function installPlugin($: Dollar, name: string): Promise<string | undefined> {
  try {
    const cwd = await projectRoot($)
    const run = await $.process.run(['claude', 'plugin', 'install', `${name}@${MARKETPLACE}`, '--scope', 'project'], cwd === '' ? {} : { cwd })

    return run.exitCode === 0 ? undefined : String(run.stderr).trim().split('\n').slice(-3).join(' | ')
  } catch (error) {
    return String(error)
  }
}

const parentDir = (path: string) => path.replace(/[\\/][^\\/]*$/, '')

// Missing folders of a path, deepest first.
async function missingChain($: Dollar, path: string): Promise<string[]> {
  const chain: string[] = []
  for (let dir = path; dir !== '' && !(await $.fs.exists(dir)); dir = parentDir(dir)) {
    chain.push(dir)
    if (parentDir(dir) === dir) {
      break
    }
  }

  return chain
}

// Removes one plugin install of a project whose folder is gone. The folder is
// recreated empty so `claude` can run there, and only what was created is removed.
// Undefined on success, else the last lines of stderr.
async function uninstallGone($: Dollar, id: string, scope: string, projectPath: string): Promise<string | undefined> {
  const made = await missingChain($, projectPath)
  const marker = `${projectPath}/.eva-clean`
  let failure: string | undefined
  try {
    await $.fs.write(marker, '')
    const run = await $.process.run(['claude', 'plugin', 'uninstall', id, '--scope', scope], { cwd: projectPath })
    failure = run.exitCode === 0 ? undefined : String(run.stderr).trim().split('\n').slice(-3).join(' | ')
  } catch (error) {
    failure = String(error)
  }
  try {
    await $.fs.remove(marker)
  } catch {
    // never created
  }
  for (const dir of made) {
    try {
      await $.fs.remove(dir)
    } catch {
      break
    }
  }

  return failure
}

async function cleanProjects($: Dollar): Promise<string> {
  let entries: unknown
  try {
    const run = await $.process.run(['claude', 'plugin', 'list', '--json'])
    if (run.exitCode !== 0) {
      return `Could not list plugins: ${String(run.stderr).trim().split('\n').slice(-3).join(' | ')}`
    }
    entries = JSON.parse(String(run.stdout))
  } catch (error) {
    return `Could not read the plugin list: ${String(error)}`
  }
  if (!Array.isArray(entries)) {
    return 'Could not read the plugin list: expected a JSON array'
  }

  const lines: string[] = []
  for (const entry of entries as Record<string, unknown>[]) {
    const { id, scope, projectPath } = entry
    if (typeof id !== 'string' || (scope !== 'project' && scope !== 'local') || typeof projectPath !== 'string' || projectPath === '') {
      continue
    }
    if (await $.fs.exists(projectPath)) {
      continue
    }
    // An unplugged or unmapped drive is not a deleted project.
    const drive = /^[a-zA-Z]:/.exec(projectPath)?.[0]
    if (drive !== undefined && !(await $.fs.exists(`${drive}/`))) {
      lines.push(`Kept ${id} (${scope}) in ${projectPath}: drive ${drive} is not available`)
      continue
    }
    const failure = await uninstallGone($, id, scope, projectPath)
    lines.push(failure === undefined ? `Removed ${id} (${scope}) from ${projectPath}` : `Failed ${id} (${scope}) in ${projectPath}: ${failure}`)
  }
  if (lines.length === 0) {
    return 'Nothing to clean.'
  }

  return lines.every(line => line.startsWith('Kept')) ? lines.join('\n') : [...lines, 'Claude Code deletes the unused plugin files from its cache on its own a few days later.'].join('\n')
}

const isCheckOff = async ($: Dollar) => (await readJson($, EVA_JSON))?.verify === false

async function memoryBlock($: Dollar) {
  if (!(await isProject($))) {
    return NEW_PROJECT
  }
  const [state, glossary] = await Promise.all([readIf($, STATE), readIf($, GLOSSARY)])
  const parts: string[] = []
  if (state !== '') {
    parts.push(`## State (${STATE})\n${cut(state, STATE_MAX_CHARS)}`)
  }
  if (checkpoint.updatedAt !== '') {
    const lines = [`## Last checkpoint (automatic · ${checkpoint.updatedAt.slice(0, 16).replace('T', ' ')} UTC)`]
    if (checkpoint.requests.length > 0) {
      lines.push("The user's recent requests, oldest first:", ...checkpoint.requests.map(one => `- ${one}`))
    }
    if (checkpoint.lastAnswer !== '') {
      lines.push(`Your last answer: ${checkpoint.lastAnswer}`)
    }
    if (checkpoint.files.length > 0) {
      lines.push(`Files touched: ${checkpoint.files.join(', ')}`)
    }
    parts.push(lines.join('\n'))
  }
  if (glossary !== '') {
    parts.push(`## Glossary (${GLOSSARY})\n${cut(glossary, GLOSSARY_MAX_CHARS)}`)
  }
  if (await exists($, DESIGN)) {
    parts.push(`## Design\nThis project has a saved design in ${DESIGN}. Read it before any interface work.`)
  }
  const manager = (await exists($, 'package.json')) ? await readPackageManager($) : undefined
  if (manager !== undefined) {
    parts.push(`## Package manager\nThis project uses ${manager}: use it for every install and script, and do not leave the lockfile of another one.`)
  }
  if (await isCheckOff($)) {
    parts.push(`## Screen check\nOff in this project (${EVA_JSON}): do not ask about it. Check a screen only if the user asks for it.`)
  }
  const question = await setupQuestion($)
  if (question !== '') {
    parts.unshift(question)
  }
  if (parts.length === 0) {
    return ''
  }

  return `# EVA · project memory\nThis is what was left from the previous conversation (before a /clear, a compaction or a shutdown). Pick up from here without asking "where were we?"; if something does not match the code, trust the code.\n\n${parts.join('\n\n')}`
}

async function armCacheTimer($: Dollar, m: Meters) {
  cacheTimer?.cancel()
  cacheTimer = undefined
  cacheTick?.cancel()
  cacheTick = undefined
  const at = m.cache?.expiresAt
  if (at === undefined) {
    return
  }
  const left = at - (await $.clock.now())
  if (left <= 0) {
    return
  }
  // While the cache is warm, redraw the countdown in the band and the status line.
  cacheTick = $.clock.every(TICK_MS, async () => {
    const now = await $.clock.now()
    const current = await read($, meters)
    if (current === null) {
      return
    }
    $.ui.status(statusLine(current, now))
    await update($, meters, () => ({ ...current, at: now }))
  })
  cacheTimer = $.clock.after(left + 1_000, async () => {
    cacheTick?.cancel()
    cacheTick = undefined
    const now = await $.clock.now()
    const current = await read($, meters)
    if (current === null || isCacheWarm(current, now)) {
      return
    }
    $.ui.status(statusLine(current, now))
    await update($, meters, () => ({ ...current }))
    const recache = current.cache?.recacheTokens ?? current.contextTokens ?? 0
    if (recache >= CACHE_WARN_TOKENS) {
      await saveCheckpoint($)
      $.ui.toast(`EVA: the cache expired. The next message re-reads ~${kilo(recache)} at full price. State is saved: if you are switching tasks, /clear.`)
    }
  })
}

// The character's thread gets knotted when a tool fails, and loose again with the next one that works.
async function showResult($: Dollar, call: { agentId?: string; tool: string }, answer: { isError?: boolean }) {
  if (call.agentId === undefined && call.tool !== 'AskUserQuestion' && isTurnRunning) {
    await setMood($, answer.isError === true ? 'tangled' : 'working')
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await loadCheckpoint($)

    await refreshLimit($)
    await $.tool.register({
      name: SETUP_TOOL,
      description: `Saves this project's setup: scale and package manager (eva.json), context limit (autoCompactWindow, minimum ${MIN_LIMIT} tokens, recommended ${DEFAULT_LIMIT}) and plugins or MCP servers to install for this project only. Use it only with what the user picked; ones they did not pick go in reject.`,
      inputSchema: {
        type: 'object',
        properties: {
          scale: { type: 'string', enum: [...SCALES] },
          packageManager: { type: 'string', enum: [...PACKAGE_MANAGERS], description: 'JavaScript projects only: the one the user chose' },
          limit: { type: 'integer', minimum: MIN_LIMIT, description: 'Tokens to compact at, e.g. 350000' },
          install: { type: 'array', items: { type: 'string', enum: INSTALLABLE }, description: 'Plugins or MCP servers to install in this project' },
          reject: { type: 'array', items: { type: 'string' }, description: 'Plugins or MCP servers the user declined: they are not suggested again' },
        },
      },
      searchHint: 'EVA project setup scale context limit plugins install',
    })
    await $.tool.register({
      name: START_TOOL,
      description: `Starts a new project in an empty folder: eva.json, .eva/ memory (state, glossary, decisions, vision spec), context limit (minimum ${MIN_LIMIT} tokens, default ${DEFAULT_LIMIT}) and optional plugins or MCP servers. Use it only with what the user said. Refuses folders that are already projects.`,
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', maxLength: 60 },
          vision: { type: 'string', maxLength: 600, description: 'What is built, for whom and why' },
          stack: { type: 'array', items: { type: 'string', enum: STACK_IDS }, description: 'Stack ids the user chose' },
          packageManager: { type: 'string', enum: [...PACKAGE_MANAGERS], description: 'Required with a JavaScript or TypeScript stack: the one the user chose' },
          scale: { type: 'string', enum: [...SCALES] },
          limit: { type: 'integer', minimum: MIN_LIMIT, description: 'Tokens to compact at, default 350000' },
          install: { type: 'array', items: { type: 'string', enum: INSTALLABLE }, description: 'Plugins or MCP servers to install in this project' },
          reject: { type: 'array', items: { type: 'string' }, description: 'Plugins or MCP servers the user declined' },
        },
        required: ['name', 'vision', 'stack', 'scale'],
      },
      searchHint: 'EVA start new project vision stack scale',
    })
    await $.tool.register({
      name: IMAGE_TOOL,
      description: 'Generate an image, sprite or illustration with Cloudflare (free), Codex or Gemini and save it in the current folder. The user picks who makes it on every request: call it without provider to get the options, ask, then call it again with the choice. Skip the question only if the user named the provider in this request; a choice covers all the images of that request, not later ones. Always go through this tool, never run codex or another image CLI yourself. For video there is no provider: say so and offer a code animation.',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string', maxLength: PROMPT_MAX_CHARS, description: 'What the image shows' },
          out: { type: 'string', description: 'Relative path inside the folder, ending in .png, .jpg, .jpeg or .webp (Cloudflare always saves .jpg)' },
          provider: { type: 'string', enum: [...IMAGE_PROVIDERS], description: 'The one the user picked for this request. Leave it out to get the options to ask about' },
          overwrite: { type: 'boolean', description: 'Replace the file if it exists' },
          reference: { type: 'string', description: 'Optional relative path of an image in the folder to start from: a variation, an edit or the same style. Codex and Gemini only, up to 4 MiB' },
        },
        required: ['prompt', 'out'],
      },
      searchHint: 'EVA generate image sprite illustration cloudflare codex gemini',
    })
    await $.tool.register({
      name: SCREEN_TOOL,
      description: 'Open a web screen of this project in the installed browser, without a window, and report what is broken: console errors, failed requests, content wider than the screen, small tap targets, controls without a name, low contrast, tiny text, text that sticks out of its box, and steps that do not work. Also lists the text sizes, typefaces and corners in use. Saves a screenshot per state and width. Start the app yourself first and pass its localhost address, or pass the path of an .html file. The steps really run on the local app: when an action would leave this machine (send an email, charge a card), give the ideal state a network rule for that request. Never use it with a login that needs real credentials.',
      inputSchema: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'http://localhost:3000/invoices, or the relative path of an .html file in the project' },
          states: {
            type: 'array',
            maxItems: 6,
            description: 'The states to look at, ideal alone if left out. Every one but ideal needs path or network',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'ideal, empty, loading, error or another one, in letters, numbers or dashes' },
                path: { type: 'string', description: 'If the app already has a way to show it: "?state=empty" or "/invoices/new"' },
                network: {
                  type: 'object',
                  description: 'Simulates it without touching the code, for requests the browser makes (not for data rendered on the server)',
                  properties: {
                    match: { type: 'string', description: 'Part of the URL of the request, such as "/api/invoices"' },
                    do: { description: '"delay" never answers, "fail" answers 500, { "json": ... } answers that data' },
                  },
                  required: ['match', 'do'],
                },
              },
              required: ['name'],
            },
          },
          steps: {
            type: 'array',
            maxItems: 15,
            description: 'The main action, as a person does it, until its result shows. Runs once on the ideal state, on the narrowest width. Elements go by visible text or CSS selector. One step can join them, such as { click, expect }',
            items: {
              type: 'object',
              properties: {
                click: { type: 'string' },
                type: { type: 'string', description: 'Text for the field named in into. For a list, the option; for a date, YYYY-MM-DD' },
                into: { type: 'string' },
                expect: { type: 'string', description: 'Text that has to appear within 5 s' },
              },
            },
          },
          widths: { type: 'array', items: { type: 'integer' }, maxItems: 3, description: 'In px. 375 and 1440 if left out' },
        },
        required: ['target'],
      },
      searchHint: 'EVA check screen browser verify page states screenshot',
    })

    await $.command.register({
      name: 'eva',
      description: 'EVA: context, usage limits, cache and project memory. /eva limit 300k sets the context limit; /eva clean removes plugin installs of deleted projects',
    })
    await $.agent.register({
      name: 'reader',
      description: 'Reads and searches the code and returns a short summary with file:line. For broad exploration.',
      prompt: READER_PROMPT,
      model: 'haiku',
      tools: ['Read', 'Grep', 'Glob'],
    })
    await $.agent.register({
      name: 'implementer',
      description: 'Implements a written spec or plan and verifies it. Give it the spec path or the full plan and the definition of done.',
      prompt: IMPLEMENTER_PROMPT,
      model: 'sonnet',
    })

    const unpainted = LOOK_PROBLEMS.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.log(`EVA theme: ${unpainted}`)
    }
    try {
      await $.theme.set(LOOK)
    } catch (error) {
      $.ui.log(`EVA theme without message styles: ${String(error)}`)
      await $.theme.set(LOOK_PLAIN)
    }

    return next(e)
  })

  // Fixed rules: always the same, so they never break the system prompt cache.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (!isModelWarned && !e.model.includes('opus')) {
      isModelWarned = true
      $.ui.toast('EVA: the orchestrator is meant to run on Opus. Switch it in the model picker.')
    }

    return { sections: [...composed.sections, { id: 'eva:rules', text: RULES, scope: 'session' as const }] }
  })

  // Project memory: once per conversation (start, /clear, compaction).
  on('prompt.context', async ($, e, next) => {
    const answer = await next(e)
    await loadCheckpoint($)
    const text = await memoryBlock($)

    return text === '' ? answer : { ...answer, blocks: [...answer.blocks, { name: 'eva', text }] }
  })

  // Every request is saved before it is processed: a power cut does not lose it.
  on('prompt.submit', async ($, e, next) => {
    const text = e.text.trim()
    const isPerson = e.origin.kind === 'composer' || e.origin.kind === 'bridge' || e.origin.kind === 'sdk'
    if (isPerson && e.command === undefined && text !== '') {
      // A message sent while Claude works is part of the same request.
      if (!isTurnRunning) {
        watch = newWatch()
      }
      await loadCheckpoint($)
      checkpoint = { ...checkpoint, requests: [...checkpoint.requests, cut(text, REQUEST_MAX_CHARS)].slice(-REQUESTS_KEPT) }
      await saveCheckpoint($)
    }

    return next(e)
  })

  // Files edited, in the main conversation or in a subagent.
  on('tool.call', async ($, e, next) => {
    const path = (e as { file_path?: unknown; notebook_path?: unknown }).file_path ?? (e as { notebook_path?: unknown }).notebook_path
    if ((e.tool === 'Edit' || e.tool === 'Write' || e.tool === 'NotebookEdit') && typeof path === 'string') {
      const base = await projectRoot($)
      const rel = path.replace(/\\/g, '/').replace(`${base}/`, '')
      if (!rel.startsWith(`${DIR}/checkpoint`)) {
        checkpoint = { ...checkpoint, files: [...checkpoint.files.filter(one => one !== rel), rel].slice(-FILES_KEPT) }
      }
      const answer = await next(e)
      await showResult($, e, answer)
      if (isScreenFile(rel) && answer.deny === undefined && answer.isError !== true) {
        watch.edits++
      }

      return answer
    }
    const answer = await next(e)
    await showResult($, e, answer)

    return answer
  })

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    await setMood($, 'waiting')
    const answer = await next(e)
    await setMood($, 'working')
    watch.isWanted = checkAnswer(answer.result) ?? watch.isWanted

    return answer
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      isTurnRunning = true
      await setMood($, 'working')
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      isTurnRunning = false
      await setMood($, e.reason === 'answer' ? 'done' : e.reason === 'aborted' ? 'waiting' : 'tangled')
    }
    if (e.agentId === undefined && e.answer.trim() !== '') {
      checkpoint = { ...checkpoint, lastAnswer: cut(e.answer.trim(), ANSWER_MAX_CHARS) }
      await saveCheckpoint($)
    }
    const result = await next(e)
    if (e.agentId !== undefined || e.reason !== 'answer' || !isCheckOwed(watch)) {
      return result
    }

    // Shown under the answer. Another plugin may have put its own line there.
    return { ...result, text: result.text === e.answer ? CHECK_NOTICE : `${result.text}\n${CHECK_NOTICE}` }
  })

  on('session.end', async ($, e, next) => {
    if (e.reason !== 'unload') {
      await saveCheckpoint($)
    }

    return next(e)
  })

  // Meters: context, 5-hour and weekly windows, cache.
  on('session.measure', async ($, e, next) => {
    const now = await $.clock.now()
    const m = toMeters(e, compactLimit, now)
    $.ui.status(statusLine(m, now))
    await update($, meters, () => m)
    if (e.changed.includes('promptCache')) {
      await armCacheTimer($, m)
    }

    return next(e)
  })

  // On compaction: ask the summary for the state and save it to state.md.
  on('session.compact', async ($, e, next) => {
    if (e.agentId !== undefined || e.trigger === 'precompute') {
      return next(e)
    }
    await saveCheckpoint($)
    const instructions = [e.instructions, COMPACT_INSTRUCTIONS].filter(Boolean).join('\n\n')
    const result = await next({ ...e, instructions })

    if (result.skip === undefined && (await isProject($))) {
      const summary = (result.messages ?? []).find(one => one.text.trim().length > 0)?.text ?? ''
      const from = summary.indexOf('## Doing')
      const body = (from >= 0 ? summary.slice(from) : summary).trim()
      if (body !== '') {
        try {
          const date = new Date(await $.clock.now()).toISOString().slice(0, 10)
          await write($, STATE, `# State · ${date} (written by EVA on compaction)\n\n${body}\n`)
        } catch (error) {
          $.ui.log(`EVA: could not write ${STATE}: ${String(error)}`)
        }
      }
    }

    return result
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== 'eva-night') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="A starry night over hills, with a house that keeps its light on" />
  })

  // Band above the prompt: the character and the four meters.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const m = await read($, meters)
    if (e.props.hasSurvey) {
      return next(e)
    }
    const now = await $.clock.now()
    const current = await read($, mood)
    const { alt, face } = MOOD_TEXT[current]
    const { Box, Text } = $.ui.resolve(e)
    const ctxPct = m?.contextTokens === undefined ? undefined : Math.round((m.contextTokens / m.contextLimit) * 100)
    const drawn = e.surface === 'terminal' ? null : $.ui.resolve(e)
    // The app has EVA's dark theme behind; a terminal can have any background.
    const isThemed = e.surface === 'desktop' || e.surface === 'mobile'
    const calm = isThemed ? '#a9b5ec' : 'cyan'
    const tone = (pct: number) => (pct >= 85 ? 'red' : pct >= 60 ? 'yellow' : calm)
    const warm = m !== null && isCacheWarm(m, now)

    return (
      <Box flexDirection="row" gap={2} alignItems="center">
        {drawn === null ? <Text bold color="yellow">{face}</Text> : <drawn.Svg source={character(current)} alt={alt} height={48} />}
        <Text bold color={isThemed ? '#ffd98a' : 'cyan'}>EVA</Text>
        {ctxPct !== undefined && m?.contextTokens !== undefined ? (
          <Text color={tone(ctxPct)}>ctx {bar(ctxPct)} {kilo(m.contextTokens)}/{kilo(m.contextLimit)}</Text>
        ) : null}
        {m?.fiveHour !== undefined ? (
          <Text color={tone(m.fiveHour.percent)}>5h {bar(m.fiveHour.percent)} {Math.round(m.fiveHour.percent)}% ↻{until(m.fiveHour.resetsAt, now)}</Text>
        ) : null}
        {m?.week !== undefined ? (
          <Text color={tone(m.week.percent)}>wk {bar(m.week.percent)} {Math.round(m.week.percent)}% ↻{until(m.week.resetsAt, now)}</Text>
        ) : null}
        {m?.cache !== undefined ? (
          <Text color={warm ? 'green' : 'yellow'}>
            {warm
              ? `cache ● ${m.cache.expiresAt === undefined ? '' : cacheLeft(m.cache.expiresAt, now)}`
              : 'cache ○ expired · /clear is safe'}
          </Text>
        ) : null}
      </Box>
    )
  })

  on('tool.run', { tool: `mcp__eva__${SETUP_TOOL}` }, async ($, e) => {
    const answer = await setupProject($, e as SetupInput)

    return 'deny' in answer ? answer : { result: answer.text }
  })

  on('tool.run', { tool: `mcp__eva__${START_TOOL}` }, async ($, e) => {
    const answer = await startProject($, e as StartInput)

    return 'deny' in answer ? answer : { result: answer.text }
  })

  on('tool.run', { tool: `mcp__eva__${IMAGE_TOOL}` }, async ($, e) => {
    const answer = await generateImage($, e as ImageInput)

    return 'deny' in answer ? answer : { result: answer.text }
  })

  on('tool.run', { tool: `mcp__eva__${SCREEN_TOOL}` }, async ($, e) => ({ result: await checkScreen($, e as ScreenInput) }))

  on('command.run', { command: 'eva' }, async ($, e) => {
    // /eva limit 300k: changes the project's limit.
    const [verb, ...rest] = e.args.trim().split(/\s+/)
    if (verb === 'limit') {
      const tokens = parseTokens(rest.join(' '))
      const answer =
        tokens === undefined
          ? { deny: `Usage: /eva limit 350k (minimum ${kilo(MIN_LIMIT)})` }
          : await setProjectLimit($, tokens)

      return { text: 'deny' in answer ? answer.deny : answer.text, isTextDisplayOnly: true }
    }
    if (verb === 'clean') {
      return { text: await cleanProjects($), isTextDisplayOnly: true }
    }
    await refreshLimit($)
    const now = await $.clock.now()
    const usage = await $.session.usage({ breakdown: 'summary' })
    const m = toMeters(usage, compactLimit, now)
    const lines = [statusLine(m, now), '']

    const categories = (usage.context.breakdown?.categories ?? [])
      .filter(one => one.tokens > 0)
      .sort((a, b) => b.tokens - a.tokens)
    if (categories.length > 0) {
      lines.push('Context by category (estimate):')
      for (const one of categories) {
        lines.push(`  ${String(Math.round(one.tokens / 100) / 10).padStart(6)}k  ${one.name}${one.isDeferred ? ' (deferred)' : ''}`)
      }
      lines.push('')
    }

    const chosen = await projectLimit($)
    lines.push(`Context limit: ${kilo(compactLimit)} ${chosen === undefined ? '(default; pick one with /eva limit 300k)' : '(picked by the project)'}`)
    const config = await readJson($, EVA_JSON)
    lines.push(`Scale: ${typeof config?.scale === 'string' ? config.scale : 'not set'}`)
    const pending = await pendingSetup($)
    lines.push(`Stack: ${pending.stack.length > 0 ? pending.stack.join(', ') : 'none detected'}`)
    if (pending.manager !== undefined) {
      lines.push(`Package manager: ${pending.manager}`)
    }
    const suggested = suggestedPlugins(pending.stack)
    if (suggested.length > 0) {
      lines.push('Suggested plugins:')
      for (const name of suggested) {
        const state = pending.enabled.includes(`${name}@${MARKETPLACE}`) ? 'installed' : pending.local.rejected.includes(name) ? 'rejected' : 'missing'
        lines.push(`  ${name} (${state})`)
      }
    }
    const mcps = suggestedMcps(pending.stack)
    if (mcps.length > 0) {
      lines.push('Suggested MCP servers:')
      for (const name of mcps) {
        const state = pending.mcps.includes(name) ? 'installed' : pending.local.rejected.includes(name) ? 'rejected' : 'missing'
        lines.push(`  ${name} (${state})`)
      }
    }
    lines.push(await imageLine($))
    lines.push(`Screen check: ${(await isCheckOff($)) ? `off (${EVA_JSON})` : 'asked on each request that changes a screen'}`)
    lines.push(`Last checkpoint: ${checkpoint.updatedAt === '' ? 'none yet' : checkpoint.updatedAt.slice(0, 19).replace('T', ' ') + ' UTC'}`)
    const files = await Promise.all(
      [STATE, DECISIONS, GLOSSARY, CHECKPOINT].map(async path => `  ${(await exists($, path)) ? '✓' : '·'} ${path}`),
    )
    lines.push('Project memory:', ...files, '', 'Subagents: eva:reader (Haiku) · eva:implementer (Sonnet)')

    return { text: lines.join('\n'), isTextDisplayOnly: true }
  })
}
