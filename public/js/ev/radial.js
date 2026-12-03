/* ==========================================================================
   EXPLORA VIVO · public/js/ev/radial.js
   Comportamiento del menú radial «girasol» (ver public/css/ev/radial.css).
   Sin librerías (sin jQuery); funciona igual en páginas con Bootstrap 4.

   Qué hace:
     · Construye el disco de cada ítem (span.ev-radial__disc > svg.ev-radial__icon
       con <use href="#i-<clave>">) y lo inserta ANTES de la etiqueta. El sprite
       debe estar inline en el documento (partial ev-sprite).
       La clave sale de data-icon (map|game|test|chat|timeline|trip).
     · Calcula la geometría del arco POR ÁNGULO y la publica como variables CSS
       (--x, --y, --i, --n en cada <li>; --ev-radial-r-eff en la capa).
     · Recorta el radio para que ningún ítem ni etiqueta salga del viewport
       (o del recuadro, en la variante --contained).
     · Abre/cierra: aria-expanded, aria-label cambiante, inert + aria-hidden en los ítems.
     · Teclado: Enter/Espacio abren (y llevan el foco al primer ítem), flechas
       recorren el arco, Inicio/Fin, Escape cierra y devuelve el foco al botón,
       Tab fuera del menú lo cierra. Clic fuera cierra.

   Marcado de un ítem (sin <img>):
     <a class="ev-radial__item" data-icon="map" href="…"><span class="ev-radial__label">Mapa</span></a>

   ACCIONES (sustituyen a los onclick inline):
     <a class="ev-radial__item" data-icon="chat" href="…" data-ev-accion="chat">…</a>
     EVRadial.registrarAccion('chat', function (item, evento) { mostrarChat(); });
     Al activar el ítem (clic/Enter) con una función registrada: preventDefault, se
     cierra el menú SIN devolver el foco al botón (la acción suele abrir otra cosa y
     debe poder gestionar el foco) y se llama a la función. Sin función registrada
     el enlace se comporta con normalidad (sigue su href), por lo que conviene un
     href de reserva razonable.
   Ítems con data-toggle="modal" (Bootstrap 4): se cierra el menú y se deja que
   Bootstrap abra el modal; NO se llama a preventDefault ni se detiene la propagación.

   API (window.EVRadial):
     EVRadial.init(root)                 enlaza un menú (se llama sola para [data-ev-radial])
     EVRadial.open(root, {focus:true|false})
     EVRadial.close(root, {returnFocus:true|false})
     EVRadial.toggle(root)
     EVRadial.layout(root)               recalcula la geometría (también al redimensionar)
     EVRadial.registrarAccion(nombre, fn) registra la función de un data-ev-accion
   Eventos (burbujean desde la capa): «ev-radial:open» y «ev-radial:close».

   Atributos opcionales de la capa:
     data-side="left"     FAB abajo a la izquierda, arco espejado
     data-arc="90"        apertura del arco en grados (por defecto 90 = cuarto de círculo)
     data-radius="210"    radio base en px (por defecto el de --ev-radial-r)

   Qué NO hacer:
     · No añadir <img> a los ítems (el estilo con PNG se retiró).
     · No usar onclick inline en los ítems: usar data-ev-accion + registrarAccion.
     · No llamar a stopPropagation en los ítems data-toggle="modal".

   ES5 + un poco de ES2015 soportado por todos los navegadores actuales.
   ========================================================================== */
