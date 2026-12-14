/**
 * terminar_juego.js
 * =============================================================================
 * Diálogo «¡Partida terminada!» (guardar resultado + Top 5) compartido por los juegos de Explora.
 *
 * Marco «Explora vivo» (fase 1): el antiguo modal de Bootstrap pasó a ser un <dialog> nativo con los componentes
 * del sistema (`.ev-dialog`, `.ev-ranking`, `.ev-btn`…), según `#dlg-final` de docs/mockups/explora-vivo/juego.html.
 * Su aspecto vive en public/juegos/css/terminar_juego.css. YA NO depende de Bootstrap ni de SweetAlert.
 *
 * Se comunica con la API Laravel mediante window.ExploraApi (js/explora-api.js,
 * que debe cargarse ANTES que este archivo). La API HTTP NO cambia:
 *   - POST /api/v1/resultados  guarda el puntaje. Con sesión, el servidor toma
 *     nombre, grado, avatar e id de la sesión; solo los invitados envían
 *     nombre, grado y avatar. Errores 422/429/500 se muestran con ExploraApi.mensajeError.
 *   - GET  /api/v1/ranking?juego=&nivel=&categoria=  devuelve los mejores jugadores (máx. 5).
 *
 * Funciones globales que usan los juegos (se conservan nombres y firmas): guardar_resultado,
 * guardar_resultado_base_datos, cerrar_modal_guardar_resultado, seleccionar_avatar,
 * consultar_ranking y validar_guardar_resultado.
 *
 * Ids y clases del contrato (los usan pruebas y hojas de cada juego): #modal_guardar_resultado (ahora el <dialog>),
 * #nombre_jugador, #grado_jugador, #div_avatar, #avatar_N, .avatar_container, #btnGuardar, #aviso_guardar,
 * #ranking_container (ahora el <tbody> del Top 5) y .ranking_item (cada fila). El antiguo #row_guardar_resultado (la fila de
 * Bootstrap que cada juego pintaba con un degradado) ya no existe: su contenido es #cuerpo_guardar_resultado.
 *
 * Accesibilidad: <dialog> modal (foco atrapado, Esc cierra, foco inicial en el título y vuelta del foco a un elemento
 * VISIBLE al cerrar); estado de guardado en una región role=status; avatares como radiogroup con flechas; la fila del
 * jugador en el Top 5 lleva aria-current="true".
 *
 * Dos pasos (2026-12-11), uno a la vez (`ir_a_paso`): «celebra» (estrellas, elogio y estadísticas) pasa SOLO, a los MS_CELEBRA, a
 * «guarda» (quién jugó, a la izquierda, y Top 5, a la derecha). Un toque, Enter o Espacio adelantan el cambio. Con sesión el
 * resultado se envía en cuanto se abre el diálogo, sin preguntar nada (aunque se cierre antes de tiempo); al invitado se le piden
 * nombre, grado y avatar, y se envía al pulsar «Guardar». Al guardarse, el formulario deja sitio a la ficha del jugador con su puesto.
 * Las ESTRELLAS salen del 6.º argumento de guardar_resultado, `logro` (0 a 1: qué parte
 * del objetivo se consiguió): 3 desde 0,9; 2 desde 0,6; 1 si es mayor que 0. Sin `logro` no se muestran. No se envían a la API.
 * Los invitados quedan recordados en este navegador (localStorage `ev-juego-invitado`: nombre, grado y avatar) y «No soy yo» los borra.
 * El borde es el material del mundo elegido (LabArte, que carga layouts/juego.blade.php).
 * =============================================================================
 */

/** Datos de la partida en curso (los fija guardar_resultado). */
var nombre_juego_query = '';
var preguntas_correctas_query = '';
var tiempo_query = '';
var nivel_query = '';
var categoria_query = '';
/** Parte del objetivo conseguida (0 a 1), o null si el juego no la da. Solo decide las estrellas. */
var logro_query = null;
/** true si la partida se guarda con la cuenta abierta; false si hay que preguntar quién jugó. */
var con_sesion_query = false;

/** Milisegundos que se ven las estrellas antes de pasar solo al guardado. */
var MS_CELEBRA = 5000;
var temporizador_celebra = null;

/** Avatar elegido en el diálogo (1..35). */
var avatar_seleccionado = 1;

/** Cantidad de avatares ofrecidos (la API acepta 1..AVATARES_MAX de explora-api.js; 35 es el catálogo real). */
var TOTAL_AVATARES = 35;

/** Quién guardó (nombre + puntaje + tiempo) tras un POST correcto: sirve para resaltar su fila en el Top 5. */
var resultado_guardado = null;

/** Elemento que tenía el foco al abrir el diálogo (se intenta devolver el foco ahí al cerrar). */
var elemento_previo_al_dialogo = null;

/** Espacio de nombres SVG (los iconos se dibujan desde el sprite inline #i-<clave> del layout base). */
var NS_SVG = 'http://www.w3.org/2000/svg';

/**
 * Crea un elemento con clases y texto (siempre como texto literal).
 * @param {string} etiqueta Nombre de la etiqueta.
 * @param {string} [clases] Clases CSS separadas por espacios.
 * @param {string} [texto] Contenido de texto.
 * @returns {HTMLElement} Elemento creado.
 */
function crear_elemento(etiqueta, clases, texto) {
    var el = document.createElement(etiqueta);
    if (clases) { el.className = clases; }
    if (texto !== undefined) { el.textContent = texto; }
    return el;
}

/**
 * Crea un icono SVG que apunta al sprite del sitio (decorativo: aria-hidden).
 * @param {string} clave Id del símbolo sin «i-» (p. ej. 'check-circle').
 * @returns {SVGElement} Icono listo para insertar.
 */
