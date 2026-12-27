# State · 2026-12-27

## Doing
El arreglo que deja a EVA entera en el celular está publicado en eva.altamaquina.com (PR 5). La 2.1 de diseño y el personaje en Claude Code siguen sin commitear en `check-screen`.

## Next steps
- Ver el personaje dentro de Claude Code en una sesión nueva.
- Traer `main` a `check-screen` y commitear la 2.1 y el personaje para la próxima versión del plugin, cuando el usuario lo diga.
- 2.1: sesión real y etapa 4, medición a ciegas. De la 2.0 quedan la prueba real, la medición, y Firefox y Safari.
- Borrar la copia de trabajo y las ramas ya mergeadas.

## Blockers
Ninguno.

## Active spec or plan
`.eva/specs/eva-2.1-design.md` (etapas 0 a 3 hechas, falta sesión real y la 4); `.eva/specs/eva-2.0.md` (publicada sin prueba real ni medición).

## Decisions this session
- La landing va en eva.altamaquina.com, con wrangler desde GitHub Actions · usuario · eva.com es de otra persona
- Sacar la 2.0 sin prueba real ni medición · usuario · quería EVA y su landing en internet
- El token de Cloudflare lo crea y lo carga el usuario · Claude · es una clave de acceso
- EVA es un ovillo con moño que guarda el hilo de tu trabajo · usuario (elegirlo) / Claude (idea) · los logos sin una idea no tenían personalidad
- Tomar la actitud del personaje de WALL·E sin copiarlo · Claude · es de Pixar
- Al soltarla, el hilo la lleva al costado más cercano · usuario (costados) / Claude (hilo) · nunca queda en el medio
- Navbar fijo; en celular solo la fila de enlaces · usuario (se perdía) / Claude (cómo) · dos filas ocupan mucho
- Voz Selena en español y Luna en inglés, solo cuando la tocan, con globo y silencio · usuario (Selena) / Claude (resto) · un sonido solo molesta y el navegador lo bloquea
- Presentación de 2,5 segundos, una vez por visita · usuario (pedirla) / Claude (cómo) · no demorar a quien vuelve
- Publicar solo el sitio; el personaje en Claude Code sale con la próxima versión del plugin · Claude · no cambiar el plugin sin subir la versión
- En celular EVA descansa entera, a 6 px del borde · usuario · quedaba muy escondida
