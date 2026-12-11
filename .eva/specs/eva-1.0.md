# EVA 1.0 · versión estable

## Para quién y para qué
Para quien construye productos con Claude Code y se queda sin límite de uso antes de terminar. EVA hace que el modelo caro piense y el barato ejecute, y que se pueda hacer `/clear` en cualquier momento sin perder dónde se estaba.

## Qué es terminado
1. **Orquestador.** La conversación principal (Opus) recibe reglas de orquestador y tiene dos subagentes registrados por el mod: `eva:reader` (Haiku, solo Read/Grep/Glob) y `eva:implementer` (Sonnet). Si el modelo principal no es Opus, un aviso una vez por sesión.
2. **Estado que no se pierde.**
   - `.eva/checkpoint.json` (gitignoreado) se escribe al enviar cada mensaje de la persona, al terminar cada turno, al compactar y al cerrar o hacer `/clear`. Guarda los últimos 6 pedidos, la última respuesta, los archivos tocados y el id de sesión.
   - Al compactar, el resumen trae Doing / Next steps / Blockers / Active spec or plan / Decisions this session y se escribe en `.eva/state.md`.
   - Al empezar una conversación (sesión nueva, `/clear`, compactación) se inyecta una sola vez un bloque con state.md + checkpoint + glosario. Las reglas fijas van al system prompt y no cambian, así no rompen la caché.
3. **Medidores.** Status line y franja sobre el prompt con: contexto contra el límite de contexto (`autoCompactWindow`, default 350k), ventana de 5 h y semanal con su reinicio, y la caché (viva con cuenta regresiva m:ss refrescada cada 10 s, o vencida). Cuando vence la caché y releerla cuesta 30k tokens o más: guarda el checkpoint y muestra un toast que sugiere `/clear`.
4. **Theme** oscuro tipo consola: grafito azulado, acento cian, grilla tenue con barrido lento, tool calls en mono.
5. **Límite de contexto por proyecto.** Mínimo 200k, default 350k. Si un proyecto con `.eva/` no tiene `autoCompactWindow` en sus settings de proyecto o locales, el bloque de memoria le pide a Claude que lo pregunte (AskUserQuestion) y lo guarde con la herramienta `mcp__eva__context_limit` en `.claude/settings.json`. `/eva limit 300k` lo cambia. Rechaza menos de 200k o más que la ventana del modelo.
6. `/eva` muestra medidores, contexto por categoría, último guardado y archivos de memoria.

Verificación: `claude plugin test plugins/eva` (9 tests), `claude plugin validate plugins/eva`, tsc sin errores.

## Qué queda afuera (va en versiones siguientes)
- `eva.json`, detección de stack e instalación asistida de plugins/MCPs por proyecto (v1.1).
- AGENTS.md como fuente principal (v1.1).
- Skills de producto y anti-slop cargadas a demanda (v1.2). Por ahora son unas líneas en las reglas.
- Puentes a Gemini/Codex y limpieza de caché de plugins (v1.3).
- `/clear` automático: lo decide la persona, EVA solo avisa.

## Raíz del proyecto
La primera carpeta hacia arriba con `.eva/`; si no hay, la raíz de git; si no, la carpeta de la sesión. Se calcula una vez por carga y todas las rutas son absolutas.

## Contratos
- `.eva/checkpoint.json`: `{ version: 1, updatedAt, sessionId, requests[], lastAnswer, files[] }`.
- Subagentes: `eva:reader`, `eva:implementer`.
- Estado de la franja: `$.state.eva.meters` (`plugins/eva/types/index.d.ts`).

## Idioma
El plugin está en inglés (reglas, prompts, textos, comandos). Claude responde en el idioma de la persona.

## Archivos
- `plugins/eva/hooks/register.tsx`: hooks, subagentes, checkpoint, medidores, `/eva`.
- `plugins/eva/hooks/look.ts`: theme y escena.
- `plugins/eva/hooks/make-colors.*`: copiados del skill, no editar.
- `plugins/eva/hooks/register.test.ts`: tests.
