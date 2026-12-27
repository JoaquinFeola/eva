import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { MOOD_TEXT, character } from './character'
import { CATALOG, STACK_IDS, cacheLeft, detectStack, missingMcps, missingPlugins, packageManagerOf, cloudflareAccountsConfig, parseCloudflare, parseCloudflareAccounts, parseGemini, parseTokens, parseWranglerToken, splitNeurons, usageLine, cloudflareCurlConfig, statusLine, toMeters, until } from './register'
import { CHECK_HEADER, CHECK_NOTICE, checkAnswer, isScreenFile, parseScreenAnswer, screenReport } from './screen'

const COMPOSE = {
  model: 'claude-opus-5-5',
  promptModel: 'claude-opus-5-5',
  surfaces: ['terminal'],
  tools: [],
  outputStyle: null,
  traits: [],
} as const

// The tests use paths from the root (`/p`), valid on every system: on Windows the engine adds the drive, and this takes it off.
const slash = (path: string) => path.replace(/\\/g, '/').replace(/^[a-zA-Z]:(?=\/)/, '')
const rel = (path: string) => slash(path).replace(/^\/p\//, '').replace(/^.*?(\.eva\/)/, '$1')

// An in-memory disk for each test's .eva/.
const disk = (files: Record<string, string>) => {
  const written: Record<string, string> = {}
  const hooks = {
    exists: (_: unknown, e: { path: string }) => ({
      value:
        rel(e.path) in files ||
        rel(e.path) in written ||
        (/(^|\/)\.eva$/.test(e.path.replace(/\\/g, '/')) && [...Object.keys(files), ...Object.keys(written)].some(key => key.startsWith('.eva/'))) || (/(^|\/)\.git$/.test(e.path.replace(/\\/g, '/')) && '.git' in files),
    }),
    read: (_: unknown, e: { path: string }) => ({ value: written[rel(e.path)] ?? files[rel(e.path)] ?? '' }),
    write: (_: unknown, e: { path: string; text?: string }) => {
      written[rel(e.path)] = String(e.text ?? '')

      return { value: undefined }
    },
  }

  return { written, hooks }
}

test('prompt.compose appends the orchestrator rules last', async ($, on) => {
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'base', scope: 'shared' }] }))

  const { sections } = await $.prompt.compose(COMPOSE)

  expect(sections.map(one => one.id)).toEqual(['intro', 'eva:rules'])
  expect(sections[1]?.text).toContain('eva:implementer')
})

test('prompt.context carries state, checkpoint and glossary', async ($, on) => {
  const { hooks } = disk({
    '.eva/state.md': '## Doing\nEVA meters',
    '.eva/glossary.md': '| EVA | the mod |',
    '.eva/checkpoint.json': JSON.stringify({
      version: 1,
      updatedAt: '2026-12-11T10:00:00.000Z',
      requests: ['build the meters band'],
      lastAnswer: 'Theme is done',
      files: ['plugins/eva/hooks/look.ts'],
    }),
  })
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('settings.read', () => ({ value: {} }))
  on('prompt.context', () => ({ blocks: [] }))

  const { blocks } = await $.prompt.context({ blocks: [] })
  const eva = blocks.find(one => one.name === 'eva')?.text ?? ''

  expect(eva).toContain('EVA meters')
  expect(eva).toContain('build the meters band')
  expect(eva).toContain('Theme is done')
  expect(eva).toContain('look.ts')
  expect(eva).toContain('| EVA | the mod |')
})

for (const saved of [true, false]) {
  test(`a project ${saved ? 'with' : 'without'} a saved design ${saved ? 'points to it' : 'does not mention it'}`, async ($, on) => {
    const { hooks } = disk({
      '.eva/state.md': '## Doing\nx',
      ...(saved ? { '.eva/design/design.md': '# Design v1\nWarm paper, one red' } : {}),
    })
    on('fs.exists', hooks.exists)
    on('fs.read', hooks.read)
    on('settings.read', () => ({ value: {} }))
    on('prompt.context', () => ({ blocks: [] }))

    const { blocks } = await $.prompt.context({ blocks: [] })
    const eva = blocks.find(one => one.name === 'eva')?.text ?? ''

    expect(eva.includes('.eva/design/design.md')).toBe(saved)
    expect(eva).not.toContain('Warm paper')
  })
}

test('compaction saves the state to .eva/state.md', async ($, on) => {
  const { written, hooks } = disk({ '.git': '' })
  on('fs.list', () => ({ value: [{ name: 'README.md', kind: 'file', size: 0, mtimeMs: 0, isLink: false }] }) as never)
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  const logs: string[] = []
  on('ui.log', (_, e) => {
    logs.push(JSON.stringify(e))

    return { value: undefined }
  })
  on('clock.now', () => ({ value: Date.parse('2026-12-11T12:00:00Z') }))
  on('session.id', () => ({ value: 'sesion-1' }))
  on('session.compact', (_, e) => {
    expect(e.instructions).toContain('## Active spec or plan')

    return {
      messages: [{ role: 'user', text: 'Summary...\n## Doing\nEVA tests\n## Next steps\nTheme', toolUses: [] }],
    }
  })

  await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'hola', toolUses: [] }] })

  expect(logs).toEqual([])
  expect(written['.eva/state.md']).toContain('## Doing\nEVA tests')
  expect(written['.eva/checkpoint.json']).toBeDefined()
  expect(written['.eva/.gitignore']).toBe('checkpoint.json\nlocal.json\n')
})

test('status line: context, 5h, week and cache', () => {
  const now = Date.parse('2026-12-11T12:00:00Z')
  const m = toMeters(
    {
      context: { tokens: 84_000, window: 1_000_000, percent: 8 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 31, resetsAt: '2026-12-11T14:10:00Z' },
        { kind: 'seven_day', percentUsed: 12.5, resetsAt: '2026-12-15T12:00:00Z' },
      ],
      promptCache: { isWarm: true, expiresAt: now + 4 * 60_000, ttl: '5m' },
    },
    200_000,
    now,
  )

  expect(statusLine(m, now)).toBe('EVA ◆ ctx 84k/200k 42% │ 5h 31% ↻2h10m │ wk 13% ↻4d │ cache ● 4:00')
  expect(statusLine(m, now + 5 * 60_000)).toContain('cache ○ expired')
  expect(until('2026-12-20T12:00:00Z', now)).toBe('9d')
  expect(cacheLeft(now + 155_000, now)).toBe('2:30')
})

test('every message is checkpointed before it is processed', async ($, on) => {
  const { written, hooks } = disk({ '.git': '' })
  on('fs.list', () => ({ value: [{ name: 'README.md', kind: 'file', size: 0, mtimeMs: 0, isLink: false }] }) as never)
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  on('clock.now', () => ({ value: Date.parse('2026-12-11T12:00:00Z') }))
  on('session.id', () => ({ value: 'sesion-1' }))
  on('prompt.submit', (_, e) => ({ text: e.text }))

  await $.prompt.submit({ text: 'keep going with the meters band', wait: true, origin: { kind: 'composer' } })
  await $.prompt.submit({ text: 'note from another session', wait: true, origin: { kind: 'peer' } } as never)

  const saved = JSON.parse(written['.eva/checkpoint.json'] ?? '{}') as { requests?: string[]; sessionId?: string }
  expect(saved.requests).toEqual(['keep going with the meters band'])
  expect(saved.sessionId).toBe('sesion-1')
})

test('parseTokens reads 300k, 350000, 350.000 and 0.5m', () => {
  expect(parseTokens('300k')).toBe(300_000)
  expect(parseTokens('350000')).toBe(350_000)
  expect(parseTokens('350.000')).toBe(350_000)
  expect(parseTokens('0.5m')).toBe(500_000)
  expect(parseTokens('mucho')).toBeUndefined()
})

test('an EVA project with no limit picked: memory asks for it', async ($, on) => {
  const { hooks } = disk({ '.eva/state.md': '## Doing\nsomething' })
  on('fs.exists', (_, e) => ({ value: e.path.replace(/\\/g, '/').endsWith('.eva') || hooks.exists(_, e).value }))
  on('fs.read', hooks.read)
  on('settings.read', () => ({ value: {} }))
  on('prompt.context', () => ({ blocks: [] }))

  const { blocks } = await $.prompt.context({ blocks: [] })
  const eva = blocks.find(one => one.name === 'eva')?.text ?? ''

  expect(eva).toContain('## Pending: project setup')
  expect(eva).toContain('350k (recommended)')
  expect(eva).toContain('scale: prototype / small / growing')
})

test('/eva limit saves to .claude/settings.json and enforces the minimum', async ($, on) => {
  const written: Record<string, string> = {}
  on('fs.exists', (_, e) => ({ value: e.path.replace(/\\/g, '/').endsWith('.claude/settings.json') }))
  on('fs.read', () => ({ value: '{ "model": "opus" }' }))
  on('fs.write', (_, e) => {
    written[e.path.replace(/\\/g, '/').replace(/^.*?(\.claude\/)/, '$1')] = String(e.text)

    return { value: undefined }
  })
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1_000_000 }, rateLimits: [] } }))

  const low = await $.command.run({ command: 'eva', args: 'limit 150k' } as never)
  expect(low.text).toContain('minimum is 200k')
  expect(written['.claude/settings.json']).toBeUndefined()

  const ok = await $.command.run({ command: 'eva', args: 'limit 300k' } as never)
  expect(ok.text).toContain('compacts at 300k')
  expect(JSON.parse(written['.claude/settings.json'] ?? '{}')).toEqual({ model: 'opus', autoCompactWindow: 300_000 })
})

