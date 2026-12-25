# Sitio de EVA

## Para quién y para qué
Para quien usa Claude Code y llega desde GitHub o un link. En un minuto tiene que entender qué hace EVA, ver con números medidos cuánto ayuda (y dónde no) e instalarla. Después vuelve para leer la documentación y ver qué cambió en cada versión. Todo sale de lo que ya está en el repo: nadie mantiene la landing a mano.

## Qué es terminado (rediseño 1.11.0)
1. `node site/build.mjs` genera `site/dist/` sin dependencias (Node 20+) y sin red. Si falta o está mal un dato, falla con un mensaje que nombra el archivo.
2. Cuatro páginas en inglés (`/`, `/docs/`, `/changelog/`, `/benchmarks/`) y las mismas en español bajo `/es/`, con selector de idioma que lleva a la misma página y `hreflang`. Sin redirección automática.
3. Los datos vienen de los archivos del repo; los textos propios del sitio, de `site/i18n.mjs`. Una versión sin traducir se muestra en inglés con `lang="en"`.
4. Se ve bien a 375 px y a 1440 px, con zoom de texto al 200%. Sin links rotos (lo verifica `build.test.mjs`).
5. El workflow publica en GitHub Pages en cada push a main que pase los tests. Un PR solo construye el sitio.
6. Sin JavaScript para leer el contenido; solo lo usa el botón de copiar, que sin él no aparece. Contraste AA, foco visible, saltar al contenido.

## Fuera de alcance
Dominio propio, analytics, buscador, modo oscuro, documentación por versión distinta del README actual.

## Contenido de la portada
1. **Arriba**: "Cierra la sesión. La próxima sigue donde quedaste.", qué es EVA y los comandos de instalación.
2. **De una sesión a la siguiente**: el caso `resume` de las mediciones: el pedido, `.eva/state.md` y la pregunta después de `/clear`, con los pasos que llevó responder con y sin EVA.
3. **Cuánto cuesta**: los casos reales y `screen-with-states`, ordenados por diferencia, incluidos los que cuestan más y por qué.
4. **Qué hace**, **últimos cambios** y pie.

## Estilo
Reemplaza a la "consola de instrumentos", que al usuario no le gustó. Dirección: **resaltador**. El amarillo marca lo que EVA conserva y el lado "con EVA"; ocupa además toda la primera pantalla, que es la decisión fuerte. El resto es tinta sobre blanco, sin tarjetas, sombras ni esquinas redondeadas.
- Color: `--ink #17181c`, `--quiet #585a60`, `--page #ffffff`, `--code #f3f3ef`, `--line #d9d9d2`, `--mark #ffd21f`. Las barras llevan borde de tinta porque el amarillo solo no contrasta sobre blanco.
- Tipos: sans humanista del sistema (Avenir Next, Segoe UI Variable) y mono para comandos. Tamaños: 14, 17, 28 y el titular de 38 a 76.
- Espacio: 4, 8, 16, 24, 48, 96.
- Las barras de una lista comparten escala, para comparar entre casos.

## Archivos
`site/build.mjs`, `site/page.html` (plantillas), `site/i18n.mjs` (textos), `site/style.css`, `site/build.test.mjs`, `README.es.md`, `benchmarks/README.es.md`, `changelog/es/*.md`.
