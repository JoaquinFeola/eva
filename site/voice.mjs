// Records what EVA says on the site (VOICE in i18n.mjs) with Cloudflare Workers AI, into assets/voice/.
//   node site/voice.mjs [speaker for es] [speaker for en]
// It uses the login of `npx wrangler login` and the account's free daily quota. The recordings are committed.
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { VOICE } from './i18n.mjs'

const speakers = { es: process.argv[2] ?? 'selena', en: process.argv[3] ?? 'luna' }
const { token } = JSON.parse(execSync('npx --yes wrangler auth token --json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
const api = 'https://api.cloudflare.com/client/v4/accounts'
const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }
const account = process.env.CLOUDFLARE_ACCOUNT_ID ?? (await (await fetch(api, { headers })).json()).result?.[0]?.id
if (!account) throw new Error('No Cloudflare account: run `npx wrangler login`, or set CLOUDFLARE_ACCOUNT_ID')

let used = 0
for (const [lang, lines] of Object.entries(VOICE)) {
  const dir = new URL(`./assets/voice/${lang}/`, import.meta.url)
  mkdirSync(dir, { recursive: true })
  for (const [name, text] of Object.entries(lines)) {
    const res = await fetch(`${api}/${account}/ai/run/@cf/deepgram/aura-2-${lang}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text, speaker: speakers[lang], encoding: 'mp3' }),
    })
    if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/')) throw new Error(`${lang}/${name}: ${res.status} ${(await res.text()).slice(0, 300)}`)
    writeFileSync(new URL(`${name}.mp3`, dir), Buffer.from(await res.arrayBuffer()))
    used += Number(res.headers.get('cf-ai-neurons') ?? 0)
  }
  console.log(`${lang}: ${Object.keys(lines).length} lines with ${speakers[lang]}`)
}
console.log(`${Math.round(used)} neurons used (10,000 free a day)`)
