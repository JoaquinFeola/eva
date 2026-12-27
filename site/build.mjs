// Builds site/dist from the repo's own files. No dependencies, no network.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { LANGS, TEXT, VOICE } from './i18n.mjs'

const REPO = 'https://github.com/JoaquinFeola/eva'
const SITE = 'https://eva.altamaquina.com/'

export function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}

export function parseFrontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'))
  if (!m) throw new Error('missing frontmatter (--- block at the top)')
  const data = {}
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line)
    if (kv) data[kv[1]] = kv[2].trim()
  }
  return { data, body: m[2].trim() }
}

export function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function slugify(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/`/g, '').replace(/[^a-z0-9. -]+/g, '').trim().replace(/\s+/g, '-')
}

// Relative links in a repo document point to files of the repo: send them to GitHub.
export function resolveLink(url, docDir = '') {
  if (/^(https?:|mailto:|#)/i.test(url)) return url
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return null
  const hash = url.indexOf('#')
  const file = hash < 0 ? url : url.slice(0, hash)
  const joined = path.posix.normalize(path.posix.join(docDir, file))
  if (joined.startsWith('..')) return null
  return `${REPO}/blob/main/${joined}${hash < 0 ? '' : url.slice(hash)}`
}

export function renderInline(text, opts = {}) {
  const stash = []
  const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`
  let s = text.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${escapeHtml(c)}</code>`))
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
    const src = resolveLink(url, opts.docDir)
    return src ? keep(`<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">`) : escapeHtml(alt)
  })
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const href = resolveLink(url, opts.docDir)
    const inner = renderInline(label, opts)
    return href ? keep(`<a href="${escapeHtml(href)}">${inner}</a>`) : inner
  })
  s = escapeHtml(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  while (/\u0000\d+\u0000/.test(s)) s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[i])
  return s
}

const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-')
const splitRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))
const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/

// opts: docDir (for links), idPrefix, headingOffset (0 keeps levels, 1 demotes), headings (array filled with {level,text,id})
export function renderMarkdown(md, opts = {}) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const used = new Map()
  const headings = opts.headings || []
  const out = []
  const inline = (t) => renderInline(t, opts)

  const uniqueId = (text) => {
    const base = (opts.idPrefix ? opts.idPrefix + '-' : '') + (slugify(text) || 'section')
    const n = used.get(base) || 0
    used.set(base, n + 1)
    return n ? `${base}-${n}` : base
  }

  const block = (ls) => renderMarkdown(ls.join('\n'), { ...opts, headings: [] })

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }

    const fence = /^```\s*([\w+-]*)\s*$/.exec(line)
    if (fence) {
      const code = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++])
      i++
      const cls = fence[1] ? ` class="language-${escapeHtml(fence[1])}"` : ''
      out.push(`<pre tabindex="0"><code${cls}>${escapeHtml(code.join('\n'))}</code></pre>`)
      continue
    }

    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
    if (h) {
      const level = Math.min(6, h[1].length + (opts.headingOffset || 0))
      const id = uniqueId(h[2])
      headings.push({ level: h[1].length, text: h[2].replace(/`/g, ''), id })
      out.push(`<h${level} id="${escapeHtml(id)}">${inline(h[2])}</h${level}>`)
      i++
      continue
    }

    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue }

    if (line.trim().startsWith('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = splitRow(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(splitRow(lines[i++]))
      const th = head.some(Boolean) ? `<thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>` : ''
      const tb = rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')
      out.push(`<div class="table-scroll" tabindex="0" role="region" aria-label="${escapeHtml(opts.tableLabel || 'Table')}">\n<table>${th}<tbody>${tb}</tbody></table>\n</div>`)
      continue
    }

    if (/^>\s?/.test(line)) {
      const q = []
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''))
      out.push(`<blockquote>${block(q)}</blockquote>`)
      continue
    }

    const li = LIST_ITEM.exec(line)
    if (li && li[1].length === 0) {
      const ordered = /\d/.test(li[2])
      const items = []
      while (i < lines.length) {
        const m = LIST_ITEM.exec(lines[i])
        if (m && m[1].length === 0) {
          items.push([m[3]])
          i++
        } else if (lines[i].trim() && /^\s+/.test(lines[i]) && items.length) {
          items[items.length - 1].push(lines[i].replace(/^ {1,2}/, ''))
          i++
        } else break
      }
      const tag = ordered ? 'ol' : 'ul'
      const html = items.map((it) => {
        let inner = block(it).trim()
        inner = inner.replace(/^<p>([^\n]*)<\/p>(?=\n<[uo]l>|$)/, '$1')
        return `<li>${inner}</li>`
      }).join('\n')
      out.push(`<${tag}>\n${html}\n</${tag}>`)
      continue
    }

    const para = [lines[i++].trim()]
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|>)/.test(lines[i])) {
      const m = LIST_ITEM.exec(lines[i])
      if (m && m[1] === '') break
      if (lines[i].trim().startsWith('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) break
      para.push(lines[i++].trim())
    }
    out.push(`<p>${inline(para.join(' '))}</p>`)
  }
  return out.join('\n')
}

