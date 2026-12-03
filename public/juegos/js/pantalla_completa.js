/**
 * pantalla_completa.js
 * =============================================================================
 * Aviso «Activa el modo pantalla completa» compartido por los 7 juegos.
 *
 * Antes era un SweetAlert; ahora es el <dialog id="dlg-fs"> del marco de los juegos
 * (resources/views/juegos/marco/dialogos.blade.php, maqueta docs/mockups/explora-vivo/juego.html).
 *
 * API GLOBAL QUE SE CONSERVA (la llaman los juegos al cargar):
 *     pantalla_completa(color_si, color_no, font_weight) -> Promise<true>
 * Los tres argumentos eran los colores de los botones y el grosor del texto del SweetAlert; el diálogo
 * nuevo usa los tokens del sistema, así que se IGNORAN (se aceptan para no tocar las llamadas de los juegos).
 * La promesa se cumple SIEMPRE con `true` cuando la persona responde (o de inmediato si no hay que preguntar),
 * y los juegos arrancan en su `.then(...)`. Antes, en un navegador sin Fullscreen API la promesa no se cumplía
 * nunca tras aceptar; ahora el juego arranca igual.
 *
 * CUÁNDO NO PREGUNTA (resuelve al instante): el navegador no tiene Fullscreen API (p. ej. iPhone), la página ya
 * está en pantalla completa, o la persona marcó «No volver a preguntar» (localStorage['ev-juego-fs-nopreguntar']='1').
 * No existía clave previa de este aviso en el proyecto (la de la portada, `ev-pv-welcome`, es de OTRO aviso y
 * silenciarla desde un juego ocultaría también la bienvenida de la portada), por eso la clave es nueva.
 *
 * `requestFullscreen` se llama DENTRO del clic de «¡Sí, vamos!» (gesto del usuario, si no el navegador lo rechaza).
 * Depende de window.EV (js/ev/ui.js) para abrir/cerrar con foco y animación; si faltara, usa el <dialog> nativo.
 * =============================================================================
 */

/** Clave de localStorage de «No volver a preguntar». */
var CLAVE_FS_NO_PREGUNTAR = 'ev-juego-fs-nopreguntar';

/** Resolvers de las llamadas pendientes (normalmente una: cada juego llama una vez). */
var pantalla_completa_pendientes = [];

/** Indica si los manejadores del diálogo ya se enlazaron (se hace una sola vez). */
var pantalla_completa_enlazada = false;

/**
 * Lectura/escritura segura de localStorage (puede lanzar en modo privado).
 * @param {string} clave Clave.
 * @param {string} [valor] Si se pasa, se guarda; si no, se lee.
 * @returns {string|null} El valor leído (o null).
 */
function pantalla_completa_almacen(clave, valor) {
    try {
        if (valor === undefined) {
            return window.localStorage.getItem(clave);
        }
        window.localStorage.setItem(clave, valor);
    } catch (e) { /* sin persistencia: se sigue preguntando */ }
    return null;
}

/**
 * Indica si la página ya está en pantalla completa.
 * @returns {boolean}
 */
function pantalla_completa_activa() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

/**
 * Pide la pantalla completa al navegador (debe llamarse dentro de un gesto del usuario). Nunca lanza.
 * @returns {void}
 */
function pantalla_completa_entrar() {
    var raiz = document.documentElement;
    try {
        var f = raiz.requestFullscreen || raiz.webkitRequestFullscreen || raiz.mozRequestFullScreen || raiz.msRequestFullscreen;
        var r = f && f.call(raiz);
        if (r && typeof r.catch === 'function') {
            r.catch(function () { /* el navegador lo rechazó: el juego sigue en ventana */ });
        }
    } catch (e) { /* sin soporte */ }
}

/**
 * Cumple todas las promesas pendientes (el juego puede arrancar).
 * @returns {void}
 */
function pantalla_completa_terminar() {
    var lista = pantalla_completa_pendientes.splice(0);
    for (var i = 0; i < lista.length; i++) {
        lista[i](true);
    }
}

/**
 * Cierra el diálogo con la animación del sistema (EV) o de forma nativa.
 * @param {HTMLDialogElement} dialogo Diálogo #dlg-fs.
 * @returns {void}
 */
function pantalla_completa_cerrar(dialogo) {
    if (window.EV && typeof window.EV.closeDialog === 'function') {
        window.EV.closeDialog(dialogo);
    } else if (typeof dialogo.close === 'function') {
        dialogo.close();
    }
}

/**
 * Enlaza una sola vez los botones del diálogo: «¡Sí, vamos!», «No, gracias» y el cierre por Esc.
 * @param {HTMLDialogElement} dialogo Diálogo #dlg-fs.
 * @returns {void}
 */
function pantalla_completa_enlazar(dialogo) {
    if (pantalla_completa_enlazada) {
        return;
    }
    pantalla_completa_enlazada = true;

    var casilla = document.getElementById('fs-nomore');
    /** Guarda «No volver a preguntar» si la casilla está marcada, sea cual sea la forma de cerrar. */
    var recordar = function () {
        if (casilla && casilla.checked) {
            pantalla_completa_almacen(CLAVE_FS_NO_PREGUNTAR, '1');
        }
    };

    document.getElementById('fs-yes').addEventListener('click', function () {
        recordar();
        pantalla_completa_entrar(); // dentro del gesto de clic
        pantalla_completa_cerrar(dialogo);
    });
    document.getElementById('fs-no').addEventListener('click', function () {
        recordar();
        pantalla_completa_cerrar(dialogo);
    });
    // «close» llega con cualquier cierre (botones o Esc): ahí se recuerda y arranca el juego.
    dialogo.addEventListener('close', function () {
        recordar();
        pantalla_completa_terminar();
    });
    // Sin ui.js, el Esc nativo ya cierra el <dialog>; con ui.js lo gestiona su manejador «cancel».
}

/**
 * Muestra el aviso de pantalla completa (si procede) y devuelve una promesa que se cumple al responder.
 * @param {string} [color_si] IGNORADO (color del botón de confirmar en el SweetAlert anterior).
 * @param {string} [color_no] IGNORADO (color del botón de cancelar en el SweetAlert anterior).
 * @param {string} [font_weight] IGNORADO (grosor del texto en el SweetAlert anterior).
 * @returns {Promise<boolean>} Se cumple con `true` cuando el juego puede arrancar.
 */
function pantalla_completa(color_si, color_no, font_weight) { // eslint-disable-line no-unused-vars
    return new Promise(function (resolve) {
        var raiz = document.documentElement;
        var capaz = !!(raiz.requestFullscreen || raiz.webkitRequestFullscreen || raiz.mozRequestFullScreen || raiz.msRequestFullscreen);
        var dialogo = document.getElementById('dlg-fs');

        if (!dialogo || !capaz || pantalla_completa_activa() || pantalla_completa_almacen(CLAVE_FS_NO_PREGUNTAR) === '1') {
            resolve(true);
            return;
        }

        pantalla_completa_pendientes.push(resolve);
        pantalla_completa_enlazar(dialogo);
        if (dialogo.open) {
            return; // ya está abierto por otra llamada: se espera a su cierre
        }
        if (window.EV && typeof window.EV.openDialog === 'function') {
            window.EV.openDialog(dialogo);
        } else if (typeof dialogo.showModal === 'function') {
            dialogo.showModal();
        } else {
            pantalla_completa_terminar(); // sin <dialog>: no se bloquea el juego
        }
    });
}
