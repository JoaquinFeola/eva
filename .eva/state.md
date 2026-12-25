# State · 2026-12-25

## Doing
2.0 en curso (`.eva/specs/eva-2.0.md`); la verificación se pregunta en cada tarea (usuario). 1.11.0 publicada el 2026-12-25: referencia en `generate_image`, Codex guarda imágenes en Windows, sitio nuevo en inglés y español.

## Next steps
- Etapa 1 de la 2.0 hecha en Windows (`plugins/eva/browser/check.mjs`, 26 tests), sin commitear. Falta verla en Linux con un PR.
- Etapa 2: herramienta `check_screen` con estados y pasos.
- Gemini con referencia sin probar de verdad: no hay `GEMINI_API_KEY` en este equipo.
- Roadmap (acordado 2026-12-25):
  1. 1.11.0: referencia en `generate_image` (README y prueba real) + landing nueva en inglés y español.
  2. 2.0, spec en `.eva/specs/eva-2.0.md`: EVA verifica sola lo que construye (levanta la app, recorre pantallas y estados vacío/carga/error, corrige antes de decir "listo"). Definir cuándo corre, costo y límites.
  3. 2.0, construcción: primero proyectos web, medida con evals y benchmarks con y sin verificación.
  4. Después: verificación para otros stacks, memoria entre proyectos, video si aparece proveedor.

## Blockers
Ninguno.

## Active spec or plan
`.eva/specs/landing.md` (al día); `.eva/specs/eva-2.0.md` (borrador)

## Decisions this session
- `reference` solo para Codex y Gemini; Cloudflare se rechaza y no se ofrece · Claude · FLUX schnell es solo texto a imagen
- Releases automáticas desde `changelog/<version>.md` en cada push a main · Claude · alimentan la landing por versión
- `generate_image` pregunta en cada pedido (proveedores listos o Claude), sin fallback · usuario · elegir cada vez
- Todo proyecto con README completo y al día · usuario · imprescindible para desarrolladores
- Evals en `plugins/eva/evals`, a mano y sin Bash · Claude · Windows sin sandbox y gastan límite
- Benchmarks con y sin EVA guardados por versión en `benchmarks/<version>.json` y en el changelog · usuario (por versión) / Claude (formato) · mostrarlos en la landing
- Delegar solo la escritura grande y definida; las auditorías las hace el principal · Claude · medido
- EVA escribe tests sin que se pidan, aunque cueste más · usuario · código probado
- References de diseño de lectura obligatoria · usuario (pedirlas) / Claude (contenido) · como opcionales no se abrían
- Tests en el workflow con Claude Code fijo en 2.1.346 · usuario (sumarlos) / Claude (versión fija) · que nada roto se publique
- Landing estática sin dependencias en GitHub Pages · Claude · cero mantenimiento (el estilo visual se rediseña en 1.11.0)
