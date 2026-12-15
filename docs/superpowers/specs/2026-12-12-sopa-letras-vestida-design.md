# Sopa de letras «vestida» — diseño

Fecha: 2026-12-12 · Juego: `sopa_letras` · Enfoque elegido: **A, vestirla sin cambiar la lógica**.

## Por qué

La nave y el rompecabezas ya tienen el aspecto nuevo: fondo vivo, material del mundo en ventanas y tarjetas, tablero con
cuerpo y celebración al acertar. La sopa de letras usa el marco común (HUD, mundo) pero por dentro se ve de la etapa
anterior. El objetivo es que **se vea y se sienta como los otros dos juegos**, sin rehacer cómo se juega.

## Objetivos

1. **Fondo vivo** de la nave (`LabFondo`) sobre el paisaje del mundo, con la reacción `acierto` en el punto donde se
   encuentra una palabra y `victoria` al terminar.
2. **Ventanas y tarjetas vestidas** con el material del mundo (`LabArte.vestir`: `--lab-muro`, `--lab-suelo`,
   `--lab-tarjeta`), con el mismo marco con relieve y rótulo oscuro (`#10141f`, texto blanco) que la nave y el rompecabezas:
   categoría, nivel y los avisos de «se acabó el tiempo» y «te rendiste».
3. **Tablero como bandeja**: marco con el material del mundo y letras como fichas color crema en relieve (contraste AA).
   Las listas de palabras y de botones, en paneles del mismo material con rótulos oscuros.
4. **Trazo sobre la palabra**: al arrastrar se dibuja una cápsula redondeada de color que sigue la selección; al acertar
   queda fija sobre la palabra (un color por palabra) con un destello corto. En la lista, la palabra encontrada se tacha y
   lleva el mismo color.
5. **Final**: las fichas hacen una ola, el fondo celebra (`victoria`, con su confeti) y se abre la ventana común
   «¡Partida terminada!» (`guardar_resultado`). Desaparece la pantalla propia «Felicitaciones».
6. **Cursor temático** (solo con ratón):
   - Lupa cuyo aro tiene el material/color del mundo (desierto madera, espacio metal, pradera bambú, montaña piedra,
     playa coral, aula lápiz).
   - Al arrastrar sobre las letras, un rotulador del color del trazo actual.
   - Sobre botones y tarjetas, la misma lupa con un brillo que indica que se puede pulsar.
7. **Inicio más corto**: Genio saluda con **una frase** solo la primera vez en ese navegador (se recuerda en
   `localStorage`); las siguientes se va directo a las categorías. «Omitir» sigue disponible durante el saludo.
8. **Menos ruido**: se quita «Crear juego» (creaba otra sopa a mitad de partida). Quedan «Rendirse» (antes «Resolver»,
   con el mismo efecto) y «Volver».
9. **Carga sin estilos viejos**: el HUD sale del servidor con `@section('hud')` (como la nave), en lugar de moverlo con
   `hud-ev.js` al final de la carga; categorías, iconos y material se precargan (2,5 s como mucho) antes de abrir las
   tarjetas.

## No objetivos

- No cambia cómo se juega: tamaño de la sopa, 10 palabras, orientaciones, niveles (Principiante 10 min, Experto 5 min),
  tiempo y datos enviados a la API (`"Sopa de letras"`, 10, segundos, nivel, categoría).
- No se pasa a Phaser (eso era el enfoque B).
- No se toca `datos.json` ni las palabras.
- El cursor temático no se lleva todavía a la nave ni al rompecabezas.
- No se prueba en móvil (solo PC y tablet grande).

## Anti-objetivos (sería un fracaso aunque funcione)

- Letras menos legibles que hoy o fichas tan juntas que cueste apuntar.
- Que el trazo tape la letra o se confunda con la selección en curso.
- Que el cursor tape lo que señala o se vea pixelado; o que sustituya un cursor grande/de alto contraste del sistema.
- Que arrastrar con el dedo en tablet deje de funcionar.

## Enfoques considerados

- **A · Vestirla (elegido).** CSS nuevo + una capa SVG para el trazo + pegamento JS pequeño; la lógica de
  `wordfind.js`/`wordfindgame.js` solo se toca para avisar del acierto y de la selección. Medio en tamaño, bajo riesgo.
- **B · Rehacerla en Phaser.** Mismo aspecto con animaciones más finas, el doble de trabajo y cambia la lógica probada.
  Descartado: el aspecto buscado se logra con A.

## Cómo (decidido)

- **Lógica**: `wordfindgame.js` emite eventos en el DOM (`sl:seleccion` con las casillas actuales, `sl:encontrada` con
  palabra y casillas, `sl:completa`) en vez de decidir efectos o pantallas. `juego.js` deja de mostrar `#final`.
- **Nuevo `sl-vestido.js`**: escucha esos eventos y pinta el trazo (SVG encima de la rejilla, coordenadas de las
  casillas), el destello, la ola final, el tachado de la lista y las reacciones de `LabFondo`; además viste con
  `LabArte.vestir` y cambia todo al cambiar de mundo (observando `data-world`).
- **Categorías** en un diálogo de Bootstrap igual al del rompecabezas (tarjetas con icono en medallón), en lugar de
  SweetAlert. Los avisos de tiempo agotado y rendirse siguen en SweetAlert, vestidos.
- **Cursores**: SVG pequeños (32 px, punto activo en el centro de la lupa / la punta del rotulador) en CSS por
  `data-world`, con `auto`/`pointer` de reserva. Con `forced-colors: active` se usa el cursor del sistema. En táctil no
  aplica (no hay cursor).
- **Movimiento reducido**: sin destello, ola ni confeti; el trazo aparece sin animación; el fondo queda quieto.
- **Modo oscuro** y foco visible como en el resto.

## Pruebas

- Nueva `tests/Browser/juego-sopa.spec.js`: encontrar una palabra deja un trazo sobre sus casillas y la tacha en la
  lista; encontrar las 10 abre la ventana común; la selección en curso muestra el trazo provisional; el fondo vivo se
  ve y se mueve; cambiar de mundo cambia material y cursor sin rehacer la sopa; el saludo solo sale la primera vez;
  «Crear juego» ya no existe; tablero y paneles caben a 1366×768, 1280×600 y 1024×1366; movimiento reducido sin
  efectos; cursores definidos por mundo y ausentes con `forced-colors`.
- Ajustar `juego-arrastra-sopa-ahorcado.spec.js` y las pruebas PHP que nombren ids o archivos que cambien.
- Seguir pasando `marco-juego`, `juegos-paginas`, `recursos` y las PHP de juegos.

## Queda al criterio de quien lo construya

- Paleta exacta de los trazos (10 colores que contrasten con las fichas crema y entre sí).
- Dibujo fino de cada cursor y de los materiales del aro.
- Duraciones de destello y ola (cortas: menos de 0,5 s y 1 s).
