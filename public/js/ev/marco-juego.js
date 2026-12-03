/* ==========================================================================
   EXPLORA VIVO · public/js/ev/marco-juego.js  (marco común de los 7 juegos)
   ---------------------------------------------------------------------------
   PROPÓSITO
     Da vida al marco que `layouts/juego.blade.php` pone alrededor de cada juego (HUD, fondo «mundo»,
     pantalla completa). Adaptación de docs/mockups/explora-vivo/juego.js SIN la lógica de partida de la
     maqueta: la partida la sigue llevando cada juego; aquí solo vive lo que es igual en todos.

   DEPENDENCIAS
     js/ev/ui.js (window.EV: tema y diálogos), cargado ANTES. Sin jQuery y sin build.
     Marcado: juegos/marco/cabecera.blade.php y juegos/marco/dialogos.blade.php.

   LO QUE HACE
     1. Mundos: crea una <img> por paisaje en #mundo-fondo (la del mundo activo primero; el resto, en segundo
        plano para que el cambio sea instantáneo), cambia `data-world` de <body> (acento de color), guarda la
        elección en localStorage['ev-juego-mundo'] y la anuncia en #sr-live.
     2. Pantalla completa: muestra #btn-fs solo si existe la Fullscreen API y mantiene su aria-pressed/aria-label.
     3. Altura del HUD: publica `--jv-hud-h` en <html> (ResizeObserver) para que el escenario reste el HUD.
     4. API pública `window.EVJuego` para los juegos (fase 2): mundo(), setMundo(id), subtitulo(texto), anunciar(texto).

   QUÉ NO HACER
     · No guardar en localStorage nada distinto del id de un mundo conocido.
     · No acceder a localStorage sin try/catch (puede lanzar en modo privado).
     · No poner el texto de un anuncio en un elemento distinto de #sr-live: ya es una región role=status.
   ========================================================================== */