test('a session working in a subfolder writes to the project root', async ($, on) => {
  const paths: string[] = []
  on('session.cwd', () => ({ value: '/p/EVA/plugins/eva' }))
  on('fs.exists', (_, e) => ({ value: slash(e.path) === '/p/EVA/.eva' }))
  on('fs.read', () => ({ value: '' }))
  on('fs.write', (_, e) => {
    paths.push(slash(e.path))

    return { value: undefined }
  })
  on('clock.now', () => ({ value: Date.parse('2026-12-11T12:00:00Z') }))
  on('session.id', () => ({ value: 'session-1' }))
  on('prompt.submit', (_, e) => ({ text: e.text }))

  await $.prompt.submit({ text: 'go on', wait: true, origin: { kind: 'composer' } })

  expect(paths).toContain('/p/EVA/.eva/checkpoint.json')
  expect(paths.some(one => one.includes('plugins/eva/.eva'))).toBe(false)
})

test('detectStack reads the markers', () => {
  expect(detectStack({ 'package.json': '{"dependencies":{"next":"1","@supabase/supabase-js":"2"},"devDependencies":{"typescript":"5"}}' })).toEqual([
    'typescript',
    'next',
    'web',
    'supabase',
  ])
  expect(detectStack({ 'package.json': '{}' })).toEqual(['javascript'])
  expect(detectStack({ 'index.html': '' })).toEqual(['web'])
  expect(detectStack({ 'requirements.txt': 'FastAPI==1' })).toEqual(['python', 'fastapi'])
  expect(detectStack({ 'composer.json': '{"require":{"laravel/framework":"11"}}', 'go.mod': '' })).toEqual(['php', 'laravel', 'go'])
  expect(detectStack({ 'ProjectSettings/ProjectVersion.txt': '' })).toEqual(['unity'])
  expect(detectStack({})).toEqual([])
})

test('detectStack covers Angular, plain JS, React Native, Java, .NET and workspaces', () => {
  expect(detectStack({ 'package.json': '{"dependencies":{"@angular/core":"19"},"devDependencies":{"typescript":"5"}}' })).toEqual(['typescript', 'angular', 'web'])
  expect(detectStack({ 'package.json': '{"dependencies":{"vue":"3"}}' })).toEqual(['javascript', 'vue', 'web'])
  expect(detectStack({ 'package.json': '{"dependencies":{"expo":"52","react":"18","react-native":"0.76"}}' })).toEqual(['javascript', 'react', 'expo'])
  expect(detectStack({ 'build.gradle': '' })).toEqual(['java'])
  expect(detectStack({ 'pom.xml': '' })).toEqual(['java'])
  expect(detectStack({ '*.csproj': '' })).toEqual(['dotnet'])
  expect(detectStack({ 'package.json': '{"workspaces":["web"],"devDependencies":{"typescript":"5"}}' }, ['{"dependencies":{"react":"19"}}'])).toEqual([
    'typescript',
    'react',
    'web',
  ])
  expect(detectStack({ 'package.json': '{ broken' })).toEqual(['javascript'])
})

test('missingPlugins skips enabled and rejected ones, without repeats', () => {
  const stack = ['typescript', 'javascript', 'web']
  expect(CATALOG.web).toEqual(['frontend-design', 'modern-web-guidance'])
  expect(missingPlugins(stack, [], [])).toEqual(['typescript-lsp', 'frontend-design', 'modern-web-guidance'])
  expect(missingPlugins(stack, ['typescript-lsp@claude-plugins-official'], ['modern-web-guidance'])).toEqual(['frontend-design'])
})

// A project with a package.json, set up through the tool.
const setupEnv = (on: On, files: Record<string, string>, exitCode = 0) => {
  const { written, hooks } = disk(files)
  const runs: string[][] = []
  on('session.cwd', () => ({ value: '/p' }))
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  on('settings.read', () => ({ value: {} }))
  on('clock.now', () => ({ value: Date.parse('2026-12-11T12:00:00Z') }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1_000_000 }, rateLimits: [] } }))
  on('process.run', (_, e) => {
    runs.push([...e.argv])

    return { value: { exitCode, stdout: '', stderr: 'boom\nnot found' } } as never
  })

  return { written, runs }
}

test('project_setup writes eva.json and local.json and installs per project', async ($, on) => {
  const { written, runs } = setupEnv(on, { '.git': '', 'package.json': '{"devDependencies":{"typescript":"5"}}' })

  const result = (await $.tool.run({
    tool: 'mcp__eva__project_setup',
    scale: 'small',
    limit: 300_000,
    install: ['typescript-lsp'],
    reject: ['frontend-design'],
  } as never)) as { result?: string }

  expect(runs).toEqual([['claude', 'plugin', 'install', 'typescript-lsp@claude-plugins-official', '--scope', 'project']])
  expect(JSON.parse(written['eva.json'] ?? '{}')).toEqual({ version: 1, scale: 'small', stack: ['typescript'] })
  expect(JSON.parse(written['.claude/settings.json'] ?? '{}')).toEqual({ autoCompactWindow: 300_000 })
  const local = JSON.parse(written['.eva/local.json'] ?? '{}') as Record<string, unknown>
  expect(local).toMatchObject({ version: 1, installed: ['typescript-lsp'], rejected: ['frontend-design'] })
  expect(written['.eva/.gitignore']).toContain('local.json')
  expect(result.result).toContain('next session')
})

test('project_setup denies a plugin outside the catalog and reports failed installs', async ($, on) => {
  const { written, runs } = setupEnv(on, { '.git': '' }, 1)

  const denied = await $.tool.run({ tool: 'mcp__eva__project_setup', install: ['evil-plugin'] } as never)
  expect(denied).toMatchObject({ deny: expect.stringContaining('evil-plugin') })
  expect(runs).toEqual([])

  const failed = (await $.tool.run({ tool: 'mcp__eva__project_setup', install: ['gopls-lsp'] } as never)) as { result?: string }
  expect(failed.result).toContain('Could not install gopls-lsp')
  expect(failed.result).toContain('not found')
  expect(JSON.parse(written['.eva/local.json'] ?? '{"installed":[]}').installed).toEqual([])
})

// Root listing for fs.list: folder (relative, '' for the root) -> entries.
const lister = (dirs: Record<string, Array<{ name: string; kind: 'file' | 'dir' }>>) => (_: unknown, e: { path?: string }) => {
  const path = slash(e.path ?? '/p').replace(/^\/p\/?/, '')

  return { value: (dirs[path] ?? []).map(one => ({ ...one, size: 0, mtimeMs: 0, isLink: false })) } as never
}

const pendingText = async ($: Parameters<Parameters<typeof test>[1]>[0], on: On, files: Record<string, string>) => {
  setupEnv(on, files)
  on('prompt.context', () => ({ blocks: [] }))
  const { blocks } = await $.prompt.context({ blocks: [] })

  return blocks.find(one => one.name === 'eva')?.text ?? ''
}

test('setup splits five plugins into two questions of 2 to 4 options', async ($, on) => {
  const text = await pendingText($, on, {
    '.git': '',
    'pnpm-lock.yaml': '',
    'package.json': '{"dependencies":{"next":"15","react":"19","@supabase/supabase-js":"2","stripe":"17"},"devDependencies":{"typescript":"5"}}',
  })

  expect(text).toContain('questions only (4)')
  expect(text).toContain('plugins (multiSelect): typescript-lsp, frontend-design, modern-web-guidance;')
  expect(text).toContain('plugins (multiSelect): supabase, stripe.')
})

test('packageManagerOf: package.json, then the lockfile, then the choice', () => {
  expect(packageManagerOf('{"packageManager":"yarn@4.5.0"}', ['package-lock.json'], 'pnpm')).toBe('yarn')
  expect(packageManagerOf('{}', ['bun.lock', 'bun.lockb'], 'pnpm')).toBe('bun')
  expect(packageManagerOf('{}', ['yarn.lock', 'package-lock.json'], 'pnpm')).toBe('pnpm')
  expect(packageManagerOf('{}', ['yarn.lock', 'package-lock.json'], undefined)).toBe(undefined)
  expect(packageManagerOf('not json', [], 'cargo')).toBe(undefined)
})

test('setup asks for the package manager when nothing says it, within 4 questions', async ($, on) => {
  const text = await pendingText($, on, {
    '.git': '',
    'package.json': '{"dependencies":{"next":"15","react":"19","@supabase/supabase-js":"2","stripe":"17"},"devDependencies":{"typescript":"5"}}',
  })

  expect(text).toContain('questions only (4)')
  expect(text).toContain('package manager: pnpm / npm / yarn / bun')
  expect(text).not.toContain('## Package manager')
})

test('a lockfile answers the package manager question', async ($, on) => {
  const text = await pendingText($, on, { '.git': '', 'package.json': '{}', 'yarn.lock': '' })

  expect(text).not.toContain('package manager:')
  expect(text).toContain('This project uses yarn')
})

test('project_setup saves the package manager and keeps the rest of eva.json', async ($, on) => {
  const { written } = setupEnv(on, { '.git': '', 'package.json': '{}', 'eva.json': '{"version":1,"scale":"small","verify":false}' })

  expect(await $.tool.run({ tool: 'mcp__eva__project_setup', packageManager: 'cargo' } as never)).toHaveProperty('deny')
  await $.tool.run({ tool: 'mcp__eva__project_setup', packageManager: 'bun' } as never)

  expect(JSON.parse(written['eva.json'] ?? '{}')).toEqual({ version: 1, scale: 'small', verify: false, packageManager: 'bun' })
})

