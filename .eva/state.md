# State · 2026-12-25

## Doing
2.0 en curso (`.eva/specs/eva-2.0.md`). Etapas 2 y 3 en el PR 2, rama `check-screen`. No mergear hasta la 2.0.

## Apagado del 2026-12-25
- Windows guardó una falla de la placa de video (141) y otra (1b8) a las 11:22, con los tests de navegador en paralelo; el equipo reinició a las 11:25. No hay registro de falta de RAM.
- Ya pasaba antes: la misma falla 141 está el 4, 11 y 13 de octubre, y hay otros 11 reinicios no limpios desde el 9 de octubre. Los tests fueron el disparador probable, sin prueba directa.
- La cuenta bloqueada no tiene causa confirmada: el registro de seguridad no devolvió eventos.

## Next steps
- Los 36 tests del motor pasan en Windows con los límites nuevos, de a uno (66 s, 2026-12-25). También en Linux (PR 2).
- Etapa 3 escrita (pregunta, aviso bajo la respuesta, `verify: false`, skill `design`, README), con 89 tests del plugin en verde. Subida al PR 2. Falta verla en una sesión real.
- Etapa 4: medición con evals y benchmarks (gasta límite: preguntar antes).
- Cambiaron las reglas: correr evals y benchmarks antes de publicar.
- Gemini con referencia sin probar: no hay `GEMINI_API_KEY` en este equipo.

## Blockers
Ninguno.
