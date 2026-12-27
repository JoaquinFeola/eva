# EVA

[English](README.md)

Un mod para Claude Code que te ayuda a construir productos sin quedarte sin uso ni perder el hilo entre sesiones.

El modelo principal planifica y revisa, modelos más baratos leen y escriben el código, y la memoria del proyecto vive en tu repositorio. Puedes usar `/clear` en cualquier momento y seguir donde quedaste.

## Instalación

Necesitas [Claude Code](https://claude.com/claude-code). En una terminal:

```bash
claude plugin marketplace add JoaquinFeola/eva
claude plugin install eva@eva
```

Abre una sesión nueva en tu proyecto. EVA está escrita para usar Opus como modelo principal y lo avisa una vez si usas otro. Sus mensajes están en inglés; Claude te responde en tu idioma.

## Primera sesión

- **En un proyecto existente**, EVA detecta el stack y pregunta una sola vez por la escala del proyecto, su límite de contexto y qué plugins instalar. Los plugins se instalan solo para ese proyecto.
- **En una carpeta vacía**, cuéntale a Claude qué quieres construir. EVA pregunta la visión, el stack y la escala, y crea la memoria del proyecto. Con un stack de JavaScript o TypeScript pregunta también el gestor de paquetes: pnpm (recomendado), npm, yarn o bun.
- **En cualquier otra carpeta**, EVA no escribe archivos de proyecto.

## Qué hace

| | |
| --- | --- |
| Delegación | `eva:reader` (Haiku) busca y lee. `eva:implementer` (Sonnet) escribe los cambios grandes. El modelo principal decide, hace los cambios chicos y revisa. |
| Memoria | Estado, decisiones, glosario y specs en `.eva/`, más un punto de guardado en cada turno. |
| Límite de contexto | Se fija por proyecto: 350k tokens por defecto, 200k como mínimo. |
| Medidores | Contexto, uso de 5 horas y semanal, y caché, sobre el prompt y en la línea de estado. |
| Skills | `eva:product` antes de planificar, `eva:design` antes de trabajar en interfaces, `eva:copy` antes de escribir textos para personas. Se cargan solo cuando hacen falta. |
| Diseño | Antes de la primera pantalla, Claude dibuja tres direcciones y eliges mirando: una, una mezcla u otra cosa. Lo elegido se guarda en `.eva/design/` con sus motivos y una copia de cada versión que apruebas, y las pantallas nuevas parten de ahí. Si el proyecto ya tiene pantallas, anota el estilo que tienen y te pide confirmarlo. |
| Imágenes | `generate_image` con Cloudflare, Codex o Gemini. EVA pregunta cuál en cada pedido, y Claude también puede dibujarla en SVG o código. Codex y Gemini pueden partir de una imagen que ya tengas. |
| Verificación de pantalla | Cuando un pedido cambia una pantalla web, Claude pregunta antes de empezar si la verifica al terminar. Si dices que sí, abre la pantalla, recorre sus estados y la acción principal, y corrige lo que falla. También mide el contraste y el tamaño de los textos, encuentra los que se salen de su caja y lista los tamaños de letra, tipografías y bordes redondeados en uso. |
| EVA, el personaje | Un ovillo que guarda el hilo de tu trabajo, sobre el prompt. Su cara muestra si te espera, trabaja, se trabó con un error o terminó. En una terminal es una carita de texto. |
| Tema | Un aspecto de noche en la app de escritorio: estrellas, colinas y una casa con la luz prendida. |

## Comandos

| Comando | Qué hace |
| --- | --- |
| `/eva` | Muestra el uso, el stack, el gestor de paquetes, los plugins sugeridos, los proveedores de imágenes y la memoria del proyecto. |
| `/eva limit 300k` | Cambia el límite de contexto del proyecto. |
| `/eva clean` | Quita los plugins instalados para carpetas de proyecto que ya no existen. Los proyectos en un disco desconectado se conservan. |

## Archivos en tu proyecto

| Archivo | ¿Va en git? | Qué guarda |
| --- | --- | --- |
| `eva.json` | Sí | Escala, stack, gestor de paquetes y configuración de imágenes y de la verificación de pantalla. |
| `.eva/state.md`, `decisions.md`, `glossary.md`, `specs/` | Sí | La memoria del proyecto. |
| `.eva/design/` | Sí | El diseño vigente (`design.md`), su historial, cada versión aprobada y las direcciones dibujadas. |
| `.claude/settings.json` | Sí | Límite de contexto y plugins del proyecto. |
| `.eva/checkpoint.json`, `.eva/local.json` | No, ya están ignorados | Lo último que pasó y lo que instaló este equipo. |

## Verificación de pantalla

Necesita Node y Chrome, Edge o Chromium instalados, y solo abre páginas de tu equipo: `localhost` o un archivo `.html` del proyecto. Mira la pantalla en ancho de teléfono y de escritorio, e informa errores de consola, pedidos fallidos, contenido que no entra, botones difíciles de tocar, controles sin nombre y pasos que no funcionan.

Funciona sin ventana y sin usar la placa de video, hace una verificación por vez en cada sesión y no empieza con menos de 1 GB de memoria libre (macOS no informa bien ese dato, así que ahí no se controla).

Mide el contraste solo donde el fondo es un color liso: el texto sobre una imagen o un degradado queda para que Claude lo juzgue en la captura.

Cuando Claude dibuja direcciones para que elijas, la pregunta es por los dibujos: si dices que sí, los mira y los corrige antes de mostrártelos.

Si dijiste que sí y la pantalla cambió después de la última verificación, o nunca se verificó, EVA lo avisa debajo de la respuesta. Para que no pregunte en un proyecto, pon esto en `eva.json`; igual puedes pedir la verificación en tu mensaje:

```json
{ "verify": false }
```

## Proveedores de imágenes

Configura los que quieras. Los dibujos de Claude no necesitan configuración.

- **Cloudflare Workers AI**: cuota diaria gratuita. Ejecuta `npx wrangler login --scopes account:read user:read ai:write` una vez, o define `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN`. Las imágenes se guardan como `.jpg`, y cada resultado informa cuánto de la cuota usó EVA ese día.
- **Codex**: instala Codex CLI y ejecuta `codex login`. En Windows, EVA lo ejecuta con el sandbox `unelevated` de Codex, solo para esa imagen, porque sin un sandbox de Windows Codex no puede guardar archivos.
- **Gemini**: define `GEMINI_API_KEY`.

Para pedir una variación de una imagen, una edición o el mismo estilo, nombra un archivo del proyecto: "haz una versión nocturna de `art/fox.png`". Tiene que ser PNG, JPG o WebP de hasta 4 MiB, y se envía al proveedor que elijas. Solo Codex y Gemini la aceptan.

Guarda las claves en tu entorno, nunca en el repositorio. Para elegir qué proveedores se ofrecen y en qué orden:

```json
{ "bridges": { "images": ["cloudflare", "codex"] } }
```

## Desarrollo

```bash
git clone https://github.com/JoaquinFeola/eva.git
cd eva
# de a uno: algunos abren navegadores
claude plugin test plugins/eva           # tests
node --test plugins/eva/browser/check.test.mjs   # verificación de pantalla, necesita Chrome, Edge o Chromium
node real-test-cases/verify.mjs          # detección de stack en proyectos de ejemplo
node .github/scripts/changelog.mjs       # formato del changelog
```

Las evals verifican cómo se comporta Claude con EVA y sin EVA. Llaman al modelo, así que usan tu límite:

```bash
claude plugin eval plugins/eva --scaffold --no-publish --allow-tools mcp__eva__generate_image mcp__eva__check_screen Edit Write
```

[benchmarks](benchmarks/README.es.md) compara Claude con EVA y sin EVA, versión por versión:

```bash
node benchmarks/run.mjs
```

El sitio ([eva.altamaquina.com](https://eva.altamaquina.com/es/)) está en inglés y español. Se construye con el README, `changelog/`, `benchmarks/` y sus versiones en español (`README.es.md`, `changelog/es/`, `benchmarks/README.es.md`). Los textos propios del sitio están en `site/i18n.mjs`, con lo que EVA dice en voz alta. Si cambias una de sus frases, vuelve a grabarla con `node site/voice.mjs`: usa tu `npx wrangler login` y unas 1.000 de las 10.000 neuronas gratis por día de Cloudflare. Para construirlo y verlo en tu equipo, abriendo después `site/dist/index.html`:

```bash
node --test site/build.test.mjs site/eva.test.mjs
node site/build.mjs
```

El mod está en [plugins/eva/hooks/register.tsx](plugins/eva/hooks/register.tsx). [AGENTS.md](AGENTS.md) explica la estructura y las convenciones. Los documentos del proyecto en `.eva/` están en español.

Para publicar una versión, sube `version` en `plugins/eva/.claude-plugin/plugin.json` y agrega `changelog/<version>.md`, con su versión en español en `changelog/es/`. Un push a `main` ejecuta los tests y, si pasan, publica la versión y el sitio. El sitio va a Cloudflare con Wrangler (`site/wrangler.jsonc`), y a GitHub Pages para que los enlaces viejos sigan funcionando. El repositorio necesita dos secretos en Settings > Secrets and variables > Actions: `CLOUDFLARE_API_TOKEN`, creado con la plantilla "Edit Cloudflare Workers" para la zona `altamaquina.com`, y `CLOUDFLARE_ACCOUNT_ID`. Las versiones anteriores están en [Releases](https://github.com/JoaquinFeola/eva/releases).

## Licencia

[MIT](LICENSE). Las tipografías del sitio, Young Serif y Figtree, están bajo la SIL Open Font License (en `site/assets/`).