test('project_start asks no package manager without JavaScript', async ($, on) => {
  const { written } = setupEnv(on, {})

  expect(await $.tool.run({ ...START, stack: ['go'], packageManager: undefined } as never)).toHaveProperty('result')
  expect(written['.eva/specs/vision.md']).toContain('## Stack\ngo\n')
})

test('setup asks a lone plugin as yes / no', async ($, on) => {
  const text = await pendingText($, on, { '.git': '', 'go.mod': '' })

  expect(text).toContain('install plugin gopls-lsp: yes / no')
  expect(text).not.toContain('multiSelect')
})

test('a .NET folder is a project and its stack is dotnet', async ($, on) => {
  const { written } = setupEnv(on, {})
  on('fs.list', lister({ '': [{ name: 'Hola.csproj', kind: 'file' }, { name: 'Program.cs', kind: 'file' }] }))

  await $.tool.run({ tool: 'mcp__eva__project_setup', scale: 'small', limit: 350_000 } as never)

  expect(JSON.parse(written['eva.json'] ?? '{}')).toEqual({ version: 1, scale: 'small', stack: ['dotnet'] })
})

test('workspace members add their dependencies to the stack', async ($, on) => {
  const { written } = setupEnv(on, {
    '.git': '',
    'package.json': '{"workspaces":["apps/*"],"devDependencies":{"typescript":"5"}}',
    'apps/web/package.json': '{"dependencies":{"next":"15","react":"19"}}',
  })
  on('fs.list', lister({ '': [{ name: 'apps', kind: 'dir' }], apps: [{ name: 'web', kind: 'dir' }, { name: 'README.md', kind: 'file' }] }))

  await $.tool.run({ tool: 'mcp__eva__project_setup', scale: 'growing', limit: 350_000 } as never)

  expect(JSON.parse(written['eva.json'] ?? '{}').stack).toEqual(['typescript', 'react', 'web', 'next'])
})

