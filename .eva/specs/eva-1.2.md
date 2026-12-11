# EVA 1.2 · proyecto nuevo, servicios y MCPs sueltos

## Para quién y para qué
Para quien abre Claude Code en una carpeta vacía para arrancar algo nuevo: EVA le da visión, memoria y plugins desde el primer mensaje, sin esperar a que exista un `package.json`. Y para proyectos que usan servicios (base de datos, auth, pagos, deploy, errores) que tienen plugin oficial: EVA los detecta por dependencias.

## Qué es terminado
1. **Aviso en carpetas que no son proyecto.** En `prompt.context`, si no es proyecto, el bloque `eva` lleva solo esta sección (y nada se escribe en disco):
   `## New project` + "This folder is not a project. If the user wants to start something new here: one AskUserQuestion call for what they are building and for whom, the stack if they have not said it, the scale (prototype / small / growing) and the context limit (350k recommended, 200k minimum). Then call `mcp__eva__project_start` (load it with ToolSearch if needed). Otherwise ignore this."
   No debe contener la palabra `Pending` (el test de 1.1 lo exige).
2. **Herramienta `project_start`.** Input: `{ name: string, vision: string, stack: string[], scale, limit?, install?: string[], reject?: string[] }`.
   - `deny` si ya hay `.eva/`, `eva.json` o algún marcador de stack en la raíz (eso es un proyecto existente: usar `project_setup`). Una carpeta con solo `.git` sí se acepta.
   - `deny` si `name` está vacío o pasa 60 caracteres, `vision` vacía o más de 600, un id de `stack` que no está en `STACK_IDS`, escala inválida, límite fuera de rango, o un nombre de `install` fuera del catálogo (punto 5).
   - Crea, sin pisar nada que exista:
     - `eva.json`: `{ "version": 1, "scale", "stack": <stack declarado> }`.
     - `.eva/state.md`: secciones `## Doing` ("Project started: <name>."), `## Next steps` ("- Write AGENTS.md and CLAUDE.md.\n- Write the first spec in .eva/specs/ with the user."), `## Blockers` ("None.").
     - `.eva/glossary.md`: `# Glossary` + tabla vacía con columnas `Term | Meaning | Avoid`.
     - `.eva/decisions.md`: `# Decisions` + una línea `- YYYY-MM-DD · Started <name>: stack <ids>, scale <scale> · user · <vision, primeros 120 caracteres>`.
     - `.eva/specs/vision.md`: `# <name>`, `## For whom and why` con la visión, `## Scale` con la escala y una línea de arquitectura por defecto según escala (prototype: "The simplest thing that works. One repo, no extra layers." · small: "A monolith organized by feature, one database, simple deploy." · growing: "Split modules when it hurts, not before. Measure before optimizing."), `## Stack` con los ids.
     - `.eva/.gitignore` como en 1.1.
   - Límite: `limit` o, si falta, 350000, con `setProjectLimit` de 1.0.
   - `install` / `reject`: mismo camino que `project_setup` (reusar la función, no copiarla).
   - Después de crear, invalida el caché de `isProject` para que la misma sesión ya lo vea como proyecto.
   - Devuelve texto corto: qué creó, qué instaló o falló, y "Next: write AGENTS.md (stack, commands, conventions, at most 30 lines) and a CLAUDE.md with `@AGENTS.md`, then the first spec with the user."
3. **Stack declarado.** El stack del proyecto es la unión de lo declarado en `eva.json` (`stack`, filtrando ids que no estén en `STACK_IDS`) y lo detectado, sin repetidos, declarado primero. Se usa para faltantes, `/eva` y lo que `project_setup` escribe en `eva.json` (nunca pierde ids declarados).
4. **Servicios por dependencias** (en `stack.ts`). Una regla de `package.json` que termina en `/*` matchea por prefijo de scope.
   - npm: `@neondatabase/serverless` → `neon` · `mongodb`, `mongoose` → `mongodb` · `@sentry/*` → `sentry` · `resend` → `resend` · `sanity`, `@sanity/client`, `next-sanity` → `sanity` · `wrangler` → `cloudflare` · `vercel` → `vercel` · `mercadopago` → `mercadopago` · `@paypal/*` → `paypal` · `@auth0/*` → `auth0` · `@workos-inc/*` → `workos` · `redis`, `ioredis` → `redis` · `@pinecone-database/pinecone` → `pinecone` · `posthog-js`, `posthog-node` → `posthog`.
   - Archivos marcador nuevos: `wrangler.toml`, `wrangler.jsonc` → `cloudflare`; `vercel.json` → `vercel`.
   - Python (`pyproject.toml` o `requirements.txt` lo menciona): `sentry-sdk` → `sentry` · `pydantic-ai` o `pydantic_ai` → `pydantic-ai` · `pinecone` → `pinecone` · `redis` → `redis` · `mercadopago` → `mercadopago`.
   - Catálogo: neon→neon · mongodb→mongodb · sentry→sentry · resend→resend · sanity→sanity · cloudflare→cloudflare · vercel→vercel · mercadopago→mercadopago · paypal→paypal · auth0→auth0 · workos→workos · redis→redis-development · pinecone→pinecone · pydantic-ai→pydantic-ai · posthog→posthog. Todos existen en `claude-plugins-official` (verificado el 2026-12-11).
