# EVA 1.1 · proyecto declarado e instalación asistida

## Para quién y para qué
Para quien abre Claude Code en un proyecto: EVA detecta el stack, propone solo lo que hace falta y lo instala solo para ese proyecto. Quien clona el repo hereda la declaración. En una carpeta que no es proyecto, EVA no escribe nada.

## Qué es terminado
1. **Es proyecto o no.** `isProject` = la raíz (la de 1.0: primera carpeta hacia arriba con `.eva/`, si no raíz de git, si no la de la sesión) tiene `.eva/`, `.git` o algún archivo marcador del stack (punto 3). Si no es proyecto: no se escribe `.eva/` ni checkpoint, no hay preguntas de setup. Los medidores y el theme siguen.
2. **`eva.json`** en la raíz, se sube a git. Solo lo que Claude Code no tiene dónde guardar:
   `{ "version": 1, "scale": "prototype" | "small" | "growing", "stack": string[] }`.
   Plugins: `.claude/settings.json` (`enabledPlugins`, nativo). MCPs: `.mcp.json` (nativo). No se duplican en `eva.json`.
3. **Detección de stack** (función pura `detectStack(files)`, donde `files` es un mapa nombre → contenido de los marcadores que existen en la raíz):
   - `package.json`: dependencias y devDependencies. `typescript` (o existe `tsconfig.json`) → `typescript`; `react`, `next`, `vue`, `svelte` → ese id y además `web`; `expo` o `react-native` → `expo`; `@supabase/supabase-js` → `supabase`; `prisma` o `@prisma/client` → `prisma`; `stripe` → `stripe`; `firebase` → `firebase`; `@playwright/test` o `playwright` → `playwright`. Sin nada de eso, `package.json` solo → `javascript`.
   - `index.html` sin package.json → `web`.
   - `pyproject.toml` o `requirements.txt` → `python`; si el texto menciona `django` o `fastapi`, también ese id.
   - `go.mod` → `go`; `Cargo.toml` → `rust`; `Gemfile` → `ruby`; `composer.json` → `php` (y `laravel` si menciona `laravel/framework`); `pubspec.yaml` → `flutter`; `Package.swift` → `swift`; `build.gradle.kts` → `kotlin`; `CMakeLists.txt` → `cpp`; `default.project.json` → `roblox`; `ProjectSettings/ProjectVersion.txt` → `unity`.
4. **Catálogo** stack → plugins, todos `@claude-plugins-official`, en una constante:
   typescript→typescript-lsp · javascript→typescript-lsp · python→pyright-lsp · go→gopls-lsp · rust→rust-analyzer-lsp · ruby→ruby-lsp · php→php-lsp · laravel→laravel-boost · swift→swift-lsp · kotlin→kotlin-lsp · cpp→clangd-lsp · web→frontend-design, modern-web-guidance · expo→expo · supabase→supabase · prisma→prisma · stripe→stripe · firebase→firebase · playwright→playwright · unity→unity. `roblox`, `flutter`, `django`, `fastapi`: sin plugin por ahora.
5. **Faltantes** = sugeridos − los que ya están en `enabledPlugins` de los settings `project` o `local` (claves `nombre@marketplace`) − los rechazados en `.eva/local.json`. Sin repetidos.
6. **`.eva/local.json`** (gitignoreado): `{ "version": 1, "checkedAt": ISO, "installed": string[], "rejected": string[] }`. `.eva/.gitignore` contiene `checkpoint.json` y `local.json` (agregar la línea que falte sin borrar nada).
7. **Setup pendiente** en el bloque de memoria (`prompt.context`, una vez por conversación), solo si es proyecto y falta algo de: `eva.json`, límite de contexto (el de 1.0), plugins faltantes. Reemplaza la sección "Pending: the project's context limit" de 1.0 por una sola sección `## Pending: project setup` que le dice a Claude: hacé una sola llamada a AskUserQuestion con hasta 3 preguntas, solo las que falten: escala (prototype / small / growing), límite de contexto (350k recomendado, 200k mínimo, u otro ≥ 200k) y plugins (multiSelect, con los faltantes y el stack detectado). Después llamá a `mcp__eva__project_setup` con lo elegido; lo no elegido va en `reject`. Si no existe `AGENTS.md` en la raíz, ofrecer crearlo (≤ 30 líneas: stack, comandos, convenciones) y un `CLAUDE.md` que lo importe con `@AGENTS.md`; eso lo escribe Claude, no la herramienta.
8. **Herramienta `project_setup`** (reemplaza a `context_limit`; `/eva limit 300k` sigue igual). Input: `{ scale?, limit?, install?: string[], reject?: string[] }`.
   - Rechaza (`deny`) un plugin que no esté en el catálogo, una escala inválida o un límite fuera de rango (reglas de 1.0).
   - `scale` → escribe o actualiza `eva.json` con la escala y el stack detectado.
   - `limit` → `setProjectLimit` de 1.0.
   - `install` → por cada uno `$.process.run(['claude', 'plugin', 'install', '<nombre>@claude-plugins-official', '--scope', 'project'], { cwd: raíz })`; si `exitCode !== 0`, lo informa con las últimas líneas de stderr y no lo marca instalado.
   - Anota `installed` y `rejected` en `.eva/local.json` con `checkedAt`.
   - Devuelve un texto corto: qué se hizo, qué falló, y que los plugins nuevos cargan en la próxima sesión.
9. **`/eva`** suma: escala, stack detectado, plugins sugeridos con su estado (instalado / rechazado / falta).
10. Todo en inglés (strings, prompts, comentarios), como 1.0.

## Qué queda afuera
- Sugerir MCPs sueltos (`.mcp.json`): los plugins del catálogo que traen MCP ya lo cubren. v1.2.
- Limpieza de la caché global de plugins. v1.3.
- Proyecto nuevo vacío (visión, glosario, primera spec). v1.2.
- Desinstalar.

## Contratos
- `eva.json`, `.eva/local.json`: los de arriba.
- Exportar para tests: `detectStack`, `CATALOG`, `missingPlugins(stack, enabled, rejected)`.
- Herramienta: `mcp__eva__project_setup`.

## Archivos
- `plugins/eva/hooks/register.tsx`: todo lo de arriba (si crece mucho, la detección y el catálogo pueden ir en `plugins/eva/hooks/stack.ts`, importado desde register; un helper que recibe `$` tiene que ser una función de nivel superior del archivo, no una flecha dentro de `register`).
- `plugins/eva/hooks/register.test.ts`: tests nuevos (detección, faltantes, setup con instalación simulada, plugin fuera del catálogo, carpeta que no es proyecto no escribe nada) y adaptar los de `context_limit`.
- `plugins/eva/README.md`: una línea por lo nuevo.
- No tocar `.claude-plugin/types`, `make-colors.*` ni la carpeta dev-mods.

## Verificación
- `claude plugin test plugins/eva` sin fallas.
- `claude plugin validate plugins/eva` → "Validation passed" (las advertencias de LICENSE/README/icon del directorio no cuentan).
- `tsc -p C:/Users/Joaquin/AppData/Local/Temp/claude/s/781906193587/scratchpad/tsc` sin errores.
