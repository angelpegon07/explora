/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/sopa_letras/hud-ev.js  (juego «Sopa de letras», fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Pegamento entre el juego y el marco «Explora vivo» SIN tocar la lógica de juego.js:
       0. Publica la altura real del HUD en <body> (ver «0. Altura del HUD»).
       1. (Ya no) El temporizador sale del servidor dentro de #hud-stats (@section('hud') de la vista, 2026-12-12).
       2. Refleja el tiempo en la barra del HUD y marca `.is-low` cuando quedan 30 s o menos (solo presentación).
       3. (Ya no) Las tarjetas de nivel son <button> desde 2026-12-12 y traen el teclado de serie.

   DEPENDENCIAS
     Se carga DESPUÉS de juego.js y después de marco-juego.js (que existe #hud-stats).
     Marcado: resources/views/juegos/juego/sopa_letras.blade.php (@section('hud')). Estilos: css/ev/piel-juego-sopa.css.

   QUÉ NO HACER
     · No renombrar #contador ni sustituir su nodo: juego.js lo busca por id en cada tick.
     · No añadir lógica de partida aquí; solo presentación y accesibilidad.

   Índice
    0. Altura del HUD
    2. Barra y estado «poco tiempo»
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
     2. Barra y estado «poco tiempo»
     El tiempo total no se conoce (lo decide el nivel elegido): se toma el primer valor visto + 1 s.
     --------------------------------------------------------------------- */
  var contador = document.getElementById('contador');
  var cajaTiempo = document.getElementById('sl-timer');
  var barra = cajaTiempo ? cajaTiempo.querySelector('.ev-progress__bar') : null;
  var total = 0;

  /** Convierte «mm:ss» en segundos; NaN si no encaja. */
  function segundos(texto) {
    var m = /^(\d+):(\d{2})$/.exec((texto || '').trim());
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : NaN;
  }

  function reflejarTiempo() {
    var s = segundos(contador.textContent);
    if (isNaN(s)) return;
    if (!total && s > 0) total = s + 1;
    if (barra && total) barra.style.setProperty('--ev-p', Math.max(0, Math.min(1, s / total)).toFixed(3));
    if (cajaTiempo) cajaTiempo.classList.toggle('is-low', total > 0 && s <= 30);
  }

  if (contador && window.MutationObserver) {
    new MutationObserver(reflejarTiempo).observe(contador, { childList: true, characterData: true, subtree: true });
  }

})();