test('an empty repo (only .git) gets the new-project notice and nothing written', async ($, on) => {
  const { written, hooks } = disk({ '.git': '' })
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  on('fs.list', () => ({ value: [{ name: '.git', kind: 'dir', size: 0, mtimeMs: 0, isLink: false }] }) as never)
  on('settings.read', () => ({ value: {} }))
  on('clock.now', () => ({ value: Date.parse('2026-12-11T12:00:00Z') }))
  on('session.id', () => ({ value: 's' }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('prompt.context', () => ({ blocks: [] }))

  await $.prompt.submit({ text: 'hello', wait: true, origin: { kind: 'composer' } })
  const { blocks } = await $.prompt.context({ blocks: [] })

  expect(written).toEqual({})
  expect(blocks.find(one => one.name === 'eva')?.text ?? '').toContain('## New project')
})

test('a folder that is not a project gets no checkpoint and no questions', async ($, on) => {
  const { written, hooks } = disk({})
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  on('settings.read', () => ({ value: {} }))
  on('clock.now', () => ({ value: Date.parse('2026-12-11T12:00:00Z') }))
  on('session.id', () => ({ value: 's' }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('prompt.context', () => ({ blocks: [] }))

  await $.prompt.submit({ text: 'hello', wait: true, origin: { kind: 'composer' } })
  const { blocks } = await $.prompt.context({ blocks: [] })

  expect(written).toEqual({})
  expect(blocks.find(one => one.name === 'eva')?.text ?? '').not.toContain('Pending')
})

test('a folder that is not a project gets the new-project notice and nothing is written', async ($, on) => {
  const { written, hooks } = disk({})
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  on('settings.read', () => ({ value: {} }))
  on('prompt.context', () => ({ blocks: [] }))

  const { blocks } = await $.prompt.context({ blocks: [] })
  const text = blocks.find(one => one.name === 'eva')?.text ?? ''

  expect(text).toContain('## New project')
  expect(text).toContain('mcp__eva__project_start')
  expect(text).not.toContain('Pending')
  expect(written).toEqual({})
})

const START = { tool: 'mcp__eva__project_start', name: 'Pizza', vision: 'Order pizza fast for small shops', stack: ['typescript', 'next'], packageManager: 'pnpm', scale: 'small' }

test('project_start creates the project files and the same session sees a project', async ($, on) => {
  const { written } = setupEnv(on, {})
  on('prompt.context', () => ({ blocks: [] }))

  const before = await $.prompt.context({ blocks: [] })
  expect(before.blocks.find(one => one.name === 'eva')?.text).toContain('## New project')

  const result = (await $.tool.run({ ...START, limit: 300_000 } as never)) as { result?: string }

  expect(JSON.parse(written['eva.json'] ?? '{}')).toEqual({ version: 1, scale: 'small', stack: ['typescript', 'next'], packageManager: 'pnpm' })
  expect(written['.eva/state.md']).toContain('## Doing\nProject started: Pizza.')
  expect(written['.eva/state.md']).toContain('## Blockers\nNone.')
  expect(written['.eva/glossary.md']).toContain('| Term | Meaning | Avoid |')
  expect(written['.eva/decisions.md']).toContain('- 2026-12-11 · Started Pizza: stack typescript, next, packages with pnpm, scale small · user · Order pizza fast')
  expect(written['.eva/specs/vision.md']).toContain('A monolith organized by feature')
  expect(written['.eva/.gitignore']).toContain('local.json')
  expect(JSON.parse(written['.claude/settings.json'] ?? '{}')).toEqual({ autoCompactWindow: 300_000 })
  expect(result.result).toContain('Next: write README.md')

  const after = await $.prompt.context({ blocks: [] })
  expect(after.blocks.find(one => one.name === 'eva')?.text ?? '').not.toContain('## New project')
})

test('project_start defaults the limit to 350k and installs plugins and MCPs through the shared path', async ($, on) => {
  const { written, runs } = setupEnv(on, {})

  await $.tool.run({ ...START, install: ['typescript-lsp', 'dart'], reject: ['frontend-design'] } as never)

  expect(JSON.parse(written['.claude/settings.json'] ?? '{}')).toEqual({ autoCompactWindow: 350_000 })
  expect(runs).toEqual([['claude', 'plugin', 'install', 'typescript-lsp@claude-plugins-official', '--scope', 'project']])
  expect(JSON.parse(written['.mcp.json'] ?? '{}')).toEqual({ mcpServers: { dart: { command: 'dart', args: ['mcp-server'] } } })
  expect(JSON.parse(written['.eva/local.json'] ?? '{}')).toMatchObject({ installed: ['typescript-lsp', 'dart'], rejected: ['frontend-design'] })
})

test('project_start refuses an existing project and writes nothing', async ($, on) => {
  const { written } = setupEnv(on, { 'package.json': '{}' })

  expect(await $.tool.run(START as never)).toMatchObject({ deny: expect.stringContaining('already a project') })
  expect(written).toEqual({})
})

test('project_start refuses invalid input writing nothing, and accepts a folder with only .git', async ($, on) => {
  const { written } = setupEnv(on, { '.git': '' })

  for (const bad of [
    { name: '' },
    { name: 'x'.repeat(61) },
    { vision: '' },
    { vision: 'v'.repeat(601) },
    { stack: ['cobol'] },
    { scale: 'huge' },
    { packageManager: undefined },
    { packageManager: 'cargo' },
    { limit: 150_000 },
    { install: ['evil-plugin'] },
  ]) {
    expect(await $.tool.run({ ...START, ...bad } as never)).toHaveProperty('deny')
  }
  expect(written).toEqual({})

  expect(await $.tool.run(START as never)).toHaveProperty('result')
})

test('the declared stack in eva.json is joined with the detected one', async ($, on) => {
  const { written } = setupEnv(on, {
    '.git': '',
    'eva.json': '{"version":1,"scale":"small","stack":["flutter","cobol"]}',
    'package.json': '{"devDependencies":{"typescript":"5"}}',
  })

  await $.tool.run({ tool: 'mcp__eva__project_setup', scale: 'growing' } as never)

  expect(JSON.parse(written['eva.json'] ?? '{}').stack).toEqual(['flutter', 'typescript'])
})

test('detectStack finds services by dependency, scope prefix, marker file and Python words', () => {
  expect(
    detectStack({
      'package.json': '{"dependencies":{"@neondatabase/serverless":"1","@sentry/node":"8","mongoose":"8","@auth0/auth0-spa-js":"2","@workos-inc/node":"7","@paypal/checkout-server-sdk":"1","ioredis":"5","posthog-node":"4","next-sanity":"9"}}',
    }),
  ).toEqual(['javascript', 'neon', 'mongodb', 'sentry', 'sanity', 'paypal', 'auth0', 'workos', 'redis', 'posthog'])
  expect(detectStack({ 'package.json': '{"dependencies":{"@sentryfoo/x":"1"}}' })).toEqual(['javascript'])
  expect(detectStack({ 'wrangler.jsonc': '', 'vercel.json': '' })).toEqual(['cloudflare', 'vercel'])
  expect(detectStack({ 'requirements.txt': 'sentry-sdk==2\npydantic_ai\nredis\npinecone-client\nmercadopago' })).toEqual([
    'python',
    'sentry',
    'pydantic-ai',
    'pinecone',
    'redis',
    'mercadopago',
  ])
  expect(CATALOG.redis).toEqual(['redis-development'])
  expect(STACK_IDS).toEqual(expect.arrayContaining(['flutter', 'roblox', 'django', 'posthog', 'pydantic-ai', 'typescript']))
})

test('a Flutter project suggests the dart MCP, writes it to .mcp.json keeping others, and stops suggesting it', async ($, on) => {
  const { written } = setupEnv(on, {
    '.git': '',
    'pubspec.yaml': '',
    '.mcp.json': '{"mcpServers":{"other":{"command":"x","args":[]}},"extra":1}',
  })
  on('prompt.context', () => ({ blocks: [] }))

  const asked = ((await $.prompt.context({ blocks: [] })).blocks.find(one => one.name === 'eva')?.text) ?? ''
  expect(asked).toContain('install dart (MCP server): yes / no')

  const result = (await $.tool.run({ tool: 'mcp__eva__project_setup', install: ['dart'] } as never)) as { result?: string }
  expect(result.result).toContain('Added dart to .mcp.json')
  expect(JSON.parse(written['.mcp.json'] ?? '{}')).toEqual({
    mcpServers: { other: { command: 'x', args: [] }, dart: { command: 'dart', args: ['mcp-server'] } },
    extra: 1,
  })
  expect(JSON.parse(written['.eva/local.json'] ?? '{}').installed).toEqual(['dart'])
  expect(missingMcps(['flutter'], ['dart'], [])).toEqual([])
  expect(missingMcps(['flutter'], [], ['dart'])).toEqual([])
  expect(missingMcps(['flutter'], [], [])).toEqual(['dart'])
})

test('/eva lists the joined stack and the suggested MCP servers with their state', async ($, on) => {
  setupEnv(on, { '.git': '', 'pubspec.yaml': '', 'eva.json': '{"version":1,"scale":"small","stack":["sentry"]}' })

  const out = await $.command.run({ command: 'eva', args: '' } as never)

  expect(out.text).toContain('Stack: sentry, flutter')
  expect(out.text).toContain('Suggested MCP servers:\n  dart (missing)')
  expect(out.text).toContain('sentry (missing)')
})

test('the rules point to the product, design and copy skills', async ($, on) => {
  on('prompt.compose', () => ({ sections: [] }))

  const { sections } = await $.prompt.compose(COMPOSE)

  expect(sections[0]?.text).toContain('load the eva:product skill; before UI work, eva:design; before user-facing text, eva:copy.')
})

// A fake disk of folders for /eva clean: write creates the folders above the file, remove only takes files or empty folders.
const cleanEnv = (on: On, present: string[], list: string, uninstallExit = 0) => {
  const dirs = new Set(present)
  const log: string[] = []
  on('process.run', (_, e) => {
    if (e.argv[2] === 'list') {
      return { value: { exitCode: 0, stdout: list, stderr: '' } } as never
    }
    log.push(`${e.argv.slice(1).join(' ')} @ ${e.init?.cwd ?? ''} dirs=${[...dirs].sort().join(',')}`)

    return { value: { exitCode: uninstallExit, stdout: '', stderr: 'x\nnot installed' } } as never
  })
  on('fs.exists', (_, e) => ({ value: dirs.has(slash(e.path)) }))
  on('fs.write', (_, e) => {
    const parts = slash(e.path).split('/')
    for (let i = 2; i <= parts.length; i += 1) {
      dirs.add(parts.slice(0, i).join('/'))
    }

    return { value: undefined }
  })
  on('fs.remove', (_, e) => {
    const path = slash(e.path)
    if ([...dirs].some(one => one.startsWith(`${path}/`))) {
      throw new Error('not empty')
    }
    dirs.delete(path)

    return { value: undefined } as never
  })

  return { dirs, log }
}

test('/eva clean uninstalls from a deleted project folder and leaves no trace', async ($, on) => {
  const list = JSON.stringify([
    { id: 'a@m', scope: 'project', projectPath: '/work/gone/app' },
    { id: 'b@m', scope: 'user' },
    { id: 'c@m', scope: 'project', projectPath: '/work/alive' },
    { id: 'd@m', scope: 'local', projectPath: '/work/gone/app' },
  ])
  const { dirs, log } = cleanEnv(on, ['/work', '/work/alive'], list)

  const answer = await $.command.run({ command: 'eva', args: 'clean' } as never)

  expect(log).toEqual([
    'plugin uninstall a@m --scope project @ /work/gone/app dirs=/work,/work/alive,/work/gone,/work/gone/app,/work/gone/app/.eva-clean',
    'plugin uninstall d@m --scope local @ /work/gone/app dirs=/work,/work/alive,/work/gone,/work/gone/app,/work/gone/app/.eva-clean',
  ])
  expect([...dirs].sort()).toEqual(['/work', '/work/alive'])
  expect(answer.text).toContain('Removed a@m (project) from /work/gone/app')
  expect(answer.text).toContain('Claude Code deletes the unused plugin files')
})

test('/eva clean does nothing for user entries and folders that exist', async ($, on) => {
  const list = JSON.stringify([
    { id: 'b@m', scope: 'user' },
    { id: 'c@m', scope: 'project', projectPath: '/work/alive' },
  ])
  const { log } = cleanEnv(on, ['/work', '/work/alive'], list)

  const answer = await $.command.run({ command: 'eva', args: 'clean' } as never)

  expect(log).toEqual([])
  expect(answer.text).toBe('Nothing to clean.')
})

test('/eva clean reports a failed uninstall and still removes what it created', async ($, on) => {
  const list = JSON.stringify([{ id: 'a@m', scope: 'project', projectPath: '/work/gone' }])
  const { dirs } = cleanEnv(on, ['/work'], list, 1)

  const answer = await $.command.run({ command: 'eva', args: 'clean' } as never)

  expect(answer.text).toContain('Failed a@m (project) in /work/gone: x | not installed')
  expect([...dirs].sort()).toEqual(['/work'])
})

test('/eva clean keeps projects on a drive that is not connected', async ($, on) => {
  const list = JSON.stringify([{ id: 'a@m', scope: 'project', projectPath: 'Z:/usb/app' }])
  const { log } = cleanEnv(on, ['/work'], list)

  const answer = await $.command.run({ command: 'eva', args: 'clean' } as never)

  expect(log).toEqual([])
  expect(answer.text).toBe('Kept a@m (project) in Z:/usb/app: drive Z: is not available')
})

test('/eva clean survives invalid JSON', async ($, on) => {
  const { log } = cleanEnv(on, [], 'not json')

  const answer = await $.command.run({ command: 'eva', args: 'clean' } as never)

  expect(answer.text).toContain('Could not read the plugin list')
  expect(log).toEqual([])
})

const KEY = 'AIza-secret-key-123'

// Env for generate_image: a project with a package.json, scripted process.run, env and platform.
const imageEnv = (on: On, opts: { eva?: unknown; key?: string; codex?: 'ok' | 'out' | 'missing'; codexSaves?: boolean; project?: boolean; gemini?: string; cf?: { id?: string; token?: string; body?: string }; wrangler?: { stdout: string; exitCode?: number }; accounts?: string; platform?: string; existing?: string[]; refSize?: number }) => {
  const files: Record<string, string> = opts.project === false ? {} : { 'package.json': '{}' }
  if (opts.eva !== undefined) {
    files['eva.json'] = JSON.stringify(opts.eva)
  }
  for (const path of opts.existing ?? []) {
    files[path] = 'x'
  }
  const { written, hooks } = disk(files)
  const runs: Array<{ argv: string[]; stdin?: string }> = []
  const writes: Array<{ path: string; base64?: string }> = []
  const store = new Map<string, unknown>()
  let codexSaved = false
  const clock = { now: Date.parse('2026-12-11T12:00:00Z') }
  on('clock.now', () => ({ value: clock.now }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)

    return { value: undefined }
  })
  on('session.cwd', () => ({ value: '/p' }))
  on('fs.exists', (_, e) => (codexSaved && rel(e.path) === 'art/a.png' ? { value: true } : hooks.exists(_, e)))
  on('fs.read', (_, e) => (e.as === 'bytes' ? ({ value: { base64: 'UkVG' } } as never) : hooks.read(_, e)))
  on('fs.stat', () => ({ value: { size: opts.refSize ?? 1024 } }) as never)
  on('fs.write', (_, e) => {
    writes.push({ path: rel(e.path), base64: e.base64 })

    return hooks.write(_, e)
  })
  on('env.get', (_, e) => ({ value: { GEMINI_API_KEY: opts.key, CLOUDFLARE_ACCOUNT_ID: opts.cf?.id, CLOUDFLARE_API_TOKEN: opts.cf?.token }[e.name] }))
  on('session.info', () => ({ value: { platform: opts.platform ?? 'windows' } }) as never)
  on('process.run', (_, e) => {
    runs.push({ argv: [...e.argv], stdin: e.init?.stdin })
    if (e.argv.includes('wrangler') || e.argv.at(-1)?.includes('wrangler')) {
      return { value: { exitCode: opts.wrangler?.exitCode ?? (opts.wrangler === undefined ? 1 : 0), stdout: opts.wrangler?.stdout ?? '', stderr: '' } } as never
    }
    if (e.argv[0] === 'codex' && e.argv[1] === 'login') {
      if (opts.codex === 'missing') {
        throw new Error('spawn codex ENOENT')
      }

      return { value: { exitCode: 0, stdout: opts.codex === 'ok' ? 'Logged in using ChatGPT' : 'Not logged in', stderr: '' } } as never
    }
    if (e.argv[0] === 'codex') {
      codexSaved = opts.codexSaves === true

      return { value: { exitCode: 0, stdout: 'line1\nline2\nline3\nline4', stderr: '' } } as never
    }

    if (e.init?.stdin?.includes('/client/v4/accounts"')) {
      return { value: { exitCode: 0, stdout: opts.accounts ?? '{}', stderr: '' } } as never
    }
    const body = e.init?.stdin?.includes('api.cloudflare.com') ? opts.cf?.body : opts.gemini

    return { value: { exitCode: 0, stdout: body ?? '{}', stderr: '' } } as never
  })

  return { runs, writes, written, store, clock }
}

const IMAGE = { tool: 'mcp__eva__generate_image', prompt: 'a red fox sprite', out: 'art/a.png' }
const GEMINI_IMAGE = JSON.stringify({ steps: [{ type: 'user_input', content: [{ type: 'text', text: 'x' }] }, { type: 'model_output', content: [{ type: 'text', text: 'here' }, { type: 'image', data: 'aGVsbG8=' }] }] })

test('generate_image validates out, prompt and provider', async ($, on) => {
  const { runs } = imageEnv(on, { existing: ['art/old.png'] })
  const run = (extra: Record<string, unknown>) => $.tool.run({ ...IMAGE, ...extra } as never)

  for (const out of ['/etc/a.png', 'C:\\a.png', '../a.png', 'art/../../a.png', 'art/a.gif', 'art/noext', 'art/.png']) {
    expect(await run({ out })).toMatchObject({ deny: expect.any(String) })
  }
  expect(await run({ out: 'art/old.png' })).toMatchObject({ deny: expect.stringContaining('already exists') })
  expect(await run({ prompt: '  ' })).toMatchObject({ deny: expect.any(String) })
  expect(await run({ prompt: 'x'.repeat(2001) })).toMatchObject({ deny: expect.any(String) })
  expect(await run({ provider: 'dalle' })).toMatchObject({ deny: expect.stringContaining('Provider') })
  expect(runs).toEqual([])
})

test('generate_image reports every fix when no provider is available', async ($, on) => {
  const { runs } = imageEnv(on, { codex: 'out' })

  const { result } = (await $.tool.run(IMAGE as never)) as { result?: string }

  expect(result).toContain('Run `codex login` in a terminal.')
  expect(result).toContain('Set GEMINI_API_KEY in your environment')
  expect(result).toContain('npx wrangler login --scopes account:read user:read ai:write')
  expect(runs.map(one => one.argv[1]).sort()).toEqual(['/d', 'login'])
})

test('generate_image says to install Codex when the command is missing', async ($, on) => {
  imageEnv(on, { codex: 'missing' })

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'codex' } as never)) as { result?: string }

  expect(result).toContain('Install Codex CLI.')
  expect(result).not.toContain('GEMINI')
})

