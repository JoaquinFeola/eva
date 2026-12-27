// Stack detection and the stack -> plugins catalog. Pure: no engine calls.

export const MARKETPLACE = 'claude-plugins-official'

// Files at the project root that tell the stack; also what makes a folder a project.
export const MARKERS = [
  'package.json',
  'tsconfig.json',
  'index.html',
  'pyproject.toml',
  'requirements.txt',
  'go.mod',
  'Cargo.toml',
  'Gemfile',
  'composer.json',
  'pubspec.yaml',
  'Package.swift',
  'build.gradle.kts',
  'build.gradle',
  'pom.xml',
  'CMakeLists.txt',
  'default.project.json',
  'ProjectSettings/ProjectVersion.txt',
  'wrangler.toml',
  'wrangler.jsonc',
  'vercel.json',
] as const

// Markers with no fixed name: any root file with this extension. In `files` they go as `*<ext>`.
export const EXT_MARKERS = ['.csproj', '.sln', '.slnx'] as const

// The `files` key of a root file name that is an extension marker, or undefined.
export function extMarker(name: string): string | undefined {
  const ext = EXT_MARKERS.find(one => name.toLowerCase().endsWith(one))

  return ext === undefined ? undefined : `*${ext}`
}

// Stack id -> plugin names, all from MARKETPLACE. Roblox, flutter, angular, django and fastapi have none.
export const CATALOG: Record<string, string[]> = {
  typescript: ['typescript-lsp'],
  javascript: ['typescript-lsp'],
  python: ['pyright-lsp'],
  go: ['gopls-lsp'],
  rust: ['rust-analyzer-lsp'],
  ruby: ['ruby-lsp'],
  php: ['php-lsp'],
  laravel: ['laravel-boost'],
  swift: ['swift-lsp'],
  kotlin: ['kotlin-lsp'],
  java: ['jdtls-lsp'],
  dotnet: ['csharp-lsp'],
  cpp: ['clangd-lsp'],
  web: ['frontend-design', 'modern-web-guidance'],
  expo: ['expo'],
  supabase: ['supabase'],
  prisma: ['prisma'],
  stripe: ['stripe'],
  firebase: ['firebase'],
  playwright: ['playwright'],
  unity: ['unity'],
  neon: ['neon'],
  mongodb: ['mongodb'],
  sentry: ['sentry'],
  resend: ['resend'],
  sanity: ['sanity'],
  cloudflare: ['cloudflare'],
  vercel: ['vercel'],
  mercadopago: ['mercadopago'],
  paypal: ['paypal'],
  auth0: ['auth0'],
  workos: ['workos'],
  redis: ['redis-development'],
  pinecone: ['pinecone'],
  'pydantic-ai': ['pydantic-ai'],
  posthog: ['posthog'],
}

export const CATALOG_PLUGINS = [...new Set(Object.values(CATALOG).flat())]

// Stack id -> loose MCP servers (.mcp.json) for stacks with no plugin. Never with keys.
export const MCP_CATALOG: Record<string, Record<string, { command: string; args: string[] }>> = {
  flutter: { dart: { command: 'dart', args: ['mcp-server'] } },
}

export const MCP_NAMES = Object.values(MCP_CATALOG).flatMap(servers => Object.keys(servers))

// The server definition of a MCP_CATALOG name.
export function mcpServer(name: string): { command: string; args: string[] } | undefined {
  return Object.values(MCP_CATALOG).find(servers => name in servers)?.[name]
}

