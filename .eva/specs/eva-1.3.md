# EVA 1.3 · calidad a demanda y limpieza de plugins

## Para quién y para qué
Para quien construye producto con EVA: las reglas de producto, diseño y textos tienen que estar cuando hacen falta, sin pagar su costo en cada mensaje. Y para quien prueba proyectos efímeros: cuando se borra la carpeta de un proyecto, sus plugins no tienen que quedar registrados para siempre.

## Qué es terminado
1. **Tres skills del plugin**, en `plugins/eva/skills/<nombre>/SKILL.md`, con frontmatter `name` y `description`. La descripción dice cuándo usarla, en una oración de 25 palabras como mucho (se carga en cada sesión). El cuerpo, 60 líneas como mucho, en inglés, concreto, sin repetir las reglas que ya van en cada mensaje.
   - `product`: usar antes de planificar una feature, una pantalla o un proyecto nuevo. Contenido: para quién y qué problema en una o dos oraciones; qué es terminado (verificable); qué queda afuera; palabras del glosario y del usuario en la interfaz; arquitectura según la escala de `eva.json` (prototype / small / growing, las tres líneas de 1.2); tabla de tamaño de tarea → qué se escribe antes del código (chica: nada; mediana: plan corto; grande: spec en `.eva/specs/`; proyecto nuevo: visión, glosario, arquitectura mínima, primera spec); el ciclo planificar-construir-verificar y "si falla dos veces por lo mismo, el problema es el plan".
   - `design`: usar antes de construir o cambiar interfaz. Contenido: partir de una referencia o una decisión visual explícita (tipografía con escala, color con un rol cada uno, sistema de espaciado) y escribirla antes de codear; prohibido por defecto: gradientes violetas, tarjetas idénticas en grilla, íconos de relleno, emojis como viñetas, sombras y bordes redondeados en todo, texto de relleno o lorem ipsum; cada pantalla con sus estados vacío, cargando y error; contraste AA, foco visible, objetivos táctiles; texto real del producto; si el proyecto tiene `frontend-design` instalado, usarlo.
   - `copy`: usar antes de escribir textos que lee una persona (interfaz, emails, landing, docs, mensajes de error). Contenido: concreto y con el tono del producto; prohibido: frases infladas, tríadas forzadas, "no es X, es Y", promesas de marketing ("potenciá tu productividad"), rayas decorativas, cierres de una línea; usar los términos del glosario; mensajes de error que dicen qué pasó y qué hacer; en el idioma del usuario.
2. **Reglas de cada mensaje** (`prompt.compose`, sección `## Product and quality`): se mantiene la línea actual y se agrega una: "Before planning a feature or a new project, load the eva:product skill; before UI work, eva:design; before user-facing text, eva:copy." Nada más: las reglas no crecen.
3. **`/eva clean`**: limpia instalaciones de plugins de proyectos que ya no existen.
   - Corre `claude plugin list --json` con `$.process.run`. Toma las entradas con `scope` `project` o `local` y un `projectPath` cuya carpeta no existe (`$.fs.exists`).
   - Por cada una: crea la carpeta vacía (escribiendo un archivo temporal `.eva-clean` adentro, que es como `$.fs.write` crea carpetas), corre `claude plugin uninstall <id> --scope <scope>` con `cwd` en esa carpeta, borra el archivo temporal y después borra, de abajo hacia arriba, solo las carpetas que creó y que quedaron vacías (`$.fs.remove` borra solo carpetas vacías). Nunca borra nada que existía antes.
   - Responde una lista corta: qué plugin se quitó de qué carpeta, qué falló con las últimas líneas de stderr, o "Nothing to clean." si no había nada. Agrega una línea: "Claude Code deletes the unused plugin files from its cache on its own a few days later."
   - No toca entradas `user`, `synced` ni `builtin`, ni proyectos cuya carpeta existe.
   - La descripción del comando `/eva` menciona `clean`.
4. Versión `1.3.0`. Una línea en `plugins/eva/README.md` por lo nuevo. Todo en inglés.

## Qué queda afuera
- Borrar archivos de la caché de plugins a mano: Claude Code ya marca las versiones huérfanas (`.orphaned_at`) y las borra solo.
- Limpiar instalaciones de proyectos que existen pero ya no habilitan el plugin: eso lo decidió el usuario en ese proyecto.
- Skill de código anti-slop: las reglas de cada mensaje ya lo cubren.
- Puentes a otros proveedores (Gemini, Codex).

## Contratos
- Skills: `eva:product`, `eva:design`, `eva:copy`.
- Comando: `/eva clean`.
- Salida de `claude plugin list --json`: array de `{ id, scope, projectPath?, ... }`.

## Archivos
- `plugins/eva/skills/product/SKILL.md`, `plugins/eva/skills/design/SKILL.md`, `plugins/eva/skills/copy/SKILL.md` (nuevos).
- `plugins/eva/hooks/register.tsx`: línea de reglas, `/eva clean` (helpers que reciben `$` como funciones de nivel superior).
- `plugins/eva/hooks/register.test.ts`: tests de `/eva clean` (carpeta borrada: corre uninstall con ese cwd y scope, crea y borra solo lo suyo; carpeta existente y scope user: no hace nada; falla de uninstall: la informa; JSON inválido: lo informa sin romper) y de la línea nueva en las reglas.
- `plugins/eva/README.md`, `plugins/eva/.claude-plugin/plugin.json`.
- No tocar `.claude-plugin/types`, `make-colors.*` ni dev-mods.

## Verificación
- `claude plugin test plugins/eva` sin fallas.
- `claude plugin validate plugins/eva` pasa (advertencias de LICENSE/README/icon no cuentan) y reconoce las tres skills.
- Cada `SKILL.md` respeta los límites de largo del punto 1.
