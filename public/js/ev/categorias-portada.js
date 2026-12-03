/**
 * Explora vivo · public/js/ev/categorias-portada.js
 * Portada, tanda 2: panel flotante «Categorías» y buscador en la barra superior (maqueta portada.html l.65-94 y portada.js
 * «Panel de categorías»).
 *
 * Mapplic crea (de forma asíncrona, tras cargar el JSON) la barra lateral `.mapplic-sidebar` con el formulario de búsqueda
 * `.mapplic-search-form` y la lista `.mapplic-list-container` (> `.mapplic-list`). Este script NO toca la lógica de Mapplic;
 * solo recoloca y añade el interruptor:
 *   · El formulario de búsqueda se MUEVE a `#pv-buscador` (barra superior). Sus clases y su input no cambian (el tour y
 *     Mapplic los usan). Escribir en él abre el panel, para que se vean los resultados que Mapplic aplica a la lista.
 *   · Selección única de categoría (estilo `.ev-chip` de la maqueta): chip «Todas» (con el total de lugares de la lista,
 *     calculado de los datos de Mapplic) seleccionado por defecto + un chip por categoría. Al elegir una categoría su
 *     lista de lugares (los `.mapplic-list-location` de Mapplic, con su clic → showLocation) se despliega BAJO el chip; «Todas»
 *     la pliega; volver a pulsar la categoría elegida equivale a «Todas». Se intercepta (fase de captura) el clic de Mapplic
 *     en la cabecera de categoría, que alternaba abrir/cerrar varias a la vez. La categoría elegida NO se guarda: solo el
 *     estado abierto/cerrado del panel. Escribir en el buscador muestra los resultados de todas las categorías aunque haya
 *     un chip activo (clase `is-buscando` en el panel) y al borrar vuelve al estado del chip.
 *   · La barra lateral pasa a ser un panel de vidrio flotante (CSS: piel-mapplic.css §2 / piel-portada.css §5) al que se
 *     antepone un botón `#pv-cats-toggle` «Categorías · <activa>» que lo abre/cierra (aria-expanded/aria-controls). «Activa»
 *     es el nombre de la única categoría desplegada, o «Todas».
 *   · Siempre abierto al entrar a la página (sin estado guardado, en cualquier ancho). Escape lo cierra si el foco está dentro.
 *
 * API: window.ExploraCategorias.abrir(persistir) / cerrar(persistir) / estaAbierto(). El tour (driver/tutorial.js) abre el
 * panel sin persistir antes de resaltar la lista y el buscador.
 * Script clásico; usa jQuery solo para localizar los nodos de Mapplic.
 */
