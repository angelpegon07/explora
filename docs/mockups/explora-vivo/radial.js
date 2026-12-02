/* ==========================================================================
   EXPLORA VIVO · radial.js
   Comportamiento del menú radial «girasol» (ver radial.css y README).

   Qué hace:
     · Calcula la geometría del arco POR ÁNGULO y la publica como variables CSS
       (--x, --y, --i, --n en cada <li>; --ev-radial-r-eff en la capa).
     · Recorta el radio para que ningún ítem ni etiqueta salga del viewport
       (o del recuadro, en la variante --contained).
     · Abre/cierra: aria-expanded, aria-label, inert + aria-hidden en los ítems.
     · Teclado: Enter/Espacio abren (y llevan el foco al primer ítem), flechas
       recorren el arco, Inicio/Fin, Escape cierra y devuelve el foco al botón,
       Tab fuera del menú lo cierra. Clic fuera cierra.
     · Enlaces con data-ev-radial-toast="Mensaje": no navegan, lanzan un aviso
       (EVMockup.toast) y cierran el menú.

   API (window.EVRadial):
     EVRadial.init(root)      enlaza un menú (se llama solo para [data-ev-radial])
     EVRadial.open(root, {focus:true|false})
     EVRadial.close(root, {returnFocus:true|false})
     EVRadial.toggle(root)
     EVRadial.layout(root)    recalcula la geometría (se llama sola al redimensionar)
   Eventos (burbujean desde la capa): «ev-radial:open» y «ev-radial:close».

   Estilo de los ítems (variante «ilustrada» predeterminada o «plana»):
     data-style="illustrated|flat"  en la capa (o clase ev-radial--flat). Si la capa lo trae
                          en el HTML, queda FIJA (demos de comparación) y no sigue al estilo global.
     Estilo global (las capas sin data-style): parámetro de URL ?menu=plano | ?menu=ilustrado
                          (también flat / illustrated) en CUALQUIER maqueta; se guarda en
                          sessionStorage («ev-radial-style») para mantenerlo al navegar. Sin nada,
                          «ilustrado».
     EVRadial.getStyle()            estilo global actual
     EVRadial.setStyle(style, {persist:true|false})  lo cambia y lo aplica a todas las capas no fijas
     Controles: cualquier [data-ev-radial-style="flat|illustrated"] (chips con aria-pressed)
                          llama a setStyle y refleja el estado.
     Las <img> de las ilustraciones llevan data-src (no src) y data-icon="map|game|test|chat|timeline|trip":
     en modo plano NO se pide ninguna PNG (solo se asigna src al pasar a ilustrado) y se construye un
     disco con el icono del sprite icons.svg; en modo ilustrado no se construye el disco.
     Evento global «ev-radial:style» (en document, detail.style).

   Atributos opcionales de la capa:
     data-side="left"     FAB abajo a la izquierda, arco espejado
     data-arc="90"        apertura del arco en grados (por defecto 90 = cuarto de círculo)
     data-radius="210"    radio base en px (por defecto el de --ev-radial-r)

   Sin librerías. ES5 + un poco de ES2015 soportado por todos los navegadores actuales.
   ========================================================================== */
