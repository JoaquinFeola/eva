// Opens a local page in the installed browser and reports what is broken. Node only, no dependencies.
//
//   echo '{"target":"http://localhost:3000/"}' | node check.mjs
//
// Reads { target, root?, widths?, states?, steps?, timeoutMs?, outDir? } from stdin and prints JSON:
//   { ok: true, screens, problems, unchecked, look }   the page was opened
//   { ok: false, reason }                        it was not
//
// target   a URL on this machine, or the path of an .html file inside root
// states   [{ name, path?, network? }]. path shows the state if the app has a way ("?state=empty").
//          network simulates it: { match, do }, for requests whose URL contains `match`:
//          do "delay" never answers, "fail" answers 500, { json } answers that.
// steps    what a person does in the "ideal" state, once, at the smallest width:
//          { click }, { type, into } or { expect }, by visible text or CSS selector. One step may join
//          them: it types, clicks and then expects.
//
// The browser runs without a window, with a temporary profile, and is driven through a pipe: no debugging
// port is opened, and the browser exits on its own if this process dies.
//
// It runs on someone's computer while they use it: few pages at once, each closed when it is done, drawn
// without the graphics card, and nothing is opened when memory is low.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { freemem, tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PHONE_MAX = 767
const SHOT_MAX_HEIGHT = 1600
const PER_KIND = 10
const AT_ONCE = 2
const MIN_FREE_BYTES = 1024 ** 3
const STEP_WAIT = 5_000
const MAX = { states: 6, widths: 3, steps: 15 }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
// Page text is untrusted: one line, no control characters, short.
const clean = (text, max = 200) => {
  const line = String(text).replace(/[\x00-\x1f\x7f\s]+/g, ' ').trim()
  return line.length > max ? `${line.slice(0, max)}…` : line
}

export function findBrowser(platform = process.platform, env = process.env, exists = existsSync) {
  if (platform === 'win32') {
    const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean)
    const apps = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe', 'Chromium/Application/chrome.exe']
    return apps.flatMap((app) => roots.map((root) => path.win32.join(root, app))).find((file) => exists(file))
  }
  if (platform === 'darwin') {
    const apps = ['Google Chrome', 'Microsoft Edge', 'Chromium'].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`)
    return [...apps, ...apps.map((app) => (env.HOME ?? '') + app)].find((file) => exists(file))
  }
  const names = ['google-chrome', 'google-chrome-stable', 'microsoft-edge', 'microsoft-edge-stable', 'chromium', 'chromium-browser']
  const dirs = (env.PATH ?? '').split(':').filter(Boolean)
  return names.flatMap((name) => dirs.map((dir) => path.posix.join(dir, name))).find((file) => exists(file))
}

// Why a browser should not be opened now, or undefined. macOS counts its file cache as used, so its number says nothing.
export function memoryProblem(platform = process.platform, free = freemem()) {
  if (platform === 'darwin' || free >= MIN_FREE_BYTES) return undefined
  return `This computer has ${Math.round(free / 1024 ** 2)} MB of memory free and the check needs 1 GB. Ask the user to close something; do not retry on your own.`
}

// Only this machine, or a file inside `root` once links are resolved.
export function isAllowed(url, root) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
    return ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) || parsed.hostname.endsWith('.localhost')
  }
  if (parsed.protocol !== 'file:' || !root) return false
  try {
    const inside = path.relative(realpathSync(root), realpathSync(fileURLToPath(parsed)))
    return inside !== '' && !inside.startsWith('..') && !path.isAbsolute(inside)
  } catch {
    return false
  }
}

// ---------- the request ----------

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value, max = 500) => typeof value === 'string' && value.trim() !== '' && value.length <= max

// The URL of a target: one on this machine, or an .html file inside the project. Undefined when it is neither.
export function targetUrl(target, root) {
  if (!isText(target, 2_000)) return undefined
  if (/^https?:/i.test(target)) return isAllowed(target, root) ? new URL(target).href : undefined
  const [, file, query] = /^([^?#]*)(.*)$/s.exec(target.replaceAll('\\', '/'))
  if (!root || !/\.html?$/i.test(file) || path.isAbsolute(file) || /^[a-z]:/i.test(file) || file.split('/').includes('..')) return undefined
  const url = pathToFileURL(path.join(root, file)).href + query
  return isAllowed(url, root) ? url : undefined
}

// A step that joins several actions, in the order a person does them.
export const splitStep = ({ type, into, click, expect }) => [
  ...(into === undefined ? [] : [{ type, into }]),
  ...(click === undefined ? [] : [{ click }]),
  ...(expect === undefined ? [] : [{ expect }]),
]

// Why a request cannot run, or undefined.
export function requestProblem({ widths, states, steps }) {
  if (!Array.isArray(widths) || widths.length < 1 || widths.length > MAX.widths || widths.some((one) => !Number.isInteger(one) || one < 240 || one > 3840)) {
    return `widths takes 1 to ${MAX.widths} whole numbers from 240 to 3840.`
  }
  if (!Array.isArray(states) || states.length < 1 || states.length > MAX.states) return `states takes 1 to ${MAX.states} states.`
  const names = new Set()
  for (const state of states) {
    if (!isObject(state) || !/^[\w-]{1,40}$/.test(state.name ?? '')) return 'Each state needs a name of letters, numbers or dashes.'
    if (names.has(state.name)) return `The state "${state.name}" is repeated.`
    names.add(state.name)
    if (state.path !== undefined && !isText(state.path)) return `The path of "${state.name}" is not text.`
    if (state.network !== undefined) {
      const { match, do: answer } = isObject(state.network) ? state.network : {}
      if (!isText(match) || !(answer === 'delay' || answer === 'fail' || (isObject(answer) && 'json' in answer))) {
        return `The network of "${state.name}" needs match (part of the request's URL) and do: "delay", "fail" or { "json": ... }.`
      }
    }
    if (state.name !== 'ideal' && state.path === undefined && state.network === undefined) return `The state "${state.name}" needs a path or a network rule: without one it is the same page.`
  }
  if (!Array.isArray(steps) || steps.length > MAX.steps) return `steps takes up to ${MAX.steps} steps.`
  for (const step of steps) {
    const isGood = isObject(step) && ['click', 'expect', 'into'].every((key) => step[key] === undefined || isText(step[key]))
      && (step.type === undefined) === (step.into === undefined) && (step.type === undefined || (typeof step.type === 'string' && step.type.length <= 500))
    if (!isGood || splitStep(step).length === 0) return 'Each step is { "click": text }, { "type": text, "into": field } or { "expect": text }.'
  }
  if (steps.length > 0 && !names.has('ideal')) return 'steps run on the "ideal" state: add it to states.'
  return undefined
}