test('generate_image with Codex verifies the file exists', async ($, on) => {
  const { runs } = imageEnv(on, { codex: 'ok', codexSaves: true, key: KEY })

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'codex' } as never)) as { result?: string }

  expect(result).toContain('Saved art/a.png with codex.')
  const exec = runs.find(one => one.argv[1] === 'exec')?.argv ?? []
  expect(exec.slice(0, 6)).toEqual(['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-C'])
  expect(exec[exec.length - 1]).toContain('Save it as art/a.png (PNG)')
  expect(runs.some(one => one.argv[0] === 'curl.exe')).toBe(false)
})

test('a failed provider is reported and nothing else is tried', async ($, on) => {
  const { runs, writes } = imageEnv(on, { codex: 'ok', codexSaves: false, key: KEY, gemini: GEMINI_IMAGE })

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'codex' } as never)) as { result?: string }

  expect(result).toContain('codex failed: line2\nline3\nline4')
  expect(result).toContain('ask which one to use instead')
  expect(writes).toEqual([])
  expect(runs.some(one => one.argv[0] === 'curl.exe')).toBe(false)
})

test('without a provider it generates nothing and lists the ready ones in bridges.images order, every time', async ($, on) => {
  const { runs, writes } = imageEnv(on, { eva: { bridges: { images: ['gemini', 'nope', 'codex', 'cloudflare'] } }, codex: 'ok', codexSaves: true, key: KEY, gemini: GEMINI_IMAGE })
  const ask = async () => ((await $.tool.run(IMAGE as never)) as { result?: string }).result ?? ''

  const first = await ask()
  expect(first).toContain('AskUserQuestion')
  expect(first.indexOf('provider "gemini"')).toBeGreaterThan(0)
  expect(first.indexOf('provider "codex"')).toBeGreaterThan(first.indexOf('provider "gemini"'))
  expect(first).toContain('- Claude: you draw it yourself')
  expect(first).not.toContain('provider "cloudflare"')
  expect(first).toContain('- cloudflare: Sign in once')

  await $.tool.run({ ...IMAGE, out: 'art/b.png', provider: 'gemini' } as never)
  expect(writes).toHaveLength(1)
  expect(await ask()).toBe(first)
  expect(writes).toHaveLength(1)
  expect(runs.some(one => one.argv[1] === 'exec')).toBe(false)
})

test('generate_image works outside a project and writes only the image', async ($, on) => {
  const { writes } = imageEnv(on, { project: false, cf: { ...CF, body: CF_IMAGE } })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('Saved art/a.jpg with cloudflare.')
  expect(writes.map(one => one.path)).toEqual(['art/a.jpg'])
})

test('Gemini key goes only through stdin and never into argv or the result', async ($, on) => {
  const { runs, written } = imageEnv(on, {
    eva: { bridges: { images: ['gemini'], geminiModel: 'gemini-x' } },
    key: KEY,
    gemini: JSON.stringify({ error: { message: `bad key ${KEY}` } }),
  })

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'gemini' } as never)) as { result?: string }

  const call = runs.find(one => one.argv[0] === 'curl.exe')
  expect(call?.argv).toEqual(['curl.exe', '-sS', '-K', '-'])
  expect(call?.stdin).toContain(`x-goog-api-key: ${KEY}`)
  expect(call?.stdin).toContain('v1beta/interactions')
  expect(call?.stdin).toContain('\\"model\\":\\"gemini-x\\"')
  expect(call?.stdin).toContain('api-revision: 2026-05-20')
  expect(call?.stdin).toContain('a red fox sprite')
  expect(JSON.stringify(runs.map(one => one.argv))).not.toContain(KEY)
  expect(result).not.toContain(KEY)
  expect(result).toContain('gemini failed')
  expect(JSON.stringify(written)).not.toContain(KEY)
})

test('Gemini without an image reports the reason', async ($, on) => {
  imageEnv(on, { eva: { bridges: { images: ['gemini'] } }, key: KEY, gemini: '{"steps":[]}' })

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'gemini' } as never)) as { result?: string }

  expect(result).toContain('No image in the response')
})

test('/eva shows the image providers in order', async ($, on) => {
  const { runs } = imageEnv(on, { codex: 'ok' })
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1_000_000 }, rateLimits: [] } }))
  on('settings.read', () => ({ value: {} }))

  const { text } = (await $.command.run({ command: 'eva', args: '' } as never)) as { text?: string }

  expect(text).toContain('images: cloudflare ? (wrangler login, checked on use) · codex ✓ · gemini ✗ (no GEMINI_API_KEY)')
  expect(runs.some(one => one.argv[0] === 'cmd.exe' || one.argv[0].startsWith('curl'))).toBe(false)
})

test('parseGemini reads Interactions images and wrapped errors', () => {
  expect(parseGemini(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'image', data: 'QQ==' }] }] }))).toEqual({ base64: 'QQ==' })
  expect(parseGemini('[{"error":{"code":400,"message":"API key not valid. Please pass a valid API key."}}]')).toEqual({
    reason: 'API key not valid. Please pass a valid API key.',
  })
  expect(parseGemini('not json')).toEqual({ reason: 'No image in the response' })
})

const CF = { id: 'a'.repeat(32), token: 'cf-secret-token-456' }
const CF_IMAGE = JSON.stringify({ result: { image: 'anBlZw==' }, success: true, errors: [] })
const JPG = { ...IMAGE, out: 'art/a.jpg', provider: 'cloudflare' }

test('the default image order puts cloudflare first', async ($, on) => {
  imageEnv(on, { cf: { ...CF, body: CF_IMAGE }, codex: 'ok' })

  const { result = '' } = (await $.tool.run(IMAGE as never)) as { result?: string }

  expect(result.indexOf('provider "cloudflare"')).toBeGreaterThan(0)
  expect(result.indexOf('provider "codex"')).toBeGreaterThan(result.indexOf('provider "cloudflare"'))
})

test('Cloudflare token goes only through stdin and the bytes are written', async ($, on) => {
  const { runs, writes, written } = imageEnv(on, { eva: { bridges: { images: ['cloudflare'] } }, cf: { ...CF, body: CF_IMAGE } })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  const call = runs.find(one => one.argv[0] === 'curl.exe')
  expect(call?.argv).toEqual(['curl.exe', '-sS', '-K', '-'])
  expect(call?.stdin).toContain(`accounts/${CF.id}/ai/run/@cf/black-forest-labs/flux-1-schnell`)
  expect(call?.stdin).toContain(`authorization: Bearer ${CF.token}`)
  expect(call?.stdin).toContain('\\"steps\\":4')
  expect(writes).toEqual([{ path: 'art/a.jpg', base64: 'anBlZw==' }])
  expect(JSON.stringify(runs.map(one => one.argv))).not.toContain(CF.token)
  expect(result).not.toContain(CF.token)
  expect(JSON.stringify(written)).not.toContain(CF.token)
})

