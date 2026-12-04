/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/laberinto/js/ev-laberinto.js  (piel «Explora vivo» del laberinto, fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Complemento PEQUEÑO y sin lógica de juego de js2.js (además publica la altura real del HUD en <body>, ver publicarAlturaHud()). Hace tres cosas que el CSS solo no puede:
       1. Traslada el HUD propio (#lab-hud: temporizador #timer_text, aciertos #marcador1, fallos #marcador2,
          #play_pause y .replay) al hueco #hud-stats del HUD del marco (header#hud). Se MUEVEN los nodos, no se
          copian: js2.js conserva sus referencias (`$marcador1`, `$('#timer_text')`…) y sigue escribiendo en ellos.
       2. Calcula el tamaño de celda del mapa (--lab-cell, enteros de 10 a 30 px) para que los 30x21 casillas quepan
          en el área útil (ventana − HUD − panel de la cruceta) y recoloca la nave y las naves enemigas, que js2.js
          posiciona en píxeles al crear el mapa (no se pueden escalar con `transform`: usan getBoundingClientRect).
       3. Mantiene al día lo que depende del estado: barra del temporizador (+ aviso de poco tiempo), y nombre
          accesible y texto del botón jugar/pausa (js2.js solo alterna la clase `play` / `pausa`).

   DEPENDENCIAS
     Se carga DESPUÉS de js2.js. Usa sus globales: `positionPlayer()`, `dragonPositions`, `playerPosition`. Todo con
     comprobaciones defensivas: si cambian, el HUD sigue funcionando y solo se pierde el reajuste del mapa.
     Marco: layouts/juego.blade.php (#hud, #hud-stats, --jv-hud-h). Sin jQuery propio.

   QUÉ NO HACER
     · No modificar ids/clases que usa js2.js (ver el contrato en laberinto.blade.php).
     · No añadir atajos de teclado ni tocar la mecánica de movimiento.

   Índice
    1. Utilidades
    2. HUD propio dentro del HUD del marco
    3. Barra del temporizador y botón jugar/pausa
    4. Tamaño de celda y recolocación de la nave y los enemigos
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

  /** Duración total del temporizador del juego (5:00, ver `minutos = 5` en js2.js), en segundos. */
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

  /**
   * Refleja el tiempo restante en la barra y marca «poco tiempo». Además unifica el formato del reloj: js2.js escribe
   * «5:00» (minutos sin cero) y los demás juegos muestran «05:00». Solo se reescribe el texto si NO está ya en mm:ss;
   * así el cambio provoca una única mutación más (que vuelve a entrar aquí, ya con el formato bueno) y no hay bucle.
   */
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
    // js2.js reescribe el texto con `.html()` cada segundo: basta observar los hijos.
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
     4. Tamaño de celda y recolocación
     --------------------------------------------------------------------- */
  var COLS = 30, FILAS = 21;
  /** Ancho de la cruceta + separaciones en horizontal / alto en vertical (coherente con piel-juego-laberinto.css). */
  var PANEL_ANCHO = 230, PANEL_ALTO = 200, MARGEN = 32;

  /** ¿Va la cruceta a un lado del mapa? (apaisado; misma condición que el CSS) */
  function disposicionLateral() {
    return window.matchMedia('(min-aspect-ratio: 1/1)').matches;
  }

  /**
   * Publica la altura REAL del HUD en --jv-hud-h sobre <body>. Motivo: marco-juego.js la publica en <html>, pero
   * piel-juego.css declara `body.jv-game { --jv-hud-h: 64px }` y la del <body> tapa a la heredada del <html>, así que con un HUD
   * de dos filas (≤719 px, unos 127 px) el escenario y los modales calculaban mal su alto. Esto es un parche local, inocuo:
   * cuando el marco lo corrija, publicar lo mismo en <body> no cambia nada.
   */
  function publicarAlturaHud() {
    if (hud) document.body.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px');
  }

  /** Calcula --lab-cell y lo publica en <main>; devuelve true si cambió. */
  function ajustarCelda() {
    publicarAlturaHud();
    var altoHud = hud ? hud.getBoundingClientRect().height : 64;
    var disponibleAncho = main.clientWidth - MARGEN;
    var disponibleAlto = window.innerHeight - altoHud - MARGEN;
    var lateral = disposicionLateral();
    if (lateral) disponibleAncho -= PANEL_ANCHO; else disponibleAlto -= PANEL_ALTO;
    var celda = Math.floor(Math.min(disponibleAncho / COLS, disponibleAlto / FILAS));
    celda = Math.max(10, Math.min(30, celda));
    if (main.style.getPropertyValue('--lab-cell') === celda + 'px') return false;
    main.style.setProperty('--lab-cell', celda + 'px');
    return true;
  }

  /** Coloca un <img> de personaje sobre su celda (misma fórmula que positionPlayer()/positionDragons() de js2.js). */
  function colocar(img, fila, col) {
    var tabla = document.getElementById('mapa');
    var tr = tabla && tabla.rows[fila];
    var td = tr && tr.cells[col];
    if (!img || !td) return;
    var r = td.getBoundingClientRect();
    var t = tabla.getBoundingClientRect();
    img.style.top = (r.top - t.top) + 'px';
    img.style.left = (r.left - t.left) + 'px';
  }

  /** Recoloca nave y enemigos tras cambiar el tamaño de las celdas (solo si el mapa ya se creó). */
  function recolocar() {
    var tabla = document.getElementById('mapa');
    if (!tabla || !tabla.rows.length) return;
    try {
      if (typeof playerPosition !== 'undefined') colocar(document.getElementById('player'), playerPosition.row, playerPosition.col);
      if (typeof dragonPositions !== 'undefined') {
        dragonPositions.forEach(function (d) {
          if (d && d.id !== undefined) colocar(document.getElementById('dragon' + d.id), d.row, d.col);
        });
      }
    } catch (e) { /* estado aún no definido: se recoloca en el siguiente ajuste */ }
  }

  var pendiente = 0;
  /** Reajusta en el siguiente cuadro (agrupa ráfagas de resize y los cambios de alto del HUD). */
  function programar() {
    if (pendiente) return;
    pendiente = window.requestAnimationFrame(function () {
      pendiente = 0;
      if (ajustarCelda()) recolocar();
    });
  }

  ajustarCelda();
  window.addEventListener('resize', programar);
  window.addEventListener('orientationchange', programar);
  // El HUD cambia de alto al ocupar su hueco o al partir en filas (≤719 px): hay que recalcular.
  if (hud && 'ResizeObserver' in window) new ResizeObserver(programar).observe(hud);
})();
