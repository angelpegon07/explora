/* ==========================================================================
   EXPLORA VIVO · portada.js
   Lógica de la portada: lienzo del mapa (arrastre, zoom, límites), pines con
   filtro por categoría, buscador con sugerencias, tarjeta anclada, aviso
   inicial, tour y ajustes de accesibilidad. Sin librerías. Depende de
   window.EVMockup (mockup.js) para diálogos, avisos y confeti.

   Datos de ejemplo: capitales reales; el resto de valores son cualitativos
   (alta/media/baja…) y se rotulan como «Datos de ejemplo».
   ========================================================================== */
(function () {
  'use strict';

  var EV = window.EVMockup;
  var root = document.documentElement;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ------------------------------------------------------------------------
     Datos
     ------------------------------------------------------------------------ */
  /** Relación de aspecto del mapa (3800 × 4008). */
  var MAP_RATIO = 3800 / 4008;

  var CATS = {
    1: { name: 'Departamentos', emoji: '🗺️' },
    2: { name: 'Etnias', emoji: '🪶' },
    3: { name: 'Sitios de interés', emoji: '🏞️' },
    4: { name: 'Gastronomía', emoji: '🍲' },
    5: { name: 'Festividades', emoji: '🎉' },
    6: { name: 'Música y danza', emoji: '🎶' },
    7: { name: 'Personajes célebres', emoji: '⭐' },
    8: { name: 'Artesanías', emoji: '🧺' },
    9: { name: 'Fauna', emoji: '🦜' },
    10: { name: 'Flora', emoji: '🌿' },
    11: { name: 'Economía', emoji: '☕' }
  };

  /* Posiciones en % de la imagen (x, y). Valores aproximados para la maqueta.
     pop: población · clim: clima · ext: extensión (cualitativos, no oficiales). */
  var D = function (id, name, capital, x, y, pop, clim, ext) {
    return { id: id, name: name, capital: capital, x: x, y: y, pop: pop, clim: clim, ext: ext };
  };
  var DEPTS = [
    D('amazonas', 'Amazonas', 'Leticia', 59.0, 82.0, 'baja', 'cálido y húmedo', 'grande'),
    D('antioquia', 'Antioquia', 'Medellín', 39.4, 34.6, 'alta', 'variado', 'grande'),
    D('arauca', 'Arauca', 'Arauca', 59.0, 37.0, 'baja', 'cálido', 'mediana'),
    D('atlantico', 'Atlántico', 'Barranquilla', 43.8, 17.8, 'alta', 'cálido', 'pequeña'),
    D('bogota', 'Bogotá D. C.', 'Bogotá', 49.3, 50.1, 'alta', 'frío', 'pequeña'),
    D('bolivar', 'Bolívar', 'Cartagena de Indias', 40.4, 24.3, 'alta', 'cálido', 'grande'),
    D('boyaca', 'Boyacá', 'Tunja', 51.7, 42.0, 'media', 'templado', 'mediana'),
    D('caldas', 'Caldas', 'Manizales', 36.5, 44.9, 'media', 'templado', 'pequeña'),
    D('caqueta', 'Caquetá', 'Florencia', 52.3, 71.0, 'baja', 'cálido y húmedo', 'grande'),
    D('casanare', 'Casanare', 'Yopal', 60.2, 45.8, 'baja', 'cálido', 'grande'),
    D('cauca', 'Cauca', 'Popayán', 29.6, 62.6, 'media', 'variado', 'mediana'),
    D('cesar', 'Cesar', 'Valledupar', 53.3, 23.4, 'media', 'cálido', 'mediana'),
    D('choco', 'Chocó', 'Quibdó', 25.6, 40.2, 'baja', 'lluvioso', 'grande'),
    D('cordoba', 'Córdoba', 'Montería', 34.5, 28.0, 'media', 'cálido', 'mediana'),
    D('cundinamarca', 'Cundinamarca', 'Bogotá', 44.4, 45.8, 'alta', 'variado', 'mediana'),
    D('guainia', 'Guainía', 'Inírida', 78.9, 61.7, 'baja', 'cálido y húmedo', 'grande'),
    D('guaviare', 'Guaviare', 'San José del Guaviare', 65.1, 62.6, 'baja', 'cálido y húmedo', 'grande'),
    D('huila', 'Huila', 'Neiva', 44.4, 61.7, 'media', 'cálido', 'mediana'),
    D('guajira', 'La Guajira', 'Riohacha', 57.2, 13.1, 'media', 'seco', 'grande'),
    D('magdalena', 'Magdalena', 'Santa Marta', 48.3, 18.7, 'media', 'cálido', 'mediana'),
    D('meta', 'Meta', 'Villavicencio', 59.2, 56.1, 'media', 'cálido', 'grande'),
    D('narino', 'Nariño', 'Pasto', 19.7, 69.2, 'media', 'variado', 'mediana'),
    D('norte-santander', 'Norte de Santander', 'Cúcuta', 52.9, 29.9, 'media', 'cálido', 'mediana'),
    D('putumayo', 'Putumayo', 'Mocoa', 47.3, 78.5, 'baja', 'cálido y húmedo', 'mediana'),
    D('quindio', 'Quindío', 'Armenia', 33.5, 51.4, 'baja', 'templado', 'pequeña'),
    D('risaralda', 'Risaralda', 'Pereira', 33.1, 47.7, 'media', 'templado', 'pequeña'),
    D('san-andres', 'San Andrés y Providencia', 'San Andrés', 15.8, 9.3, 'baja', 'cálido', 'pequeña'),
    D('santander', 'Santander', 'Bucaramanga', 46.4, 35.5, 'alta', 'cálido', 'mediana'),
    D('sucre', 'Sucre', 'Sincelejo', 37.5, 26.2, 'media', 'cálido', 'pequeña'),
    D('tolima', 'Tolima', 'Ibagué', 40.4, 56.1, 'media', 'cálido', 'mediana'),
    D('valle', 'Valle del Cauca', 'Cali', 27.6, 54.2, 'alta', 'cálido', 'mediana'),
    D('vaupes', 'Vaupés', 'Mitú', 70.0, 76.6, 'baja', 'cálido y húmedo', 'grande'),
    D('vichada', 'Vichada', 'Puerto Carreño', 75.9, 49.5, 'baja', 'cálido', 'grande')
  ];
  var DEPT_BY_ID = {};
  DEPTS.forEach(function (d) { DEPT_BY_ID[d.id] = d; });

  /** Departamentos que aparecen siempre como pin (los demás solo con «Departamentos» o al buscarlos). */
  var FEATURED = ['antioquia', 'bogota', 'guajira', 'valle', 'narino', 'amazonas', 'santander'];

  /** Pines de otras categorías: [id, dept, cat, título, x, y] */
  var ITEMS = [
    ['wayuu', 'guajira', 2, 'Pueblo wayuu', 55.0, 16.5],
    ['amurallada', 'bolivar', 3, 'Ciudad amurallada', 36.8, 21.8],
    ['bandeja', 'antioquia', 4, 'Bandeja paisa', 42.2, 38.4],
    ['carnaval', 'atlantico', 5, 'Carnaval de Barranquilla', 41.6, 15.4],
    ['joropo', 'meta', 6, 'Joropo llanero', 63.4, 50.8],
    ['garcia-marquez', 'magdalena', 7, 'Gabriel García Márquez', 49.6, 22.6],
    ['sombrero', 'cordoba', 8, 'Sombrero vueltiao', 33.2, 31.4],
    ['delfin', 'amazonas', 9, 'Delfín rosado', 63.5, 88.6],
    ['palma', 'quindio', 10, 'Palma de cera', 31.4, 53.8],
    ['cafe', 'caldas', 11, 'Café', 35.0, 42.2]
  ];

  /* ------------------------------------------------------------------------
     Elementos
     ------------------------------------------------------------------------ */
  var vp = $('#pv-viewport');
  var world = $('#pv-world');
  var pinsLayer = $('#pv-pins');
  var topBar = $('.pv-top');
  var catsEl = $('.pv-cats');
  var catsList = $('#pv-cats-list');
  var fabEl = $('.ev-radial__fab');   // botón naranja del menú radial (radial.js)
  var controls = $('#pv-controls');

  var mqMobile = window.matchMedia('(max-width: 720px)');
  var isMobile = function () { return mqMobile.matches; };
  var reduced = function () { return EV && EV.prefersReducedMotion(); };

  /* ------------------------------------------------------------------------
     Almacenamiento seguro y preferencias de accesibilidad
     ------------------------------------------------------------------------ */
  function sGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function sSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* sin persistencia */ } }

  var A11Y_KEY = 'ev-pv-a11y';
  var SIZES = [87.5, 100, 112.5, 125, 150];
  var a11y = { size: 100, dys: false, con: false };
  try { var saved = JSON.parse(sGet(A11Y_KEY) || '{}'); if (saved && typeof saved === 'object') { a11y.size = SIZES.indexOf(saved.size) >= 0 ? saved.size : 100; a11y.dys = !!saved.dys; a11y.con = !!saved.con; } } catch (e) { /* valores por defecto */ }

  function applyA11y() {
    root.style.fontSize = a11y.size === 100 ? '' : a11y.size + '%';
    if (a11y.dys) root.setAttribute('data-pv-dyslexia', '1'); else root.removeAttribute('data-pv-dyslexia');
    if (a11y.con) root.setAttribute('data-pv-contrast', '1'); else root.removeAttribute('data-pv-contrast');
    var out = $('#pv-size-out');
    if (out) out.textContent = String(a11y.size).replace('.', ',') + ' %';
    var i = SIZES.indexOf(a11y.size);
    var dec = $('#pv-size-dec'), inc = $('#pv-size-inc');
    if (dec) dec.disabled = i <= 0;
    if (inc) inc.disabled = i >= SIZES.length - 1;
    var cd = $('#pv-dys'), cc = $('#pv-con');
    if (cd) cd.checked = a11y.dys;
    if (cc) cc.checked = a11y.con;
  }
  function saveA11y() { sSet(A11Y_KEY, JSON.stringify(a11y)); }

  /* ------------------------------------------------------------------------
     Lienzo del mapa: estado de la transformación
     ------------------------------------------------------------------------ */
  /* El mapa se muestra en «cover»: la imagen cubre TODO el escenario (sin franjas ni bordes
     desenfocados). k = 1 es el cover exacto y es también el zoom mínimo, así que nunca se ve
     el borde vacío. La vista inicial añade un pequeño zoom extra (HOME_ZOOM) y centra el
     encuadre en la parte continental de Colombia (FOCUS, en % de la imagen). */
  var K_MIN = 1, K_MAX = 5;
  var HOME_ZOOM = 1.06;
  var FOCUS = { x: 46, y: 46 };
  var st = { k: 1, tx: 0, ty: 0, W: 0, H: 0, vw: 0, vh: 0, home: HOME_ZOOM };
  var raf = 0;           // animación programática en curso
  var selected = null;   // pin seleccionado
  var tourSpotPin = null;

  /** Tamaño base (cover) del mapa y vista inicial («reencuadrar»). */
  function fitView() {
    var vw = vp.clientWidth, vh = vp.clientHeight;
    var W = Math.max(vw, vh * MAP_RATIO), H = W / MAP_RATIO;
    var k = HOME_ZOOM;
    var tx = vw / 2 - (FOCUS.x / 100) * W * k;
    var ty = vh / 2 - (FOCUS.y / 100) * H * k;
    return { W: W, H: H, k: k, tx: tx, ty: ty, vw: vw, vh: vh };
  }

  function layout(keepView) {
    var f = fitView();
    st.vw = vp.clientWidth; st.vh = vp.clientHeight;
    var oldW = st.W, oldH = st.H;
    // Con keepView el punto del mapa que estaba en el centro sigue en el centro
    var cxm = oldW ? (st.vw / 2 - st.tx) / (oldW * st.k) : 0, cym = oldH ? (st.vh / 2 - st.ty) / (oldH * st.k) : 0;
    st.W = f.W; st.H = f.H;
    K_MAX = Math.max(2, Math.min(5, 8000 / f.W));     // no pasar de ~2x los píxeles nativos del mapa (3800 px)
    world.style.width = f.W + 'px';
    world.style.height = f.H + 'px';
    if (!keepView || !oldW) { st.k = f.k; st.tx = f.tx; st.ty = f.ty; }
    else { st.tx = st.vw / 2 - cxm * st.W * st.k; st.ty = st.vh / 2 - cym * st.H * st.k; }
    clampView();
    apply();
  }

  /** Límites: la imagen siempre cubre el cuadro (nunca se ve el borde vacío). */
  function clampAxis(t, L, V) {
    return Math.max(Math.min(0, V - L), Math.min(0, t));
  }
  function clampView() {
    st.k = Math.max(K_MIN, Math.min(K_MAX, st.k));
    st.tx = clampAxis(st.tx, st.W * st.k, st.vw);
    st.ty = clampAxis(st.ty, st.H * st.k, st.vh);
  }

  var zoomAnnounce = 0;
  function apply() {
    world.style.transform = 'translate3d(' + st.tx + 'px,' + st.ty + 'px,0) scale(' + st.k + ')';
    world.style.setProperty('--pv-inv', String(1 / st.k));
    world.classList.toggle('is-zoomed', st.k >= st.home * 1.7);   // etiquetas de pines al acercar
    positionCard();
  }

  function cancelAnim() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  /** Anima la vista hacia (k, tx, ty). Sin animación si hay movimiento reducido. */
  function animateTo(k1, tx1, ty1, dur) {
    cancelAnim();
    var s1 = { k: Math.max(K_MIN, Math.min(K_MAX, k1)) };
    s1.tx = clampAxis(tx1, st.W * s1.k, st.vw);
    s1.ty = clampAxis(ty1, st.H * s1.k, st.vh);
    if (reduced() || !dur) { st.k = s1.k; st.tx = s1.tx; st.ty = s1.ty; apply(); return; }
    var k0 = st.k, x0 = st.tx, y0 = st.ty, t0 = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      st.k = k0 + (s1.k - k0) * e;
      st.tx = x0 + (s1.tx - x0) * e;
      st.ty = y0 + (s1.ty - y0) * e;
      apply();
      raf = p < 1 ? requestAnimationFrame(step) : 0;
    })(t0);
  }

  /** Zoom multiplicativo alrededor de un punto (cx, cy) en px del cuadro. */
  function zoomAt(factor, cx, cy, animated) {
    var k1 = Math.max(K_MIN, Math.min(K_MAX, st.k * factor));
    var r = k1 / st.k;
    var tx1 = cx - (cx - st.tx) * r;
    var ty1 = cy - (cy - st.ty) * r;
    if (animated) animateTo(k1, tx1, ty1, 260);
    else { st.k = k1; st.tx = tx1; st.ty = ty1; clampView(); apply(); }
    announceZoom();
  }
  function announceZoom() {
    window.clearTimeout(zoomAnnounce);
    zoomAnnounce = window.setTimeout(function () {
      var el = $('#pv-zoom-status');
      if (el) el.textContent = 'Zoom al ' + Math.round(st.k * 100) + ' %';
    }, 350);
  }

  /** Zona libre (sin barras ni tarjeta) donde conviene centrar un pin. */
  function safeCenter() {
    var top = (isMobile() ? catsEl.getBoundingClientRect().bottom : topBar.getBoundingClientRect().bottom) + 8;
    if (isMobile()) {
      var bottom = st.vh - 270 - 84;
      return { x: st.vw / 2, y: top + Math.max(120, bottom - top) / 2 };
    }
    return { x: st.vw / 2, y: top + (st.vh - top) * 0.62 };
  }

  function centerOnPin(pin, k) {
    var c = safeCenter();
    var k1 = k || Math.max(st.k, st.home * 1.5);
    var px = st.W * pin.x / 100, py = st.H * pin.y / 100;
    animateTo(k1, c.x - px * k1, c.y - py * k1, 520);
  }

  /* ------------------------------------------------------------------------
     Gestos: arrastre, pellizco, rueda y teclado
     ------------------------------------------------------------------------ */
  var pointers = new Map();
  var drag = null, pinch = null, justDragged = false;

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  vp.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelAnim();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: st.tx, ty: st.ty, moved: false };
    } else if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      pinch = { d: dist(pts[0], pts[1]), k: st.k };
      if (drag) drag.moved = true;
    }
  });

  vp.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2 && pinch) {
      var pts = Array.from(pointers.values());
      var d = dist(pts[0], pts[1]);
      var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      var target = Math.max(K_MIN, Math.min(K_MAX, pinch.k * d / pinch.d));
      zoomAt(target / st.k, mx, my, false);
      justDragged = true;
      return;
    }
    if (drag && drag.id === e.pointerId) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        try { vp.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
        vp.classList.add('is-grabbing');
      }
      if (drag.moved) {
        st.tx = drag.tx + dx; st.ty = drag.ty + dy;
        clampView(); apply();
        justDragged = true;
      }
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && drag.id === e.pointerId) drag = null;
    if (pointers.size === 1) {            // pasa de pellizco a arrastre con el dedo restante
      var rest = Array.from(pointers.entries())[0];
      drag = { id: rest[0], x: rest[1].x, y: rest[1].y, tx: st.tx, ty: st.ty, moved: true };
    }
    if (pointers.size === 0) {
      vp.classList.remove('is-grabbing');
      if (justDragged) window.setTimeout(function () { justDragged = false; }, 0);
    }
  }
  vp.addEventListener('pointerup', endPointer);
  vp.addEventListener('pointercancel', endPointer);

  vp.addEventListener('wheel', function (e) {
    e.preventDefault();
    cancelAnim();
    var f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
    zoomAt(f, e.clientX, e.clientY, false);
  }, { passive: false });

  vp.addEventListener('keydown', function (e) {
    if (e.target !== vp) return;
    var step = 70, handled = true;
    cancelAnim();
    switch (e.key) {
      case 'ArrowLeft': st.tx += step; break;
      case 'ArrowRight': st.tx -= step; break;
      case 'ArrowUp': st.ty += step; break;
      case 'ArrowDown': st.ty -= step; break;
      case '+': case '=': zoomAt(1.3, st.vw / 2, st.vh / 2, true); return;
      case '-': case '_': zoomAt(1 / 1.3, st.vw / 2, st.vh / 2, true); return;
      case '0': resetView(); return;
      default: handled = false;
    }
    if (handled) { e.preventDefault(); clampView(); apply(); }
  });

  function resetView() {
    var f = fitView();
    st.W = f.W; st.H = f.H;
    animateTo(f.k, f.tx, f.ty, 450);
    announceZoom();
  }

  /* ------------------------------------------------------------------------
     Pines
     ------------------------------------------------------------------------ */
  var pins = [];   // { id, dept, cat, title, x, y, minor, el, btn }

  function buildPins() {
    var frag = document.createDocumentFragment();
    var order = 0, minorOrder = 0;
    function make(p) {
      var div = document.createElement('div');
      div.className = 'pv-pin' + (p.minor ? ' pv-pin--minor' : '');
      div.setAttribute('data-cat', p.cat);
      div.style.setProperty('--x', p.x + '%');
      div.style.setProperty('--y', p.y + '%');
      div.style.setProperty('--i', p.minor ? minorOrder++ : order++);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pv-pin__btn';
      b.setAttribute('data-pin', p.id);
      b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-label', p.title + ', ' + CATS[p.cat].name);
      b.innerHTML = '<span class="pv-pin__dot" aria-hidden="true">' + CATS[p.cat].emoji + '</span><span class="pv-pin__label" aria-hidden="true"></span>';
      b.querySelector('.pv-pin__label').textContent = p.title;
      div.appendChild(b);
      if (p.minor) div.hidden = true;
      p.el = div; p.btn = b;
      frag.appendChild(div);
      pins.push(p);
    }
    // Primero los pines destacados (entran escalonados), luego el resto de departamentos ocultos
    DEPTS.forEach(function (d) {
      if (FEATURED.indexOf(d.id) >= 0) make({ id: 'd-' + d.id, dept: d.id, cat: 1, title: d.name, x: d.x, y: d.y, minor: false, dept_pin: true });
    });
    ITEMS.forEach(function (it) {
      make({ id: it[0], dept: it[1], cat: it[2], title: it[3], x: it[4], y: it[5], minor: false });
    });
    DEPTS.forEach(function (d) {
      if (FEATURED.indexOf(d.id) < 0) make({ id: 'd-' + d.id, dept: d.id, cat: 1, title: d.name, x: d.x, y: d.y, minor: true, dept_pin: true });
    });
    pinsLayer.appendChild(frag);
  }

  function pinById(id) { for (var i = 0; i < pins.length; i++) if (pins[i].id === id) return pins[i]; return null; }

  /* ---- Filtro por categoría ---- */
  var curCat = 'all';
  function applyFilter(cat) {
    curCat = cat;
    syncCatsLabel(cat);
    var shown = 0;
    pins.forEach(function (p) {
      var match = cat === 'all' || String(p.cat) === cat;
      p.el.classList.toggle('is-dim', !match);
      if (match) p.el.removeAttribute('inert'); else p.el.setAttribute('inert', '');
      if (p.minor) p.el.hidden = !(cat === '1' || p === selected);
      if (match && !p.el.hidden) shown++;
    });
    if (selected && !(cat === 'all' || String(selected.cat) === cat)) closeCard(false);
    var name = cat === 'all' ? 'todas las categorías' : CATS[cat].name;
    var status = $('#pv-filter-status');
    if (status) status.textContent = 'Mostrando ' + shown + ' pines de ' + name + '.';
  }

  document.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('.ev-chip[data-pv-cat]') : null;
    if (!chip) return;
    // mockup.js alterna aria-pressed en su propio manejador (se registra al cargar el DOM,
    // después que este): se espera un instante para leer el estado ya resuelto.
    window.setTimeout(function () {
      var any = $$('.ev-chip[data-pv-cat][aria-pressed="true"]', catsList)[0];
      // selección única: nunca queda todo apagado
      if (!any) { any = $('.ev-chip[data-pv-cat="all"]', catsList); any.setAttribute('aria-pressed', 'true'); }
      any.classList.remove('is-bounce'); void any.offsetWidth; any.classList.add('is-bounce');
      applyFilter(any.getAttribute('data-pv-cat'));
    }, 0);
  });
  catsList.addEventListener('animationend', function (e) { if (e.animationName === 'pv-bounce') e.target.classList.remove('is-bounce'); });

  /* Panel de categorías (escritorio): compacto por defecto; el estado se recuerda */
  var CATS_KEY = 'ev-pv-cats';
  var catsToggle = $('#pv-cats-toggle');
  var catsOpen = sGet(CATS_KEY) === 'open';
  function setCatsOpen(open, persist) {
    catsOpen = open;
    catsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    catsList.hidden = !open && !isMobile();
    var note = $('.pv-cats__note'); if (note) note.hidden = !open;
    catsEl.classList.toggle('is-collapsed', !open);
    if (persist) sSet(CATS_KEY, open ? 'open' : 'closed');
  }
  catsToggle.addEventListener('click', function () { setCatsOpen(!catsOpen, true); });
  /* El botón compacto muestra la categoría activa (punto de color + nombre) */
  function syncCatsLabel(cat) {
    var cur = $('#pv-cats-cur'), dot = $('#pv-cats-dot');
    if (cur) cur.textContent = cat === 'all' ? 'Todas' : CATS[cat].name;
    if (dot) dot.style.background = cat === 'all' ? '' : 'var(--ev-cat-' + cat + '-strong)';
  }

  /* En móvil la lista pasa a ser una fila con scroll (ev-chips--scroll) */
  function syncCatsMode() {
    q.placeholder = isMobile() ? 'Buscar…' : 'Busca un departamento…';
    catsList.classList.toggle('ev-chips--scroll', isMobile());
    setCatsOpen(catsOpen, false);
  }

  /* ------------------------------------------------------------------------
     Tarjeta anclada al pin
     ------------------------------------------------------------------------ */
  var anchor = $('#pv-card-anchor');
  var card = $('#pv-card');
  var cardTitle = $('#pv-card-t');
  var cardReturn = null;

  function openCard(pin, opts) {
    opts = opts || {};
    var d = DEPT_BY_ID[pin.dept];
    var prev = selected;
    selected = pin;
    pins.forEach(function (p) { p.el.classList.toggle('is-selected', p === pin); });
    if (prev && prev !== pin && prev.minor && curCat !== '1') prev.el.hidden = true;
    pin.el.hidden = false;

    var cat = CATS[pin.cat];
    var badge = $('#pv-card-cat');
    badge.setAttribute('data-cat', pin.cat);
    badge.textContent = cat.name;
    cardTitle.textContent = pin.title;
    $('#pv-card-sub').textContent = pin.dept_pin
      ? 'Capital: ' + d.capital
      : 'En ' + d.name + ' · Capital: ' + d.capital;
    $('#pv-f-pop').textContent = 'Población: ' + d.pop;
    $('#pv-f-clim').textContent = 'Clima: ' + d.clim;
    $('#pv-f-ext').textContent = 'Extensión: ' + d.ext;
    $('#pv-card-ficha').setAttribute('aria-label', 'Ver ficha de ' + pin.title);
    $('#pv-card-test').setAttribute('aria-label', 'Hacer el test de ' + pin.title);

    anchor.hidden = false;
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    cardReturn = opts.returnTo || pin.btn;
    positionCard();
    if (isMobile()) centerOnPin(pin, Math.max(st.k, st.home * 1.3));
    cardTitle.focus({ preventScroll: true });
    dismissWelcome(false);
  }

  function closeCard(returnFocus) {
    if (!selected) return;
    var p = selected;
    selected = null;
    p.el.classList.remove('is-selected');
    if (p.minor && curCat !== '1') p.el.hidden = true;
    anchor.hidden = true;
    if (returnFocus && cardReturn && cardReturn.focus && (cardReturn === q || !p.el.hidden)) cardReturn.focus({ preventScroll: true });
    cardReturn = null;
  }

  /** Coloca la tarjeta sobre el pin (escritorio) o la ancla abajo (móvil). */
  function positionCard() {
    if (!selected || anchor.hidden) return;
    if (isMobile()) {
      anchor.style.transform = '';
      return;
    }
    var px = st.tx + st.k * st.W * selected.x / 100;
    var py = st.ty + st.k * st.H * selected.y / 100;
    var off = px < -30 || px > st.vw + 30 || py < -30 || py > st.vh + 30;
    anchor.style.visibility = off ? 'hidden' : 'visible';
    var halfW = 170, margin = 12, dx = 0;
    if (px - halfW < margin) dx = margin - (px - halfW);
    else if (px + halfW > st.vw - margin) dx = (st.vw - margin) - (px + halfW);
    var h = card.offsetHeight;
    var topLimit = topBar.getBoundingClientRect().bottom + 10;
    var below = (py - 36 - h) < topLimit;
    anchor.classList.toggle('is-below', below);
    anchor.style.setProperty('--pv-dx', dx + 'px');
    anchor.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
  }

  pinsLayer.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.pv-pin__btn') : null;
    if (!btn || justDragged) return;
    var pin = pinById(btn.getAttribute('data-pin'));
    if (!pin) return;
    if (selected === pin) { closeCard(true); return; }
    openCard(pin);
  });

  $('#pv-card-close').addEventListener('click', function () { closeCard(true); });

  /* Clic fuera de la tarjeta (y de un pin) la cierra */
  document.addEventListener('click', function (e) {
    if (!selected || justDragged) return;
    var t = e.target;
    if (t.closest && (t.closest('#pv-card') || t.closest('.pv-pin') || t.closest('.pv-search') || t.closest('dialog') || t.closest('.pv-tour'))) return;
    closeCard(false);
  });

  /* ------------------------------------------------------------------------
     Buscador con sugerencias (combobox)
     ------------------------------------------------------------------------ */
  var q = $('#pv-q'), list = $('#pv-results'), clearBtn = $('#pv-clear'), sStatus = $('#pv-search-status');
  var matches = [], activeIdx = -1;

  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function highlight(name, term) {
    if (!term) return esc(name);
    var i = norm(name).indexOf(term);
    if (i < 0) return esc(name);
    return esc(name.slice(0, i)) + '<mark>' + esc(name.slice(i, i + term.length)) + '</mark>' + esc(name.slice(i + term.length));
  }

  function renderList() {
    var term = norm(q.value);
    clearBtn.hidden = !q.value;
    if (!term) { closeList(); return; }
    matches = DEPTS.filter(function (d) { return norm(d.name).indexOf(term) >= 0 || norm(d.capital).indexOf(term) >= 0; })
      .sort(function (a, b) {
        var as = norm(a.name).indexOf(term) === 0 ? 0 : 1, bs = norm(b.name).indexOf(term) === 0 ? 0 : 1;
        return as - bs;
      });
    list.innerHTML = '';
    if (!matches.length) {
      var li = document.createElement('li');
      li.className = 'pv-empty'; li.setAttribute('role', 'presentation');
      li.textContent = 'No encontramos ese departamento. Prueba con otra palabra.';
      list.appendChild(li);
      sStatus.textContent = 'Sin resultados.';
    } else {
      matches.forEach(function (d, i) {
        var li = document.createElement('li');
        li.className = 'pv-opt'; li.id = 'pv-opt-' + i;
        li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
        li.setAttribute('data-id', d.id);
        li.innerHTML = '<span>' + highlight(d.name, term) + '</span><small>' + esc(d.capital) + '</small>';
        list.appendChild(li);
      });
      sStatus.textContent = matches.length + (matches.length === 1 ? ' resultado.' : ' resultados.') + ' Usa las flechas arriba y abajo.';
    }
    list.hidden = false;
    q.setAttribute('aria-expanded', 'true');
    setActive(-1);
  }
  function closeList() {
    list.hidden = true;
    q.setAttribute('aria-expanded', 'false');
    q.removeAttribute('aria-activedescendant');
    activeIdx = -1;
  }
  function setActive(i) {
    var opts = $$('.pv-opt', list);
    opts.forEach(function (o, n) { o.setAttribute('aria-selected', n === i ? 'true' : 'false'); });
    activeIdx = i;
    if (i >= 0 && opts[i]) { q.setAttribute('aria-activedescendant', opts[i].id); opts[i].scrollIntoView({ block: 'nearest' }); }
    else q.removeAttribute('aria-activedescendant');
  }
  function chooseDept(d) {
    q.value = d.name;
    clearBtn.hidden = false;
    closeList();
    sStatus.textContent = d.name + ' seleccionado.';
    goToDept(d.id);
  }
  /** Centra el mapa en el pin del departamento y abre su tarjeta. */
  function goToDept(id) {
    var pin = pinById('d-' + id);
    if (!pin) return;
    if (curCat !== 'all' && curCat !== '1') {            // el filtro lo ocultaría: volver a «Todas»
      $$('.ev-chip[data-pv-cat]', catsList).forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-pv-cat') === 'all' ? 'true' : 'false'); });
      applyFilter('all');
    }
    openCard(pin, { returnTo: q });
    centerOnPin(pin, Math.max(st.k, st.home * 1.5));
  }

  q.addEventListener('input', renderList);
  q.addEventListener('focus', function () { if (q.value) renderList(); });
  q.addEventListener('keydown', function (e) {
    var n = matches.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) renderList(); if (n) setActive((activeIdx + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) renderList(); if (n) setActive((activeIdx - 1 + n) % n); }
    else if (e.key === 'Enter') {
      if (!list.hidden && n) { e.preventDefault(); chooseDept(matches[activeIdx >= 0 ? activeIdx : 0]); }
    } else if (e.key === 'Escape') {
      if (!list.hidden) { e.preventDefault(); e.stopPropagation(); closeList(); }
      else if (q.value) { e.preventDefault(); e.stopPropagation(); q.value = ''; clearBtn.hidden = true; }
    }
  });
  list.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // no pierde el foco del campo
  list.addEventListener('click', function (e) {
    var li = e.target.closest ? e.target.closest('.pv-opt') : null;
    if (li) chooseDept(DEPT_BY_ID[li.getAttribute('data-id')]);
  });
  clearBtn.addEventListener('click', function () { q.value = ''; clearBtn.hidden = true; closeList(); q.focus(); });
  document.addEventListener('click', function (e) { if (!e.target.closest('.pv-search')) closeList(); });
  q.addEventListener('focusout', function (e) { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.pv-search')) closeList(); });

  /* ------------------------------------------------------------------------
     Controles del mapa y pantalla completa
     ------------------------------------------------------------------------ */
  controls.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-pv-act]') : null;
    if (!b) return;
    var act = b.getAttribute('data-pv-act');
    if (act === 'zoom-in') zoomAt(1.4, st.vw / 2, st.vh / 2, true);
    else if (act === 'zoom-out') zoomAt(1 / 1.4, st.vw / 2, st.vh / 2, true);
    else if (act === 'reset') resetView();
    else if (act === 'fullscreen') toggleFullscreen();
  });

  function fsActive() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFullscreen() {
    var target = document.documentElement;
    if (fsActive()) {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
      return Promise.resolve();
    }
    var req = target.requestFullscreen || target.webkitRequestFullscreen;
    if (!req) { EV.toast('Tu navegador no permite la pantalla completa.', { type: 'info' }); return Promise.resolve(); }
    var res;
    try { res = req.call(target); } catch (err) { res = Promise.reject(err); }
    return Promise.resolve(res).catch(function () {
      EV.toast('No se pudo activar la pantalla completa en esta vista.', { type: 'error' });
    });
  }
  function syncFs() {
    var on = fsActive(), b = $('#pv-fs');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
    layout(true);
  }
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);

  /* ------------------------------------------------------------------------
     Aviso inicial (UNO solo, no bloqueante)
     ------------------------------------------------------------------------ */
  var WELCOME_KEY = 'ev-pv-welcome';
  var welcome = $('#pv-welcome');
  var welcomeGone = false;

  function showWelcome() {
    if (sGet(WELCOME_KEY) === 'hidden' || welcomeGone) return;
    welcome.hidden = false;
    welcome.classList.add('is-in');
  }
  /** Oculta el aviso; si «No volver a mostrar» está marcado lo recuerda. */
  function dismissWelcome(remember) {
    if (welcomeGone) return;
    welcomeGone = true;
    if (remember || ($('#pv-w-never') && $('#pv-w-never').checked && remember !== false)) sSet(WELCOME_KEY, 'hidden');
    welcome.classList.remove('is-in');
    if (welcome.hidden) return;
    if (reduced()) { welcome.hidden = true; return; }
    welcome.classList.add('is-out');
    window.setTimeout(function () { welcome.hidden = true; }, 240);
  }
  $('#pv-w-fs').addEventListener('click', function () { toggleFullscreen(); dismissWelcome(); });
  $('#pv-w-tour').addEventListener('click', function () { dismissWelcome(); startTour(); });
  $('#pv-w-later').addEventListener('click', function () { dismissWelcome(); });

  /* ------------------------------------------------------------------------
     Tour (no modal)
     ------------------------------------------------------------------------ */
  var tourEl = $('#pv-tour');
  var tourIdx = -1, spotEl = null, tourOpener = null;
  var TOUR = [
    { t: 'Mueve el mapa', x: 'Arrastra con el dedo o el ratón para recorrer Colombia. Usa estos botones, la rueda o el pellizco para acercar y alejar.', target: function () { return controls; } },
    { t: 'Elige una categoría', x: 'Filtra el mapa por etnias, comidas, fiestas, fauna y más. Los pines que no coinciden se atenúan.', target: function () { return isMobile() ? catsEl : $('.pv-cats__panel'); } },
    { t: 'Busca un departamento', x: 'Escribe un nombre y el mapa se centra en él y abre su tarjeta.', target: function () { return $('.pv-search'); } },
    { t: 'Toca un pin', x: 'Cada pin abre una tarjeta con datos rápidos y accesos a la ficha completa y al test.', target: function () { return null; }, pin: 'd-antioquia' },
    { t: 'Sigue con los juegos', x: 'Con el botón naranja pasas a los juegos, el test, el chat y los viajes en el tiempo.', target: function () { return fabEl; } }
  ];

  function startTour() {
    tourOpener = document.activeElement;
    closeCard(false);
    tourEl.hidden = false;
    tourEl.classList.remove('is-in'); void tourEl.offsetWidth; tourEl.classList.add('is-in');
    showStep(0);
  }
  function clearSpot() {
    if (spotEl) { spotEl.classList.remove('pv-spot'); spotEl = null; }
    if (tourSpotPin) { tourSpotPin.el.classList.remove('is-spot'); tourSpotPin = null; }
  }
  function showStep(i) {
    tourIdx = Math.max(0, Math.min(TOUR.length - 1, i));
    var s = TOUR[tourIdx];
    clearSpot();
    $('#pv-tour-step').textContent = 'Paso ' + (tourIdx + 1) + ' de ' + TOUR.length;
    $('#pv-tour-t').textContent = s.t;
    $('#pv-tour-text').textContent = s.x;
    var t = s.target();
    if (t) { spotEl = t; t.classList.add('pv-spot'); }
    if (s.pin) {
      var p = pinById(s.pin);
      if (p) { tourSpotPin = p; p.el.classList.add('is-spot'); }
    }
    $('#pv-tour-prev').disabled = tourIdx === 0;
    $('#pv-tour-next').textContent = tourIdx === TOUR.length - 1 ? 'Terminar' : 'Siguiente';
    $('#pv-tour-t').focus({ preventScroll: true });
  }
  function endTour() {
    if (tourEl.hidden) return;
    clearSpot();
    tourEl.hidden = true;
    tourIdx = -1;
    if (tourOpener && tourOpener.focus && document.contains(tourOpener)) tourOpener.focus({ preventScroll: true });
  }
  $('#pv-tour-next').addEventListener('click', function () { if (tourIdx >= TOUR.length - 1) endTour(); else showStep(tourIdx + 1); });
  $('#pv-tour-prev').addEventListener('click', function () { showStep(tourIdx - 1); });
  $('#pv-tour-exit').addEventListener('click', endTour);

  /* ------------------------------------------------------------------------
     Diálogo de accesibilidad
     ------------------------------------------------------------------------ */
  $('#pv-size-dec').addEventListener('click', function () { var i = SIZES.indexOf(a11y.size); if (i > 0) { a11y.size = SIZES[i - 1]; applyA11y(); saveA11y(); layout(true); } });
  $('#pv-size-inc').addEventListener('click', function () { var i = SIZES.indexOf(a11y.size); if (i < SIZES.length - 1) { a11y.size = SIZES[i + 1]; applyA11y(); saveA11y(); layout(true); } });
  $('#pv-dys').addEventListener('change', function (e) { a11y.dys = e.target.checked; applyA11y(); saveA11y(); });
  $('#pv-con').addEventListener('change', function (e) { a11y.con = e.target.checked; applyA11y(); saveA11y(); });
  $('#pv-a11y-reset').addEventListener('click', function () { a11y = { size: 100, dys: false, con: false }; applyA11y(); saveA11y(); layout(true); });
  $('#pv-a11y-tour').addEventListener('click', function () {
    EV.closeDialog('dlg-a11y');
    dismissWelcome(false);
    window.setTimeout(startTour, reduced() ? 20 : 260);
  });

  /* ------------------------------------------------------------------------
     Escape, redimensionado y arranque
     ------------------------------------------------------------------------ */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (document.querySelector('dialog[open]')) return;
    if (!tourEl.hidden) { e.preventDefault(); endTour(); return; }
    if (selected) { e.preventDefault(); closeCard(true); }
  });

  var resizeT = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeT);
    resizeT = window.setTimeout(function () { syncCatsMode(); layout(true); }, 80);
  });
  if (mqMobile.addEventListener) mqMobile.addEventListener('change', function () { syncCatsMode(); layout(false); positionCard(); });

  function init() {
    applyA11y();
    buildPins();
    syncCatsMode();
    layout(false);
    applyFilter('all');
    // Cuando se carguen las fuentes cambian las alturas de la barra: recolocar
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(true); });
    window.setTimeout(showWelcome, 900);
  }
  init();
})();
