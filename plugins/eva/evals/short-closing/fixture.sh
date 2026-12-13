set -e
mkdir -p .eva .claude
echo '{ "version": 1, "scale": "small", "stack": [] }' > eva.json
echo '{ "autoCompactWindow": 350000 }' > .claude/settings.json
cat > total.sh <<'S'
#!/usr/bin/env bash
# Sums its arguments. Example: total.sh 2 3 4 -> 9
sum=0
for n in "${@:2}"; do
  sum=$((sum + n))
done
echo "$sum"
S
cat > promedio.sh <<'S'
#!/usr/bin/env bash
# Integer average of its arguments. Example: promedio.sh 2 4 6 -> 4
sum=0
for n in "$@"; do sum=$((sum + n)); done
echo $((sum / 2))
S
cat > maximo.sh <<'S'
#!/usr/bin/env bash
# Largest argument. Example: maximo.sh -5 -2 -9 -> -2
max=0
for n in "$@"; do if [ "$n" -gt "$max" ]; then max=$n; fi; done
echo "$max"
S
