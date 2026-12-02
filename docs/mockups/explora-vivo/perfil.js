/* ==========================================================================
   EXPLORA VIVO · perfil.js
   Depende de mockup.js (window.EVMockup). Sin librerías.

   Secciones
     1. Datos de ejemplo (historial genérico, sin personas reales)
     2. Utilidades y estado
     3. Vistas: con sesión / invitado (+ ?estado=invitado)
     4. Diálogo de acceso (validación accesible + estado de carga)
     5. Estadísticas con conteo animado
     6. Historial: filtro por juego, orden por columna (aria-sort), estado vacío
     7. Selector de avatar (radiogroup de 35)
     8. Cierre de sesión con confirmación
   Movimiento: solo transform/opacity; todo respeta prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';

  var EV = window.EVMockup;

  /* ---------------------------------------------------------------------
     1. Datos de ejemplo
     --------------------------------------------------------------------- */
  var GAMES = [
    { id: 'completa', name: 'Completa la oración' },
    { id: 'navega', name: 'Navega y aprende' },
    { id: 'banderas', name: 'Conoce las banderas' },
    { id: 'puzzle', name: 'Rompecabezas' },
    { id: 'sopa', name: 'Sopa de letras' },
    { id: 'ahorcado', name: 'Adivina la palabra' },
    { id: 'ubica', name: 'Ubica los puntos' }   // sin partidas: demuestra el estado vacío
  ];

  /** Categorías del producto → id de color del sistema (data-cat). */
  var CATS = { 'Departamentos': 1, 'Etnias': 2, 'Sitios de interés': 3, 'Gastronomía': 4, 'Festividades': 5, 'Música y danza': 6,
    'Personajes célebres': 7, 'Artesanías': 8, 'Fauna': 9, 'Flora': 10, 'Economía': 11 };

  var LEVELS = {
    'Normal': { order: 0, badge: 'primary' },
    'Principiante': { order: 1, badge: 'success' },
    'Intermedio': { order: 2, badge: 'accent' },
    'Experto': { order: 3, badge: 'danger' }
  };

  /** [juego, categoría, nivel, puntaje, segundos, fecha ISO] */
  var RAW = [
    ['completa', 'Fauna', 'Principiante', 860, 95, '2026-11-27'],
    ['sopa', 'Gastronomía', 'Intermedio', 940, 168, '2026-11-26'],
    ['navega', 'Departamentos', 'Principiante', 1120, 230, '2026-11-24'],
    ['banderas', 'General', 'Normal', 710, 66, '2026-11-22'],
    ['puzzle', 'Sitios de interés', 'Experto', 780, 301, '2026-11-21'],
    ['ahorcado', 'Fauna', 'Intermedio', 710, 140, '2026-11-19'],
    ['completa', 'Festividades', 'Intermedio', 905, 88, '2026-11-18'],
    ['sopa', 'Flora', 'Principiante', 830, 150, '2026-11-15'],
    ['navega', 'Economía', 'Experto', 1210, 270, '2026-11-14'],
    ['banderas', 'General', 'Normal', 640, 72, '2026-11-12'],
    ['completa', 'Departamentos', 'Principiante', 980, 76, '2026-11-10'],
    ['ahorcado', 'Gastronomía', 'Principiante', 760, 122, '2026-11-08'],
    ['puzzle', 'Fauna', 'Principiante', 690, 180, '2026-11-05'],
    ['completa', 'Música y danza', 'Experto', 820, 110, '2026-11-03']
  ];

  var gameName = {};
  GAMES.forEach(function (g) { gameName[g.id] = g.name; });
  var HISTORY = RAW.map(function (r) {
    return { gid: r[0], game: gameName[r[0]], cat: r[1], level: r[2], score: r[3], time: r[4], date: r[5] };
  });

  /* ---------------------------------------------------------------------
     2. Utilidades y estado
     --------------------------------------------------------------------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* modo privado: se sigue sin persistir */ }
    return null;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function fmtTime(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }
  function fmtDate(iso) {
    var p = iso.split('-');
    return (+p[2]) + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+p[1] - 1] + ' ' + p[0];
  }
  var ICON_ERR = '<svg class="ev-icon ev-icon--sm" aria-hidden="true"><use href="icons.svg#i-x-circle"/></svg>';

  var SESSION_KEY = 'ev-demo-sesion';   // 'user' | 'guest' (compartida con juegos.html)
  var AVATAR_KEY = 'ev-demo-avatar';
  var NAME_KEY = 'ev-demo-nombre';

  var state = { view: 'sesion', filter: 'todos', sortKey: 'date', sortDir: 'desc', avatar: 12 };
  var savedAvatar = store(AVATAR_KEY);
  if (/^\d{1,2}$/.test(savedAvatar || '') && +savedAvatar >= 1 && +savedAvatar <= 35) state.avatar = +savedAvatar;
  var savedName = store(NAME_KEY);
  if (savedName) $('#pf-user').textContent = savedName;

  var avatarSrc = function (n) { return '/assets/juegos/images/avatars/' + n + '.png'; };

  /* ---------------------------------------------------------------------
     3. Vistas
     --------------------------------------------------------------------- */
  function setView(view, persist) {
    state.view = view;
    var logged = view === 'sesion';
    $('#vista-sesion').hidden = !logged;
    $('#vista-invitado').hidden = logged;
    $$('[data-when="guest"]').forEach(function (e) { e.hidden = logged; });
    $$('[data-when="user"]').forEach(function (e) { e.hidden = !logged; });
    $$('#demo-estado .ev-chip').forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-estado') === view ? 'true' : 'false'); });
    if (persist !== false) store(SESSION_KEY, logged ? 'user' : 'guest');   // el arranque no la modifica
    try {
      var url = new URL(window.location.href);
      url.searchParams.set('estado', logged ? 'sesion' : 'invitado');
      window.history.replaceState(null, '', url);
    } catch (e) { /* file:// o entorno sin history */ }
    if (logged) { animateStats(); renderHistory(false); }
  }

  // Selección única propia (stopPropagation: mockup.js permitiría dejar sin vista)
  $('#demo-estado').addEventListener('click', function (e) {
    var chip = e.target.closest('.ev-chip');
    if (!chip) return;
    e.stopPropagation();
    if (chip.getAttribute('aria-pressed') !== 'true') setView(chip.getAttribute('data-estado'));
  });

  /* ---------------------------------------------------------------------
     4. Diálogo de acceso
     --------------------------------------------------------------------- */
  var form = $('#form-login');
  var fUser = $('#login-user'), fPass = $('#login-pass');
  var submit = $('#login-submit'), summary = $('#login-resumen');

  function fieldError(input, message) {
    var msg = $('#' + input.id + '-msg');
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      msg.innerHTML = ICON_ERR + '<span></span>';
      msg.lastChild.textContent = message;
      msg.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      msg.hidden = true;
      msg.textContent = '';
    }
  }
  function clearErrors() { fieldError(fUser, ''); fieldError(fPass, ''); summary.hidden = true; summary.textContent = ''; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearErrors();
    var user = fUser.value.trim();
    var bad = [];
    if (user.length < 3) { fieldError(fUser, user ? 'El usuario necesita al menos 3 caracteres.' : 'Escribe tu usuario.'); bad.push(fUser); }
    if (fPass.value.length < 4) { fieldError(fPass, fPass.value ? 'La contraseña necesita al menos 4 caracteres.' : 'Escribe tu contraseña.'); bad.push(fPass); }
    if (bad.length) {
      summary.textContent = bad.length === 1 ? 'Hay 1 campo por corregir.' : 'Hay ' + bad.length + ' campos por corregir.';
      summary.hidden = false;
      bad[0].focus();
      return;
    }
    submit.classList.add('is-loading');
    submit.setAttribute('aria-busy', 'true');
    window.setTimeout(function () {
      submit.classList.remove('is-loading');
      submit.removeAttribute('aria-busy');
      form.reset();
      EV.closeDialog('dlg-login');
      store(NAME_KEY, user);
      $('#pf-user').textContent = user;
      setView('sesion');
      EV.toast('¡Hola, ' + user + '! Sesión iniciada.', { type: 'success' });
    }, 1200);
  });
  $('#dlg-login').addEventListener('close', clearErrors);
  [fUser, fPass].forEach(function (inp) {
    inp.addEventListener('input', function () { if (inp.hasAttribute('aria-invalid')) fieldError(inp, ''); });
  });

  /* ---------------------------------------------------------------------
     5. Estadísticas (se derivan del historial para que cuadren)
     --------------------------------------------------------------------- */
  function countTo(el, end, fmt) {
    if (EV.prefersReducedMotion()) { el.textContent = fmt(end); return; }
    var t0 = performance.now(), dur = 1000;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step); else el.textContent = fmt(end);
    })(t0);
  }

  function animateStats() {
    var n = HISTORY.length;
    var best = Math.max.apply(null, HISTORY.map(function (h) { return h.score; }));
    var mean = HISTORY.reduce(function (a, h) { return a + h.time; }, 0) / n;
    var tally = {};
    HISTORY.forEach(function (h) { tally[h.game] = (tally[h.game] || 0) + 1; });
    var fav = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; })[0];
    countTo($('#st-partidas'), n, function (v) { return String(Math.round(v)); });
    countTo($('#st-mejor'), best, function (v) { return Math.round(v).toLocaleString('es-CO'); });
    countTo($('#st-tiempo'), mean, fmtTime);
    $('#st-fav').textContent = fav;
    $('#st-favlbl').textContent = 'Juego favorito · ' + tally[fav] + ' partidas';
  }

  /* ---------------------------------------------------------------------
     6. Historial
     --------------------------------------------------------------------- */
  var COLS = {
    game:  { label: 'Juego',     asc: 'A a Z',               desc: 'Z a A',                first: 'asc',  cmp: function (a, b) { return a.game.localeCompare(b.game, 'es'); } },
    cat:   { label: 'Categoría', asc: 'A a Z',               desc: 'Z a A',                first: 'asc',  cmp: function (a, b) { return a.cat.localeCompare(b.cat, 'es'); } },
    level: { label: 'Nivel',     asc: 'de menor a mayor',    desc: 'de mayor a menor',     first: 'asc',  cmp: function (a, b) { return LEVELS[a.level].order - LEVELS[b.level].order; } },
    score: { label: 'Puntaje',   asc: 'menor primero',       desc: 'mayor primero',        first: 'desc', cmp: function (a, b) { return a.score - b.score; } },
    time:  { label: 'Tiempo',    asc: 'menor primero',       desc: 'mayor primero',        first: 'asc',  cmp: function (a, b) { return a.time - b.time; } },
    date:  { label: 'Fecha',     asc: 'más antigua primero', desc: 'más reciente primero', first: 'desc', cmp: function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; } }
  };

  // Opciones del selector de orden (en móvil sustituye a los encabezados)
  var sel = $('#hist-sort');
  sel.innerHTML = Object.keys(COLS).map(function (k) {
    return ['desc', 'asc'].map(function (d) { return '<option value="' + k + ':' + d + '">' + COLS[k].label + ': ' + COLS[k][d] + '</option>'; }).join('');
  }).join('');
  sel.value = 'date:desc';

  function renderChips() {
    var counts = {};
    HISTORY.forEach(function (h) { counts[h.gid] = (counts[h.gid] || 0) + 1; });
    var chips = [{ id: 'todos', name: 'Todos', n: HISTORY.length }].concat(GAMES.map(function (g) { return { id: g.id, name: g.name, n: counts[g.id] || 0 }; }));
    $('#hist-chips').innerHTML = chips.map(function (c) {
      return '<button type="button" class="ev-chip" aria-pressed="' + (c.id === state.filter) + '" data-game="' + c.id + '">' + esc(c.name) + ' <span class="ev-chip__count">' + c.n + '</span></button>';
    }).join('');
  }

  $('#hist-chips').addEventListener('click', function (e) {
    var chip = e.target.closest('.ev-chip');
    if (!chip) return;
    e.stopPropagation();
    if (chip.getAttribute('aria-pressed') === 'true') return;
    state.filter = chip.getAttribute('data-game');
    $$('#hist-chips .ev-chip').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
    renderHistory(true);
  });

  $$('.pf-th').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-sort');
      if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.sortKey = key; state.sortDir = COLS[key].first; }
      renderHistory(true);
    });
  });
  sel.addEventListener('change', function () {
    var p = sel.value.split(':');
    state.sortKey = p[0]; state.sortDir = p[1];
    renderHistory(true);
  });

  function rowHtml(h, i, animate) {
    var cat = CATS[h.cat] ? '<span class="ev-badge" data-cat="' + CATS[h.cat] + '">' + esc(h.cat) + '</span>' : '<span class="ev-badge">' + esc(h.cat) + '</span>';
    var lvl = '<span class="ev-badge ev-badge--' + LEVELS[h.level].badge + '">' + esc(h.level) + '</span>';
    return '<tr' + (animate ? ' class="pf-row-in" style="--ev-i:' + Math.min(i, 8) + '"' : '') + '>' +
      '<td data-k="game" class="pf-game">' + esc(h.game) + '</td>' +
      '<td data-k="cat">' + cat + '</td>' +
      '<td data-k="level">' + lvl + '</td>' +
      '<td data-k="score" class="pf-num pf-score">' + h.score.toLocaleString('es-CO') + '</td>' +
      '<td data-k="time" class="pf-num pf-muted">' + fmtTime(h.time) + '</td>' +
      '<td data-k="date" class="pf-num pf-muted"><time datetime="' + h.date + '">' + fmtDate(h.date) + '</time></td></tr>';
  }

  /** Dibuja la tabla según filtro y orden; announce = hablar el cambio al lector de pantalla. */
  function renderHistory(announce) {
    var col = COLS[state.sortKey];
    var rows = HISTORY.filter(function (h) { return state.filter === 'todos' || h.gid === state.filter; });
    rows.sort(function (a, b) {
      var r = col.cmp(a, b);
      if (state.sortDir === 'desc') r = -r;
      return r !== 0 ? r : COLS.date.cmp(b, a);   // desempate: más reciente primero
    });

    $$('#hist-table thead th').forEach(function (th) {
      var k = th.getAttribute('data-key');
      th.setAttribute('aria-sort', k === state.sortKey ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
    sel.value = state.sortKey + ':' + state.sortDir;

    var empty = rows.length === 0;
    $('#hist-wrap').hidden = empty;
    $('#hist-empty').hidden = !empty;
    $('#hist-body').innerHTML = rows.map(function (h, i) { return rowHtml(h, i, announce); }).join('');

    var who = state.filter === 'todos' ? 'todos los juegos' : gameName[state.filter];
    $('#hist-count').textContent = rows.length + (rows.length === 1 ? ' partida' : ' partidas') + ' · ' + who;
    if (empty) $('#hist-empty-title').textContent = 'Aún no has jugado «' + gameName[state.filter] + '»';
    if (announce) {
      $('#hist-status').textContent = empty
        ? 'Sin partidas de ' + gameName[state.filter] + '.'
        : 'Mostrando ' + rows.length + (rows.length === 1 ? ' partida' : ' partidas') + ' de ' + who + ', ordenadas por ' + col.label.toLowerCase() + ', ' + col[state.sortDir] + '.';
    }
  }

  /* ---------------------------------------------------------------------
     7. Selector de avatar: radiogroup nativo (Tab entra, flechas cambian)
     --------------------------------------------------------------------- */
  var CHECK = '<svg class="ev-icon" aria-hidden="true"><use href="icons.svg#i-check"/></svg>';
  var grid = $('#av-grid');
  var html = '';
  for (var n = 1; n <= 35; n++) {
    html += '<label class="pf-av"><input class="ev-sr-only" type="radio" name="avatar" value="' + n + '">' +
      '<span class="pf-av__box"><img src="' + avatarSrc(n) + '" alt="" width="72" height="72" loading="lazy" decoding="async">' +
      '<span class="pf-av__check" aria-hidden="true">' + CHECK + '</span></span>' +
      '<span class="ev-sr-only">Avatar ' + n + '</span></label>';
  }
  grid.innerHTML = html;

  function pop(el) {
    if (!el || EV.prefersReducedMotion()) return;
    el.classList.remove('is-pop');
    void el.offsetWidth;
    el.classList.add('is-pop');
  }

  function previewAvatar(n, animate) {
    $('#av-preview-img').src = avatarSrc(n);
    $('#av-preview-name').textContent = 'Avatar ' + n;
    if (animate) pop($('#av-preview-img').parentNode);
  }

  grid.addEventListener('change', function (e) {
    if (e.target.name === 'avatar') previewAvatar(+e.target.value, true);
  });

  // Al abrir: marca el avatar actual y lo deja a la vista
  $('#btn-avatar').addEventListener('click', function () {
    var cur = grid.querySelector('input[value="' + state.avatar + '"]');
    if (cur) cur.checked = true;
    previewAvatar(state.avatar, false);
    window.setTimeout(function () { if (cur) cur.closest('.pf-av').scrollIntoView({ block: 'nearest' }); }, 60);
  });

  $('#av-save').addEventListener('click', function () {
    var chosen = grid.querySelector('input:checked');
    if (!chosen) return;
    state.avatar = +chosen.value;
    store(AVATAR_KEY, String(state.avatar));
    $$('.js-avatar').forEach(function (img) { img.src = avatarSrc(state.avatar); });   // actualización inmediata
    pop($('#pf-avatar').parentNode);
    EV.closeDialog('dlg-avatar');
    EV.toast('Avatar guardado', { type: 'success' });
  });

  $('#pf-grade').addEventListener('change', function (e) {
    EV.toast('Grado actualizado: ' + e.target.value + '.º', { type: 'success' });
  });

  /* ---------------------------------------------------------------------
     8. Cierre de sesión con confirmación
     --------------------------------------------------------------------- */
  $('#salir-ok').addEventListener('click', function () {
    EV.closeDialog('dlg-salir');
    setView('invitado');
    EV.toast('Sesión cerrada. ¡Hasta pronto!', { type: 'info' });
  });

  /* ---------------------------------------------------------------------
     Arranque
     --------------------------------------------------------------------- */
  function init() {
    // Aplica el avatar guardado a todas las imágenes
    $$('.js-avatar').forEach(function (img) { img.src = avatarSrc(state.avatar); });
    renderChips();
    var qs = new URLSearchParams(window.location.search).get('estado');
    var saved = store(SESSION_KEY);
    var start = qs === 'invitado' ? 'invitado' : qs === 'sesion' ? 'sesion' : saved === 'guest' ? 'invitado' : 'sesion';
    setView(start, false);
  }
  init();
})();