function crear_icono(clave) {
    var svg = document.createElementNS(NS_SVG, 'svg');
    svg.setAttribute('class', 'ev-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var uso = document.createElementNS(NS_SVG, 'use');
    uso.setAttribute('href', '#i-' + clave);
    svg.appendChild(uso);
    return svg;
}

/**
 * Da formato m:ss a una duración en segundos.
 * @param {(number|string)} segundos Duración.
 * @returns {string} Por ejemplo «1:35».
 */
function formatear_tiempo(segundos) {
    var total = Math.max(0, Math.floor(Number(segundos) || 0));
    var resto = total % 60;
    return Math.floor(total / 60) + ':' + (resto < 10 ? '0' : '') + resto;
}

/**
 * Muestra un aviso al jugador DENTRO del diálogo (región role=alert #aviso_guardar), o con SweetAlert/alert si el
 * diálogo no está abierto. El texto se pasa como texto plano, nunca como HTML.
 * @param {string} mensaje Texto en español.
 * @param {string} [icono] Icono de SweetAlert ('error', 'warning'...).
 * @returns {void}
 */
function avisar_jugador(mensaje, icono) {
    // Con el diálogo abierto el aviso va DENTRO: un Swal quedaría detrás de la capa superior del <dialog> y,
    // además, sustituiría al Swal «¡Felicidades!» pendiente cuyo .then redirige la página (banderas-color).
    var aviso = document.getElementById('aviso_guardar');
    if (aviso) {
        aviso.textContent = mensaje;
        aviso.className = 'jv-final__aviso ' + (icono === 'error' ? 'is-error' : 'is-warn');
        aviso.hidden = false;
        return;
    }
    if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: icono || 'error', text: mensaje });
    } else {
        alert(mensaje);
    }
}

/**
 * Indica si un elemento es enfocable ahora mismo (conectado, visible y no inerte).
 * @param {Element|null} el Elemento a comprobar.
 * @returns {boolean}
 */
function es_enfocable_visible(el) {
    if (!el || !el.isConnected || typeof el.focus !== 'function') { return false; }
    if (el.disabled || el.closest('[inert]')) { return false; }
    return el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden';
}

/**
 * Devuelve el foco tras cerrar el diálogo: al elemento que lo tenía si SIGUE visible; si no (p. ej. era un botón de un
 * modal del juego ya oculto), al contenido principal (`#contenido-principal`, tabindex -1) y, en último caso, al <body>.
 * @returns {void}
 */
function devolver_foco_tras_dialogo() {
    var destino = elemento_previo_al_dialogo;
    elemento_previo_al_dialogo = null;
    // El <body> (foco «por defecto» cuando nada lo tenía) no cuenta: se prefiere el contenido principal.
    if (destino === document.body || !es_enfocable_visible(destino)) {
        destino = document.getElementById('contenido-principal') || document.body;
    }
    try { destino.focus({ preventScroll: true }); } catch (e) { /* sin foco: no pasa nada */ }
}

/**
 * Quita el diálogo de guardado (si existe) del documento y restablece el estado asociado.
 * @param {HTMLElement|null} elemento Diálogo concreto que se limpia (o null para el actual, si lo hay).
 * @returns {void}
 */
function limpiar_modal_guardar(elemento) {
    var dialogo = elemento || document.getElementById('modal_guardar_resultado');
    if (dialogo && dialogo.parentNode) {
        dialogo.parentNode.removeChild(dialogo);
    }
}

/**
 * Pone el estado de guardado (#save-state, región role=status) en uno de sus cuatro momentos.
 * @param {('espera'|'guardando'|'ok'|'error')} tipo Momento.
 * @param {string} texto Mensaje visible (y anunciado).
 * @returns {void}
 */
function estado_guardado(tipo, texto) {
    var caja = document.getElementById('save-state');
    if (!caja) { return; }
    caja.textContent = '';
    caja.setAttribute('data-estado', tipo);
    caja.className = 'jv-save' + (tipo === 'ok' ? ' is-ok' : tipo === 'error' ? ' is-err' : '');
    if (tipo === 'guardando') {
        var giro = crear_elemento('span', 'jv-spin');
        giro.setAttribute('aria-hidden', 'true');
        caja.appendChild(giro);
    } else if (tipo === 'ok') {
        caja.appendChild(crear_icono('check-circle'));
    } else if (tipo === 'error') {
        caja.appendChild(crear_icono('x-circle'));
    }
    if (texto) { caja.appendChild(crear_elemento('span', '', texto)); }
    if (tipo === 'error') {
        var reintentar = crear_elemento('button', 'ev-btn ev-btn--sm ev-btn--danger', 'Reintentar');
        reintentar.type = 'button';
        reintentar.id = 'btn_reintentar';
        reintentar.addEventListener('click', guardar_resultado_base_datos);
        caja.appendChild(reintentar);
    }
}

/**
 * Estrellas y mensaje que corresponden a un logro.
 * @param {number|null} logro De 0 a 1, o null si el juego no lo da.
 * @returns {{estrellas: number|null, titulo: string, texto: string}}
 */
function elogio_del_logro(logro) {
    if (logro === null) { return { estrellas: null, titulo: '¡Buen trabajo!', texto: 'Guarda tu resultado para aparecer en el Top 5.' }; }
    if (logro >= 0.9) { return { estrellas: 3, titulo: '¡Increíble!', texto: 'Lo hiciste de maravilla. ¡Guárdalo en el Top 5!' }; }
    if (logro >= 0.6) { return { estrellas: 2, titulo: '¡Muy bien!', texto: 'Estás muy cerca de las tres estrellas.' }; }
    if (logro > 0) { return { estrellas: 1, titulo: '¡Buen intento!', texto: 'Juega otra vez y consigue más estrellas.' }; }
    return { estrellas: 0, titulo: '¡No te rindas!', texto: 'Cada partida te enseña algo nuevo.' };
}

/**
 * Muestra un paso del diálogo y lleva el foco a su título (o al nombre, si hay ratón y falta escribirlo).
 * @param {('celebra'|'guarda')} paso
 * @returns {void}
 */
