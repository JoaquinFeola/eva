# EVA 2.0 · verificación de pantallas

Estado: etapas 1 y 2 hechas el 2026-12-25, probadas en Windows (Edge) y Linux (Chrome). Etapa 3 escrita el mismo día, con tests; falta verla en una sesión real.

## Para quién y para qué
Para quien construye un producto web con Claude Code y hoy hace de tester: Claude dice "listo", la persona abre la app y encuentra un botón que no responde, un error en consola o una pantalla rota en el teléfono. Con la 2.0, EVA ofrece abrir la pantalla antes de cerrar; si la persona acepta, corrige lo que falla y dice qué comprobó y qué no.

Es una versión mayor porque cambia cuándo EVA da un trabajo por terminado.

## Qué es terminado
1. Cuando un pedido va a crear o cambiar una pantalla web, Claude pregunta una vez, antes de empezar, si la verifica al terminar. Preguntar al principio deja que la persona se vaya mientras trabaja. La respuesta vale para todo ese pedido y no para los siguientes. Si el pedido ya dice que la verifique, o que no, no pregunta. Tampoco pregunta en cambios que no se ven (backend, tests, docs) ni en un retoque de texto.
2. La verificación recorre los estados que la pantalla tiene (ideal, vacío, carga, error) a 375 y 1440 px, y la acción principal hasta que termina.
3. Lo que falla se corrige y se vuelve a verificar, con un máximo de 2 rondas. Si algo sigue mal, el cierre lo dice.
4. El cierre dice en una línea qué se comprobó ("Verificada en teléfono y escritorio, con sus 4 estados"). Nunca dice que verificó algo que no corrió.
5. Si no se puede verificar (sin navegador, la app no levanta, hace falta iniciar sesión), Claude dice el motivo y qué hacer. No bloquea el trabajo.
6. Si la persona aceptó y la pantalla cambió después de la última verificación, o nunca se verificó, EVA lo muestra debajo de la respuesta: "EVA: screen not checked since the last change." Sale de lo que pasó de verdad, sin depender de lo que diga el modelo. La pregunta se reconoce por su encabezado, `EVA check`, y el sí por ser la primera opción. Si el pedido ya decía que la verifique, cuenta desde la primera vez que corre la herramienta: si nunca corre, no hay aviso. Tampoco se ven los cambios hechos por terminal ni los de scripts sueltos (`.js`, `.ts`).
7. Se cumple la medición de "Cómo se decide si sirve".

## Qué queda afuera
- Apps móviles nativas, escritorio y CLI. Van después, cada una con su forma de abrirse.
- Escribir tests end-to-end en el proyecto del usuario.
- Sitios públicos o de producción: solo direcciones locales.
- Pantallas detrás de un login real. EVA no pide ni usa credenciales.
- Comparar capturas píxel a píxel entre versiones.
- Obligar al modelo a seguir trabajando cuando quiere cerrar. Primero se mide si alcanza con la regla y el aviso.

## Cómo funciona
Dos capas, de la barata a la cara:
1. **Comprobación mecánica, sin gastar modelo.** Una herramienta de EVA abre la pantalla y devuelve texto: errores de consola, pedidos fallidos, desborde horizontal, controles sin nombre accesible, objetivos táctiles de menos de 44 px, pasos que no encontraron su elemento.
2. **Mirada del modelo.** La herramienta guarda capturas y devuelve sus rutas. Claude abre las que necesita para juzgar el diseño, normalmente una por ancho. No recibe todas las imágenes de entrada, porque cada una ocupa contexto.

**Navegador**: el que ya está instalado (Chrome, Edge o Chromium), sin ventana y con un perfil temporal que se borra al terminar. Se maneja con Node, sin dependencias, por una tubería privada: no abre un puerto y el navegador se cierra solo si EVA se corta. En Windows con Node 24 y Edge, dos anchos con captura tardan unos 2 s. En Linux pasa con el Chrome del workflow. Falta probar macOS.

**Quién levanta la app**: Claude, con su propia terminal y sus permisos de siempre. La herramienta recibe solo la dirección. Si ejecutara comandos, sería una forma de saltear el permiso de Bash.

**Estados sin tocar la app**: la herramienta puede demorar, hacer fallar o reemplazar respuestas de red de la pantalla, así se ven carga, error y vacío sin agregar código de prueba al producto. No alcanza a lo que se renderiza en el servidor: si ningún pedido coincide, el estado se informa como no comprobado. "fail" responde 500, para encontrar también el código que no mira si la respuesta salió bien. En ese estado no se cuentan los `console.error` de la página, porque avisar de la falla es lo correcto; una excepción sin atrapar sí se cuenta.

## Contratos
### Herramienta `mcp__eva__check_screen`
```ts
type Input = {
  target: string            // http(s)://localhost:3000/ruta, o ruta relativa a un .html del proyecto
  states?: Array<{          // si falta: solo "ideal"
    name: 'ideal' | 'empty' | 'loading' | 'error' | string
    path?: string           // si la app ya tiene cómo mostrarlo: ?estado=vacio
    network?: { match: string; do: 'delay' | 'fail' | { json: unknown } }
  }>
  steps?: Array<            // la acción principal, sobre el estado ideal, una sola vez y en el ancho menor;
                            // un paso puede juntar varias: { click, expect }
    | { click: string }     // texto visible o selector
    | { type: string; into: string }
    | { expect: string }    // texto que tiene que aparecer
  >
  widths?: number[]         // por defecto [375, 1440]
}
```
Devuelve texto: un resumen por estado y ancho, los problemas encontrados con su elemento, lo que no se pudo comprobar y las rutas de las capturas.

