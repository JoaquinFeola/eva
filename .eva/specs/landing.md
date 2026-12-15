# Landing de EVA

## Para quién y para qué
Para quien usa Claude Code y llega desde GitHub o un link. En un minuto tiene que entender qué hace EVA, ver con números medidos cuánto ayuda (y dónde no) e instalarla. Después vuelve para leer la documentación y ver qué cambió en cada versión. Todo sale de lo que ya está en el repo: nadie mantiene la landing a mano.

## Qué es terminado
1. `node site/build.mjs` genera `site/dist/` sin dependencias (Node 20+) y sin red. Si falta o está mal un dato, falla con un mensaje que nombra el archivo.
2. Cuatro páginas:
   - `index.html`: qué es, instalación, medición, qué hace y últimos cambios.
   - `docs/index.html`: el `README.md` de la raíz renderizado, con índice de secciones.
   - `changelog/index.html`: todas las versiones, de la más nueva a la más vieja, con ancla por versión (`#1.9.1`), su fecha, título, notas y su tabla de benchmarks si tiene.
   - `benchmarks/index.html`: cómo se mide (de `benchmarks/README.md`) y el último resultado de cada caso.
3. Todo el texto de los datos viene de los archivos (changelog, benchmarks, README). El texto propio de la landing está en un solo archivo de plantilla.
4. Se ve bien a 375 px y a 1440 px, en las cuatro páginas, con zoom de texto al 200%.
5. El workflow publica `site/dist/` en GitHub Pages en cada push a main que pase los tests. Un PR solo construye el sitio para comprobar que no falla.
6. Sin JavaScript para leer el contenido. Accesible: contraste AA, foco visible, saltar al contenido, `lang="en"`.

## Fuera de alcance
- Dominio propio, analytics, buscador, modo claro, traducción.
- Documentación por versión distinta del README actual: cada versión del changelog enlaza a `README.md` en su tag de GitHub.
- Gráficos con JavaScript. Las barras van en CSS.

## Contenido de `index.html` (en inglés)
1. **Arriba**: nombre, una oración ("A Claude Code mod that keeps your project's memory between sessions and hands large work to cheaper models."), el comando de instalación en un bloque copiable, versión actual con link al changelog y link a GitHub.
2. **Medición** (la decisión fuerte, ver estilo): el caso `resume` y `large` como lectura principal: costo con y sin EVA, y lo que significa en una línea. Debajo, el resto de los casos reales en filas compactas. Incluye siempre los casos donde EVA cuesta más (`feature`, `screen-with-states`) con su motivo en una línea. Link a la página de benchmarks.
3. **Qué hace**: seis bloques cortos en una lista, no en tarjetas: memoria, delegación, límite de contexto, medidores, skills, imágenes. Cada uno: qué hace y qué notás vos.
4. **Últimos cambios**: las 3 versiones más nuevas, título y primera línea, con link a su ancla del changelog.
5. **Pie**: licencia MIT, GitHub, "Built with EVA".

## Estilo
Dirección elegida (de dos): **consola de instrumentos**, la misma de EVA dentro de Claude Code (`plugins/eva/hooks/look.ts`), para que la landing y el producto se reconozcan. La otra era "informe de laboratorio" en papel claro; se descartó porque rompe la identidad que el usuario ya ve.

Decisión fuerte: la medición es la imagen principal. Nada de ilustraciones: números reales grandes, en fuente mono con cifras tabulares, con barras finas que comparan con y sin EVA.

Tokens (CSS custom properties):
- Superficies: `--surface-0 #0a0e13` (fondo), `--surface-1 #0f151c`, `--surface-2 #141b24`, `--line #1f2a36`.
- Texto: `--text #e6edf3`, `--text-2 #b3c0cc`, `--text-3 #8d9aa7` (solo textos grandes o secundarios; verificar AA sobre cada superficie).
- Acento `--accent #22d3ee`: solo enlaces, foco, el bloque de instalación y la barra "con EVA". Peligro `--danger #f43f5e` no se usa para "EVA cuesta más": eso es un dato, no un error; va en `--text-2` con el motivo.
- Tipos: texto en la pila del sistema (`system-ui, -apple-system, "Segoe UI", sans-serif`); números, comandos y código en `ui-monospace, "Cascadia Code", "SF Mono", Menlo, monospace` con `font-variant-numeric: tabular-nums`. Cuatro tamaños: 14, 16, 22, 48 (cifras de la medición, 32 en teléfono).
- Espacio: base 8 (4, 8, 16, 24, 48, 96). Radio 4 en controles, 0 en superficies.
- Fondo: la grilla de `look.ts` en CSS (dos `linear-gradient`), muy tenue, sin la línea animada.
Evitar: tarjetas con sombra, rótulos en mayúsculas con espaciado, gradientes, emojis, íconos decorativos, una fila de cifras de resumen.

## Contratos
- Entradas: `changelog/*.md` (frontmatter `version`, `date`, `title`; cuerpo en Markdown), `benchmarks/<version>.json` (formato de `benchmarks/README.md`), `README.md`, `benchmarks/README.md`, `benchmarks/images/*`, `plugins/eva/.claude-plugin/plugin.json` (versión actual).
- Markdown: solo lo que usan esos archivos (títulos, párrafos, listas, tablas, bloques de código con lenguaje, código en línea, negrita, links, imágenes). Los links relativos del README que apuntan a archivos del repo pasan a `https://github.com/JoaquinFeola/eva/blob/main/<ruta>`. Escapar HTML siempre.
- Último resultado de un caso: el del `benchmarks/<version>.json` de versión más alta que lo contenga; se muestra esa versión al lado.
- Salida: `site/dist/` (gitignoreado), con `.nojekyll`.

## Archivos
- `site/build.mjs`: lee, renderiza y escribe. Funciones puras exportadas para los tests (parseo de frontmatter, Markdown, elección del último resultado).
- `site/build.test.mjs`: `node --test`, sin dependencias.
- `site/page.html`: plantilla y texto propio de la landing.
- `site/style.css`.
- `.github/workflows/release.yml`: job `site` (build + tests en PR y push; deploy a Pages solo en push a main, después de `test`).
- `README.md` (sección Development), `AGENTS.md`, `.gitignore`.