(function () {
    'use strict';

    var CLAVE = 'ev-pv-cats';
    var panel = null;      // .mapplic-sidebar
    var boton = null;      // #pv-cats-toggle
    var lista = null;      // .mapplic-list-container
    var chipTodas = null;  // chip «Todas»
    var temporizadorEntrada = 0;

    // El panel SIEMPRE arranca abierto al entrar a la portada: el estado ya no se recuerda entre visitas. Se retira el valor
    // que versiones anteriores dejaron guardado para que no quede basura en localStorage.
    try { window.localStorage.removeItem(CLAVE); } catch (e) { /* sin acceso a localStorage */ }

    /** @returns {boolean} true si el panel de categorías está abierto. */
    function estaAbierto() { return !!panel && !panel.classList.contains('is-collapsed'); }

    /** Abre o cierra el panel y sincroniza aria-expanded. `persistir` se conserva por compatibilidad (ya no se guarda nada). */
    function fijar(abierto, persistir) {
        if (!panel) return;
        panel.classList.toggle('is-collapsed', !abierto);
        boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
        // El panel tapa (o deja de tapar) la izquierda del mapa: Mapplic recalcula el encuadre «contain» y centra el mapa
        // alejado en el espacio libre (ver `alejar` en mapplic.js). Su manejador de resize lo hace todo.
        if (window.jQuery) window.jQuery(window).trigger('resize');
        // Entrada escalonada de los chips al abrir (css `.ev-entra`); se retira tras la última (12 chips × 30 ms + 360 ms).
        if (abierto) {
            panel.classList.remove('ev-entra'); void panel.offsetWidth; panel.classList.add('ev-entra');
            window.clearTimeout(temporizadorEntrada);
            temporizadorEntrada = window.setTimeout(function () { panel.classList.remove('ev-entra'); }, 1000);
        }
    }

    /** Actualiza «Categorías · <activa>» y el punto de color según las categorías desplegadas de Mapplic. */
    function sincronizarEtiqueta() {
        var abiertas = panel.querySelectorAll('.mapplic-list-category.mapplic-opened');
        var cur = document.getElementById('pv-cats-cur');
        var punto = document.getElementById('pv-cats-dot');
        if (abiertas.length === 1) {
            var a = abiertas[0].querySelector(':scope > a');
            cur.textContent = (a && (a.getAttribute('title') || a.textContent.replace(/^\d+/, '')).trim()) || 'Todas';
            cur.title = cur.textContent;   // nombre completo por si la cabecera lo recorta con «…»
            punto.style.background = getComputedStyle(abiertas[0]).getPropertyValue('--pm-strong') || '';
        } else {
            cur.textContent = 'Todas';
            cur.removeAttribute('title');
            punto.style.background = '';
        }
    }

    /** Elige la categoría `id` (data-category de Mapplic) o null para «Todas». Selección única; sincroniza aria-pressed. */
    function seleccionar(id, sinRebote) {
        panel.querySelectorAll('.mapplic-list-category').forEach(function (li) {
            var activa = id !== null && li.getAttribute('data-category') === id;
            li.classList.toggle('mapplic-opened', activa);
            var a = li.querySelector(':scope > a');
            if (a) a.setAttribute('aria-pressed', activa ? 'true' : 'false');
            if (activa && a) {
                a.scrollIntoView({ block: 'nearest' });
                // Escalón de la entrada de las filas (css: ev-fila-in): 0…8, 25 ms entre filas.
                li.querySelectorAll(':scope > ol > li').forEach(function (fila, i) { fila.style.setProperty('--i', String(Math.min(i, 8))); });
                // Rebote del chip elegido (como `.is-bounce` de la maqueta); se limpia al terminar la animación.
                a.classList.remove('is-bounce'); void a.offsetWidth; a.classList.add('is-bounce');
            }
        });
        chipTodas.setAttribute('aria-pressed', id === null ? 'true' : 'false');
        // `sinRebote`: la selección inicial al montar no anima (el rebote escala el chip y hacía aparecer/desaparecer el scroll).
        if (id === null && !sinRebote) { chipTodas.classList.remove('is-bounce'); void chipTodas.offsetWidth; chipTodas.classList.add('is-bounce'); }
    }

    /** Total del chip «Todas»: lugares que la lista muestra ahora (todos; o los que coinciden con la búsqueda). */
    function actualizarTotal() {
        var n = panel.querySelectorAll('.mapplic-list-location.mapplic-list-shown').length;
        chipTodas.querySelector('.pv-cats__count').textContent = String(n);
    }

    /** Monta el botón, mueve el buscador y deja el estado inicial. Se llama una sola vez, cuando Mapplic ya creó la barra. */
    function montar() {
        panel = document.querySelector('#mapplic .mapplic-sidebar');
        var form = document.querySelector('#mapplic .mapplic-search-form');
        lista = panel && panel.querySelector('.mapplic-list-container');
        var destino = document.getElementById('pv-buscador');
        if (!panel || !lista || !form || !destino) return false;

        // Buscador a la barra superior (se mueve el nodo: conserva sus manejadores de Mapplic).
        destino.appendChild(form);
        var input = form.querySelector('.mapplic-search-input');
        // La portada busca departamentos; los mapas temáticos (EXPLORA_MAPA.slug distinto de 'inicio') buscan lugares.
        var esPortada = !window.EXPLORA_MAPA || window.EXPLORA_MAPA.slug === 'inicio';
        input.setAttribute('aria-label', esPortada ? 'Buscar un departamento o lugar' : 'Buscar un lugar');
        input.setAttribute('placeholder', esPortada ? 'Busca un departamento…' : 'Busca un lugar…');
        // Los resultados filtran la lista del panel: si está cerrado al escribir, se abre (sin recordarlo).
        // Mapplic filtra en `keyup` (su manejador se registró antes que este, así que ya actualizó las clases). Con texto se
        // muestran los resultados de todas las categorías (`is-buscando`); al borrar vuelve el estado del chip activo.
        var alBuscar = function () {
            panel.classList.toggle('is-buscando', !!input.value);
            actualizarTotal();
            if (input.value && !estaAbierto()) fijar(true, false);
        };
        input.addEventListener('input', alBuscar);
        input.addEventListener('keyup', alBuscar);
        // El botón «borrar» de Mapplic vacía el campo y llama a `input.keyup()` de jQuery, que NO dispara los escuchas
        // nativos: se atiende también su clic (el manejador de Mapplic ya se ejecutó).
        var borrar = form.querySelector('.mapplic-search-clear');
        if (borrar) borrar.addEventListener('click', alBuscar);

        // Chip «Todas» encima de la lista (fuera de `.mapplic-list`, para que el filtro de búsqueda de Mapplic no lo oculte).
        chipTodas = document.createElement('button');
        chipTodas.type = 'button';
        chipTodas.className = 'pv-cats__todas';
        chipTodas.innerHTML = '<span>Todas</span><span class="pv-cats__count">0</span>';
        chipTodas.addEventListener('click', function () { seleccionar(null); });
        lista.insertBefore(chipTodas, lista.firstChild);

        // Cabeceras de categoría = chips de selección única. El clic se intercepta en captura para que no llegue al manejador
        // de Mapplic (alternaba la categoría y su lista con slideToggle). Pulsar la elegida equivale a «Todas».
        var ol = lista.querySelector('.mapplic-list');
        ol.querySelectorAll('.mapplic-list-category > a').forEach(function (a) { a.setAttribute('role', 'button'); });
        // Mapas temáticos con UNA sola categoría (etnias, climático, cordilleras, vertientes): «Todas» repetiría el mismo total.
        // Se oculta, la categoría arranca desplegada y pulsarla no la pliega (siempre hay una elegida).
        var categorias = ol.querySelectorAll(':scope > .mapplic-list-category');
        var unica = categorias.length === 1 ? categorias[0] : null;
        if (unica) chipTodas.style.display = 'none';
        ol.addEventListener('click', function (e) {
            var a = e.target.closest ? e.target.closest('.mapplic-list-category > a') : null;
            if (!a) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            var li = a.parentNode;
            seleccionar(li.classList.contains('mapplic-opened') && !unica ? null : li.getAttribute('data-category'));
        }, true);
        // Entrada escalonada de los chips al abrir el panel (maqueta: `--i`, 30 ms entre chips): «Todas» es el 0.
        chipTodas.style.setProperty('--i', '0');
        ol.querySelectorAll(':scope > .mapplic-list-category > a').forEach(function (a, i) { a.style.setProperty('--i', String(i + 1)); });
        lista.addEventListener('animationend', function (e) { if (e.animationName === 'ev-bounce') e.target.classList.remove('is-bounce'); });
        // Por defecto «Todas» (ninguna categoría desplegada, sin rebote al entrar); con una sola categoría, esa.
        seleccionar(unica ? unica.getAttribute('data-category') : null, true);
        actualizarTotal();

        // Botón «Categorías · activa» al principio del panel.
        lista.id = 'pv-cats-list';
        var cabecera = document.createElement('div');
        cabecera.className = 'pv-cats__head';
        cabecera.innerHTML =
            '<button type="button" class="pv-cats__toggle" id="pv-cats-toggle" aria-expanded="true" aria-controls="pv-cats-list">' +
            '<span class="pv-cats__dot" id="pv-cats-dot" aria-hidden="true"></span>' +
            '<span class="pv-cats__label">Categorías</span>' +
            '<span class="pv-cats__cur" id="pv-cats-cur">Todas</span>' +
            '<svg class="pv-ico pv-cats__chev" aria-hidden="true"><use href="#i-arrow"></use></svg>' +
            '</button>';
        panel.insertBefore(cabecera, panel.firstChild);
        boton = cabecera.firstChild;
        boton.addEventListener('click', function () { fijar(!estaAbierto(), true); });

        // Escape cierra el panel cuando el foco está dentro de él.
        panel.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && estaAbierto()) {
                e.stopPropagation();
                fijar(false, true);
                boton.focus();
            }
        });

        // La etiqueta sigue a las categorías que Mapplic despliega/pliega (clase mapplic-opened).
        new MutationObserver(sincronizarEtiqueta).observe(lista, { attributes: true, attributeFilter: ['class'], subtree: true });
        sincronizarEtiqueta();

        fijar(true, false);   // siempre abierto al entrar, en cualquier ancho de ventana
        return true;
    }

    /** Espera (con un observador, plazo de 15 s) a que Mapplic cree la barra y la monta. */
    function iniciar() {
        var mapa = document.getElementById('mapplic');
        if (!mapa || montar()) return;
        var obs = new MutationObserver(function () { if (montar()) obs.disconnect(); });
        obs.observe(mapa, { childList: true, subtree: true });
        setTimeout(function () { obs.disconnect(); }, 15000);
    }

    window.ExploraCategorias = {
        abrir: function (persistir) { fijar(true, !!persistir); },
        cerrar: function (persistir) { fijar(false, !!persistir); },
        estaAbierto: estaAbierto,
        iniciar: iniciar
    };
})();