const PACKAGE_RULES: Array<[dep: string, ids: string[]]> = [
  ['react', ['react', 'web']],
  ['next', ['next', 'web']],
  ['vue', ['vue', 'web']],
  ['svelte', ['svelte', 'web']],
  ['@angular/core', ['angular', 'web']],
  ['expo', ['expo']],
  ['react-native', ['expo']],
  ['@supabase/supabase-js', ['supabase']],
  ['prisma', ['prisma']],
  ['@prisma/client', ['prisma']],
  ['stripe', ['stripe']],
  ['firebase', ['firebase']],
  ['@playwright/test', ['playwright']],
  ['playwright', ['playwright']],
  ['@neondatabase/serverless', ['neon']],
  ['mongodb', ['mongodb']],
  ['mongoose', ['mongodb']],
  ['@sentry/*', ['sentry']],
  ['resend', ['resend']],
  ['sanity', ['sanity']],
  ['@sanity/client', ['sanity']],
  ['next-sanity', ['sanity']],
  ['wrangler', ['cloudflare']],
  ['vercel', ['vercel']],
  ['mercadopago', ['mercadopago']],
  ['@paypal/*', ['paypal']],
  ['@auth0/*', ['auth0']],
  ['@workos-inc/*', ['workos']],
  ['redis', ['redis']],
  ['ioredis', ['redis']],
  ['@pinecone-database/pinecone', ['pinecone']],
  ['posthog-js', ['posthog']],
  ['posthog-node', ['posthog']],
]

// Words of requirements.txt / pyproject.toml that mean a service.
const PYTHON_RULES: Array<[words: string[], id: string]> = [
  [['sentry-sdk'], 'sentry'],
  [['pydantic-ai', 'pydantic_ai'], 'pydantic-ai'],
  [['pinecone'], 'pinecone'],
  [['redis'], 'redis'],
  [['mercadopago'], 'mercadopago'],
]

// A rule ending in `/*` matches every dependency of that scope.
const hasDep = (deps: string[], rule: string) =>
  rule.endsWith('/*') ? deps.some(dep => dep.startsWith(rule.slice(0, -1))) : deps.includes(rule)

const FILE_RULES: Array<[file: string, ids: string[]]> = [
  ['go.mod', ['go']],
  ['Cargo.toml', ['rust']],
  ['Gemfile', ['ruby']],
  ['pubspec.yaml', ['flutter']],
  ['Package.swift', ['swift']],
  ['build.gradle.kts', ['kotlin']],
  ['build.gradle', ['java']],
  ['pom.xml', ['java']],
  ['*.csproj', ['dotnet']],
  ['*.sln', ['dotnet']],
  ['*.slnx', ['dotnet']],
  ['CMakeLists.txt', ['cpp']],
  ['default.project.json', ['roblox']],
  ['ProjectSettings/ProjectVersion.txt', ['unity']],
  ['wrangler.toml', ['cloudflare']],
  ['wrangler.jsonc', ['cloudflare']],
  ['vercel.json', ['vercel']],
]

// Every id detectStack can produce, plus the keys of CATALOG and MCP_CATALOG.
export const STACK_IDS = [
  ...new Set([
    'typescript', 'javascript', 'python', 'django', 'fastapi', 'php', 'laravel', 'web',
    ...PACKAGE_RULES.flatMap(([, ids]) => ids),
    ...FILE_RULES.flatMap(([, ids]) => ids),
    ...PYTHON_RULES.map(([, id]) => id),
    ...Object.keys(CATALOG),
    ...Object.keys(MCP_CATALOG),
  ]),
]

// In the order they are offered: the first is the recommended one.
export const PACKAGE_MANAGERS = ['pnpm', 'npm', 'yarn', 'bun'] as const
export type PackageManager = (typeof PACKAGE_MANAGERS)[number]
export const asPackageManager = (value: unknown) => PACKAGE_MANAGERS.find(one => one === value)

export const LOCKFILES: Record<string, PackageManager> = {
  'pnpm-lock.yaml': 'pnpm',
  'package-lock.json': 'npm',
  'npm-shrinkwrap.json': 'npm',
  'yarn.lock': 'yarn',
  'bun.lock': 'bun',
  'bun.lockb': 'bun',
}

// Stacks that install packages from npm. `web` alone is not one: it can be plain HTML.
const JS_STACK = ['typescript', 'javascript', 'react', 'next', 'vue', 'svelte', 'angular', 'expo']
export const usesPackages = (stack: string[]) => stack.some(id => JS_STACK.includes(id))

