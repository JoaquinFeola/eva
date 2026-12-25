// Image bridges (Cloudflare, Codex, Gemini): the pure parts. No engine calls.

export const IMAGE_PROVIDERS = ['cloudflare', 'codex', 'gemini'] as const
export type ImageProvider = (typeof IMAGE_PROVIDERS)[number]

export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const
export const PROMPT_MAX_CHARS = 2_000
export const DEFAULT_CLOUDFLARE_MODEL = '@cf/black-forest-labs/flux-1-schnell'
export const DEFAULT_GEMINI_MODEL = 'gemini-nano-banana-3'
// Gemini Interactions API: the endpoint and the revision its docs pin (checked 2026-12-11).
export const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
export const GEMINI_REVISION = '2026-05-20'

// Preference order from eva.json `bridges.images`: unknown ids are dropped; absent means all, free ones first.
export function imageOrder(value: unknown): ImageProvider[] {
  if (!Array.isArray(value)) {
    return [...IMAGE_PROVIDERS]
  }
  const known = value.filter((one): one is ImageProvider => IMAGE_PROVIDERS.some(id => id === one))

  return [...new Set(known)]
}

export function cloudflareModel(value: unknown): string {
  return typeof value === 'string' && /^@cf\/[\w.\/-]+$/.test(value) ? value : DEFAULT_CLOUDFLARE_MODEL
}

export function geminiModel(value: unknown): string {
  return typeof value === 'string' && /^[\w.-]+$/.test(value) ? value : DEFAULT_GEMINI_MODEL
}

// Why an image path (`out` or `reference`) cannot be used, or undefined when it is a relative image path inside the project.
export function outProblem(out: string, field = 'out'): string | undefined {
  const path = out.replace(/\\/g, '/')
  if (path.trim() === '' || /^([a-zA-Z]:|\/)/.test(path)) {
    return `${field} must be a relative path inside the project.`
  }
  if (path.split('/').includes('..')) {
    return `${field} cannot contain "..".`
  }
  const name = path.split('/').pop()?.toLowerCase() ?? ''
  if (!IMAGE_EXTENSIONS.some(ext => name.endsWith(ext) && name.length > ext.length)) {
    return `${field} must end in ${IMAGE_EXTENSIONS.join(', ')}.`
  }

  return undefined
}

// Providers that can start from a reference image. FLUX.1 schnell on Workers AI is text to image only.
export const REFERENCE_PROVIDERS: readonly ImageProvider[] = ['codex', 'gemini']
// $.fs.read answers at most 4 MiB in one call.
export const REFERENCE_MAX_BYTES = 4 * 1024 * 1024

export function imageMime(path: string): string {
  const name = path.toLowerCase()

  return name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
}

export type Reference = { path: string; base64: string; mime: string }

export function codexInstruction(prompt: string, out: string, reference?: string): string {
  const start = reference === undefined ? '' : `Start from the attached image (${reference}) as the reference and keep what the request does not change. `

  return `${start}Use your image generation tool to create this image: ${prompt}. Save it as ${out} (PNG). Do not create or change any other file. Reply with only the saved path.`
}

export const lastLines = (text: string, count = 3) => text.split(/\r?\n/).map(line => line.trim()).filter(line => line !== '').slice(-count).join('\n')

const quote = (text: string) => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