(function () {
  'use strict';

  var MUNDO_KEY = 'ev-juego-mundo';
  var body = document.body;
  var root = document.documentElement;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* modo privado o bloqueado: se sigue sin persistir */ }
    return null;
  }

  /* ---------------------------------------------------------------------
     0. Anuncios y subtítulo
     --------------------------------------------------------------------- */
  var live = $('#sr-live');
  var sub = $('#hud-sub');

  /** Anuncia un texto a lectores de pantalla (región role=status, educada). */
  function anunciar(texto) {
    if (live) live.textContent = texto;
  }

  /* ---------------------------------------------------------------------
     1. Mundos
     --------------------------------------------------------------------- */
  /** Mundos leídos del propio marcado: id, nombre visible y fondo real (data-img del botón). */
  var MUNDOS = $$('#dlg-mundo [data-world]').map(function (b) {
    return { id: b.getAttribute('data-world'), nombre: b.textContent.trim(), img: b.getAttribute('data-img') };
  });
  var capas = {};
  var activo = body.getAttribute('data-world') || 'desierto';

  function mundoPorId(id) {
    return MUNDOS.filter(function (m) { return m.id === id; })[0] || MUNDOS[0];
  }

  /** Crea las capas de fondo: la del mundo activo con prioridad; el resto se precarga después. */
  function crearCapas() {
    var caja = $('#mundo-fondo');
    if (!caja || !MUNDOS.length) return;
    MUNDOS.forEach(function (m) {
      var img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      capas[m.id] = img;
      caja.appendChild(img);
    });
    aplicarMundo(activo, true);
    window.setTimeout(function () {
      MUNDOS.forEach(function (m) { if (!capas[m.id].getAttribute('src')) capas[m.id].src = m.img; });
    }, 600);
  }

  /** Subtítulo por defecto del HUD («Mundo Playa»); un juego puede sustituirlo con EVJuego.subtitulo(). */
  var subtituloPropio = null;
  function actualizarSubtitulo() {
    if (sub) sub.textContent = subtituloPropio !== null ? subtituloPropio : 'Mundo ' + mundoPorId(activo).nombre;
  }

  /** Aplica un mundo: acento (data-world), fundido cruzado de fondos y estado de los botones del diálogo. */
  function aplicarMundo(id, silencioso) {
    var m = mundoPorId(id);
    activo = m.id;
    body.setAttribute('data-world', m.id);
    MUNDOS.forEach(function (x) {
      var img = capas[x.id];
      if (!img) return;
      if (x.id === m.id && !img.getAttribute('src')) img.src = x.img;
      img.classList.toggle('is-on', x.id === m.id);
    });
    $$('#dlg-mundo [data-world]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-world') === m.id ? 'true' : 'false');
    });
    actualizarSubtitulo();
    if (!silencioso) anunciar('Mundo ' + m.nombre);
  }

  /** Cambia de mundo por elección de la persona y lo recuerda. */
  function setMundo(id) {
    aplicarMundo(id, false);
    store(MUNDO_KEY, activo);
  }

  function enlazarMundos() {
    var grupo = $('#dlg-mundo .jv-worlds');
    if (!grupo) return;
    // Selección única propia: stopPropagation evita que el alternador genérico de chips de ui.js deje sin mundo.
    grupo.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.ev-chip[data-world]') : null;
      if (!chip) return;
      e.stopPropagation();
      setMundo(chip.getAttribute('data-world'));
    });
  }

  /* ---------------------------------------------------------------------
     2. Pantalla completa (botón del HUD)
     --------------------------------------------------------------------- */
  var btnFs = $('#btn-fs');
  var fsCapaz = !!(root.requestFullscreen || root.webkitRequestFullscreen);

  function enPantallaCompleta() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

  function entrarFs() {
    try {
      var f = root.requestFullscreen || root.webkitRequestFullscreen;
      var r = f && f.call(root);
      if (r && r.catch) r.catch(function () { /* el navegador lo rechazó */ });
    } catch (e) { /* sin soporte */ }
  }
  function salirFs() {
    try {
      var f = document.exitFullscreen || document.webkitExitFullscreen;
      var r = f && f.call(document);
      if (r && r.catch) r.catch(function () {});
    } catch (e) { /* sin soporte */ }
  }

  function sincronizarBotonFs() {
    if (!btnFs) return;
    var activa = enPantallaCompleta();
    btnFs.setAttribute('aria-pressed', activa ? 'true' : 'false');
    btnFs.setAttribute('aria-label', activa ? 'Salir de pantalla completa' : 'Activar pantalla completa');
  }

  function enlazarPantallaCompleta() {
    // Sin la API (p. ej. iPhone) el botón sigue oculto y no se pregunta nada.
    if (!btnFs || !fsCapaz) return;
    btnFs.hidden = false;
    btnFs.addEventListener('click', function () {
      if (enPantallaCompleta()) salirFs(); else entrarFs();
    });
    function alCambiar() {
      sincronizarBotonFs();
      anunciar(enPantallaCompleta() ? 'Pantalla completa activada' : 'Pantalla completa desactivada');
    }
    document.addEventListener('fullscreenchange', alCambiar);
    document.addEventListener('webkitfullscreenchange', alCambiar);
    sincronizarBotonFs();
  }

  /* ---------------------------------------------------------------------
     3. Altura del HUD -> --jv-hud-h
     --------------------------------------------------------------------- */
  function publicarAlturaHud() {
    var hud = $('#hud');
    if (!hud) return;
    function medir() { root.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px'); }
    medir();
    if (window.ResizeObserver) new ResizeObserver(medir).observe(hud);
    else window.addEventListener('resize', medir);
  }

  /* ---------------------------------------------------------------------
     Arranque y API pública
     --------------------------------------------------------------------- */
  window.EVJuego = {
    /** @returns {string} id del mundo activo. */
    mundo: function () { return activo; },
    /** Cambia de mundo y lo recuerda (id: desierto|playa|espacio|pradera|aula|montana). */
    setMundo: setMundo,
    /** Sustituye el subtítulo del HUD; con null/undefined vuelve al «Mundo X» por defecto. */
    subtitulo: function (texto) { subtituloPropio = texto == null ? null : String(texto); actualizarSubtitulo(); },
    /** Anuncia un texto por la región role=status del marco. */
    anunciar: anunciar
  };

  function init() {
    enlazarMundos();
    crearCapas();
    enlazarPantallaCompleta();
    publicarAlturaHud();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
