# Decisiones

Formato: fecha · decisión · quién (usuario / Claude / acordado) · por qué

- 2026-12-10 · Plugins apagados en global; cada proyecto activa los suyos · usuario · no gastar tokens en lo que no se usa
- 2026-12-10 · Conectores de claude.ai desactivados en global (`disableClaudeAiConnectors`) · usuario · sus instrucciones pesan en cada sesión
- 2026-12-10 · Hooks de Roblox movidos al proyecto roblox · usuario · corrían en todos los proyectos
- 2026-12-10 · Compactar a 200k (`autoCompactWindow`) · usuario · uso razonable de contexto
- 2026-12-10 · Sin traductor al inglés en el medio · Claude · llamada extra, demora y pérdida de matices a cambio de pocos tokens
- 2026-12-10 · Respuestas breves + reglas anti AI slop en el system prompt vía mod EVA · acordado · la salida es lo más caro y se relee cada turno
- 2026-12-10 · Memoria del proyecto en `.eva/` (state, decisions, glossary) · acordado · sobrevive a la compactación y es versionable
- 2026-12-10 · El theme queda para el final · usuario · no es lo principal
- 2026-12-11 · El orquestador es la conversación principal en Opus: entiende, decide, escribe specs y revisa; delega en `eva:implementer` (Sonnet) y `eva:reader` (Haiku) · usuario · el modelo caro piensa y el barato ejecuta
- 2026-12-11 · Se descarta `opusplan` como base · Claude · el usuario quiere Opus como orquestador y el bug de opusplan con subagentes deja de importar si cada subagente fija su modelo
- 2026-12-11 · Punto de guardado automático en `.eva/checkpoint.json` (gitignoreado) en cada mensaje, fin de turno, compactación y cierre · usuario · que `/clear` o un apagón no pierdan el estado
- 2026-12-11 · La memoria se inyecta una vez por conversación (`prompt.context`) y las reglas fijas en el system prompt · Claude · cambiar el system prompt en cada turno rompería la caché
- 2026-12-11 · Medidores de contexto, 5 h, semana y caché en status line y franja; aviso al vencer la caché · usuario · saber cuándo conviene `/clear`
- 2026-12-11 · Se mantiene `.eva/` para la memoria (no `docs/`) y las specs van en `.eva/specs/` · acordado · ya estaba decidido y el mod lee una sola carpeta
- 2026-12-11 · `eva.json`, detección de stack e instalación asistida quedan para v1.1 · Claude · primero estabilizar y usar en un proyecto real
- 2026-12-11 · Theme oscuro tipo consola (grafito, acento cian, grilla) · usuario · diseño tecnológico
- 2026-12-11 · Límite de contexto (`autoCompactWindow`) por proyecto: mínimo 200k, default 350k. Al arrancar un proyecto con `.eva/` sin límite elegido, Claude pregunta y lo guarda en `.claude/settings.json` (se sube a git); se cambia con `/eva limit 300k` · usuario · cada proyecto decide cuánto contexto paga por mensaje
- 2026-12-11 · Default global `autoCompactWindow` 350000 (antes 200000) · usuario · el default pedido para proyectos que no eligieron
- 2026-12-11 · El plugin va en inglés: reglas, prompts de subagentes, textos, comandos (`/eva limit 300k`), herramienta (`mcp__eva__context_limit`) y secciones de state.md (Doing / Next steps / Blockers). Claude le responde a cada persona en su idioma · usuario · plugin publicable y reglas más baratas en tokens
- 2026-12-11 · EVA ubica la raíz del proyecto una vez por carga (la primera carpeta hacia arriba con `.eva/`, si no la raíz de git, si no la carpeta de la sesión) y usa rutas absolutas · Claude · si la sesión cambiaba de carpeta, el checkpoint se escribía en otro lado (pasó en `plugins/eva`)
- 2026-12-11 · `eva.json` guarda solo escala y stack; plugins en `.claude/settings.json` (`enabledPlugins`) y MCPs en `.mcp.json`, nativos · Claude · responde la pregunta abierta del PDF sin duplicar lo que Claude Code ya lee
- 2026-12-11 · Estado local de instalación en `.eva/local.json` (gitignoreado): instalados y rechazados, para no volver a preguntar · Claude · separa lo del proyecto de lo de esta máquina
- 2026-12-11 · Una sola pregunta de setup por proyecto (escala, límite, plugins) y la herramienta `mcp__eva__project_setup` instala con `--scope project`; reemplaza a `context_limit` · Claude · menos interrupciones y nada global
- 2026-12-11 · En una carpeta que no es proyecto (sin `.eva/`, `.git` ni marcadores de stack) EVA no escribe nada · Claude · "Claude queda vacío en cualquier carpeta"
- 2026-12-11 · Primera implementación delegada a `eva:implementer` (Sonnet) con spec escrita por el orquestador · acordado · probar el flujo orquestador → implementador
- 2026-12-11 · Monorepos: se leen solo los `workspaces` de package.json, un nivel y hasta 20 miembros (sin pnpm-workspace.yaml) · Claude · cubre el caso común sin recorrer el disco
- 2026-12-11 · v1.2: "MCPs sueltos" solo para stacks sin plugin (Dart para Flutter); los servicios (Neon, Sentry, Auth0, etc.) se cubren con plugins oficiales detectados por dependencias · Claude · casi todo MCP útil ya existe como plugin en el marketplace oficial
- 2026-12-11 · Proyecto nuevo: aviso corto en carpetas que no son proyecto + herramienta `project_start` (visión, stack declarado, escala, límite); no escribe nada hasta que el usuario lo pide · Claude · cumple "Claude queda vacío en cualquier carpeta"
- 2026-12-11 · Un repo con solo `.git` y nada visible no es proyecto: recibe el aviso de proyecto nuevo · Claude · `git init` es el primer paso de un proyecto nuevo, no uno existente
- 2026-12-11 · Limpieza de plugins: EVA solo quita registros de proyectos borrados con `claude plugin uninstall`; los archivos de la caché los borra Claude Code (`.orphaned_at`) · Claude · no tocar el formato interno de la caché
- 2026-12-11 · Reglas de calidad en skills a demanda (`eva:product`, `eva:design`, `eva:copy`); en cada mensaje solo una línea que dice cuándo cargarlas · Claude · las reglas cuestan contexto en cada mensaje
- 2026-12-11 · Puente de imágenes con Codex y Gemini a la vez, orden configurable en `eva.json`; Gemini por REST sin CLI · usuario (los dos) / Claude (REST) · Gemini CLI no genera imágenes y no está instalado
- 2026-12-11 · Ni Codex ni Gemini por ahora: ninguno genera imágenes gratis por API/CLI; el adaptador Gemini queda actualizado (Nano Banana 3, Interactions API) · usuario · costo
- 2026-12-11 · Cloudflare Workers AI como proveedor de imágenes, primero en el orden por defecto · usuario · es la única opción gratis diaria verificada
- 2026-12-11 · Cloudflare sin copiar tokens: login con Wrangler en el navegador, solo scopes account:read user:read ai:write · usuario · no quería pegar credenciales
- 2026-12-11 · Regla de EVA: el último mensaje de un turno tiene como mucho 4 líneas · usuario · los cierres eran largos
- 2026-12-11 · Cada imagen de Cloudflare informa su consumo y el acumulado del día sobre el plan gratis · usuario · controlar el gasto
- 2026-12-11 · Releases automáticas: un archivo `changelog/<version>.md` por versión con frontmatter; en cada push a main se crea `v<version>` si no existe; solo la versión actual, el historial queda en la carpeta · Claude · la landing de docs leerá la misma carpeta
- 2026-12-12 · EVA pregunta en cada pedido con qué generar la imagen (proveedores listos o Claude), sin recordar la elección · usuario · quiere elegir cada vez, también que lo haga Claude
- 2026-12-12 · Sin fallback automático entre proveedores y `generate_image` permitido fuera de un proyecto · Claude · cambiar solo contradice la elección, y el rechazo llevó a Claude a usar Codex por fuera de EVA
- 2026-12-12 · Todo proyecto tiene un README completo y EVA lo mantiene al día con cada cambio · usuario · es lo que no se puede obviar para quien desarrolla
- 2026-12-12 · Evals en `plugins/eva/evals`, sin Bash y a mano (no en CI) · Claude · en Windows no hay sandbox para la terminal y cada corrida gasta límite
- 2026-12-12 · Comparaciones con y sin EVA guardadas por versión en `benchmarks/<version>.json` y resumidas en el changelog · usuario (guardarlas por versión) / Claude (formato) · mostrar la mejora de cada versión en la landing
- 2026-12-14 · Delegar solo la escritura grande y ya definida; auditorías y listas completas las hace el modelo principal · Claude · medido: ahorra Opus al escribir, y Haiku trajo errores en la auditoría
- 2026-12-14 · EVA escribe tests del comportamiento nuevo aunque no se pidan, aunque cueste más · usuario · el código queda probado
- 2026-12-14 · References en `eva:design` (look, pantallas, estados), de lectura obligatoria al crear una pantalla · usuario (pedirlas) / Claude (contenido) · como lectura opcional Claude no las abría
- 2026-12-14 · El workflow corre los tests antes de publicar, con Claude Code fijo en 2.1.346 · usuario (sumarlos) / Claude (versión fija) · que una versión nueva de Claude Code no rompa un release por sorpresa
- 2026-12-14 · Landing estática sin dependencias en GitHub Pages, generada desde README, changelog y benchmarks, estilo consola igual al theme · Claude · identidad coherente y cero mantenimiento
2026-12-16 · reference de generate_image solo Codex y Gemini · Claude · FLUX schnell es solo texto a imagen
2026-12-25 · eje de la 2.0: EVA verifica sola lo que construye, después de cerrar la 1.11 · agreed · cambia cómo trabaja EVA, justifica una versión mayor
2026-12-25 · sitio con estilo nuevo (resaltador amarillo sobre blanco) en lugar de la consola · usuario (estilo nuevo) / Claude (dirección) · la anterior le parecía fea; el amarillo marca lo que EVA recuerda
2026-12-25 · sitio, README y changelog en inglés y español neutro, con textos en site/i18n.mjs · usuario (idiomas) / Claude (cómo) · sin dependencias
2026-12-25 · en Windows, Codex corre con `windows.sandbox=unelevated` solo en la llamada de la imagen · usuario · sin él queda en solo lectura y no guarda; puede pisar un `elevated` propio
2026-12-25 · la verificación usa el navegador instalado, manejado con Node; la app la levanta Claude con sus permisos · Claude · sin dependencias y sin saltear el permiso de Bash
2026-12-25 · la verificación de pantalla se pregunta una vez por pedido, antes de empezar; no corre sola · usuario (preguntar) / Claude (cuándo) · control en cada tarea
2026-12-25 · comandos pesados de a uno, nunca en paralelo, en las reglas de EVA; la verificación de pantalla abre 2 pestañas, sin placa de video y con 1 GB libre como mínimo · usuario (que no pase en ninguna PC) / Claude (cómo) · el equipo se reinició con una falla de la placa de video mientras corrían los tests de navegador
2026-12-25 · EVA reconoce la pregunta de verificación por el encabezado `EVA check` y el sí por la primera opción; un mensaje enviado mientras Claude trabaja es parte del mismo pedido · Claude · funciona en cualquier idioma y no depende de lo que diga el modelo
2026-12-25 · el estilo de cada proyecto lo elige la persona entre direcciones de diseño dibujadas, y queda guardado por versión en `.eva/design/` · usuario (elegir, guardar) / Claude (cómo) · las pantallas salen correctas pero no lindas, y el estilo se perdía entre sesiones
2026-12-25 · landing con el estilo "la noche" (propuesta 2) en todo el sitio; tipografías Young Serif y Figtree servidas desde `site/assets/` · usuario (estilo, descarga) / Claude (cómo) · elegida entre tres direcciones dibujadas; el visitante no se conecta a Google
2026-12-25 · la portada se anima con el scroll (luna, casa, colinas, sol) solo con CSS; sin soporte o con movimiento reducido queda quieta en su posición final · usuario (parallax) / Claude (cómo) · sin dependencias y liviano
2026-12-25 · parallax con escena fija y seis capas, tomando como referencia el sitio de Firewatch · usuario (pidió ejemplos y más efecto) / Claude (cuál) · mover un poco las capas no se notaba
2026-12-25 · el tema de EVA en la app pasa de consola gris con cian a la noche del sitio · usuario (cambiarlo) / Claude (cómo) · no combinaban
2026-12-25 · 2.1: 3 direcciones dibujadas al empezar un proyecto y 2 en un cambio de estilo; la sesión solo recibe el aviso de que hay un diseño guardado y lo lee al tocar una pantalla · Claude · en un cambio la actual ya es opción; sin costo donde no hay interfaz
2026-12-25 · un diseño escrito o elegido por Claude queda como propuesta (`Status: proposed`) hasta que la persona lo aprueba; recién ahí se guarda la versión · Claude · el silencio no es un sí
2026-12-25 · la dirección de diseño se elige respondiendo a un mensaje con enlaces, no en una lista de opciones · Claude · primero hay que abrir los dibujos, y se puede mezclar o escribir otra cosa
2026-12-25 · antes de mostrar un dibujo o una pantalla, Claude nombra sus tres puntos más flojos contra `craft.md` y los corrige; sin captura lo hace leyendo el código y no dice que la vio · Claude · tiende a aprobar lo que hizo
2026-12-25 · la pregunta `EVA check` incluye los dibujos de las direcciones de diseño; por la pantalla se pregunta de nuevo después de elegir · usuario (que pregunte) / Claude (dos preguntas) · leyendo el código no se ven superposiciones ni dibujos pobres
2026-12-25 · todo cambio visual se muestra con el antes y el después en la misma imagen, también en EVA · usuario · separados no se comparan
2026-12-25 · sacar la 2.0 completa ahora, sin la prueba en una sesión real ni la medición · usuario · quiere EVA y su landing en internet
2026-12-25 · la landing va a Cloudflare en eva.altamaquina.com, con wrangler desde GitHub Actions; GitHub Pages sigue para los enlaces viejos · usuario (Cloudflare, dominio) / Claude (Pages) · altamaquina.eva.com no se puede: eva.com es de otra persona
2026-12-26 · el nombre EVA viene del personaje de WALL·E, la ayudante que guarda algo valioso y no lo suelta; el logo toma esa actitud y el brote, sin copiar al personaje, que es de Pixar · usuario (origen) / Claude (límite) · los logos sin una idea detrás no tenían personalidad
2026-12-26 · EVA es un ovillo con moño: favicon con la cara contenta, pie con el ovillo y el nombre, personaje en la página y en Claude Code · usuario (elegirlo, arrastrarla, estados) / Claude (hilo que la trae, gestos) · necesitaba personalidad propia
2026-12-26 · el encabezado del sitio queda fijo; en celular solo la fila de enlaces · usuario (se perdía) / Claude (cómo) · dos filas ocupan mucho
2026-12-26 · EVA tiene voz (Selena en español) y el sitio una presentación en la primera visita · usuario (pedirlo, la voz) / Claude (habla solo si la tocan, se puede silenciar, Luna en inglés) · los navegadores no dejan sonar antes de un toque, y un sonido solo molesta
2026-12-26 · en celular EVA descansa entera, a 6 px del borde · usuario · quedaba muy escondida
2026-12-27 · al empezar un proyecto de JavaScript o TypeScript se elige el package manager; si ya hay lockfile o `packageManager`, se usa ese sin preguntar · usuario (pedirlo) / Claude (pnpm recomendado, `project_start` lo exige) · sin eso Claude usaba npm sin avisar
2026-12-27 · los estándares de diseño suman la app completa (`references/app.md`), y la verificación mide contraste, letra chica, zoom de iPhone y cuántos valores distintos se usan · usuario (mejorarlos) / Claude (cómo) · lo que se mide no depende de que Claude se acuerde
2026-12-27 · la web agrupa las versiones por major: la más nueva abierta, las anteriores plegadas · usuario · la lista era muy larga
2026-12-27 · antes de publicar la 2.1.0 se prueba el diseño con POS, stock, veterinaria y landing, tres estilos cada una · usuario · quiere ver el nivel antes
2026-12-27 · la verificación espera a que termine una animación y avisa cuando un texto se sale de su caja · Claude · las 12 pruebas mostraron que se le escapaban
2026-12-27 · se publica la 2.1.0 con los 12 diseños de prueba aprobados · usuario · le gustaron
2026-12-27 · el sitio usa seis tamaños de letra (16, 18, 22, 32, 56 y 92 en compu) · usuario (ordenarla) / Claude (la escala) · tenía 15, varios casi iguales