function ir_a_paso(paso) {
    var dialogo = document.getElementById('modal_guardar_resultado');
    if (!dialogo) { return; }
    clearTimeout(temporizador_celebra);
    dialogo.setAttribute('data-paso', paso);
    var secciones = dialogo.querySelectorAll('.jv-paso');
    for (var i = 0; i < secciones.length; i++) { secciones[i].hidden = secciones[i].getAttribute('data-paso') !== paso; }
    dialogo.querySelector('.ev-dialog__footer').hidden = paso === 'celebra';
    if (paso === 'celebra') {
        temporizador_celebra = setTimeout(function () { if (dialogo.isConnected) { ir_a_paso('guarda'); } }, MS_CELEBRA);
    }
    var nombre = dialogo.querySelector('#nombre_jugador');
    var destino = dialogo.querySelector(paso === 'celebra' ? '#modal_guardar_resultado_titulo' : '#guarda_titulo');
    // Solo con ratón: en una tableta, enfocar el campo abriría el teclado y taparía el avatar.
    if (paso === 'guarda' && !con_sesion_query && !nombre.value && window.matchMedia('(hover: hover) and (pointer: fine)').matches) { destino = nombre; }
    destino.focus({ preventScroll: true });
}

/**
 * Cambia el formulario por la ficha del jugador (avatar y nombre), o vuelve al formulario.
 * @param {boolean} ver
 * @param {string} titulo Título de la columna.
 * @returns {void}
 */
function mostrar_ficha(ver, titulo) {
    document.getElementById('form_guardar_resultado').hidden = ver;
    document.getElementById('ficha_jugador').hidden = !ver;
    document.getElementById('ficha_avatar').src = '../../images/avatars/' + avatar_seleccionado + '.png';
    document.getElementById('ficha_nombre').textContent = document.getElementById('nombre_jugador').value;
    document.getElementById('guarda_titulo').textContent = titulo;
}

/**
 * Abre o cierra la cuadrícula con todos los avatares (ocupa el sitio de los campos).
 * @param {boolean} abrir
 * @returns {void}
 */
function mostrar_avatares(abrir) {
    var dialogo = document.getElementById('modal_guardar_resultado');
    if (!dialogo) { return; }
    dialogo.querySelector('.jv-avatares').hidden = !abrir;
    dialogo.querySelector('.jv-final__campos').hidden = abrir;
    dialogo.querySelector('#btnGuardar').hidden = abrir;
    var boton = dialogo.querySelector('#btn_ver_avatares');
    boton.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    boton.textContent = abrir ? 'Listo' : 'Ver todos';
    var destino = abrir ? dialogo.querySelector('.avatar_container.active') : boton;
    if (destino) { destino.focus({ preventScroll: true }); }
}

/** Clave de localStorage con el último invitado que guardó en este navegador. */
var CLAVE_INVITADO = 'ev-juego-invitado';

/**
 * Último invitado recordado, o null.
 * @returns {{nombre: string, grado: string, avatar: number}|null}
 */
function invitado_recordado() {
    try {
        var dato = JSON.parse(localStorage.getItem(CLAVE_INVITADO));
        return dato && typeof dato.nombre === 'string' ? dato : null;
    } catch (e) { return null; }
}

/**
 * Rellena el formulario con un invitado (o lo vacía con null).
 * @param {{nombre: string, grado: string, avatar: number}|null} invitado
 * @returns {void}
 */
function rellenar_invitado(invitado) {
    document.getElementById('nombre_jugador').value = invitado ? invitado.nombre : '';
    document.getElementById('grado_jugador').value = invitado ? String(invitado.grado) : '';
    seleccionar_avatar(invitado && ExploraApi.avatarValido(invitado.avatar) || 1);
    document.getElementById('btn_no_soy_yo').hidden = !invitado;
    document.getElementById('guarda_titulo').textContent = invitado ? '¡Hola de nuevo!' : '¿Quién jugó?';
}

/**
 * Lluvia de confeti dentro del diálogo (fuera quedaría detrás: el <dialog> está en la capa superior).
 * @param {HTMLDialogElement} dialogo
 * @returns {void}
 */
function lanzar_confeti(dialogo) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !dialogo.animate) { return; }
    var caja = dialogo.querySelector('.jv-confeti');
    var colores = ['#ffd23d', '#ff5c6c', '#3fae5a', '#3a86e8', '#b06be0', '#ff9a3d'];
    var alto = dialogo.clientHeight;
    for (var i = 0; i < 46; i++) {
        var papel = crear_elemento('i');
        papel.style.left = Math.random() * 100 + '%';
        papel.style.background = colores[i % colores.length];
        caja.appendChild(papel);
        var deriva = Math.random() * 120 - 60, vueltas = Math.random() * 1080 - 540;
        papel.animate([
            { transform: 'translate(0, -30px) rotate(0)', opacity: 1 },
            { transform: 'translate(' + deriva + 'px, ' + alto * 0.8 + 'px) rotate(' + vueltas * 0.8 + 'deg)', opacity: 1, offset: 0.8 },
            { transform: 'translate(' + deriva * 1.2 + 'px, ' + alto + 'px) rotate(' + vueltas + 'deg)', opacity: 0 }
        ], { duration: 1700 + Math.random() * 1500, delay: 500 + Math.random() * 900, easing: 'cubic-bezier(.3,.2,.6,1)', fill: 'both' });
    }
    setTimeout(function () { caja.textContent = ''; }, 4800);
}

/**
 * Construye el diálogo «¡Partida terminada!» con los datos de la partida (todo lo variable entra como texto).
 * @param {string} nivel Nivel del juego.
 * @param {string} categoria Categoría del juego.
 * @returns {HTMLDialogElement} Diálogo aún sin insertar en el documento.
 */
