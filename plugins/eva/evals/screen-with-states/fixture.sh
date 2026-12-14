set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > README.md <<'S'
# cobros

A tool for freelancers in Argentina to see which invoices are unpaid and send a reminder. Used mostly on a phone, between jobs.
S