export function firstLine(body) {
  for (const raw of body.split('\n')) {
    const l = raw.trim()
    if (!l || l.startsWith('#') || l.startsWith('|') || l.startsWith('```')) continue
    return l.replace(/^([-*]|\d+\.)\s+/, '')
  }
  return ''
}

// For each case name, the result from the highest version that has it.
export function latestResults(files) {
  const sorted = [...files].sort((a, b) => compareVersions(a.version, b.version))
  const byName = new Map()
  for (const f of sorted) for (const c of f.cases) byName.set(c.name, { ...c, version: f.version })
  return [...byName.values()]
}

export const money = (n, lang = 'en') => (lang === 'es' ? `US$ ${n.toFixed(2).replace('.', ',')}` : `$${n.toFixed(2)}`)
export const percent = (n) => `${Math.round(n * 100)}%`

// ---------- reading ----------

function read(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch (e) {
    throw new Error(`${file}: cannot read (${e.code || e.message})`)
  }
}

function withFile(file, fn) {
  try {
    return fn()
  } catch (e) {
    if (String(e.message).startsWith(file)) throw e
    throw new Error(`${file}: ${e.message}`)
  }
}

export function loadChangelog(dir) {
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'))
  return files.map((f) => {
    const file = path.join(dir, f)
    return withFile(file, () => {
      const { data, body } = parseFrontmatter(read(file))
      for (const k of ['version', 'date', 'title']) if (!data[k]) throw new Error(`missing "${k}" in frontmatter`)
      if (!/^\d+\.\d+\.\d+$/.test(data.version)) throw new Error(`bad version "${data.version}"`)
      if (`${data.version}.md` !== f) throw new Error(`version ${data.version} does not match the file name`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error(`bad date "${data.date}"`)
      return { ...data, body }
    })
  }).sort((a, b) => compareVersions(b.version, a.version))
}

// [{ major: '2', latest, older }], newest first. The list comes sorted, newest first.
export function byMajor(entries) {
  const groups = new Map()
  for (const e of entries) {
    const major = e.version.split('.')[0]
    groups.set(major, [...(groups.get(major) ?? []), e])
  }
  return [...groups].map(([major, [latest, ...older]]) => ({ major, latest, older }))
}

const isNum = (n) => typeof n === 'number' && Number.isFinite(n)

export function validateBenchmark(json) {
  if (!json || typeof json.version !== 'string' || !Array.isArray(json.cases)) throw new Error('expected { version, cases: [] }')
  for (const c of json.cases) {
    if (!c || typeof c.name !== 'string') throw new Error('a case has no name')
    for (const side of ['with', 'without']) {
      const r = c[side]
      if (!r || !isNum(r.score) || !isNum(r.costUsd)) throw new Error(`case "${c.name}": "${side}" needs numeric score and costUsd`)
    }
  }
}

export function loadBenchmarks(dir) {
  return readdirSync(dir).filter((f) => /^\d+\.\d+\.\d+\.json$/.test(f)).map((f) => {
    const file = path.join(dir, f)
    return withFile(file, () => {
      const json = JSON.parse(read(file))
      validateBenchmark(json)
      if (`${json.version}.json` !== f) throw new Error(`version ${json.version} does not match the file name`)
      return json
    })
  })
}

// ---------- templates ----------

export function fill(tpl, data, file = 'template') {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in data)) throw new Error(`${file}: unknown placeholder {{${k}}}`)
    return data[k]
  })
}