// The manager a project already uses: what package.json says, then its lockfile, then what the user chose.
// Lockfiles of two managers say nothing.
export function packageManagerOf(pkg: string, lockfiles: string[], chosen: unknown): PackageManager | undefined {
  let field: unknown
  try {
    field = (JSON.parse(pkg) as { packageManager?: unknown }).packageManager
  } catch {
    field = undefined
  }
  const locked = [...new Set(lockfiles.map(name => LOCKFILES[name]))]

  return asPackageManager(typeof field === 'string' ? field.split('@')[0] : undefined) ?? (locked.length === 1 ? locked[0] : undefined) ?? asPackageManager(chosen)
}

// Dependency names of a package.json text; none when it does not parse.
function depsOf(text: string): string[] {
  try {
    const pkg = JSON.parse(text) as Record<string, unknown>

    return [...Object.keys((pkg.dependencies as object | undefined) ?? {}), ...Object.keys((pkg.devDependencies as object | undefined) ?? {})]
  } catch {
    return []
  }
}

// The `workspaces` folders of a root package.json (npm/yarn/bun, array or `{ packages }`), as written.
export function workspacePatterns(text: string): string[] {
  try {
    const pkg = JSON.parse(text) as { workspaces?: unknown }
    const raw = Array.isArray(pkg.workspaces) ? pkg.workspaces : (pkg.workspaces as { packages?: unknown } | undefined)?.packages

    return Array.isArray(raw) ? raw.filter((one): one is string => typeof one === 'string') : []
  } catch {
    return []
  }
}

// `files`: marker name -> contents, for the markers that exist at the root (`*<ext>` for EXT_MARKERS).
// `members`: package.json texts of the workspace members, read one level down.
export function detectStack(files: Record<string, string>, members: string[] = []): string[] {
  const ids: string[] = []
  const has = (name: string) => name in files
  const mentions = (name: string, word: string) => (files[name] ?? '').toLowerCase().includes(word)

  if (has('package.json')) {
    const deps = [files['package.json'] ?? '', ...members].flatMap(depsOf)
    const typed = deps.includes('typescript') || has('tsconfig.json')
    ids.push(typed ? 'typescript' : 'javascript')
    const native = deps.includes('react-native') || deps.includes('expo')
    for (const [dep, found] of PACKAGE_RULES) {
      if (hasDep(deps, dep)) {
        // React Native is not a web front end: react alone does not make it web.
        ids.push(...found.filter(id => !(native && dep === 'react' && id === 'web')))
      }
    }
  } else if (has('tsconfig.json')) {
    ids.push('typescript')
  }
  if (has('index.html') && !has('package.json')) {
    ids.push('web')
  }
  if (has('pyproject.toml') || has('requirements.txt')) {
    ids.push('python')
    for (const framework of ['django', 'fastapi']) {
      if (mentions('pyproject.toml', framework) || mentions('requirements.txt', framework)) {
        ids.push(framework)
      }
    }
    for (const [words, id] of PYTHON_RULES) {
      if (words.some(word => mentions('pyproject.toml', word) || mentions('requirements.txt', word))) {
        ids.push(id)
      }
    }
  }
  if (has('composer.json')) {
    ids.push('php')
    if (mentions('composer.json', 'laravel/framework')) {
      ids.push('laravel')
    }
  }
  for (const [file, found] of FILE_RULES) {
    if (has(file)) {
      ids.push(...found)
    }
  }

  return [...new Set(ids)]
}

// Every plugin the stack suggests, without repeats.
export function suggestedPlugins(stack: string[]): string[] {
  return [...new Set(stack.flatMap(id => CATALOG[id] ?? []))]
}

// Suggested plugins that are neither enabled (`name@marketplace` keys) nor rejected (plain names).
export function missingPlugins(stack: string[], enabled: string[], rejected: string[]): string[] {
  return suggestedPlugins(stack).filter(name => !enabled.includes(`${name}@${MARKETPLACE}`) && !rejected.includes(name))
}

// Every loose MCP server the stack suggests, without repeats.
export function suggestedMcps(stack: string[]): string[] {
  return [...new Set(stack.flatMap(id => Object.keys(MCP_CATALOG[id] ?? {})))]
}

// Suggested MCP servers that are neither in .mcp.json (`present`) nor rejected.
export function missingMcps(stack: string[], present: string[], rejected: string[]): string[] {
  return suggestedMcps(stack).filter(name => !present.includes(name) && !rejected.includes(name))
}