// A curl config file (read with `-K -` from stdin) holding the URL, the body and the key,
// so none of them reach argv. Null when the key could break out of its line.
export function geminiCurlConfig(key: string, model: string, prompt: string, reference?: Reference): string | null {
  if (/[\x00-\x1f"\\]/.test(key)) {
    return null
  }
  const image = reference === undefined ? [] : [{ type: 'image', data: reference.base64, mime_type: reference.mime }]
  const body = JSON.stringify({ model, input: [...image, { type: 'text', text: prompt }] })

  return [
    `url = ${quote(GEMINI_URL)}`,
    'request = "POST"',
    'header = "content-type: application/json"',
    `header = ${quote(`api-revision: ${GEMINI_REVISION}`)}`,
    `header = ${quote(`x-goog-api-key: ${key}`)}`,
    `data = ${quote(body)}`,
    '',
  ].join('\n')
}

// Same idea for Workers AI: URL, token and body stay out of argv. Null when the token
// could break out of its line or the account id is not 32 hex characters.
export function cloudflareCurlConfig(accountId: string, token: string, model: string, prompt: string): string | null {
  if (/[\x00-\x1f"\\]/.test(token) || !/^[a-f0-9]{32}$/i.test(accountId)) {
    return null
  }
  const body = JSON.stringify({ prompt, steps: 4 })

  return [
    `url = ${quote(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`)}`,
    'request = "POST"',
    'header = "content-type: application/json"',
    `header = ${quote(`authorization: Bearer ${token}`)}`,
    `data = ${quote(body)}`,
    `write-out = "\\n${NEURONS_MARKER}%header{cf-ai-neurons}"`,
    '',
  ].join('\n')
}

const NEURONS_MARKER = '__EVA_NEURONS__='
// FLUX.1 schnell: 4.80 neurons per 512x512 tile + 9.60 per step; steps 4, a 1024x1024 result (4 tiles).
export const FLUX_SCHNELL_ESTIMATE = 172.8 // measured from cf-ai-neurons on 2026-12-11 (1024x1024, 4 steps)
export const CF_FREE_NEURONS = 10_000
export const USAGE_UNKNOWN = 'Cloudflare: usage unknown for this model, so nothing was added to EVA\'s daily count.'

// Splits the `cf-ai-neurons` marker curl appended (see cloudflareCurlConfig) off the response body.
export function splitNeurons(stdout: string): { body: string; neurons?: number } {
  const at = stdout.lastIndexOf(`\n${NEURONS_MARKER}`)
  if (at < 0) {
    return { body: stdout }
  }
  const value = stdout.slice(at + 1 + NEURONS_MARKER.length).trim()
  const neurons = /^\d+(\.\d+)?$/.test(value) ? Number(value) : undefined

  return neurons === undefined ? { body: stdout.slice(0, at) } : { body: stdout.slice(0, at), neurons }
}

const number = (value: number) => Number(value.toFixed(1)).toLocaleString('en-US')

export function usageLine({ used, today, estimated }: { used: number; today: number; estimated: boolean }): string {
  const line = `Cloudflare: this image used ${estimated ? '~' : ''}${number(used)} neurons${estimated ? ' (estimated)' : ''}. Today EVA has used ${number(today)} of ${number(CF_FREE_NEURONS)} free neurons (${number((today / CF_FREE_NEURONS) * 100)}%); it resets at 00:00 UTC. Other Workers AI use on this account is not counted.`

  return today > CF_FREE_NEURONS
    ? `${line} Over the free allowance: extra neurons cost $0.011 per 1,000 on the Workers Paid plan, and fail on the Free plan.`
    : line
}

// The token printed by `wrangler auth token --json` (OAuth or API token only), or undefined when
// nobody is logged in. npm may print warning lines before the JSON: the last line with a `type` wins.
export function parseWranglerToken(text: string): string | undefined {
  for (const candidate of [text.trim(), ...text.split(/\r?\n/).reverse()]) {
    let json: { type?: unknown; token?: unknown }
    try {
      json = JSON.parse(candidate.trim())
    } catch {
      continue
    }
    if (typeof json !== 'object' || json === null || typeof json.type !== 'string') {
      continue
    }

    return (json.type === 'oauth' || json.type === 'api_token') && typeof json.token === 'string' && json.token !== '' ? json.token : undefined
  }

  return undefined
}

// Curl config (stdin) for listing the accounts a token can see. Null when the token is unsafe.
export function cloudflareAccountsConfig(token: string): string | null {
  if (/[\x00-\x1f"\\]/.test(token)) {
    return null
  }

  return [`url = ${quote('https://api.cloudflare.com/client/v4/accounts')}`, `header = ${quote(`authorization: Bearer ${token}`)}`, ''].join('\n')
}

// The first account id of an accounts response, its name and whether there were more, or why none.
export function parseCloudflareAccounts(text: string): { accountId: string; name: string; several: boolean } | { reason: string } {
  let json: { result?: unknown; errors?: Array<{ message?: unknown }> }
  try {
    json = JSON.parse(text)
  } catch {
    return { reason: 'No accounts in the response' }
  }
  const list = Array.isArray(json?.result) ? (json.result as Array<{ id?: unknown; name?: unknown }>) : []
  const first = list.find(one => typeof one?.id === 'string' && /^[a-f0-9]{32}$/i.test(one.id))
  if (first !== undefined) {
    return { accountId: first.id as string, name: typeof first.name === 'string' ? first.name : '', several: list.length > 1 }
  }
  const message = json?.errors?.[0]?.message

  return { reason: typeof message === 'string' && message !== '' ? message : 'No accounts in the response' }
}

// The image of a Workers AI response (base64), or why there is none.
export function parseCloudflare(text: string): { base64: string } | { reason: string } {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { reason: 'No image in the response' }
  }
  const root = (Array.isArray(json) ? json[0] : json) as {
    result?: { image?: unknown }
    image?: unknown
    errors?: Array<{ message?: unknown }>
  }
  for (const image of [root?.result?.image, root?.image]) {
    if (typeof image === 'string' && image !== '') {
      return { base64: image }
    }
  }
  const message = root?.errors?.[0]?.message

  return { reason: typeof message === 'string' && message !== '' ? message : 'No image in the response' }
}

// The first image of a Gemini response (base64), or why there is none.
export function parseGemini(text: string): { base64: string } | { reason: string } {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { reason: 'No image in the response' }
  }
  // Google sometimes wraps the body in a one-element array (seen on errors).
  const root = (Array.isArray(json) ? json[0] : json) as {
    error?: { message?: unknown }
    steps?: Array<{ type?: unknown; content?: Array<{ type?: unknown; data?: unknown }> }>
    output_image?: { data?: unknown }
  }
  // Interactions API: steps[] (model_output) -> content[] (image) -> data.
  for (const step of root.steps ?? []) {
    if (step.type !== 'model_output') {
      continue
    }
    for (const item of step.content ?? []) {
      if (item.type === 'image' && typeof item.data === 'string' && item.data !== '') {
        return { base64: item.data }
      }
    }
  }
  if (typeof root.output_image?.data === 'string' && root.output_image.data !== '') {
    return { base64: root.output_image.data }
  }

  return { reason: typeof root.error?.message === 'string' && root.error.message !== '' ? root.error.message : 'No image in the response' }
}

// Text safe to return: the key never appears in it.
export const redact = (text: string, key: string) => (key === '' ? text : text.split(key).join('[redacted]'))
