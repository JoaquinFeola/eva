import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseFrontmatter, renderMarkdown, renderInline, latestResults, compareVersions, resolveLink, firstLine, byMajor, fillNote, validateBenchmark, fill, money, difference, slugify, build } from './build.mjs'
import { LANGS, TEXT } from './i18n.mjs'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

test('frontmatter', () => {
  const { data, body } = parseFrontmatter('---\nversion: 1.9.1\ndate: 2026-12-14\ntitle: Clean: no hang\n---\n\n## Fixed\n- x\n')
  assert.deepEqual(data, { version: '1.9.1', date: '2026-12-14', title: 'Clean: no hang' })
  assert.equal(body, '## Fixed\n- x')
  assert.throws(() => parseFrontmatter('# no frontmatter'), /frontmatter/)
  assert.equal(parseFrontmatter('---\r\nversion: 1.0.0\r\n---\r\nbody').data.version, '1.0.0')
})

test('markdown blocks', () => {
  const html = renderMarkdown('# Title\n\nSome **bold** and `code`.\n\n- a\n- b\n\n```bash\nnpm i <x>\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n')
  assert.match(html, /<h1 id="title">Title<\/h1>/)
  assert.match(html, /<strong>bold<\/strong>/)
  assert.match(html, /<li>a<\/li>/)
  assert.match(html, /<code class="language-bash">npm i &lt;x&gt;<\/code>/)
  assert.match(html, /<th scope="col">A<\/th>/)
  assert.match(html, /<td>2<\/td>/)
})

test('markdown escapes html and unsafe links', () => {
  const html = renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1)) `<b>`')
  assert.ok(!html.includes('<script>'))
  assert.ok(!html.includes('href="javascript'))
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /<code>&lt;b&gt;<\/code>/)
})

test('repo links go to GitHub, absolute ones stay', () => {
  assert.equal(resolveLink('AGENTS.md'), 'https://github.com/JoaquinFeola/eva/blob/main/AGENTS.md')
  assert.equal(resolveLink('../plugins/eva/evals', 'benchmarks'), 'https://github.com/JoaquinFeola/eva/blob/main/plugins/eva/evals')
  assert.equal(resolveLink('https://example.com/a'), 'https://example.com/a')
  assert.equal(resolveLink('#top'), '#top')
  assert.equal(resolveLink('../../x', 'a'), null)
  assert.match(renderInline('[doc](benchmarks/README.md)'), /href="https:\/\/github.com\/JoaquinFeola\/eva\/blob\/main\/benchmarks\/README.md"/)
})

test('heading ids are unique and prefixed', () => {
  const headings = []
  const html = renderMarkdown('## Fixed\n\n## Fixed', { idPrefix: '1.9.1', headingOffset: 1, headings })
  assert.match(html, /<h3 id="1.9.1-fixed">/)
  assert.match(html, /<h3 id="1.9.1-fixed-1">/)
  assert.equal(headings.length, 2)
})

test('nested lists and continuation', () => {
  const html = renderMarkdown('- a\n  - b\n- c')
  assert.match(html, /<li>a\s*<ul>\s*<li>b<\/li>/)
})

test('version sort is numeric', () => {
  const sorted = ['1.9.1', '1.10.0', '1.2.0', '1.9.0'].sort(compareVersions)
  assert.deepEqual(sorted, ['1.2.0', '1.9.0', '1.9.1', '1.10.0'])
})

const side = (cost) => ({ score: 1, costUsd: cost })
test('latest result per case comes from the highest version', () => {
  const files = [
    { version: '1.10.0', cases: [{ name: 'a', with: side(3), without: side(4) }] },
    { version: '1.9.0', cases: [{ name: 'a', with: side(1), without: side(2) }, { name: 'b', with: side(5), without: side(6) }] },
  ]
  const r = Object.fromEntries(latestResults(files).map((c) => [c.name, c]))
  assert.equal(r.a.version, '1.10.0')
  assert.equal(r.a.with.costUsd, 3)
  assert.equal(r.b.version, '1.9.0')
})

test('first line, notes and validation', () => {
  assert.equal(firstLine('## Fixed\n- `/eva clean` hung.\n- other'), '`/eva clean` hung.')
  const c = { name: 'x', with: { score: 1, costUsd: 0.086 }, without: { score: 0.56, costUsd: 0.257 } }
  assert.equal(fillNote('{with.costUsd} vs {without.costUsd}, {without.score}', c), '$0.09 vs $0.26, 56%')
  assert.throws(() => fillNote('{with.setupCostUsd}', c), /setupCostUsd/)
  assert.throws(() => validateBenchmark({ version: '1.0.0', cases: [{ name: 'a', with: {}, without: side(1) }] }), /"with"/)
  assert.throws(() => fill('{{nope}}', {}), /nope/)
})

