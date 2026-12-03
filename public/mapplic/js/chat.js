/**
 * chat.js · Panel del chat de Explora vivo
 * =============================================================================
 * Controla el panel lateral #chat (resources/views/partials/chat.blade.php; piel en
 * public/css/ev/piel-portada.css §9). Se carga desde layouts/sitio.blade.php, después de jQuery y de
 * public/js/explora-api.js.
 *
 * GLOBALES (los usan el menú radial, el HTML y los tests; NO renombrar):
 *   mostrarChat()    abre el panel y enfoca #message_input (sin escribir nada: no se le dice al niño qué preguntar).
 *   minimizarChat()  solo oculta el panel (conserva la conversación).
 *   cerrarChat()     oculta, vacía los mensajes y olvida el departamento.
 *   sendMessage()    envía lo escrito en #message_input (o el texto recibido).
 *
 * CONTRATO CON EL MENÚ RADIAL: mostrarChat() sigue alternando la clase `active` de #circularMenu
 * (id que conserva partials/menu-radial.blade.php). public/js/ev/menu-acciones.js llama a mostrarChat().
 *
 * API: POST /api/v1/chat con { consulta, departamento } mediante window.ExploraApi.peticion.
 *   200 { ok: true,  departamento|null, titulo|null, texto|null, lista: [{ nombre, detalle }] }
 *   200 { ok: false, mensaje }
 *
 * SEGURIDAD: está PROHIBIDO usar innerHTML / insertAdjacentHTML con texto del usuario o del servidor.
 * Todo el contenido se inserta con textContent; los elementos se crean con document.createElement.
 * =============================================================================
 */
