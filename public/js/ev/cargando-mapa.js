/**
 * Explora vivo · public/js/ev/cargando-mapa.js
 * Controla la animación «Construyendo el mapa» de la portada (partials/cargando-mapa.blade.php + css/ev/carga-mapa.css).
 *
 * El marcado y el CSS ya se pintan solos en el primer render; este script solo:
 *   1. Marca el contenedor del mapa (#mapplic) con aria-busy="true" mientras se carga.
 *   2. Rota el mensaje secundario cada ~1,5 s («Pintando los ríos…», …) salvo con prefers-reduced-motion.
 *   3. Espera el evento `explora:mapa-listo` (lo dispara public/mapplic/mapplic.js cuando el SVG del nivel inicial y su
 *      ilustración están cargados y el primer encuadre aplicado) y entonces cierra el cargador:
 *        - MÍNIMO de visualización (MINIMO_MS): si el mapa carga muy rápido, el cargador no parpadea.
 *        - Salida: el cargador se desvanece (~400 ms, clase .is-out) mientras el mapa real entra con scale 1.02 → 1 y opacidad
 *          (clase .ev-mapa-entra en .mapplic-container); después se pone `hidden` (sale del árbol de accesibilidad).
 *   4. TOPE de seguridad (TOPE_MS = 15 s): si el evento no llega (error de red, JSON caído...), se cierra igualmente y se
 *      deja un aviso en consola. Nunca rompe la página.
 *   5. Al empezar a cerrar dispara `explora:carga-terminada` en document: js/ev/aviso-inicio.js lo usa para mostrar el
 *      aviso «Explora a pantalla completa» DESPUÉS del mapa (así el aviso no compite con la animación).
 *
 * Script clásico, sin dependencias. Debe cargarse ANTES de aviso-inicio.js e inicio.js.
 */
(function () {
    'use strict';

    var MINIMO_MS = 600;     // tiempo mínimo que se ve el cargador
    var TOPE_MS = 15000;     // tope de seguridad si `explora:mapa-listo` no llega
    var ROTACION_MS = 1500;  // cambio de mensaje
    var SALIDA_MS = 400;     // duración del desvanecido (la misma que carga-mapa.css); se oculta con +80 ms de margen
    var MENSAJES = [
        'Pintando los ríos…',
        'Colocando las montañas…',
        'Despertando a la fauna…',
        'Dibujando los departamentos…'
    ];

    var carga = document.getElementById('ev-carga-mapa');
    if (!carga) return; // otra página: no aplica

    var mapa = document.getElementById('mapplic');
    var mensaje = carga.querySelector('[data-ev-carga-mensaje]');
    var inicio = window.performance && performance.now ? performance.now() : 0;
    var terminado = false;
    var rotador = null;

    /** @returns {boolean} true si el usuario pidió reducir el movimiento. */
    function reducido() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    // 1. El mapa está «ocupado» hasta que termine la carga (los lectores de pantalla lo saben).
    if (mapa) mapa.setAttribute('aria-busy', 'true');

    // 2. Mensajes rotativos (decorativos: el contenedor del texto es aria-hidden).
    if (mensaje && !reducido()) {
        var i = 0;
        rotador = window.setInterval(function () {
            i = (i + 1) % MENSAJES.length;
            mensaje.textContent = MENSAJES[i];
            mensaje.classList.remove('is-in');
            void mensaje.offsetWidth; // reinicia la animación de entrada del texto
            mensaje.classList.add('is-in');
        }, ROTACION_MS);
    }

    /** Quita el cargador del árbol de accesibilidad y de la pantalla. */
    function ocultar() {
        carga.hidden = true;
        carga.classList.remove('is-out');
    }

    /** Desvanece el cargador y hace entrar el mapa real. */
    function salir() {
        if (rotador) window.clearInterval(rotador);
        if (mapa) mapa.removeAttribute('aria-busy');
        document.dispatchEvent(new CustomEvent('explora:carga-terminada'));

        if (reducido()) { ocultar(); return; }

        var contenedor = document.querySelector('#mapplic .mapplic-container');
        if (contenedor) {
            contenedor.classList.add('ev-mapa-entra');
            window.setTimeout(function () { contenedor.classList.remove('ev-mapa-entra'); }, SALIDA_MS + 200);
        }
        carga.classList.add('is-out');
        window.setTimeout(ocultar, SALIDA_MS + 80);
    }

    /**
     * Cierra el cargador una sola vez, respetando el mínimo de visualización.
     * @param {boolean} porTope true si se cierra por el tope de seguridad (no llegó el mapa).
     */
    function terminar(porTope) {
        if (terminado) return;
        terminado = true;
        if (porTope && window.console) {
            console.warn('Explora: el mapa no avisó que estaba listo en ' + (TOPE_MS / 1000) + ' s; se oculta la animación de carga.');
        }
        var transcurrido = (window.performance && performance.now ? performance.now() : 0) - inicio;
        window.setTimeout(salir, Math.max(0, MINIMO_MS - transcurrido));
    }

    // 3. Mapa listo (mapplic.js) y 4. tope de seguridad.
    document.addEventListener('explora:mapa-listo', function () { terminar(false); });
    window.setTimeout(function () { terminar(true); }, TOPE_MS);
})();
