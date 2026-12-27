set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > README.md <<'S'
# Ronda

Para las encargadas de un vivero: qué plantas hay que regar hoy y cuáles ya se regaron. Se usa de pie, en el celular y con las manos mojadas. Páginas sueltas de HTML, sin dependencias.
S
