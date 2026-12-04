/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/puzzle/ev-puzzle.js  (piel «Explora vivo» del rompecabezas, fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Complemento PEQUEÑO y sin lógica de juego de script.js (además publica la altura real del HUD en <body>, ver publicarAlturaHud()). Hace dos cosas que el CSS solo no puede:
       1. Traslada el HUD propio (#pz-hud: tiempo #tiempo, #btn_ayuda, #btn_reiniciar y el #btn_salir oculto) al hueco
          #hud-stats del HUD del marco (header#hud). Se MUEVEN los nodos, no se copian: los manejadores que script.js
          ató con jQuery (`$('#btn_ayuda').click(...)`) y el `$('#tiempo').text(...)` del cronómetro siguen funcionando.
       2. Esparce las piezas con una animación y las deja libres (ver esparcirPiezas), y reescala el tablero en curso si cambia el tamaño de la ventana (girar el móvil, redimensionar el navegador).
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

  // Anota el ancho cuando script.js crea el tablero (seleccionar_nivel() llama a createPuzzle por nombre global)
  // y esparce las piezas con una animación (ver esparcirPiezas).
  if (typeof window.createPuzzle === 'function') {
    var crear = window.createPuzzle;
    window.createPuzzle = function () {
      var r = crear.apply(this, arguments);
      anchoRef = tablero.getBoundingClientRect().width;
      esparcirPiezas();
      return r;
    };
  }

  var MARGEN = 6;       // aire mínimo entre las piezas y el borde de la mesa, en px
  var PAUSA = 1100;     // tiempo que se ve la imagen completa antes de que las piezas salgan, en ms
  var DURACION = 950;   // vuelo de cada pieza, en ms
  var ESCALONADO = 450; // retraso máximo (aleatorio) entre unas piezas y otras, en ms

  var CABECERA = 26; // hueco superior de la mesa reservado a la etiqueta «Piezas»

  /**
   * Zona donde viven las piezas sueltas = el interior de la mesa (#pieces-container), menos la cabecera. Coordenadas de la mesa
   * (las `left`/`top` de una pieza se miden desde su borde interior). `ox`/`oy` = esquina interior de la mesa en la ventana.
   */
  function zonaDeJuego() {
    var mesa = document.getElementById('pieces-container');
    var r = mesa.getBoundingClientRect();
    return { x: 0, y: CABECERA, w: mesa.clientWidth, h: mesa.clientHeight - CABECERA, ox: r.left + mesa.clientLeft, oy: r.top + mesa.clientTop };
  }

  /**
   * Esparce TODAS las piezas por la mesa con una animación y las deja libres para moverlas DENTRO de ella.
   *
   * Antes las piezas se apilaban en una lista dentro de una bandeja con desplazamiento (no se veían todas a la vez). Ahora:
   *   1. Empiezan en su sitio, formando la imagen completa sobre el tablero (la pausa deja ver el resultado que hay que lograr).
   *   2. Salen volando, con retraso aleatorio cada una, a una posición de una rejilla irregular repartida por la mesa y
   *      mezclada al azar: se ven todas a la vez (la mesa es más grande que antes) y se tapan lo mínimo.
   *   3. Se pueden arrastrar libremente por la mesa (jQuery UI draggable con `stack`: la cogida pasa al frente). El tablero es
   *      solo para armar: una pieza soltada fuera de la mesa que no encaja en su casilla vuelve a donde estaba (script.js).
   * El vuelo usa Web Animations (solo `transform`): las `left`/`top` finales se asignan al instante y la animación parte del
   * desplazamiento hasta el sitio resuelto; al acabar no queda ningún estilo en línea. Con «movimiento reducido» no hay vuelo.
   */
  function esparcirPiezas() {
    var mesa = document.getElementById('pieces-container');
    if (!mesa) return;
    var piezas = Array.prototype.slice.call(mesa.querySelectorAll(':scope > .puzzle-piece'));
    var n = piezas.length;
    if (!n) return;
    var z = zonaDeJuego();
    var pw = parseFloat(piezas[0].style.width), ph = parseFloat(piezas[0].style.height);
    var rect = tablero.getBoundingClientRect();
    var baseX = rect.left - z.ox, baseY = rect.top - z.oy; // esquina del tablero en coordenadas de la mesa (puede ser negativa)

    // Rejilla de celdas con la proporción de la zona; se mezclan (Fisher-Yates) y cada pieza toma una, con holgura aleatoria.
    var columnas = Math.max(1, Math.ceil(Math.sqrt(n * z.w / z.h)));
    var filas = Math.ceil(n / columnas);
    var celdas = [];
    for (var c = 0; c < columnas * filas; c++) celdas.push(c);
    for (var i = celdas.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = celdas[i]; celdas[i] = celdas[j]; celdas[j] = t;
    }
    var cw = z.w / columnas, ch = z.h / filas;
    var reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animaciones = [];

    piezas.forEach(function (pieza, k) {
      var celda = celdas[k];
      var cx = (celda % columnas + 0.5) * cw, cy = (Math.floor(celda / columnas) + 0.5) * ch;
      var left = cx - pw / 2 + (Math.random() - 0.5) * cw * 0.5;
      var top = cy - ph / 2 + (Math.random() - 0.5) * ch * 0.5;
      left = Math.max(MARGEN, Math.min(left, z.w - pw - MARGEN)) + z.x;
      top = Math.max(MARGEN, Math.min(top, z.h - ph - MARGEN)) + z.y;
      pieza.style.left = left + 'px';
      pieza.style.top = top + 'px';
      $(pieza).data('initialLeft', left).data('initialTop', top);
      if (reducido || !pieza.animate) return;
      var dx = baseX + $(pieza).data('correctX') * pw - left;
      var dy = baseY + $(pieza).data('correctY') * ph - top;
      animaciones.push(pieza.animate(
        [{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'translate(0px, 0px)' }],
        { duration: DURACION, delay: PAUSA + Math.random() * ESCALONADO, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }
      ).finished);
    });

    if (animaciones.length) {
      mesa.classList.add('pz-animando');
      var terminar = function () { mesa.classList.remove('pz-animando'); };
      Promise.all(animaciones).then(terminar, terminar);
    }
  }

  /** Mantiene las piezas sueltas dentro de la mesa (tras reescalar, o si la ventana encoge). */
  function contenerPiezas() {
    var mesa = document.getElementById('pieces-container');
    if (!mesa) return;
    var z = zonaDeJuego();
    Array.prototype.forEach.call(mesa.querySelectorAll(':scope > .puzzle-piece'), function (pieza) {
      var l = parseFloat(pieza.style.left) || 0, t = parseFloat(pieza.style.top) || 0;
      pieza.style.left = Math.max(z.x, Math.min(l, z.x + z.w - pieza.offsetWidth)) + 'px';
      pieza.style.top = Math.max(z.y, Math.min(t, z.y + z.h - pieza.offsetHeight)) + 'px';
    });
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
    // La mesa no escala igual que el tablero: las piezas sueltas se mantienen dentro de la mesa.
    contenerPiezas();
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