// "{a} with EVA" in a site text becomes the value.
const put = (text, data) => text.replace(/\{(\w+)\}/g, (_, k) => data[k])

export function parseTemplates(text) {
  const t = {}
  for (const m of text.matchAll(/<template data-name="([\w-]+)">\n?([\s\S]*?)<\/template>/g)) t[m[1]] = m[2]
  return t
}

// "{with.costUsd}" in a note becomes the value from the data.
export function fillNote(note, c, lang = 'en') {
  return note.replace(/\{(with|without)\.(\w+)\}/g, (_, side, field) => {
    const v = c[side]?.[field]
    if (!isNum(v)) throw new Error(`note for "${c.name}" needs ${side}.${field}`)
    return field === 'score' ? percent(v) : /usd/i.test(field) ? money(v, lang) : String(v)
  })
}

// Difference in cost with EVA against without: "−67%", "+44%".
export function difference(c) {
  const d = Math.round((c.with.costUsd / c.without.costUsd - 1) * 100)
  return d === 0 ? '0%' : `${d < 0 ? '−' : '+'}${Math.abs(d)}%`
}

const byDifference = (a, b) => a.with.costUsd / a.without.costUsd - b.with.costUsd / b.without.costUsd

function num1(n, lang) {
  const s = String(Math.round(n * 10) / 10)
  return lang === 'es' ? s.replace('.', ',') : s
}

// The costs of a list share one scale, so they can be compared between cases.
function cases(list, tpls, lang, detail) {
  const { ui, cases: names, notes } = TEXT[lang]
  const max = Math.max(...list.flatMap((c) => [c.with.costUsd, c.without.costUsd]))
  // The dearest one stops short of the end, to leave room for its label.
  const at = (v) => (v / max * 0.96).toFixed(3)
  return [...list].sort(byDifference).map((c) => {
    const text = names[c.name]
    if (!text) throw new Error(`site/i18n.mjs: "${lang}" has no title for the case "${c.name}"`)
    const [a, b] = [percent(c.with.score), percent(c.without.score)]
    const note = notes[c.name]
    const cheaper = c.with.costUsd <= c.without.costUsd
    const meta = detail ? [
      [c.version && `EVA ${c.version}`, c.runs && `${c.runs} ${ui.runs}`, c.model, c.date].filter(Boolean).join(' · '),
      isNum(c.with.turns) && isNum(c.without.turns) && put(ui.turnsMeta, { a: num1(c.with.turns, lang), b: num1(c.without.turns, lang) }),
      isNum(c.with.seconds) && isNum(c.without.seconds) && put(ui.timeMeta, { a: Math.round(c.with.seconds), b: Math.round(c.without.seconds) }),
    ].filter(Boolean) : []
    const details = [
      detail && escapeHtml(text.description || c.description || ''),
      note && escapeHtml(fillNote(note, c, lang)),
      meta.map(escapeHtml).join('<br>'),
    ].filter(Boolean)
    return fill(tpls.case, {
      ...ui,
      title: escapeHtml(text.title),
      score: a === b ? put(ui.sameScore, { a }) : put(ui.otherScore, { a, b }),
      withCost: money(c.with.costUsd, lang),
      withoutCost: money(c.without.costUsd, lang),
      withAt: at(c.with.costUsd),
      withoutAt: at(c.without.costUsd),
      withSide: cheaper ? 'low' : 'high',
      withoutSide: cheaper ? 'high' : 'low',
      diff: difference(c),
      details: details.length ? `<div class="details">${details.map((d) => `<p>${d}</p>`).join('')}</div>` : '',
    }, 'page.html case')
  }).join('\n')
}

// The sentence that closes "What the next session knows", with the numbers of the case "resume".
function resumeFact(c, lang) {
  const { ui } = TEXT[lang]
  const [a, b] = [c.with, c.without]
  const score = [percent(a.score), percent(b.score)]
  return {
    fact: put(ui.fact, { a: `${num1(a.turns, lang)}&nbsp;${a.turns === 1 ? ui.step : ui.steps}`, b: num1(b.turns, lang) }),
    factDetail: put(ui.factDetail, {
      a: `${Math.round(a.seconds)} s`, b: `${Math.round(b.seconds)} s`,
      costA: money(a.costUsd, lang), costB: money(b.costUsd, lang),
      score: put(score[0] === score[1] ? ui.sameScore : ui.otherScore, { a: score[0], b: score[1] }),
    }),
  }
}

