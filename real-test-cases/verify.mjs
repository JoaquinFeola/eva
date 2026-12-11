// Runs EVA's stack detection over every case and compares it with what we expect.
// Usage: node real-test-cases/verify.mjs   (Node 23+, strips the TS types)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { MARKERS, detectStack, extMarker, suggestedMcps, suggestedPlugins, workspacePatterns } from '../plugins/eva/hooks/stack.ts'

const here = dirname(fileURLToPath(import.meta.url))

// Same reading as register.tsx: root markers, extension markers, workspace members one level down.
function read(dir) {
  const files = {}
  for (const marker of MARKERS) {
    const path = join(dir, marker)
    if (existsSync(path)) files[marker] = readFileSync(path, 'utf8')
  }
  for (const name of readdirSync(dir)) {
    const key = extMarker(name)
    if (key && statSync(join(dir, name)).isFile()) files[key] = ''
  }
  const members = []
  for (const pattern of files['package.json'] ? workspacePatterns(files['package.json']) : []) {
    const clean = pattern.replace(/^\.\//, '').replace(/\/+$/, '')
    const dirs = clean.endsWith('/*')
      ? existsSync(join(dir, clean.slice(0, -2)))
        ? readdirSync(join(dir, clean.slice(0, -2))).map(n => join(clean.slice(0, -2), n))
        : []
      : [clean]
    for (const d of dirs) {
      const pkg = join(dir, d, 'package.json')
      if (existsSync(pkg)) members.push(readFileSync(pkg, 'utf8'))
    }
  }

  return { files, members }
}

// expect: what the code must detect. gap: what it still misses.
const CASES = {
  '01-react-ts': { expect: ['typescript', 'react', 'web'] },
  '02-next-supabase-stripe': { expect: ['typescript', 'react', 'web', 'next', 'supabase', 'stripe'] },
  '03-angular': { expect: ['typescript', 'angular', 'web'] },
  '04-vue-js': { expect: ['javascript', 'vue', 'web'] },
  '05-expo-firebase': { expect: ['typescript', 'react', 'expo', 'firebase'] },
  '06-node-js': { expect: ['javascript'] },
  '07-node-prisma-playwright': { expect: ['typescript', 'prisma', 'playwright'] },
  '08-static-html': { expect: ['web'] },
  '09-python-fastapi': { expect: ['python', 'fastapi'] },
  '10-python-django': { expect: ['python', 'django'] },
  '11-go': { expect: ['go'] },
  '12-rust': { expect: ['rust'] },
  '13-ruby': { expect: ['ruby'] },
  '14-laravel': { expect: ['php', 'laravel'] },
  '15-php': { expect: ['php'] },
  '16-swift': { expect: ['swift'] },
  '17-kotlin-kts': { expect: ['kotlin'] },
  '18-gradle-groovy': { expect: ['java'] },
  '19-cpp': { expect: ['cpp'] },
  '20-flutter': { expect: ['flutter'] },
  '21-unity': { expect: ['unity'] },
  '22-roblox': { expect: ['roblox'], gap: 'no Luau plugin in the marketplace' },
  '23-dotnet': { expect: ['dotnet'] },
  '24-monorepo': { expect: ['typescript', 'react', 'web', 'python', 'go'] },
  '25-broken-package-json': { expect: ['javascript'] },
  '26-empty': { expect: [] },
  '27-java-maven': { expect: ['java'] },
  '28-services': { expect: ['javascript', 'neon', 'sentry', 'resend', 'auth0', 'posthog'] },
  '29-python-services': { expect: ['python', 'sentry', 'pydantic-ai', 'redis'] },
}

const same = (a, b) => a.length === b.length && a.every(x => b.includes(x))
let failed = 0

for (const name of readdirSync(here).filter(n => statSync(join(here, n)).isDirectory()).sort()) {
  const dir = join(here, name)
  const { files, members } = read(dir)
  const stack = detectStack(files, members)
  const plugins = suggestedPlugins(stack)
  const mcps = suggestedMcps(stack)
  const isProject = Object.keys(files).length > 0
  const c = CASES[name]
  const ok = c ? same(stack, c.expect) : false
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(28)} project=${isProject ? 'yes' : 'no '} stack=[${stack.join(', ')}] plugins=[${plugins.join(', ')}]${mcps.length ? ` mcp=[${mcps.join(', ')}]` : ''}`)
  if (!c) console.log('     no expectation for this case')
  else if (!ok) console.log(`     expected [${c.expect.join(', ')}]`)
  if (c?.gap) console.log(`     gap: ${c.gap}`)
}

console.log(failed ? `\n${failed} case(s) differ` : '\nall cases match')
process.exitCode = failed ? 1 : 0
