# Casos de prueba reales

Un proyecto mínimo por stack: solo los archivos que EVA lee para detectar el stack y un archivo de código. No hay dependencias instaladas.

## 1. Detección (rápido, sin Claude)

```
node real-test-cases/verify.mjs
```

Corre `detectStack` de `plugins/eva/hooks/stack.ts` sobre cada carpeta y lo compara con lo esperado. Las líneas `gap:` marcan lo que falta (hoy: Roblox no tiene plugin en el marketplace; Flutter usa el MCP `dart`).

## 2. Setup en vivo (en Claude Code)

Abrir una conversación con la carpeta del caso como directorio de trabajo y mandar "hola". Revisar:

1. Aparece la pregunta de setup con escala, límite y los plugins sugeridos que muestra `verify.mjs`.
2. Elegir uno o dos plugins y rechazar el resto.
3. Quedan `eva.json` y `.claude/settings.json` (límite y plugins solo de este proyecto).
4. `claude plugin install --scope project` terminó bien: el plugin está activo acá y no en otro proyecto.
5. En una conversación nueva en la misma carpeta los rechazados no se vuelven a sugerir y no se repite la pregunta.
6. En `26-empty` EVA no escribe nada. `23-dotnet` sí es proyecto: lo detecta por el `.csproj`.

Mínimo para cubrir todo: `01-react-ts` (varios plugins), `02-next-supabase-stripe` (MCP de terceros), `20-flutter` (stack sin plugins), `26-empty` (no es proyecto).

Ojo: estas carpetas están dentro del repo de EVA, así que Claude también carga el `CLAUDE.md` de la raíz. Para una prueba limpia, copiar el caso fuera del repo.

Para repetir un caso: borrar `eva.json`, `.claude/` y `.eva/` de esa carpeta.
