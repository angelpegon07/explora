/* ==========================================================================
   EXPLORA VIVO · public/juegos/juegos/banderas-color/banderas-piel.js  (fase 2)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Pega la piel «Explora vivo» (css/ev/piel-juego-banderas.css) a los dos juegos de la página («Pinta la bandera» y
     «Adivina la bandera») SIN cambiar su lógica (script.js). Se carga DESPUÉS de script.js. Usa jQuery (ya cargado por
     la página, con SU Bootstrap 4.6.2: no se mezcla con Bootstrap 5).

   QUÉ HACE
     1. HUD: envuelve la función global iniciarJuego(tipo) (la llaman las tarjetas del modal con onclick) para MOVER los
        nodos de la plantilla oculta (#bnd-hud-pinta o #bnd-hud-adivina) a #hud-stats del marco. Es appendChild, no
        clona: #pregunta, #pregunta_adivina, #timer_text_adivina, #correctas_adivina e #incorrectas_adivina conservan su
        id y a quien los actualiza (script.js los capturó con jQuery al cargar).
     2. Barras de progreso del HUD (--ev-p) y estado «poco tiempo» (≤ 1:00), leyendo los textos que ya escribe script.js.
     3. Teclado: paleta de colores, franjas de la bandera, banderas de «Adivina» y tarjetas del modal se activan con
        Enter/Espacio (equivale a su onclick en línea). La paleta marca aria-pressed según la clase `activo`.
     4. Modal de elección: Bootstrap no atrapa el foco (data-focus="false" en la vista, para que el HUD siga
        usable); al mostrarse se enfoca la primera tarjeta.
     5. Anuncia «Correcto»/«Incorrecto» a lectores de pantalla (EVJuego.anunciar, región #sr-live del marco).

   QUÉ NO HACER
     · No cambiar puntaje, tiempos ni guardado: eso es de script.js.
     · El camino de TIEMPO AGOTADO de «Adivina» no guarda resultado (heredado de script.js); aquí no se toca.

   Índice
    0. Referencias
    1. HUD: mover nodos al elegir el juego
    2. Barras y poco tiempo
    3. Teclado y nombres accesibles
    4. Modal
    5. Anuncios
   ========================================================================== */