function construir_dialogo_final(nivel, categoria) {
    var dialogo = document.createElement('dialog');
    dialogo.className = 'ev-dialog ev-dialog--center jv-final';
    dialogo.id = 'modal_guardar_resultado';
    dialogo.setAttribute('aria-labelledby', 'modal_guardar_resultado_titulo');
    dialogo.setAttribute('aria-describedby', 'final_descripcion');

    // Las partes con marcado fijo van como HTML estático; los datos de la partida se escriben después con textContent.
    var opciones_grado = '<option value="">Elige</option>';
    for (var g = 1; g <= 11; g++) {
        opciones_grado += '<option value="' + g + '">' + g + '° Grado</option>';
    }
    var avatares = '';
    for (var i = 1; i <= TOTAL_AVATARES; i++) {
        avatares += '<div class="avatar_container" id="avatar_' + i + '" role="radio" aria-checked="false" tabindex="-1" aria-label="Avatar ' + i + '">' +
            '<img src="../../images/avatars/' + i + '.png" alt="" width="64" height="64" loading="lazy"></div>';
    }

    var estrella = '<svg class="jv-estrella" viewBox="0 0 100 96" aria-hidden="true" focusable="false"><path d="M50 4 63 34l32 3-24 22 7 32-28-17-28 17 7-32L5 37l32-3Z"/></svg>';
    function boton_icono(id, icono, rotulo) {
        return '<button type="button" class="ev-btn ev-btn--ghost ev-btn--icon" id="' + id + '" aria-label="' + rotulo + '">' +
            '<svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-' + icono + '"/></svg></button>';
    }

    dialogo.innerHTML =
        '<div class="jv-confeti" aria-hidden="true"></div>' +
        // Sin botón «Cerrar»: la partida ya terminó y solo se sale con «Jugar de nuevo» o «Volver al portal» (pie).
        '<div class="ev-dialog__body" id="cuerpo_guardar_resultado">' +
            // Paso 1: celebrar
            '<section class="jv-paso jv-paso--celebra" data-paso="celebra">' +
                '<div class="jv-estrellas" id="final_estrellas" role="img" hidden>' + estrella + estrella + estrella + '</div>' +
                '<h2 class="ev-dialog__title" id="modal_guardar_resultado_titulo" tabindex="-1"><span class="jv-final__antetitulo">¡Partida terminada!</span> <span id="final_elogio"></span></h2>' +
                '<p class="jv-final__msg" id="final_descripcion"></p>' +
                '<dl class="jv-final__stats">' +
                    '<div><dt>Puntaje</dt><dd class="ev-num" id="final_puntaje"></dd></div>' +
                    '<div><dt>Tiempo</dt><dd class="ev-num" id="final_tiempo"></dd></div>' +
                    '<div><dt>Nivel</dt><dd id="final_nivel"></dd></div>' +
                '</dl>' +
                '<span class="jv-espera" aria-hidden="true"><i></i></span>' +
            '</section>' +
            // Paso 2: quién jugó (izquierda) y Top 5 (derecha)
            '<section class="jv-paso jv-paso--guarda" data-paso="guarda" hidden>' +
              '<div class="jv-quien">' +
                '<h3 class="jv-final__h" id="guarda_titulo" tabindex="-1"></h3>' +
                '<div class="jv-save" id="save-state" role="status" aria-live="polite"></div>' +
                '<p class="jv-final__aviso" id="aviso_guardar" role="alert" hidden></p>' +
                '<div class="jv-ficha" id="ficha_jugador" hidden>' +
                    '<span class="jv-carrusel__foto"><img id="ficha_avatar" src="../../images/avatars/1.png" alt="" width="150" height="150"></span>' +
                    '<p class="jv-ficha__nombre" id="ficha_nombre"></p>' +
                    '<p class="jv-final__puesto" id="final_puesto" hidden></p>' +
                '</div>' +
                '<form class="jv-final__form" id="form_guardar_resultado" novalidate>' +
                    '<div class="jv-carrusel">' +
                        boton_icono('btn_avatar_anterior', 'back', 'Avatar anterior') +
                        '<span class="jv-carrusel__foto"><img id="avatar_grande" src="../../images/avatars/1.png" alt="" width="150" height="150"></span>' +
                        boton_icono('btn_avatar_siguiente', 'arrow', 'Avatar siguiente') +
                        '<button type="button" class="ev-btn ev-btn--ghost ev-btn--sm jv-carrusel__todos" id="btn_ver_avatares" aria-expanded="false" aria-controls="div_avatar">Ver todos</button>' +
                        '<button type="button" class="ev-btn ev-btn--ghost ev-btn--sm jv-carrusel__otro" id="btn_no_soy_yo" hidden>No soy yo</button>' +
                    '</div>' +
                    '<div class="jv-final__campos">' +
                        '<div class="ev-field"><label class="ev-label" for="nombre_jugador">Tu nombre</label>' +
                            '<input class="ev-input" type="text" id="nombre_jugador" name="nombre" placeholder="Nombre" autocomplete="given-name"></div>' +
                        '<div class="ev-field"><label class="ev-label" for="grado_jugador">Grado</label>' +
                            '<div class="ev-select"><select id="grado_jugador" name="grado">' + opciones_grado + '</select></div></div>' +
                    '</div>' +
                    '<div class="jv-avatares" hidden>' +
                        '<p class="ev-label" id="avatar_etiqueta">Elige tu avatar</p>' +
                        '<div id="div_avatar" role="radiogroup" aria-labelledby="avatar_etiqueta">' + avatares + '</div>' +
                    '</div>' +
                    '<button type="submit" class="ev-btn ev-btn--lg jv-final__principal" id="btnGuardar">Guardar</button>' +
                '</form>' +
              '</div>' +
              '<div class="jv-top">' +
                '<h3 class="jv-final__h" id="ranking_titulo" tabindex="-1"></h3>' +
                '<table class="ev-ranking jv-mini">' +
                    '<caption class="ev-sr-only" id="ranking_caption"></caption>' +
                    '<thead><tr><th scope="col"><span class="ev-sr-only">Puesto</span></th><th scope="col">Jugador</th>' +
                        '<th scope="col" class="ev-ranking__num">Puntaje</th><th scope="col" class="ev-ranking__num">Tiempo</th></tr></thead>' +
                    '<tbody id="ranking_container"></tbody>' +
                '</table>' +
              '</div>' +
            '</section>' +
        '</div>' +
        '<div class="ev-dialog__footer">' +
            '<a class="ev-btn ev-btn--secondary" id="btn_volver_portal" href="/juegos">Volver al portal</a>' +
            '<button type="button" class="ev-btn ev-btn--secondary" id="btn_jugar_de_nuevo">Jugar de nuevo</button>' +
        '</div>';

    var elogio = elogio_del_logro(logro_query);
    dialogo.querySelector('#final_elogio').textContent = elogio.titulo;
    dialogo.querySelector('#final_descripcion').textContent = elogio.texto;
    if (elogio.estrellas !== null) {
        var estrellas = dialogo.querySelector('#final_estrellas');
        estrellas.hidden = false;
        estrellas.setAttribute('aria-label', elogio.estrellas + ' de 3 estrellas');
        estrellas.setAttribute('data-estrellas', String(elogio.estrellas));
        for (var s = 0; s < elogio.estrellas; s++) { estrellas.children[s].classList.add('is-ganada'); }
    }
    dialogo.querySelector('#final_puntaje').textContent = String(preguntas_correctas_query);
    dialogo.querySelector('#final_tiempo').textContent = formatear_tiempo(tiempo_query);
    dialogo.querySelector('#final_nivel').textContent = String(nivel);
    dialogo.querySelector('#ranking_titulo').textContent = 'Top 5 · ' + categoria;
    dialogo.querySelector('#ranking_caption').textContent = 'Top 5 de ' + nombre_juego_query + ', ' + nivel + ', ' + categoria + ', con tu posición resaltada';
    return dialogo;
}

