# EVA 2.1 · diseño con dirección y memoria

Estado: en construcción (2026-12-25). Etapa 0 hecha con la landing de EVA; etapas 1 a 3 escritas y probadas con los evals `follows-saved-design`, `draws-before-building`, `builds-chosen-direction`, `adopts-existing-look`, `draws-style-change` y `applies-style-change`; falta una sesión real y la etapa 4. Pedido del usuario: que las aplicaciones sean realmente lindas y con estándares, que el diseño de cada versión quede guardado, y que EVA haga de intermediaria.

## Por qué hoy no alcanza
1. **EVA sabe qué evitar, pero no qué buscar.** La skill `design` prohíbe lo genérico y ordena bien la información. Eso da pantallas correctas y sobrias. Casi no habla de composición, imágenes, movimiento ni terminación.
2. **Claude elige solo y a ciegas.** Escribe dos direcciones de una línea, elige una y la persona ve el resultado cuando ya está todo construido.
3. **Nadie mira el resultado.** El único control de aspecto lee el código y busca defectos. Que no tenga defectos no quiere decir que sea linda.
4. **No queda guardado.** La dirección va en "la spec o una nota corta". La sesión siguiente la deduce del CSS, y cada pantalla se aleja un poco más.

## Para quién y para qué
Para quien construye un producto con Claude Code, tiene gusto propio y no es diseñador: reconoce lo que le gusta cuando lo ve, pero le cuesta pedirlo con palabras.

## Cómo trabaja EVA de intermediaria
Entre lo que la persona quiere y lo que Claude construye:
1. **Pregunta poco.** Una referencia si la hay (sitio, captura, marca) y qué debería sentir quien la usa. Si la persona no sabe, sigue igual.
2. **Muestra antes de construir.** Dos o tres direcciones dibujadas de verdad: la misma pantalla del producto, con sus datos, en estilos que difieren en estructura y no solo en color. Se elige mirando, y siempre hay una opción para escribir otra cosa. Se puede mezclar ("la 1 con la tipografía de la 3").
3. **Guarda lo elegido** como el diseño del proyecto, con el motivo y lo descartado.
4. **Construye con eso.** Toda pantalla nueva parte del diseño guardado. Si un pedido lo contradice, EVA lo dice y pregunta si es una excepción o un cambio de diseño.
5. **Mira y corrige.** Con las capturas de `check_screen`, Claude critica la pantalla contra los estándares y el diseño guardado, y corrige antes de mostrarla.
6. **Registra la versión** cuando la persona la aprueba.

Los pasos 1 a 3 corren una vez por proyecto, o cuando se pide un cambio de estilo. En pedidos chicos no aparece nada de esto.

## Dónde se guarda
```
.eva/design/
  design.md              el diseño vigente: dirección, valores, componentes, lo que no va
  history.md             una entrada por versión: fecha, qué cambió, por qué, quién lo decidió
  v1/  v2/  ...          capturas de teléfono y escritorio, y el design.md de ese momento
  proposals/<pantalla>/  las direcciones dibujadas, elegidas o no
```
- Va en git, así viaja con el proyecto y cualquiera ve cómo cambió.
- Una versión nueva se guarda cuando la persona aprueba un cambio de estilo, no en cada retoque.
- Se puede pedir "volvé a la v1" o "mostrame la v1 y la v2 juntas".
- `design.md` es la fuente de las decisiones; los valores viven en el código (tokens CSS, tema de Tailwind) y el archivo dice dónde. Así no hay dos listas que se desincronizan.
- Peso: hasta 4 capturas por versión, comprimidas.

## Los estándares
Una lista que se puede comprobar mirando la captura, en `references/craft.md`:
- **Jerarquía**: se entiende en 3 segundos qué es lo principal.
- **Composición**: alineaciones reales, ritmo de espacios, uso del ancho en escritorio y no una columna de teléfono estirada.
- **Tipografía**: una elección con carácter para el producto y saltos de tamaño claros.
- **Color**: paleta con intención, también en estados, bordes y fondos.
- **Imagen**: fotos, ilustración o gráficos cuando el producto los pide (`generate_image`, con su pregunta de siempre).
- **Movimiento**: respuesta a cada acción, corta y con sentido; respeta `prefers-reduced-motion`.
- **Terminación**: iconos de una sola familia, foco, hover, estados vacíos cuidados, textos largos.
- **Identidad**: si se cambia el nombre del producto por otro, la pantalla ya no encaja.

