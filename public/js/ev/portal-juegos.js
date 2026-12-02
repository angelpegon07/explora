/* ==========================================================================
   EXPLORA VIVO · public/js/ev/portal-juegos.js  (portal de juegos, `/juegos`)
   ---------------------------------------------------------------------------
   Adaptación de docs/mockups/explora-vivo/juegos.js SIN lo de maqueta: nada de sesión falsa en localStorage, nada de
   avisos de demostración ni de ranking inventado. Todo lo que ve la persona sale de la API real.

   Depende de (en este orden): jQuery y js/explora-api.js (window.ExploraApi, que hace sus peticiones con $.ajax) y
   js/ev/ui.js (window.EV: diálogos, tema, pestañas, toasts). Sin otras librerías, sin Bootstrap, sin SweetAlert.

   Secciones
     1. Utilidades
     2. Sesión: botones de la barra, aviso de invitado, diálogo de inicio de sesión y confirmación de cierre
     3. Hero: cifras animadas y parallax del mapa
     4. Tarjetas: entrada escalonada y filtro por nivel (FLIP)
     5. Ranking Top 5 por juego (GET /api/v1/ranking, carga perezosa por pestaña)

   SESIÓN (decisión): se REESCRIBE el flujo en lugar de reutilizar mapplic/js/iniciarSesion.js, porque éste crea un modal
   de Bootstrap 5 y avisa con SweetAlert (aquí no se cargan) y declara globales (`avatar_seleccionado`, `iniciarSesion`…).
   Se conserva lo esencial: la misma API (ExploraApi.peticion POST/DELETE `sesion`), la misma caché local
   (ExploraApi.guardarSesionLocal/limpiarSesionLocal), la misma regla de «sesión confirmada» (solo una respuesta
   concluyente de GET /sesion —200 o 401— cambia lo que pintó el servidor) y los mismos ids que usan las pruebas.

   SEGURIDAD: ningún dato de la API se inserta como HTML; todo con textContent / setAttribute.

   QUÉ NO HACER: no usar innerHTML con datos de la API; no guardar la contraseña en ningún sitio.
   Todo el movimiento respeta prefers-reduced-motion (y solo anima transform/opacity).
   ========================================================================== */