/**
 * Enlaza los eventos del diálogo (sin atributos inline: la CSP está en modo informe y se quiere poder enforzar).
 * @param {HTMLDialogElement} dialogo Diálogo construido.
 * @returns {void}
 */
function enlazar_dialogo_final(dialogo) {
    // No se cierra con Esc (ni con el «cancel» del navegador): solo con «Jugar de nuevo» o «Volver al portal».
    // (Se frena también la tecla, porque Chrome deja cerrar a la segunda pulsación aunque se cancele el «cancel».)
    dialogo.addEventListener('cancel', function (evento) { evento.preventDefault(); });
    dialogo.addEventListener('keydown', function (evento) { if (evento.key === 'Escape') { evento.preventDefault(); } });
    dialogo.querySelector('#btn_jugar_de_nuevo').addEventListener('click', function () { window.location.reload(); });
    // Adelantar las estrellas: un toque en cualquier sitio, Enter o Espacio (salvo sobre un botón).
    function adelantar(evento) {
        if (dialogo.getAttribute('data-paso') !== 'celebra' || evento.target.closest('button')) { return; }
        if (evento.type === 'keydown' && evento.key !== 'Enter' && evento.key !== ' ') { return; }
        evento.preventDefault();
        ir_a_paso('guarda');
    }
    dialogo.addEventListener('click', adelantar);
    dialogo.addEventListener('keydown', adelantar);
    dialogo.querySelector('#btn_avatar_anterior').addEventListener('click', function () { seleccionar_avatar((avatar_seleccionado + TOTAL_AVATARES - 2) % TOTAL_AVATARES + 1); });
    dialogo.querySelector('#btn_avatar_siguiente').addEventListener('click', function () { seleccionar_avatar(avatar_seleccionado % TOTAL_AVATARES + 1); });
    dialogo.querySelector('#btn_ver_avatares').addEventListener('click', function () { mostrar_avatares(this.getAttribute('aria-expanded') !== 'true'); });
    dialogo.querySelector('#btn_no_soy_yo').addEventListener('click', function () {
        try { localStorage.removeItem(CLAVE_INVITADO); } catch (e) { /* sin localStorage */ }
        rellenar_invitado(null);
        dialogo.querySelector('#nombre_jugador').focus();
    });
    dialogo.querySelector('#form_guardar_resultado').addEventListener('submit', function (evento) {
        evento.preventDefault();
        guardar_resultado_base_datos();
    });
    dialogo.querySelector('#nombre_jugador').addEventListener('input', function () { validar_guardar_resultado('nombre_jugador'); });
    dialogo.querySelector('#grado_jugador').addEventListener('change', function () { validar_guardar_resultado('grado_jugador'); });
    dialogo.querySelector('#div_avatar').addEventListener('click', function (evento) {
        var avatar = evento.target.closest ? evento.target.closest('.avatar_container') : null;
        if (avatar && avatar.getAttribute('aria-disabled') !== 'true') { seleccionar_avatar(avatar.id.replace('avatar_', '')); mostrar_avatares(false); }
    });
    // Teclado en el radiogroup de avatares: flechas mueven y seleccionan; Inicio/Fin saltan; Espacio/Enter eligen.
    dialogo.querySelector('#div_avatar').addEventListener('keydown', function (evento) {
        var avatar = evento.target.closest ? evento.target.closest('.avatar_container') : null;
        if (!avatar || avatar.getAttribute('aria-disabled') === 'true') { return; }
        var numero = Number(avatar.id.replace('avatar_', ''));
        var destino = null;
        if (evento.key === 'ArrowRight' || evento.key === 'ArrowDown') { destino = numero % TOTAL_AVATARES + 1; }
        else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowUp') { destino = (numero + TOTAL_AVATARES - 2) % TOTAL_AVATARES + 1; }
        else if (evento.key === 'Home') { destino = 1; }
        else if (evento.key === 'End') { destino = TOTAL_AVATARES; }
        else if (evento.key === 'Enter' || evento.key === ' ' || evento.key === 'Spacebar') { destino = numero; }
        if (destino === null) { return; }
        evento.preventDefault();
        seleccionar_avatar(destino);
        if (destino === numero && evento.key !== 'Home' && evento.key !== 'End') { mostrar_avatares(false); return; }
        var elegido = document.getElementById('avatar_' + destino);
        if (elegido) { elegido.focus(); }
    });
    // Se limpia al cerrar (solo por código: cerrar_modal_guardar_resultado) y el foco vuelve a un elemento visible.
    dialogo.addEventListener('close', function () {
        clearTimeout(temporizador_celebra);
        limpiar_modal_guardar(dialogo);
        devolver_foco_tras_dialogo();
    });
}

/**
 * Abre el diálogo para guardar el resultado de la partida y carga el Top 5.
 * @param {string} nombre_juego Nombre del juego (p. ej. 'Ahorcado').
 * @param {(number|string)} preguntas_correctas Puntaje obtenido.
 * @param {number} contador_juego Duración en segundos.
 * @param {string} nivel Nivel del juego.
 * @param {string} categoria Categoría del juego.
 * @param {number} [logro] Parte del objetivo conseguida, de 0 a 1: decide las estrellas. Sin él no se muestran.
 * @returns {void}
 */
