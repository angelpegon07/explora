const driver = window.driver.js.driver;
var driverObj = null;

/* ---------------------------------------------------------------------------------------------------------------
   Atributos ARIA del elemento resaltado
   driver.js, al resaltar un elemento, le pone aria-haspopup="dialog", aria-expanded="true" y aria-controls, y al salir
   del paso (o al destruir el recorrido) se los QUITA, sin devolver los que tenía. Eso dejaba, p. ej., al botón de
   accesibilidad con aria-expanded="" o ausente (defecto real para lectores de pantalla). Estas funciones guardan los
   valores antes del resalte y los restauran después, en iniciarTour().
   --------------------------------------------------------------------------------------------------------------- */

/** Atributos que driver.js sobrescribe y luego borra. */
const ATRIBUTOS_ARIA_DRIVER = ['aria-expanded', 'aria-haspopup', 'aria-controls'];

/** Valores originales por elemento: Map<Element, Object<string, string|null>> (null = no tenía el atributo). */
const ariaGuardado = new Map();

/**
 * Estado REAL de «expandido» de los botones que controlan un panel propio (el valor que debe leer un lector de pantalla).
 * @param {Element} el Elemento resaltado.
 * @returns {string|null} 'true' | 'false', o null si no es un botón conocido (se usa el valor guardado).
 */
function ariaExpandidoReal(el) {
    if (el.id === 'btn_menu_accesibilidad') {
        // El estado lo marca el <dialog> de accesibilidad (js/ev/accesibilidad-portada.js), común a portada y mapas.
        return window.ExploraAccesibilidad && window.ExploraAccesibilidad.estaAbierto() ? 'true' : 'false';
    }
    if (el.classList.contains('ev-radial__fab')) {
        // El estado del menú radial es `.is-open` en su contenedor.
        const menu = el.closest('.ev-radial');
        return menu && menu.classList.contains('is-open') ? 'true' : 'false';
    }
    return null;
}

/**
 * Guarda los atributos ARIA del elemento ANTES de que driver.js lo resalte (llamar desde onHighlightStarted).
 * @param {Element|undefined} el Elemento del paso (undefined en pasos sin elemento).
 */
function guardarAriaResaltado(el) {
    if (!el || ariaGuardado.has(el)) return;
    const valores = {};
    ATRIBUTOS_ARIA_DRIVER.forEach((a) => { valores[a] = el.getAttribute(a); });
    ariaGuardado.set(el, valores);
    // Mientras el paso está activo driver.js pone aria-expanded="true" aunque el panel esté cerrado: se corrige con el
    // estado real (un ciclo después, cuando driver.js ya escribió sus atributos).
    setTimeout(() => {
        const real = ariaExpandidoReal(el);
        if (real !== null) el.setAttribute('aria-expanded', real);
    }, 0);
}

/**
 * Restaura los atributos ARIA del elemento cuando driver.js ya terminó de tocarlos. Se aplaza un ciclo porque driver.js
 * borra los atributos del elemento anterior DESPUÉS de llamar a onDeselected/onHighlightStarted del paso nuevo.
 * Si el elemento sigue siendo el resaltado, no se toca. aria-expanded refleja el estado real si se conoce.
 * @param {Element|undefined} el Elemento que deja de estar resaltado.
 * @param {Object} [instancia] Instancia de driver (para saber cuál es el elemento activo ahora).
 */
function restaurarAriaResaltado(el, instancia) {
    if (!el || !ariaGuardado.has(el)) return;
    setTimeout(() => {
        if (instancia && instancia.isActive() && instancia.getActiveElement() === el) return;
        const valores = ariaGuardado.get(el);
        // onDeselected y onDestroyed pueden encolar dos restauraciones del mismo elemento: la segunda ya no tiene nada.
        if (!valores) return;
        ariaGuardado.delete(el);
        ATRIBUTOS_ARIA_DRIVER.forEach((a) => {
            let valor = valores[a];
            if (a === 'aria-expanded') {
                const real = ariaExpandidoReal(el);
                if (real !== null) valor = real;
            }
            if (valor === null || valor === undefined) el.removeAttribute(a); else el.setAttribute(a, valor);
        });
    }, 0);
}

// El recorrido no arranca solo ni en la portada ni en los mapas temáticos: se abría a los 3 s y se cerraba a los 5,5 s.
// Lo inicia quien quiera, con «Tour» del aviso o con «Empezar tour» / «Tutorial de uso» del menú de accesibilidad.

/**
 * Cierra el menú radial si existe y está abierto (sin devolver el foco al botón «+»).
 */
