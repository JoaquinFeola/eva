// Pages broken on purpose, each with one fault, and healthy ones that must report nothing.
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { check, findBrowser, isAllowed, mergeProblems } from './check.mjs'

const doc = (body, head = '<meta name="viewport" content="width=device-width, initial-scale=1">') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page</title>${head}<style>body{margin:16px;font:16px/1.5 sans-serif}button{min-height:44px;padding:0 16px}</style></head><body>${body}</body></html>`

const PAGES = {
  // Faults: path → [html, kind, text the report must have]
  '/exception': [doc('<p>x</p><script>null.total</script>'), 'console', /TypeError.*\(exception:1\)/],
  '/rejection': [doc('<p>x</p><script>Promise.reject(new Error("no rate"))</script>'), 'console', /no rate/],
  '/console-error': [doc('<p>x</p><script>console.error("Could not save", 42)</script>'), 'console', /Could not save 42/],
  '/missing-script': [doc('<p>x</p><script src="/gone.js"></script>'), 'request', /GET .*\/gone\.js answered 404/],
  '/api-fails': [doc('<p>x</p><script>setTimeout(() => fetch("/api/500", { method: "POST" }), 200)</script>'), 'request', /POST .*\/api\/500 answered 500/],
  '/api-down': [doc('<p>x</p><script>fetch("/api/drop").catch(() => {})</script>'), 'request', /\/api\/drop failed: net::/],
  '/overflow': [doc('<div class="card"><table id="wide" style="width:700px"><tr><td>Total</td></tr></table></div>'), 'overflow', /wider than the screen: .*Total/],
  '/no-viewport': [doc('<p>x</p>', ''), 'viewport', /980 px wide on a 375 px phone/],
  '/small-target': [doc('<button style="min-height:0;height:20px;padding:0 8px">Send</button>'), 'target', /<button> "Send" is \d+×20 px/],
  '/no-name': [doc('<button><svg width="20" height="20"></svg></button>'), 'name', /button has no accessible name: <button>/],
  '/input-no-name': [doc('<input style="height:44px">'), 'name', /textbox has no accessible name/],
}
const HEALTHY = {
  '/form': doc(`<a href="#main" style="position:absolute;left:-999px;display:block">Skip</a>
    <h1 id="main">Invoices</h1><p>Read the <a href="/list">guide</a> first.</p>
    <form><label>Client <input style="height:44px"></label><label style="display:block;line-height:44px"><input type="checkbox"> Paid</label>
    <input type="hidden" name="t"><button aria-label="Send"><svg width="20" height="20"></svg></button><button disabled style="min-height:0">Old</button></form>`),
  // Wide content in its own scroller, a decoration that is clipped, and a closed menu.
  '/scroller': doc(`<style>html{overflow-x:hidden}</style><div style="overflow-x:auto"><table style="width:900px"><tr><td>x</td></tr></table></div>
    <div style="position:absolute;right:-200px;top:0;width:300px;height:10px"></div><nav style="display:none"><button style="min-height:0"></button></nav>`),
  '/dialog': doc('<p id="p">x</p><script>if (confirm("Delete?")) console.error("accepted"); console.warn("only a warning")</script>'),
  '/stream': doc('<p>x</p><script>new EventSource("/events"); const c = new AbortController(); fetch("/api/slow", { signal: c.signal }).catch(() => {}); c.abort()</script>'),
  '/tall': doc('<div style="height:5000px">x</div>'),
}

let server
let base
let work
const mine = () => readdirSync(tmpdir()).filter((one) => one.startsWith('eva-browser-'))
const profilesBefore = mine()
const run = (page, options = {}) => check({ url: page.startsWith('/') ? base + page : page, outDir: mkdtempSync(path.join(work, 'out-')), ...options })

before(async () => {
  assert.ok(findBrowser(), 'these tests need Chrome, Edge or Chromium')
  work = mkdtempSync(path.join(tmpdir(), 'eva-check-test-'))
  server = createServer((req, res) => {
    const html = PAGES[req.url]?.[0] ?? HEALTHY[req.url]
    if (html) return res.setHeader('content-type', 'text/html').end(html)
    if (req.url === '/api/500') return res.writeHead(500).end('{}')
    if (req.url === '/api/drop') return req.socket.destroy()
    if (req.url === '/api/slow') return undefined
    if (req.url === '/events') return res.writeHead(200, { 'content-type': 'text/event-stream' }).write(': hi\n\n')
    if (req.url === '/away') return res.writeHead(302, { location: 'http://example.com/' }).end()
    if (req.url === '/away-js') return res.setHeader('content-type', 'text/html').end(doc('<script>location = "http://example.com/"</script>'))
    if (req.url === '/hangs') return res.setHeader('content-type', 'text/html').end(doc('<script>setTimeout(() => { for (;;); }, 50)</script>'))
    return res.writeHead(404).end('no')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

after(() => {
  server.closeAllConnections()
  server.close()
  rmSync(work, { recursive: true, force: true })
})

describe('faults', { concurrency: 4 }, () => {
  for (const [page, [, kind, text]] of Object.entries(PAGES)) {
    test(page, async () => {
      const result = await run(page)
      assert.ok(result.ok, result.reason)
      assert.deepEqual([...new Set(result.problems.map((one) => one.kind))], [kind], JSON.stringify(result.problems))
      assert.equal(result.problems.length, 1, JSON.stringify(result.problems))
      assert.match(result.problems[0].detail, text)
      // What only happens on a phone is reported only there.
      const isPhoneOnly = ['overflow', 'viewport', 'target'].includes(kind)
      assert.deepEqual([...result.problems[0].widths].sort((a, b) => a - b), isPhoneOnly ? [375] : [375, 1440])
    })
  }
})

describe('healthy pages report nothing', { concurrency: 4 }, () => {
  for (const page of Object.keys(HEALTHY)) {
    test(page, async () => {
      const result = await run(page)
      assert.ok(result.ok, result.reason)
      assert.deepEqual(result.problems, [])
      assert.deepEqual(result.unchecked, [])
      for (const { width, screenshot, isCut } of result.screens) {
        const png = readFileSync(screenshot)
        assert.equal(png.toString('latin1', 1, 4), 'PNG')
        assert.equal(png.readUInt32BE(16), width)
        assert.ok(png.readUInt32BE(20) <= 1600)
        assert.equal(isCut, page === '/tall')
      }
    })
  }
})

describe('limits', { concurrency: 4 }, () => {
  test('a page that leaves this machine is stopped', async () => {
    for (const page of ['/away', '/away-js']) {
      const result = await run(page, { widths: [375] })
      assert.equal(result.ok, false)
      assert.match(result.reason, /goes to https?:\/\/example\.com\/, which is not on this machine/)
    }
  })

  test('a page that never answers ends at the time limit', async () => {
    const started = Date.now()
    const result = await run('/hangs', { timeoutMs: 4_000 })
    assert.deepEqual(result, { ok: false, reason: 'It did not finish in 4 s.' })
    assert.ok(Date.now() - started < 12_000)
  })

  test('a server that is down', async () => {
    const result = await run('http://127.0.0.1:9/')
    assert.equal(result.ok, false)
    assert.match(result.reason, /did not open: net::/)
  })

  test('a file of the project, and not one outside it', async () => {
    const root = path.join(work, 'my project')
    mkdirSync(root)
    writeFileSync(path.join(root, 'index.html'), doc('<h1>Hi</h1>'))
    writeFileSync(path.join(work, 'secret.html'), doc('<h1>No</h1>'))
    const inside = await run(pathToFileURL(path.join(root, 'index.html')).href, { root })
    assert.ok(inside.ok, inside.reason)
    assert.deepEqual(inside.problems, [])
    const outside = await run(pathToFileURL(path.join(work, 'secret.html')).href, { root })
    assert.equal(outside.ok, false)
  })

  test('from the command line, over stdin', async () => {
    const child = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'check.mjs')], { stdio: ['pipe', 'pipe', 'inherit'] })
    child.stdin.end(JSON.stringify({ url: `${base}/form`, widths: [375], outDir: path.join(work, 'cli') }))
    let out = ''
    for await (const chunk of child.stdout) out += chunk
    assert.equal(JSON.parse(out).ok, true)
    assert.ok(existsSync(path.join(work, 'cli/375.png')))
  })
})

test('only this machine is allowed', () => {
  for (const url of ['http://localhost:3000/a', 'https://127.0.0.1/', 'http://[::1]:80/', 'http://app.localhost/']) assert.ok(isAllowed(url), url)
  for (const url of ['http://example.com/', 'http://localhost.example.com/', 'http://localhost@example.com/', 'http://192.168.0.2/', 'javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'localhost:3000', '']) assert.ok(!isAllowed(url), url)
})

test('bad widths are refused', async () => {
  for (const widths of [[], [100], [1, 2, 3, 4], ['375'], 375]) assert.equal((await check({ url: 'http://localhost/', widths })).ok, false)
})

test('the browser is looked up on each system', () => {
  const only = (file) => (one) => one === file
  assert.equal(findBrowser('win32', { PROGRAMFILES: 'C:\\Program Files' }, only('C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe')), 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe')
  assert.equal(findBrowser('darwin', { HOME: '/Users/a' }, only('/Users/a/Applications/Chromium.app/Contents/MacOS/Chromium')), '/Users/a/Applications/Chromium.app/Contents/MacOS/Chromium')
  assert.equal(findBrowser('linux', { PATH: '/bin:/usr/bin' }, only('/usr/bin/google-chrome')), '/usr/bin/google-chrome')
  assert.equal(findBrowser('linux', { PATH: '/bin' }, () => false), undefined)
})

test('repeated problems are merged and long lists are cut', () => {
  const problems = Array.from({ length: 13 }, (_, i) => ({ kind: 'target', detail: `b${i}` }))
  const merged = mergeProblems([{ width: 375, problems }, { width: 1440, problems: [problems[0], problems[0]] }])
  assert.equal(merged.length, 11)
  assert.deepEqual(merged[0].widths, [375, 1440])
  assert.match(merged[10].detail, /3 more/)
})

test('no browser profile is left behind', () => {
  assert.deepEqual(mine().filter((one) => !profilesBefore.includes(one)), [])
})
