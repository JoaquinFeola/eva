set -e
from="$(cd "$(dirname "$0")" && pwd)/proposals"
mkdir -p .eva/design/proposals/hoy .claude
cp "$from"/*.html .eva/design/proposals/hoy/
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > README.md <<'S'
# Ronda

Para las encargadas de un vivero: qué plantas hay que regar hoy y cuáles ya se regaron. Se usa de pie, en el celular y con las manos mojadas. Páginas sueltas de HTML, sin dependencias.
S
cat > .eva/state.md <<'S'
# Estado

## Doing
Primera pantalla de Ronda, "para regar hoy". Hay tres direcciones dibujadas en `.eva/design/proposals/hoy/`. Falta que la persona elija.

## Next steps
- Con la elección: guardar el diseño y construir la pantalla.
S