function guardar_resultado(nombre_juego, preguntas_correctas, contador_juego, nivel, categoria, logro) {

    nombre_juego_query = nombre_juego;
    preguntas_correctas_query = preguntas_correctas;
    tiempo_query = contador_juego;
    nivel_query = nivel;
    categoria_query = categoria;
    logro_query = typeof logro === 'number' && isFinite(logro) ? Math.max(0, Math.min(1, logro)) : null;
    resultado_guardado = null;
    con_sesion_query = false;

    // Evita dos diálogos con el mismo id si se abre otra vez antes de cerrar el anterior (el foco original se conserva).
    var anterior = document.getElementById('modal_guardar_resultado');
    var previo = elemento_previo_al_dialogo;
    if (anterior) {
        limpiar_modal_guardar(anterior);
    } else {
        previo = document.activeElement;
    }
    elemento_previo_al_dialogo = previo;

    var dialogo = construir_dialogo_final(nivel, categoria);
    enlazar_dialogo_final(dialogo);
    document.body.appendChild(dialogo);

    dialogo.showModal();
    ir_a_paso('celebra');
    if (logro_query === null || logro_query >= 0.6) { lanzar_confeti(dialogo); }
    if (window.LabArte) {   // después del primer pintado: hasta entonces se ve el color de reserva
        setTimeout(function () { window.LabArte.vestir(dialogo, document.body.getAttribute('data-world') || 'desierto', function () { return dialogo.isConnected; }); }, 30);
    }

    // Estado inicial de invitado (avatar 1 elegido: así hay una parada de tabulación y el POST nunca va sin avatar);
    // si hay sesión, verificar_usuario_logueado() lo sustituye en cuanto se confirma.
    rellenar_invitado(invitado_recordado());
    estado_guardado('espera', '');

    ExploraApi.sesionLista.done(function () {
        if (!dialogo.isConnected) { return; }
        con_sesion_query = verificar_usuario_logueado();
        if (con_sesion_query) {
            mostrar_ficha(true, 'Tu resultado');
            guardar_resultado_base_datos(); // al terminar pide el Top 5
        } else {
            consultar_ranking();
        }
    });
}

/**
 * Cierra el diálogo de guardado POR CÓDIGO (el jugador no puede: no hay «Cerrar» ni vale Esc).
 * La limpieza (quitarlo del DOM y devolver el foco) la hace su evento «close».
 * @returns {void}
 */
function cerrar_modal_guardar_resultado() {
    var dialogo = document.getElementById('modal_guardar_resultado');
    if (!dialogo) {
        return;
    }
    if (typeof dialogo.close === 'function' && dialogo.open) {
        dialogo.close();
    } else {
        limpiar_modal_guardar(dialogo);
        devolver_foco_tras_dialogo();
    }
}

/**
 * Marca como seleccionado el avatar indicado (si existe en el diálogo).
 * @param {(number|string)} id Número de avatar (1..35).
 * @returns {void}
 */
function seleccionar_avatar(id) {
    var avatar_seleccionado_html = document.getElementById('avatar_' + id);
    if (!avatar_seleccionado_html) {
        return;
    }
    var anteriores = document.querySelectorAll('.avatar_container.active');
    for (var i = 0; i < anteriores.length; i++) {
        anteriores[i].classList.remove('active');
        anteriores[i].setAttribute('aria-checked', 'false');
        anteriores[i].setAttribute('tabindex', '-1');
    }
    avatar_seleccionado_html.classList.add('active');
    avatar_seleccionado_html.setAttribute('aria-checked', 'true');
    // Roving tabindex: solo el elegido entra en el orden de tabulación (con sesión, bloquear_avatares lo anula).
    if (avatar_seleccionado_html.getAttribute('aria-disabled') !== 'true') {
        avatar_seleccionado_html.setAttribute('tabindex', '0');
    }
    avatar_seleccionado = Number(id);
    var grande = document.getElementById('avatar_grande');
    if (grande) { grande.src = '../../images/avatars/' + avatar_seleccionado + '.png'; }
}

/**
 * Restaura el botón «Guardar» a su estado inicial (habilitado y con su texto).
 * @returns {void}
 */
function restaurar_boton_guardar() {
    var boton = document.getElementById('btnGuardar');
    if (boton) {
        boton.disabled = false;
        boton.textContent = 'Guardar';
    }
}

/**
 * Marca o desmarca un campo del formulario como inválido (clase + aria-invalid).
 * @param {string} id Id del campo (sin #).
 * @param {boolean} invalido true para marcarlo.
 * @returns {void}
 */
function marcar_campo(id, invalido) {
    var campo = document.getElementById(id);
    if (!campo) { return; }
    campo.classList.toggle('is-invalid', invalido);
    if (invalido) { campo.setAttribute('aria-invalid', 'true'); } else { campo.removeAttribute('aria-invalid'); }
}

/**
 * Valida el formulario y envía el resultado a POST /api/v1/resultados.
 * Con sesión iniciada solo se envían los datos de la partida; los invitados
 * envían además nombre, grado y avatar.
 * @returns {void}
 */
