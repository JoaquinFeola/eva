# State · 2026-12-27

## Doing
La 2.1.0 está publicada (PR 6, release v2.1.0 y eva.altamaquina.com con las versiones por major). Al usuario le gustaron los 12 diseños de prueba. La portada pasó de 15 tamaños de letra a 6 en la rama `check-screen` (local); falta el OK para subirla a la web.

## Next steps
- Ver el personaje dentro de Claude Code en una sesión nueva (Claude no lo vio).
- 2.1: sesión real y medición a ciegas (etapa 4).
- Borrar la copia de trabajo y las ramas ya mergeadas, con el OK del usuario.

## Blockers
Ninguno.

## Active spec or plan
`.eva/specs/eva-2.1-design.md` (etapas 0 a 3 hechas; falta sesión real y la 4).

## Decisions this session
- Al empezar un proyecto de JavaScript se elige el package manager; si ya usa uno, se sigue con ese · usuario (pedirlo) / Claude (pnpm recomendado, `project_start` lo exige) · sin eso se elegía npm sin avisar
- Estándares para la app completa y mediciones de contraste, letra y zoom en la verificación · usuario (mejorarlos) / Claude (cómo) · lo que se mide no depende de la memoria de Claude
- Versiones de la web agrupadas por major, con la más reciente abierta y las anteriores plegadas · usuario · la lista era muy larga
- Probar el diseño con POS, stock, veterinaria y landing, tres estilos cada una y mirándolas en el navegador · usuario · quiere ver el nivel antes de publicar la 2.1.0
- La verificación espera a que terminen los cambios animados y avisa cuando un texto se sale de su caja · Claude · las pruebas mostraron que se le escapaban
- Los comandos pesados siguen de a uno aunque algo sugiera correrlos en paralelo · usuario · la PC se reinició el 25 de diciembre

If you need specific details from before compaction (like exact code snippets, error messages, or content you generated), read the full transcript at: C:\Users\Joaquin\.claude\projects\C--Users-Joaquin-Desktop-projects-EVA\500b29ce-7458-4b43-9bd0-10334de458dc.jsonl
Continue the conversation from where it left off without asking the user any further questions. Resume directly — do not acknowledge the summary, do not recap what was happening, do not preface with "I'll continue" or similar. Pick up the last task as if the break never happened.

The messages after this summary are the most recent messages from before compaction, kept verbatim. The summary was written without seeing them, so something it says has not happened yet may already have happened in them.
