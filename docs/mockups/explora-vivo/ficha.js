/* ==========================================================================
   EXPLORA VIVO · ficha.js
   Lógica de la ficha: hoja arrastrable (móvil), ampliar, estados de carga y
   error, visor de imágenes, compartir y el test interactivo. Sin librerías.
   Depende de window.EVMockup (mockup.js) para hoja, diálogo, avisos y confeti.
   Las pestañas las enlaza mockup.js solo (flechas, Inicio y Fin).
   ========================================================================== */
(function () {
  'use strict';

  var EV = window.EVMockup;
  var root = document.documentElement;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduced = function () { return EV && EV.prefersReducedMotion(); };
  var mqMobile = window.matchMedia('(max-width: 720px)');
  var isMobile = function () { return mqMobile.matches; };

  var sheet = $('#ficha');
  var body = $('#pvf-body');

  /* ------------------------------------------------------------------------
     Preferencias de accesibilidad guardadas desde la portada (solo se aplican)
     ------------------------------------------------------------------------ */
  try {
    var prefs = JSON.parse(window.localStorage.getItem('ev-pv-a11y') || '{}');
    if (prefs && [87.5, 100, 112.5, 125, 150].indexOf(prefs.size) > 0 && prefs.size !== 100) root.style.fontSize = prefs.size + '%';
    if (prefs && prefs.dys) root.setAttribute('data-pv-dyslexia', '1');
    if (prefs && prefs.con) root.setAttribute('data-pv-contrast', '1');
  } catch (e) { /* sin preferencias */ }

  /* ------------------------------------------------------------------------
     Hoja: abrir, cerrar, arrastrar (móvil) y ampliar
     ------------------------------------------------------------------------ */
  var grab = $('#pvf-grab');
  var expandBtn = $('#pvf-expand');
  var reopen = $('#pvf-reopen');
  var snap = 'part';          // 'part' | 'full' (solo móvil)
  var dragging = null;

  /** Desplazamiento vertical (px) de cada posición de la hoja inferior. */
  function partialY() { return Math.max(0, sheet.offsetHeight - Math.round(window.innerHeight * 0.56)); }
  function yFor(state) { return state === 'full' ? 0 : partialY(); }

  /** En móvil: parcial = no modal (el mapa y la barra siguen accesibles); completa = modal con velo. */
  function applyModal() {
    if (!isMobile()) return;
    var modal = snap === 'full';
    sheet.dataset.modal = modal ? 'true' : 'false';
    sheet.setAttribute('aria-modal', modal ? 'true' : 'false');
    var scrim = $('.ev-scrim');
    if (scrim) scrim.classList.toggle('is-open', modal);
  }

  function setSnap(state, instant) {
    snap = state;
    if (instant) sheet.classList.add('is-dragging');
    sheet.style.setProperty('--pvf-y', yFor(state) + 'px');
    if (instant) { void sheet.offsetWidth; sheet.classList.remove('is-dragging'); }
    grab.setAttribute('aria-expanded', state === 'full' ? 'true' : 'false');
    expandBtn.setAttribute('aria-pressed', state === 'full' ? 'true' : 'false');
    applyModal();
  }

  function openFicha() {
    EV.openSheet(sheet);
    if (isMobile()) setSnap('part', true);
    syncReopen();
  }

  /** Muestra el botón «Abrir la ficha» cuando la hoja está cerrada. */
  function syncReopen() { reopen.hidden = sheet.classList.contains('is-open'); }
  new MutationObserver(syncReopen).observe(sheet, { attributes: true, attributeFilter: ['class'] });
  reopen.addEventListener('click', openFicha);

  /* Arrastre del asa con pointer events: mueve la hoja con transform */
  grab.addEventListener('pointerdown', function (e) {
    if (!isMobile() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragging = { id: e.pointerId, y0: e.clientY, from: yFor(snap), t0: performance.now(), moved: false, dy: 0 };
    try { grab.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    sheet.classList.add('is-dragging');
  });
  grab.addEventListener('pointermove', function (e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    dragging.dy = e.clientY - dragging.y0;
    if (Math.abs(dragging.dy) > 4) dragging.moved = true;
    var y = Math.max(-12, Math.min(sheet.offsetHeight, dragging.from + dragging.dy));
    sheet.style.setProperty('--pvf-y', y + 'px');
  });
  function endDrag(e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    var d = dragging; dragging = null;
    sheet.classList.remove('is-dragging');
    if (!d.moved) return;                       // fue un toque: lo resuelve el clic
    justDragged = true; window.setTimeout(function () { justDragged = false; }, 0);
    var cur = d.from + d.dy;
    var fast = Math.abs(d.dy) / Math.max(1, performance.now() - d.t0) > 0.5;   // gesto rápido (px/ms)
    var target;
    if (d.dy < -40 || (fast && d.dy < 0)) target = 'full';
    else if (d.dy > 40 || (fast && d.dy > 0)) target = snap === 'full' ? 'part' : 'close';
    else target = snap;
    if (cur > partialY() + 90) target = 'close';
    if (target === 'close') { EV.closeSheet(); sheet.style.setProperty('--pvf-y', '0px'); return; }
    setSnap(target);
  }
  var justDragged = false;
  grab.addEventListener('pointerup', endDrag);
  grab.addEventListener('pointercancel', endDrag);
  /* Alternativa sin arrastre (teclado, toque): alternar parcial/completa */
  grab.addEventListener('click', function () { if (justDragged) return; setSnap(snap === 'full' ? 'part' : 'full'); });

  /* Botón de pantalla completa de la ficha */
  expandBtn.addEventListener('click', function () {
    if (isMobile()) {
      setSnap(snap === 'full' ? 'part' : 'full');
    } else {
      var on = !sheet.classList.contains('is-expanded');
      sheet.classList.toggle('is-expanded', on);
      expandBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var on2 = expandBtn.getAttribute('aria-pressed') === 'true';
    expandBtn.setAttribute('aria-label', on2 ? 'Volver al tamaño normal de la ficha' : 'Ampliar la ficha a pantalla completa');
  });

  /* Al cambiar entre móvil y escritorio se reubica la hoja */
  if (mqMobile.addEventListener) mqMobile.addEventListener('change', function () {
    sheet.classList.remove('is-expanded');
    expandBtn.setAttribute('aria-pressed', 'false');
    if (sheet.classList.contains('is-open')) {
      if (isMobile()) setSnap('part', true);
      else { sheet.style.removeProperty('--pvf-y'); sheet.dataset.modal = 'false'; sheet.setAttribute('aria-modal', 'false'); var sc = $('.ev-scrim'); if (sc) sc.classList.remove('is-open'); }
    }
  });
  window.addEventListener('resize', function () { if (isMobile() && sheet.classList.contains('is-open') && !dragging) sheet.style.setProperty('--pvf-y', yFor(snap) + 'px'); });

  /* ------------------------------------------------------------------------
     Estados: cargando y error
     ------------------------------------------------------------------------ */
  var content = $('#pvf-content'), skel = $('#pvf-skel'), errBox = $('#pvf-error');
  var loadTimer = 0;

  function setState(s) {
    content.hidden = s !== 'ready';
    skel.hidden = s !== 'loading';
    errBox.hidden = s !== 'error';
    body.setAttribute('aria-busy', s === 'loading' ? 'true' : 'false');
  }
  /** Muestra el esqueleto ~900 ms y luego el contenido. */
  function simulateLoad() {
    window.clearTimeout(loadTimer);
    setState('loading');
    body.scrollTop = 0;
    loadTimer = window.setTimeout(function () { setState('ready'); EV.toast('Ficha cargada.', { type: 'success', duration: 1800 }); }, 900);
  }
  function simulateError() {
    window.clearTimeout(loadTimer);
    setState('error');
    body.scrollTop = 0;
  }
  $$('[data-pvf-sim]').forEach(function (b) {
    b.addEventListener('click', function () { if (b.getAttribute('data-pvf-sim') === 'error') simulateError(); else simulateLoad(); });
  });
  $('#pvf-retry').addEventListener('click', simulateLoad);

  /* ------------------------------------------------------------------------
     Pie: hacer el test y compartir
     ------------------------------------------------------------------------ */
  /** Mantiene visible la pestaña activa y avisa con un degradado si quedan más a los lados. */
  var tabList = $('.pvf-tabs .ev-tabs'), tabsWrap = $('.pvf-tabs');
  function syncTabsFade() {
    var max = tabList.scrollWidth - tabList.clientWidth;
    tabsWrap.classList.toggle('is-more-right', tabList.scrollLeft < max - 4);
    tabsWrap.classList.toggle('is-more-left', tabList.scrollLeft > 4);
  }
  function revealTab(tab) {
    var target = tab.offsetLeft - (tabList.clientWidth - tab.offsetWidth) / 2;
    tabList.scrollTo({ left: Math.max(0, target), behavior: reduced() ? 'auto' : 'smooth' });
  }
  tabList.addEventListener('scroll', syncTabsFade, { passive: true });
  tabList.addEventListener('click', function (e) { var t = e.target.closest ? e.target.closest('[role="tab"]') : null; if (t) revealTab(t); });
  tabList.addEventListener('focusin', function (e) { var t = e.target.closest ? e.target.closest('[role="tab"]') : null; if (t) revealTab(t); });
  window.addEventListener('resize', syncTabsFade);

  function selectTab(id, focusPanel) {
    var tab = $('#tab-' + id);
    if (!tab) return;
    if (content.hidden) setState('ready');
    tab.click();
    var tabs = $('.pvf-tabs');
    body.scrollTop = Math.max(0, tabs.offsetTop - 4);
    if (focusPanel) window.setTimeout(function () { var h = id === 'test' ? $('#qz-q') : null; if (h) h.focus({ preventScroll: true }); }, 30);
  }
  $('#pvf-do-test').addEventListener('click', function () {
    if (isMobile() && snap !== 'full') setSnap('full');
    selectTab('test', true);
  });
  $('#qz-back').addEventListener('click', function () { selectTab('resumen'); $('#tab-resumen').focus({ preventScroll: true }); });

  /** Copia la URL; si el portapapeles no está disponible usa un campo temporal. */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok ? resolve() : reject(new Error('copy'));
    });
  }
  $('#pvf-share').addEventListener('click', function () {
    copyText(window.location.href.split('#')[0]).then(function () {
      EV.toast('Enlace copiado. ¡Ya puedes compartirlo!', { type: 'success' });
    }, function () {
      EV.toast('No se pudo copiar el enlace desde esta vista.', { type: 'error' });
    });
  });

  /* ------------------------------------------------------------------------
     Visor de imágenes (lightbox sencillo sobre <dialog>)
     ------------------------------------------------------------------------ */
  var lb = $('#pvf-lightbox'), lbImg = $('#pvf-lb-img'), lbCap = $('#pvf-lb-cap'), lbCount = $('#pvf-lb-count');
  var thumbs = $$('.pvf-thumb');
  var lbIdx = 0;
  function showLb(i) {
    lbIdx = (i + thumbs.length) % thumbs.length;
    var img = $('img', thumbs[lbIdx]);
    lbImg.src = img.getAttribute('src');
    lbImg.alt = img.getAttribute('alt');
    lbCap.textContent = img.getAttribute('alt');
    lbCount.textContent = (lbIdx + 1) + ' de ' + thumbs.length;
  }
  thumbs.forEach(function (t) {
    t.addEventListener('click', function () { showLb(parseInt(t.getAttribute('data-i'), 10)); EV.openDialog('pvf-lightbox'); });
  });
  $('#pvf-lb-prev').addEventListener('click', function () { showLb(lbIdx - 1); });
  $('#pvf-lb-next').addEventListener('click', function () { showLb(lbIdx + 1); });
  lb.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); showLb(lbIdx - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); showLb(lbIdx + 1); }
  });

  /* ------------------------------------------------------------------------
     Test: 5 preguntas de ejemplo sobre Colombia
     ------------------------------------------------------------------------ */
  var QUESTIONS = [
    { q: '¿Cuál es la capital de Colombia?', kind: 'mc', opts: ['Medellín', 'Bogotá', 'Cali', 'Cartagena'], answer: 1,
      why: 'Bogotá es la capital y está en una meseta de la cordillera Oriental.' },
    { q: 'Colombia tiene costas sobre el mar Caribe y sobre el océano Pacífico.', kind: 'tf', opts: ['Verdadero', 'Falso'], answer: 0,
      why: 'Es uno de los pocos países de Suramérica con costa en esos dos mares.' },
    { q: '¿Cuáles son los colores de la bandera de Colombia?', kind: 'mc', opts: ['Verde, blanco y rojo', 'Amarillo, azul y rojo', 'Azul, blanco y negro', 'Rojo, verde y amarillo'], answer: 1,
      why: 'El amarillo ocupa la mitad superior; el azul y el rojo, un cuarto cada uno.' },
    { q: '¿Cuál es el idioma oficial de Colombia?', kind: 'mc', opts: ['Portugués', 'Inglés', 'Español', 'Quechua'], answer: 2,
      why: 'El español es el idioma oficial, y además se hablan más de sesenta lenguas indígenas.' },
    { q: 'La selva amazónica ocupa parte del sur de Colombia.', kind: 'tf', opts: ['Verdadero', 'Falso'], answer: 0,
      why: 'La Amazonía colombiana cubre buena parte del sur del país, con departamentos como Amazonas y Caquetá.' }
  ];

  var qz = { i: 0, score: 0, answered: false };
  var elQ = $('#qz-q'), elOpts = $('#qz-opts'), elNext = $('#qz-next'), elExplain = $('#qz-explain');
  var elCount = $('#qz-count'), elScore = $('#qz-score'), elProg = $('#qz-progress'), elLive = $('#qz-live');
  var elPlay = $('#qz-play'), elResult = $('#qz-result'), elCard = $('#qz-card');
  var CHECK = '<svg class="ev-icon" aria-hidden="true"><use href="icons.svg#i-check-circle"/></svg>';
  var CROSS = '<svg class="ev-icon" aria-hidden="true"><use href="icons.svg#i-x-circle"/></svg>';

  function renderQuestion() {
    var item = QUESTIONS[qz.i];
    qz.answered = false;
    elCount.textContent = 'Pregunta ' + (qz.i + 1) + ' de ' + QUESTIONS.length;
    elScore.textContent = qz.score + (qz.score === 1 ? ' acierto' : ' aciertos');
    EV.setProgress(elProg, qz.i / QUESTIONS.length);
    elQ.textContent = item.q;
    elOpts.innerHTML = '';
    elOpts.className = 'pvf-opts';
    elOpts.setAttribute('data-kind', item.kind);
    item.opts.forEach(function (label, n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pvf-opt';
      b.setAttribute('data-n', n);
      b.innerHTML = '<span class="pvf-opt__key" aria-hidden="true">' + (n + 1) + '</span><span class="pvf-opt__text"></span><span class="pvf-opt__mark" aria-hidden="true"></span>';
      b.querySelector('.pvf-opt__text').textContent = label;
      elOpts.appendChild(b);
    });
    elExplain.hidden = true;
    elExplain.className = 'pvf-q__explain';
    elNext.hidden = true;
    elNext.innerHTML = (qz.i === QUESTIONS.length - 1 ? 'Ver resultados' : 'Siguiente') + ' <svg class="ev-icon" aria-hidden="true"><use href="icons.svg#i-arrow"/></svg>';
    elCard.classList.remove('is-in'); void elCard.offsetWidth; elCard.classList.add('is-in');
  }

  /** Responde la opción n: marca estados, anuncia el resultado y muestra la explicación. */
  function answer(n) {
    if (qz.answered) return;
    var item = QUESTIONS[qz.i];
    var btns = $$('.pvf-opt', elOpts);
    if (!btns[n]) return;
    qz.answered = true;
    var ok = n === item.answer;
    if (ok) qz.score += 1;
    btns.forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
    elOpts.classList.add('is-answered');
    var chosen = btns[n], right = btns[item.answer];
    chosen.classList.add('is-selected');
    if (ok) {
      chosen.classList.add('is-correct'); chosen.querySelector('.pvf-opt__mark').innerHTML = CHECK;
      EV.confetti(chosen, { count: 30 });
    } else {
      chosen.classList.add('is-wrong'); chosen.querySelector('.pvf-opt__mark').innerHTML = CROSS;
      chosen.classList.add('is-shake');
      chosen.addEventListener('animationend', function () { chosen.classList.remove('is-shake'); }, { once: true });
      right.classList.add('is-correct'); right.querySelector('.pvf-opt__mark').innerHTML = CHECK;
    }
    elScore.textContent = qz.score + (qz.score === 1 ? ' acierto' : ' aciertos');
    EV.setProgress(elProg, (qz.i + 1) / QUESTIONS.length);
    var verdict = ok ? '¡Correcto!' : 'Casi.';
    var why = ok ? item.why : 'La respuesta era «' + item.opts[item.answer] + '». ' + item.why;
    $('#qz-verdict').textContent = verdict;
    $('#qz-why').textContent = why;
    elExplain.className = 'pvf-q__explain ' + (ok ? 'is-correct' : 'is-wrong');
    $('.pvf-q__explain-icon', elExplain).innerHTML = ok ? CHECK : CROSS;
    $('.pvf-q__explain-icon', elExplain).style.color = ok ? 'var(--ev-success-text)' : 'var(--ev-danger-text)';
    elExplain.hidden = false;
    elNext.hidden = false;
    elLive.textContent = (ok ? 'Correcto. ' : 'Incorrecto. ') + why;
    elNext.focus({ preventScroll: false });
  }

  function nextQuestion() {
    if (!qz.answered) return;
    if (qz.i >= QUESTIONS.length - 1) { showResults(); return; }
    qz.i += 1;
    renderQuestion();
    elQ.focus({ preventScroll: true });
  }

  function showResults() {
    elPlay.hidden = true;
    elResult.hidden = false;
    EV.setProgress(elProg, 1);
    var s = qz.score, total = QUESTIONS.length;
    var title = s === total ? '¡Perfecto!' : s >= 4 ? '¡Muy bien!' : s >= 3 ? '¡Buen trabajo!' : '¡Sigue explorando!';
    $('#qz-result-title').textContent = title;
    $('#qz-result-text').textContent = 'Acertaste ' + s + ' de ' + total + ' preguntas.' + (s < total ? ' Puedes repetirlo y mejorar tu resultado.' : ' ¡No fallaste ninguna!');
    var stars = $('#qz-stars');
    stars.setAttribute('aria-label', s + ' de ' + total + ' estrellas');
    stars.innerHTML = '';
    for (var n = 0; n < total; n++) {
      var wrap = document.createElement('span');
      // Estrella propia (el símbolo del sprite es de trazo y no se puede rellenar desde CSS)
      wrap.innerHTML = '<svg class="pvf-star' + (n < s ? ' is-on' : '') + '" style="--i:' + n + '" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.9-4.7 4.5 1.1 6.4L12 17.4l-5.6 3.1 1.1-6.4-4.7-4.5 6.4-.9z"/></svg>';
      stars.appendChild(wrap.firstChild);
    }
    elLive.textContent = title + ' Acertaste ' + s + ' de ' + total + ' preguntas.';
    $('#qz-result-title').focus({ preventScroll: true });
    if (s >= 4) window.setTimeout(function () { EV.confetti(stars, { count: 46 }); }, 250);
  }

  function restart() {
    qz = { i: 0, score: 0, answered: false };
    elResult.hidden = true;
    elPlay.hidden = false;
    renderQuestion();
    elQ.focus({ preventScroll: true });
  }

  elOpts.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.pvf-opt') : null;
    if (b) answer(parseInt(b.getAttribute('data-n'), 10));
  });
  elNext.addEventListener('click', nextQuestion);
  $('#qz-repeat').addEventListener('click', restart);

  /* Teclado: 1–4 responden; Enter continúa (si el foco está en un botón, lo resuelve el propio botón) */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var panel = $('#pn-test');
    if (!panel || panel.hidden || content.hidden || !sheet.classList.contains('is-open')) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (elPlay.hidden) return;
    if (/^[1-4]$/.test(e.key)) {
      var n = parseInt(e.key, 10) - 1;
      if (!qz.answered && n < QUESTIONS[qz.i].opts.length) { e.preventDefault(); answer(n); }
    } else if (e.key === 'Enter' && qz.answered && !(t && t.tagName === 'BUTTON')) {
      e.preventDefault(); nextQuestion();
    }
  });

  /* Con el visor abierto, Escape debe cerrar solo el visor: mockup.js escucha Escape en
     document para cerrar la hoja, así que se corta la propagación en fase de captura
     (la acción por defecto, que cierra el <dialog>, no se ve afectada). */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.querySelector('dialog[open]')) e.stopPropagation();
  }, true);

  /* ------------------------------------------------------------------------
     Arranque
     ------------------------------------------------------------------------ */
  function init() {
    renderQuestion();
    syncTabsFade();
    if (isMobile()) setSnap('part', true);
    // En escritorio y móvil la hoja arranca abierta (EVMockup gestiona inert, velo y foco)
    openFicha();
    if (window.location.hash === '#test') {
      if (isMobile()) setSnap('full', true);
      selectTab('test', false);
    }
  }
  window.addEventListener('hashchange', function () { if (window.location.hash === '#test') selectTab('test', true); });
  // mockup.js enlaza pestañas y hojas en DOMContentLoaded: se inicia después
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { window.setTimeout(init, 0); });
  else window.setTimeout(init, 0);
})();
