# Mediciones

[English](README.md)

Claude con EVA contra Claude sin EVA, un archivo por versión: `benchmarks/<version>.json`. La tabla de cada versión también está en su changelog.

```bash
node benchmarks/run.mjs                        # todo, 3 corridas por lado
node benchmarks/run.mjs --runs 5 --only resume # un caso
node benchmarks/run.mjs --dry                  # ejecuta sin guardar
node benchmarks/run.mjs --keep                 # conserva lo que escribió Claude y dice dónde

# probar una instrucción en un lado antes de volverla regla
node benchmarks/run.mjs --dry --only large --side with --hint "Delegate to eva:implementer."
```

Llama al modelo muchas veces: una corrida completa puede agotar un límite de 5 horas, así que conviene usar `--only` con los casos que toca tu cambio. Un caso cortado por el límite no se guarda. El resultado se guarda con la versión de `plugin.json`; ejecutar un caso reemplaza solo ese caso.

## Casos

- **real**: sesiones completas de Claude Code en carpetas temporales, con tu propia configuración. La única diferencia entre los lados es EVA. `resume` trabaja en una sesión, la cierra y pregunta en otra cómo están las cosas. `feature` agrega una función que toca varios archivos y se puntúa con verificaciones que Claude nunca ve ([fixtures](fixtures)). `large` hace lo mismo con diez módulos y sus tests. `audit` pregunta cuáles de 72 handlers cambian datos sin verificar permisos.
- **eval**: los casos de [plugins/eva/evals](../plugins/eva/evals), en el entorno aislado de `claude plugin eval`.

## Campos

Cada caso tiene `description`, `kind`, `date`, `model`, la versión de Claude Code (`claude`) y la cantidad de corridas (`runs`). Para cada lado (`with`, `without`) guarda los promedios:

| Campo | Significado |
| --- | --- |
| `score` | De 0 a 1: parte de las verificaciones que pasaron. `scores` tiene un valor por corrida. |
| `costUsd` | Costo a precios de la API, con subagentes. Con una suscripción, léelo como la parte de tu límite que consume. |
| `turns` | Pasos que dio la conversación principal. |
| `seconds` | Tiempo hasta terminar, con subagentes desde la 1.8.0. |
| `setupCostUsd` | Solo en `resume`: costo de la primera sesión, que no está en `costUsd`. |

## Cómo leer los resultados

- Con 3 corridas, las diferencias chicas son ruido. Confía en las que se repiten en todas las corridas.
- Las evals verifican reglas que pone EVA, como usar el glosario del proyecto, así que dicen si EVA cumple sus propias reglas. La comparación justa entre los dos lados son los casos reales.
- En `feature`, EVA también escribe tests que el otro lado no escribe, y el puntaje no los cuenta.
- Compara versiones solo cuando `model` sea el mismo.
