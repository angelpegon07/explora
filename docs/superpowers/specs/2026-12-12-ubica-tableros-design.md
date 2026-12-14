# «Ubica los puntos» en Phaser: «Tableros» (diseño)

Fecha: 2026-12-12. Juego: `arrastra` (título en el portal: «Ubica los puntos»).

## Intención

Que «Ubica los puntos» se vea tan acabado como el laberinto, el rompecabezas y la sopa de letras, pero **con identidad
propia**: los marcos van con el mundo y **no son iguales** a los de los otros juegos (nada de los muros de piedra o ladrillo de
`LabArte`). El usuario eligió el tablero distinto en cada mundo y construirlo en Phaser, como el rompecabezas.

## Objetivos

- **Un tablero por mundo** donde va clavado el mapa:
  - aula: corcho con chinchetas;
  - montaña: tablón atado con cuerda;
  - playa: madera de playa y cuerda;
  - desierto: cuero y pergamino;
  - espacio: panel remachado;
  - pradera: mimbre.
- **Etiquetas colgadas de un hilo** en lugar de botones. Se cogen con el ratón o con el dedo (hoy no funciona en tableta).
- **Al acertar**, la etiqueta vuela a su punto y **se queda clavada en el mapa** con su chincheta. Hay destello y sonido, y el
  fondo vivo reacciona. **Al fallar**, el punto tiembla en rojo y la etiqueta vuelve a su sitio.
- **Al completar**, las etiquetas clavadas se balancean, cae confeti del color del mundo y se abre la ventana final común.
- **Zoom y desplazamiento** del mapa dentro de la escena: rueda del ratón, pellizco con dos dedos, arrastre del mapa vacío y los
  botones de siempre (acercar, alejar y las cuatro flechas).
- **Ventanas de tema y nivel** hechas del tablero del mundo (no de los muros), con el paso 1 de 2 y el paso 2 de 2 como en la sopa.
- **Fondo vivo** de la nave (`LabFondo`) y **cursor temático**: una chincheta del color del mundo, y una mano cogiendo mientras
  se arrastra.
- **Cambio de mundo en mitad de la partida:** cambian el tablero, las ventanas, el fondo y el cursor; la partida sigue igual.

## Arreglos incluidos

- **Arrastre en tableta.** Hoy usa el arrastre propio del navegador, que no responde al dedo.
- **Error heredado `panzoom.on`.** Desaparece junto con `panzoom.min.js`.
- **Punto más cercano.** Hoy busca el punto más cercano entre **todos** los de la categoría, aunque solo se muestren 8. Ahora
  solo cuentan los 8 de la partida.
- **HUD desde el servidor** (`@section('hud')`), como en la sopa: desaparece el bloque escondido que movía `hud-ev.js`.
- **Precarga** de las imágenes de las categorías, del mapa y de los tableros antes de abrir las ventanas.

## Qué no cambia

- Las categorías y sus puntos (`data.js`): 8 puntos al azar por partida.
- Los niveles: Principiante, 4 minutos; Experto, 2 minutos.
- El envío del resultado: `"Arrastra y suelta"`, 8, segundos, nivel y categoría.
- El flujo: pantalla completa → tema → nivel → partida, y los avisos de tiempo agotado.
- Los botones «Reiniciar» y «Salir».

## Fuera de alcance

- Probar en móvil: solo PC y tableta grande.
- Categorías nuevas o mover puntos.
- Jugar solo con teclado: hoy tampoco se puede. La escena lleva un texto que anuncia cuántos puntos faltan y cada acierto.

## Antiobjetivos

- Que el texto de las etiquetas se vea borroso al acercar el mapa. Se dibuja a la resolución de la pantalla y se rehace al
  cambiar el zoom.
- Que se pierda una etiqueta fuera del tablero o debajo del dedo sin verse.
- Que vaya a tirones en un equipo escolar. Por debajo de 30 fotogramas por segundo pasa a modo ligero (sin sombras ni balanceo),
  como en el rompecabezas.

