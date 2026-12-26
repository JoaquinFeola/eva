// EVA's behavior on the page, with the few browser pieces she uses replaced by stand-ins. How she looks is not tested here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import vm from 'node:vm'
import { LANGS, VOICE } from './i18n.mjs'

const source = readFileSync(new URL('./assets/eva.js', import.meta.url), 'utf8')

function element(size = {}) {
  const classes = new Set()
  const on = {}
  return {
    dataset: {}, style: {}, attrs: {}, hidden: true, textContent: '', offsetWidth: 100, offsetHeight: 120, ...size,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, is) => (is ? classes.add(c) : classes.delete(c)),
      replace: (a, b) => { classes.delete(a); classes.add(b) },
    },
    setAttribute(name, value) { this.attrs[name] = value },
    getAttribute(name) { return this.attrs[name] },
    addEventListener: (name, fn) => { (on[name] ??= []).push(fn) },
    fire: (name, event = {}) => on[name]?.forEach((fn) => fn({ button: 0, pointerId: 1, timeStamp: 1e6, preventDefault() {}, ...event })),
    setPointerCapture() {},
  }
}

function page({ stored = {}, splashing = false, reduced = true, width = 1200 } = {}) {
  const eva = element(), bubble = element(), button = element(), root = element({ clientWidth: width, lang: 'es' })
  eva.dataset = { face: 'idle', lines: JSON.stringify(VOICE.es) }
  eva.querySelectorAll = () => []
  button.dataset = { on: 'unmute', off: 'mute' }
  const splashImage = { getBoundingClientRect: () => ({ left: 540, top: 200, width: 120, height: 140 }) }
  const line = element()
  const found = { '.eva': eva, '.eva-say': bubble, '.voice': button, '.eva-thread': { style: {}, querySelector: () => line }, '.splash img': splashImage }
  if (splashing) root.classList.add('splashing')
  const played = [], timers = [], doc = element(), win = element()
  const window = {
    document: { currentScript: { src: 'https://x.test/assets/eva.js' }, documentElement: root, querySelector: (q) => found[q], addEventListener: doc.addEventListener },
    localStorage: { getItem: (k) => stored[k] ?? null, setItem: (k, v) => { stored[k] = v } },
    matchMedia: () => ({ matches: reduced }),
    Audio: class { constructor(src) { this.src = src } play() { played.push(this.src); return Promise.reject(new Error('blocked')) } pause() {} },
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout() {}, requestAnimationFrame() {}, cancelAnimationFrame() {},
    addEventListener: win.addEventListener, removeEventListener() {},
    innerHeight: 800, PointerEvent: class {}, JSON, Math,
  }
  window.window = window
  vm.runInNewContext(source, window)
  const at = () => eva.style.transform.match(/-?[\d.]+/g).map(Number)
  return { eva, bubble, button, root, played, timers, stored, doc, at }
}
const drag = (eva, ...points) => {
  const [x, y] = eva.style.transform.match(/-?[\d.]+/g).map(Number)
  eva.fire('pointerdown', { clientX: x + 50, clientY: y + 60 })
  points.forEach(([clientX, clientY], i) => eva.fire('pointermove', { clientX, clientY, timeStamp: 1000 + i * 40 }))
}

test('every line has its recording in both languages', () => {
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(VOICE[lang]), Object.keys(VOICE.en))
    for (const name of Object.keys(VOICE[lang])) {
      assert.ok(existsSync(new URL(`./assets/voice/${lang}/${name}.mp3`, import.meta.url)), `${lang}/${name}.mp3`)
      if (!['hello', 'thread', 'again'].includes(name)) assert.ok(source.includes(`'${name}'`), name)
    }
  }
})

test('she goes with the pointer and returns to the nearest side when let go', () => {
  const { eva, at, stored, bubble } = page()
  const start = at()
  assert.ok(start[0] > 1000)
  drag(eva, [700, 400], [300, 300])
  assert.ok(at()[0] > 100 && at()[0] < 400, 'follows the pointer into the middle')
  assert.equal(eva.dataset.face, 'surprised')
  assert.equal(bubble.textContent, VOICE.es.grab)
  eva.fire('pointerup')
  assert.ok(at()[0] < 20, 'rests on the left')
  assert.match(stored['eva-place'], /^left /)
  drag(eva, [600, 300], [900, 300])
  eva.fire('pointerup')
  assert.ok(at()[0] > 1000, 'rests on the right')
})

test('on a phone she rests whole on either side', () => {
  for (const place of ['left 0.5', 'right 0.5']) {
    const { eva, at } = page({ width: 375, stored: { 'eva-place': place } })
    assert.ok(at()[0] >= 0 && at()[0] + eva.offsetWidth <= 375, place)
  }
})

test('shaking makes her dizzy, once', () => {
  const { eva, played } = page()
  drag(eva, ...Array.from({ length: 12 }, (_, i) => [i % 2 ? 640 : 500, 400]))
  assert.equal(eva.dataset.face, 'dizzy')
  assert.equal(played.filter((src) => src.endsWith('/es/dizzy.mp3')).length, 1)
})

test('she talks when clicked or when a command is copied, and never by herself', () => {
  const { eva, bubble, played, doc } = page()
  assert.deepEqual(played, [])
  for (const name of ['hello', 'thread', 'again', 'hello']) {
    eva.fire('click')
    assert.equal(bubble.textContent, VOICE.es[name])
    assert.equal(played.at(-1), `https://x.test/assets/voice/es/${name}.mp3`)
  }
  doc.fire('eva', { detail: 'copied' })
  assert.equal(bubble.textContent, VOICE.es.copied)
})

test('muted, she still shows the words, and the choice is kept', () => {
  const { eva, button, bubble, played, stored } = page()
  button.fire('click')
  assert.equal(stored['eva-voice'], 'off')
  assert.equal(button.getAttribute('aria-label'), 'unmute')
  eva.fire('click')
  assert.equal(bubble.textContent, VOICE.es.hello)
  assert.deepEqual(played, [])
  assert.equal(page({ stored }).button.getAttribute('aria-label'), 'unmute')
})

test('the splash ends by itself and she goes to her side', () => {
  const { root, timers, at, played } = page({ splashing: true })
  const end = timers.find((one) => one.ms === 2500)
  assert.ok(end)
  end.fn()
  assert.ok(root.classList.contains('splashed') && !root.classList.contains('splashing'))
  assert.ok(at()[0] > 1000)
  assert.deepEqual(played, [])
})
