# State · 2026-12-15 (written by EVA on compaction)

## Doing
Landing lista para publicar como 1.10.0 (`site/`, spec `.eva/specs/landing.md`). Revisada a 375 y 1440 px en las 4 páginas, sin desborde; tests del sitio 9/9 y del plugin 69/69. Sin commit todavía.

## Next steps
- El usuario activa GitHub Pages (Settings → Pages → Source: GitHub Actions); si no, el job `pages` falla.
- Commit y push de 1.10.0 con su OK. Después verificar https://joaquinfeola.github.io/eva/.

## Blockers
Activar Pages y el OK para el push son del usuario.

## Active spec or plan
`.eva/specs/landing.md`

## Decisions this session
- Releases automáticas desde `changelog/<version>.md` en cada push a main · Claude · alimentan la landing por versión
- `generate_image` pregunta en cada pedido (proveedores listos o Claude), sin fallback · usuario · elegir cada vez
- Todo proyecto con README completo y al día · usuario · imprescindible para desarrolladores
- Evals en `plugins/eva/evals`, a mano y sin Bash · Claude · Windows sin sandbox y gastan límite
- Benchmarks con y sin EVA guardados por versión en `benchmarks/<version>.json` y en el changelog · usuario (por versión) / Claude (formato) · mostrarlos en la landing
- Delegar solo la escritura grande y definida; las auditorías las hace el principal · Claude · medido
- EVA escribe tests sin que se pidan, aunque cueste más · usuario · código probado
- References de diseño de lectura obligatoria · usuario (pedirlas) / Claude (contenido) · como opcionales no se abrían
- Tests en el workflow con Claude Code fijo en 2.1.346 · usuario (sumarlos) / Claude (versión fija) · que nada roto se publique
- Landing estática sin dependencias en GitHub Pages, estilo consola igual al theme de EVA · Claude · identidad coherente y cero mantenimiento

If you need specific details from before compaction (like exact code snippets, error messages, or content you generated), read the full transcript at: C:\Users\Joaquin\.claude\projects\C--Users-Joaquin-Desktop-projects-EVA\d658d8b5-3cb7-4a28-ae0a-68edd7dd1f2a.jsonl
Continue the conversation from where it left off without asking the user any further questions. Resume directly — do not acknowledge the summary, do not recap what was happening, do not preface with "I'll continue" or similar. Pick up the last task as if the break never happened.

The messages after this summary are the most recent messages from before compaction, kept verbatim. The summary was written without seeing them, so something it says has not happened yet may already have happened in them.