## Enfoques considerados

1. **Phaser 4 (elegido por el usuario).** Todo en un lienzo: tablero, mapa, etiquetas, zoom, partículas. Reutiliza el patrón del
   rompecabezas (`pz-*`) y `LabFondo`. Hay que rehacer el zoom, la lectura con lector de pantalla y las pruebas que miran el DOM.
2. Mantener el juego en la página, rehacer el arrastre y poner los tableros en SVG: menos cambio y texto nítido, con efectos más
   sencillos.
3. Mismos materiales que los demás con otra forma: rápido, pero se parecería demasiado a los otros juegos (el usuario lo descartó).

Marcos: el usuario eligió «un tablero por mundo» frente a «cuaderno de expedición» y «mismos materiales con otra forma».

## Piezas (`public/juegos/juegos/arrastra/js/`)

| Archivo | Qué hace |
|---|---|
| `ub-partida.js` | Estado sin dibujo: elegir 8 puntos, comprobar un intento (punto más cercano entre los 8, radio 0,1), aciertos, fin |
| `ub-tableros.js` | Dibuja en Canvas el tablero de cada mundo (marco y fondo) y la etiqueta con su hilo; sin Phaser |
| `ub-escena.js` | Phaser: tablero, mapa con zoom y desplazamiento, puntos, etiquetas, arrastre, destellos, balanceo y confeti |
| `ub-juego.js` | Une la página: ventanas, HUD, sonido (Howler), fondo vivo, cambio de mundo, resultado; `UbDebug` con `?ub-prueba=1` |

- **Se quitan:** `game.js`, `hud-ev.js`, `panzoom.min.js`, `styles.css` y lo que quede sin uso de `estilo-pagina.css`, de
  `piel-juego-arrastra.css` y de `img/`.
- **Se conservan** los ids `#contador`, `#resetGame`, `#categoryModal` y `#nivelModal`, y `selectNivel(4|2)`.
- **Cursores:** `css/ev/ub-cursores.css` y `arrastra/cursores/`.

## Pruebas

- **Unidad** (`node --test`): elegir 8 puntos distintos; que un intento solo acepte su punto y solo entre los 8; que el fin
  llegue con 8 aciertos.
- **Navegador** (`juego-ubica.spec.js`, nueva, sobre `UbDebug`):
  - acertar los 8 abre la ventana final;
  - fallar devuelve la etiqueta;
  - arrastrar con el ratón y con toques;
  - zoom con botones y rueda;
  - cambiar de mundo cambia el tablero y conserva la partida;
  - fondo vivo;
  - movimiento reducido;
  - contraste de las ventanas;
  - cursor por mundo;
  - tamaños 1366×768, 1280×600 y 1024×1366.
- **Ajustes** en `juego-arrastra-sopa-ahorcado.spec.js`, `juegos-paginas.spec.js`, `JuegosPaginasTest` y `JuegosRutasTest`.

## Decisiones mías (el usuario puede corregirlas)

- La escena va a lo ancho: el tablero con el mapa a la izquierda y, a la derecha, un **listón** del mismo material del que cuelgan
  las 8 etiquetas. En tableta vertical, el listón va debajo del tablero.
- Los botones de zoom y flechas van dentro de la escena, pegados al tablero, con aspecto de chinchetas grandes. Siguen siendo
  botones de la página por encima del lienzo, para el teclado y el lector de pantalla.
- La etiqueta clavada en el mapa muestra el nombre en pequeño. Al acercar el zoom se lee mejor.
- El destello y el confeti toman los colores del tablero de cada mundo.

## Lo que queda a quien lo construya

- Las texturas concretas de cada tablero (dibujadas en Canvas, sin imágenes nuevas pesadas) y los tamaños exactos.
- El número de partículas y la curva del vuelo de la etiqueta.
- El reparto de etiquetas en el listón si los nombres son largos (p. ej. «CHAMÍES (EMBERÁ-CHAMÍ)»).
