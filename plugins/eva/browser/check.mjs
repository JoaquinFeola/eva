// Opens a local page in the installed browser and reports what is broken. Node only, no dependencies.
//
//   echo '{"url":"http://localhost:3000/"}' | node check.mjs
//
// Reads { url, root?, widths?, timeoutMs?, outDir? } from stdin and prints JSON:
//   { ok: true, screens, problems, unchecked }   the page was opened
//   { ok: false, reason }                        it was not
// The browser runs without a window, with a temporary profile, and is driven through a pipe: no debugging
// port is opened, and the browser exits on its own if this process dies.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PHONE_MAX = 767
const SHOT_MAX_HEIGHT = 1600
const PER_KIND = 10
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

// ---------- browser ----------

async function openBrowser(file) {
  const profile = mkdtempSync(path.join(tmpdir(), 'eva-browser-'))
  const child = spawn(file, [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--mute-audio', '--hide-scrollbars', 'about:blank',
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

// ---------- one page at one width ----------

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
  return { found, title: document.title, layoutWidth: width, height: Math.max(page.scrollHeight, innerHeight) }
}

const CONTROLS = new Set(['button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'combobox', 'listbox', 'slider', 'spinbutton', 'switch', 'tab', 'menuitem'])

async function checkWidth(browser, { url, root, width, outDir }) {
  const problems = []
  const add = (kind, detail) => problems.push({ kind, detail: clean(detail, 300) })
  const isPhone = width <= PHONE_MAX
  const height = isPhone ? 812 : 900

  // Its own context: storage and cookies are not shared between widths.
  const { browserContextId } = await browser.send('Target.createBrowserContext')
  await browser.send('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId })
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)

  const requests = new Map()
  let mainFrame
  let leftFor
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
    'Fetch.requestPaused': ({ requestId, request, frameId }) => {
      if (frameId === mainFrame && !isAllowed(request.url, root)) {
        leftFor = request.url
        send('Fetch.failRequest', { requestId, errorReason: 'Aborted' }).catch(() => {})
        onLoad()
        return
      }
      send('Fetch.continueRequest', { requestId }).catch(() => {})
    },
    'Runtime.exceptionThrown': ({ exceptionDetails: x }) => {
      const where = x.url ? ` (${path.posix.basename(x.url.split(/[?#]/)[0]) || '/'}:${x.lineNumber + 1})` : ''
      add('console', `${(x.exception?.description ?? x.text).split('\n')[0]}${where}`)
    },
    'Runtime.consoleAPICalled': ({ type, args }) => {
      if (type === 'error' || type === 'assert') add('console', args.map((one) => one.value ?? one.description?.split('\n')[0] ?? one.type).join(' '))
    },
    'Log.entryAdded': ({ entry }) => {
      if (entry.level === 'error' && entry.source !== 'network') add('console', entry.text)
    },
    'Network.requestWillBeSent': ({ requestId, request, type }) => {
      lastActivity = Date.now()
      // A stream stays open for good: it does not count as loading.
      if (type !== 'EventSource') requests.set(requestId, { url: request.url, method: request.method, isOpen: true })
    },
    'Network.responseReceived': ({ requestId, response }) => {
      const one = requests.get(requestId)
      if (one && response.status >= 400 && !isFavicon(one.url)) add('request', `${one.method} ${one.url} answered ${response.status}`)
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
      if (!canceled && errorText !== 'net::ERR_ABORTED' && !isFavicon(one.url)) add('request', `${one.method} ${one.url} failed: ${errorText}`)
    },
  }
  browser.listeners.set(sessionId, (method, params) => EVENTS[method]?.(params))

  mainFrame = (await send('Page.getFrameTree')).frameTree.frame.id
  await Promise.all(['Page', 'Runtime', 'Network', 'Log'].map((domain) => send(`${domain}.enable`)))
  await send('Fetch.enable', { patterns: [{ resourceType: 'Document' }] })
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: isPhone })
  if (isPhone) await send('Emulation.setTouchEmulationEnabled', { enabled: true })

  const { errorText } = await send('Page.navigate', { url })
  const away = () => ({ failed: `The page goes to ${clean(leftFor)}, which is not on this machine.` })
  if (leftFor) return away()
  if (errorText) return { failed: `${url} did not open: ${errorText}` }
  await loaded
  // Quiet for half a second, or 5 s at most: some pages never stop asking.
  const limit = Date.now() + 5_000
  while (!leftFor && Date.now() < limit && (Date.now() - lastActivity < 500 || [...requests.values()].some((one) => one.isOpen))) await sleep(50)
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

  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: Math.min(page.height, SHOT_MAX_HEIGHT), scale: 1 },
  })
  const screenshot = path.join(outDir, `${width}.png`)
  writeFileSync(screenshot, Buffer.from(data, 'base64'))
  return { screen: { width, title: clean(page.title, 80), screenshot, isCut: page.height > SHOT_MAX_HEIGHT }, problems }
}

// ---------- the whole check ----------

// The same problem at several widths is one problem. At most PER_KIND of each kind, and how many were left out.
export function mergeProblems(byWidth) {
  const merged = new Map()
  for (const { width, problems } of byWidth) {
    for (const { kind, detail } of problems) {
      const key = `${kind}\0${detail}`
      const one = merged.get(key) ?? { kind, detail, widths: [] }
      if (!one.widths.includes(width)) one.widths.push(width)
      merged.set(key, one)
    }
  }
  const kinds = new Map()
  for (const one of merged.values()) kinds.set(one.kind, [...(kinds.get(one.kind) ?? []), one])
  return [...kinds].flatMap(([kind, list]) => (list.length <= PER_KIND
    ? list
    : [...list.slice(0, PER_KIND), { kind, detail: `${list.length - PER_KIND} more like these`, widths: [] }]))
}

export async function check({ url, root, widths = [375, 1440], timeoutMs = 60_000, outDir }) {
  if (typeof url !== 'string' || !isAllowed(url, root)) return { ok: false, reason: 'Only pages on this machine (localhost) or files inside the project can be checked.' }
  if (!Array.isArray(widths) || widths.length < 1 || widths.length > 3 || widths.some((one) => !Number.isInteger(one) || one < 240 || one > 3840)) {
    return { ok: false, reason: 'widths takes 1 to 3 whole numbers from 240 to 3840.' }
  }
  const file = findBrowser()
  if (file === undefined) return { ok: false, reason: 'No browser found. Install Chrome, Edge or Chromium.' }
  const dir = outDir ?? mkdtempSync(path.join(tmpdir(), 'eva-screens-'))
  mkdirSync(dir, { recursive: true })

  const browser = await openBrowser(file)
  let timer
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve({ failed: `It did not finish in ${Math.round(timeoutMs / 1000)} s.` }), timeoutMs) })
  try {
    const results = await Promise.all([...new Set(widths)].map(async (width) => ({
      width,
      ...(await Promise.race([late, checkWidth(browser, { url, root, width, outDir: dir }).catch((error) => ({ failed: clean(error.message, 300) }))])),
    })))
    const done = results.filter((one) => one.screen)
    if (done.length === 0) return { ok: false, reason: results[0].failed }
    return {
      ok: true,
      screens: done.map((one) => one.screen),
      problems: mergeProblems(done),
      unchecked: results.filter((one) => one.failed).map((one) => ({ width: one.width, reason: one.failed })),
    }
  } finally {
    clearTimeout(timer)
    await browser.close()
  }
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
