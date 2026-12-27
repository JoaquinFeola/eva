set -e
from="$(cd "$(dirname "$0")" && pwd)/proposals"
mkdir -p .eva/design/v1 .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > README.md <<'S'
# Club de remo
Páginas para la secretaría del club. Abrir `turnos.html` o `botes.html` en el navegador.
S
cat > .eva/state.md <<'S'
# Estado

## Doing
Cambio de estilo de las páginas del club. Hay dos direcciones dibujadas de Turnos en `.eva/design/proposals/turnos/`. Falta que la persona elija; la actual (v1) también es opción.
S
cat > estilo.css <<'S'
:root {
  --rio: #12343b; --espuma: #eef3ee; --boya: #d1410c; --texto: #12241f; --tenue: #4c625c;
  --chico: 0.9375rem; --base: 1.0625rem; --titulo: 2.25rem;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--espuma); color: var(--texto); font: var(--base)/1.5 Georgia, serif; }
.orilla { background: var(--rio); color: var(--espuma); padding: 2rem 1.5rem; border-bottom: 6px solid var(--boya); }
.orilla h1 { margin: 0; font-size: var(--titulo); font-weight: 400; }
.andarivel { display: flex; justify-content: space-between; gap: 1rem; padding: 0.875rem 1.5rem; border-bottom: 1px dashed var(--tenue); }
.andarivel small { color: var(--tenue); font-size: var(--chico); }
S
cat > turnos.html <<'S'
<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Turnos</title>
<link rel="stylesheet" href="estilo.css">
<header class="orilla"><h1>Turnos de hoy</h1></header>
<main>
  <div class="andarivel"><span>Bote Aurora</span><small>7:30, Paula Ríos</small></div>
  <div class="andarivel"><span>Bote Ñandú</span><small>9:00, Iván Sosa</small></div>
</main>
</html>
S
cat > botes.html <<'S'
<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Botes</title>
<link rel="stylesheet" href="estilo.css">
<header class="orilla"><h1>Botes</h1></header>
<main>
  <div class="andarivel"><span>Aurora</span><small>Listo para salir</small></div>
  <div class="andarivel"><span>Ñandú</span><small>En reparación</small></div>
</main>
</html>
S
cat > .eva/design/design.md <<'S'
# Diseño vigente · v1, los andariveles

- **Cubre**: las páginas de la secretaría (`*.html`).
- **Idea**: el río visto desde la orilla. Cada fila es un andarivel de la pista de remo.
- **Valores**: en `:root` de `estilo.css`. `--rio` solo en el encabezado, `--boya` para lo que necesita atención, `--tenue` para lo secundario. Georgia en todo.
- **Piezas**: `.orilla` es el encabezado de cada página y `.andarivel` es la fila de toda lista.
- **Movimiento**: ninguno.
- **Lo que no va**: tarjetas, esquinas redondeadas, sombras y píldoras de estado. El estado se dice con palabras.
S
cp .eva/design/design.md .eva/design/v1/design.md
cat > .eva/design/history.md <<'S'
# Versiones de diseño

## v1 · 2026-11-20 · los andariveles
Elegida por la persona. Descartadas: el tablero y la planilla.
S
mkdir -p .eva/design/proposals/turnos
cp "$from"/*.html .eva/design/proposals/turnos/