(function () {
    'use strict';

    /** Texto de la burbuja de espera mientras responde el servidor. */
    var TEXTO_ESPERA = 'Estoy buscando…';
    /** Texto cuando la petición falla (red, 4xx/5xx, sin jQuery). */
    var TEXTO_FALLO = 'No pude consultar ahora. Inténtalo de nuevo.';

    /**
     * Último departamento que el servidor reconoció; se manda en cada envío para que «su clima» tenga contexto.
     * Se pone a null al cerrar el chat.
     * @type {string|null}
     */
    var ultimoDepartamento = null;

    /**
     * Turnos ya dichos (como máximo 6), sin el mensaje que se está enviando.
     * Sirve para que «y la ciudad?» se entienda con lo anterior. Se vacía al cerrar.
     * @type {Array<{rol: string, texto: string}>}
     */
    var historial = [];

    /** true mientras hay una consulta en vuelo (bloquea nuevos envíos). */
    var enEspera = false;

    /**
     * Contador que se incrementa al cerrar: una respuesta que llega después de cerrar (generación distinta)
     * se descarta para no resucitar mensajes en un chat ya vacío.
     */
    var generacion = 0;

    /** Burbuja «Estoy buscando…» vigente (o null). */
    var burbujaEspera = null;

    /**
     * Atajos a los elementos del panel (se consultan siempre en el momento de usarlos).
     * @returns {{panel: HTMLElement|null, lista: HTMLElement|null, entrada: HTMLInputElement|null, boton: HTMLElement|null}}
     */
    function el() {
        var panel = document.getElementById('chat');
        return {
            panel: panel,
            lista: panel ? panel.querySelector('.pv-chat__msgs') : null,
            entrada: document.getElementById('message_input'),
            boton: document.getElementById('enviar_mensaje')
        };
    }

    /**
     * Guarda un turno para las continuaciones. No guarda la espera ni un fallo de red.
     * @param {string} rol `yo` o `chat`.
     * @param {string} texto
     */
    function anotar(rol, texto) {
        var limpio = String(texto || '').replace(/\s+/g, ' ').trim();
        if (!limpio || limpio === TEXTO_ESPERA || limpio === TEXTO_FALLO) { return; }
        historial.push({ rol: rol, texto: limpio.slice(0, 180) });
        if (historial.length > 6) { historial.splice(0, historial.length - 6); }
    }

    /**
     * Anota la última burbuja del chat, ya pintada.
     */
    function anotarUltimoBot() {
        var e = el();
        if (!e.lista) { return; }
        var bots = e.lista.querySelectorAll('.pv-chat__msg--bot');
        var ult = bots[bots.length - 1];
        if (ult) { anotar('chat', ult.textContent || ''); }
    }

    /**
     * Indica si el panel está abierto.
     * @returns {boolean}
     */
    function estaAbierto() {
        var panel = document.getElementById('chat');
        return !!panel && !panel.hidden;
    }

    /**
     * Baja el scroll de la lista hasta el último mensaje (sin animación si el usuario pidió menos movimiento).
     */
    function bajarScroll() {
        var lista = el().lista;
        if (lista) { lista.scrollTop = lista.scrollHeight; }
    }

    /**
     * Refleja la espera en el botón de enviar y en aria-busy del panel.
     */
    function actualizarEstado() {
        var e = el();
        if (!e.panel) { return; }
        if (e.boton) { e.boton.disabled = enEspera; }
        e.panel.setAttribute('aria-busy', enEspera ? 'true' : 'false');
    }

    /**
     * Crea una burbuja <li> vacía.
     * @param {'yo'|'bot'} quien Autor: «yo» a la derecha, «bot» a la izquierda.
     * @returns {{li: HTMLLIElement, burbuja: HTMLDivElement}} Elemento de lista y contenedor de contenido.
     */
    function crearBurbuja(quien) {
        var li = document.createElement('li');
        li.className = 'pv-chat__msg pv-chat__msg--' + quien;
        var burbuja = document.createElement('div');
        burbuja.className = 'pv-chat__bubble';
        li.appendChild(burbuja);
        return { li: li, burbuja: burbuja };
    }

    /**
     * Añade una burbuja de texto plano.
     * @param {string} texto Texto (se inserta con textContent).
     * @param {'yo'|'bot'} quien Autor.
     * @returns {HTMLLIElement} El <li> añadido.
     */
    function agregarTexto(texto, quien) {
        var e = el();
        var b = crearBurbuja(quien);
        b.burbuja.textContent = texto;
        if (e.lista) { e.lista.appendChild(b.li); }
        actualizarEstado();
        bajarScroll();
        return b.li;
    }

    /**
     * Añade la respuesta correcta del servidor: título en <strong>, texto y, si hay, una lista de nombre + detalle.
     * @param {{titulo?: string, texto?: string|null, lista?: Array<{nombre?: string, detalle?: string}>}} r Cuerpo de la respuesta.
     */
    function agregarRespuesta(r) {
        var e = el();
        var b = crearBurbuja('bot');

        if (r.titulo) {
            var titulo = document.createElement('strong');
            titulo.className = 'pv-chat__titulo';
            titulo.textContent = String(r.titulo);
            b.burbuja.appendChild(titulo);
        }
        if (r.texto) {
            var p = document.createElement('p');
            p.className = 'pv-chat__texto';
            p.textContent = String(r.texto);
            b.burbuja.appendChild(p);
        }
        if (Array.isArray(r.lista) && r.lista.length > 0) {
            var ul = document.createElement('ul');
            ul.className = 'pv-chat__items';
            r.lista.forEach(function (item) {
                if (!item || typeof item !== 'object') { return; }
                var li = document.createElement('li');
                var nombre = document.createElement('span');
                nombre.className = 'pv-chat__item-nombre';
                nombre.textContent = String(item.nombre == null ? '' : item.nombre);
                li.appendChild(nombre);
                if (item.detalle) {
                    var detalle = document.createElement('span');
                    detalle.className = 'pv-chat__item-detalle';
                    detalle.textContent = String(item.detalle);
                    li.appendChild(detalle);
                }
                ul.appendChild(li);
            });
            b.burbuja.appendChild(ul);
        }
        if (!b.burbuja.firstChild) { b.burbuja.textContent = TEXTO_FALLO; }   // respuesta vacía: nunca una burbuja en blanco
        if (e.lista) { e.lista.appendChild(b.li); }
        actualizarEstado();
        bajarScroll();
    }

    /**
     * Pone la burbuja «Estoy buscando…» y bloquea nuevos envíos.
     */
    function ponerEspera() {
        quitarEspera();
        enEspera = true;
        burbujaEspera = agregarTexto(TEXTO_ESPERA, 'bot');
        burbujaEspera.classList.add('pv-chat__msg--espera');
        actualizarEstado();
    }

    /**
     * Quita la burbuja de espera y vuelve a permitir envíos.
     */
    function quitarEspera() {
        if (burbujaEspera && burbujaEspera.parentNode) { burbujaEspera.parentNode.removeChild(burbujaEspera); }
        burbujaEspera = null;
        enEspera = false;
        actualizarEstado();
    }

    /**
     * Envía una consulta al servidor y pinta la respuesta.
     * @param {string} [texto] Frase a enviar; si se omite se toma de #message_input.
     */
    function sendMessage(texto) {
        var e = el();
        var consulta = String(texto != null ? texto : (e.entrada ? e.entrada.value : '')).trim();

        if (enEspera) { return; }
        if (consulta === '') {
            if (e.entrada) { e.entrada.focus(); }
            return;
        }

        agregarTexto(consulta, 'yo');
        if (e.entrada) { e.entrada.value = ''; }
        ponerEspera();

        var miGeneracion = generacion;
        var cuerpo = { consulta: consulta, departamento: ultimoDepartamento || null, historial: historial.slice() };
        anotar('yo', consulta);

        /**
         * Cierra la espera solo si el chat no se cerró mientras tanto.
         * @returns {boolean} true si la respuesta sigue vigente.
         */
        function vigente() {
            return miGeneracion === generacion;
        }

        var llamada;
        try {
            llamada = window.ExploraApi.peticion('POST', 'chat', cuerpo);
        } catch (err) {
            llamada = null;
        }
        if (!llamada || typeof llamada.done !== 'function') {
            quitarEspera();
            agregarTexto(TEXTO_FALLO, 'bot');
            return;
        }

        llamada.done(function (r) {
            if (!vigente()) { return; }
            quitarEspera();
            if (r && r.ok === true) {
                if (typeof r.departamento === 'string' && r.departamento !== '') { ultimoDepartamento = r.departamento; }
                agregarRespuesta(r);
            } else if (r && r.ok === false && typeof r.mensaje === 'string' && r.mensaje !== '') {
                agregarTexto(r.mensaje, 'bot');
            } else {
                agregarTexto(TEXTO_FALLO, 'bot');
            }
            anotarUltimoBot();
        }).fail(function () {
            if (!vigente()) { return; }
            quitarEspera();
            agregarTexto(TEXTO_FALLO, 'bot');
        });
    }

    /**
     * Abre el panel (también alterna la clase `active` de #circularMenu: contrato con el menú radial).
     */
    function mostrarChat() {
        var menu = document.getElementById('circularMenu');
        if (menu) { menu.classList.toggle('active'); }

        var e = el();
        if (!e.panel) { return; }
        e.panel.hidden = false;
        e.panel.classList.add('is-open');

        // Sin bienvenida: el panel se abre vacío para no condicionar lo que el niño escriba.
        actualizarEstado();
        if (e.entrada) { e.entrada.focus(); }
    }

    /**
     * Oculta el panel sin tocar la conversación.
     */
    function minimizarChat() {
        var e = el();
        if (!e.panel) { return; }
        e.panel.classList.remove('is-open');
        e.panel.hidden = true;
    }

    /**
     * Oculta el panel, vacía los mensajes y olvida el departamento.
     */
    function cerrarChat() {
        var e = el();
        generacion++;                 // descarta cualquier respuesta en vuelo
        ultimoDepartamento = null;
        historial = [];
        burbujaEspera = null;
        enEspera = false;
        if (e.lista) { while (e.lista.firstChild) { e.lista.removeChild(e.lista.firstChild); } }
        if (e.entrada) { e.entrada.value = ''; }
        if (e.panel) {
            e.panel.classList.remove('is-open');
            e.panel.hidden = true;
        }
        actualizarEstado();
    }

    /**
     * Registra los eventos del panel (una sola vez).
     */
    function iniciar() {
        var e = el();
        if (!e.panel) { return; }

        if (e.boton) { e.boton.addEventListener('click', function () { sendMessage(); }); }

        if (e.entrada) {
            e.entrada.addEventListener('keydown', function (ev) {
                // Enter envía; se ignora mientras un teclado IME compone texto.
                if (ev.key === 'Enter' && !ev.isComposing) {
                    ev.preventDefault();
                    sendMessage();
                }
            });
        }

        // El formulario no debe recargar la página (Enter en un campo suelto lo envía por defecto).
        var form = document.getElementById('pv-chat-form');
        if (form) { form.addEventListener('submit', function (ev) { ev.preventDefault(); }); }

        // Escape cierra el chat solo si está abierto (no interfiere con otros diálogos si el chat está oculto).
        document.addEventListener('keydown', function (ev) {
            if (ev.key === 'Escape' && estaAbierto()) { cerrarChat(); }
        });

        actualizarEstado();
    }

    window.mostrarChat = mostrarChat;
    window.minimizarChat = minimizarChat;
    window.cerrarChat = cerrarChat;
    window.sendMessage = sendMessage;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
