// Pages broken on purpose, each with one fault, and healthy ones that must report nothing.
// One browser at a time, on purpose: these tests run on people's computers. Do not add concurrency.
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { check, findBrowser, isAllowed, memoryProblem, mergeProblems, requestProblem, targetUrl } from './check.mjs'

const doc = (body, head = '<meta name="viewport" content="width=device-width, initial-scale=1">') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page</title>${head}<style>body{margin:16px;font:16px/1.5 sans-serif}button{min-height:44px;padding:0 16px}input,select{font-size:16px}</style></head><body>${body}</body></html>`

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
  '/pale': [doc('<main style="background:oklch(1 0 0)"><p style="color:rgb(0 0 0 / .4)">Due on Friday</p></main>'), 'contrast', /<p> "Due on Friday" is #999999 on #ffffff: 2\.8:1, needs 4\.5:1/],
  '/faded': [doc('<div style="background:#222;color:#fff"><p style="opacity:.3">Paid</p></div>'), 'contrast', /"Paid" is #\w+ on #222222/],
  '/placeholder': [doc('<input aria-label="Client" placeholder="Name" style="height:44px;font-size:16px;background:#fff"><style>::placeholder{color:#bbb}</style>'), 'contrast', /is #bbbbbb on #ffffff/],
  '/tiny': [doc('<p style="font-size:10px">Terms apply</p>'), 'text', /"Terms apply" is 10 px/],
  '/spill': [doc('<div style="width:200px;background:#c00;color:#fff"><b style="display:block;font-size:40px;white-space:nowrap">$1.600.000,00</b></div>'), 'spill', /<b> "\$1\.600\.000,00" sticks out \d+ px from <div>/],
  '/zoom': [doc('<label>Client <input id="c" style="height:44px;font-size:14px"></label>'), 'zoom', /<input#c> has text of 14 px/],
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
  // Large text needs less; what is behind the rest cannot be known, is disabled, or is only for screen readers.
  '/contrast': doc(`<h1 style="font-size:32px;color:#888">Invoices</h1><p style="background:linear-gradient(#000,#333);color:#fff">Gradient</p>
    <div style="position:relative;height:60px"><div style="position:absolute;inset:0;background:#111"></div><p style="position:relative;color:#fff">Over a sibling</p></div>
    <button disabled style="color:#ccc;background:#fff">Old</button><span aria-hidden="true" style="color:#eee">~</span>
    <span style="position:absolute;width:1px;height:1px;overflow:hidden;color:#fff">For readers</span>`),
  '/dialog': doc('<p id="p">x</p><script>if (confirm("Delete?")) console.error("accepted"); console.warn("only a warning")</script>'),
  '/stream': doc('<p>x</p><script>new EventSource("/events"); const c = new AbortController(); fetch("/api/slow", { signal: c.signal }).catch(() => {}); c.abort()</script>'),
  '/covered': doc('<button>Pay</button><div id="cookies" style="position:fixed;inset:0;background:#fff">Cookies</div>'),
  '/webgl': doc('<canvas id="c"></canvas><script>if (!document.getElementById("c").getContext("webgl")) console.error("no webgl")</script>'),
  '/fades': doc(`<style>body{background:#fff;transition:background 1.2s}body.n{background:#003}button{background:#fff;color:#000}</style>
    <button style="font:inherit" onclick="document.body.className='n';setTimeout(() => { document.title = 'x'; document.getElementById('d').textContent = 'done' }, 1500)">Night</button><p id="d" style="opacity:0">wait</p>`),
  '/look': doc(`<h1 style="font:32px Georgia, serif">Hi</h1><p>One</p><p>Two <small style="font-size:14px">three</small></p>
    <button style="font:inherit;border-radius:8px">Go</button><button style="font:inherit;border-radius:50%">Up</button><div style="border-radius:4px">No box</div>`),
  // Text that leaves on purpose: a badge, a scroller, an ellipsis, and a word of a poster that is read elsewhere.
  '/inside': doc(`<div style="width:100px;background:#eee;position:relative"><p>Two words</p><span style="position:absolute;right:-30px;top:0">New</span></div>
    <div style="width:100px;overflow-x:auto;background:#eee;white-space:nowrap">A long line in a scroller</div>
    <div style="width:100px;overflow:hidden;text-overflow:ellipsis;background:#eee;white-space:nowrap">A long line with an ellipsis</div>
    <div style="width:100px;background:#eee;overflow:hidden"><b aria-hidden="true" style="font-size:90px">BIG</b></div>`),
  '/tall': doc('<div style="height:5000px">x</div>'),
}

// A list that comes from an API, with its states and an action. `isBroken` leaves out the error handling.
const invoices = (isBroken) => doc(`<h1>Invoices</h1><div id="list" aria-busy="true">Loading invoices...</div>
  <form id="new"><label>Client <input id="client" style="height:44px"></label> <label>Due <input type="date" id="due" style="height:44px"></label>
  <label>Currency <select id="currency" style="height:44px"><option>ARS</option><option>USD</option></select></label> <button>Add invoice</button></form>
  <p role="status" id="status"></p><button disabled>Export</button>
  <a href="http://example.com/" style="display:block;line-height:44px">Help</a><a href="/form" target="_blank" style="display:block;line-height:44px">Terms</a>
  <script>
    const list = document.getElementById('list')
    const load = async () => {
      const answer = await fetch('/api/invoices')
      if (!answer.ok) throw new Error('status ' + answer.status)
      const all = await answer.json()
      list.textContent = all.length ? all.join(', ') : 'No invoices yet'
    }
    load()${isBroken ? '' : `.catch((error) => { console.error(error); list.textContent = 'Your invoices did not load' })`}
    document.getElementById('new').onsubmit = async (event) => {
      event.preventDefault()
      const body = ['client', 'due', 'currency'].map((id) => document.getElementById(id).value).join(' ')
      const answer = await fetch('/api/add', { method: 'POST', body })
      document.getElementById('status').textContent = answer.ok ? 'Added ' + body : 'It was not added'
    }
  </script>`)
const STATES = [
  { name: 'ideal' },
  { name: 'empty', network: { match: '/api/invoices', do: { json: [] } } },
  { name: 'loading', network: { match: '/api/invoices', do: 'delay' } },
  { name: 'error', network: { match: '/api/invoices', do: 'fail' } },
]

let server
let added = []
let base
let work
const mine = () => readdirSync(tmpdir()).filter((one) => one.startsWith('eva-browser-'))
const profilesBefore = mine()
const run = (page, options = {}) => check({ target: page.startsWith('/') ? base + page : page, outDir: mkdtempSync(path.join(work, 'out-')), ...options })

before(async () => {
  assert.ok(findBrowser(), 'these tests need Chrome, Edge or Chromium')
  work = mkdtempSync(path.join(tmpdir(), 'eva-check-test-'))
  server = createServer((req, res) => {
    const html = PAGES[req.url]?.[0] ?? HEALTHY[req.url]
    if (html) return res.setHeader('content-type', 'text/html').end(html)
    if (req.url === '/invoices') return res.setHeader('content-type', 'text/html').end(invoices(false))
    if (req.url === '/invoices-broken') return res.setHeader('content-type', 'text/html').end(invoices(true))
    if (req.url === '/api/invoices') return res.setHeader('content-type', 'application/json').end('["Ana 100"]')
    if (req.url === '/api/add') {
      let body = ''
      req.on('data', (data) => { body += data }).on('end', () => { added.push(body); res.end('{}') })
      return undefined
    }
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

describe('faults', () => {
  for (const [page, [, kind, text]] of Object.entries(PAGES)) {
    test(page, async () => {
      const result = await run(page)
      assert.ok(result.ok, result.reason)
      assert.deepEqual([...new Set(result.problems.map((one) => one.kind))], [kind], JSON.stringify(result.problems))
      assert.equal(result.problems.length, 1, JSON.stringify(result.problems))
      assert.match(result.problems[0].detail, text)
      // What only happens on a phone is reported only there.
      const isPhoneOnly = ['overflow', 'viewport', 'target', 'zoom'].includes(kind)
      assert.deepEqual(result.problems[0].places, isPhoneOnly ? ['ideal 375'] : ['ideal 375', 'ideal 1440'])
    })
  }
})

describe('healthy pages report nothing', () => {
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

test('a change that is animated is photographed when it ends', async () => {
  const result = await run('/fades', { widths: [375], steps: [{ click: 'Night' }] })
  assert.deepEqual(result.problems, [])
  const again = await run('/fades', { widths: [375], steps: [{ click: 'Night' }, { expect: 'done' }] })
  assert.equal(readFileSync(result.screens[1].screenshot).equals(readFileSync(again.screens[1].screenshot)), true)
})

test('the look of the page: its sizes, typefaces and corners, once each', async () => {
  const result = await run('/look', { widths: [375, 1440] })
  assert.deepEqual(result.problems, [])
  assert.deepEqual(result.look, { state: 'ideal', width: 1440, sizes: [14, 16, 32], faces: ['Georgia', 'sans-serif'], corners: ['8px', 'round'] })
})

describe('limits', () => {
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
    const inside = await check({ target: 'index.html?a=1', root, outDir: path.join(work, 'file') })
    assert.ok(inside.ok, inside.reason)
    assert.deepEqual(inside.problems, [])
    for (const target of ['../secret.html', path.join(work, 'secret.html'), pathToFileURL(path.join(work, 'secret.html')).href, 'missing.html', 'notes.txt']) assert.equal(targetUrl(target, root), undefined, target)
    const escape = await check({ target: 'index.html', root, states: [{ name: 'other', path: '../secret.html' }] })
    assert.match(escape.reason, /outside the project/)
  })

  test('from the command line, over stdin', async () => {
    const child = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'check.mjs')], { stdio: ['pipe', 'pipe', 'inherit'] })
    child.stdin.end(JSON.stringify({ target: `${base}/form`, widths: [375], outDir: path.join(work, 'cli') }))
    let out = ''
    for await (const chunk of child.stdout) out += chunk
    assert.equal(JSON.parse(out).ok, true)
    assert.ok(existsSync(path.join(work, 'cli/ideal-375.png')))
  })
})

describe('states and steps', () => {
  test('a page with its four states and its action reports nothing', async () => {
    const steps = [
      { expect: 'Ana 100' }, { type: 'Luz', into: 'Client' }, { type: '2027-01-15', into: 'Due' }, { type: 'usd', into: 'Currency' },
      { click: 'Add invoice', expect: 'Added Luz 2027-01-15 USD' },
    ]
    const result = await run('/invoices', { states: STATES, steps })
    assert.ok(result.ok, result.reason)
    assert.deepEqual(result.problems, [])
    assert.deepEqual(result.unchecked, [])
    assert.deepEqual(result.screens.map((one) => `${one.state} ${one.width}`), [
      'ideal 375', 'ideal-after-steps 375', 'ideal 1440', 'empty 375', 'empty 1440', 'loading 375', 'loading 1440', 'error 375', 'error 1440',
    ])
    // Once, not once per width.
    assert.deepEqual(added, ['Luz 2027-01-15 USD'])
    // Each state is a different picture.
    const pictures = result.screens.filter((one) => one.width === 375).map((one) => readFileSync(one.screenshot).toString('base64'))
    assert.equal(new Set(pictures).size, pictures.length)
  })

  test('an error nobody handles is found only in the error state', async () => {
    const result = await run('/invoices-broken', { states: STATES, widths: [375] })
    assert.equal(result.problems.length, 1, JSON.stringify(result.problems))
    assert.match(result.problems[0].detail, /status 500/)
    assert.deepEqual(result.problems[0].places, ['error 375'])
  })

  test('an action answered by a rule never reaches the server', async () => {
    const states = [{ name: 'ideal', network: { match: '/api/add', do: 'fail' } }]
    const result = await run('/invoices', { states, steps: [{ type: 'Never', into: '#client' }, { click: 'Add invoice' }, { expect: 'It was not added' }] })
    assert.deepEqual([result.problems, result.unchecked], [[], []])
    assert.ok(!added.some((one) => one.includes('Never')))
  })

  test('a state that was not simulated is said, not passed over', async () => {
    const result = await run('/form', { widths: [375], states: [{ name: 'ideal' }, { name: 'error', network: { match: '/api/none', do: 'fail' } }] })
    assert.deepEqual(result.unchecked, [{ state: 'error', reason: 'No request contains "/api/none", so this state was not simulated.' }])
  })

  test('steps that cannot be done say why, and the rest do not run', async () => {
    const why = async (step) => {
      const result = await run('/invoices', { widths: [375], steps: [step, { expect: 'never reached' }] })
      assert.equal(result.problems.length, 1, JSON.stringify(result))
      assert.equal(result.problems[0].kind, 'step')
      return result.problems[0].detail
    }
    const details = await Promise.all([{ click: 'Delete' }, { click: 'Export' }, { expect: 'Paid' }, { type: 'EUR', into: 'Currency' }, { click: 'Help' }].map(why))
    assert.match(details[0], /^Step 1, click "Delete": it is not on the page/)
    assert.match(details[1], /it is disabled/)
    assert.match(details[2], /did not appear in 5 s/)
    assert.match(details[3], /does not take "EUR"/)
    assert.match(details[4], /goes to https?:\/\/example\.com\/, which is not on this machine/)
  })

  test('a button under another element cannot be clicked, and a new window does not open', async () => {
    const covered = await run('/covered', { widths: [375], steps: [{ click: 'Pay' }] })
    assert.match(covered.problems[0].detail, /it is covered by <div#cookies>/)
    const popup = await run('/invoices', { widths: [375], steps: [{ click: 'Terms' }, { expect: 'Ana 100' }] })
    assert.deepEqual(popup.problems, [])
  })
})

test('only this machine is allowed', () => {
  for (const url of ['http://localhost:3000/a', 'https://127.0.0.1/', 'http://[::1]:80/', 'http://app.localhost/']) assert.ok(isAllowed(url), url)
  for (const url of ['http://example.com/', 'http://localhost.example.com/', 'http://localhost@example.com/', 'http://192.168.0.2/', 'javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'localhost:3000', '']) assert.ok(!isAllowed(url), url)
})

test('bad widths are refused', async () => {
  for (const widths of [[], [100], [1, 2, 3, 4], ['375'], 375]) assert.equal((await check({ target: 'http://localhost/', widths })).ok, false)
})

test('requests that make no sense are refused', () => {
  const ok = { widths: [375], states: [{ name: 'ideal' }], steps: [] }
  assert.equal(requestProblem(ok), undefined)
  const bad = [
    { states: [] }, { states: [{ name: '../x' }] }, { states: [{ name: 'empty' }] }, { states: [{ name: 'ideal' }, { name: 'ideal' }] },
    { states: [{ name: 'error', network: { match: '/api', do: 'explode' } }] }, { states: [{ name: 'error', network: { do: 'fail' } }] },
    { states: Array.from({ length: 7 }, (_, i) => ({ name: `s${i}`, path: '?a' })) },
    { steps: [{}] }, { steps: [{ type: 'a' }] }, { steps: [{ click: 'a', into: 'b' }] }, { steps: [{ click: 'a', expect: 3 }] }, { steps: 'click' }, { steps: Array(16).fill({ click: 'a' }) },
    { states: [{ name: 'empty', path: '?a' }], steps: [{ click: 'a' }] },
  ]
  for (const one of bad) assert.equal(typeof requestProblem({ ...ok, ...one }), 'string', JSON.stringify(one))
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
  const merged = mergeProblems([{ state: 'ideal', width: 375, problems }, { state: 'empty', width: 1440, problems: [problems[0], problems[0]] }])
  assert.equal(merged.length, 11)
  assert.deepEqual(merged[0].places, ['ideal 375', 'empty 1440'])
  assert.match(merged[10].detail, /3 more/)
})

test('no browser profile is left behind', () => {
  assert.deepEqual(mine().filter((one) => !profilesBefore.includes(one)), [])
})

test('no browser is opened when memory is low', () => {
  assert.match(memoryProblem('win32', 300 * 1024 ** 2), /300 MB of memory free/)
  assert.equal(memoryProblem('linux', 4 * 1024 ** 3), undefined)
  assert.equal(memoryProblem('darwin', 300 * 1024 ** 2), undefined)
})
