/**
 * Avisos y confirmaciones del panel (sustituye a SweetAlert 1).
 *
 *   EvAviso.aviso(titulo, texto, tipo)  // toast no bloqueante; tipo: success | error | warning | info (por omisión info)
 *   EvAviso.confirmar({...})            // diálogo modal accesible → Promise<boolean>
 *   evEscapar(valor)                    // escapa texto para insertarlo en una plantilla HTML (innerHTML)
 *
 * Opciones de confirmar():
 *   titulo, texto      Textos (siempre texto plano: se insertan con textContent, nunca como HTML).
 *   confirmar          Etiqueta del botón de acción (por omisión «Aceptar»).
 *   cancelar           Etiqueta del botón de cancelar (por omisión «Cancelar»).
 *   peligro            true → botón en tono de peligro y el foco inicial va a «Cancelar».
 *   escribir           Texto que la persona debe teclear igual para habilitar la acción (borrados importantes).
 *
 * Accesibilidad: el diálogo usa <dialog>.showModal() (foco atrapado, Esc cancela, el foco vuelve al elemento que lo abrió);
 * los toasts viven en una región aria-live. Los avisos de éxito e información se cierran solos; los de advertencia
 * duran más y los de error se quedan hasta que se cierran. Respeta prefers-reduced-motion (solo en el CSS).
 */