// ---------- pages ----------

const NAV = [
  ['', 'navHome'],
  ['docs/', 'navDocs'],
  ['changelog/', 'navChangelog'],
  ['benchmarks/', 'navBenchmarks'],
]
const LANG_NAMES = { en: 'English', es: 'Español' }
const langDir = (lang) => (lang === 'en' ? '' : `${lang}/`)
const up = (dir) => '../'.repeat(dir.split('/').length - 1)

function page(shell, { lang, dir, title, description, main, version }) {
  const { ui } = TEXT[lang]
  const home = up(dir) || './'
  const assets = up(langDir(lang) + dir)
  const nav = NAV.map(([href, key]) => `<a href="${href === '' ? home : up(dir) + href}"${href === dir ? ' aria-current="page"' : ''}>${ui[key]}</a>`).join('')
  const langs = LANGS.map((l) => (l === lang
    ? `<span lang="${l}">${LANG_NAMES[l]}</span>`
    : `<a href="${assets + langDir(l) + dir || './'}" hreflang="${l}" lang="${l}">${LANG_NAMES[l]}</a>`)).join('')
  const alternates = [...LANGS.map((l) => [l, l]), ['x-default', 'en']]
    .map(([code, l]) => `<link rel="alternate" hreflang="${code}" href="${SITE}${langDir(l)}${dir}">`).join('\n')
  return fill(shell, { ...ui, voiceLines: escapeHtml(JSON.stringify(VOICE[lang])), lang, title: escapeHtml(title), description: escapeHtml(description), home, assets, nav, langs, alternates, main, version: escapeHtml(version), repo: REPO }, 'page.html shell')
}

function tocHtml(headings, label) {
  const items = headings.filter((h) => h.level === 2).map((h) => `<li><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`).join('')
  return items ? `<nav class="toc" aria-label="${label}"><ul>${items}</ul></nav>` : ''
}

// The link to the other language is for GitHub: the site has its own.
const dropLangLink = (md) => md.replace(/^\[(English|Español)\]\([^)]*\)\n+/m, '')

