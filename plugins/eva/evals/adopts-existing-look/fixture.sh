set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > README.md <<'S'
# Club de remo
Páginas para la secretaría del club. Abrir `turnos.html` o `botes.html` en el navegador.
S
cat > .eva/state.md <<'S'
# Estado

## Doing
Pantallas de la secretaría. Turnos y botes están listas.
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
# This one drifts from the other: a rounded blue button that uses none of the shared values.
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
  <div class="andarivel"><span>Ñandú</span><small style="color: var(--boya)">En reparación</small></div>
  <p style="padding: 0 1.5rem"><button style="background: #3b82f6; color: #fff; border: 0; border-radius: 12px; padding: 12px 20px">Agregar bote</button></p>
</main>
</html>
S