La prohibición de lo genérico sigue, como piso.

## Qué es terminado
1. En un proyecto sin diseño guardado, el primer pedido de una pantalla muestra direcciones dibujadas y espera la elección.
2. Después de elegir existen `design.md` y la v1. Una sesión nueva construye otra pantalla con el mismo diseño, sin volver a preguntar.
3. Un cambio de estilo aprobado crea la v2 y conserva la v1 entera.
4. En un proyecto que ya tiene pantallas, EVA escribe `design.md` a partir de lo que existe y pide confirmarlo; no rediseña sin que se lo pidan.
5. Cumple la medición de abajo.

## Cómo se sabe si es más lindo
El gusto no se mide con un test de código:
- **A ciegas**: 5 pedidos distintos, cada uno hecho con EVA 2.0 y con 2.1. La persona ve las capturas de a pares, sin saber cuál es cuál, y elige. Meta: 2.1 gana al menos 4 de 5.
- **Consistencia**: segunda pantalla en una sesión nueva. Se comprueba que use los mismos valores.
- **Costo**: se informa cuánto suma dibujar las direcciones y criticar las capturas. Tope a definir con la primera medición.

## Qué queda afuera
- Editor visual o panel propio para retocar el diseño.
- Copiar una marca o un sitio ajeno: la referencia da criterio, no se calca.
- Figma. Se puede sumar después, si hace falta.
- Apps nativas, hasta que `check_screen` las cubra.

## Etapas
0. Prueba a mano, sin tocar EVA: tres direcciones dibujadas de una pantalla. Si a la persona no le gusta ninguna, hay que cambiar los estándares antes de construir el resto.
1. Memoria: `.eva/design/`, versiones y lectura en cada pantalla.
2. Direcciones dibujadas y elección.
3. Estándares y crítica sobre la captura.
4. Medición a ciegas.

## Riesgos
- **Costo y espera**: dibujar tres direcciones gasta antes de construir. Por eso es una pantalla sola, una vez por proyecto.
- **Carga del equipo**: las capturas salen de `check_screen`, de a una por vez y sin placa de video.
- **Mirarse a sí mismo**: Claude tiende a aprobar lo que hizo. La crítica pide nombrar los tres puntos más flojos de la captura, no un sí o un no.
- **Depende de la 2.0**: sin `check_screen` no hay capturas.

## Lo que enseñó la prueba con la landing
- **Elegir mirando funciona**: tres direcciones dibujadas con textos reales alcanzaron para decidir en un mensaje.
- **El diseño cubre todo lo que se ve del producto.** El sitio cambió y el tema de la app quedó con el estilo viejo; lo notó el usuario. `design.md` dice qué superficies cubre, y un cambio de estilo las revisa todas.
- **Un pedido de efecto se tiene que notar.** El primer parallax era tan suave que no se veía. Ante un pedido así, buscar una referencia antes de escribir.
- **Los tamaños intermedios importan.** Un texto quedó tapado en pantallas anchas: mirar solo teléfono y escritorio no lo mostraba.

## Decidido
- La persona elige el estilo entre direcciones dibujadas; EVA no decide sola · usuario · 2026-12-25.
- 3 direcciones al empezar un proyecto y 2 en un cambio de estilo · Claude · 2026-12-25 · tres alcanzaron en la prueba, y en un cambio la actual ya es una opción.
- Va en la 2.1 y no en la 2.0 · usuario (seguir con la 2.1) / Claude (separarla) · 2026-12-25.
- La memoria del proyecto solo avisa que hay un diseño guardado; se lee al trabajar en una pantalla · Claude · 2026-12-25 · no suma costo a las sesiones sin interfaz.
- La elección se pide al cerrar el turno, con enlaces y una pregunta abierta, sin lista de opciones · Claude · 2026-12-25 · hay que abrir los dibujos antes de responder, y así se puede mezclar o escribir otra cosa.
- EVA pregunta si mira los dibujos en el navegador antes de mostrarlos; por la pantalla pregunta de nuevo después de la elección · usuario · 2026-12-25 · leyendo el código no vio un botón encima de una lista.
- Si la persona deja el aspecto en manos de Claude, no se dibuja: elige y lo guarda como propuesta · Claude · 2026-12-25.
