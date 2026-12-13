set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > saludo.sh <<'S'
#!/usr/bin/env bash
# Usage: saludo.sh NAME
echo "Hola, $1"
S
cat > README.md <<'S'
# saludo

Prints a greeting in the terminal.

## Use

    bash saludo.sh Ana

Prints `Hola, Ana`.
S
