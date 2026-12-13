set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > README.md <<'S'
# turnos

A booking page for a hair salon with two hairdressers. Clients pick a day and an hour. Plain HTML and a small Node server.
S
