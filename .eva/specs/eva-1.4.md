# EVA 1.4 · puente de imágenes (Codex y Gemini)

## Para quién y para qué
Para quien construye producto y necesita imágenes, sprites o ilustraciones: Claude no genera imágenes, Codex y Gemini sí. EVA le pasa ese trabajo al que esté disponible, con la misma forma para los dos, sin claves en el repo y avisando qué falta en vez de fallar.

## Qué es terminado
1. **Adaptadores** (en `plugins/eva/hooks/bridges.ts`, lo puro; lo que recibe `$`, en register como funciones de nivel superior). Cada uno: `id`, `available($)` → `{ ok: true } | { ok: false, fix: string }` y `generate($, { prompt, out, root })` → `undefined` si salió, o el motivo.
   - **codex**: disponible si `codex login status` sale con código 0 y su salida no dice "Not logged in". Si no: fix = "Run `codex login` in a terminal." (o "Install Codex CLI." si el comando no existe). Genera con `codex exec --skip-git-repo-check --sandbox workspace-write -C <root> <instrucción>`, instrucción: "Use your image generation tool to create this image: <prompt>. Save it as <out> (PNG). Do not create or change any other file. Reply with only the saved path." Salió si después existe `<out>`; si no, el motivo son las últimas 3 líneas de stdout/stderr.
   - **gemini**: disponible si `$.env.get('GEMINI_API_KEY')` no está vacía. Si no: fix = "Set GEMINI_API_KEY in your environment (a key from Google AI Studio). Never put it in the repo." Genera con `curl` (`curl.exe` en Windows) contra `https://generativelanguage.googleapis.com/v1beta/models/<modelo>:generateContent`, POST, body `{"contents":[{"parts":[{"text": <prompt>}]}]}`. La clave va por stdin como archivo de configuración de curl (`-K -` con `header = "x-goog-api-key: <clave>"`), nunca en argv. De la respuesta toma la primera parte con `inlineData` y escribe `data` (base64) en `<out>` como bytes con `$.fs.write`. Si no hay imagen, el motivo es el `error.message` de la respuesta o "No image in the response". Modelo: `eva.json` `bridges.geminiModel` o `gemini-nano-banana-3`. (1.4.1: Interactions API, `POST /v1beta/interactions` con `api-revision: 2026-05-20`; la imagen viene en `steps[] (model_output) > content[] (image) > data`.)
   - La clave nunca aparece en un texto que EVA devuelve, loguea o escribe.
2. **Reglas en `eva.json`** (opcional): `"bridges": { "images": ["codex", "gemini"], "geminiModel"?: string }`. `images` es el orden de preferencia; si falta, `["codex", "gemini"]`. Ids desconocidos se ignoran.
3. **Herramienta `generate_image`**. Input: `{ prompt: string, out: string, provider?: "codex" | "gemini", overwrite?: boolean }`. Descripción: "Generate an image, sprite or illustration with Codex or Gemini and save it in the project. Use it instead of drawing raster art by hand; plain SVG icons and diagrams are still yours."
   - `deny` si: no es proyecto; `prompt` vacío o de más de 2000 caracteres; `out` absoluto, con `..`, fuera de la raíz o sin extensión `.png`, `.jpg`, `.jpeg` o `.webp`; `out` ya existe y `overwrite` no es true; `provider` desconocido.
   - Elige: `provider` si vino; si no, el primero disponible según `bridges.images`. Si el elegido o ninguno está disponible: devuelve (no `deny`) qué hace falta para cada uno, con su `fix`.
   - Si uno falla al generar y quedan otros disponibles sin `provider` fijo, prueba el siguiente y lo dice.
   - Resultado: "Saved <out> with <provider>. Open it and check it against the request before using it." o los motivos de falla.
4. **`/eva`** suma una línea: `images: codex ✓ · gemini ✗ (no GEMINI_API_KEY)` (con el orden de `bridges.images`).
5. **Skill `design`**: una línea en la sección de referencia: "For raster images, sprites or illustrations, use the `mcp__eva__generate_image` tool; review the result like your own work." Las reglas de cada mensaje no cambian.
6. Versión `1.4.0`, una línea en el README, todo en inglés.

## Qué queda afuera
- Video, audio, edición de imágenes existentes (mandar una imagen de entrada).
- Usar EVA desde Codex (adaptador inverso).
- Instalar Codex o Gemini, iniciar sesión o pedir claves: eso lo hace el usuario.
- Otras tareas delegables además de imágenes.

## Contratos
- `eva.json.bridges`: `{ images?: string[], geminiModel?: string }`.
- Herramienta: `mcp__eva__generate_image`.
- Adaptador: `{ id, available($), generate($, req) }`.

## Archivos
- `plugins/eva/hooks/bridges.ts` (nuevo, puro: orden de preferencia, validación de `out`, armado del body y del config de curl, parseo de la respuesta de Gemini).
- `plugins/eva/hooks/register.tsx`: adaptadores con `$`, herramienta, `/eva`.
- `plugins/eva/hooks/register.test.ts`: tests con `process.run`, `env.get` y fs simulados: elección por orden, provider fijo, ninguno disponible (mensaje con los fix), fallback al siguiente, validaciones de `out`, Gemini escribe los bytes y la clave no aparece ni en argv ni en el resultado, Codex verifica que el archivo exista.
- `plugins/eva/skills/design/SKILL.md`, `plugins/eva/README.md`, `plugins/eva/.claude-plugin/plugin.json`.
- No tocar `.claude-plugin/types`, `make-colors.*` ni dev-mods.

## Verificación
- `claude plugin test plugins/eva` sin fallas.
- `claude plugin validate plugins/eva` pasa.
- En vivo (lo hace el orquestador): sin login ni clave, la herramienta devuelve los dos fix.

## 1.5
Tercer proveedor `cloudflare` (Workers AI, FLUX.1 schnell, cuota diaria gratis), primero en el orden por defecto. Usa `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` por stdin de curl; devuelve JPEG, así que con una ruta que no sea .jpg/.jpeg cae al siguiente proveedor.

1.5.1: cloudflare también funciona con `npx wrangler login` (sin token a mano): el token sale de `wrangler auth token --json`, el account id de la API de cuentas, todo en memoria y por stdin de curl.

1.5.3: tras cada imagen de cloudflare el resultado informa las neuronas usadas (header `cf-ai-neurons`, o estimado 57.6 con `~` para flux-1-schnell) y cuánto de las 10.000 gratis del día UTC usó EVA (contador en `$.store`, por cuenta; no cuenta otro uso de Workers AI).

1.6.0: `generate_image` sin `provider` no genera: devuelve los proveedores listos + Claude (SVG o código) para preguntarle al usuario en cada pedido. Sin fallback automático; si el elegido falla, se vuelve a preguntar. `bridges.images` define cuáles se ofrecen y en qué orden. Funciona fuera de un proyecto. Cloudflare guarda siempre `.jpg`.
