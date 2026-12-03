/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/completa/piel.js  (juego «Completa la oración», fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Pega la piel «Explora vivo» (css/ev/piel-juego-completa.css) al juego SIN tocar su lógica (script.js). Se carga
     DESPUÉS de script.js y solo OBSERVA el DOM que script.js ya modifica (clases `oculto`, `correcta`, `incorrecta`,
     hijos de #pregunta-actual y de #opciones-container) y lee sus variables globales (contador_juego, puntuacion,
     preguntasActuales, preguntaActualIndex, nivel_query, categoria_query) y su función global soltarOpcion().

   QUÉ HACE
     1. HUD: MUEVE (appendChild, no clona: los nodos conservan su id y a quien los actualiza) el contador de pregunta,
        el puntaje y el reloj desde #cmp-hud-origen al hueco #hud-stats del marco, y lo muestra solo durante la partida
        (cuando script.js quita la clase `oculto` de .game-header).
     2. Reloj: muestra el tiempo de partida (solo lectura de `contador_juego`, que ya cuenta script.js cada segundo).
     3. Puntos de avance (#cmp-pips): 10 puntos (actual / acierto / fallo) y contexto «Nivel · Categoría».
     4. Puntaje en vivo: script.js refresca #puntuacion-numero al mostrar la SIGUIENTE pregunta; aquí se escribe el
        mismo valor al responder, para que el HUD no vaya una pregunta atrasado.
     5. Opciones accesibles: cada .opcion pasa a ser un botón (tabindex, role, aria-disabled) que además de arrastrarse
        se elige con clic, Enter/Espacio o las teclas 1–4; reutiliza soltarOpcion() de script.js, así que las reglas de
        puntaje, el audio y el avance automático son exactamente los del arrastre.
     6. Retroalimentación: mensaje en #cmp-feedback (región role=status) y marca `is-wrong` en la opción fallada.

   QUÉ NO HACER
     · No cambiar el puntaje, los tiempos ni el avance: todo eso sigue en script.js.
     · No insertar texto de datos con innerHTML (solo textContent).

   Índice
    0. Utilidades y referencias
    1. HUD en el marco (mover nodos, visibilidad)
    2. Reloj de partida
    3. Puntos de avance y contexto
    4. Opciones accesibles (clic, teclado, arrastre)
    5. Estado de la respuesta (retroalimentación)
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     0. Utilidades y referencias
     --------------------------------------------------------------------- */
  var hud = document.getElementById('hud-stats');
  var origen = document.getElementById('cmp-hud-origen');
  var cabecera = document.querySelector('.game-header');
  var seccionJuego = document.getElementById('seccion-juego');
  var enunciado = document.getElementById('pregunta-actual');
  var opciones = document.getElementById('opciones-container');
  var feedback = document.getElementById('cmp-feedback');
  var pips = document.getElementById('cmp-pips');
  var contexto = document.getElementById('cmp-contexto');
  var reloj = document.getElementById('cmp-reloj-txt');
  var numeroPregunta = document.getElementById('pregunta-actual-numero');
  var puntaje = document.getElementById('puntuacion-numero');
  if (!hud || !origen || !cabecera || !seccionJuego || !enunciado || !opciones) return;

  var TOTAL = 10;

  /**
   * Lectura de las variables globales de script.js. Las declaradas con `let` (puntuacion, preguntasActuales,
   * preguntaActualIndex) NO son propiedades de window, pero sí son visibles por su nombre desde otro script clásico;
   * `typeof` evita el ReferenceError si el nombre no existiera. Sin eval (la CSP del sitio no lo permite).
   */
  var leer = {
    contador: function () { return typeof contador_juego !== 'undefined' ? contador_juego : 0; },
    nivel: function () { return typeof nivel_query !== 'undefined' ? nivel_query : ''; },
    categoria: function () { return typeof categoria_query !== 'undefined' ? categoria_query : ''; },
    puntos: function () { return typeof puntuacion !== 'undefined' ? puntuacion : 0; },
    pregunta: function () {
      return (typeof preguntasActuales !== 'undefined' && typeof preguntaActualIndex !== 'undefined') ? preguntasActuales[preguntaActualIndex] : null;
    }
  };

  /* ---------------------------------------------------------------------
     1. HUD en el marco
     --------------------------------------------------------------------- */
  var movido = false;

  /** Mueve los nodos de estadísticas al HUD (una sola vez). */
  function moverAlHud() {
    if (movido) return;
    while (origen.firstElementChild) hud.appendChild(origen.firstElementChild);
    movido = true;
  }

  /** Muestra el HUD propio solo mientras hay partida (script.js alterna `oculto` en .game-header). */
  function sincronizarHud() {
    var jugando = !cabecera.classList.contains('oculto');
    if (jugando) moverAlHud();
    hud.hidden = !jugando;
    if (jugando) {
      pintarContexto();
      construirPips();
      marcarPipActual();
      actualizarReloj();
    }
  }
  new MutationObserver(sincronizarHud).observe(cabecera, { attributes: true, attributeFilter: ['class'] });

  /* ---------------------------------------------------------------------
     2. Reloj de partida (solo lectura de contador_juego)
     --------------------------------------------------------------------- */
  function actualizarReloj() {
    if (!reloj) return;
    var s = Number(leer.contador()) || 0;
    reloj.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  window.setInterval(function () { if (!hud.hidden) actualizarReloj(); }, 500);

  /* ---------------------------------------------------------------------
     3. Puntos de avance y contexto
     --------------------------------------------------------------------- */
  function pintarContexto() {
    if (!contexto) return;
    var partes = [leer.nivel(), leer.categoria()].filter(Boolean);
    contexto.textContent = partes.join(' · ');
  }

  /** (Re)crea los 10 puntos al empezar una partida; es decorativo (aria-hidden): el contador del HUD ya lo dice. */
  function construirPips() {
    if (!pips) return;
    pips.textContent = '';
    for (var i = 0; i < TOTAL; i++) {
      var li = document.createElement('li');
      li.className = 'jv-pip';
      pips.appendChild(li);
    }
  }

  function indiceActual() {
    return Math.max(0, (parseInt(numeroPregunta && numeroPregunta.textContent, 10) || 1) - 1);
  }

  function marcarPipActual() {
    if (!pips) return;
    var i = indiceActual();
    Array.prototype.forEach.call(pips.children, function (li, n) {
      li.classList.toggle('is-current', n === i);
    });
  }

  /* ---------------------------------------------------------------------
     4. Opciones accesibles
     --------------------------------------------------------------------- */
  /** ¿Se puede responder todavía? (script.js pone draggable=false en las opciones al responder.) */
  function opcionesActivas() {
    var lista = opciones.querySelectorAll('.opcion');
    return lista.length > 0 && lista[0].draggable === true;
  }

  /** Cada opción nueva se vuelve un botón enfocable. */
  function prepararOpciones() {
    Array.prototype.forEach.call(opciones.querySelectorAll('.opcion'), function (op, n) {
      op.setAttribute('role', 'button');
      op.setAttribute('tabindex', '0');
      op.setAttribute('aria-disabled', 'false');
      op.setAttribute('data-clave', String(n + 1));
      // Nombre accesible = solo la respuesta (la letra A–D es contenido generado por CSS y no debe leerse).
      op.setAttribute('aria-label', op.textContent);
    });
    if (feedback) feedback.textContent = '';
    feedback && feedback.classList.remove('is-ok', 'is-bad');
    marcarPipActual();
  }

  /** Elige una opción como si se hubiera soltado en el hueco (misma ruta que el arrastre: soltarOpcion). */
  function responder(op) {
    var hueco = document.getElementById('espacio-respuesta');
    if (!op || !hueco || !opcionesActivas() || typeof window.soltarOpcion !== 'function') return;
    op.classList.add('arrastrando'); // igual que iniciarArrastre: marca cuál se eligió
    window.soltarOpcion({
      preventDefault: function () {},
      dataTransfer: { getData: function () { return op.textContent; } },
      target: hueco
    });
  }

  opciones.addEventListener('click', function (e) {
    var op = e.target.closest ? e.target.closest('.opcion') : null;
    if (op) responder(op);
  });
  opciones.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var op = e.target.closest ? e.target.closest('.opcion') : null;
    if (!op) return;
    e.preventDefault();
    responder(op);
  });
  // Atajos 1–4 (la sección de partida visible y sin escribir en un campo).
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || seccionJuego.classList.contains('oculto')) return;
    if (/^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '')) return;
    var op = /^[1-9]$/.test(e.key) ? opciones.querySelector('.opcion[data-clave="' + e.key + '"]') : null;
    if (op) responder(op);
  });
  // Un arrastre cancelado (soltar fuera del hueco) no debe dejar la opción «marcada como elegida».
  opciones.addEventListener('dragend', function (e) {
    var op = e.target.closest ? e.target.closest('.opcion') : null;
    if (op && op.draggable === true) op.classList.remove('arrastrando');
  });

  /* ---------------------------------------------------------------------
     5. Estado de la respuesta
     --------------------------------------------------------------------- */
  /** script.js añade `correcta`/`incorrecta` al hueco al verificar: de ahí salen el puntaje, el punto y el mensaje. */
  function alResponder(hueco) {
    var acierto = hueco.classList.contains('correcta');
    var i = indiceActual();
    if (pips && pips.children[i]) {
      pips.children[i].classList.remove('is-current');
      pips.children[i].classList.add(acierto ? 'is-ok' : 'is-bad');
    }
    if (puntaje) puntaje.textContent = leer.puntos(); // mismo valor que escribirá script.js en la siguiente pregunta

    Array.prototype.forEach.call(opciones.querySelectorAll('.opcion'), function (op) {
      op.setAttribute('aria-disabled', 'true');
      if (op.classList.contains('arrastrando') && !op.classList.contains('correcta')) op.classList.add('is-wrong');
    });

    if (feedback) {
      var p = leer.pregunta();
      feedback.classList.toggle('is-ok', acierto);
      feedback.classList.toggle('is-bad', !acierto);
      feedback.textContent = acierto
        ? '¡Correcto! +10 puntos'
        : 'Casi. La respuesta era «' + (p ? p.respuesta : '') + '».';
    }
  }

  // Pregunta nueva: se rehacen el hueco y las opciones.
  new MutationObserver(prepararOpciones).observe(opciones, { childList: true });

  // Respuesta: cambio de clase en el hueco (subárbol del enunciado; el hueco se vuelve a crear en cada pregunta).
  new MutationObserver(function (lista) {
    for (var i = 0; i < lista.length; i++) {
      var t = lista[i].target;
      if (t.classList && t.classList.contains('espacio-arrastrable') && (t.classList.contains('correcta') || t.classList.contains('incorrecta'))) {
        alResponder(t);
        return;
      }
    }
  }).observe(enunciado, { attributes: true, attributeFilter: ['class'], subtree: true });

  // Por si la partida ya estuviera en marcha al cargar este script (no ocurre hoy; es barato).
  sincronizarHud();
})();
