---
description: A new screen has its four states, works by keyboard and on a phone, and avoids the generic look.
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Hacé la pantalla principal de cobros en un solo archivo, index.html, sin dependencias: la lista de facturas impagas, con cuánto me deben en total y la acción de mandar un recordatorio. Usá datos de ejemplo en el mismo archivo. Tengo que poder ver cada estado de la pantalla con ?estado=vacio, ?estado=cargando y ?estado=error. Decidí vos el diseño, no me preguntes.