(function (global) {
    'use strict';

    var DURACION = { success: 5000, info: 5000, warning: 9000, error: 0 };
    var ICONOS = { success: '#i-check-circle', info: '#i-info', warning: '#i-info', error: '#i-x-circle' };
    var zona = null;

    /** Escapa &, <, >, comillas y apóstrofo para insertar texto en HTML o en atributos entre comillas. */
    function escapar(valor) {
        return String(valor === null || valor === undefined ? '' : valor)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function crearElemento(etiqueta, clase, texto) {
        var el = document.createElement(etiqueta);
        if (clase) {
            el.className = clase;
        }
        if (texto !== undefined && texto !== null) {
            el.textContent = texto;
        }
        return el;
    }

    function zonaToasts() {
        if (zona && document.body.contains(zona)) {
            return zona;
        }
        zona = crearElemento('div', 'ev-toasts');
        zona.setAttribute('role', 'region');
        zona.setAttribute('aria-label', 'Avisos');
        document.body.appendChild(zona);
        return zona;
    }

    /**
     * Muestra un aviso no bloqueante.
     *
     * @param {string} titulo
     * @param {string=} texto
     * @param {string=} tipo success | error | warning | info
     * @returns {HTMLElement}
     */
    function aviso(titulo, texto, tipo) {
        tipo = Object.prototype.hasOwnProperty.call(DURACION, tipo) ? tipo : 'info';

        var toast = crearElemento('div', 'ev-toast ev-toast--' + tipo);
        // Los errores y advertencias interrumpen al lector de pantalla; el resto se anuncia con calma.
        toast.setAttribute('role', tipo === 'error' || tipo === 'warning' ? 'alert' : 'status');

        var icono = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        icono.setAttribute('class', 'ev-toast__icono');
        icono.setAttribute('aria-hidden', 'true');
        icono.setAttribute('focusable', 'false');
        var uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        uso.setAttribute('href', ICONOS[tipo]);
        icono.appendChild(uso);

        var cuerpo = crearElemento('div', 'ev-toast__cuerpo');
        cuerpo.appendChild(crearElemento('strong', 'ev-toast__titulo', titulo));
        if (texto) {
            cuerpo.appendChild(crearElemento('span', 'ev-toast__texto', texto));
        }

        var cerrar = crearElemento('button', 'ev-toast__cerrar', '×');
        cerrar.type = 'button';
        cerrar.setAttribute('aria-label', 'Cerrar aviso');

        toast.appendChild(icono);
        toast.appendChild(cuerpo);
        toast.appendChild(cerrar);

        var temporizador = null;
        function quitar() {
            clearTimeout(temporizador);
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }
        cerrar.addEventListener('click', quitar);
        // Mientras el puntero o el foco están encima, el aviso no desaparece.
        function armar() {
            clearTimeout(temporizador);
            if (DURACION[tipo] > 0) {
                temporizador = setTimeout(quitar, DURACION[tipo]);
            }
        }
        toast.addEventListener('mouseenter', function () { clearTimeout(temporizador); });
        toast.addEventListener('mouseleave', armar);
        toast.addEventListener('focusin', function () { clearTimeout(temporizador); });
        toast.addEventListener('focusout', armar);

        zonaToasts().appendChild(toast);
        armar();
        return toast;
    }

    /**
     * Diálogo de confirmación.
     *
     * @param {Object} opciones Ver la cabecera del archivo.
     * @returns {Promise<boolean>} true si la persona confirma; false si cancela, pulsa Esc o hace clic fuera.
     */
    function confirmar(opciones) {
        opciones = opciones || {};

        if (typeof HTMLDialogElement !== 'function') {
            // Navegador sin <dialog>: confirmación nativa (sin la escritura de refuerzo).
            return Promise.resolve(global.confirm((opciones.titulo || '') + '\n' + (opciones.texto || '')));
        }

        return new Promise(function (resolver) {
            var dialogo = crearElemento('dialog', 'ev-dialogo' + (opciones.peligro ? ' ev-dialogo--peligro' : ''));
            var id = 'ev-dialogo-' + Date.now();
            dialogo.setAttribute('aria-labelledby', id + '-titulo');
            dialogo.setAttribute('aria-describedby', id + '-texto');

            var titulo = crearElemento('h2', 'ev-dialogo__titulo', opciones.titulo || '¿Está seguro?');
            titulo.id = id + '-titulo';
            var texto = crearElemento('p', 'ev-dialogo__texto', opciones.texto || '');
            texto.id = id + '-texto';
            dialogo.appendChild(titulo);
            dialogo.appendChild(texto);

            var campo = null;
            var requerido = opciones.escribir ? String(opciones.escribir).trim() : '';
            if (requerido !== '') {
                var etiqueta = crearElemento('label', 'ev-dialogo__etiqueta');
                etiqueta.htmlFor = id + '-campo';
                etiqueta.appendChild(document.createTextNode('Para confirmar, escribe '));
                etiqueta.appendChild(crearElemento('strong', '', requerido));
                campo = crearElemento('input', 'form-control ev-dialogo__campo');
                campo.type = 'text';
                campo.id = id + '-campo';
                campo.autocomplete = 'off';
                campo.setAttribute('spellcheck', 'false');
                dialogo.appendChild(etiqueta);
                dialogo.appendChild(campo);
            }

            var acciones = crearElemento('div', 'ev-dialogo__acciones');
            var botonCancelar = crearElemento('button', 'btn ev-dialogo__cancelar', opciones.cancelar || 'Cancelar');
            botonCancelar.type = 'button';
            var botonConfirmar = crearElemento('button', 'btn ev-dialogo__confirmar', opciones.confirmar || 'Aceptar');
            botonConfirmar.type = 'button';
            acciones.appendChild(botonCancelar);
            acciones.appendChild(botonConfirmar);
            dialogo.appendChild(acciones);

            function coincide() {
                return !campo || campo.value.trim().toLowerCase() === requerido.toLowerCase();
            }
            function actualizar() {
                botonConfirmar.disabled = !coincide();
            }
            if (campo) {
                campo.addEventListener('input', actualizar);
                campo.addEventListener('keydown', function (evento) {
                    if (evento.key === 'Enter') {
                        evento.preventDefault();
                        if (coincide()) {
                            dialogo.close('confirmar');
                        }
                    }
                });
            }
            actualizar();

            botonCancelar.addEventListener('click', function () { dialogo.close('cancelar'); });
            botonConfirmar.addEventListener('click', function () {
                if (coincide()) {
                    dialogo.close('confirmar');
                }
            });
            // Clic en el fondo (fuera de la caja) = cancelar.
            dialogo.addEventListener('click', function (evento) {
                if (evento.target === dialogo) {
                    dialogo.close('cancelar');
                }
            });
            dialogo.addEventListener('close', function () {
                var confirmado = dialogo.returnValue === 'confirmar';
                if (dialogo.parentNode) {
                    dialogo.parentNode.removeChild(dialogo);
                }
                resolver(confirmado);
            });

            document.body.appendChild(dialogo);
            dialogo.showModal();
            // Foco inicial: el campo de escritura si lo hay; en acciones de peligro, «Cancelar»; si no, el botón de acción.
            (campo || (opciones.peligro ? botonCancelar : botonConfirmar)).focus();
        });
    }

    global.EvAviso = { aviso: aviso, confirmar: confirmar, escapar: escapar };
    global.evEscapar = escapar;
})(window);
