# State · 2026-12-25

## Doing
2.0 en curso (`.eva/specs/eva-2.0.md`), rama `check-screen`, sin commitear. Se agregaron límites de carga después del apagado del equipo.

## Apagado del 2026-12-25
- Windows guardó una falla de la placa de video (141) y otra (1b8) a las 11:22, con los tests de navegador en paralelo; el equipo reinició a las 11:25. No hay registro de falta de RAM.
- Ya pasaba antes: la misma falla 141 está el 4, 11 y 13 de octubre, y hay otros 11 reinicios no limpios desde el 9 de octubre. Los tests fueron el disparador probable, sin prueba directa.
- La cuenta bloqueada no tiene causa confirmada: el registro de seguridad no devolvió eventos.

## Next steps
- Los 36 tests del motor pasan en Windows con los límites nuevos, de a uno (66 s, 2026-12-25). Falta Linux.
- Commit de la etapa 2 y PR.
- Etapa 3: la pregunta antes de empezar, el aviso y la skill `design`.
- Cambiaron las reglas: correr evals y benchmarks antes de publicar.
- Gemini con referencia sin probar: no hay `GEMINI_API_KEY` en este equipo.

## Blockers
Ninguno.