function cerrarMenuRadial() {
    const menu = document.getElementById('circularMenu');
    if (window.EVRadial && menu) {
        window.EVRadial.close(menu, { returnFocus: false });
    }
}

/**
 * Restablece el aria-expanded del botón «+» según el estado real del menú radial (`.is-open`), porque driver.js lo
 * sobrescribe en el elemento que resalta.
 * @param {HTMLElement|null} menu Contenedor #circularMenu.
 */
function sincronizarBotonRadial(menu) {
    const boton = menu && menu.querySelector('.ev-radial__fab');
    if (boton) boton.setAttribute('aria-expanded', menu.classList.contains('is-open') ? 'true' : 'false');
}

/**
 * Texto de la lista (`.mapplic-list`) según la página.
 * @param {string} pagina Identificador del mapa: 'inicio', 'hidrografia', 'sistema montañoso', etc.
 * @returns {{titulo: string, descripcion: string}}
 */
function textoListaTour(pagina) {
    switch (pagina) {
        case 'inicio':
            return { titulo: 'Departamentos y lugares', descripcion: 'Aquí ves los departamentos y los lugares. Si eliges «Todas», ves el mapa completo.' };
        case 'hidrografia':
            return { titulo: 'Vertientes', descripcion: 'Aquí están las vertientes. Elige una para verla en el mapa.' };
        case 'sistema montañoso':
            return { titulo: 'Cordilleras y serranías', descripcion: 'Aquí están las cordilleras y las serranías. Elige una para verla en el mapa.' };
        case 'climatico':
            return { titulo: 'Regiones del clima', descripcion: 'Aquí están las regiones del clima. Elige una para verla en el mapa.' };
        case 'parques_naturales':
            return { titulo: 'Parques naturales', descripcion: 'Aquí están los parques naturales. Elige uno para verlo en el mapa.' };
        case 'etnias':
            return { titulo: 'Etnias de Colombia', descripcion: 'Aquí están las etnias de Colombia. Elige una para verla en el mapa.' };
        default:
            return { titulo: 'Lista del mapa', descripcion: 'Aquí está la lista de lo que hay en este mapa. Elige un elemento para verlo.' };
    }
}

/**
 * Texto del buscador (`.mapplic-search-input`) según la página.
 * @param {string} pagina Identificador del mapa.
 * @returns {{titulo: string, descripcion: string}}
 */
function textoBuscadorTour(pagina) {
    if (pagina === 'inicio') {
        return { titulo: 'Buscador', descripcion: 'Escribe el nombre de un departamento o de un lugar para encontrarlo.' };
    }
    return { titulo: 'Buscador', descripcion: 'Escribe el nombre de lo que buscas y lo encuentras más rápido.' };
}

/**
 * El chat se abre igual en la portada y en los mapas temáticos. No se le dice al niño qué debe preguntar.
 * @returns {string}
 */
function textoChatTour() {
    return 'Aquí se abre el chat.';
}

/**
 * Arma los pasos del recorrido: el mismo orden en la portada y en los mapas temáticos.
 * @param {string} pagina Identificador del mapa.
 * @returns {Array<Object>} Pasos para driver.js.
 */
function construirPasosTour(pagina) {
    const lista = textoListaTour(pagina);
    const buscador = textoBuscadorTour(pagina);

    const steps = [
        // El diálogo de accesibilidad es modal y no se puede recorrer con driver.js: un solo paso sobre su botón.
        { element: '#btn_menu_accesibilidad', popover: { title: 'Accesibilidad', description: 'Aquí cambias el tamaño del texto, la letra para dislexia y el contraste. También puedes repetir este recorrido.' } },
        { element: '[data-ev-theme-toggle]', popover: { title: 'Tema claro u oscuro', description: 'Cambia entre el tema claro y el oscuro. El sitio recuerda tu elección.' } },
        // Un solo paso para la barra de controles (acercar, alejar, reencuadrar y pantalla completa).
        { element: '#pv-controles-mapa', popover: { title: 'Controles del mapa', description: 'Acerca, aleja, vuelve a ver el mapa entero o ponlo en pantalla completa.' } },
        { element: '#pv-cats-toggle', popover: { title: 'Categorías', description: 'Abre o cierra el panel de categorías. Elige una para ver lo que contiene.' } },
        { element: '.mapplic-list', popover: { title: lista.titulo, description: lista.descripcion } },
        { element: '.mapplic-search-input', popover: { title: buscador.titulo, description: buscador.descripcion } },
    ];

    // Solo el mapa climático tiene el panel «Dato de interés».
    if (document.getElementById('dato_interes')) {
        steps.push({ element: '#dato_interes', popover: { title: 'Dato de interés', description: 'Aquí puedes leer un dato curioso. Lo puedes cerrar cuando quieras.' } });
    }

    steps.push(
        { element: '#btn_menu_circular', popover: { title: 'Menú', description: 'El botón «+» abre el mapa, los juegos, el chat, la línea de tiempo y Viaja y explora.' } },
        { element: '#btn_menu_opciones_atlas', popover: { title: 'Mapa', description: 'Aquí cambias de mapa.' } },
        { element: '#btn_menu_juegos', popover: { title: 'Juegos', description: 'Aquí entras a los juegos.' } },
        { element: '#btn_menu_chat', popover: { title: 'Chat', description: textoChatTour() } },
        { element: '#btn_menu_linea_tiempo', popover: { title: 'Línea de tiempo', description: 'Aquí ves la línea de tiempo de Colombia.' } },
        { element: '#btn_menu_viaja_ped', popover: { title: 'Viaja y explora', description: 'Aquí entras a Viaja y explora.' } }
    );

    return steps;
}