// Leftovers of checks that were cut short, a day old or more.
function sweep() {
  for (const name of readdirSync(tmpdir())) {
    if (!/^eva-(browser|screens)-/.test(name)) continue
    const dir = path.join(tmpdir(), name)
    try {
      if (Date.now() - statSync(dir).mtimeMs > 86_400_000) rmSync(dir, { recursive: true, force: true })
    } catch { /* in use or already gone */ }
  }
}

// ---------- browser ----------

async function openBrowser(file) {
  const profile = mkdtempSync(path.join(tmpdir(), 'eva-browser-'))
  const child = spawn(file, [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--mute-audio', '--hide-scrollbars',
    // The graphics card stays out of it: a page under test must not be able to hang the user's screen.
    // WebGL still works, drawn by the processor. Its flag is called unsafe because of untrusted sites; these are local pages.
    '--disable-gpu', '--enable-unsafe-swiftshader',
    // No popups: a new window would escape the check for pages outside this machine.
    '--block-new-web-contents', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true })
  const [, , stderr, input, output] = child.stdio
  const waiting = new Map()
  const listeners = new Map()
  let isClosed = false
  let log = ''
  let lastId = 0

  const fail = (why) => {
    if (isClosed) return
    isClosed = true
    for (const { reject } of waiting.values()) reject(new Error(why))
    waiting.clear()
  }
  const exited = new Promise((resolve) => {
    child.on('exit', () => { fail(`The browser closed. ${clean(log.slice(-300), 300)}`); resolve() })
    child.on('error', (error) => { fail(`The browser did not start: ${error.message}`); resolve() })
  })
  stderr.on('data', (data) => { log = (log + data).slice(-2000) })
  input.on('error', () => {})
  output.on('error', () => {})
  // Messages end in a zero byte. Large ones arrive in many chunks.
  let chunks = []
  output.on('data', (data) => {
    let from = 0
    for (let end = data.indexOf(0); end >= 0; end = data.indexOf(0, from)) {
      const message = Buffer.concat([...chunks, data.subarray(from, end)]).toString('utf8')
      chunks = []
      from = end + 1
      receive(JSON.parse(message))
    }
    if (from < data.length) chunks.push(data.subarray(from))
  })
  function receive(message) {
    if (message.id === undefined) {
      listeners.get(message.sessionId)?.(message.method, message.params)
      return
    }
    const call = waiting.get(message.id)
    waiting.delete(message.id)
    if (message.error) call?.reject(new Error(message.error.message))
    else call?.resolve(message.result)
  }

  return {
    listeners,
    send: (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      if (isClosed) return reject(new Error('The browser closed.'))
      const id = ++lastId
      waiting.set(id, { resolve, reject })
      input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`)
    }),
    async close() {
      this.send('Browser.close').catch(() => {})
      await Promise.race([exited, sleep(2_000)])
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL')
        await Promise.race([exited, sleep(2_000)])
      }
      // Windows frees the files a moment after the processes end.
      await rm(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }).catch(() => {})
    },
  }
}

// ---------- one page: a state at a width ----------

// Runs inside the page.
function inspect(isPhone) {
  const name = (el) => {
    const id = el.id ? `#${el.id}` : ''
    const classes = [...el.classList].slice(0, 2).map((one) => `.${one}`).join('')
    const text = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().slice(0, 40)
    return `<${el.localName}${id}${classes}>${text ? ` "${text}"` : ''}`
  }
  const isVisible = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0
  const found = []
  const page = document.documentElement
  const width = page.clientWidth

  const canScroll = [page, document.body].every((el) => !el || !['hidden', 'clip'].includes(getComputedStyle(el).overflowX))
  if (canScroll && page.scrollWidth > width + 1) {
    const isClipped = (el) => {
      for (let up = el.parentElement; up && up !== document.body && up !== page; up = up.parentElement) {
        if (getComputedStyle(up).overflowX !== 'visible') return true
      }
      return false
    }
    const isWide = (el) => el.getBoundingClientRect().right + scrollX > width + 1
    const causes = [...document.body.querySelectorAll('*')].filter((el) => isVisible(el) && isWide(el) && !isClipped(el))
    // The deepest ones: their ancestors are only wide because of them.
    const deepest = causes.filter((el) => !causes.some((other) => other !== el && el.contains(other)))
    found.push(['overflow', `The page is ${page.scrollWidth - width} px wider than the screen${deepest.length ? `: ${deepest.slice(0, 3).map(name).join(', ')}` : ''}`])
  }

  if (isPhone) {
    for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button]')) {
      // Links inside a sentence follow the text's line height.
      if (el.disabled || (el.localName === 'a' && getComputedStyle(el).display === 'inline')) continue
      // The label of a checkbox or radio is part of its target.
      const parts = [el, ...(el.labels ?? [])].filter(isVisible).map((one) => one.getBoundingClientRect())
      if (parts.length === 0) continue
      const [w, h] = [Math.max(...parts.map((r) => r.width)), Math.max(...parts.map((r) => r.height))]
      // Off screen on purpose, such as a skip link.
      if (parts.every((r) => r.right <= 0 || r.bottom + scrollY <= 0)) continue
      if (h < 43.5 || w < 24) found.push(['target', `${name(el)} is ${Math.round(w)}×${Math.round(h)} px, hard to tap`])
    }
  }

  // ---- text: contrast, size, and how many different values the page uses ----
  // Colors come in many notations: painting one pixel gives the same four numbers for all of them.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const paint = canvas.getContext('2d', { willReadFrequently: true })
  const known = new Map()
  const rgba = (color) => {
    if (!known.has(color)) {
      paint.clearRect(0, 0, 1, 1)
      paint.fillStyle = color
      paint.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data
      known.set(color, [r, g, b, a / 255])
    }
    return known.get(color)
  }
  const over = ([r, g, b, a], below) => [r, g, b].map((one, i) => one * a + below[i] * (1 - a))
  const light = (color) => {
    const [r, g, b] = color.map((one) => (one / 255 <= 0.04045 ? one / 255 / 12.92 : ((one / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const hex = (color) => `#${color.map((one) => Math.round(one).toString(16).padStart(2, '0')).join('')}`
  const all = document.body ? [...document.body.querySelectorAll('*')] : []
  const paints = (style) => style.backgroundImage !== 'none' || rgba(style.backgroundColor)[3] > 0
  const painters = all.filter((el) => isVisible(el) && (['img', 'svg', 'canvas', 'video', 'picture', 'iframe'].includes(el.localName) || paints(getComputedStyle(el))))
    .map((el) => ({ el, box: el.getBoundingClientRect() }))
  // The color behind an element, or undefined when it cannot be known: an image, a gradient, a blend,
  // something moving, or another element that crosses it and may be in front or behind.
  const behind = (el) => {
    const layers = []
    let opacity = 1
    for (let up = el; up; up = up.parentElement) {
      const style = getComputedStyle(up)
      if (style.backgroundImage !== 'none' || style.filter !== 'none' || style.mixBlendMode !== 'normal' || up.getAnimations().some((one) => one.playState === 'running')) return undefined
      for (const part of ['::before', '::after']) {
        const own = getComputedStyle(up, part)
        if (own.content !== 'none' && own.position !== 'static' && paints(own)) return undefined
      }
      const layer = rgba(style.backgroundColor)
      if (layer[3] > 0) layers.push(layer)
      if (layer[3] === 1) break
      opacity *= Number(style.opacity)
    }
    if (layers.at(-1)?.[3] !== 1) {
      if (getComputedStyle(page).colorScheme.includes('dark')) return undefined
      layers.push([255, 255, 255, 1])
    }
    const box = el.getBoundingClientRect()
    if (painters.some((one) => !one.el.contains(el) && !el.contains(one.el) && one.box.left < box.right && one.box.right > box.left && one.box.top < box.bottom && one.box.bottom > box.top)) return undefined
    return { color: layers.reverse().reduce((below, layer) => over(layer, below), [255, 255, 255]), opacity }
  }
  const FIELDS = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), textarea, select'
  const look = { sizes: [], faces: [], corners: [] }
  const seen = new Set()
  const once = (kind, key, detail) => {
    if (!seen.has(`${kind} ${key}`)) found.push([kind, detail])
    seen.add(`${kind} ${key}`)
  }
  for (const el of all) {
    if (!isVisible(el) || el.closest('svg')) continue
    const style = getComputedStyle(el)
    const corner = style.borderTopLeftRadius
    if (corner !== '0px' && (paints(style) || style.borderTopWidth !== '0px')) look.corners.push(corner.endsWith('%') || parseFloat(corner) >= 100 ? 'round' : corner)
    const isField = el.matches(FIELDS)
    const isPlaceholder = isField && !el.value && Boolean(el.placeholder)
    const hasText = isField ? Boolean(el.value) || isPlaceholder : [...el.childNodes].some((one) => one.nodeType === 3 && one.data.trim() !== '')
    const size = parseFloat(style.fontSize)
    // Below 16 px an iPhone zooms the whole page when the field is tapped.
    if (isPhone && isField && size < 16) once('zoom', name(el), `${name(el)} has text of ${Math.round(size * 10) / 10} px: under 16 an iPhone zooms the page when it is tapped`)
    const box = el.getBoundingClientRect()
    // Hidden for the eye and kept for screen readers.
    if (!hasText || size === 0 || box.width < 2 || box.height < 2 || box.right <= 0 || box.bottom + scrollY <= 0) continue
    look.sizes.push(Math.round(size * 10) / 10)
    // Text that sticks out of the colored box it is written on. Badges and the like are placed apart on purpose.
    const boxed = (() => {
      for (let up = el; up && up !== document.body; up = up.parentElement) {
        const own = getComputedStyle(up)
        if (['absolute', 'fixed'].includes(own.position) && !paints(own)) return undefined
        if (/auto|scroll/.test(own.overflowX) || own.textOverflow === 'ellipsis' || own.display === 'inline') return undefined
        if (paints(own)) return up
      }
      return undefined
    })()
    if (boxed && !isField && !el.closest('[aria-hidden=true]')) {
      const line = document.createRange()
      line.selectNodeContents(el)
      const [inner, outer] = [line.getBoundingClientRect(), boxed.getBoundingClientRect()]
      const out = Math.round(Math.max(inner.right - outer.right, outer.left - inner.left))
      if (out > 4) once('spill', name(el), `${name(el)} sticks out ${out} px from ${boxed === el ? 'its box' : name(boxed).replace(/ ".*/, '')}`)
    }
    look.faces.push(style.fontFamily.split(',')[0].replace(/["']/g, '').trim())
    if (size < 12) once('text', size, `${name(el)} is ${Math.round(size * 10) / 10} px, too small to read`)
    if (el.closest(':disabled, [aria-disabled=true], [aria-hidden=true]')) continue
    const ink = rgba(isPlaceholder ? getComputedStyle(el, '::placeholder').color : style.webkitTextFillColor)
    const back = ink[3] === 0 ? undefined : behind(el)
    if (back === undefined) continue
    const shown = over([...ink.slice(0, 3), ink[3] * back.opacity], back.color)
    const [low, high] = [light(shown), light(back.color)].sort((a, b) => a - b)
    const ratio = (high + 0.05) / (low + 0.05)
    const needs = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5
    if (ratio < needs - 0.05) once('contrast', `${hex(shown)} ${hex(back.color)} ${needs}`, `${name(el)} is ${hex(shown)} on ${hex(back.color)}: ${ratio.toFixed(1)}:1, needs ${needs}:1`)
  }
  for (const key of Object.keys(look)) look[key] = [...new Set(look[key])].sort((a, b) => parseFloat(a) - parseFloat(b) || String(a).localeCompare(String(b)))
  return { found, look, title: document.title, layoutWidth: width, height: Math.max(page.scrollHeight, innerHeight) }
}

// Runs inside the page: finds what a step names, scrolls to it and says where it is. Exact text first,
// then a CSS selector, then part of the text.
function locate(wanted, isField) {
  const norm = (text) => (text ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  const want = norm(wanted)
  const isVisible = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0
  const texts = (el) => [el.innerText, el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('title'), el.getAttribute('name'),
    ...(el.localName === 'input' && ['submit', 'button', 'reset'].includes(el.type) ? [el.value] : []), ...[...(el.labels ?? [])].map((one) => one.innerText)].map(norm)
  const fields = 'input:not([type=hidden]), textarea, select, [contenteditable=""], [contenteditable=true]'
  const controls = [...document.querySelectorAll(isField ? fields : `a, button, summary, label, [role], [onclick], [tabindex], ${fields}`)].filter(isVisible)
  let selected
  try { selected = [...document.querySelectorAll(wanted)].find(isVisible) } catch { /* not a selector */ }
  // Any other element with that text, the deepest one: some pages listen for clicks on a plain div.
  const plain = () => isField ? undefined : [...document.body.querySelectorAll('*')].filter((el) => isVisible(el) && norm(el.innerText) === want).at(-1)
  const el = controls.find((one) => texts(one).includes(want)) ?? selected ?? plain() ?? controls.find((one) => texts(one).some((text) => text.includes(want)))
  if (!el) return { state: 'missing' }
  if (el.disabled || el.getAttribute('aria-disabled') === 'true') return { state: 'disabled' }
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  const box = el.getBoundingClientRect()
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  const top = document.elementFromPoint(x, y)
  if (!isField && top && top !== el && !el.contains(top) && !top.contains(el) && ![...(el.labels ?? [])].some((one) => one.contains(top))) {
    return { state: 'covered', by: `<${top.localName}${top.id ? `#${top.id}` : ''}>` }
  }
  if (isField) {
    el.focus()
    if (el.select) el.select()
  }
  return { state: 'ready', x, y, isPicker: isField && (el.localName === 'select' || ['date', 'time', 'month', 'week', 'datetime-local', 'color', 'range'].includes(el.type)) }
}

// Runs inside the page, on the focused field: a list or a date cannot be typed into.
function pick(value) {
  const el = document.activeElement
  const option = el.localName === 'select' ? [...el.options].find((one) => one.text.trim().toLowerCase() === value.trim().toLowerCase() || one.value === value) : undefined
  if (el.localName === 'select' && !option) return false
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, option ? option.value : value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return el.value !== ''
}

const CONTROLS = new Set(['button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'combobox', 'listbox', 'slider', 'spinbutton', 'switch', 'tab', 'menuitem'])

// Its own context: storage and cookies are not shared between widths. Closing it frees the page's memory.
async function checkPage(browser, job) {
  const { browserContextId } = await browser.send('Target.createBrowserContext')
  try {
    return await checkIn(browser, browserContextId, job)
  } finally {
    await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {})
  }
}

async function checkIn(browser, browserContextId, { url, root, width, state, steps, outDir }) {
  const problems = []
  const add = (kind, detail) => problems.push({ kind, detail: clean(detail, 300) })
  const isPhone = width <= PHONE_MAX
  const height = isPhone ? 812 : 900

  await browser.send('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId })
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)

  const requests = new Map()
  let mainFrame
  let leftFor
  let isMatched = false
  const rule = state.network
  // The page itself is never replaced, only what it asks for.
  const isRuled = (request, type) => rule !== undefined && type !== 'Document' && request.url.includes(rule.match)
  let lastActivity = Date.now()
  let onLoad
  const loaded = new Promise((resolve) => { onLoad = resolve })
  const isFavicon = (one) => /\/favicon\.ico(\?|$)/.test(one)
  const EVENTS = {
    'Page.loadEventFired': () => onLoad(),
    // An open dialog freezes the page. Dismissing is the answer that does nothing.
    'Page.javascriptDialogOpening': (e) => { send('Page.handleJavaScriptDialog', { accept: e.type === 'beforeunload' }).catch(() => {}) },
    'Page.frameNavigated': ({ frame }) => {
      if (frame.parentId === undefined && frame.url !== 'about:blank' && !frame.unreachableUrl && !isAllowed(frame.url, root)) {
        leftFor = frame.url
        onLoad()
      }
    },
    'Fetch.requestPaused': ({ requestId, request, frameId, resourceType }) => {
      if (resourceType === 'Document' && frameId === mainFrame && !isAllowed(request.url, root)) {
        leftFor = request.url
        send('Fetch.failRequest', { requestId, errorReason: 'Aborted' }).catch(() => {})
        onLoad()
        return
      }
      if (!isRuled(request, resourceType)) {
        send('Fetch.continueRequest', { requestId }).catch(() => {})
        return
      }
      const isPreflight = request.method === 'OPTIONS'
      if (!isPreflight) isMatched = true
      if (rule.do === 'delay' && !isPreflight) return
      const header = (name) => Object.entries(request.headers).find(([key]) => key.toLowerCase() === name)?.[1]
      const allow = {
        'content-type': 'application/json',
        'access-control-allow-origin': header('origin') ?? '*',
        'access-control-allow-credentials': 'true',
        'access-control-allow-methods': header('access-control-request-method') ?? '*',
        'access-control-allow-headers': header('access-control-request-headers') ?? '*',
      }
      const body = isPreflight ? '' : JSON.stringify(rule.do === 'fail' ? { error: 'Simulated failure' } : rule.do.json)
      send('Fetch.fulfillRequest', {
        requestId,
        responseCode: isPreflight ? 204 : rule.do === 'fail' ? 500 : 200,
        responseHeaders: Object.entries(allow).map(([name, value]) => ({ name, value })),
        body: Buffer.from(body).toString('base64'),
      }).catch(() => {})
    },
    'Runtime.exceptionThrown': ({ exceptionDetails: x }) => {
      const where = x.url ? ` (${path.posix.basename(x.url.split(/[?#]/)[0]) || '/'}:${x.lineNumber + 1})` : ''
      add('console', `${(x.exception?.description ?? x.text).split('\n')[0]}${where}`)
    },
    'Runtime.consoleAPICalled': ({ type, args }) => {
      // A page that reports a failure we caused is doing its job. An error nobody caught still counts.
      if ((type === 'error' && rule?.do !== 'fail') || type === 'assert') add('console', args.map((one) => one.value ?? one.description?.split('\n')[0] ?? one.type).join(' '))
    },
    'Log.entryAdded': ({ entry }) => {
      if (entry.level === 'error' && entry.source !== 'network') add('console', entry.text)
    },
    'Network.requestWillBeSent': ({ requestId, request, type }) => {
      lastActivity = Date.now()
      // Streams and the requests we hold stay open for good: they do not count as loading.
      const isHeld = type === 'EventSource' || (rule?.do === 'delay' && isRuled(request, type))
      requests.set(requestId, { url: request.url, method: request.method, isOpen: !isHeld, isRuled: isRuled(request, type), isStream: type === 'EventSource' })
    },
    'Network.responseReceived': ({ requestId, response }) => {
      const one = requests.get(requestId)
      if (one && response.status >= 400 && !one.isRuled && !isFavicon(one.url)) add('request', `${one.method} ${one.url} answered ${response.status}`)
    },
    'Network.loadingFinished': ({ requestId }) => {
      lastActivity = Date.now()
      if (requests.has(requestId)) requests.get(requestId).isOpen = false
    },
    'Network.loadingFailed': ({ requestId, errorText, canceled }) => {
      lastActivity = Date.now()
      const one = requests.get(requestId)
      if (!one) return
      one.isOpen = false
      if (!canceled && !one.isRuled && !one.isStream && one.url !== leftFor && errorText !== 'net::ERR_ABORTED' && !isFavicon(one.url)) add('request', `${one.method} ${one.url} failed: ${errorText}`)
    },
  }
  browser.listeners.set(sessionId, (method, params) => EVENTS[method]?.(params))

  mainFrame = (await send('Page.getFrameTree')).frameTree.frame.id
  await Promise.all(['Page', 'Runtime', 'Network', 'Log'].map((domain) => send(`${domain}.enable`)))
  await send('Fetch.enable', { patterns: [rule === undefined ? { resourceType: 'Document' } : {}] })
  await send('Network.setBypassServiceWorker', { bypass: true })
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: isPhone })
  if (isPhone) await send('Emulation.setTouchEmulationEnabled', { enabled: true })

  const { errorText } = await send('Page.navigate', { url })
  const away = () => ({ failed: `The page goes to ${clean(leftFor)}, which is not on this machine.` })
  if (leftFor) return away()
  if (errorText) return { failed: `${url} did not open: ${errorText}` }
  await loaded
  // Quiet for half a second, or 5 s at most: some pages never stop asking.
  const settle = async () => {
    const limit = Date.now() + 5_000
    while (!leftFor && Date.now() < limit && (Date.now() - lastActivity < 500 || [...requests.values()].some((one) => one.isOpen))) await sleep(50)
  }
  await settle()
  if (leftFor) return away()

  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `(${inspect})(${isPhone})`, returnByValue: true })
  if (exceptionDetails) return { failed: `The page could not be inspected: ${clean(exceptionDetails.exception?.description ?? exceptionDetails.text)}` }
  const page = result.value
  for (const [kind, detail] of page.found) add(kind, detail)
  if (isPhone && page.layoutWidth > width * 1.5) add('viewport', `The page is laid out ${page.layoutWidth} px wide on a ${width} px phone: the viewport meta tag is missing or wrong`)

  const { nodes } = await send('Accessibility.getFullAXTree')
  for (const node of nodes) {
    if (node.ignored || !CONTROLS.has(node.role?.value) || clean(node.name?.value ?? '') !== '') continue
    const { outerHTML } = await send('DOM.getOuterHTML', { backendNodeId: node.backendDOMNodeId })
    add('name', `A ${node.role.value} has no accessible name: ${clean(outerHTML, 120)}`)
  }

  // A change of state is photographed when it ends: up to 2 s, without waiting for what repeats or follows the scroll.
  const still = () => send('Runtime.evaluate', {
    expression: `Promise.race([new Promise((done) => setTimeout(done, 2000)), Promise.allSettled(document.getAnimations()
      .filter((one) => one.timeline === document.timeline && one.playState === 'running' && one.effect?.getComputedTiming().endTime !== Infinity).map((one) => one.finished))]).then(() => true)`,
    awaitPromise: true, returnByValue: true,
  }).catch(() => {})
  const shoot = async (name, pageHeight) => {
    await still()
    const { data } = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: Math.min(pageHeight, SHOT_MAX_HEIGHT), scale: 1 },
    })
    const screenshot = path.join(outDir, `${name}-${width}.png`)
    writeFileSync(screenshot, Buffer.from(data, 'base64'))
    return { state: name, width, title: clean(page.title, 80), screenshot, isCut: pageHeight > SHOT_MAX_HEIGHT }
  }
  const screens = [await shoot(state.name, page.height)]

  // ---- steps ----
  const call = async (fn, ...args) => {
    const answer = await send('Runtime.evaluate', { expression: `(${fn})(${args.map((one) => JSON.stringify(one)).join(',')})`, returnByValue: true, userGesture: true })
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text)
    return answer.result.value
  }
  // Until it answers something good, 5 s at most. A page that is changing address has no context for a moment.
  const until = async (ask, isGood) => {
    let last
    for (const end = Date.now() + STEP_WAIT; ;) {
      last = await ask().catch(() => undefined)
      if (leftFor || (last !== undefined && isGood(last)) || Date.now() > end) return last
      await sleep(100)
    }
  }
  const WHY = { missing: 'it is not on the page', disabled: 'it is disabled' }
  async function run(step) {
    if (step.expect !== undefined) {
      const has = (text) => (document.body?.innerText ?? '').replace(/\s+/g, ' ').toLowerCase().includes(text.replace(/\s+/g, ' ').trim().toLowerCase())
      return (await until(() => call(has, step.expect), Boolean)) ? undefined : 'the text did not appear in 5 s'
    }
    const isField = step.into !== undefined
    const found = await until(() => call(locate, step.into ?? step.click, isField), (one) => one.state === 'ready')
    if (found?.state !== 'ready') return found?.state === 'covered' ? `it is covered by ${found.by}` : WHY[found?.state] ?? 'the page did not answer'
    if (!isField) {
      const mouse = { x: found.x, y: found.y, button: 'left', clickCount: 1 }
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse })
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse })
    } else if (found.isPicker) {
      if (!(await call(pick, step.type))) return `it does not take "${step.type}"`
    } else {
      await send('Input.insertText', { text: step.type })
    }
    // Lets the page react before the next step looks at it.
    await sleep(100)
    return undefined
  }
  for (const { step, number } of steps.flatMap((one, index) => splitStep(one).map((step) => ({ step, number: index + 1 })))) {
    const why = await run(step).catch((error) => error.message)
    if (leftFor || why !== undefined) {
      const what = step.expect !== undefined ? `expect "${step.expect}"` : step.into !== undefined ? `type into "${step.into}"` : `click "${step.click}"`
      add('step', `Step ${number}, ${what}: ${leftFor ? `it goes to ${leftFor}, which is not on this machine` : why}`)
      break
    }
  }
  if (steps.length > 0 && !leftFor) {
    await settle()
    const height = await call(() => Math.max(document.documentElement.scrollHeight, innerHeight))
    screens.push(await shoot(`${state.name}-after-steps`, height))
  }

  return { screens, problems, isMatched, look: page.look }
}

