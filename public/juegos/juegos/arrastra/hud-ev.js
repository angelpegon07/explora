/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/arrastra/hud-ev.js  (juego «Arrastra y suelta», fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Pegamento entre el juego y el marco «Explora vivo» SIN tocar la lógica de game.js:
       0. Publica la altura real del HUD en <body> (ver «0. Altura del HUD»).
       1. Mueve el temporizador (#contador) al hueco #hud-stats del HUD del marco. Se MUEVE el nodo (no se copia), así que
          conserva su id y game.js lo sigue actualizando con `document.getElementById('contador').innerHTML = …`.
       2. Refleja el tiempo en la barra del HUD y marca `.is-low` cuando quedan 30 s o menos (solo presentación).
       3. Da operabilidad por teclado a las tarjetas de categoría (las crea game.js con un click y sin foco) y a las de
          nivel (ya tienen role/tabindex pero ningún manejador de Enter/Espacio): Enter y Espacio disparan su click.

   DEPENDENCIAS
     Se carga DESPUÉS de game.js (las tarjetas de categoría ya existen) y después de marco-juego.js (que existe #hud-stats).
     Marcado: resources/views/juegos/juego/arrastra.blade.php (bloque [data-hud-pieza]). Estilos: css/ev/piel-juego-arrastra.css.

   QUÉ NO HACER
     · No renombrar #contador ni sustituir su nodo: game.js lo busca por id en cada tick.
     · No añadir lógica de partida aquí; solo presentación y accesibilidad.

   Índice
    0. Altura del HUD
    1. Mover las piezas del HUD
    2. Barra y estado «poco tiempo»
    3. Teclado en tarjetas de categoría y nivel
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
     2. Barra y estado «poco tiempo»
     El tiempo total no se conoce (lo decide el nivel elegido): se toma el primer valor visto + 1 s.
     --------------------------------------------------------------------- */
  var contador = document.getElementById('contador');
  var cajaTiempo = document.getElementById('ar-timer');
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

  /* ---------------------------------------------------------------------
     3. Teclado en tarjetas de categoría y nivel
     --------------------------------------------------------------------- */
  /** Hace operable por teclado un elemento con click: foco, rol de botón y Enter/Espacio. */
  function hacerOperable(el, nombre) {
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if (nombre && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', nombre);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        el.click();
      }
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('#categoriesGrid .category-card'), function (tarjeta) {
    var nombre = tarjeta.querySelector('.nombre-categoria');
    hacerOperable(tarjeta, nombre ? 'Categoría ' + nombre.textContent.trim() : '');
  });
  Array.prototype.forEach.call(document.querySelectorAll('#nivelModal .nivel-container'), function (tarjeta) {
    hacerOperable(tarjeta);
  });
})();
