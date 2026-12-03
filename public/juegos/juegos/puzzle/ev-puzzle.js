/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/puzzle/ev-puzzle.js  (piel «Explora vivo» del rompecabezas, fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Complemento PEQUEÑO y sin lógica de juego de script.js (además publica la altura real del HUD en <body>, ver publicarAlturaHud()). Hace dos cosas que el CSS solo no puede:
       1. Traslada el HUD propio (#pz-hud: tiempo #tiempo, #btn_ayuda, #btn_reiniciar y el #btn_salir oculto) al hueco
          #hud-stats del HUD del marco (header#hud). Se MUEVEN los nodos, no se copian: los manejadores que script.js
          ató con jQuery (`$('#btn_ayuda').click(...)`) y el `$('#tiempo').text(...)` del cronómetro siguen funcionando.
       2. Reescala el tablero en curso si cambia el tamaño de la ventana (girar el móvil, redimensionar el navegador).
          El tablero mide lo que dicta el CSS (proporción 700:540, ver piel-juego-puzzle.css) y script.js construye las
          casillas y las piezas en píxeles según ESA medida al empezar; sin este ajuste, cambiar de tamaño a mitad de
          partida desfasaría las piezas del tablero.

   DEPENDENCIAS
     Se carga DESPUÉS de script.js. Necesita jQuery y los nodos que crea createPuzzle(): `.puzzle-slot`, `.puzzle-piece`
     (con los datos `initialLeft` / `initialTop` de jQuery). Envuelve `createPuzzle` solo para anotar el ancho con el que
     se construyó el tablero (la función original se ejecuta tal cual).

   QUÉ NO HACER
     · No cambiar ids ni clases que usa script.js (contrato en puzzle.blade.php).
     · No tocar la mecánica de arrastrar/soltar ni la cuenta de piezas correctas.

   Índice
    1. HUD propio dentro del HUD del marco
    2. Reescalado del tablero al cambiar la ventana
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     1. HUD propio dentro del HUD del marco
     --------------------------------------------------------------------- */
  var stats = document.getElementById('hud-stats');
  var origen = document.getElementById('pz-hud');
  if (stats && origen) {
    // El marco entrega el hueco con `hidden` y vacío; al llenarlo hay que mostrarlo.
    while (origen.firstChild) stats.appendChild(origen.firstChild);
    origen.parentNode.removeChild(origen);
    stats.hidden = false;
    stats.classList.add('pz-hud-stats');
  }

  /**
   * Publica la altura REAL del HUD en --jv-hud-h sobre <body>. Motivo: marco-juego.js la publica en <html>, pero
   * piel-juego.css declara `body.jv-game { --jv-hud-h: 64px }` y la del <body> tapa a la heredada del <html>, así que con un HUD
   * de dos filas (≤719 px, unos 127 px) el tablero y los modales calculaban mal su alto. Parche local e inocuo: cuando el marco lo
   * corrija, publicar lo mismo en <body> no cambia nada. Devuelve true si la altura cambió.
   */
  var hud = document.getElementById('hud');
  var alturaHud = 0;
  function publicarAlturaHud() {
    if (!hud) return false;
    var h = Math.ceil(hud.getBoundingClientRect().height);
    if (h === alturaHud) return false;
    alturaHud = h;
    document.body.style.setProperty('--jv-hud-h', h + 'px');
    return true;
  }
  publicarAlturaHud();

  /* ---------------------------------------------------------------------
     2. Reescalado del tablero al cambiar la ventana
     --------------------------------------------------------------------- */
  var $ = window.jQuery;
  var tablero = document.getElementById('puzzle-board');
  if (!$ || !tablero) return;

  /** Ancho del tablero con el que se construyeron las casillas y piezas (0 = aún no hay partida). */
  var anchoRef = 0;

  // Anota el ancho cuando script.js crea el tablero (seleccionar_nivel() llama a createPuzzle por nombre global).
  if (typeof window.createPuzzle === 'function') {
    var crear = window.createPuzzle;
    window.createPuzzle = function () {
      var r = crear.apply(this, arguments);
      anchoRef = tablero.getBoundingClientRect().width;
      return r;
    };
  }

  /** Multiplica por `k` cada número de una lista CSS en píxeles («-12.5px -40px» → «-25px -80px»). */
  function escalarLista(texto, k) {
    return String(texto).replace(/-?\d+(\.\d+)?px/g, function (m) { return (parseFloat(m) * k) + 'px'; });
  }

  /** Escala un elemento de rejilla (casilla o pieza): posición, tamaño y recorte de la imagen. */
  function escalar(el, k) {
    ['left', 'top', 'width', 'height'].forEach(function (p) {
      var v = parseFloat(el.style[p]);
      if (!isNaN(v)) el.style[p] = (v * k) + 'px';
    });
    if (el.style.backgroundSize) el.style.backgroundSize = escalarLista(el.style.backgroundSize, k);
    if (el.style.backgroundPosition) el.style.backgroundPosition = escalarLista(el.style.backgroundPosition, k);
    var $el = $(el);
    ['initialLeft', 'initialTop'].forEach(function (d) {
      var v = $el.data(d);
      if (typeof v === 'number') $el.data(d, v * k);
    });
  }

  function reescalar() {
    if (!anchoRef) return;
    var ancho = tablero.getBoundingClientRect().width;
    if (!ancho || Math.abs(ancho - anchoRef) < 0.5) return;
    var k = ancho / anchoRef;
    anchoRef = ancho;
    $('.puzzle-slot, .puzzle-piece').each(function () { escalar(this, k); });
    // La bandeja no escala igual que el tablero: las piezas sueltas se mantienen dentro de ella.
    var bandeja = document.getElementById('pieces-container');
    if (bandeja) {
      var bw = bandeja.clientWidth, bh = bandeja.clientHeight;
      $('#pieces-container .puzzle-piece').each(function () {
        var l = parseFloat(this.style.left) || 0, t = parseFloat(this.style.top) || 0;
        this.style.left = Math.max(0, Math.min(l, bw - this.offsetWidth)) + 'px';
        this.style.top = Math.max(0, Math.min(t, bh - this.offsetHeight)) + 'px';
      });
    }
  }

  var temporizador = 0;
  /** Reescala tras una breve espera (agrupa la ráfaga de eventos de un arrastre del borde de la ventana). */
  function programar() {
    window.clearTimeout(temporizador);
    temporizador = window.setTimeout(function () { publicarAlturaHud(); reescalar(); }, 120);
  }
  window.addEventListener('resize', programar);
  // El HUD cambia de alto al partir en filas (≤719 px) o al cargar la tipografía: el tablero (que depende de ese alto) debe seguirlo.
  if (hud && 'ResizeObserver' in window) new ResizeObserver(function () { if (publicarAlturaHud()) programar(); }).observe(hud);
})();