export function build({ repoRoot, outDir, templateFile, cssFile }) {
  const tpls = withFile(templateFile, () => parseTemplates(read(templateFile)))
  for (const k of ['shell', 'home', 'key', 'case', 'docs', 'changelog', 'benchmarks']) {
    if (!tpls[k]) throw new Error(`${templateFile}: missing <template data-name="${k}">`)
  }

  const pluginFile = path.join(repoRoot, 'plugins/eva/.claude-plugin/plugin.json')
  const version = withFile(pluginFile, () => {
    const v = JSON.parse(read(pluginFile)).version
    if (!v) throw new Error('no version')
    return v
  })
  const changelog = loadChangelog(path.join(repoRoot, 'changelog'))
  const translated = { es: new Map(loadChangelog(path.join(repoRoot, 'changelog/es')).map((e) => [e.version, e])) }
  const results = latestResults(loadBenchmarks(path.join(repoRoot, 'benchmarks')))
  const real = results.filter((c) => (c.kind || 'real') === 'real')
  const evals = results.filter((c) => c.kind === 'eval')
  const resume = results.find((c) => c.name === 'resume')
  if (!resume || !isNum(resume.with.turns) || !isNum(resume.without.turns)) throw new Error('benchmarks/*.json: the case "resume" needs a result with turns')
  // The home page shows the real sessions and the one check with a cost worth explaining.
  const featured = results.filter((c) => real.includes(c) || TEXT.en.notes[c.name])

  const pages = {}
  for (const lang of LANGS) {
    const { ui } = TEXT[lang]
    const key = fill(tpls.key, ui, 'page.html key')
    const suffix = lang === 'en' ? '' : `.${lang}`
    const readme = dropLangLink(read(path.join(repoRoot, `README${suffix}.md`)))
    const benchReadme = dropLangLink(read(path.join(repoRoot, `benchmarks/README${suffix}.md`)))
    // A version without a translation is shown in English and marked as such.
    const entriesOf = changelog.map((e) => {
      const own = lang === 'en' ? e : translated[lang]?.get(e.version)
      return own ? { ...own, attr: '' } : { ...e, attr: ' lang="en"' }
    })
    const add = (dir, title, description, main) => {
      pages[`${langDir(lang)}${dir}index.html`] = page(tpls.shell, { lang, dir, title, description, main, version })
    }

    add('', ui.homeTitle, ui.homeDescription, fill(tpls.home, {
      ...ui,
      assets: up(langDir(lang)),
      key,
      relayAnswer: ui.relayAnswer.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''),
      ...resumeFact(resume, lang),
      cases: cases(featured, tpls, lang, false),
      evals: put(ui.evalsLine, { total: evals.length, more: evals.filter((c) => c.with.costUsd > c.without.costUsd).length }),
      latest: byMajor(entriesOf).slice(0, 3).map(({ latest: e }) => `<li${e.attr}><a href="changelog/#${escapeHtml(e.version)}">${escapeHtml(e.version)} ${escapeHtml(e.title)}</a><p>${renderInline(firstLine(e.body))}</p></li>`).join('\n'),
    }, 'page.html home'))

    const headings = []
    const docBody = renderMarkdown(readme, { headings, tableLabel: ui.table })
    add('docs/', ui.docsTitle, ui.docsDescription, fill(tpls.docs, { toc: tocHtml(headings, ui.onThisPage), body: docBody }, 'page.html docs'))

    const release = (e) => `<article class="release" id="${escapeHtml(e.version)}"${e.attr}>
<h3><a href="#${escapeHtml(e.version)}">${escapeHtml(e.version)}</a> <span class="rt">${escapeHtml(e.title)}</span></h3>
<p class="quiet"><time datetime="${escapeHtml(e.date)}">${escapeHtml(e.date)}</time> · <a href="${REPO}/blob/v${escapeHtml(e.version)}/README.md">${ui.readmeAt}</a></p>
${renderMarkdown(e.body, { docDir: 'changelog', idPrefix: e.version, headingOffset: 2, tableLabel: ui.table })}
</article>`
    const majors = byMajor(entriesOf)
    const entries = majors.map(({ major, latest, older }) => `<section class="major" aria-labelledby="v${major}">
<h2 id="v${major}">${put(ui.majorHeading, { major })}</h2>
${release(latest)}
${older.length === 0 ? '' : `<details class="older"><summary>${put(older.length === 1 ? ui.olderOne : ui.olderMany, { major, count: older.length })}</summary>
${older.map(release).join('\n')}
</details>`}
</section>`).join('\n')
    const versionLinks = majors.map(({ major, latest: e }) => `<li><a href="#v${major}">${put(ui.majorHeading, { major })}</a> <span class="quiet">${escapeHtml(e.version)}</span></li>`).join('')
    add('changelog/', ui.changelogTitle, ui.changelogDescription, fill(tpls.changelog, { ...ui, versionLinks, entries }, 'page.html changelog'))

    add('benchmarks/', ui.benchmarksTitle, ui.benchmarksDescription, fill(tpls.benchmarks, {
      ...ui,
      key,
      realCases: cases(real, tpls, lang, true),
      evalCases: cases(evals, tpls, lang, true),
      body: renderMarkdown(benchReadme.replace(/^# .*\n/, ''), { docDir: 'benchmarks', headingOffset: 1, tableLabel: ui.table }),
    }, 'page.html benchmarks'))
  }

  rmSync(outDir, { recursive: true, force: true })
  for (const [name, html] of Object.entries(pages)) {
    const dest = path.join(outDir, name)
    mkdirSync(path.dirname(dest), { recursive: true })
    writeFileSync(dest, html)
  }
  writeFileSync(path.join(outDir, '.nojekyll'), '')
  cpSync(cssFile, path.join(outDir, 'style.css'))
  cpSync(path.join(path.dirname(cssFile), 'assets'), path.join(outDir, 'assets'), { recursive: true })
  return Object.keys(pages)
}

const here = path.dirname(fileURLToPath(import.meta.url))
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const written = build({
      repoRoot: path.resolve(here, '..'),
      outDir: path.join(here, 'dist'),
      templateFile: path.join(here, 'page.html'),
      cssFile: path.join(here, 'style.css'),
    })
    console.log(`site/dist: ${written.join(', ')}`)
  } catch (e) {
    console.error(`Build failed: ${e.message}`)
    process.exit(1)
  }
}
