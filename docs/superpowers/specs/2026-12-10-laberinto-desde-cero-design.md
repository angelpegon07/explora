# Laberinto Espacial desde cero — diseño

Fecha: 2026-12-10 · Juego: `laberinto` · Aprobado por el usuario en la conversación.

## Intención

Rehacer el Laberinto Espacial con un aspecto más realista y mejor jugabilidad. Sustituye al intento anterior del mismo día, que se
descartó entero (queda en la rama local `respaldo/laberinto-phaser-2026-12-10`).

## Qué se construye

- **3D simulado:** vista desde arriba con punto de fuga. Los muros tienen altura y sus caras se abren hacia los bordes;
  texturas con relieve, sombras, y una luz que acompaña a la nave. La lógica sigue siendo una cuadrícula 2D.
- **Un material por mundo** (petición posterior del usuario), que cambia al momento al elegir otro: espacio, roca; montaña,
  arbustos; desierto, arenisca; playa, arena sobre agua; pradera, heno; aula, bloques de juguete.
- **Carriles anchos** (petición posterior): 9 × 13 salas y muros al 34 % del carril (en la
  segunda revisión se pidieron más caminos: antes eran 7 × 11 y con menos vueltas). Si el tablero entero dejara carriles de
  menos de 46 px (móvil), la cámara se acerca y sigue a la nave, y una flecha señala el portal.
- **10 tipos de laberinto:** anillos, islas, espiral, cruces, columnas, zigzag, cámaras, simétrico, panal y ruinas. Cada partida
  elige uno y genera el mapa al azar, sin repetir ninguno ya jugado en ese navegador.
- **Movimiento fluido** mientras se mantiene la tecla o el dedo.
- **Láser** con munición limitada: empieza con 3, +2 por acierto, máximo 6.
- **Enemigos** que explotan y reaparecen lejos de la nave, con un aviso previo.
- **Tarjetas temáticas:** cada tema lleva su icono y cada nivel una nave; el marco es del material del mundo y las tarjetas
  también, suavizado (espacio: meteorito gris; desierto: arena; playa: agua). Cada mundo tiene su nave, que es también la que
  remolca la pregunta: lanzadera, nave de hojas, halcón, submarino, abeja o lápiz.
- **Portales** que llenan el suelo de su esquina (los muros, en una capa aparte, recortan lo que sobra).
- **Pregunta:** la nave la remolca desde la izquierda, se detiene en el centro y sale por la derecha; oscurece al llegar.
- **Fondo vivo:** figuras SVG propias de cada mundo que reaccionan al puntero, disparos, explosiones, choques y respuestas.
- **Sonido** con Howler.

## Qué no cambia

Preguntas, vidas (3), tiempo (5:00), puntaje (0–1000), aciertos para ganar (4 de 6), niveles y envío del resultado.

## Enfoques considerados

1. **Solo Phaser 4, cámara cenital con punto de fuga** — elegido. Un único motor y todo el mapa a la vista.
2. Phaser más Three.js: añade un segundo motor y peso en equipos escolares sin mejorar el tablero.
3. Cámara inclinada: los muros taparían pasillos y enemigos.

## Piezas (`public/juegos/juegos/laberinto/js/`)

| Archivo | Responsabilidad |
|---|---|
| `lab-mapas.js` | Genera y elige laberintos; caminos. Sin DOM |
| `lab-partida.js` | Reglas y simulación por milisegundos. Sin DOM |
| `lab-arte.js` | Pinta con Canvas materiales, tablero, figuras y retales para los diálogos |
| `lab-escena.js` | Dibuja y anima con Phaser el estado de la partida |
| `lab-naves.js` | Nave del jugador de cada mundo |
| `lab-fondo.js` | Fondo SVG que reacciona a los sucesos |
| `lab-sonido.js` | Efectos sintetizados y mp3 con Howler |
| `lab-juego.js` | Une página, entrada, partida, escena y sonido |
| `ev-laberinto.js` | HUD del marco |

Para añadir un tipo de laberinto basta una entrada en `LabMapas.TIPOS`; para un material, una en `LabArte.MUNDOS`.
Pruebas: `node --test tests/Unit/js/*.test.mjs`, `tests/Browser/juego-laberinto-*.spec.js`.
