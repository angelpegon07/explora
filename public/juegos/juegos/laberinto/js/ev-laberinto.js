/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/laberinto/js/ev-laberinto.js  (piel «Explora vivo» del laberinto, fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Complemento del HUD, sin lógica de juego:
       1. Traslada el HUD propio (#lab-hud: #timer_text, #marcador1, #marcador2, vidas, #play_pause y .replay) al hueco
          #hud-stats del HUD del marco. Se MUEVEN los nodos, no se copian: lab-juego.js sigue escribiendo en ellos por id.
       2. Mantiene al día la barra del temporizador (+ aviso de poco tiempo) y el nombre accesible del botón jugar/pausa
          (lab-juego.js solo alterna la clase `play` / `pausa`).
       3. Publica la altura real del HUD en <body> (ver publicarAlturaHud()).

   DEPENDENCIAS
     Se carga DESPUÉS de lab-juego.js. Marco: layouts/juego.blade.php (#hud, #hud-stats, --jv-hud-h). Sin jQuery propio.

   Índice: 1. Utilidades · 2. HUD propio en el marco · 3. Barra del temporizador y botón jugar/pausa · 4. Altura real del HUD
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     1. Utilidades
     --------------------------------------------------------------------- */
  var main = document.getElementById('contenido-principal');
  var hud = document.getElementById('hud');
  var stats = document.getElementById('hud-stats');
  var origen = document.getElementById('lab-hud');
  if (!main) return;

  /** Duración total del temporizador del juego (REGLAS.TIEMPO_TOTAL_S de lab-partida.js), en segundos. */
  var TOTAL_S = 300;
  /** Con esto o menos el tiempo se marca en rojo (clase `is-low` de la maqueta). */
  var POCO_S = 60;

  /* ---------------------------------------------------------------------
     2. HUD propio dentro del HUD del marco
     --------------------------------------------------------------------- */
  if (stats && origen) {
    // El marco entrega el hueco con `hidden` y vacío; al llenarlo hay que mostrarlo.
    while (origen.firstChild) stats.appendChild(origen.firstChild);
    origen.parentNode.removeChild(origen);
    stats.hidden = false;
    stats.classList.add('lab-hud-stats');
  }

  /* ---------------------------------------------------------------------
     3. Barra del temporizador y botón jugar/pausa
     --------------------------------------------------------------------- */
  var timerTxt = document.getElementById('timer_text');
  var timerCaja = timerTxt ? timerTxt.closest('.jv-timer') : null;
  var barra = timerCaja ? timerCaja.querySelector('.ev-progress__bar') : null;

  /** Convierte «m:ss» del temporizador en segundos (NaN si no es un tiempo). */
  function segundos(texto) {
    var m = /^(\d+):(\d{2})$/.exec((texto || '').trim());
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : NaN;
  }

  /** Formatea segundos como «mm:ss» con ceros (04:54), igual que el resto de juegos del marco. */
  function formatoMmSs(total) {
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  /** Refleja el tiempo restante en la barra, marca «poco tiempo» y normaliza el reloj a mm:ss (el marcado trae «5:00»). */
  function pintarTiempo() {
    if (!timerTxt) return;
    var s = segundos(timerTxt.textContent);
    if (isNaN(s)) return;
    var normal = formatoMmSs(s);
    if (timerTxt.textContent.trim() !== normal) timerTxt.textContent = normal;
    if (barra) barra.style.setProperty('--ev-p', String(Math.max(0, Math.min(1, s / TOTAL_S))));
    if (timerCaja) timerCaja.classList.toggle('is-low', s <= POCO_S);
  }
  if (timerTxt) {
    // lab-juego.js reescribe el texto cada segundo: basta observar los hijos.
    new MutationObserver(pintarTiempo).observe(timerTxt, { childList: true, characterData: true, subtree: true });
    pintarTiempo();
  }

  var play = document.getElementById('play_pause');
  /** `play` = detenido (pulsar inicia o reanuda); `pausa` = corriendo (pulsar pausa). */
  function pintarPlay() {
    if (!play) return;
    var corriendo = play.classList.contains('pausa');
    play.setAttribute('aria-label', corriendo ? 'Pausar' : 'Jugar o reanudar');
    play.setAttribute('aria-pressed', corriendo ? 'true' : 'false');
  }
  if (play) {
    new MutationObserver(pintarPlay).observe(play, { attributes: true, attributeFilter: ['class'] });
    pintarPlay();
  }

  /* ---------------------------------------------------------------------
     4. Altura real del HUD
     --------------------------------------------------------------------- */
  /**
   * Publica la altura REAL del HUD en --jv-hud-h sobre <body>. Motivo: marco-juego.js la publica en <html>, pero
   * piel-juego.css declara `body.jv-game { --jv-hud-h: 64px }` y la del <body> tapa a la heredada del <html>, así que con un HUD
   * de dos filas (≤719 px, unos 127 px) el escenario y los modales calculaban mal su alto.
   */
  function publicarAlturaHud() {
    if (hud) document.body.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px');
  }
  publicarAlturaHud();
  if (hud && 'ResizeObserver' in window) new ResizeObserver(publicarAlturaHud).observe(hud);
})();
