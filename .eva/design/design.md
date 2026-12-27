# Diseño vigente · v1, la noche

Es el diseño del sitio de EVA (`site/`). La app de escritorio usa la misma noche en su tema (`plugins/eva/hooks/look.ts`): fondo índigo, acento lámpara, y las colinas con la casa, tenues, detrás de la conversación.

## Idea
Cierras de noche y sigues a la mañana. La página empieza de noche, amanece mientras se baja, tiene su contenido de día y termina al anochecer. La casa con la luz prendida es EVA: queda despierta con lo que hay que recordar.

## Valores
Viven en `:root` de `site/style.css`. Acá va para qué se usa cada uno.
- **Títulos**: Young Serif, en un solo peso. También en las diferencias de costo y en los nombres de "Qué hace".
- **Texto**: Figtree. Destacado en 700.
- **Tamaños**: seis en total, y todo texto usa uno. `--f-small` 16 (notas, menú, código), `--f-body` 18, `--f-large` 22 (bajada, nombres de "Qué hace"), `--f-head` 28 a 32 (marca, diferencias de costo, subtítulos), `--f-title` 35 a 56 (títulos, `/clear`, el resultado) y `--f-hero` hasta 92, solo la primera pantalla.
- **Comandos y archivos**: la monoespaciada del sistema.
- **Noche** (`--night`, `--terminal`, `--hills`): encabezado, primera pantalla, bloques de comandos y pie.
- **Día** (`--page`, `--surface`): todo lo que se lee con calma.
- **Lámpara** (`--lamp`): sobre fondo oscuro, lo que se recuerda y los comandos.
- **Brasa** (`--ember`): lo mismo sobre fondo claro.
- **Sol** (`--sun`) y **luna** (`--moon`): con EVA y sin EVA. Se distinguen también por la forma.

## Piezas
- Ventanas "Anoche" y "Esta mañana", con `/clear` en el medio.
- Recorrido de costos: una línea por caso, sol y luna sobre la misma escala. El importe va del lado de afuera de cada marca.
- Las colinas del pie, en todas las páginas, con el ovillo contento y el nombre escrito con el hilo.
- **EVA**: el ovillo que guarda el hilo de tu trabajo. El moño es el nudo para no olvidarse, con forma de brote. Descansa en un costado; se la puede arrastrar, y al soltarla el hilo la trae al costado más cercano. Sigue el puntero con los ojos, se sorprende, se marea si la sacuden y recuerda dónde la dejaron. Es la misma de Claude Code y del favicon.
- **Voz de EVA**: Selena en español y Luna en inglés, grabadas. Habla solo cuando la tocan, la arrastran o se copia un comando, nunca sola. Cada frase sale también en un globo, y el parlante del encabezado la silencia.
- **Presentación**: en la primera visita, el hilo escribe "eva", aparece el ovillo y el hilo lo lleva a su costado. Dura 2,5 segundos, se salta con cualquier toque o tecla, y no aparece con `prefers-reduced-motion`.
- El encabezado queda fijo. En el celular, al bajar, solo la fila de enlaces.
- Dibujos y tipografías en `site/assets/`, con el paisaje separado en capas.

## Movimiento
Lo mueve el scroll, solo en la portada, con CSS y sin JavaScript (EVA sí usa: `site/assets/eva.js`). Cuenta la misma historia que los colores:
- **Noche**: la primera pantalla queda fija mientras el bosque sube por encima, en seis capas de colinas y pinos. La más lejana casi no se mueve y la más cercana cruza la pantalla. El título baja detrás de las colinas, sale la luna, se prende la casa y el cielo se aclara.
- **Amanecer**: el sol sube detrás de `/clear`. En escritorio, las dos ventanas pasan a distinta velocidad. Hay nubes atrás.
- **Día**: el sol y la luna de cada costo avanzan hasta su importe. Las nubes cruzan detrás del texto.
- **Anochecer**: el sol se pone a la izquierda y la luna sale a la derecha.

Salvo el título de la portada, el texto no depende de una animación para leerse. Con `prefers-reduced-motion`, o en un navegador que no lo soporta, cada pieza está quieta en su posición final.

## Lo que no va
- El cielo de colores fuera de la portada: las páginas de lectura son de día, con encabezado y pie de noche.
- Lámpara sobre fondo claro: no se lee.
- Sol o luna como adorno: siempre quieren decir con EVA o sin EVA. La luna del cielo es la única excepción.