test('Cloudflare saves a .png request as .jpg, says so, and does not overwrite', async ($, on) => {
  const { writes } = imageEnv(on, { cf: { ...CF, body: CF_IMAGE }, existing: ['art/old.jpg'] })
  const run = (out: string) => $.tool.run({ ...IMAGE, out, provider: 'cloudflare' } as never) as Promise<{ result?: string }>

  expect((await run('art/a.png')).result).toContain('Saved art/a.jpg with cloudflare. Cloudflare returns JPEG, so it is not art/a.png.')
  expect(writes.map(one => one.path)).toEqual(['art/a.jpg'])
  expect(await run('art/old.png')).toMatchObject({ deny: expect.stringContaining('art/old.jpg already exists') })
})

test('Cloudflare envelope errors surface without the token', async ($, on) => {
  imageEnv(on, {
    eva: { bridges: { images: ['cloudflare'] } },
    cf: { ...CF, body: JSON.stringify({ success: false, errors: [{ code: 10000, message: `Authentication error ${CF.token}` }] }) },
  })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('Authentication error [redacted]')
  expect(result).not.toContain(CF.token)
})

test('parseCloudflare reads the envelope, a bare image and errors', () => {
  expect(parseCloudflare(CF_IMAGE)).toEqual({ base64: 'anBlZw==' })
  expect(parseCloudflare('{"image":"QQ=="}')).toEqual({ base64: 'QQ==' })
  expect(parseCloudflare('[{"success":false,"errors":[{"message":"Bad token"}]}]')).toEqual({ reason: 'Bad token' })
  expect(parseCloudflare('{"result":{}}')).toEqual({ reason: 'No image in the response' })
  expect(parseCloudflare('not json')).toEqual({ reason: 'No image in the response' })
})

const WRANGLER_TOKEN = 'wr-oauth-token-789'
const ACCOUNT = 'b'.repeat(32)
const accountsBody = (...accounts: Array<[string, string]>) => JSON.stringify({ success: true, errors: [], result: accounts.map(([id, name]) => ({ id, name })) })
const CF_ONLY = { eva: { bridges: { images: ['cloudflare'] } } }

test('env vars win and Wrangler is not run', async ($, on) => {
  const { runs } = imageEnv(on, { ...CF_ONLY, cf: { ...CF, body: CF_IMAGE }, wrangler: { stdout: JSON.stringify({ type: 'oauth', token: WRANGLER_TOKEN }) } })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('Saved art/a.jpg with cloudflare.')
  expect(runs.some(one => one.argv[0] === 'cmd.exe')).toBe(false)
  expect(runs[0].stdin).toContain(`Bearer ${CF.token}`)
})

test('Wrangler login: warnings before the JSON, account id from the API, token only on stdin', async ($, on) => {
  const token = `${WRANGLER_TOKEN}-a`
  const { runs, writes, written } = imageEnv(on, {
    ...CF_ONLY,
    wrangler: { stdout: `npm warn something\n${JSON.stringify({ type: 'oauth', token })}\n` },
    accounts: accountsBody([ACCOUNT, 'Main'], ['c'.repeat(32), 'Other']),
    cf: { body: CF_IMAGE },
  })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(runs.filter(one => one.argv[0] === 'cmd.exe')).toEqual([{ argv: ['cmd.exe', '/d', '/s', '/c', 'npx --yes wrangler auth token --json'], stdin: undefined }])
  expect(runs.filter(one => one.argv[0] === 'curl.exe')).toHaveLength(2)
  expect(runs[1].stdin).toContain(`Bearer ${token}`)
  expect(runs[2].stdin).toContain(`accounts/${ACCOUNT}/ai/run/`)
  expect(writes).toEqual([{ path: 'art/a.jpg', base64: 'anBlZw==' }])
  expect(result).toContain('Saved art/a.jpg with cloudflare.')
  expect(result).toContain('"Main"')
  expect(JSON.stringify(runs.map(one => one.argv))).not.toContain(token)
  expect(result).not.toContain(token)
  expect(JSON.stringify(written)).not.toContain(token)
})

test('Wrangler token plus CLOUDFLARE_ACCOUNT_ID skips the accounts call; non-Windows runs npx directly', async ($, on) => {
  const token = `${WRANGLER_TOKEN}-b`
  const { runs } = imageEnv(on, { ...CF_ONLY, platform: 'linux', cf: { id: ACCOUNT, body: CF_IMAGE }, wrangler: { stdout: JSON.stringify({ type: 'api_token', token }) } })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(runs[0].argv).toEqual(['npx', '--yes', 'wrangler', 'auth', 'token', '--json'])
  expect(runs.map(one => one.argv[0])).toEqual(['npx', 'curl'])
  expect(result).toContain('Saved art/a.jpg with cloudflare.')
})

for (const [name, wrangler] of [
  ['api_key type', { stdout: JSON.stringify({ type: 'api_key', key: 'k', email: 'e' }) }],
  ['garbage output', { stdout: 'garbage' }],
  ['a failing exit code', { stdout: JSON.stringify({ type: 'oauth', token: WRANGLER_TOKEN }), exitCode: 1 }],
] as const) {
  test(`${name} gives the login fix`, async ($, on) => {
    imageEnv(on, { ...CF_ONLY, wrangler })

    const { result } = (await $.tool.run(JPG as never)) as { result?: string }

    expect(result).toContain('Sign in once with `npx wrangler login --scopes account:read user:read ai:write`')
    expect(result).not.toContain(WRANGLER_TOKEN)
  })
}

test('an accounts failure is reported without the token', async ($, on) => {
  const token = `${WRANGLER_TOKEN}-c`
  imageEnv(on, { ...CF_ONLY, wrangler: { stdout: JSON.stringify({ type: 'oauth', token }) }, accounts: JSON.stringify({ success: false, errors: [{ message: `Invalid ${token}` }] }) })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('Could not read your Cloudflare account (Invalid [redacted])')
  expect(result).not.toContain(token)
})

test('parseWranglerToken only accepts oauth and api_token', () => {
  expect(parseWranglerToken('{"type":"oauth","token":"t"}')).toBe('t')
  expect(parseWranglerToken('warn\n{"type":"api_token","token":"u"}\n')).toBe('u')
  expect(parseWranglerToken('{\n  "type": "oauth",\n  "token": "p"\n}')).toBe('p')
  expect(parseWranglerToken('{"type":"api_key","token":"t"}')).toBeUndefined()
  expect(parseWranglerToken('{"type":"oauth"}')).toBeUndefined()
  expect(parseWranglerToken('nope')).toBeUndefined()
})

test('cloudflare accounts helpers', () => {
  expect(cloudflareAccountsConfig('t"x')).toBeNull()
  expect(cloudflareAccountsConfig('tok')).toBe('url = "https://api.cloudflare.com/client/v4/accounts"\nheader = "authorization: Bearer tok"\n')
  expect(parseCloudflareAccounts(accountsBody(['short', 'x'], [ACCOUNT, 'Main']))).toEqual({ accountId: ACCOUNT, name: 'Main', several: true })
  expect(parseCloudflareAccounts(accountsBody([ACCOUNT, 'Main']))).toMatchObject({ several: false })
  expect(parseCloudflareAccounts('{"result":[],"errors":[{"message":"Bad"}]}')).toEqual({ reason: 'Bad' })
  expect(parseCloudflareAccounts('x')).toEqual({ reason: 'No accounts in the response' })
})

const NEURON_CF = (header?: string, body = CF_IMAGE) => ({ ...CF, body: header === undefined ? body : `${body}\n__EVA_NEURONS__=${header}` })
const storeKey = (day: string) => `cloudflare-neurons:${CF.id}:${day}`

test('the Cloudflare config asks curl for the neurons header after the body', () => {
  expect(cloudflareCurlConfig(CF.id, CF.token, '@cf/m/x', 'p')).toContain('write-out = "\\n__EVA_NEURONS__=%header{cf-ai-neurons}"')
})

test('Cloudflare reports the neurons from the header and keeps the daily count', async ($, on) => {
  const { store } = imageEnv(on, { ...CF_ONLY, cf: NEURON_CF('57.6') })

  const first = (await $.tool.run(JPG as never)) as { result?: string }
  const second = (await $.tool.run({ ...JPG, out: 'art/b.jpg' } as never)) as { result?: string }

  expect(first.result).toContain('Cloudflare: this image used 57.6 neurons. Today EVA has used 57.6 of 10,000 free neurons (0.6%); it resets at 00:00 UTC.')
  expect(first.result).toContain('Tell the user this usage line.')
  expect(second.result).toContain('this image used 57.6 neurons. Today EVA has used 115.2 of 10,000')
  expect(store.get(storeKey('2026-12-11'))).toBe(115.2)
  expect(first.result).not.toContain('__EVA_NEURONS__')
})

test('Cloudflare estimates with ~ when the header is missing', async ($, on) => {
  const { store } = imageEnv(on, { ...CF_ONLY, cf: NEURON_CF() })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('this image used ~172.8 neurons (estimated).')
  expect(store.get(storeKey('2026-12-11'))).toBe(172.8)
})

test('Cloudflare with another model and no header reports unknown usage and counts nothing', async ($, on) => {
  const { store } = imageEnv(on, { eva: { bridges: { images: ['cloudflare'], cloudflareModel: '@cf/other/model' } }, cf: NEURON_CF() })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('usage unknown')
  expect(store.get(storeKey('2026-12-11'))).toBeUndefined()
})

test('the Cloudflare count starts at 0 on a new UTC day', async ($, on) => {
  const { store, clock } = imageEnv(on, { ...CF_ONLY, cf: NEURON_CF('100') })
  clock.now = Date.parse('2026-12-11T23:59:00Z')

  await $.tool.run(JPG as never)
  clock.now = Date.parse('2026-12-12T00:01:00Z')
  const { result } = (await $.tool.run({ ...JPG, out: 'art/b.jpg' } as never)) as { result?: string }

  expect(result).toContain('Today EVA has used 100 of 10,000')
  expect(store.get(storeKey('2026-12-11'))).toBe(100)
  expect(store.get(storeKey('2026-12-12'))).toBe(100)
})

