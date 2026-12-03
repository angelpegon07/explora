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
 * jugador en el Top 5 lleva aria-current="true". No hay estrellas: el proyecto no define una regla de estrellas.
 * =============================================================================
 */

/** Datos de la partida en curso (los fija guardar_resultado). */
var nombre_juego_query = '';
var preguntas_correctas_query = '';
var tiempo_query = '';
var nivel_query = '';
var categoria_query = '';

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
    caja.appendChild(crear_elemento('span', '', texto));
    if (tipo === 'error') {
        var reintentar = crear_elemento('button', 'ev-btn ev-btn--sm ev-btn--danger', 'Reintentar');
        reintentar.type = 'button';
        reintentar.id = 'btn_reintentar';
        reintentar.addEventListener('click', guardar_resultado_base_datos);
        caja.appendChild(reintentar);
    }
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
    var opciones_grado = '<option value="">Selecciona tu grado</option>';
    for (var g = 1; g <= 11; g++) {
        opciones_grado += '<option value="' + g + '">' + g + '° Grado</option>';
    }
    var avatares = '';
    for (var i = 1; i <= TOTAL_AVATARES; i++) {
        avatares += '<div class="avatar_container" id="avatar_' + i + '" role="radio" aria-checked="false" tabindex="-1" aria-label="Avatar ' + i + '">' +
            '<img src="../../images/avatars/' + i + '.png" alt="" width="64" height="64" loading="lazy"></div>';
    }

    dialogo.innerHTML =
        '<div class="ev-dialog__header">' +
            '<h2 class="ev-dialog__title" id="modal_guardar_resultado_titulo" tabindex="-1">¡Partida terminada!</h2>' +
            '<button type="button" class="ev-btn ev-btn--ghost ev-btn--icon" id="btn_cerrar_resultado" aria-label="Cerrar">' +
                '<svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-close"/></svg></button>' +
        '</div>' +
        '<div class="ev-dialog__body" id="cuerpo_guardar_resultado">' +
            '<p class="jv-final__msg" id="final_descripcion">Guarda tu resultado para aparecer en el Top 5.</p>' +
            '<dl class="jv-final__stats">' +
                '<div><dt>Puntaje</dt><dd class="ev-num" id="final_puntaje"></dd></div>' +
                '<div><dt>Tiempo</dt><dd class="ev-num" id="final_tiempo"></dd></div>' +
                '<div><dt>Nivel</dt><dd id="final_nivel"></dd></div>' +
            '</dl>' +
            '<div class="jv-save" id="save-state" role="status" aria-live="polite"></div>' +
            '<p class="jv-final__aviso" id="aviso_guardar" role="alert" hidden></p>' +
            '<form class="jv-final__form" id="form_guardar_resultado" novalidate>' +
                '<div class="jv-final__campos">' +
                    '<div class="ev-field"><label class="ev-label" for="nombre_jugador">Tu nombre</label>' +
                        '<input class="ev-input" type="text" id="nombre_jugador" name="nombre" placeholder="Nombre" autocomplete="given-name"></div>' +
                    '<div class="ev-field"><label class="ev-label" for="grado_jugador">Grado</label>' +
                        '<div class="ev-select"><select id="grado_jugador" name="grado">' + opciones_grado + '</select></div></div>' +
                '</div>' +
                '<p class="ev-label" id="avatar_etiqueta">Elige tu avatar</p>' +
                '<div id="div_avatar" role="radiogroup" aria-labelledby="avatar_etiqueta">' + avatares + '</div>' +
                '<button type="submit" class="ev-btn jv-final__guardar" id="btnGuardar">Guardar</button>' +
            '</form>' +
            '<h3 class="jv-final__h" id="ranking_titulo"></h3>' +
            '<table class="ev-ranking jv-mini">' +
                '<caption class="ev-sr-only" id="ranking_caption"></caption>' +
                '<thead><tr><th scope="col"><span class="ev-sr-only">Puesto</span></th><th scope="col">Jugador</th>' +
                    '<th scope="col" class="ev-ranking__num">Puntaje</th><th scope="col" class="ev-ranking__num">Tiempo</th></tr></thead>' +
                '<tbody id="ranking_container"></tbody>' +
            '</table>' +
        '</div>' +
        '<div class="ev-dialog__footer">' +
            '<a class="ev-btn ev-btn--secondary" id="btn_volver_portal" href="/juegos">Volver al portal</a>' +
            '<button type="button" class="ev-btn" id="btn_jugar_de_nuevo">Jugar de nuevo</button>' +
        '</div>';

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
    dialogo.querySelector('#btn_cerrar_resultado').addEventListener('click', cerrar_modal_guardar_resultado);
    dialogo.querySelector('#btn_jugar_de_nuevo').addEventListener('click', function () { window.location.reload(); });
    dialogo.querySelector('#form_guardar_resultado').addEventListener('submit', function (evento) {
        evento.preventDefault();
        guardar_resultado_base_datos();
    });
    dialogo.querySelector('#nombre_jugador').addEventListener('input', function () { validar_guardar_resultado('nombre_jugador'); });
    dialogo.querySelector('#grado_jugador').addEventListener('change', function () { validar_guardar_resultado('grado_jugador'); });
    dialogo.querySelector('#div_avatar').addEventListener('click', function (evento) {
        var avatar = evento.target.closest ? evento.target.closest('.avatar_container') : null;
        if (avatar) { seleccionar_avatar(avatar.id.replace('avatar_', '')); }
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
        var elegido = document.getElementById('avatar_' + destino);
        if (elegido) { elegido.focus(); }
    });
    // Se limpia al cerrar sea cual sea la vía (botón, Esc o cierre por código) y el foco vuelve a un elemento visible.
    dialogo.addEventListener('close', function () {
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
 * @returns {void}
 */
function guardar_resultado(nombre_juego, preguntas_correctas, contador_juego, nivel, categoria) {

    nombre_juego_query = nombre_juego;
    preguntas_correctas_query = preguntas_correctas;
    tiempo_query = contador_juego;
    nivel_query = nivel;
    categoria_query = categoria;
    resultado_guardado = null;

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

    // El foco inicial va al título (no a un campo: en móvil abriría el teclado antes de leer nada).
    dialogo.showModal();
    dialogo.querySelector('#modal_guardar_resultado_titulo').focus({ preventScroll: true });

    // Estado inicial de invitado (avatar 1 elegido: así hay una parada de tabulación y el POST nunca va sin avatar);
    // si hay sesión, verificar_usuario_logueado() lo sustituye en cuanto se confirma.
    seleccionar_avatar(1);
    estado_guardado('espera', 'Escribe tu nombre, elige tu grado y tu avatar, y pulsa Guardar.');

    // El Top 5 se pide con el diálogo ya creado.
    consultar_ranking();

    setTimeout(function () {
        verificar_usuario_logueado();
    }, 500);
}

/**
 * Cierra el diálogo de guardado. La limpieza (quitarlo del DOM y devolver el foco) la hace su evento «close».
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

    marcar_campo('nombre_jugador', false);
    marcar_campo('grado_jugador', false);

    var nombre_jugador = document.getElementById('nombre_jugador').value.trim();
    var grado_jugador = document.getElementById('grado_jugador').value;

    var aviso = document.getElementById('aviso_guardar');
    if (aviso) { aviso.hidden = true; }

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

    document.getElementById('btnGuardar').disabled = true;
    document.getElementById('btnGuardar').textContent = 'Guardando...';
    estado_guardado('guardando', 'Guardando tu resultado…');

    // Se espera a la primera sincronización de sesión para saber si hay usuario.
    ExploraApi.sesionLista.done(function () {
        var datos = {
            juego: nombre_juego_query,
            nivel: nivel_query,
            categoria: categoria_query,
            puntaje: Number(preguntas_correctas_query),
            tiempo: Number(tiempo_query)
        };

        var con_sesion = false;
        try {
            con_sesion = !!localStorage.getItem('usuario');
        } catch (e) { /* localStorage inaccesible: se trata como invitado */ }

        if (!con_sesion) {
            var avatar = ExploraApi.avatarValido(avatar_seleccionado);
            if (!avatar) {
                restaurar_boton_guardar();
                estado_guardado('espera', 'Elige tu avatar y pulsa Guardar.');
                avisar_jugador('Selecciona un avatar válido.', 'warning');
                return;
            }
            datos.nombre = nombre_jugador;
            datos.grado = grado_jugador;
            datos.avatar = avatar + '.png';
        }

        ExploraApi.peticion('POST', 'resultados', datos)
            .done(function () {
                resultado_guardado = { jugador: nombre_jugador, puntaje: datos.puntaje, tiempo: datos.tiempo };
                var boton = document.getElementById('btnGuardar');
                if (boton) {
                    boton.disabled = true;
                    boton.textContent = 'Guardado';
                }
                estado_guardado('ok', '¡Resultado guardado!');

                document.getElementById('nombre_jugador').disabled = true;
                document.getElementById('grado_jugador').disabled = true;
                bloquear_avatares();

                setTimeout(function () {
                    consultar_ranking();
                }, 1000);
            })
            .fail(function (xhr) {
                restaurar_boton_guardar();
                estado_guardado('error', 'No pudimos guardar tu resultado.');
                var campos = xhr && xhr.status === 422 && xhr.responseJSON ? xhr.responseJSON.campos : null;
                if (Array.isArray(campos)) {
                    if (campos.indexOf('nombre') !== -1) { marcar_campo('nombre_jugador', true); }
                    if (campos.indexOf('grado') !== -1) { marcar_campo('grado_jugador', true); }
                }
                avisar_jugador(ExploraApi.mensajeError(xhr, 'No se pudo guardar el resultado.'), 'error');
            });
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
    }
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
 * @returns {void}
 */
function verificar_usuario_logueado(){
    if (!document.getElementById('modal_guardar_resultado')) {
        return; // el diálogo se cerró durante la espera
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
        mensaje_en_espera('Tu resultado se guardará con tu cuenta. Pulsa Guardar.');
    }else{
        seleccionar_avatar(1);
        mensaje_en_espera('Escribe tu nombre, elige tu grado y tu avatar, y pulsa Guardar.');
    }
}