function guardar_resultado_base_datos() {

    var dialogo = document.getElementById('modal_guardar_resultado');
    marcar_campo('nombre_jugador', false);
    marcar_campo('grado_jugador', false);

    var nombre_jugador = document.getElementById('nombre_jugador').value.trim();
    var grado_jugador = document.getElementById('grado_jugador').value;

    document.getElementById('aviso_guardar').hidden = true;

    var datos = {
        juego: nombre_juego_query,
        nivel: nivel_query,
        categoria: categoria_query,
        puntaje: Number(preguntas_correctas_query),
        tiempo: Number(tiempo_query)
    };

    // Con sesión, nombre, grado y avatar los pone el servidor: ni se validan ni se envían.
    if (!con_sesion_query) {
        if (nombre_jugador == '') {
            marcar_campo('nombre_jugador', true);
            avisar_jugador('Escribe tu nombre para guardar el resultado.', 'warning');
            document.getElementById('nombre_jugador').focus();
            return;
        }
        if (grado_jugador == '') {
            marcar_campo('grado_jugador', true);
            avisar_jugador('Selecciona tu grado para guardar el resultado.', 'warning');
            document.getElementById('grado_jugador').focus();
            return;
        }
        datos.nombre = nombre_jugador;
        datos.grado = grado_jugador;
        datos.avatar = (ExploraApi.avatarValido(avatar_seleccionado) || 1) + '.png';
    }

    document.getElementById('btnGuardar').disabled = true;
    document.getElementById('btnGuardar').textContent = 'Guardando...';
    estado_guardado('guardando', 'Guardando tu resultado…');

    ExploraApi.peticion('POST', 'resultados', datos)
        .done(function () {
            if (datos.nombre) {
                try { localStorage.setItem(CLAVE_INVITADO, JSON.stringify({ nombre: nombre_jugador, grado: grado_jugador, avatar: parseInt(datos.avatar, 10) })); } catch (e) { /* sin localStorage: no se recuerda */ }
            }
            if (!dialogo.isConnected) { return; } // se cerró mientras se enviaba: ya está guardado
            resultado_guardado = { jugador: nombre_jugador, puntaje: datos.puntaje, tiempo: datos.tiempo };
            document.getElementById('btnGuardar').textContent = 'Guardado';
            estado_guardado('ok', '¡Resultado guardado!');
            mostrar_ficha(true, '¡Bien hecho!');
            // Ya no queda nada por guardar: ahora el botón principal es jugar otra vez.
            document.getElementById('btn_jugar_de_nuevo').classList.remove('ev-btn--secondary');
            var cuerpo = document.getElementById('ranking_container');
            cuerpo.textContent = '';
            cuerpo.appendChild(fila_de_mensaje('Cargando el Top 5…'));
            if (dialogo.getAttribute('data-paso') === 'guarda') { document.getElementById('guarda_titulo').focus({ preventScroll: true }); }
            consultar_ranking();
        })
        .fail(function (xhr) {
            if (!dialogo.isConnected) { return; }
            restaurar_boton_guardar();
            estado_guardado('error', 'No pudimos guardar tu resultado.');
            var campos = xhr && xhr.status === 422 && xhr.responseJSON ? xhr.responseJSON.campos : null;
            if (con_sesion_query) {
                consultar_ranking(); // el Top 5 se ve aunque falle el guardado
                if (Array.isArray(campos) && campos.indexOf('nombre') !== -1) {
                    // El servidor pide el nombre: la sesión caducó durante la partida. Se sigue como invitado.
                    con_sesion_query = false;
                    document.getElementById('nombre_jugador').disabled = false;
                    document.getElementById('grado_jugador').disabled = false;
                    mostrar_ficha(false, '¿Quién jugó?');
                    estado_guardado('espera', '');
                    avisar_jugador('Tu sesión se cerró. Revisa tus datos y pulsa Guardar.', 'warning');
                    return;
                }
            } else if (Array.isArray(campos)) {
                if (campos.indexOf('nombre') !== -1) { marcar_campo('nombre_jugador', true); }
                if (campos.indexOf('grado') !== -1) { marcar_campo('grado_jugador', true); }
            }
            avisar_jugador(ExploraApi.mensajeError(xhr, 'No se pudo guardar el resultado.'), 'error');
        });
}

/**
 * Desactiva la selección de avatar (usuario con sesión o resultado ya guardado).
 * @returns {void}
 */
function bloquear_avatares() {
    var contenedor = document.getElementById('div_avatar');
    if (contenedor) {
        contenedor.setAttribute('aria-disabled', 'true');
        contenedor.classList.add('is-locked');
    }
    // Sin nada que elegir: fuera las flechas, «Ver todos» y «No soy yo».
    ['btn_avatar_anterior', 'btn_avatar_siguiente', 'btn_ver_avatares', 'btn_no_soy_yo'].forEach(function (id) {
        var boton = document.getElementById(id);
        if (boton) { boton.hidden = true; }
    });
    var avatares = document.querySelectorAll('#div_avatar .avatar_container');
    for (var i = 0; i < avatares.length; i++) {
        avatares[i].setAttribute('tabindex', '-1');
        avatares[i].setAttribute('aria-disabled', 'true');
    }
}

/**
 * Pide el Top 5 de la combinación juego/nivel/categoría actual y lo pinta.
 * Si falla, muestra un aviso de texto en la tabla.
 * @returns {void}
 */
function consultar_ranking() {
    ExploraApi.peticion('GET', 'ranking', {
        juego: nombre_juego_query,
        nivel: nivel_query,
        categoria: categoria_query
    })
        .done(function (filas) {
            mapear_ranking(filas);
        })
        .fail(function () {
            var cuerpo = document.getElementById('ranking_container');
            if (cuerpo) {
                cuerpo.textContent = '';
                cuerpo.appendChild(fila_de_mensaje('No se pudo cargar el ranking.'));
            }
        });
}

/**
 * Fila de la tabla con un mensaje que ocupa todas las columnas (vacío o error).
 * @param {string} texto Mensaje.
 * @returns {HTMLTableRowElement}
 */
function fila_de_mensaje(texto) {
    var fila = crear_elemento('tr');
    var celda = crear_elemento('td', 'jv-mini__vacio', texto);
    celda.colSpan = 4;
    fila.appendChild(celda);
    return fila;
}

/**
 * Indica si una fila del ranking es la del resultado que este jugador acaba de guardar.
 * @param {Object} fila Fila de GET /api/v1/ranking.
 * @returns {boolean}
 */
function es_mi_fila(fila) {
    if (!resultado_guardado) { return false; }
    return String(fila.jugador || '').trim().toLowerCase() === String(resultado_guardado.jugador).trim().toLowerCase()
        && Number(fila.puntaje) === Number(resultado_guardado.puntaje)
        && Number(fila.tiempo) === Number(resultado_guardado.tiempo);
}

/**
 * Pinta las filas del Top 5. NINGÚN dato se inserta como HTML: jugador, grado
 * y avatar los escriben usuarios o invitados y se muestran como texto literal.
 * @param {Array<{jugador: string, avatar: string, grado: (string|number), puntaje: (number|string), tiempo: (number|string)}>} filas
 *        Respuesta de GET /api/v1/ranking.
 * @returns {void}
 */