test('over 10,000 neurons the paid-plan line appears', async ($, on) => {
  const { store } = imageEnv(on, { ...CF_ONLY, cf: NEURON_CF('57.6') })
  store.set(storeKey('2026-12-11'), 9_990)

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('Today EVA has used 10,047.6 of 10,000 free neurons (100.5%)')
  expect(result).toContain('Over the free allowance: extra neurons cost $0.011 per 1,000 on the Workers Paid plan, and fail on the Free plan.')
})

test('a failed Cloudflare request adds nothing', async ($, on) => {
  const { store } = imageEnv(on, { ...CF_ONLY, cf: NEURON_CF('57.6', '{"success":false,"errors":[{"message":"Nope"}]}') })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(result).toContain('Nope')
  expect(result).not.toContain('Tell the user this usage line.')
  expect(store.get(storeKey('2026-12-11'))).toBeUndefined()
})

test('the usage report never carries the token', async ($, on) => {
  const { runs, written, store } = imageEnv(on, { ...CF_ONLY, cf: NEURON_CF('57.6') })

  const { result } = (await $.tool.run(JPG as never)) as { result?: string }

  expect(JSON.stringify(runs.map(one => one.argv))).not.toContain(CF.token)
  expect(result).not.toContain(CF.token)
  expect(JSON.stringify(written)).not.toContain(CF.token)
  expect(JSON.stringify(store.get(storeKey('2026-12-11')))).not.toContain(CF.token)
})

test('splitNeurons and usageLine', () => {
  expect(splitNeurons('{"a":1}\n__EVA_NEURONS__=57.6')).toEqual({ body: '{"a":1}', neurons: 57.6 })
  expect(splitNeurons('{"a":1}\n__EVA_NEURONS__=12')).toEqual({ body: '{"a":1}', neurons: 12 })
  expect(splitNeurons('{"a":1}\n__EVA_NEURONS__=')).toEqual({ body: '{"a":1}' })
  expect(splitNeurons('{"a":1}\n__EVA_NEURONS__=abc')).toEqual({ body: '{"a":1}' })
  expect(splitNeurons('{"a":1}')).toEqual({ body: '{"a":1}' })
  expect(usageLine({ used: 57.6, today: 230.4, estimated: false })).toBe(
    'Cloudflare: this image used 57.6 neurons. Today EVA has used 230.4 of 10,000 free neurons (2.3%); it resets at 00:00 UTC. Other Workers AI use on this account is not counted.',
  )
})

test('generate_image validates the reference image', async ($, on) => {
  const { runs } = imageEnv(on, { codex: 'ok', existing: ['art/ref.png'] })
  const run = (extra: Record<string, unknown>) => $.tool.run({ ...IMAGE, provider: 'codex', ...extra } as never)

  for (const reference of ['/etc/a.png', '../a.png', 'art/ref.gif', 3]) {
    expect(await run({ reference })).toMatchObject({ deny: expect.stringContaining('reference') })
  }
  expect(await run({ reference: 'art/missing.png' })).toMatchObject({ deny: expect.stringContaining('does not exist') })
  expect(runs).toEqual([])
})

test('a reference over 4 MiB is refused before any provider runs', async ($, on) => {
  const { runs } = imageEnv(on, { key: KEY, existing: ['art/ref.png'], refSize: 5 * 1024 * 1024 })

  expect(await $.tool.run({ ...IMAGE, provider: 'gemini', reference: 'art/ref.png' } as never)).toMatchObject({ deny: expect.stringContaining('over 4 MiB') })
  expect(runs.some(one => one.argv[0] === 'curl.exe')).toBe(false)
})

test('with a reference the options leave out Cloudflare, and Cloudflare is refused', async ($, on) => {
  const { runs } = imageEnv(on, { codex: 'ok', key: KEY, cf: { id: 'a'.repeat(32), token: 't' }, existing: ['art/ref.png'] })

  const { result: options } = (await $.tool.run({ ...IMAGE, reference: 'art/ref.png' } as never)) as { result?: string }
  expect(options).toContain('provider "gemini"')
  expect(options).toContain('provider "codex"')
  expect(options).not.toContain('provider "cloudflare"')
  expect(options).toContain('take a reference image')

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'cloudflare', reference: 'art/ref.png' } as never)) as { result?: string }
  expect(result).toContain('cannot start from a reference image')
  expect(runs.some(one => one.argv[0] === 'curl.exe')).toBe(false)
})

test('Gemini sends the reference before the prompt', async ($, on) => {
  const { runs } = imageEnv(on, { key: KEY, gemini: GEMINI_IMAGE, existing: ['art/ref.webp'] })

  const { result } = (await $.tool.run({ ...IMAGE, provider: 'gemini', reference: 'art/ref.webp' } as never)) as { result?: string }

  expect(result).toContain('Saved art/a.png with gemini.')
  const stdin = runs.find(one => one.argv[0] === 'curl.exe')?.stdin ?? ''
  expect(stdin).toContain('{\\"type\\":\\"image\\",\\"data\\":\\"UkVG\\",\\"mime_type\\":\\"image/webp\\"},{\\"type\\":\\"text\\"')
})

test('Codex gets the reference with --image before its other flags', async ($, on) => {
  const { runs } = imageEnv(on, { codex: 'ok', codexSaves: true, existing: ['art/ref.png'] })

  await $.tool.run({ ...IMAGE, provider: 'codex', reference: 'art/ref.png' } as never)

  const exec = runs.find(one => one.argv[1] === 'exec')?.argv ?? []
  const root = exec[exec.indexOf('-C') + 1]
  expect(root).toContain('/p')
  expect(exec.slice(0, 5)).toEqual(['codex', 'exec', '--image', `${root}/art/ref.png`, '--skip-git-repo-check'])
  expect(exec.at(-1)).toContain('Start from the attached image (art/ref.png)')
})

for (const platform of ['windows', 'linux']) {
  test(`Codex on ${platform} ${platform === 'windows' ? 'turns on' : 'leaves out'} the Windows sandbox and stays in workspace-write`, async ($, on) => {
    const { runs } = imageEnv(on, { codex: 'ok', codexSaves: true, platform })

    await $.tool.run({ ...IMAGE, provider: 'codex' } as never)

    const exec = runs.find(one => one.argv[1] === 'exec')?.argv ?? []
    expect(exec.includes('windows.sandbox=unelevated')).toBe(platform === 'windows')
    expect(exec[exec.indexOf('--sandbox') + 1]).toBe('workspace-write')
  })
}

const SCREEN = { tool: 'mcp__eva__check_screen', target: 'http://localhost:3000/' }
const SHOT = (state: string, width: number) => ({ state, width, screenshot: `C:\\tmp\\${state}-${width}.png`, isCut: false })

test('check_screen hands the request to the script over stdin and returns its report', async ($, on) => {
  const { hooks } = disk({ 'package.json': '{}' })
  const runs: Array<{ argv: string[]; stdin?: string }> = []
  on('session.cwd', () => ({ value: '/p' }))
  on('fs.exists', hooks.exists)
  on('process.run', (_, e) => {
    runs.push({ argv: [...e.argv], stdin: e.init?.stdin })

    return { value: { exitCode: 0, stdout: JSON.stringify({ ok: true, screens: [SHOT('ideal', 375)], problems: [{ kind: 'console', detail: 'TypeError: x', places: ['ideal 375'] }], unchecked: [] }), stderr: '' } } as never
  })

  const { result } = (await $.tool.run({ ...SCREEN, steps: [{ click: 'Pay; rm -rf /' }] } as never)) as { result?: string }

  expect(result).toContain('Checked ideal at 375 px: 1 problem.\n- console: TypeError: x (ideal 375)')
  expect(result).toContain('- ideal 375: C:/tmp/ideal-375.png')
  expect(runs.length).toBe(1)
  expect(runs[0]?.argv.length).toBe(2)
  expect(runs[0]?.argv[0]).toBe('node')
  expect(slash(runs[0]?.argv[1] ?? '')).toMatch(/\/browser\/check\.mjs$/)
  const sent = JSON.parse(runs[0]?.stdin ?? '{}')
  expect(sent).toMatchObject({ target: 'http://localhost:3000/', steps: [{ click: 'Pay; rm -rf /' }] })
  expect(slash(sent.root)).toBe('/p')
})

for (const [name, answer, text] of [
  ['it cannot start', new Error('spawn node ENOENT'), 'It needs Node installed and in the PATH.'],
  ['the script breaks', { exitCode: 1, stdout: '', stderr: 'SyntaxError: bad' }, 'The check did not answer. SyntaxError: bad'],
  ['there is no browser', { exitCode: 0, stdout: '{"ok":false,"reason":"No browser found."}', stderr: '' }, 'No browser found.'],
] as const) {
  test(`check_screen says the screen was not checked when ${name}`, async ($, on) => {
    on('session.cwd', () => ({ value: '/p' }))
    on('process.run', () => {
      if (answer instanceof Error) {
        throw answer
      }

      return { value: answer } as never
    })

    const { result } = (await $.tool.run(SCREEN as never)) as { result?: string }

    expect(result).toContain('The screen was not checked.')
    expect(result).toContain(text)
  })
}

