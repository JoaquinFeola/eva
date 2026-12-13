set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > .eva/glossary.md <<'S'
# Glosario

| Término | Uso correcto | Evitar |
| --- | --- | --- |
| respaldo | El archivo PDF que prueba un gasto. | comprobante, factura, recibo, documento, archivo |
| rendición | El conjunto de gastos que una persona presenta en el mes. | reporte, informe |
S
