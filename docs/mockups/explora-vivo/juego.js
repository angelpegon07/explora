/* ==========================================================================
   EXPLORA VIVO · juego.js  (contenedor de juego unificado)
   Demostrado con «Completa la oración». Depende de mockup.js (window.EVMockup).

   Secciones
     1. Datos de ejemplo (mundos, niveles, preguntas, ranking)
     2. Utilidades y estado
     3. Mundos (fondo ilustrado + acento)
     4. Pantalla completa (diálogo único + Fullscreen API)
     5. Temporizador, puntaje y vidas
     6. Flujo de la partida (preparar → jugar → responder → final)
     7. Pantalla final: estrellas, Top 5 y guardado simulado (con error y reintento)
     8. Pausa, teclado y arranque

   Notas de accesibilidad: aria-live anuncia cada resultado; el juego se maneja
   con 1–4 y Enter; los diálogos son <dialog> modales (foco atrapado, Esc).
   Movimiento: solo transform/opacity; todo respeta prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';

  var EV = window.EVMockup;

  /* ---------------------------------------------------------------------
     1. Datos de ejemplo
     --------------------------------------------------------------------- */
  /** Mundos: fondo real del juego correspondiente + categoría de color para el chip. */
  var WORLDS = [
    { id: 'desierto', name: 'Desierto', cat: 8,  img: '/assets/juegos/juegos/completa/fondo.webp' },
    { id: 'playa',    name: 'Playa',    cat: 3,  img: '/assets/juegos/juegos/juego_ahorcado/fondo.webp' },
    { id: 'espacio',  name: 'Espacio',  cat: 6,  img: '/assets/juegos/juegos/laberinto/css/fondo.webp' },
    { id: 'pradera',  name: 'Pradera',  cat: 9,  img: '/assets/juegos/juegos/sopa_letras/images/fondo.webp' },
    { id: 'aula',     name: 'Aula',     cat: 5,  img: '/assets/juegos/juegos/banderas-color/assets/fondo.png' },
    { id: 'montana',  name: 'Montaña',  cat: 11, img: '/assets/juegos/juegos/arrastra/img/fondo.png' }
  ];

  /** Niveles: vidas y segundos por pregunta. */
  var LEVELS = {
    principiante: { name: 'Principiante', lives: 3, secs: 20 },
    intermedio:   { name: 'Intermedio',   lives: 3, secs: 15 },
    experto:      { name: 'Experto',      lives: 2, secs: 10 }
  };

  /** Cinco preguntas de cultura general (neutras). `answer` es el índice correcto. */
  var QUESTIONS = [
    { pre: 'La capital de Colombia es ', post: '.', options: ['Medellín', 'Bogotá', 'Cali', 'Cartagena'], answer: 1 },
    { pre: 'El ', post: ' de los Andes aparece en el escudo de Colombia.', options: ['colibrí', 'tucán', 'cóndor', 'oso'], answer: 2 },
    { pre: 'El río Magdalena desemboca en el mar ', post: '.', options: ['Caribe', 'Pacífico', 'Mediterráneo', 'Báltico'], answer: 0 },
    { pre: 'Las tres cordilleras de los Andes colombianos son la Occidental, la Central y la ', post: '.', options: ['Nevada', 'Austral', 'Septentrional', 'Oriental'], answer: 3 },
    { pre: 'La moneda de Colombia es el peso ', post: '.', options: ['colombiano', 'cafetero', 'andino', 'dorado'], answer: 0 }
  ];

  /** Top 5 de ejemplo (nombres de pila genéricos): [nombre, avatar, puntaje] */
  var TOP = [['Camila', 4, 980], ['Santiago', 17, 940], ['Valentina', 9, 905], ['Mateo', 22, 870], ['Sofía', 30, 820]];

  /* ---------------------------------------------------------------------
     2. Utilidades y estado
     --------------------------------------------------------------------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* modo privado o bloqueado: se sigue sin persistir */ }
    return null;
  }
  function reduced() { return EV.prefersReducedMotion(); }
  function icon(name, cls) { return '<svg class="ev-icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="icons.svg#i-' + name + '"/></svg>'; }
  function fmtTime(ms) {
    var s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  var FS_KEY = 'ev-demo-fs-nopreguntar';
  var params = new URLSearchParams(window.location.search);

  var body = document.body;
  var S = {
    phase: 'prep',        // prep | play | end
    world: 'desierto',
    levelKey: 'principiante',
    catName: 'Departamentos',
    catId: 1,
    qi: 0,
    score: 0,
    shownScore: 0,
    lives: 3,
    maxLives: 3,
    ok: 0,
    answered: false,
    elapsed: 0,           // ms acumulados en preguntas respondidas
    kbd: false,           // la última interacción fue con teclado
    after: null,          // qué hacer al cerrar el diálogo final / pausa
    saveFailOnce: false
  };

  var el = {
    stats: $('#hud-stats'), sub: $('#hud-sub'),
    prep: $('#pantalla-prep'), play: $('#pantalla-juego'),
    qCard: $('#q-card'), qCount: $('#q-count'), qCat: $('#q-cat'), qSentence: $('#q-sentence'),
    opts: $('#opts'), pips: $('#pips'), fb: $('#fb'), next: $('#btn-next'),
    timer: $('.jv-timer'), timerTxt: $('#timer-txt'), timerBar: $('#timer-bar'),
    score: $('#score'), lives: $('#lives'), live: $('#sr-live'),
    dlgFs: $('#dlg-fs'), dlgPausa: $('#dlg-pausa'), dlgFinal: $('#dlg-final')
  };

  /* ---------------------------------------------------------------------
     3. Mundos
     --------------------------------------------------------------------- */
  var worldImgs = {};

  /** Crea las capas de fondo (la del mundo activo con prioridad, el resto diferido). */
  function buildWorldLayers() {
    var layer = $('#mundo-fondo');
    WORLDS.forEach(function (w) {
      var img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      worldImgs[w.id] = img;
      layer.appendChild(img);
    });
    setWorld(S.world, true);
    // Las demás se cargan en segundo plano para que el cambio sea instantáneo
    window.setTimeout(function () {
      WORLDS.forEach(function (w) { if (!worldImgs[w.id].src) worldImgs[w.id].src = w.img; });
    }, 600);
  }

  function renderWorldChips() {
    $$('[data-worlds]').forEach(function (box) {
      box.innerHTML = WORLDS.map(function (w) {
        return '<button type="button" class="ev-chip" data-cat="' + w.cat + '" data-world="' + w.id + '" aria-pressed="' + (w.id === S.world) + '">' + w.name + '</button>';
      }).join('');
      // Selección única propia (stopPropagation: mockup.js permitiría dejar sin mundo)
      box.addEventListener('click', function (e) {
        var chip = e.target.closest('.ev-chip[data-world]');
        if (!chip) return;
        e.stopPropagation();
        setWorld(chip.getAttribute('data-world'));
      });
    });
  }

  /** Cambia fondo y acento; fundido cruzado por opacidad. */
  function setWorld(id, silent) {
    var w = WORLDS.filter(function (x) { return x.id === id; })[0] || WORLDS[0];
    S.world = w.id;
    body.setAttribute('data-world', w.id);
    WORLDS.forEach(function (x) {
      var img = worldImgs[x.id];
      if (!img) return;
      if (x.id === w.id && !img.src) img.src = x.img;
      img.classList.toggle('is-on', x.id === w.id);
    });
    $$('.ev-chip[data-world]').forEach(function (c) {
      c.setAttribute('aria-pressed', c.getAttribute('data-world') === w.id ? 'true' : 'false');
    });
    if (!silent) {
      el.live.textContent = 'Mundo ' + w.name;
      updateSub();
    }
  }

  function updateSub() {
    var w = WORLDS.filter(function (x) { return x.id === S.world; })[0];
    el.sub.textContent = S.phase === 'prep'
      ? 'Mundo ' + w.name + ' · elige nivel y categoría'
      : w.name + ' · ' + LEVELS[S.levelKey].name + ' · ' + S.catName;
  }

  /* ---------------------------------------------------------------------
     4. Pantalla completa: UN solo diálogo con estilo común
     --------------------------------------------------------------------- */
  var docEl = document.documentElement;
  var fsCapable = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
  var btnFs = $('#btn-fs');

  function isFs() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

  /** Llama a la Fullscreen API real (requiere gesto del usuario); nunca lanza. */
  function enterFullscreen() {
    try {
      var f = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      var r = f && f.call(docEl);
      if (r && r.catch) r.catch(function () { /* el navegador lo rechazó */ });
    } catch (e) { /* sin soporte */ }
  }
  function exitFullscreen() {
    try {
      var f = document.exitFullscreen || document.webkitExitFullscreen;
      var r = f && f.call(document);
      if (r && r.catch) r.catch(function () {});
    } catch (e) {}
  }

  function syncFsButton() {
    if (!btnFs) return;
    var on = isFs();
    btnFs.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnFs.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Activar pantalla completa');
  }

  function rememberFsChoice() {
    if ($('#fs-nomore').checked) store(FS_KEY, '1');
  }

  function initFullscreen() {
    if (!fsCapable) return;            // p. ej. iPhone: no hay API, no se pregunta
    btnFs.hidden = false;
    btnFs.addEventListener('click', function () { if (isFs()) exitFullscreen(); else enterFullscreen(); });
    document.addEventListener('fullscreenchange', syncFsButton);
    document.addEventListener('webkitfullscreenchange', syncFsButton);

    $('#fs-yes').addEventListener('click', function () {
      rememberFsChoice();
      enterFullscreen();               // dentro del gesto de clic
      EV.closeDialog(el.dlgFs);
    });
    $('#fs-no').addEventListener('click', function () { rememberFsChoice(); EV.closeDialog(el.dlgFs); });
    el.dlgFs.addEventListener('close', rememberFsChoice);   // también al cerrar con Esc

    // Se pregunta una sola vez por visita, salvo «No volver a preguntar» (o ?fs=1 para forzarlo)
    if (params.get('fs') === '1' || (!store(FS_KEY) && !isFs())) EV.openDialog(el.dlgFs);
  }

  /* ---------------------------------------------------------------------
     5. Temporizador, puntaje y vidas
     --------------------------------------------------------------------- */
  var T = { limit: 20000, left: 20000, last: 0, active: false, paused: false, id: null, lastSec: -1 };

  function renderTimer() {
    var sec = Math.ceil(T.left / 1000);
    if (sec !== T.lastSec) {
      T.lastSec = sec;
      el.timerTxt.textContent = fmtTime(sec * 1000);
    }
    EV.setProgress(el.timerBar, T.left / T.limit);
    el.timer.classList.toggle('is-low', T.left <= 5000);
  }

  function startTimer(secs) {
    clearInterval(T.id);
    T.limit = T.left = secs * 1000;
    T.last = performance.now();
    T.active = true;
    T.paused = false;
    T.lastSec = -1;
    renderTimer();
    T.id = window.setInterval(tick, 100);
  }
  function tick() {
    if (!T.active || T.paused) return;
    var now = performance.now();
    // Pestaña en segundo plano: el tiempo no corre (evita fallos injustos al volver)
    if (document.hidden) { T.last = now; return; }
    T.left -= now - T.last;
    T.last = now;
    if (T.left <= 0) { T.left = 0; renderTimer(); answer(-1, true); return; }
    renderTimer();
  }
  function stopTimer() { T.active = false; clearInterval(T.id); }
  function pauseTimer() { T.paused = true; }
  function resumeTimer() { T.last = performance.now(); T.paused = false; }

  /** Cuenta el puntaje hacia el nuevo valor (números tabulares: no «bailan»). */
  function setScore(to) {
    var from = S.shownScore, t0 = performance.now(), dur = 650;
    S.score = to;
    el.score.classList.remove('is-bump');
    if (reduced()) { S.shownScore = to; el.score.textContent = to.toLocaleString('es-CO'); return; }
    void el.score.offsetWidth;
    el.score.classList.add('is-bump');
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur);
      S.shownScore = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      el.score.textContent = S.shownScore.toLocaleString('es-CO');
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  var HEART = '<svg class="jv-heart{c}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.3C1.7 8 3.6 4.8 6.8 4.8c2 0 3.5 1 5.2 3 1.7-2 3.2-3 5.2-3 3.2 0 5.1 3.2 4 6.4-1.7 4.7-9.2 9.3-9.2 9.3z"/></svg>';
  function renderLives(justLost) {
    var h = '';
    for (var i = 0; i < S.maxLives; i++) {
      var cls = i >= S.lives ? ' is-lost' : '';
      if (justLost && i === S.lives) cls += ' is-hit';
      h += HEART.replace('{c}', cls);
    }
    el.lives.innerHTML = h;
    el.lives.setAttribute('aria-label', 'Vidas: ' + S.lives + ' de ' + S.maxLives);
  }

  /* ---------------------------------------------------------------------
     6. Flujo de la partida
     --------------------------------------------------------------------- */
  function showPhase(phase) {
    S.phase = phase;
    body.setAttribute('data-phase', phase);
    el.prep.hidden = phase !== 'prep';
    el.play.hidden = phase !== 'play';
    el.stats.hidden = phase !== 'play';
    updateSub();
  }

  function startGame() {
    var lvl = $('input[name="nivel"]:checked');
    var cat = $('input[name="categoria"]:checked');
    S.levelKey = lvl ? lvl.value : 'principiante';
    S.catName = cat ? cat.value : 'Departamentos';
    S.catId = cat ? parseInt(cat.getAttribute('data-cat-id'), 10) : 1;
    var L = LEVELS[S.levelKey];
    S.lives = S.maxLives = L.lives;
    S.pips = [];
    S.ok = 0; S.qi = 0; S.elapsed = 0; S.score = 0; S.shownScore = 0;
    S.saveFailOnce = $('#sim-error').checked || params.get('error') === 'guardar';
    el.score.textContent = '0';
    renderLives(false);
    el.qCat.textContent = S.catName;
    el.qCat.setAttribute('data-cat', String(S.catId));
    buildPips();
    showPhase('play');
    window.scrollTo(0, 0);
    loadQuestion(0);
  }

  function buildPips() {
    el.pips.innerHTML = QUESTIONS.map(function () { return '<li class="jv-pip"></li>'; }).join('');
  }
  function setPip(i, state) {
    var p = el.pips.children[i];
    if (!p) return;
    p.className = 'jv-pip' + (state ? ' is-' + state : '');
    p.innerHTML = state === 'ok' ? icon('check') : state === 'bad' ? icon('close') : '';
  }

  function loadQuestion(i) {
    S.qi = i;
    S.answered = false;
    var q = QUESTIONS[i];
    el.qCount.textContent = 'Pregunta ' + (i + 1) + ' de ' + QUESTIONS.length;
    for (var k = 0; k < QUESTIONS.length; k++) setPip(k, k < i ? S.pips[k] : (k === i ? 'current' : ''));

    // Oración con hueco (el lector de pantalla oye «espacio en blanco»)
    el.qSentence.innerHTML = '';
    el.qSentence.appendChild(document.createTextNode(q.pre));
    var blank = document.createElement('span');
    blank.className = 'jv-blank';
    blank.innerHTML = '<span class="ev-sr-only">espacio en blanco</span><span class="jv-blank__fill" aria-hidden="true">&nbsp;</span>';
    el.qSentence.appendChild(blank);
    el.qSentence.appendChild(document.createTextNode(q.post));

    // Opciones: botones grandes con atajo numérico
    el.opts.innerHTML = '';
    q.options.forEach(function (text, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'jv-opt';
      b.setAttribute('data-i', String(idx));
      b.setAttribute('aria-keyshortcuts', String(idx + 1));
      b.innerHTML = '<span class="jv-opt__key" aria-hidden="true">' + (idx + 1) + '</span>' +
        '<span class="jv-opt__label"></span>' +
        '<span class="jv-opt__state" aria-hidden="true"></span>';
      b.querySelector('.jv-opt__label').textContent = text;
      el.opts.appendChild(b);
    });

    el.fb.className = 'jv-feedback__msg';
    el.fb.textContent = '';
    el.next.hidden = true;

    // Reinicia la animación de entrada de la tarjeta
    el.qCard.classList.remove('is-enter');
    void el.qCard.offsetWidth;
    el.qCard.classList.add('is-enter');

    el.live.textContent = 'Pregunta ' + (i + 1) + ' de ' + QUESTIONS.length + '. ' + q.pre + ' espacio en blanco ' + q.post;
    startTimer(LEVELS[S.levelKey].secs);
    if (S.kbd) el.opts.firstChild.focus({ preventScroll: true });
    else { el.qCard.setAttribute('tabindex', '-1'); el.qCard.focus({ preventScroll: true }); }
  }

  /** Procesa una respuesta (idx = -1 si se acabó el tiempo). */
  function answer(idx, byTimeout) {
    if (S.answered || S.phase !== 'play') return;
    S.answered = true;
    var q = QUESTIONS[S.qi];
    var good = idx === q.answer;
    var spentMs = T.limit - T.left;
    S.elapsed += spentMs;
    var secsLeft = Math.round(T.left / 1000);
    stopTimer();

    var btns = $$('.jv-opt', el.opts);
    btns.forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
    var chosen = btns[idx], right = btns[q.answer];
    var fill = $('.jv-blank__fill', el.qSentence);
    var word = q.options[q.answer];

    // El hueco muestra la respuesta correcta en ambos casos
    fill.textContent = word;
    fill.parentNode.classList.add('is-filled');
    right.classList.add('is-correct');
    right.querySelector('.jv-opt__state').innerHTML = icon('check');

    if (good) {
      var gain = 100 + secsLeft * 5;
      S.ok++;
      setScore(S.score + gain);
      el.fb.className = 'jv-feedback__msg is-ok';
      el.fb.innerHTML = icon('check-circle') + '<span>¡Correcto! +' + gain + ' puntos</span>';
      S.pips[S.qi] = 'ok';
      setPip(S.qi, 'ok');
      EV.confetti(right, { count: 30 });
    } else {
      S.lives = Math.max(0, S.lives - 1);
      renderLives(true);
      if (chosen) {
        chosen.classList.add('is-wrong');
        chosen.querySelector('.jv-opt__state').innerHTML = icon('close');
      }
      el.fb.className = 'jv-feedback__msg is-bad';
      el.fb.innerHTML = icon('x-circle') + '<span>' + (byTimeout ? 'Se acabó el tiempo. ' : 'Casi. ') + 'La respuesta era «' + esc(word) + '».</span>';
      S.pips[S.qi] = 'bad';
      setPip(S.qi, 'bad');
    }

    var last = S.qi === QUESTIONS.length - 1 || S.lives === 0;
    el.next.firstChild.nodeValue = last ? 'Ver resultado ' : 'Siguiente ';
    el.next.hidden = false;
    el.next.focus({ preventScroll: true });
  }

  function nextStep() {
    if (S.qi === QUESTIONS.length - 1 || S.lives === 0) finish();
    else loadQuestion(S.qi + 1);
  }

  /* ---------------------------------------------------------------------
     7. Pantalla final
     --------------------------------------------------------------------- */
  var STAR = '<svg class="jv-star{on}" style="--i:{i}" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>';

  function finish() {
    stopTimer();
    S.phase = 'end';
    var stars = S.ok >= 4 ? 3 : S.ok >= 2 ? 2 : 1;
    var msg = S.lives === 0 ? 'Te quedaste sin vidas, pero cada intento te hace explorar mejor. ¡Tú puedes!'
      : stars === 3 ? '¡Increíble! Conoces muy bien Colombia.'
      : stars === 2 ? '¡Muy bien! Un poco más de práctica y llegas al Top.'
      : '¡Buen intento! Cada partida te enseña algo nuevo.';

    var stBox = $('#stars');
    stBox.classList.remove('is-playing');
    stBox.innerHTML = [0, 1, 2].map(function (i) { return STAR.replace('{on}', i < stars ? ' is-on' : '').replace('{i}', String(i)); }).join('');
    stBox.setAttribute('aria-label', stars + ' de 3 estrellas');
    $('#final-msg').textContent = msg;
    $('#f-score').textContent = S.score.toLocaleString('es-CO');
    $('#f-time').textContent = fmtTime(S.elapsed);
    $('#f-ok').textContent = S.ok + '/' + QUESTIONS.length;
    buildMiniTop();

    S.after = null;
    EV.openDialog(el.dlgFinal);
    // Las estrellas aparecen en secuencia
    window.requestAnimationFrame(function () { stBox.classList.add('is-playing'); });
    saveResult();
  }

  function buildMiniTop() {
    var avatar = store('ev-demo-avatar');
    avatar = /^\d{1,2}$/.test(avatar || '') ? avatar : '12';
    var rows = TOP.map(function (r) { return { n: r[0], a: r[1], s: r[2], me: false }; });
    rows.push({ n: 'Tú', a: avatar, s: S.score, me: true });
    // Desempate: tu fila va antes que una igual
    rows.sort(function (x, y) { return y.s - x.s || (y.me ? 1 : 0) - (x.me ? 1 : 0); });
    var mine = rows.map(function (r) { return r.me; }).indexOf(true);
    // Si quedas fuera del Top 5, se muestran los 4 primeros y tu fila con su puesto real
    var extra = mine >= 5;
    var shown = rows.slice(0, extra ? 4 : 5);
    var html = shown.map(function (r, i) { return miniRow(r, i); }).join('');
    if (extra) html += miniRow(rows[mine], mine);
    $('#mini-top').innerHTML = html;
  }
  function miniRow(r, i) {
    return '<tr class="ev-ranking__row' + (r.me ? ' is-me' : '') + '" data-pos="' + (i + 1) + '"' + (r.me ? ' aria-current="true"' : '') + '>' +
      '<td><span class="ev-ranking__pos"><span class="ev-sr-only">Puesto </span>' + (i + 1) + '</span></td>' +
      '<td><div class="ev-ranking__player"><span class="ev-avatar ev-avatar--sm"><img src="/assets/juegos/images/avatars/' + r.a + '.png" alt="" width="32" height="32"></span>' +
      '<span>' + esc(r.n) + (r.me ? '<span class="ev-sr-only"> (tu resultado)</span>' : '') + '</span></div></td>' +
      '<td class="ev-ranking__num">' + r.s.toLocaleString('es-CO') + '</td></tr>';
  }

  /* ----- Guardado simulado: carga → éxito, o error con reintento ----- */
  /** Aviso dentro del diálogo (un toast del documento quedaría tapado por la capa superior). */
  function dialogToast(message, type) {
    var host = el.dlgFinal.querySelector('.jv-dtoast');
    if (!host) {
      host = document.createElement('div');
      host.className = 'jv-dtoast';
      el.dlgFinal.appendChild(host);
    }
    var t = document.createElement('div');
    t.className = 'ev-toast ev-toast--' + type;
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.innerHTML = icon(type === 'error' ? 'x-circle' : 'check-circle') + '<span class="ev-toast__text"></span>';
    t.querySelector('.ev-toast__text').textContent = message;
    host.appendChild(t);
    window.setTimeout(function () { t.remove(); }, 3600);
  }

  function saveResult() {
    var box = $('#save-state');
    box.className = 'jv-save';
    box.innerHTML = '<span class="jv-spin" aria-hidden="true"></span><span>Guardando tu resultado…</span>';
    window.setTimeout(function () {
      if (S.saveFailOnce) {
        S.saveFailOnce = false;     // el reintento sí funciona
        box.className = 'jv-save is-err';
        box.innerHTML = icon('x-circle') + '<span>No pudimos guardar tu resultado.</span>' +
          '<button type="button" class="ev-btn ev-btn--sm ev-btn--danger" id="btn-retry">Reintentar</button>';
        $('#btn-retry').addEventListener('click', saveResult);
        dialogToast('No se pudo guardar el resultado', 'error');
      } else {
        box.className = 'jv-save is-ok';
        box.innerHTML = icon('check-circle') + '<span>Resultado guardado</span>';
        dialogToast('Resultado guardado', 'success');
      }
    }, 1100);
  }

  /* ---------------------------------------------------------------------
     8. Pausa, teclado y arranque
     --------------------------------------------------------------------- */
  function bindUi() {
    $('#btn-empezar').addEventListener('click', startGame);
    el.opts.addEventListener('click', function (e) {
      var b = e.target.closest('.jv-opt');
      if (b && b.getAttribute('aria-disabled') !== 'true') answer(parseInt(b.getAttribute('data-i'), 10));
    });
    el.next.addEventListener('click', nextStep);

    // Pausa
    $('#btn-pausa').addEventListener('click', function () {
      if (S.phase !== 'play') return;
      pauseTimer();
      EV.openDialog(el.dlgPausa);
    });
    el.dlgPausa.addEventListener('close', function () {
      if (S.after === 'restart') { S.after = null; startGame(); return; }
      if (S.phase === 'play' && T.active) resumeTimer();
    });
    $('#btn-reiniciar').addEventListener('click', function () { S.after = 'restart'; EV.closeDialog(el.dlgPausa); });

    // Final
    $('#btn-again').addEventListener('click', function () { S.after = 'again'; EV.closeDialog(el.dlgFinal); });
    el.dlgFinal.addEventListener('close', function () {
      var host = el.dlgFinal.querySelector('.jv-dtoast');
      if (host) host.innerHTML = '';
      if (S.after === 'again') { S.after = null; startGame(); }
      else showPhase('prep');       // Esc: vuelve a la preparación
    });

    // Teclado: 1–4 eligen; la última entrada define si se mueve el foco a la pregunta
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Tab' || e.key.indexOf('Arrow') === 0 || e.key === 'Enter' || e.key === ' ') S.kbd = true;
      if (S.phase !== 'play' || S.answered || document.querySelector('dialog[open]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-4]$/.test(e.key)) {
        var idx = parseInt(e.key, 10) - 1;
        if (idx < QUESTIONS[S.qi].options.length) { S.kbd = true; e.preventDefault(); answer(idx); }
      }
    });
    document.addEventListener('pointerdown', function () { S.kbd = false; });
  }

  function init() {
    renderWorldChips();
    buildWorldLayers();
    bindUi();
    showPhase('prep');
    initFullscreen();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