function iniciarTour(pagina) {

    // Si el diálogo de accesibilidad está abierto se cierra antes de empezar (no se abre ningún panel heredado).
    if (typeof toggleMenuAccesibilidad === 'function') toggleMenuAccesibilidad(false);

    // El panel de categorías se abre sin recordarlo para poder resaltarlo; en todas las páginas.
    if (window.ExploraCategorias && typeof window.ExploraCategorias.abrir === 'function') window.ExploraCategorias.abrir(false);

    const steps = construirPasosTour(pagina);

    driverObj = driver({
        popoverClass: 'driverjs-theme',
        onDestroyStarted: () => {
            // Menú radial (Explora vivo): se cierra sin devolver el foco al botón, para no competir con el cierre del tour.
            cerrarMenuRadial();
            // Deja el diálogo de accesibilidad cerrado (false: idempotente); se protege porque la función puede no existir.
            if (typeof toggleMenuAccesibilidad === 'function') toggleMenuAccesibilidad(false);
            driverObj.destroy();
        },
        onDeselected: (element) => restaurarAriaResaltado(element, driverObj),
        onDestroyed: (element) => {
            restaurarAriaResaltado(element, driverObj);
            // driver.js puede borrar aria-expanded del botón «+» DESPUÉS de nuestra restauración (depende de la carga de la
            // página; se vio en la suite completa de Playwright). Se repone el valor real en varios instantes tras cerrar.
            const menu = document.getElementById('circularMenu');
            [0, 150, 500].forEach((ms) => setTimeout(() => sincronizarBotonRadial(menu), ms));
        },
        onHighlightStarted: (element, step) => {
            guardarAriaResaltado(element);
            // Los pasos de los ítems del menú radial viven en un <nav> inert y oculto mientras está cerrado: se abre el
            // menú al llegar a uno de ellos y se cierra al pasar a un paso que no es de ese menú (sin índices fijos).
            const menu = document.getElementById('circularMenu');
            if (!window.EVRadial || !menu) return;
            if (element && element.closest('.ev-radial__nav')) {
                // open() es idempotente: si ya está abierto no hace nada.
                window.EVRadial.open(menu, { focus: false });
                // Los ítems se despliegan con una animación escalonada: se vuelve a calcular el resalte al terminar.
                setTimeout(() => { if (driverObj && driverObj.isActive()) driverObj.refresh(); sincronizarBotonRadial(menu); }, 700);
            } else {
                cerrarMenuRadial();
            }
            // driver.js pone y quita aria-expanded en el elemento resaltado (y lo borra al salir del paso del botón «+»):
            // se restablece el valor real justo después de que driver termine de cambiar de paso.
            setTimeout(() => sincronizarBotonRadial(menu), 0);
        },
        showProgress: true,
        progressText: '{{current}} de {{total}}',
        nextBtnText: 'Siguiente →',
        prevBtnText: '← Anterior',
        doneBtnText: 'Finalizar ×',
        closeBtnText: 'Cerrar ×',
        steps: steps
    });

    // 400 ms: el panel de categorías y el diálogo necesitan cerrarse/abrirse y driver.js mide el elemento al empezar.
    setTimeout(() => {
        // Se vuelve a abrir justo antes de empezar (idempotente): el primer popover no debe encontrar el panel cerrado.
        if (window.ExploraCategorias && typeof window.ExploraCategorias.abrir === 'function') window.ExploraCategorias.abrir(false);
        driverObj.drive();
    }, 400);
}