test('amounts, differences and ids in both languages', () => {
  assert.equal(money(0.086), '$0.09')
  assert.equal(money(0.086, 'es'), 'US$ 0,09')
  assert.equal(difference({ with: side(1), without: side(3) }), '−67%')
  assert.equal(difference({ with: side(3), without: side(2) }), '+50%')
  assert.equal(difference({ with: side(1), without: side(1) }), '0%')
  assert.equal(slugify('Instalación y qué hace'), 'instalacion-y-que-hace')
})

test('every language has the same texts', () => {
  for (const lang of LANGS) {
    for (const group of ['ui', 'cases', 'notes']) {
      assert.deepEqual(Object.keys(TEXT[lang][group]).sort(), Object.keys(TEXT.en[group]).sort(), `${lang}.${group}`)
    }
  }
})

test('the built site has both languages and no broken links', () => {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const repoRoot = path.resolve(here, '..')
  const outDir = mkdtempSync(path.join(tmpdir(), 'eva-site-'))
  try {
    const pages = build({ repoRoot, outDir, templateFile: path.join(here, 'page.html'), cssFile: path.join(here, 'style.css') })
    assert.equal(pages.length, 8)
    const html = Object.fromEntries(pages.map((p) => [p, readFileSync(path.join(outDir, p), 'utf8')]))
    const css = readFileSync(path.join(outDir, 'style.css'), 'utf8')
    for (const [, url] of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(existsSync(path.join(outDir, url)), url)
    assert.match(html['index.html'], /With EVA it answers in [\d.]+&nbsp;steps?\.<br>Without EVA, in [\d.]+\./)
    assert.match(html['es/index.html'], /Con EVA responde en [\d,]+&nbsp;pasos?\.<br>Sin EVA, en [\d,]+\./)
    const tracks = [...html['benchmarks/index.html'].matchAll(/class="(low|high)" style="--at:([\d.]+)"/g)]
    assert.ok(tracks.length > 0)
    for (let i = 0; i < tracks.length; i += 2) {
      const at = Object.fromEntries(tracks.slice(i, i + 2).map((m) => [m[1], Number(m[2])]))
      assert.ok(at.low <= at.high, 'the cheaper side is on the left')
    }
    for (const [name, text] of Object.entries(html)) {
      assert.match(text, new RegExp(`<html lang="${name.startsWith('es/') ? 'es' : 'en'}">`))
      assert.ok(!/\{\{|undefined|NaN/.test(text), `${name}: unfilled value`)
      const ids = [...text.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
      assert.equal(new Set(ids).size, ids.length, `${name}: repeated id`)
      for (const [, href] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (/^https?:/.test(href)) continue
        const [file, hash] = href.split('#')
        let target = file === '' ? name : path.posix.join(path.posix.dirname(name), file)
        if (file !== '' && !path.posix.extname(file)) target = path.posix.join(target, 'index.html')
        assert.ok(existsSync(path.join(outDir, target)), `${name}: ${href}`)
        if (hash) assert.ok(html[target].includes(`id="${hash}"`), `${name}: ${href}`)
      }
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
})

test('every page has EVA, with all her faces and her script', () => {
  const html = readFileSync(new URL('./page.html', import.meta.url), 'utf8')
  const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8')
  const js = readFileSync(new URL('./assets/eva.js', import.meta.url), 'utf8')
  assert.match(html, /<button class="eva"[^>]* hidden>/)
  assert.match(html, /assets\/eva\.js" defer/)
  for (const face of ['idle', 'happy', 'surprised', 'dizzy']) {
    assert.ok(html.includes(`class="face ${face}"`), face)
    assert.ok(css.includes(`.eva[data-face="${face}"] .${face}`), face)
    assert.ok(js.includes(`'${face}'`), face)
  }
})

test('versions are grouped by major, with the newest of each apart', () => {
  const list = ['10.0.0', '2.1.0', '2.0.0', '1.11.0'].map((version) => ({ version }))
  assert.deepEqual(byMajor(list).map(({ major, latest, older }) => [major, latest.version, older.map((e) => e.version)]), [
    ['10', '10.0.0', []], ['2', '2.1.0', ['2.0.0']], ['1', '1.11.0', []],
  ])
})

test('Spanish changelogs match a version', () => {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../changelog')
  for (const file of readdirSync(path.join(dir, 'es'))) assert.ok(existsSync(path.join(dir, file)), file)
})
