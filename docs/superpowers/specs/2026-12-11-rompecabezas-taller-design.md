# Rompecabezas «Taller» en Phaser — diseño

Fecha: 2026-12-11 · Juego: `puzzle` · Escogido por el usuario en la conversación (enfoque B, escena A · Taller).

## Intención

Que el rompecabezas se vea más bonito y temático, al nivel de la nave (laberinto) y de las banderas. Hoy las piezas son
cuadrados, la mesa las amontona, el tablero está en blanco, la foto sale estirada y el final es un SweetAlert. El juego se
rehace por dentro con Phaser 4, como la nave, sin cambiar cómo se juega.

## Objetivos

- **Piezas de verdad:** con pestañas y huecos, de cartón grueso, con relieve, borde claro y sombra.
- **Escena de taller:** tablero a la izquierda con **marco del material del mundo** (el de `LabArte`: arena, agua, roca
  gris…) y, dentro, la imagen tenue en gris para orientar. A la derecha, **una mesa de madera** (igual en todos los mundos, para
  que contraste con el marco), con las piezas sueltas giradas al azar y sin taparse del todo.
- **Al coger una pieza** se endereza sola, se levanta (más sombra y algo más grande) y pasa al frente. **Al soltarla en su
  sitio** encaja con un «clic», un destello y un pequeño rebote; si no, vuelve a la mesa con una animación.
- **Al completar,** la imagen brilla, salta confeti y se abre la ventana «¡Partida terminada!» común
  (`guardar_resultado` con logro 1), en lugar del SweetAlert.
- **Fondo vivo:** las figuras de cada mundo de `LabFondo` (las de la nave), detrás de la escena.
- **Tarjetas de categoría y nivel** vestidas con el material del mundo, como las de la nave.
- **Cambio de mundo en mitad de la partida:** el marco, las tarjetas y el fondo cambian al momento; la mesa no.

## Arreglos incluidos

- **Tablero cuadrado** (las imágenes son cuadradas: hoy se estiran a 700:540).
- El **reloj empieza con la primera pieza** que se mueve, no al repartir.
- **HUD desde el servidor** con `@section('hud')` (como el laberinto): nada de estilos viejos mientras carga.
- **Ayuda** (3 veces): muestra la imagen entera un momento sobre el tablero; al agotarse, el botón queda desactivado con su
  texto, sin `alert()`.
- **Precarga** de `categorias.json`, de los iconos de las categorías y del material del mundo antes de abrir las tarjetas.

## Qué no cambia

Categorías e imágenes (`categorias.json` y las carpetas de cada una), niveles (4, 6 y 8 piezas por lado: 16, 36 y 64), regla
de encaje (cada pieza solo entra en su casilla), las 3 ayudas, el envío del resultado (`"Rompecabezas"`, piezas, segundos,
nivel, categoría) y el flujo: pantalla completa → categoría → nivel → partida.

## Fuera de alcance

- Girar piezas a mano (se enderezan solas: decisión del usuario).
- Nuevas imágenes o categorías, y probar en móvil (solo PC y tablet grande).
- Jugar con teclado: hoy tampoco se puede; el tablero lleva un texto con las piezas que faltan.

## Antiobjetivos

- Que vaya a tirones en un equipo escolar con 64 piezas: si baja de 30 fps, modo ligero (sin fondo animado ni brillos).
- Que la pieza sostenida quede bajo otra o bajo el dedo sin verse.

## Enfoques considerados

1. **Phaser 4 (elegido por el usuario).** Un lienzo con piezas como imágenes, sombras, partículas y animaciones fluidas.
   Reutiliza `LabArte`, `LabFondo` y el patrón de la nave. Hay que rehacer las pruebas que miran nodos del DOM.
2. Piezas como SVG en el DOM sobre jQuery UI: menos cambio, pero sin efectos y con tirones con 64 piezas.
3. Solo vestir con CSS, manteniendo los cuadrados: lo más barato, y lo que más delata un juego sencillo.

Escenas que se compararon en maqueta: A · Taller (elegida), B · Flotando y C · Bandeja abajo.

## Piezas (`public/juegos/juegos/puzzle/js/`)

| Archivo | Responsabilidad |
|---|---|
| `pz-cortes.js` | Forma de cada pieza (pestaña o hueco que casa con su vecina) y su contorno. Sin DOM |
| `pz-partida.js` | Estado: piezas, posiciones, encaje, ayudas, tiempo, fin. Sin DOM |
| `pz-arte.js` | Recorta con Canvas cada pieza de la imagen, con relieve, borde y sombra; pinta la mesa de madera |
| `pz-escena.js` | Phaser: tablero, mesa, arrastrar, animaciones, destellos y confeti |
| `pz-juego.js` | Une página, tarjetas, HUD, sonido, escena y partida; expone `PzDebug` con `?pz-prueba=1` |

Reutiliza del laberinto `LabArte` (marco y retales de las tarjetas), `LabFondo` y Howler. Desaparecen `script.js`,
`ev-puzzle.js`, `jquery-ui.min.js`, `styles.css` y lo que quede sin uso de `estilo-pagina.css` y `piel-juego-puzzle.css`.
Se conservan `#btn_salir` (oculto, lo usa `portal.spec.js`), `#tiempo`, `#btn_ayuda` y `#btn_reiniciar`.

## Pruebas

- Unidad (`node --test`): que los cortes casen entre vecinas, que el encaje solo acepte su casilla y el fin de partida.
- Navegador: rehacer las del puzzle en `juego-laberinto-puzzle.spec.js` sobre `PzDebug` (armar las 16 piezas y que se abra el
  diálogo final; tamaño de ventana; HUD en su sitio; tablero cuadrado; ayuda que se agota).

## Lo que queda a quien lo construya

Tamaños exactos, curvas de las pestañas, número de partículas, sonidos concretos (hay `ok.mp3`, `victory.mp3` y
`fondo_arrastra.mp3`) y el reparto de piezas en la mesa sin que se tapen del todo.