(function () {
  'use strict';
  if (typeof window.jQuery === 'undefined') return;
  var $ = window.jQuery;

  /* ---------------------------------------------------------------------
     0. Referencias
     --------------------------------------------------------------------- */
  var hud = document.getElementById('hud-stats');
  var paleta = document.querySelector('.paleta-colores');
  var bandera = document.getElementById('contenedor_bandera');
  var filaAdivina = document.getElementById('contenedor_banderas_row');
  if (!hud) return;

  /* ---------------------------------------------------------------------
     1. HUD: mover nodos al elegir el juego
     --------------------------------------------------------------------- */
  /** Vacía el hueco del HUD devolviendo cada hijo a su plantilla (por si se eligiera otro juego sin recargar). */
  function limpiarHud() {
    while (hud.firstElementChild) {
      var h = hud.firstElementChild;
      var casa = document.getElementById(h.getAttribute('data-bnd-casa') || '');
      (casa || document.body).appendChild(h);
    }
  }

  function moverAlHud(idPlantilla) {
    var origen = document.getElementById(idPlantilla);
    if (!origen) return;
    limpiarHud();
    while (origen.firstElementChild) {
      var n = origen.firstElementChild;
      n.setAttribute('data-bnd-casa', idPlantilla);
      hud.appendChild(n);
    }
    hud.hidden = false;
  }

  var iniciarOriginal = window.iniciarJuego;
  if (typeof iniciarOriginal === 'function') {
    // Las tarjetas llaman a iniciarJuego('adivina'|'pinta') por nombre global en su onclick: la envoltura se aplica sola.
    window.iniciarJuego = function (tipo) {
      moverAlHud(tipo === 'pinta' ? 'bnd-hud-pinta' : 'bnd-hud-adivina');
      return iniciarOriginal.apply(this, arguments);
    };
  }

  /* ---------------------------------------------------------------------
     2. Barras y poco tiempo
     --------------------------------------------------------------------- */
  function fijarBarra(id, fraccion) {
    var el = document.getElementById(id);
    if (el) el.style.setProperty('--ev-p', String(Math.max(0, Math.min(1, fraccion))));
  }

  // «Pinta»: avance = pregunta actual / 10 (script.js escribe el número en #pregunta).
  var pregunta = document.getElementById('pregunta');
  if (pregunta) {
    new MutationObserver(function () {
      fijarBarra('bnd-barra-pinta', (parseInt(pregunta.textContent, 10) || 0) / 10);
    }).observe(pregunta, { childList: true, characterData: true, subtree: true });
  }

  // «Adivina»: tiempo restante (mm:ss que escribe iniciarTimer) sobre 5 minutos; ≤ 1:00 se pone en alerta.
  var reloj = document.getElementById('timer_text_adivina');
  function sincronizarReloj() {
    var m = /^(\d+):(\d+)$/.exec((reloj.textContent || '').trim());
    if (!m) return;
    var s = (+m[1]) * 60 + (+m[2]);
    fijarBarra('bnd-barra-adivina', s / 300);
    var caja = document.getElementById('bnd-reloj');
    if (caja) caja.classList.toggle('is-low', s <= 60);
  }
  if (reloj) {
    sincronizarReloj();
    new MutationObserver(sincronizarReloj).observe(reloj, { childList: true, characterData: true, subtree: true });
  }

  /* ---------------------------------------------------------------------
     3. Teclado y nombres accesibles
     --------------------------------------------------------------------- */
  /** Las franjas de la bandera (divs con onclick) pasan a ser botones enfocables con nombre. */
  function prepararFranjas() {
    if (!bandera) return;
    Array.prototype.forEach.call(bandera.querySelectorAll('.seccion_bandera'), function (el, n) {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', 'Pintar la franja ' + (n + 1) + ' de la bandera');
    });
  }
  if (bandera) new MutationObserver(prepararFranjas).observe(bandera, { childList: true });

  // La paleta marca el color elegido (script.js solo le pone la clase `activo`).
  if (paleta) {
    new MutationObserver(function () {
      Array.prototype.forEach.call(paleta.querySelectorAll('.color'), function (c) {
        c.setAttribute('aria-pressed', c.classList.contains('activo') ? 'true' : 'false');
      });
    }).observe(paleta, { attributes: true, attributeFilter: ['class'], subtree: true });
  }

  // Enter / Espacio = clic en cualquiera de estos controles.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = e.target.closest ? e.target.closest('.color, .seccion_bandera, .bandera-adivinar, .cajon_juego') : null;
    if (!el) return;
    e.preventDefault();
    el.click();
  });

  /* ---------------------------------------------------------------------
     4. Modal de elección
     --------------------------------------------------------------------- */
  $('#myModal').on('shown.bs.modal', function () {
    var primera = document.querySelector('#myModal .cajon_juego');
    if (primera) primera.focus();
  });

  /* ---------------------------------------------------------------------
     5. Anuncios para lector de pantalla
     --------------------------------------------------------------------- */
  function anunciarSiHay(registros) {
    if (!window.EVJuego || !window.EVJuego.anunciar) return;
    registros.forEach(function (r) {
      Array.prototype.forEach.call(r.addedNodes, function (n) {
        if (!n.classList) return;
        if (n.classList.contains('bandera-correcta') || n.classList.contains('bandera-correcta-adivina')) window.EVJuego.anunciar('Correcto');
        else if (n.classList.contains('bandera-incorrecta') || n.classList.contains('bandera-incorrecta-adivina')) window.EVJuego.anunciar('Incorrecto');
      });
    });
  }
  // «Pinta»: el resultado se añade dentro del primer hijo de #contenedor_bandera; «Adivina»: dentro de cada columna.
  if (bandera) new MutationObserver(anunciarSiHay).observe(bandera, { childList: true, subtree: true });
  if (filaAdivina) new MutationObserver(anunciarSiHay).observe(filaAdivina, { childList: true, subtree: true });
})();