test('two checks at once open one browser at a time', async ($, on) => {
  let open = 0
  let most = 0
  on('session.cwd', () => ({ value: '/p' }))
  on('process.run', async () => {
    most = Math.max(most, ++open)
    await Promise.resolve()
    await Promise.resolve()
    open--

    return { value: { exitCode: 0, stdout: '{"ok":false,"reason":"x"}', stderr: '' } } as never
  })

  await Promise.all([$.tool.run(SCREEN as never), $.tool.run(SCREEN as never), $.tool.run(SCREEN as never)])

  expect(most).toBe(1)
})

// A request, step by step: what the user answers, what is edited, what is checked, and the line under the answer.
const QUESTION = { question: '¿La verifico al terminar?', header: CHECK_HEADER, multiSelect: false, options: [{ label: 'Sí', description: '' }, { label: 'No', description: '' }] }
const request = ($: any, on: On) => {
  let answer = 'Sí'
  let isOk = true
  let isEditDenied = false
  on('session.cwd', () => ({ value: '/p' }))
  on('fs.exists', () => ({ value: false }))
  on('fs.list', () => ({ value: [] }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', (_, e) => {
    if (e.tool === 'AskUserQuestion') {
      return { result: { questions: [QUESTION], answers: { [QUESTION.question]: answer } } } as never
    }

    return (isEditDenied ? { deny: 'no' } : { result: {} }) as never
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: JSON.stringify(isOk ? { ok: true, screens: [SHOT('ideal', 375)], problems: [], unchecked: [] } : { ok: false, reason: 'x' }), stderr: '' } }) as never)

  return {
    say: (text: string) => $.prompt.submit({ text, wait: true, origin: { kind: 'composer' } }),
    start: () => $.turn.start({ text: 'x', turnId: 't' }),
    ask: (label: string) => {
      answer = label

      return $.tool.call({ tool: 'AskUserQuestion', questions: [QUESTION] })
    },
    edit: (path: string, isDenied = false) => {
      isEditDenied = isDenied

      return $.tool.call({ tool: 'Write', file_path: path, content: 'x' })
    },
    check: (ok = true) => {
      isOk = ok

      return $.tool.run(SCREEN)
    },
    end: async (more = {}) => (await $.turn.complete({ answer: 'Listo', turnId: 't', reason: 'answer', durationMs: 1, ...more })).text,
  }
}

test('a wanted check that is missing or old shows a line under the answer', async ($, on) => {
  const one = request($, on)
  await one.say('build the invoices screen')
  await one.start()
  await one.ask('Sí')
  expect(await one.end()).toBe('Listo')

  await one.edit('/p/src/Invoices.tsx')
  expect(await one.end()).toBe(CHECK_NOTICE)
  expect(await one.end({ agentId: 'a1' })).toBe('Listo')
  expect(await one.end({ reason: 'aborted' })).toBe('Listo')

  await one.check(false)
  expect(await one.end()).toBe(CHECK_NOTICE)
  await one.check()
  expect(await one.end()).toBe('Listo')

  await one.edit('/p/src/server.ts')
  await one.edit('/p/src/Invoices.tsx', true)
  expect(await one.end()).toBe('Listo')
  await one.edit('/p/src/app.css')
  expect(await one.end()).toBe(CHECK_NOTICE)

  // The answer was for that request.
  await one.say('now the clients screen')
  await one.edit('/p/src/Clients.tsx')
  expect(await one.end()).toBe('Listo')
})

test('no line when the user said no, or was not asked', async ($, on) => {
  const one = request($, on)
  await one.say('build it')
  await one.edit('/p/index.html')
  expect(await one.end()).toBe('Listo')
  await one.ask('No')
  expect(await one.end()).toBe('Listo')
})

test('a message sent while Claude works keeps the answer, and calling the tool counts as wanting it', async ($, on) => {
  const one = request($, on)
  await one.say('build it')
  await one.start()
  await one.ask('Sí')
  await one.say('in blue')
  await one.edit('/p/index.html')
  expect(await one.end()).toBe(CHECK_NOTICE)

  await one.say('change the title and check it')
  await one.check()
  await one.edit('/p/index.html')
  expect(await one.end()).toBe(CHECK_NOTICE)
})

test('isScreenFile takes what draws a web screen', () => {
  for (const path of ['index.html', 'src/App.tsx', 'a/b.vue', 'app/theme.scss', 'views/home.blade.php', '.eva/design/proposals/home/1-tide.html']) expect(isScreenFile(path)).toBe(true)
  for (const path of ['src/api.ts', 'README.md', 'src/App.test.tsx', 'tests/page.html', '.eva/x.html', '.eva/design/v1/x.html', '/tmp/x.html', 'C:/tmp/x.html', '../x.html', 'Button.stories.tsx']) expect(isScreenFile(path)).toBe(false)
})

test('checkAnswer reads only the question of EVA', () => {
  const other = { ...QUESTION, header: 'Color' }
  const answers = { [QUESTION.question]: 'Sí' }
  expect(checkAnswer({ questions: [QUESTION], answers })).toBe(true)
  expect(checkAnswer({ questions: [QUESTION], answers: { [QUESTION.question]: 'más tarde' } })).toBe(false)
  for (const result of [undefined, 'x', {}, { questions: [other], answers }, { questions: [QUESTION], answers: {} }]) expect(checkAnswer(result)).toBeUndefined()
})

for (const verify of [false, true]) {
  test(`verify ${verify} in eva.json ${verify ? 'keeps' : 'turns off'} the question`, async ($, on) => {
    const { hooks } = disk({ '.eva/state.md': '## Doing\nx', 'eva.json': JSON.stringify({ version: 1, scale: 'small', stack: [], verify }) })
    on('session.cwd', () => ({ value: '/p' }))
    on('fs.exists', hooks.exists)
    on('fs.read', hooks.read)
    on('settings.read', () => ({ value: {} }))
    on('prompt.context', () => ({ blocks: [] }))

    const { blocks } = await $.prompt.context({ blocks: [] })

    expect((blocks.find(one => one.name === 'eva')?.text ?? '').includes('Off in this project')).toBe(!verify)
  })
}

test('screenReport groups places and names what was left out', () => {
  const screens = [SHOT('ideal', 375), SHOT('ideal-after-steps', 375), { ...SHOT('empty', 375), isCut: true }]
  const report = screenReport({
    ok: true,
    screens,
    problems: [{ kind: 'name', detail: 'A button has no accessible name', places: ['ideal 375', 'empty 375'] }, { kind: 'step', detail: 'Step 1', places: ['ideal 375'] }],
    unchecked: [{ state: 'error', reason: 'No request contains "/api".' }],
    look: { state: 'ideal', width: 375, sizes: [14, 16], faces: ['Inter'], corners: [] },
  })

  expect(report).toContain('Checked ideal, empty at 375 px: 2 problems.')
  expect(report).toContain('has no accessible name (everywhere)')
  expect(report).toContain('Step 1 (ideal 375)')
  expect(report).toContain('- error: No request contains "/api".')
  expect(report).toContain('Look of ideal at 375 px: 2 text sizes (14, 16), 1 typeface (Inter), 0 corners.')
  expect(report).toContain('(only the top of a longer page)')
  expect(screenReport({ ok: true, screens, problems: [], unchecked: [] })).toContain('nothing broken')
  for (const bad of ['', 'x', 'null', '{}', '{"ok":true}', '{"ok":false}']) {
    expect(parseScreenAnswer(bad)).toBe(undefined)
  }
})

test('the character shows what the session is doing, on every surface', async ($, on) => {
  const { hooks } = disk({ '.git': '' })
  on('fs.exists', hooks.exists)
  on('fs.read', hooks.read)
  on('fs.write', hooks.write)
  const clock = mock.clock(on)
  on('session.id', () => ({ value: 's' }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  let seen = ''
  on('tool.call', async (_, e) => {
    if (e.tool === 'AskUserQuestion') {
      seen = await face()
    }

    return { result: {}, isError: (e as { command?: string }).command === 'fail' } as never
  })
  const band = { plugin: 'eva', component: 'AbovePrompt', requestId: 'band', props: { hasSurvey: false } }
  const face = async () => {
    const ui = await $.ui.mount({ ...band, surface: 'terminal' } as never)
    const text = (await ui.find({ type: 'Text' }))?.text ?? ''
    await ui.unmount()

    return text
  }
  const end = (more: object) => $.turn.complete({ answer: 'x', turnId: 't', reason: 'answer', durationMs: 1, ...more } as never)

  expect(await face()).toBe(MOOD_TEXT.waiting.face)
  await $.turn.start({ text: 'x', turnId: 't' })
  expect(await face()).toBe(MOOD_TEXT.working.face)
  await $.tool.call({ tool: 'Bash', command: 'fail' })
  expect(await face()).toBe(MOOD_TEXT.tangled.face)
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(await face()).toBe(MOOD_TEXT.working.face)
  await $.tool.call({ tool: 'Bash', command: 'fail', agentId: 'sub' } as never)
  expect(await face()).toBe(MOOD_TEXT.working.face)
  await $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  expect(seen).toBe(MOOD_TEXT.waiting.face)
  expect(await face()).toBe(MOOD_TEXT.working.face)
  await end({})
  expect(await face()).toBe(MOOD_TEXT.done.face)
  await clock.advance(8_000)
  expect(await face()).toBe(MOOD_TEXT.waiting.face)
  await $.turn.start({ text: 'x', turnId: 't' })
  await end({ reason: 'error', answer: '' })
  expect(await face()).toBe(MOOD_TEXT.tangled.face)

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...band, surface } as never)
    expect((await ui.find({ type: 'Svg' }))?.props).toMatchObject({ alt: MOOD_TEXT.tangled.alt, source: character('tangled') })
    await ui.unmount()
  }
})