// ---------- the whole check ----------

// The same problem in several places is one problem. At most PER_KIND of each kind, and how many were left out.
export function mergeProblems(places) {
  const merged = new Map()
  for (const { state, width, problems } of places) {
    for (const { kind, detail } of problems) {
      const key = `${kind}\0${detail}`
      const one = merged.get(key) ?? { kind, detail, places: [] }
      const place = `${state} ${width}`
      if (!one.places.includes(place)) one.places.push(place)
      merged.set(key, one)
    }
  }
  const kinds = new Map()
  for (const one of merged.values()) kinds.set(one.kind, [...(kinds.get(one.kind) ?? []), one])
  return [...kinds].flatMap(([kind, list]) => (list.length <= PER_KIND
    ? list
    : [...list.slice(0, PER_KIND), { kind, detail: `${list.length - PER_KIND} more like these`, places: [] }]))
}

export async function check({ target, root, widths = [375, 1440], states = [{ name: 'ideal' }], steps = [], timeoutMs = 60_000, outDir }) {
  const problem = requestProblem({ widths, states, steps })
  if (problem !== undefined) return { ok: false, reason: problem }
  const url = targetUrl(target, root)
  if (url === undefined) return { ok: false, reason: 'target has to be a page on this machine (http://localhost:3000/) or the relative path of an .html file inside the project.' }
  const urls = new Map()
  for (const state of states) {
    let own = url
    try {
      if (state.path !== undefined) own = new URL(state.path, url).href
    } catch {
      own = undefined
    }
    if (own === undefined || !isAllowed(own, root)) return { ok: false, reason: `The path of "${state.name}" is not on this machine or is outside the project.` }
    urls.set(state.name, own)
  }
  const file = findBrowser()
  if (file === undefined) return { ok: false, reason: 'No browser found. Install Chrome, Edge or Chromium.' }
  const lowMemory = memoryProblem()
  if (lowMemory !== undefined) return { ok: false, reason: lowMemory }
  sweep()
  const dir = outDir ?? mkdtempSync(path.join(tmpdir(), 'eva-screens-'))
  mkdirSync(dir, { recursive: true })

  const order = [...new Set(widths)].sort((a, b) => a - b)
  const jobs = states.flatMap((state) => order.map((width) => ({ state, width, steps: state.name === 'ideal' && width === order[0] ? steps : [] })))
  const results = []
  const browser = await openBrowser(file)
  let timer
  let isLate = false
  const late = new Promise((resolve) => { timer = setTimeout(() => { isLate = true; resolve({ failed: `It did not finish in ${Math.round(timeoutMs / 1000)} s.` }) }, timeoutMs) })
  try {
    const queue = jobs.entries()
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, jobs.length) }, async () => {
      for (const [index, job] of queue) {
        const work = isLate ? late : checkPage(browser, { ...job, url: urls.get(job.state.name), root, outDir: dir }).catch((error) => ({ failed: clean(error.message, 300) }))
        results[index] = { state: job.state.name, width: job.width, job, ...(await Promise.race([late, work])) }
      }
    }))
  } finally {
    clearTimeout(timer)
    await browser.close()
  }

  const done = results.filter((one) => one.screens)
  if (done.length === 0) return { ok: false, reason: results[0].failed }
  const unchecked = results.filter((one) => one.failed).map(({ state, width, failed }) => ({ state, width, reason: failed }))
  // A state whose rule caught nothing was never simulated. In "ideal" the request may come from a step.
  for (const { name, network } of states) {
    const own = done.filter((one) => one.state === name && (name !== 'ideal' || steps.length === 0 || one.job.steps.length > 0))
    if (network !== undefined && own.length > 0 && !own.some((one) => one.isMatched)) {
      unchecked.push({ state: name, reason: `No request contains "${clean(network.match)}", so this state was not simulated.` })
    }
  }
  const widest = done.filter((one) => one.state === done[0].state).at(-1)
  return { ok: true, screens: done.flatMap((one) => one.screens), problems: mergeProblems(done), unchecked, look: { state: widest.state, width: widest.width, ...widest.look } }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  let text = ''
  for await (const chunk of process.stdin) text += chunk
  let answer
  try {
    answer = await check(JSON.parse(text))
  } catch (error) {
    answer = { ok: false, reason: clean(error.message, 300) }
  }
  process.stdout.write(`${JSON.stringify(answer)}\n`)
}