5. **MCPs sueltos** (`.mcp.json`), solo para stacks sin plugin. `MCP_CATALOG`: `flutter` → servidor `dart`: `{ "command": "dart", "args": ["mcp-server"] }`. Nunca con claves escritas.
   - Se sugieren en la misma lista que los plugins (mismos faltantes, mismas preguntas de 2 a 4 opciones). En el texto de la pregunta se muestran como `dart (MCP server)`.
   - Faltante = sugerido − ya presente en `mcpServers` de `.mcp.json` − rechazado.
   - En `install` de `project_setup` y `project_start`, un nombre de `MCP_CATALOG` escribe en `.mcp.json` (crea el archivo o suma la clave a `mcpServers` sin tocar las demás; si ya existe la clave, no la pisa) en vez de correr `claude plugin install`. Queda en `installed` de `.eva/local.json` igual que un plugin.
   - El enum de `install` de las dos herramientas = plugins del catálogo + nombres de `MCP_CATALOG`.
6. **`/eva`** muestra el stack unido y los MCPs sugeridos con su estado, igual que los plugins.
7. Todo en inglés. Versión del plugin `1.2.0`. Una línea en `plugins/eva/README.md` por lo nuevo.

## Qué queda afuera
- MCP de Roblox Studio (es un binario para descargar) y Xcode para Swift (no se distingue app de iOS de paquete de servidor).
- `pnpm-workspace.yaml`.
- Skills de producto y anti-slop a demanda, puentes a otros proveedores, limpieza de la caché de plugins.
- Crear el proyecto desde una plantilla o correr scaffolders (`create-next-app`, etc.): eso lo hace Claude con el usuario después.

## Contratos
- `STACK_IDS`: todos los ids que puede producir `detectStack` más las claves de `CATALOG` y `MCP_CATALOG` (exportado desde `stack.ts`).
- `MCP_CATALOG: Record<string, Record<string, { command: string; args: string[] }>>` (stack id → nombre → servidor).
- Herramientas: `mcp__eva__project_start` (nueva), `mcp__eva__project_setup` (acepta MCPs en `install`).
- `eva.json.stack` ahora es el stack declarado o el unido; mismo formato que 1.1.

## Archivos
- `plugins/eva/hooks/stack.ts`: reglas nuevas, prefijos, marcadores, `MCP_CATALOG`, `STACK_IDS`, sugerencias de MCPs.
- `plugins/eva/hooks/register.tsx`: aviso de proyecto nuevo, `project_start`, stack unido, `.mcp.json`, `/eva`. Los helpers que reciben `$` son funciones de nivel superior.
- `plugins/eva/hooks/register.test.ts`: tests para cada punto (aviso sin escribir nada; `project_start` crea todo, no pisa, rechaza proyecto existente y entradas inválidas, invalida `isProject`; stack unido; detección de servicios con prefijo y Python; `dart` va a `.mcp.json` sin borrar otros servidores y no se vuelve a sugerir).
- `real-test-cases/`: un caso `28-services` (package.json con neon, sentry, resend, auth0, posthog) y `29-python-services` (requirements con sentry-sdk, pydantic-ai, redis); actualizar las expectativas de `verify.mjs` (20-flutter ya no tiene gap de MCP).
- `plugins/eva/README.md`, `plugins/eva/.claude-plugin/plugin.json` (versión).
- No tocar `.claude-plugin/types`, `make-colors.*` ni dev-mods.

## Verificación
- `claude plugin test plugins/eva` sin fallas.
- `node real-test-cases/verify.mjs` → "all cases match".
- `claude plugin validate plugins/eva` → "Validation passed" (advertencias de LICENSE/README/icon no cuentan).