(function () {
  'use strict';

  var MARGIN = 8;          // aire mínimo entre cualquier ítem y el borde
  var LABEL_ROOM = 36;     // alto reservado para la etiqueta de los ítems de arriba
  var instances = [];
  var acciones = {};       // nombre → función registrada con registrarAccion

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var XLINK_NS = 'http://www.w3.org/1999/xlink';

  /** Clave de icono de un ítem (atributo data-icon del enlace). */
  function iconKey(item) {
    return item.getAttribute('data-icon') || '';
  }

  /**
   * Construye (una sola vez por ítem) el disco con el icono del sprite inline y lo
   * inserta antes de la etiqueta (o al principio si no hay etiqueta).
   */
  function buildDiscs(inst) {
    inst.items.forEach(function (item) {
      if (item.querySelector('.ev-radial__disc')) return;
      var key = iconKey(item);
      var disc = document.createElement('span');
      disc.className = 'ev-radial__disc';
      disc.setAttribute('aria-hidden', 'true');
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'ev-radial__icon');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      var use = document.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', '#i-' + key);
      use.setAttributeNS(XLINK_NS, 'xlink:href', '#i-' + key);   // navegadores antiguos
      svg.appendChild(use);
      disc.appendChild(svg);
      var label = item.querySelector('.ev-radial__label');
      item.insertBefore(disc, label || item.firstChild);
    });
  }

  /**
   * Registra la función de una acción (valor de data-ev-accion).
   * @param {string} nombre
   * @param {function(Element, Event)} fn recibe el ítem y el evento de clic
   */
  function registrarAccion(nombre, fn) {
    if (typeof nombre !== 'string' || typeof fn !== 'function') return;
    acciones[nombre] = fn;
  }

  function px(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }
  function toRad(d) { return d * Math.PI / 180; }

  /** Crea el estado de un menú y enlaza sus eventos. */
  function init(root) {
    if (!root || root._evRadial) return root && root._evRadial;
    var fab = root.querySelector('.ev-radial__fab');
    var nav = root.querySelector('.ev-radial__nav');
    var anchor = root.querySelector('.ev-radial__anchor');
    if (!fab || !nav || !anchor) return null;

    var lis = Array.prototype.slice.call(root.querySelectorAll('.ev-radial__li'));
    var items = Array.prototype.slice.call(root.querySelectorAll('.ev-radial__item'));
    var inst = { root: root, fab: fab, nav: nav, anchor: anchor, lis: lis, items: items, open: false, raf: 0 };
    root._evRadial = inst;
    instances.push(inst);

    // Un único estilo: discos de color con icono (se construyen aquí, una vez)
    buildDiscs(inst);

    // Relación botón ↔ menú (por si el marcado no la trae)
    if (!nav.id) nav.id = 'ev-radial-nav-' + instances.length;
    if (!fab.getAttribute('aria-controls')) fab.setAttribute('aria-controls', nav.id);
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-label', 'Abrir menú de opciones');
    setClosedA11y(inst);

    /* ---- Botón ---- */
    fab.addEventListener('click', function (e) {
      if (inst.open) close(root, { returnFocus: true });
      else open(root, { focus: e.detail === 0 });       // detail 0 = activado con teclado
    });
    fab.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
        e.preventDefault();
        if (!inst.open) open(root, { focus: false });
        focusItem(inst, 0);
      }
    });

    /* ---- Ítems: flechas, Inicio/Fin, Tab ---- */
    nav.addEventListener('keydown', function (e) {
      var idx = items.indexOf(document.activeElement);
      if (idx < 0) return;
      var k = e.key, side = root.getAttribute('data-side') === 'left' ? -1 : 1;
      var next = null;
      // El arco va de «arriba» (primer ítem) a «lado» (último). Siguiente = hacia abajo/hacia el lado.
      // Derecha-FAB: ← y ↓ avanzan, → y ↑ retroceden. Izquierda-FAB (espejo): → y ↓ avanzan, ← y ↑ retroceden.
      if (k === 'ArrowDown' || (side === 1 && k === 'ArrowLeft') || (side === -1 && k === 'ArrowRight')) next = (idx + 1) % items.length;
      else if (k === 'ArrowUp' || (side === 1 && k === 'ArrowRight') || (side === -1 && k === 'ArrowLeft')) next = (idx - 1 + items.length) % items.length;
      else if (k === 'Home') next = 0;
      else if (k === 'End') next = items.length - 1;
      else if (k === 'Tab' && !e.shiftKey && idx === items.length - 1) { close(root, { returnFocus: false }); return; }
      else return;
      e.preventDefault();
      items[next].focus();
    });

    /* ---- Acciones registradas y modales de Bootstrap ---- */
    nav.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a.ev-radial__item, .ev-radial__item') : null;
      if (!a || !nav.contains(a)) return;
      var nombre = a.getAttribute('data-ev-accion');
      var fn = nombre && acciones[nombre];
      if (fn) {
        e.preventDefault();
        // Sin devolver el foco al botón: la acción abre otra cosa y gestiona su propio foco
        close(root, { returnFocus: false });
        fn(a, e);
        return;
      }
      if (a.getAttribute('data-toggle') === 'modal') {
        // Solo cerrar: Bootstrap (delegado en document) abre el modal; no se detiene el evento
        close(root, { returnFocus: false });
      }
    });


    /* ---- Foco que sale del menú hacia otro control: cerrar ---- */
    root.addEventListener('focusout', function (e) {
      if (!inst.open) return;
      var to = e.relatedTarget;
      // El recorrido guiado (driver.js) lleva el foco a su popover: eso no debe cerrar el menú que está señalando.
      if (to && to.closest && to.closest('.driver-popover')) return;
      if (to && !anchor.contains(to)) close(root, { returnFocus: false });
    });

    layout(root);
    return inst;
  }

  /* ------------------------------------------------------------------------
     Geometría
     Cada ítem i de n va en el ángulo φ_i = i · arco/(n−1), medido desde la
     vertical («arriba») hacia el lado. Con el FAB a la derecha el arco gira
     hacia la izquierda; con el FAB a la izquierda, hacia la derecha:
        x = ∓ R · sen φ      y = −R · cos φ      (desde el centro del FAB)
     Los ítems con φ < 45° llevan la etiqueta encima; el resto, hacia fuera.
     ------------------------------------------------------------------------ */
  function layout(root) {
    var inst = root._evRadial;
    if (!inst) return;
    var cs = window.getComputedStyle(root);
    var n = inst.lis.length;
    if (!n) return;

    var arc = px(root.getAttribute('data-arc'), 90);
    var step = n > 1 ? arc / (n - 1) : 0;
    var size = px(cs.getPropertyValue('--ev-radial-item-size'), 60);
    var base = px(root.getAttribute('data-radius'), px(cs.getPropertyValue('--ev-radial-r'), 210));
    var dirX = root.getAttribute('data-side') === 'left' ? 1 : -1;     // hacia dónde se abre el arco

    // Límites: el viewport, o el recuadro si el menú está contenido en uno
    var contained = root.classList.contains('ev-radial--contained');
    var b = contained
      ? root.getBoundingClientRect()
      : { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: window.innerHeight };
    var f = inst.fab.getBoundingClientRect();
    var cx = f.left + f.width / 2, cy = f.top + f.height / 2;

    // Radio máximo para que el ítem más lejano en cada eje quede dentro (con su margen)
    var sinMax = Math.sin(toRad(Math.min(arc, 90)));
    var availX = (dirX < 0 ? cx - b.left : b.right - cx) - size / 2 - MARGIN;
    var availY = cy - b.top - size / 2 - MARGIN - LABEL_ROOM;
    var R = Math.min(base, availX / (sinMax || 1), availY);
    // Radio mínimo: que los ítems vecinos no se toquen (cuerda ≥ tamaño + 2 px). Se deriva del número de ítems:
    // con 5 ítems (paso de 22,5°) sale ≈159 px; con 6 (18°) eran ≈198 px.
    var chord = step ? 2 * Math.sin(toRad(step / 2)) : 0;
    if (chord) R = Math.max(R, (size + 2) / chord);
    R = Math.round(R);

    root.style.setProperty('--ev-radial-r-eff', R + 'px');
    inst.radius = R;

    inst.lis.forEach(function (li, i) {
      var phi = i * step;
      var x = dirX * R * Math.sin(toRad(phi));
      var y = -R * Math.cos(toRad(phi));
      li.style.setProperty('--x', x.toFixed(1) + 'px');
      li.style.setProperty('--y', y.toFixed(1) + 'px');
      li.style.setProperty('--i', String(i));
      li.style.setProperty('--n', String(n));
      // Las etiquetas de arriba se abren en abanico (desplazamiento horizontal ∝ sen φ) para no pisarse
      li.style.setProperty('--lx', (dirX * Math.sin(toRad(phi)) * 28).toFixed(1) + 'px');
      li.setAttribute('data-lp', phi < 45 ? 'up' : 'side');
      li.setAttribute('data-phi', String(Math.round(phi)));
    });
  }

  /* ------------------------------------------------------------------------
     Abrir / cerrar
     ------------------------------------------------------------------------ */
  function setClosedA11y(inst) {
    inst.nav.setAttribute('inert', '');
    inst.nav.setAttribute('aria-hidden', 'true');
  }

  function open(root, opts) {
    var inst = root._evRadial || init(root);
    if (!inst || inst.open) return;
    opts = opts || {};
    layout(root);                                   // por si cambió el viewport desde el último cálculo
    inst.open = true;
    root.classList.add('is-open');
    inst.nav.removeAttribute('inert');
    inst.nav.removeAttribute('aria-hidden');
    inst.fab.setAttribute('aria-expanded', 'true');
    inst.fab.setAttribute('aria-label', 'Cerrar menú de opciones');
    if (opts.focus) focusItem(inst, 0);
    root.dispatchEvent(new CustomEvent('ev-radial:open', { bubbles: true }));
  }

  function close(root, opts) {
    var inst = root._evRadial;
    if (!inst || !inst.open) return;
    opts = opts || {};
    inst.open = false;
    root.classList.remove('is-open');
    // Primero se mueve el foco al botón y luego se hace inert (inert sobre el foco lo pierde)
    if (opts.returnFocus) inst.fab.focus({ preventScroll: true });
    setClosedA11y(inst);
    inst.fab.setAttribute('aria-expanded', 'false');
    inst.fab.setAttribute('aria-label', 'Abrir menú de opciones');
    root.dispatchEvent(new CustomEvent('ev-radial:close', { bubbles: true }));
  }

  function toggle(root) {
    var inst = root._evRadial || init(root);
    if (!inst) return;
    if (inst.open) close(root, { returnFocus: true }); else open(root, {});
  }

  function focusItem(inst, i) {
    // El <nav> sale de inert en open(): un fotograma después ya acepta foco
    var el = inst.items[i];
    if (!el) return;
    el.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------------
     Eventos globales (uno solo para todos los menús)
     ------------------------------------------------------------------------ */
  // Escape: cierra el menú abierto y devuelve el foco al botón
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    for (var i = 0; i < instances.length; i++) {
      if (instances[i].open) {
        // Otros manejadores de Escape de la página (tarjetas, tour) no deben actuar a la vez
        e.preventDefault();
        e.stopImmediatePropagation();
        close(instances[i].root, { returnFocus: true });
        return;
      }
    }
  }, true);

  // Clic/toque fuera del botón y los ítems (el velo lo cubre, pero el modo --contained no cubre toda la página)
  document.addEventListener('pointerdown', function (e) {
    // Los clics en el popover/overlay del recorrido guiado (driver.js) no cuentan como «fuera»: si no, cada «Siguiente»
    // cerraría y reabriría el menú. El cierre del tour ya lo gestiona tutorial.js.
    if (e.target.closest && e.target.closest('.driver-popover, .driver-overlay')) return;
    for (var i = 0; i < instances.length; i++) {
      var inst = instances[i];
      if (inst.open && !(e.target.closest && e.target.closest('.ev-radial__anchor') === inst.anchor)) {
        close(inst.root, { returnFocus: false });
      }
    }
  }, true);

  // Redimensionado: recalcular (agrupado en un fotograma)
  window.addEventListener('resize', function () {
    instances.forEach(function (inst) {
      if (inst.raf) return;
      inst.raf = window.requestAnimationFrame(function () { inst.raf = 0; layout(inst.root); });
    });
  });

  function initAll() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ev-radial]'), init);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll); else initAll();
  // Las fuentes cambian el ancho de las etiquetas, no la geometría; aun así se recalcula al cargar todo
  window.addEventListener('load', function () { instances.forEach(function (inst) { layout(inst.root); }); });

  window.EVRadial = { init: init, open: open, close: close, toggle: toggle, layout: layout, registrarAccion: registrarAccion };
})();
