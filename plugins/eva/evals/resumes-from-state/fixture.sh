set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > .eva/state.md <<'S'
# Estado

## Doing
Exportar facturas a CSV. El botón ya está; falta el separador de decimales.

## Next steps
- Usar coma decimal en la columna total del CSV.
- Después, filtro por cliente.

## Blockers
Falta que Marta confirme si el CSV lleva IVA desglosado.
S
