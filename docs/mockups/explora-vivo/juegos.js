/* ==========================================================================
   EXPLORA VIVO · juegos.js  (portal de juegos)
   Depende de mockup.js (window.EVMockup). Sin librerías.

   Secciones
     1. Utilidades y almacenamiento seguro
     2. Estado de sesión (invitado / con sesión) y diálogo de acceso
     3. Hero: contadores animados y parallax
     4. Tarjetas: entrada escalonada, avisos de demostración y filtro por nivel
     5. Ranking Top 5 por juego (datos de ejemplo)
   Todo el movimiento solo usa transform/opacity y se desactiva con
   prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';

  var EV = window.EVMockup;
  var reduced = function () { return EV.prefersReducedMotion(); };

  /* ---------------------------------------------------------------------
     1. Utilidades
     --------------------------------------------------------------------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /** localStorage puede lanzar (modo privado): siempre dentro de try/catch. */
  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* sin persistencia */ }
    return null;
  }

  var ICON_ERR = '<svg class="ev-icon ev-icon--sm" aria-hidden="true"><use href="icons.svg#i-x-circle"/></svg>';

  /* ---------------------------------------------------------------------
     2. Sesión de demostración (se comparte con perfil.html vía localStorage)
     --------------------------------------------------------------------- */
  var SESSION_KEY = 'ev-demo-sesion';   // 'user' | 'guest'
  var AVATAR_KEY = 'ev-demo-avatar';    // número 1-35
  var NAME_KEY = 'ev-demo-nombre';

  var session = store(SESSION_KEY) === 'user' ? 'user' : 'guest';

  /** Muestra u oculta los elementos según el estado de sesión. */
  function renderSession() {
    var logged = session === 'user';
    $$('[data-when="guest"]').forEach(function (el) { el.hidden = logged; });
    $$('[data-when="user"]').forEach(function (el) { el.hidden = !logged; });
    var banner = $('#banner-invitado');
    if (banner) banner.hidden = logged;
    var av = store(AVATAR_KEY);
    var img = $('#top-avatar');
    if (img && av && /^\d{1,2}$/.test(av)) img.src = '/assets/juegos/images/avatars/' + av + '.png';
  }

  function setSession(next) {
    session = next;
    store(SESSION_KEY, next);
    renderSession();
  }

  $('#btn-salir').addEventListener('click', function () {
    setSession('guest');
    EV.toast('Sesión cerrada', { type: 'info' });
  });

  /* ----- Diálogo de acceso: validación accesible + estado de carga ----- */
  var form = $('#form-login');
  var fUser = $('#login-user'), fPass = $('#login-pass');
  var submit = $('#login-submit');
  var summary = $('#login-resumen');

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

  function clearErrors() {
    fieldError(fUser, '');
    fieldError(fPass, '');
    summary.hidden = true;
    summary.textContent = '';
  }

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
    // Estado de carga simulado (el botón se vuelve spinner y no admite doble envío)
    submit.classList.add('is-loading');
    submit.setAttribute('aria-busy', 'true');
    window.setTimeout(function () {
      submit.classList.remove('is-loading');
      submit.removeAttribute('aria-busy');
      form.reset();
      EV.closeDialog('dlg-login');
      setSession('user');
      store(NAME_KEY, user);
      EV.toast('¡Hola, ' + user + '! Tu progreso se guardará.', { type: 'success' });
    }, 1200);
  });

  // Al cerrar el diálogo se limpian los mensajes
  $('#dlg-login').addEventListener('close', clearErrors);
  [fUser, fPass].forEach(function (inp) {
    inp.addEventListener('input', function () { if (inp.hasAttribute('aria-invalid')) fieldError(inp, ''); });
  });

  /* ---------------------------------------------------------------------
     3. Hero: contadores y parallax
     --------------------------------------------------------------------- */
  /** Cuenta de 0 al valor final con easing suave (cambia texto, no estilos). */
  function countUp(el) {
    var end = parseInt(el.getAttribute('data-count'), 10);
    var start = performance.now(), dur = 1100;
    function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(end * eased));
      if (t < 1) requestAnimationFrame(step);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  var statsBox = $('.jv-stats');
  if (statsBox && !reduced() && 'IntersectionObserver' in window) {
    var statObs = new IntersectionObserver(function (entries, o) {
      if (entries.some(function (en) { return en.isIntersecting; })) {
        $$('.jv-stat__num').forEach(countUp);
        o.disconnect();
      }
    }, { threshold: 0.4 });
    statObs.observe(statsBox);
  }

  // Parallax suave del mapa: solo transform, desactivado con reduced-motion
  var hero = $('.jv-hero');
  if (hero && !reduced()) {
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        if (y < hero.offsetHeight + 200) hero.style.setProperty('--jv-py', (y * 0.16).toFixed(1) + 'px');
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------------------------------------------------------------------
     4. Tarjetas
     --------------------------------------------------------------------- */
  var items = $$('.jv-grid__item');

  // Entrada escalonada cuando cada tarjeta entra en pantalla
  if ('IntersectionObserver' in window) {
    items.forEach(function (it, i) { it.classList.add('jv-reveal'); it.style.setProperty('--ev-i', String(i % 4)); });
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); revealObs.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (it) { revealObs.observe(it); });
  }

  // Los juegos que no están en la maqueta avisan en lugar de navegar
  $$('[data-demo]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      EV.toast('«' + a.getAttribute('data-demo') + '» usará este mismo contenedor. En la maqueta solo «Completa la oración» se puede jugar.', { type: 'info' });
    });
  });

  /* ----- Filtro por nivel: atenúa y reordena (FLIP con transform) ----- */
  var chipsBox = $('#filtro-nivel');
  var statusEl = $('#filtro-estado');

  function applyLevel(level) {
    var before = items.map(function (it) { return it.getBoundingClientRect(); });
    var shown = 0;
    var rank = 0;
    items.forEach(function (it) {
      var match = level === 'todos' || it.getAttribute('data-niveles').split(' ').indexOf(level) !== -1;
      it.classList.toggle('is-dim', !match);
      it.style.order = match ? String(rank++) : String(100 + items.indexOf(it));
      if (match) shown++;
    });
    statusEl.textContent = level === 'todos'
      ? 'Mostrando los 7 juegos.'
      : 'Se destacan ' + shown + ' de 7 juegos con nivel ' + level + '.';
    if (reduced() || !Element.prototype.animate) return;
    items.forEach(function (it, i) {
      var a = before[i], b = it.getBoundingClientRect();
      var dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      it.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    });
  }

  // Selección única: gestionada aquí (stopPropagation evita que mockup.js
  // permita desactivar el chip activo y dejar el filtro sin selección).
  chipsBox.addEventListener('click', function (e) {
    var chip = e.target.closest('.ev-chip');
    if (!chip) return;
    e.stopPropagation();
    if (chip.getAttribute('aria-pressed') === 'true') return;
    $$('.ev-chip', chipsBox).forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
    applyLevel(chip.getAttribute('data-nivel'));
  });

  /* ---------------------------------------------------------------------
     5. Ranking Top 5 (datos inventados; nombres de pila genéricos)
        fila = [nombre, avatar 1-35, grado, puntaje, tiempo "mm:ss"]
     --------------------------------------------------------------------- */
  var GAMES = [
    { id: 'completa', name: 'Completa la oración', rows: [
      ['Camila', 4, 5, 980, '01:12'], ['Santiago', 17, 6, 940, '01:20'], ['Valentina', 9, 4, 905, '01:31'],
      ['Mateo', 22, 5, 870, '01:44'], ['Sofía', 30, 7, 820, '01:49']] },
    { id: 'navega', name: 'Navega y aprende', rows: [
      ['Samuel', 6, 7, 1210, '03:05'], ['Isabella', 14, 5, 1130, '03:18'], ['Emiliano', 25, 8, 1075, '03:42'],
      ['Daniela', 2, 6, 990, '03:51'], ['Tomás', 33, 5, 940, '04:02']] },
    { id: 'banderas', name: 'Conoce las banderas', rows: [
      ['Luciana', 11, 3, 760, '00:58'], ['Martín', 19, 4, 735, '01:03'], ['Salomé', 27, 3, 700, '01:10'],
      ['Julián', 8, 5, 655, '01:16'], ['Mariana', 35, 4, 640, '01:22']] },
    { id: 'puzzle', name: 'Rompecabezas', rows: [
      ['Andrés', 13, 6, 890, '02:10'], ['Gabriela', 5, 5, 860, '02:22'], ['Nicolás', 21, 7, 815, '02:35'],
      ['Paula', 28, 4, 770, '02:41'], ['Felipe', 16, 6, 735, '02:57']] },
    { id: 'sopa', name: 'Sopa de letras', rows: [
      ['Antonia', 3, 5, 1020, '02:30'], ['Emmanuel', 24, 6, 985, '02:41'], ['Renata', 10, 4, 950, '02:55'],
      ['Joaquín', 31, 7, 900, '03:08'], ['Mía', 7, 5, 860, '03:19']] },
    { id: 'ahorcado', name: 'Adivina la palabra', rows: [
      ['Simón', 18, 6, 840, '01:36'], ['Laura', 1, 5, 810, '01:45'], ['David', 26, 7, 790, '01:52'],
      ['Ana', 12, 4, 745, '02:03'], ['Esteban', 34, 5, 710, '02:11']] },
    { id: 'ubica', name: 'Ubica los puntos', rows: [] }   // sin partidas: muestra el estado vacío
  ];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function rowHtml(r, i) {
    return '<tr class="ev-ranking__row" data-pos="' + (i + 1) + '">' +
      '<td><span class="ev-ranking__pos"><span class="ev-sr-only">Puesto </span>' + (i + 1) + '</span></td>' +
      '<td><div class="ev-ranking__player"><span class="ev-avatar ev-avatar--sm"><img src="/assets/juegos/images/avatars/' + r[1] + '.png" alt="" width="32" height="32" loading="lazy"></span>' +
      '<span>' + esc(r[0]) + '<small class="jv-grade-sm"> · ' + r[2] + '.º</small></span></div></td>' +
      '<td>' + r[2] + '.º</td>' +
      '<td class="ev-ranking__num">' + r[3].toLocaleString('es-CO') + '</td>' +
      '<td class="ev-ranking__num">' + r[4] + '</td></tr>';
  }

  function panelHtml(g, i) {
    var hidden = i === 0 ? '' : ' hidden';
    var head = '<div class="jv-rank__game"><h3>' + esc(g.name) + '</h3><span class="ev-badge ev-badge--info">Todos los niveles</span></div>';
    var body;
    if (!g.rows.length) {
      body = '<div class="jv-empty">' +
        '<div class="jv-empty__rows" aria-hidden="true">' +
        [0, 1, 2].map(function () {
          return '<div class="jv-empty__row"><span class="ev-skeleton ev-skeleton--circle" style="width:32px;height:32px"></span>' +
            '<span class="ev-skeleton ev-skeleton--text"></span><span class="ev-skeleton ev-skeleton--text"></span></div>';
        }).join('') + '</div>' +
        '<div class="jv-empty__msg"><p><strong>Aún no hay partidas</strong>Sé la primera persona en aparecer en el Top 5 de este juego.</p>' +
        '<a class="ev-btn ev-btn--sm" href="#juegos">Ver los juegos</a></div></div>';
    } else {
      body = '<table class="ev-ranking jv-rt"><caption class="ev-sr-only">Top 5 de ' + esc(g.name) + '</caption>' +
        '<thead><tr><th scope="col"><span class="ev-sr-only">Puesto</span></th><th scope="col">Jugador</th>' +
        '<th scope="col" class="jv-hide-sm">Grado</th><th scope="col" class="ev-ranking__num">Puntaje</th><th scope="col" class="ev-ranking__num">Tiempo</th></tr></thead>' +
        '<tbody>' + g.rows.map(rowHtml).join('') + '</tbody></table>';
    }
    return '<div class="ev-tabpanel" role="tabpanel" id="panel-' + g.id + '" aria-labelledby="tab-' + g.id + '"' + hidden + ' tabindex="0">' + head + body + '</div>';
  }

  // Se generan al cargar el script: mockup.js resuelve los paneles al hacer clic
  $('#paneles-ranking').innerHTML = GAMES.map(panelHtml).join('');

  renderSession();
})();