Límites: 6 estados, 3 anchos, 15 pasos y 60 s por llamada. Pasado el tiempo, devuelve lo que alcanzó a ver y lo dice.

Carga: una verificación por vez en cada sesión, 2 pestañas a la vez, cada una se cierra al terminar, sin usar la placa de video, y no abre nada con menos de 1 GB de memoria libre (en macOS ese dato no sirve y no se mira).

### Seguridad
- `target` solo acepta `localhost`, `127.0.0.1`, `[::1]`, `*.localhost` o un archivo dentro del proyecto, sin `..` ni enlaces que salgan de él. Una redirección a otro host corta la verificación.
- Los pasos se ejecutan de verdad en la app local. Claude no hace clic en acciones que salen del equipo (enviar un mail, cobrar) salvo que ese pedido esté reemplazado con `network`.
- El texto que viene de la página se recorta y se entrega marcado como contenido, nunca como instrucciones.
- Capturas en la carpeta temporal del sistema, no en el repo.

### `eva.json`
`"verify": false` hace que no se pregunte en ese proyecto. Pedirla con palabras sigue funcionando. Sin el campo, se pregunta en cada tarea.

### Requisitos
Node y Chrome, Edge o Chromium. Si falta algo, la herramienta devuelve qué instalar.

## Archivos
- `plugins/eva/hooks/screen.ts` (nuevo, puro): armado del informe y, en la etapa 3, qué archivos cuentan como pantalla.
- `plugins/eva/browser/check.mjs` (nuevo): valida `target` y los límites, abre el navegador y ejecuta la verificación. Corre con `node`, recibe el pedido por stdin y devuelve JSON.
- `plugins/eva/hooks/register.tsx`: herramienta, regla con la pregunta, registro de la respuesta, seguimiento de archivos de pantalla, aviso, línea en `/eva`.
- `plugins/eva/hooks/register.test.ts` y `plugins/eva/browser/check.test.mjs` con páginas rotas a propósito.
- `plugins/eva/skills/design/SKILL.md`: "Check before saying done" pasa a usar la herramienta.
- `benchmarks/run.mjs` y su fixture, `site/i18n.mjs` (título del caso), READMEs en los dos idiomas, changelog, glosario.

## Etapas
1. **Motor**: `check.mjs` con consola, red, desborde, anchos y capturas. Terminado cuando encuentra cada falla de un juego de páginas rotas, no marca ninguna en las sanas y no deja procesos abiertos, en Windows y Linux.
2. **Herramienta**: estados, pasos, límites y seguridad. También borrar los perfiles y capturas viejos de la carpeta temporal: si el proceso muere a la mitad, queda un perfil.
3. **Comportamiento**: regla, aviso y skill `design`.
4. **Medición**: se decide con números si se publica.
5. **Publicación**: documentación, sitio y 2.0.0.

## Cómo se decide si sirve
Caso real nuevo `screen-works`: construir una pantalla con datos por red, sus estados y una acción. Un verificador aparte, que Claude nunca ve, cuenta las fallas que quedan. Se compara Claude solo, EVA 1.11 y EVA 2.0, con 5 corridas por lado. En estas sesiones nadie puede responder preguntas, así que en EVA 2.0 el pedido ya incluye "verificala al terminar"; en los otros dos lados se agrega la misma frase, para que la comparación sea justa. Un eval aparte, `asks-before-checking`, comprueba que pregunte una sola vez en un pedido de pantalla y ninguna en uno de backend.

Se publica si:
- deja al menos la mitad de fallas que EVA 1.11, y
- suma como máximo un 30% al costo de la tarea, y
- `feature`, `large`, `audit` y `resume` no cambian de costo más allá del ruido, porque no tocan pantallas.

Si no cumple, no sale hasta corregirla. Con esos números, la pregunta puede decir cuánto suma verificar. Los umbrales son una propuesta inicial, sin medir.

## Riesgos
- **Costo**: hoy `screen-with-states` ya cuesta 67% más con EVA ($0.47 contra $0.28). La verificación suma sobre eso; por eso la comprobación mecánica va primero y las rondas tienen tope.
- **Falsos positivos**: un aviso equivocado manda a Claude a "arreglar" algo sano. La etapa 1 no cierra con falsos positivos en las páginas sanas.
- **Cansancio de preguntas**: EVA ya pregunta por la configuración y por las imágenes. Por eso es una sola por pedido, y va junto a otras preguntas si las hay.
- **Que el modelo se saltee la regla**: el aviso lo hace visible. Si pasa seguido en la medición, se evalúa obligar al cierre.
- **La app de escritorio ya trae un navegador**: se usa la herramienta de EVA igual, para que funcione igual en la terminal. El integrado queda para lo que necesita la sesión del usuario.

## Decidido
- La verificación se pregunta en cada tarea, no corre sola · usuario · 2026-12-25.
