/* ==========================================================================
   EXPLORA VIVO · public/js/ev/perfil.js  (página «Mi perfil», `/perfil`)
   ---------------------------------------------------------------------------
   Adaptación de docs/mockups/explora-vivo/perfil.js SIN lo de maqueta: nada de sesión falsa en localStorage, ni datos de
   ejemplo, ni interruptor de demostración. Sustituye a public/miPerfil/script.js y cerrar-sesion.js.

   Depende de (en este orden): jQuery y js/explora-api.js (window.ExploraApi, que hace sus peticiones con $.ajax) y
   js/ev/ui.js (window.EV: diálogos, tema, toasts). Sin Bootstrap ni SweetAlert.

   El SERVIDOR es la fuente de verdad: nombre, usuario, grado, avatar y la lista de avatares ya vienen pintados en el HTML.
   Aquí solo queda lo interactivo. Este script se carga también sin sesión (para el diálogo de inicio de sesión del hero de
   invitado), pero SOLO pide /api/historial cuando existe `#hist-body` (la vista con sesión).

   Secciones
     1. Utilidades
     2. Sesión caducada, inicio de sesión (invitado) y cierre de sesión
     3. Estadísticas (se calculan del historial, con conteo animado)
     4. Historial: filtro por juego, orden por columna (aria-sort), estado vacío y de error
     5. Selector de avatar (radiogroup nativo) y guardado con PATCH /api/perfil/avatar

   SEGURIDAD: los datos del historial los escriben usuarios: se pintan SIEMPRE con textContent / nodos de texto, nunca como
   HTML. QUÉ NO HACER: no usar innerHTML con datos de la API; no guardar la contraseña en ningún sitio.
   Movimiento: solo transform/opacity; todo respeta prefers-reduced-motion.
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

  function aviso(texto, tipo) { if (EV) EV.toast(texto, { type: tipo || 'info' }); }

  /** 125 s → «2:05». */
  function fmtTiempo(seg) {
    seg = Math.max(0, Math.round(Number(seg) || 0));
    return Math.floor(seg / 60) + ':' + ('0' + (seg % 60)).slice(-2);
  }

  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  /** «2026-11-27» → «27 nov 2026»; si no tiene esa forma se devuelve tal cual (o vacío). */
  function fmtFecha(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!p) return iso || '';
    return (+p[3]) + ' ' + MESES[+p[2] - 1] + ' ' + p[1];
  }

  /** «14:05:09» (24 h) → «2:05 PM»; si no tiene esa forma devuelve cadena vacía. */
  function fmtHora(hora) {
    var p = /^(\d{1,2}):(\d{2})/.exec(hora || '');
    if (!p) return '';
    var h = +p[1];
    return ((h % 12) || 12) + ':' + p[2] + ' ' + (h >= 12 ? 'PM' : 'AM');
  }

  /* ---------------------------------------------------------------------
     2. Sesión
     --------------------------------------------------------------------- */

  /**
   * La sesión caducó con la página abierta (la API respondió 401/419): se avisa, se limpia la caché local y se recarga
   * para que el servidor pinte el estado de invitado. Idempotente.
   */
  var recargando = false;
  function sesionCaducada() {
    if (recargando) return;
    recargando = true;
    if (Api) Api.limpiarSesionLocal();
    var dlg = $('#dlg-avatar');
    if (dlg && dlg.open && EV) EV.closeDialog(dlg);
    aviso('Tu sesión caducó. Vuelve a iniciar sesión.', 'error');
    // Salvaguarda contra un bucle de recargas si el servidor y la API discreparan: como mucho una recarga cada 15 s.
    var ahora = Date.now();
    var ultima = 0;
    try { ultima = +window.sessionStorage.getItem('pf-recarga') || 0; window.sessionStorage.setItem('pf-recarga', String(ahora)); } catch (e) { /* sin sessionStorage */ }
    if (ahora - ultima < 15000) return;
    window.setTimeout(function () { window.location.reload(); }, 2500);
  }

  /* ----- Diálogo de inicio de sesión (solo invitado) ----- */
  var dlgLogin = $('#dlg-login');
  var form = $('#formLogin');
  if (dlgLogin && form && Api) {
    var fUsuario = $('#usuario');
    var fClave = $('#contrasena');
    var enviar = $('#btnEnviarLogin');
    var resumen = $('#login-resumen');

    var mensajeLogin = function (texto) {
      resumen.textContent = texto || '';
      resumen.hidden = !texto;
    };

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
            form.reset();
            // El perfil lo pinta el servidor: se recarga para ver los datos de la sesión recién iniciada.
            window.location.reload();
          })
          .fail(function (xhr) {
            mensajeLogin(Api.mensajeError(xhr, 'Error al iniciar sesión, por favor intente nuevamente.'));
            fClave.focus();
            enviar.disabled = false;
            enviar.classList.remove('is-loading');
            enviar.removeAttribute('aria-busy');
          });
      });
    });
  }

  /* ---------------------------------------------------------------------
     Todo lo que sigue es de la vista con sesión
     --------------------------------------------------------------------- */
  if (!$('#vista-sesion') || !Api) return;

  /* ----- Cierre de sesión con confirmación ----- */
  var btnSalir = $('#salir-ok');
  if (btnSalir) {
    btnSalir.addEventListener('click', function () {
      btnSalir.disabled = true;
      // Pase lo que pase (incluso si la petición falla) se limpia la caché local y se vuelve al mapa.
      Api.peticion('DELETE', 'sesion').always(function () {
        Api.limpiarSesionLocal();
        window.location.href = '/explora';
      });
    });
  }

  /* ---------------------------------------------------------------------
     3. Estadísticas
     --------------------------------------------------------------------- */
  /** Cuenta de 0 al valor final con easing suave (cambia texto, no estilos); con movimiento reducido, directo. */
  function contarHasta(nodo, fin, fmt) {
    if (reduced() || !window.requestAnimationFrame) { nodo.textContent = fmt(fin); return; }
    var t0 = performance.now();
    var dur = 900;
    (function paso(ahora) {
      var k = Math.min(1, (ahora - t0) / dur);
      nodo.textContent = fmt(fin * (1 - Math.pow(1 - k, 3)));
      if (k < 1) window.requestAnimationFrame(paso); else nodo.textContent = fmt(fin);
    })(t0);
  }

  /**
   * Calcula las cifras del encabezado a partir de las partidas.
   * @param {Array<{game:string,score:number,time:number}>} filas
   * @returns {{partidas:number, mejor:number, tiempoMedio:number, favorito:string, vecesFavorito:number}}
   */
  function calcularEstadisticas(filas) {
    var n = filas.length;
    if (n === 0) return { partidas: 0, mejor: 0, tiempoMedio: 0, favorito: '', vecesFavorito: 0 };
    var mejor = 0;
    var suma = 0;
    var cuenta = {};
    filas.forEach(function (f) {
      if (f.score > mejor) mejor = f.score;
      suma += f.time;
      cuenta[f.game] = (cuenta[f.game] || 0) + 1;
    });
    var favorito = Object.keys(cuenta).sort(function (a, b) { return cuenta[b] - cuenta[a] || a.localeCompare(b, 'es'); })[0];
    return { partidas: n, mejor: mejor, tiempoMedio: suma / n, favorito: favorito, vecesFavorito: cuenta[favorito] };
  }

  function pintarEstadisticas(filas) {
    var s = calcularEstadisticas(filas);
    contarHasta($('#st-partidas'), s.partidas, function (v) { return String(Math.round(v)); });
    contarHasta($('#st-mejor'), s.mejor, function (v) { return Math.round(v).toLocaleString('es-CO'); });
    contarHasta($('#st-tiempo'), s.tiempoMedio, fmtTiempo);
    $('#st-fav').textContent = s.partidas ? s.favorito : '—';
    $('#st-favlbl').textContent = s.partidas ? 'Juego favorito · ' + s.vecesFavorito + (s.vecesFavorito === 1 ? ' partida' : ' partidas') : 'Juego favorito';
  }

  /* ---------------------------------------------------------------------
     4. Historial
     --------------------------------------------------------------------- */
  /**
   * Color de la insignia de categoría (data-cat de components.css). Las categorías REALES que guardan los juegos son las
   * de CatalogoJuegos («Mapa Político de Colombia», «Etnias de Colombia»…); se asocian a la categoría del producto más
   * cercana. Las que no encajan (clima, cordilleras, geografía, «Categoría Única») quedan neutras: el texto lleva el
   * significado y el color es solo refuerzo. Los nombres de las 11 categorías del producto también se aceptan.
   */
  var CATS = { 'Departamentos': 1, 'Etnias': 2, 'Sitios de interés': 3, 'Gastronomía': 4, 'Festividades': 5, 'Música y danza': 6,
    'Personajes célebres': 7, 'Artesanías': 8, 'Fauna': 9, 'Flora': 10, 'Economía': 11,
    'Mapa Político de Colombia': 1, 'Mapa de Colombia': 1, 'Capitales de Colombia': 1, 'Etnias de Colombia': 2,
    'Sitios Turísticos de Colombia': 3, 'Parques Naturales de Colombia': 3, 'Fauna y Flora de Colombia': 9 };
  var NIVELES = {
    'Normal': { orden: 0, color: 'primary' },
    'Principiante': { orden: 1, color: 'success' },
    'Intermedio': { orden: 2, color: 'accent' },
    'Experto': { orden: 3, color: 'danger' }
  };
  function ordenNivel(n) { return NIVELES[n] ? NIVELES[n].orden : -1; }

  var COLS = {
    game:  { label: 'Juego',     asc: 'A a Z',               desc: 'Z a A',                first: 'asc',  cmp: function (a, b) { return a.game.localeCompare(b.game, 'es'); } },
    cat:   { label: 'Categoría', asc: 'A a Z',               desc: 'Z a A',                first: 'asc',  cmp: function (a, b) { return a.cat.localeCompare(b.cat, 'es'); } },
    level: { label: 'Nivel',     asc: 'de menor a mayor',    desc: 'de mayor a menor',     first: 'asc',  cmp: function (a, b) { return ordenNivel(a.level) - ordenNivel(b.level); } },
    score: { label: 'Puntaje',   asc: 'menor primero',       desc: 'mayor primero',        first: 'desc', cmp: function (a, b) { return a.score - b.score; } },
    time:  { label: 'Tiempo',    asc: 'menor primero',       desc: 'mayor primero',        first: 'asc',  cmp: function (a, b) { return a.time - b.time; } },
    date:  { label: 'Fecha',     asc: 'más antigua primero', desc: 'más reciente primero', first: 'desc', cmp: function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; } }
  };

  /**
   * NOMBRES DE JUEGO. La API guarda el texto que envió cada juego, y no es uniforme: «laberinto» (slug), «Ahorcado»,
   * «Pinta la bandera»… Se muestran con el título del catálogo (App\Support\CatalogoJuegos) para que el historial, los
   * chips y el «juego favorito» no dupliquen un mismo juego. Los slugs y títulos llegan en `data-juegos` (los pone la
   * vista desde el catálogo); LEGADO son los textos antiguos que no son ni slug ni título.
   */
  var LEGADO = { 'pinta la bandera': 'Conoce las banderas', 'adivina la bandera': 'Conoce las banderas',
    'arrastra y suelta': 'Ubica los puntos', 'ahorcado': 'Adivina la palabra' };
  function claveTexto(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  var alias = {};
  (function () {
    var mapa = {};
    try { mapa = JSON.parse($('#hist-table').getAttribute('data-juegos') || '{}') || {}; } catch (e) { /* sin catálogo: solo el legado */ }
    Object.keys(mapa).forEach(function (slug) { alias[claveTexto(slug)] = mapa[slug]; alias[claveTexto(mapa[slug])] = mapa[slug]; });
    Object.keys(LEGADO).forEach(function (k) { alias[k] = LEGADO[k]; });
  })();
  function nombreJuego(crudo) { return alias[claveTexto(crudo)] || String(crudo); }

  var historial = [];
  var PAGINA = 20;                                                 // filas por «Ver más»
  var estado = { filtro: '', claveOrden: 'date', dir: 'desc', visibles: PAGINA };   // filtro '' = todos
  var selOrden = $('#hist-sort');

  /** Opciones del selector de orden (en móvil sustituye a los encabezados de la tabla). */
  Object.keys(COLS).forEach(function (k) {
    ['desc', 'asc'].forEach(function (d) {
      var o = el('option', '', COLS[k].label + ': ' + COLS[k][d]);
      o.value = k + ':' + d;
      selOrden.appendChild(o);
    });
  });
  selOrden.value = 'date:desc';

  /**
   * Convierte las filas de la API en filas internas. Nada se asume: todo campo ausente queda en un valor neutro.
   * Fecha de la API: «YYYY-MM-DD HH:MM:SS».
   */
  function normalizar(respuesta) {
    return (Array.isArray(respuesta) ? respuesta : []).map(function (r) {
      var partes = String(r.fecha || '').split(' ');
      return {
        game: nombreJuego(r.nombre_juego || ''), cat: String(r.categoria || ''), level: String(r.nivel || ''),
        score: Number(r.puntaje) || 0, time: Number(r.tiempo) || 0,
        fecha: String(r.fecha || ''), dia: partes[0] || '', hora: partes[1] || ''
      };
    });
  }

  function badge(texto, extra) {
    var b = el('span', 'ev-badge' + (extra || ''), texto);
    return b;
  }

  function celda(clave, clases) {
    var td = document.createElement('td');
    td.setAttribute('data-k', clave);
    if (clases) td.className = clases;
    return td;
  }

  function filaTabla(h, i, animar) {
    var tr = document.createElement('tr');
    if (animar) { tr.className = 'pf-row-in'; tr.style.setProperty('--ev-i', String(Math.min(i, 8))); }

    var tdJuego = celda('game', 'pf-game'); tdJuego.textContent = h.game;

    var tdCat = celda('cat');
    var bCat = badge(h.cat);
    if (CATS[h.cat]) bCat.setAttribute('data-cat', String(CATS[h.cat]));
    tdCat.appendChild(bCat);

    var tdNivel = celda('level');
    tdNivel.appendChild(badge(h.level, NIVELES[h.level] ? ' ev-badge--' + NIVELES[h.level].color : ''));

    var tdPuntaje = celda('score', 'pf-num pf-score'); tdPuntaje.textContent = h.score.toLocaleString('es-CO');
    var tdTiempo = celda('time', 'pf-num pf-muted'); tdTiempo.textContent = fmtTiempo(h.time);

    var tdFecha = celda('date', 'pf-num pf-muted');
    var t = document.createElement('time');
    if (/^\d{4}-\d{2}-\d{2}$/.test(h.dia)) t.setAttribute('datetime', h.dia);
    t.textContent = fmtFecha(h.dia);
    tdFecha.appendChild(t);

    var tdHora = celda('hora', 'pf-num pf-muted'); tdHora.textContent = fmtHora(h.hora);

    [tdJuego, tdCat, tdNivel, tdPuntaje, tdTiempo, tdFecha, tdHora].forEach(function (td) { tr.appendChild(td); });
    return tr;
  }

  /** Chips «Todos» + un chip por cada juego que aparece en el historial, con su número de partidas. */
  function pintarChips() {
    var cont = $('#hist-chips');
    cont.textContent = '';
    var cuenta = {};
    historial.forEach(function (h) { cuenta[h.game] = (cuenta[h.game] || 0) + 1; });
    var juegos = Object.keys(cuenta).sort(function (a, b) { return a.localeCompare(b, 'es'); });
    [{ id: '', nombre: 'Todos', n: historial.length }].concat(juegos.map(function (j) { return { id: j, nombre: j, n: cuenta[j] }; }))
      .forEach(function (c) {
        var b = el('button', 'ev-chip');
        b.type = 'button';
        b.setAttribute('aria-pressed', c.id === estado.filtro ? 'true' : 'false');
        b.setAttribute('data-juego', c.id);
        b.appendChild(document.createTextNode(c.nombre + ' '));
        b.appendChild(el('span', 'ev-chip__count', String(c.n)));
        cont.appendChild(b);
      });
  }

  /** Muestra el estado vacío (o de error) en lugar de la tabla. */
  function mostrarVacio(titulo, texto, conBoton) {
    $('#hist-wrap').hidden = true;
    $('#hist-empty').hidden = false;
    $('#hist-empty-title').textContent = titulo;
    $('#hist-empty-text').textContent = texto;
    $('#hist-empty .ev-btn').hidden = !conBoton;
  }

  /** Dibuja la tabla según filtro y orden; anunciar = decir el cambio al lector de pantalla. */
  function renderHistorial(anunciar) {
    var col = COLS[estado.claveOrden];
    var filas = historial.filter(function (h) { return estado.filtro === '' || h.game === estado.filtro; });
    filas.sort(function (a, b) {
      var r = col.cmp(a, b);
      if (estado.dir === 'desc') r = -r;
      return r !== 0 ? r : COLS.date.cmp(b, a);   // desempate: más reciente primero
    });

    $$('#hist-table thead th').forEach(function (th) {
      var k = th.getAttribute('data-key');
      if (!k) return;
      th.setAttribute('aria-sort', k === estado.claveOrden ? (estado.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
    selOrden.value = estado.claveOrden + ':' + estado.dir;

    var cuerpo = $('#hist-body');
    cuerpo.textContent = '';
    var visibles = filas.slice(0, estado.visibles);
    visibles.forEach(function (h, i) { cuerpo.appendChild(filaTabla(h, i, anunciar)); });
    var resto = filas.length - visibles.length;
    var mas = $('#hist-more');
    mas.hidden = resto <= 0;
    mas.textContent = 'Ver más (' + resto + (resto === 1 ? ' partida más)' : ' partidas más)');

    var quien = estado.filtro === '' ? 'todos los juegos' : estado.filtro;
    $('#hist-count').textContent = (resto > 0 ? visibles.length + ' de ' + filas.length : filas.length) +
      (filas.length === 1 ? ' partida' : ' partidas') + ' · ' + quien;

    if (filas.length === 0) {
      mostrarVacio('Aún no has jugado «' + estado.filtro + '»', 'Cuando termines una partida, aparecerá aquí con su puntaje y tiempo.', true);
    } else {
      $('#hist-wrap').hidden = false;
      $('#hist-empty').hidden = true;
    }
    if (anunciar) {
      $('#hist-status').textContent = filas.length === 0
        ? 'Sin partidas de ' + estado.filtro + '.'
        : 'Mostrando ' + visibles.length + (visibles.length === 1 ? ' partida' : ' partidas') + (resto > 0 ? ' de ' + filas.length : '') + ' de ' + quien + ', ordenadas por ' + col.label.toLowerCase() + ', ' + col[estado.dir] + '.';
    }
  }

  $('#hist-chips').addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('.ev-chip') : null;
    if (!chip) return;
    e.stopPropagation();   // selección única propia (ui.js permitiría dejar sin ninguno)
    if (chip.getAttribute('aria-pressed') === 'true') return;
    estado.filtro = chip.getAttribute('data-juego') || '';
    estado.visibles = PAGINA;
    $$('#hist-chips .ev-chip').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
    renderHistorial(true);
  });

  $$('.pf-th').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var k = btn.getAttribute('data-sort');
      if (estado.claveOrden === k) estado.dir = estado.dir === 'asc' ? 'desc' : 'asc';
      else { estado.claveOrden = k; estado.dir = COLS[k].first; }
      estado.visibles = PAGINA;
      renderHistorial(true);
    });
  });
  selOrden.addEventListener('change', function () {
    var p = selOrden.value.split(':');
    estado.claveOrden = p[0];
    estado.dir = p[1];
    estado.visibles = PAGINA;
    renderHistorial(true);
  });

  $('#hist-more').addEventListener('click', function () {
    estado.visibles += PAGINA;
    renderHistorial(true);
    // Si ya no queda nada que mostrar el botón se oculta: el foco pasa a la tabla para no perderlo.
    if ($('#hist-more').hidden) $('#hist-wrap').focus();
  });

  /** GET /api/historial (la API identifica a la persona por su sesión; no se envía ningún id). */
  function consultarHistorial() {
    Api.peticion('GET', 'historial', null, { cache: false })
      .done(function (respuesta) {
        historial = normalizar(respuesta);
        pintarEstadisticas(historial);
        if (historial.length === 0) {
          $('#hist-count').textContent = '0 partidas';
          mostrarVacio('Aún no hay partidas registradas', 'Cuando termines una partida, aparecerá aquí con su puntaje y tiempo.', true);
          return;
        }
        pintarChips();
        renderHistorial(false);
      })
      .fail(function (xhr) {
        if (Api.esSesionCaducada(xhr)) { sesionCaducada(); return; }
        mostrarVacio('No se pudo cargar el historial', Api.mensajeError(xhr, 'No se pudo cargar el historial.'), false);
      });
  }

  /* ---------------------------------------------------------------------
     5. Selector de avatar
     --------------------------------------------------------------------- */
  var dlgAvatar = $('#dlg-avatar');
  var grid = $('#av-grid');
  var checked = grid.querySelector('input:checked');
  var avatarActual = checked ? +checked.value : 1;   // el guardado en el servidor

  function urlAvatar(n) {
    var img = grid.querySelector('input[value="' + n + '"] + .pf-av__box img');
    return img ? img.getAttribute('src') : null;
  }

  function pop(nodo) {
    if (!nodo || reduced()) return;
    nodo.classList.remove('is-pop');
    void nodo.offsetWidth;
    nodo.classList.add('is-pop');
  }

  function vistaPrevia(n, animar) {
    var url = urlAvatar(n);
    if (url) $('#av-preview-img').setAttribute('src', url);
    $('#av-preview-name').textContent = 'Avatar ' + n;
    if (animar) pop($('#av-preview-img').parentNode);
  }

  function errorAvatar(texto) {
    var p = $('#av-error');
    p.textContent = texto || '';
    p.hidden = !texto;
  }

  grid.addEventListener('change', function (e) {
    if (e.target.name === 'avatar') { errorAvatar(''); vistaPrevia(+e.target.value, true); }
  });

  // Al abrir: marca el avatar guardado y lo deja a la vista (descarta una elección que no se guardó).
  $('#btn-avatar').addEventListener('click', function () {
    var actual = grid.querySelector('input[value="' + avatarActual + '"]');
    if (actual) actual.checked = true;
    errorAvatar('');
    vistaPrevia(avatarActual, false);
    window.setTimeout(function () { if (actual) actual.closest('.pf-av').scrollIntoView({ block: 'nearest' }); }, 60);
  });

  var btnGuardar = $('#av-save');
  btnGuardar.addEventListener('click', function () {
    var elegido = grid.querySelector('input:checked');
    if (!elegido) { errorAvatar('Elige un avatar antes de guardar.'); return; }
    var n = +elegido.value;
    errorAvatar('');
    btnGuardar.disabled = true;
    btnGuardar.classList.add('is-loading');
    Api.peticion('PATCH', 'perfil/avatar', { avatar: n })
      .done(function (respuesta) {
        var guardado = Api.avatarValido(respuesta && respuesta.avatar) || n;
        avatarActual = guardado;
        try { window.localStorage.setItem('avatar', String(guardado)); } catch (e) { /* la sesión real está en el servidor */ }
        var url = urlAvatar(guardado);
        if (url) $$('.js-avatar').forEach(function (img) { img.setAttribute('src', url); });
        pop($('#pf-avatar').parentNode);
        EV.closeDialog(dlgAvatar);
        aviso((respuesta && respuesta.message) || 'Avatar actualizado.', 'success');
      })
      .fail(function (xhr) {
        if (Api.esSesionCaducada(xhr)) { sesionCaducada(); return; }
        errorAvatar(Api.mensajeError(xhr, 'No se pudo guardar el avatar.'));
      })
      .always(function () {
        btnGuardar.disabled = false;
        btnGuardar.classList.remove('is-loading');
      });
  });

  consultarHistorial();
})();