(function () {
  'use strict';

  var EV = window.EV;
  var Api = window.ExploraApi;

  /* ---------------------------------------------------------------------
     1. Utilidades
     --------------------------------------------------------------------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function reduced() { return EV ? EV.prefersReducedMotion() : false; }

  /** Crea un elemento con clases y texto (siempre texto literal, nunca HTML). */
  function el(tag, clases, texto) {
    var e = document.createElement(tag);
    if (clases) e.className = clases;
    if (texto !== undefined && texto !== null) e.textContent = texto;
    return e;
  }

  /** Icono del sprite inline (`<svg><use href="#i-…"/></svg>`), decorativo. */
  function icono(id, clases) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ev-icon ' + (clases || ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  /* ---------------------------------------------------------------------
     2. Sesión
     --------------------------------------------------------------------- */
  var btnIniciar = $('#btn-iniciar');
  var btnPerfil = $('#btn-perfil');
  var btnCerrar = $('#btn-cerrar');
  var banner = $('#banner-invitado');
  var avatarBox = $('#jv-avatar');

  /**
   * true cuando ya se conoce el estado REAL de la sesión (respuesta concluyente de GET /sesion o un inicio/cierre hecho
   * aquí). Mientras sea false no se toca lo que pintó el servidor: la caché local podría contradecirlo y provocar un salto.
   */
  var sesionConfirmada = false;

  /** Cambia el avatar de la barra (imagen) o lo deja como icono neutro si no hay uno válido. */
  function pintarAvatar() {
    if (!avatarBox || !Api) return;
    var n = null;
    try { n = Api.avatarValido(window.localStorage.getItem('avatar')); } catch (e) { /* sin localStorage */ }
    avatarBox.textContent = '';
    if (n) {
      var img = el('img');
      img.src = Api.raiz('juegos/images/avatars/' + n + '.png');
      img.alt = '';
      img.width = 32;
      img.height = 32;
      avatarBox.appendChild(img);
    } else {
      avatarBox.appendChild(icono('i-user', 'ev-icon--sm'));
    }
  }

  /** Muestra u oculta los elementos que dependen de la sesión. */
  function pintarSesion(conSesion) {
    if (btnIniciar) btnIniciar.hidden = conSesion;
    if (btnPerfil) btnPerfil.hidden = !conSesion;
    if (btnCerrar) btnCerrar.hidden = !conSesion;
    if (banner) banner.hidden = conSesion;
    if (conSesion) pintarAvatar();
  }

  if (Api && Api.sesionLista) {
    // Cuando termina la primera sincronización con el servidor se vuelve a pintar (cierre en otra pestaña, sesión caducada).
    Api.sesionLista.done(function (usuario, comprobada) {
      if (comprobada === false) return; // red caída o 5xx: no se sabe nada nuevo, se queda lo que pintó el servidor
      sesionConfirmada = true;
      pintarSesion(!!usuario);
    });
  }
  // El avatar de la sesión que el servidor ya había pintado se completa en cuanto hay caché local.
  if (btnPerfil && !btnPerfil.hidden) pintarAvatar();

  /* ----- Diálogo de inicio de sesión ----- */
  var dlgLogin = $('#dlg-login');
  var form = $('#formLogin');
  var fUsuario = $('#usuario');
  var fClave = $('#contrasena');
  var enviar = $('#btnEnviarLogin');
  var resumen = $('#login-resumen');

  /** Muestra un mensaje de error en la región `role="alert"` del diálogo (vacío = limpiarlo). */
  function mensajeLogin(texto) {
    resumen.textContent = texto || '';
    resumen.hidden = !texto;
  }

  if (dlgLogin && form) {
    // Al cerrar (Escape, Cancelar, clic fuera o éxito) se limpian mensajes y contraseña.
    dlgLogin.addEventListener('close', function () { mensajeLogin(''); fClave.value = ''; });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      mensajeLogin('');
      var usuario = fUsuario.value.trim();
      var clave = fClave.value;
      if (usuario === '' || clave === '') {
        mensajeLogin('Por favor, ingrese su usuario y contraseña.');
        (usuario === '' ? fUsuario : fClave).focus();
        return;
      }
      enviar.disabled = true;
      enviar.classList.add('is-loading');
      enviar.setAttribute('aria-busy', 'true');
      // Se espera a la primera sincronización: deja lista la cookie CSRF y evita que su 401 tardío borre esta sesión.
      Api.sesionLista.always(function () {
        Api.peticion('POST', 'sesion', { usuario: usuario, contrasena: clave })
          .done(function (respuesta) {
            Api.guardarSesionLocal(respuesta.usuario_objeto);
            sesionConfirmada = true;
            pintarSesion(true);
            form.reset();
            EV.closeDialog(dlgLogin);
            EV.toast('Inicio de sesión exitoso.', { type: 'success' });
          })
          .fail(function (xhr) {
            mensajeLogin(Api.mensajeError(xhr, 'Error al iniciar sesión, por favor intente nuevamente.'));
            fClave.focus();
          })
          .always(function () {
            enviar.disabled = false;
            enviar.classList.remove('is-loading');
            enviar.removeAttribute('aria-busy');
          });
      });
    });
  }

  /* ----- Confirmación de cierre de sesión ----- */
  var dlgSalir = $('#dlg-salir');
  var btnConfirmarSalir = $('#btnConfirmarSalir');
  if (dlgSalir && btnConfirmarSalir) {
    btnConfirmarSalir.addEventListener('click', function () {
      btnConfirmarSalir.disabled = true;
      // Pase lo que pase (incluso si la petición falla) se limpia la caché local, como hacía iniciarSesion.js.
      Api.peticion('DELETE', 'sesion').always(function () {
        Api.limpiarSesionLocal();
        sesionConfirmada = true;
        pintarSesion(false);
        btnConfirmarSalir.disabled = false;
        // El foco vuelve al botón que abrió el diálogo, que ahora está oculto: pasa a «Iniciar sesión».
        EV.closeDialog(dlgSalir);
        if (btnIniciar) btnIniciar.focus({ preventScroll: true });
        EV.toast('Sesión cerrada.', { type: 'info' });
      });
    });
  }

  /* ---------------------------------------------------------------------
     3. Hero: cifras y parallax
     --------------------------------------------------------------------- */
  /** Cuenta de 0 al valor final con easing suave (cambia texto, no estilos). */
  function contar(nodo) {
    var fin = parseInt(nodo.getAttribute('data-count'), 10);
    var inicio = performance.now();
    var duracion = 1100;
    function paso(ahora) {
      var t = Math.min(1, (ahora - inicio) / duracion);
      nodo.textContent = String(Math.round(fin * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(paso);
    }
    nodo.textContent = '0';
    requestAnimationFrame(paso);
  }

  var cifras = $('.jv-stats');
  // Sin animación (movimiento reducido o sin IntersectionObserver) las cifras quedan con su valor final del HTML.
  if (cifras && !reduced() && 'IntersectionObserver' in window) {
    var obsCifras = new IntersectionObserver(function (entradas, o) {
      if (entradas.some(function (en) { return en.isIntersecting; })) {
        $$('.jv-stat__num').forEach(contar);
        o.disconnect();
      }
    }, { threshold: 0.4 });
    obsCifras.observe(cifras);
  }

  // Parallax suave del mapa: solo transform, desactivado con movimiento reducido
  var hero = $('.jv-hero');
  if (hero && !reduced()) {
    var pendiente = false;
    window.addEventListener('scroll', function () {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        if (y < hero.offsetHeight + 200) hero.style.setProperty('--jv-py', (y * 0.16).toFixed(1) + 'px');
        pendiente = false;
      });
    }, { passive: true });
  }

  /* ---------------------------------------------------------------------
     4. Tarjetas y filtro por nivel
     --------------------------------------------------------------------- */
  var items = $$('.jv-grid__item');

  // Entrada escalonada cuando cada tarjeta entra en pantalla (la clase la pone este script: sin JS todo queda visible).
  if ('IntersectionObserver' in window && !reduced()) {
    items.forEach(function (it, i) { it.classList.add('jv-reveal'); it.style.setProperty('--ev-i', String(i % 4)); });
    var obsTarjetas = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); obsTarjetas.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (it) { obsTarjetas.observe(it); });
  }

  var chips = $('#filtro-nivel');
  var estado = $('#filtro-estado');

  /**
   * Atenúa las tarjetas que no ofrecen el nivel y sube las que sí (FLIP con transform: se mide antes y después y se
   * anima solo la diferencia). Anuncia el resultado en la región role="status".
   * @param {string} nivel Valor de data-nivel del chip ('todos' o el nivel en minúsculas).
   * @param {string} etiqueta Texto del chip, para el anuncio.
   */
  function aplicarNivel(nivel, etiqueta) {
    var antes = items.map(function (it) { return it.getBoundingClientRect(); });
    var visibles = 0;
    var orden = 0;
    items.forEach(function (it, i) {
      var coincide = nivel === 'todos' || it.getAttribute('data-niveles').split(' ').indexOf(nivel) !== -1;
      it.classList.toggle('is-dim', !coincide);
      it.style.order = coincide ? String(orden++) : String(100 + i);
      if (coincide) visibles++;
    });
    estado.textContent = nivel === 'todos'
      ? 'Mostrando los ' + items.length + ' juegos.'
      : 'Se destacan ' + visibles + ' de ' + items.length + ' juegos con nivel ' + etiqueta + '.';
    if (reduced() || !Element.prototype.animate) return;
    items.forEach(function (it, i) {
      var a = antes[i];
      var b = it.getBoundingClientRect();
      var dx = a.left - b.left;
      var dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      it.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    });
  }

  // Selección única: se gestiona aquí; stopPropagation evita que el manejador global de ui.js deje desactivar el chip
  // activo y el filtro sin ninguna selección.
  if (chips) {
    chips.addEventListener('click', function (e) {
      var chip = e.target.closest('.ev-chip');
      if (!chip) return;
      e.stopPropagation();
      if (chip.getAttribute('aria-pressed') === 'true') return;
      $$('.ev-chip', chips).forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      aplicarNivel(chip.getAttribute('data-nivel'), chip.textContent.trim());
    });
  }

  /* ---------------------------------------------------------------------
     5. Ranking Top 5 por juego
        GET /api/v1/ranking?juego=&nivel=&categoria=  ->  [{jugador, avatar:'N.png', grado, puntaje, tiempo(s)}] (0 a 5 filas)
        Los tres parámetros son obligatorios, por eso cada panel tiene sus selectores (modo, nivel, categoría).
     --------------------------------------------------------------------- */
  /** Formatea segundos como mm:ss. */
  function tiempoTexto(segundos) {
    var s = Math.max(0, Number(segundos) || 0);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  /** Tres filas de esqueleto (decorativas: el estado de carga lo comunica aria-busy). */
  function esqueleto() {
    var caja = el('div', 'jv-skel');
    caja.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 3; i++) {
      var fila = el('div', 'jv-skel__row');
      var c = el('span', 'ev-skeleton ev-skeleton--circle');
      c.classList.add('jv-skel__avatar');
      fila.appendChild(c);
      fila.appendChild(el('span', 'ev-skeleton ev-skeleton--text'));
      fila.appendChild(el('span', 'ev-skeleton ev-skeleton--text'));
      caja.appendChild(fila);
    }
    return caja;
  }

  /** Tabla `.ev-ranking` con las filas devueltas por la API (todo con textContent). */
  function tabla(filas, titulo) {
    var t = el('table', 'ev-ranking jv-rt jv-table');
    t.appendChild(el('caption', 'ev-sr-only', 'Top 5 de ' + titulo));
    var cab = el('tr');
    [['', 'Puesto', true], ['', 'Jugador'], ['jv-hide-sm', 'Grado'], ['ev-ranking__num', 'Puntaje'], ['ev-ranking__num', 'Tiempo']].forEach(function (c, i) {
      var th = el('th', c[0], i === 0 ? '' : c[1]);
      th.setAttribute('scope', 'col');
      if (i === 0) th.appendChild(el('span', 'ev-sr-only', 'Puesto'));
      cab.appendChild(th);
    });
    t.appendChild(el('thead')).appendChild(cab);
    var cuerpo = el('tbody');
    filas.forEach(function (f, i) {
      f = f || {};
      var tr = el('tr', 'ev-ranking__row');
      tr.setAttribute('data-pos', String(i + 1));

      var tdPos = el('td');
      var pos = el('span', 'ev-ranking__pos');
      pos.appendChild(el('span', 'ev-sr-only', 'Puesto '));
      pos.appendChild(document.createTextNode(String(i + 1)));
      tdPos.appendChild(pos);

      var tdJ = el('td');
      var jugador = el('div', 'ev-ranking__player');
      var av = el('span', 'ev-avatar ev-avatar--sm');
      var n = Api.avatarValido(f.avatar) || 1;
      var img = el('img');
      img.src = Api.raiz('juegos/images/avatars/' + n + '.png');
      img.alt = '';
      img.width = 32;
      img.height = 32; // sin loading="lazy": son 5 imágenes diminutas ya visibles y en Firefox tardaban en pintarse
      av.appendChild(img);
      var nombre = el('span', '', String(f.jugador == null ? '' : f.jugador));
      var gradoSm = el('small', 'jv-grade-sm', ' · ' + (f.grado == null ? '' : f.grado) + '.º');
      nombre.appendChild(gradoSm);
      jugador.appendChild(av);
      jugador.appendChild(nombre);
      tdJ.appendChild(jugador);

      var tdG = el('td', '', (f.grado == null ? '' : f.grado) + '.º');
      var puntaje = Number(f.puntaje);
      var tdP = el('td', 'ev-ranking__num', isFinite(puntaje) ? puntaje.toLocaleString('es-CO') : '');
      var tdT = el('td', 'ev-ranking__num', tiempoTexto(f.tiempo));
      [tdPos, tdJ, tdG, tdP, tdT].forEach(function (td) { tr.appendChild(td); });
      cuerpo.appendChild(tr);
    });
    t.appendChild(cuerpo);
    return t;
  }

  /** Estado vacío amable (esqueleto decorativo + mensaje + enlace a los juegos). */
  function vacio() {
    var caja = el('div', 'jv-empty');
    var filas = el('div', 'jv-empty__rows');
    filas.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 3; i++) {
      var f = el('div', 'jv-empty__row');
      var c = el('span', 'ev-skeleton ev-skeleton--circle');
      c.classList.add('jv-skel__avatar');
      f.appendChild(c);
      f.appendChild(el('span', 'ev-skeleton ev-skeleton--text'));
      f.appendChild(el('span', 'ev-skeleton ev-skeleton--text'));
      filas.appendChild(f);
    }
    var msg = el('div', 'jv-empty__msg');
    var p = el('p');
    p.appendChild(el('strong', '', 'Aún no hay partidas'));
    p.appendChild(document.createTextNode('Sé la primera persona en aparecer en el Top 5 de esta combinación de nivel y categoría.'));
    var a = el('a', 'ev-btn ev-btn--sm', 'Ver los juegos');
    a.href = '#juegos';
    msg.appendChild(p);
    msg.appendChild(a);
    caja.appendChild(filas);
    caja.appendChild(msg);
    return caja;
  }

  /** Estado de error con botón «Reintentar». */
  function error(reintentar) {
    var caja = el('div', 'jv-error');
    caja.setAttribute('role', 'alert');
    caja.appendChild(el('p', '', 'No se pudo cargar el ranking. Inténtalo de nuevo.'));
    var b = el('button', 'ev-btn ev-btn--secondary ev-btn--sm', 'Reintentar');
    b.type = 'button';
    b.addEventListener('click', reintentar);
    caja.appendChild(b);
    return caja;
  }

  /**
   * Carga el ranking de un panel con los valores actuales de sus selectores. Ignora respuestas viejas (si la persona
   * cambia de combinación o de pestaña antes de que llegue la anterior, solo vale la última petición).
   * @param {HTMLElement} panel `.ev-tabpanel[data-jv-panel]`.
   * @param {boolean} [forzar] true para repetir aunque la combinación ya esté cargada (Reintentar).
   */
  function cargarRanking(panel, forzar) {
    var params = {};
    $$('[data-jv-campo]', panel).forEach(function (c) { params[c.name] = c.value; });
    var clave = [params.juego, params.nivel, params.categoria].join('|');
    if (!forzar && panel.getAttribute('data-jv-cargado') === clave) return;
    panel.setAttribute('data-jv-cargado', clave);

    var salida = $('[data-jv-resultado]', panel);
    var titulo = $('h3', panel).textContent;
    salida.setAttribute('aria-busy', 'true');
    salida.textContent = '';
    salida.appendChild(esqueleto());

    Api.peticion('GET', 'ranking', params)
      .done(function (filas) {
        if (panel.getAttribute('data-jv-cargado') !== clave) return; // respuesta vieja
        salida.textContent = '';
        salida.appendChild(Array.isArray(filas) && filas.length ? tabla(filas, titulo + ' (' + params.nivel + ', ' + params.categoria + ')') : vacio());
      })
      .fail(function () {
        if (panel.getAttribute('data-jv-cargado') !== clave) return;
        panel.removeAttribute('data-jv-cargado'); // permite reintentar al volver a la pestaña
        salida.textContent = '';
        salida.appendChild(error(function () { cargarRanking(panel, true); }));
      })
      .always(function () {
        if (panel.getAttribute('data-jv-cargado') === clave || !panel.hasAttribute('data-jv-cargado')) salida.setAttribute('aria-busy', 'false');
      });
  }

  var tablist = $('#tabs-ranking');
  var paneles = $$('[data-jv-panel]');

  /** Devuelve el panel visible (el de la pestaña seleccionada). */
  function panelActivo() {
    return paneles.filter(function (p) { return !p.hidden; })[0] || null;
  }

  if (tablist && Api) {
    // ui.js cambia aria-selected y `hidden` al pulsar o usar las flechas; se observa ese cambio para cargar la pestaña
    // que se activa (carga perezosa: las demás no piden nada hasta que se abren).
    new MutationObserver(function () {
      var p = panelActivo();
      if (p) cargarRanking(p, false);
    }).observe(tablist, { attributes: true, attributeFilter: ['aria-selected'], subtree: true });

    paneles.forEach(function (p) {
      // Cambiar un selector recarga ese panel. El submit (Enter) no recarga la página.
      p.addEventListener('change', function (e) { if (e.target.hasAttribute('data-jv-campo')) cargarRanking(p, false); });
      var f = $('[data-jv-filtros]', p);
      if (f) f.addEventListener('submit', function (e) { e.preventDefault(); });
    });

    // La pestaña inicial se carga cuando la sección del ranking se acerca a la pantalla (o ya si no hay observer).
    var seccion = $('#ranking');
    var primera = panelActivo();
    if (primera) {
      if (seccion && 'IntersectionObserver' in window) {
        var obsRanking = new IntersectionObserver(function (entradas, o) {
          if (entradas.some(function (en) { return en.isIntersecting; })) { o.disconnect(); cargarRanking(panelActivo() || primera, false); }
        }, { rootMargin: '200px 0px' });
        obsRanking.observe(seccion);
      } else {
        cargarRanking(primera, false);
      }
    }
  }
})();
