/* ==========================================================================
   EXPLORA VIVO · public/js/ev/ui.js
   Utilidades reutilizables del sistema visual «Explora vivo». Sin librerías
   (sin jQuery) y sin build. Expone window.EV y se auto-enlaza con atributos data-ev-*:

     [data-ev-theme-toggle]        alterna tema claro/oscuro (localStorage 'ev-theme')
     [data-ev-open-dialog="id"]    abre <dialog id="id">
     [data-ev-open-sheet="id"]     abre la hoja .ev-sheet#id (data-ev-modal la fuerza modal)
     [data-ev-close]               cierra el diálogo/hoja que lo contiene
     [data-ev-toast="Mensaje"]     lanza un toast (data-type="success|error|info")
     [data-ev-confetti]            lanza confeti desde el propio elemento
     .ev-chip[aria-pressed]        se activa/desactiva al pulsar
       (con data-ev-single en el contenedor, solo uno activo a la vez)
     .ev-tabs[role=tablist]        pestañas con flechas ←/→, Inicio y Fin

   API (window.EV):
     prefersReducedMotion()  → boolean
     currentTheme()          → 'light' | 'dark' (el forzado o el del sistema)
     setTheme(theme)         aplica 'light' | 'dark' y lo recuerda
     toggleTheme()
     openDialog(idOElemento) / closeDialog(idOElemento)
     openSheet(idOElemento, {modal}) / closeSheet()
     toast(mensaje, {type, duration}) → elemento
     confetti(origen, {count}) → boolean (false con movimiento reducido)
     setProgress(elemento, razon0a1)

   ACCESIBILIDAD
     · Diálogos: foco al abrir y devuelto al cerrar; Escape y clic en el fondo cierran.
     · Hojas: foco inicial, Escape, Tab atrapado y velo si son modales; inert cerradas.
     · Toasts en una región aria-live (role="status"; "alert" para errores).
     · Pestañas con el patrón WAI-ARIA (activación automática).
     · Todo el movimiento respeta prefers-reduced-motion (confeti off, sin animación de cierre).

   REQUISITOS
     · Iconos: el sprite inline (partial ev-sprite) con ids #i-<clave>.
     · Estilos: public/css/ev/components.css (.ev-sheet, .ev-toast, .ev-confetti…).
     · Cargar este script con defer o al final del body; el tema guardado se aplica
       en el momento de ejecutarse (cárgalo en <head> con defer o inline antes del
       primer pintado si quieres evitar cualquier parpadeo).

   QUÉ NO HACER
     · No guardar nada distinto de 'dark'/'light' en 'ev-theme'.
     · No acceder a localStorage sin try/catch (puede lanzar en modo privado).
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var STORAGE_KEY = 'ev-theme';
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* ---------------------------------------------------------------------
     Utilidades
     --------------------------------------------------------------------- */
  var reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /** @returns {boolean} true si el usuario pide reducir el movimiento. */
  function prefersReducedMotion() {
    return !!(reducedQuery && reducedQuery.matches);
  }

  /** Lectura/escritura segura de localStorage (puede lanzar en modo privado). */
  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* sin persistencia */ }
  }

  function focusables(container) {
    return Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), function (el) {
      return !el.hasAttribute('inert') && el.offsetParent !== null || el === document.activeElement;
    });
  }

  /* ---------------------------------------------------------------------
     Tema claro/oscuro
     --------------------------------------------------------------------- */
  /** Tema efectivo: el forzado por data-theme o, si no, el del sistema. */
  function currentTheme() {
    var forced = root.getAttribute('data-theme');
    if (forced === 'dark' || forced === 'light') return forced;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function syncThemeButtons() {
    var dark = currentTheme() === 'dark';
    document.querySelectorAll('[data-ev-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      btn.setAttribute('aria-label', dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
      var use = btn.querySelector('use');
      if (use) use.setAttribute('href', '#' + (dark ? 'i-sun' : 'i-moon'));
    });
  }

  /** Aplica 'light' | 'dark' y lo recuerda. */
  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    storageSet(STORAGE_KEY, theme);
    syncThemeButtons();
  }

  function toggleTheme() {
    setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  }

  function initTheme() {
    var saved = storageGet(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
    syncThemeButtons();
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { syncThemeButtons(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    }
  }

  /* ---------------------------------------------------------------------
     Diálogo (<dialog>)
     --------------------------------------------------------------------- */
  var dialogReturnFocus = new WeakMap();

  function openDialog(id) {
    var dlg = typeof id === 'string' ? document.getElementById(id) : id;
    if (!dlg || dlg.open) return;
    dialogReturnFocus.set(dlg, document.activeElement);
    dlg.classList.remove('is-closing');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    var target = dlg.querySelector('[autofocus]') || dlg.querySelector('.ev-dialog__title') || dlg;
    if (target !== dlg && !target.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
  }

  function closeDialog(id) {
    var dlg = typeof id === 'string' ? document.getElementById(id) : id;
    if (!dlg || !dlg.open || dlg.classList.contains('is-closing')) return;
    var finish = function () {
      dlg.classList.remove('is-closing');
      if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
      var back = dialogReturnFocus.get(dlg);
      if (back && back.focus) back.focus({ preventScroll: true });
    };
    if (prefersReducedMotion()) { finish(); return; }
    dlg.classList.add('is-closing');
    var done = false;
    var once = function () { if (done) return; done = true; finish(); };
    dlg.addEventListener('animationend', once, { once: true });
    window.setTimeout(once, 400); // red de seguridad
  }

  function bindDialog(dlg) {
    // Escape (evento «cancel» nativo): cerrar con animación
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeDialog(dlg); });
    // Clic en el fondo (backdrop)
    dlg.addEventListener('click', function (e) { if (e.target === dlg) closeDialog(dlg); });
  }

  /* ---------------------------------------------------------------------
     Hoja lateral / inferior
     --------------------------------------------------------------------- */
  var activeSheet = null;
  var sheetReturnFocus = null;
  var scrim = null;

  function isMobileSheet() {
    return window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
  }

  function ensureScrim() {
    if (scrim) return scrim;
    scrim = document.createElement('div');
    scrim.className = 'ev-scrim';
    scrim.addEventListener('click', function () { closeSheet(); });
    document.body.appendChild(scrim);
    return scrim;
  }

  /**
   * Abre una hoja. En móvil siempre es modal (con velo); en escritorio es
   * no modal por defecto (el mapa sigue interactivo) salvo {modal:true}.
   */
  function openSheet(id, opts) {
    var sheet = typeof id === 'string' ? document.getElementById(id) : id;
    if (!sheet) return;
    if (activeSheet && activeSheet !== sheet) closeSheet(true);
    opts = opts || {};
    sheetReturnFocus = document.activeElement;
    activeSheet = sheet;
    var modal = !!opts.modal || isMobileSheet();
    sheet.dataset.modal = modal ? 'true' : 'false';
    sheet.setAttribute('aria-modal', modal ? 'true' : 'false');
    sheet.removeAttribute('inert');
    sheet.setAttribute('aria-hidden', 'false');
    if (modal) ensureScrim().classList.add('is-open');
    // Forzar el reflujo para que la transición de entrada se ejecute
    void sheet.offsetWidth;
    sheet.classList.add('is-open');
    var first = sheet.querySelector('[autofocus]') || sheet.querySelector('.ev-sheet__close') || focusables(sheet)[0] || sheet;
    if (first === sheet) sheet.setAttribute('tabindex', '-1');
    first.focus({ preventScroll: true });
  }

  function closeSheet(skipFocusReturn) {
    var sheet = activeSheet;
    if (!sheet) return;
    sheet.classList.remove('is-open');
    sheet.setAttribute('inert', '');
    sheet.setAttribute('aria-hidden', 'true');
    if (scrim) scrim.classList.remove('is-open');
    activeSheet = null;
    if (!skipFocusReturn && sheetReturnFocus && sheetReturnFocus.focus) sheetReturnFocus.focus({ preventScroll: true });
  }

  /* Escape cierra la hoja; Tab queda atrapado si es modal */
  document.addEventListener('keydown', function (e) {
    if (!activeSheet) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Tab' && activeSheet.dataset.modal === 'true') {
      var items = focusables(activeSheet);
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------------------------------------------------------------
     Chips activables
     --------------------------------------------------------------------- */
  function bindChips() {
    document.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.ev-chip[aria-pressed]') : null;
      if (!chip || chip.disabled) return;
      var group = chip.closest('[data-ev-single]');
      var willBeOn = chip.getAttribute('aria-pressed') !== 'true';
      if (group) {
        group.querySelectorAll('.ev-chip[aria-pressed]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      }
      chip.setAttribute('aria-pressed', willBeOn ? 'true' : 'false');
    });
  }

  /* ---------------------------------------------------------------------
     Pestañas (patrón WAI-ARIA con activación automática)
     --------------------------------------------------------------------- */
  function bindTabs(list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = t.getAttribute('aria-controls') && document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var i = tabs.indexOf(tab), n = tabs.length, next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % n];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + n) % n];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[n - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  }

  /* ---------------------------------------------------------------------
     Toasts
     --------------------------------------------------------------------- */
  var ICONS = { success: 'i-check-circle', error: 'i-x-circle', info: 'i-info' };

  /**
   * Muestra un aviso temporal.
   * @param {string} message
   * @param {{type?:'success'|'error'|'info', duration?:number}} [opts]
   */
  function toast(message, opts) {
    opts = opts || {};
    var type = opts.type || 'info';
    var region = document.querySelector('.ev-toast-region');
    if (!region) {
      region = document.createElement('div');
      region.className = 'ev-toast-region';
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'false');
      document.body.appendChild(region);
    }
    var el = document.createElement('div');
    el.className = 'ev-toast' + (type !== 'info' ? ' ev-toast--' + type : '');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      '<svg class="ev-icon" aria-hidden="true"><use href="#' + (ICONS[type] || ICONS.info) + '"/></svg>' +
      '<span class="ev-toast__text"></span>' +
      '<button type="button" class="ev-btn ev-btn--ghost ev-btn--sm ev-btn--icon" aria-label="Cerrar aviso">' +
      '<svg class="ev-icon" aria-hidden="true"><use href="#i-close"/></svg></button>';
    el.querySelector('.ev-toast__text').textContent = message;
    region.appendChild(el);

    var removed = false;
    function remove() {
      if (removed) return;
      removed = true;
      if (prefersReducedMotion()) { el.remove(); return; }
      el.classList.add('is-leaving');
      el.addEventListener('animationend', function () { el.remove(); }, { once: true });
      window.setTimeout(function () { el.remove(); }, 400);
    }
    el.querySelector('button').addEventListener('click', remove);
    window.setTimeout(remove, opts.duration || 4200);
    return el;
  }

  /* ---------------------------------------------------------------------
     Confeti (Web Animations API: solo transform y opacity)
     --------------------------------------------------------------------- */
  var CONFETTI_COLORS = ['#FFC83D', '#0E9F8E', '#2B7FDB', '#F0624D', '#2FB36B', '#C73E9A', '#8A4FD8', '#E8791C'];

  /**
   * Lanza confeti. Se desactiva con prefers-reduced-motion.
   * @param {Element|{x:number,y:number}} [origin] elemento o punto en px de viewport
   * @param {{count?:number}} [opts]
   * @returns {boolean} false si no se mostró (movimiento reducido o sin WAAPI)
   */
  function confetti(origin, opts) {
    if (prefersReducedMotion() || !Element.prototype.animate) return false;
    opts = opts || {};
    var count = opts.count || 36;
    var x = window.innerWidth / 2, y = window.innerHeight / 3;
    if (origin && origin.getBoundingClientRect) {
      var r = origin.getBoundingClientRect();
      x = r.left + r.width / 2; y = r.top + r.height / 2;
    } else if (origin && typeof origin.x === 'number') {
      x = origin.x; y = origin.y;
    }
    var layer = document.createElement('div');
    layer.className = 'ev-confetti';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    var remaining = count;
    for (var i = 0; i < count; i++) {
      var p = document.createElement('span');
      p.className = 'ev-confetti__piece';
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      if (i % 3 === 0) p.style.borderRadius = '50%';
      layer.appendChild(p);
      var angle = (-Math.PI / 2) + (Math.random() - 0.5) * Math.PI * 1.1;
      var speed = 140 + Math.random() * 260;
      var dx = Math.cos(angle) * speed;
      var dy = Math.sin(angle) * speed;
      var spin = (Math.random() - 0.5) * 900;
      var fall = 260 + Math.random() * 220;
      var anim = p.animate([
        { transform: 'translate(' + x + 'px,' + y + 'px) rotate(0deg) scale(1)', opacity: 1 },
        { transform: 'translate(' + (x + dx) + 'px,' + (y + dy) + 'px) rotate(' + spin / 2 + 'deg) scale(1)', opacity: 1, offset: 0.45 },
        { transform: 'translate(' + (x + dx * 1.2) + 'px,' + (y + dy + fall) + 'px) rotate(' + spin + 'deg) scale(0.8)', opacity: 0 }
      ], { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      anim.onfinish = function () {
        remaining -= 1;
        if (remaining === 0) layer.remove();
      };
    }
    return true;
  }

  /* ---------------------------------------------------------------------
     Progreso
     --------------------------------------------------------------------- */
  /** Fija el avance (0–1) de un .ev-progress y actualiza aria-valuenow. */
  function setProgress(el, ratio) {
    ratio = Math.max(0, Math.min(1, ratio));
    el.style.setProperty('--ev-p', String(ratio));
    el.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  }

  /* ---------------------------------------------------------------------
     Enlace automático por atributos data-ev-*
     --------------------------------------------------------------------- */
  function bindData() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-ev-theme-toggle],[data-ev-open-dialog],[data-ev-open-sheet],[data-ev-close],[data-ev-toast],[data-ev-confetti]') : null;
      if (!t) return;
      if (t.hasAttribute('data-ev-theme-toggle')) { toggleTheme(); return; }
      if (t.hasAttribute('data-ev-open-dialog')) { openDialog(t.getAttribute('data-ev-open-dialog')); return; }
      if (t.hasAttribute('data-ev-open-sheet')) {
        openSheet(t.getAttribute('data-ev-open-sheet'), { modal: t.hasAttribute('data-ev-modal') });
        return;
      }
      if (t.hasAttribute('data-ev-close')) {
        var dlg = t.closest('dialog');
        if (dlg) closeDialog(dlg); else closeSheet();
        return;
      }
      if (t.hasAttribute('data-ev-toast')) { toast(t.getAttribute('data-ev-toast'), { type: t.getAttribute('data-type') || 'info' }); return; }
      if (t.hasAttribute('data-ev-confetti')) { confetti(t); return; }
    });
  }

  function init() {
    initTheme();
    bindChips();
    bindData();
    document.querySelectorAll('dialog.ev-dialog').forEach(bindDialog);
    document.querySelectorAll('.ev-tabs[role="tablist"]').forEach(bindTabs);
    document.querySelectorAll('.ev-sheet:not(.is-open)').forEach(function (s) {
      s.setAttribute('inert', '');
      s.setAttribute('aria-hidden', 'true');
    });
  }

  window.EV = {
    prefersReducedMotion: prefersReducedMotion,
    currentTheme: currentTheme,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    openDialog: openDialog,
    closeDialog: closeDialog,
    openSheet: openSheet,
    closeSheet: closeSheet,
    toast: toast,
    confetti: confetti,
    setProgress: setProgress
  };

  // Aplicar el tema guardado lo antes posible (evita parpadeo) y enlazar al cargar el DOM
  try { var s0 = storageGet(STORAGE_KEY); if (s0 === 'dark' || s0 === 'light') root.setAttribute('data-theme', s0); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
