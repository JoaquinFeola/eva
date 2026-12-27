# Glosario

| Término | Uso correcto | Evitar |
| --- | --- | --- |
| EVA | El harness/mod propio de Claude Code. Siempre en mayúsculas. | Eva, eva (salvo en nombres técnicos: `eva`) |
| perfil | Conjunto de plugins, MCP y hooks que se activa en un proyecto. | preset, pack |
| mod | Plugin con hooks module (`register.tsx`) que cambia la interfaz o el comportamiento de Claude. | extensión, addon |
| compactar | Resumir la conversación al llegar al límite de contexto del proyecto. | comprimir, limpiar |
| orquestador | La conversación principal (Opus): decide, escribe specs, delega y revisa. | manager, coordinador |
| punto de guardado | `.eva/checkpoint.json`, lo que EVA guarda sola en cada turno. | snapshot, backup |
| medidores | Contexto, 5 h, semana y caché, en la franja y la status line. | métricas, stats |
| límite de contexto | Tokens a los que se compacta (`autoCompactWindow`): mínimo 200k, default 350k, lo elige cada proyecto. | umbral, tope |
| stack declarado | Stack que el usuario eligió al arrancar con `project_start`, guardado en `eva.json`; se suma al detectado. | stack elegido, stack manual |
| verificación de pantalla | Abrir una pantalla en un navegador, recorrer sus estados y la acción principal, y corregir lo que falla antes de cerrar (2.0). | testeo, QA, chequeo visual |
| dirección de diseño | Propuesta de estilo dibujada con una pantalla real del producto, para elegir antes de construir (2.1). | mockup, tema, variante |
| versión de diseño | Estado aprobado del diseño de un proyecto, guardado en `.eva/design/vN/` con capturas y motivo (2.1). | release, tema |
| el personaje | EVA dibujada como un ovillo con moño, en la página y en Claude Code. Cambia de gesto según el estado. | mascota, avatar, muñeco |
