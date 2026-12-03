/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/juego_ahorcado/hud-ev.js  (juego «Adivina la palabra», fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Pegamento entre el juego y el marco «Explora vivo» SIN cambiar la lógica de ahorcado.js:
       0. Publica la altura real del HUD en <body> (ver «0. Altura del HUD»).
       1. Mueve el progreso (#numero), los intentos (#intentos) y el aviso Bien!/Fallo! (#acierto) al hueco #hud-stats del
          HUD del marco. Se MUEVEN los nodos (no se copian): conservan su id y ahorcado.js los sigue actualizando con
          `document.getElementById(…).innerHTML/innerText`.
       2. Envuelve `intento(letra)` para marcar la tecla pulsada como acierto (`.is-hit`) o fallo (`.is-miss`) y reflejarlo en
          su nombre accesible. La lógica original (deshabilitar la tecla, restar intentos, cambiar el dibujo) se ejecuta
          ANTES, tal cual; esto solo añade clases y aria-label a la tecla. `#abcdario` se regenera en cada palabra, así que las
          marcas se pierden solas al empezar la siguiente.

   DEPENDENCIAS
     Se carga DESPUÉS de ahorcado.js (define `intento` y `palabra` como globales de página) y de marco-juego.js (existe #hud-stats).
     Marcado: resources/views/juegos/juego/juego_ahorcado.blade.php (bloque [data-hud-pieza]). Estilos: css/ev/piel-juego-ahorcado.css.

   QUÉ NO HACER
     · No renombrar ni sustituir los nodos #numero, #intentos y #acierto (ahorcado.js los busca por id en cada jugada).
     · No añadir lógica de partida aquí; solo presentación y accesibilidad.

   Índice
    0. Altura del HUD
    1. Mover las piezas del HUD
    2. Marcar aciertos y fallos en las teclas
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     0. Altura del HUD
     marco-juego.js publica `--jv-hud-h` en <html>, pero piel-juego.css la redeclara en `body.jv-game` (64px) y esa
     declaración, más cercana, tapa la de <html> para todo lo que cuelga de <body>: el escenario resta siempre 64 px aunque
     el HUD mida más (móvil: ~96 px). Aquí se repite la medición sobre <body> (en línea, gana a la hoja) para que los
     cálculos `calc(100dvh - var(--jv-hud-h))` de piel-juego-*.css sean exactos. Cuando el marco lo corrija esto sobra, pero no estorba.
     --------------------------------------------------------------------- */
  var hud = document.getElementById('hud');
  if (hud) {
    var medirHud = function () { document.body.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px'); };
    medirHud();
    if (window.ResizeObserver) new ResizeObserver(medirHud).observe(hud);
    else window.addEventListener('resize', medirHud);
  }

  /* ---------------------------------------------------------------------
     1. Mover las piezas del HUD
     --------------------------------------------------------------------- */
  var stats = document.getElementById('hud-stats');
  var pieza = document.querySelector('[data-hud-pieza]');
  if (stats && pieza) {
    Array.prototype.slice.call(pieza.children).forEach(function (nodo) { stats.appendChild(nodo); });
    stats.hidden = false;
    pieza.parentNode.removeChild(pieza);
  }

  /* ---------------------------------------------------------------------
     2. Marcar aciertos y fallos en las teclas
     --------------------------------------------------------------------- */
  var original = window.intento;
  if (typeof original === 'function') {
    window.intento = function (letra) {
      var tecla = document.getElementById(letra);
      // Se decide ANTES de llamar al original, con la `palabra` (global de ahorcado.js) vigente en el momento de pulsar.
      var acierta = typeof palabra === 'string' && palabra.indexOf(letra) !== -1;
      try {
        return original.apply(this, arguments);
      } finally {
        // `finally`: el original puede lanzar (compruebaFin() usa `btnInicio`, que no existe) DESPUÉS de procesar la jugada;
        // la tecla debe quedar marcada igualmente y el error se propaga como siempre.
        if (tecla) {
          tecla.classList.add(acierta ? 'is-hit' : 'is-miss');
          tecla.setAttribute('aria-label', letra + (acierta ? ', acierto' : ', fallo'));
        }
      }
    };
  }
})();