(function () {
  'use strict';

  var MARGIN = 8;          // aire mínimo entre cualquier ítem y el borde
  var LABEL_ROOM = 36;     // alto reservado para la etiqueta de los ítems de arriba
  var instances = [];

  var STYLE_KEY = 'ev-radial-style';
  var DEFAULT_STYLE = 'illustrated';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var XLINK_NS = 'http://www.w3.org/1999/xlink';

  /** Acepta plano/flat e ilustrado/illustrated; cualquier otra cosa → null. */
  function normalizeStyle(v) {
    v = String(v == null ? '' : v).toLowerCase();
    if (v === 'plano' || v === 'flat') return 'flat';
    if (v === 'ilustrado' || v === 'illustrated') return 'illustrated';
    return null;
  }

  /** Estilo global: ?menu= (y se guarda) > sessionStorage > ilustrado. Storage siempre con try/catch. */
  function resolveGlobalStyle() {
    var fromUrl = null;
    try { fromUrl = normalizeStyle(new URLSearchParams(window.location.search).get('menu')); } catch (e) {}
    if (fromUrl) {
      try { window.sessionStorage.setItem(STYLE_KEY, fromUrl); } catch (e) {}
      return fromUrl;
    }
    try {
      var saved = normalizeStyle(window.sessionStorage.getItem(STYLE_KEY));
      if (saved) return saved;
    } catch (e) {}
    return DEFAULT_STYLE;
  }
  var globalStyle = resolveGlobalStyle();

  /** Clave de icono de un ítem (data-icon de la <img>, o data-ev-icon del enlace). */
  function iconKey(item) {
    var img = item.querySelector('.ev-radial__img');
    return (img && img.getAttribute('data-icon')) || item.getAttribute('data-ev-icon') || '';
  }

  /** Modo plano: construye (una vez) el disco con el icono del sprite. NO toca las <img>. */
  function buildFlat(inst) {
    inst.items.forEach(function (item) {
      var key = iconKey(item);
      if (key) item.setAttribute('data-ev-icon', key);       // CSS elige el color por este atributo
      if (item.querySelector('.ev-radial__disc')) return;
      var disc = document.createElement('span');
      disc.className = 'ev-radial__disc';
      disc.setAttribute('aria-hidden', 'true');
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'ev-radial__icon');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      var use = document.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', 'icons.svg#i-' + key);
      use.setAttributeNS(XLINK_NS, 'xlink:href', 'icons.svg#i-' + key);
      svg.appendChild(use);
      disc.appendChild(svg);
      item.insertBefore(disc, item.firstChild);
    });
  }

  /** Modo ilustrado: asigna src a las <img> la primera vez (hasta entonces no se descargan). */
  function buildIllustrated(inst) {
    inst.items.forEach(function (item) {
      var img = item.querySelector('.ev-radial__img');
      if (img && !img.getAttribute('src') && img.getAttribute('data-src')) img.setAttribute('src', img.getAttribute('data-src'));
    });
  }

  /** Aplica un estilo a una capa: atributo data-style + marcado necesario. */
  function applyStyle(root, style) {
    var inst = root._evRadial;
    if (!inst) return;
    if (style === 'flat') buildFlat(inst); else buildIllustrated(inst);
    inst.style = style;
    root.setAttribute('data-style', style);
  }

  function getStyle() { return globalStyle; }

  /** Cambia el estilo global y lo aplica a las capas que no lo traen fijo. */
  function setStyle(style, opts) {
    var s = normalizeStyle(style);
    if (!s) return;
    globalStyle = s;
    if (!opts || opts.persist !== false) { try { window.sessionStorage.setItem(STYLE_KEY, s); } catch (e) {} }
    instances.forEach(function (inst) { if (!inst.fixedStyle) applyStyle(inst.root, s); });
    syncStyleControls();
    document.dispatchEvent(new CustomEvent('ev-radial:style', { detail: { style: s } }));
  }

  /** Refleja el estilo global en los controles [data-ev-radial-style] (chips de selección única). */
  function syncStyleControls() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ev-radial-style]'), function (c) {
      c.setAttribute('aria-pressed', normalizeStyle(c.getAttribute('data-ev-radial-style')) === globalStyle ? 'true' : 'false');
    });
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

    // Estilo: fijo si la capa lo declara (data-style o clase --flat); si no, el global
    var own = normalizeStyle(root.getAttribute('data-style')) || (root.classList.contains('ev-radial--flat') ? 'flat' : null);
    inst.fixedStyle = !!own;
    applyStyle(root, own || globalStyle);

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

    /* ---- Enlaces de aviso («Disponible en la versión real») ---- */
    nav.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-ev-radial-toast]') : null;
      if (!a) return;
      e.preventDefault();
      close(root, { returnFocus: true });
      if (window.EVMockup && window.EVMockup.toast) window.EVMockup.toast(a.getAttribute('data-ev-radial-toast'), { type: 'info' });
    });

    /* ---- Foco que sale del menú hacia otro control: cerrar ---- */
    root.addEventListener('focusout', function (e) {
      if (!inst.open) return;
      var to = e.relatedTarget;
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
    // Radio mínimo: que los ítems vecinos no se toquen (cuerda ≥ tamaño + 2 px)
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

  // Controles de estilo (chips): el clic cambia el estilo. Se resincroniza en un macrotarea porque
  // mockup.js también alterna aria-pressed en los chips y su manejador puede ejecutarse después.
  document.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('[data-ev-radial-style]') : null;
    if (!c) return;
    setStyle(c.getAttribute('data-ev-radial-style'));
    window.setTimeout(syncStyleControls, 0);
  });

  function initAll() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ev-radial]'), init);
    syncStyleControls();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll); else initAll();
  // Las fuentes cambian el ancho de las etiquetas, no la geometría; aun así se recalcula al cargar todo
  window.addEventListener('load', function () { instances.forEach(function (inst) { layout(inst.root); }); });

  window.EVRadial = { init: init, open: open, close: close, toggle: toggle, layout: layout, getStyle: getStyle, setStyle: setStyle };
})();