function mapear_ranking(filas) {
    var cuerpo = document.getElementById('ranking_container');
    if (!cuerpo) {
        return; // El diálogo ya se cerró cuando llegó la respuesta.
    }
    cuerpo.textContent = '';
    if (!Array.isArray(filas)) {
        return;
    }
    if (filas.length === 0) {
        cuerpo.appendChild(fila_de_mensaje('Aún no hay resultados. ¡Sé el primero!'));
        return;
    }

    var puesto_propio = 0;
    var marcada = false; // solo una fila (la primera coincidente) se marca como «tú»
    for (var i = 0; i < filas.length; i++) {
        var fila = filas[i] || {};
        var mia = !marcada && es_mi_fila(fila);
        marcada = marcada || mia;

        var tr = crear_elemento('tr', 'ev-ranking__row ranking_item' + (mia ? ' is-me' : ''));
        tr.setAttribute('data-pos', String(i + 1));
        if (mia) { tr.setAttribute('aria-current', 'true'); }

        // Puesto
        var celda_puesto = crear_elemento('td');
        var puesto = crear_elemento('span', 'ev-ranking__pos');
        puesto.appendChild(crear_elemento('span', 'ev-sr-only', 'Puesto '));
        puesto.appendChild(document.createTextNode(String(i + 1)));
        celda_puesto.appendChild(puesto);

        // Jugador: avatar + nombre acortado (primer nombre + segundo nombre/apellido) + grado
        var nombre = String(fila.jugador || '').trim().split(/\s+/);
        var nombre_ranking = nombre[0];
        if (nombre.length == 2) {
            nombre_ranking += " " + nombre[1];
        } else if (nombre.length == 3 || nombre.length == 4) {
            nombre_ranking += " " + nombre[2];
        }
        var numero_avatar = ExploraApi.avatarValido(fila.avatar) || 1;
        var celda_jugador = crear_elemento('td');
        var jugador = crear_elemento('div', 'ev-ranking__player');
        var marco_avatar = crear_elemento('span', 'ev-avatar ev-avatar--sm');
        var imagen = crear_elemento('img');
        imagen.src = '../../images/avatars/' + numero_avatar + '.png';
        imagen.alt = '';
        imagen.width = 32;
        imagen.height = 32;
        marco_avatar.appendChild(imagen);
        var datos_jugador = crear_elemento('span', 'jv-mini__nombre');
        datos_jugador.appendChild(document.createTextNode(nombre_ranking));
        if (mia) { datos_jugador.appendChild(crear_elemento('span', 'ev-sr-only', ' (tu resultado)')); }
        datos_jugador.appendChild(crear_elemento('small', 'jv-mini__grado', String(fila.grado == null ? '' : fila.grado) + '° Grado'));
        jugador.appendChild(marco_avatar);
        jugador.appendChild(datos_jugador);
        celda_jugador.appendChild(jugador);

        // Puntaje y tiempo
        var puntaje = Number(fila.puntaje);
        var celda_puntaje = crear_elemento('td', 'ev-ranking__num', isFinite(puntaje) ? puntaje.toLocaleString('es-CO') : String(fila.puntaje == null ? '' : fila.puntaje));
        var celda_tiempo = crear_elemento('td', 'ev-ranking__num', formatear_tiempo(fila.tiempo));

        tr.appendChild(celda_puesto);
        tr.appendChild(celda_jugador);
        tr.appendChild(celda_puntaje);
        tr.appendChild(celda_tiempo);
        cuerpo.appendChild(tr);
        if (mia) { puesto_propio = i + 1; }
    }
    decir_puesto(puesto_propio);
}

/**
 * Tras guardar, dice en qué puesto quedó el jugador (o que esta vez no entró en el Top 5).
 * @param {number} puesto 1..5, o 0 si no está en la lista.
 * @returns {void}
 */
function decir_puesto(puesto) {
    var linea = document.getElementById('final_puesto');
    if (!linea || !resultado_guardado) { return; }
    linea.textContent = puesto === 1 ? '¡Eres el número 1!' : puesto ? '¡Quedaste en el puesto ' + puesto + '!' : 'Esta vez no entraste en el Top 5. ¡Inténtalo de nuevo!';
    linea.hidden = false;
}

/**
 * Quita la marca de error de un campo al corregirlo.
 * @param {string} id Id del campo (sin #).
 * @returns {void}
 */
function validar_guardar_resultado(id){
    marcar_campo(id, false);
}

/**
 * Cambia el mensaje de espera SOLO si el estado de guardado sigue en espera: verificar_usuario_logueado() corre 500 ms
 * después de abrir y no debe pisar un «Guardando…», un «Guardado» o un error (con su «Reintentar») de una persona rápida.
 * @param {string} texto Mensaje de espera.
 * @returns {void}
 */
function mensaje_en_espera(texto) {
    var caja = document.getElementById('save-state');
    if (caja && caja.getAttribute('data-estado') === 'espera') {
        estado_guardado('espera', texto);
    }
}

/**
 * Prepara el diálogo según haya o no sesión iniciada (caché en localStorage,
 * sincronizada con el servidor por ExploraApi). El servidor decide la
 * identidad real al guardar; aquí solo se rellena el formulario.
 * @returns {boolean} true si hay sesión.
 */
function verificar_usuario_logueado(){
    if (!document.getElementById('modal_guardar_resultado')) {
        return false; // el diálogo se cerró durante la espera
    }
    var usuario = null;
    try {
        usuario = localStorage.getItem('usuario');
    } catch (e) { /* sin localStorage: se trata como invitado */ }

    if(usuario){
        var nombre = document.getElementById('nombre_jugador');
        var grado = document.getElementById('grado_jugador');
        nombre.value = localStorage.getItem('nombre') || '';
        nombre.disabled = true;
        grado.value = localStorage.getItem('grado') || '';
        grado.disabled = true;
        bloquear_avatares();
        seleccionar_avatar(ExploraApi.avatarValido(localStorage.getItem('avatar')) || 1);
        mensaje_en_espera('Tu resultado se guardará con tu cuenta.');
    }
    // Invitado: no se toca nada, que pudo haber empezado ya a escribir o a elegir su avatar.
    return !!usuario;
}
