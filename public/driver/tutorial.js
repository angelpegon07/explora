const driver = window.driver.js.driver;
var driverObj = null;

/* ---------------------------------------------------------------------------------------------------------------
   Atributos ARIA del elemento resaltado
   driver.js, al resaltar un elemento, le pone aria-haspopup="dialog", aria-expanded="true" y aria-controls, y al salir
   del paso (o al destruir el recorrido) se los QUITA, sin devolver los que tenía. Eso dejaba, p. ej., al botón de
   accesibilidad con aria-expanded="" o ausente (defecto real para lectores de pantalla). Estas funciones guardan los
   valores antes del resalte y los restauran después, tanto en el tutorial automático como en iniciarTour().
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
        // El estado lo marca la clase `activo` de #menuAccesibilidad (ver toggleMenuAccesibilidad en mapa-comun.js) o, en la
        // portada, si el <dialog> de accesibilidad está abierto (js/ev/accesibilidad-portada.js).
        const panel = document.getElementById('menuAccesibilidad');
        if (!panel) {
            return window.ExploraAccesibilidad && window.ExploraAccesibilidad.estaAbierto() ? 'true' : 'false';
        }
        return panel.classList.contains('activo') ? 'true' : 'false';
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

$(document).ready(function() {
    var tutorial_carga = driver({
        // Conservan/restauran los atributos ARIA que driver.js borra del elemento resaltado.
        onHighlightStarted: (el) => guardarAriaResaltado(el),
        onDeselected: (el) => restaurarAriaResaltado(el, tutorial_carga),
        onDestroyed: (el) => restaurarAriaResaltado(el, tutorial_carga),
        popoverClass: 'driverjs-theme',
        showProgress: false,
        prevBtnText: '← Anterior',
        doneBtnText: 'Cerrar ×',
        steps: [
            { element: '#btn_menu_accesibilidad', popover: { title: 'Botón de accesibilidad', description: 'Este botón te permite acceder a las opciones de accesibilidad.' } },
        ]
    });

    // Portada (slug 'inicio'): el tutorial automático YA NO arranca solo; el recorrido lo inicia el usuario desde el aviso
    // inicial («Tour», js/ev/aviso-inicio.js) o desde «Tutorial de uso» del menú de accesibilidad. Los mapas temáticos
    // conservan el aviso automático del botón de accesibilidad.
    const esPortada = window.EXPLORA_MAPA && window.EXPLORA_MAPA.slug === 'inicio';
    if (esPortada) return;

    setTimeout(() => {
        tutorial_carga.drive();
    }, 3000);

    setTimeout(() => {
        tutorial_carga.destroy();
    }, 5500);
});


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

function iniciarTour(pagina) {

    var steps = [
        { element: '#btn_aumentar_fuente', popover: { title: 'Botón de aumentar fuente', description: 'Este botón te permite aumentar el tamaño de la fuente.' } },
        { element: '#btn_disminuir_fuente', popover: { title: 'Botón de disminuir fuente', description: 'Este botón te permite disminuir el tamaño de la fuente.' } },
        { element: '#btn_modo_dislexia', popover: { title: 'Botón de modo dislexia', description: 'Este botón te permite activar el modo dislexia.' } },
        { element: '.mapplic-fullscreen-button', popover: { title: 'Boton pantalla completa', description: 'haciendo click en este boton podras ver el mapa en pantalla completa.' } },
        { element: '.mapplic-zoom-buttons', popover: { title: 'Botones de zoom', description: 'haciendo click en estos botones podras aumentar o disminuir el zoom del mapa, tambien puedes hacerlo con el scroll del mouse.' } },
        { element: '#btn_menu_circular', popover: { title: 'Botón de menú', description: 'Este botón te permite acceder al menú circular.' } },
        { element: '#btn_menu_opciones_atlas', popover: { title: 'Botón de opciones del atlas', description: 'Este botón te permite acceder a las opciones del atlas.' } },
        { element: '#btn_menu_juegos', popover: { title: 'Botón de juegos', description: 'Este botón te permite acceder a los juegos.' } },
        { element: '#btn_menu_test', popover: { title: 'Botón de test', description: 'Este botón te permite acceder al test, de el departamento donde te encuentres actualmente.' } },
        { element: '#btn_menu_chat', popover: { title: 'Botón de chat', description: 'Este botón te permite acceder al chat, donde podrás hablar con un boot y hacer preguntas del departamento que desees.' } },
        { element: '#btn_menu_linea_tiempo', popover: { title: 'Botón de línea de tiempo', description: 'Este botón te permite acceder a una página con la línea de tiempo de momentos históricos de Colombia.' } },
        { element: '#btn_menu_viaja_ped', popover: { title: 'Botón de viaja PED', description: 'Este botón te permite acceder a una página con el viaja PED.' } },
    ];

    if (document.getElementById('menuAccesibilidad')) {
        // Panel heredado (mapas temáticos): los primeros pasos resaltan botones DENTRO de él, así que se abre antes de empezar.
        if (typeof toggleMenuAccesibilidad === 'function') toggleMenuAccesibilidad(true);
    } else if (typeof toggleMenuAccesibilidad === 'function') {
        // Portada (Explora vivo): la accesibilidad es un <dialog> modal; si estuviera abierto, se cierra (ver más abajo).
        toggleMenuAccesibilidad(false);
    }

    if(pagina == 'inicio') {
        // Portada: el grupo de controles (zoom, reencuadrar, pantalla completa) y el tema viven en la barra superior.
        steps.splice(3, 0, { element: '[data-ev-theme-toggle]', popover: { title: 'Tema claro u oscuro', description: 'Este botón cambia entre el tema claro y el oscuro; el sitio recuerda tu elección.' } });
        // Portada tanda 2: la lista vive en el panel flotante «Categorías» (se abre sin recordarlo para poder resaltarla) y el
        // buscador está en la barra superior. Pasos: botón Categorías, lista y buscador.
        if (window.ExploraCategorias) window.ExploraCategorias.abrir(false);
        steps.splice(3,0, { element: '#pv-cats-toggle', popover: { title: 'Botón de categorías', description: 'Abre o cierra el panel de categorías; muestra la categoría elegida o «Todas». Elige una categoría para ver sus lugares bajo el chip.' } });
        steps.splice(4,0, { element: '.mapplic-list', popover: { title: 'Lista de sitios de interes', description: 'Chips de categorías (elige una) con la lista de sus sitios de interés debajo, para que puedas navegar por ellos.' } });
        steps.splice(5,0, { element: '.mapplic-search-input', popover: { title: 'Buscador de sitios de interes', description: 'Con este buscador puedes filtrar los sitios de interes por nombre, ingresando palabras clave.' } });
    }else if(pagina == 'hidrografia'){
        steps.splice(3,0,{ element: '.mapplic-list', popover: { title: 'Lista de vertientes', description: 'Menú de vertientes, ordenados por categoría para que puedas navegar por ellas.' } });
        steps.splice(4,0,{ element: '.mapplic-search-input', popover: { title: 'Buscador de vertientes', description: 'Con este buscador puedes filtrar las vertientes por nombre, ingresando palabras clave.' } });
    } else if(pagina == 'sistema montañoso'){
        steps.splice(3,0,{ element: '.mapplic-list', popover: { title: 'Lista de Coordilleras y serranías', description: 'Menú de Coordilleras y serranías, ordenados por categoría para que puedas navegar por ellas.' } });
        steps.splice(4,0,{ element: '.mapplic-search-input', popover: { title: 'Buscador de Coordilleras y serranías', description: 'Con este buscador puedes filtrar las Coordilleras o serranías por nombre, ingresando palabras clave.' } });
    } else if(pagina == 'climatico'){
        steps.splice(3,0,{ element: '.mapplic-list', popover: { title: 'Lista de regiones climáticas', description: 'Menú de regiones climáticas, ordenados por categoría para que puedas navegar por ellas.' } });
        steps.splice(4,0,{ element: '.mapplic-search-input', popover: { title: 'Buscador de regiones climáticas', description: 'Con este buscador puedes filtrar las regiones climáticas por nombre, ingresando palabras clave.' } });
    } else if(pagina == 'parques_naturales'){
        steps.splice(3,0,{ element: '.mapplic-list', popover: { title: 'Lista de parques naturales', description: 'Menú de parques naturales, ordenados por categoría para que puedas navegar por ellos.' } });
        steps.splice(4,0,{ element: '.mapplic-search-input', popover: { title: 'Buscador de parques naturales', description: 'Con este buscador puedes filtrar los parques naturales por nombre, ingresando palabras clave.' } });
    } else if(pagina == 'etnias'){
        steps.splice(3,0,{ element: '.mapplic-list', popover: { title: 'Lista de etnias', description: 'Aca puedes ver las etnias de Colombia, para que puedas navegar por ellas.' } });
        steps.splice(4,0,{ element: '.mapplic-search-input', popover: { title: 'Buscador de etnias', description: 'Con este buscador puedes filtrar las etnias por nombre, ingresando palabras clave.' } });
    }

    if (!document.getElementById('menuAccesibilidad')) {
        // Portada (Explora vivo): el <dialog> modal de accesibilidad dejaría inerte el resto de la página y no se puede
        // recorrer con driver.js. Sus tres pasos (aumentar, disminuir, dislexia) se sustituyen por uno sobre el botón de la
        // barra. Va DESPUÉS de los splice por página, que cuentan con esos tres pasos al principio (índice 3).
        steps.splice(0, 3, { element: '#btn_menu_accesibilidad', popover: { title: 'Accesibilidad', description: 'Este botón abre las opciones de accesibilidad: tamaño del texto, modo dislexia y contraste alto. Ahí también puedes iniciar sesión y repetir este recorrido.' } });
    }

    driverObj = driver({
        popoverClass: 'driverjs-theme',
        onDestroyStarted: () => {
            console.log("Tour finalizado, mi Rey supremo kaiosama.");
            // Menú radial (Explora vivo): se cierra sin devolver el foco al botón, para no competir con el cierre del tour.
            cerrarMenuRadial();
            // Cierra el menú de accesibilidad que el tour abrió al empezar (false: idempotente, no lo reabre si ya estaba cerrado).
            toggleMenuAccesibilidad(false)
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
        nextBtnText: 'Siguiente →',
        prevBtnText: '← Anterior',
        doneBtnText: 'Finalizar ×',
        closeBtnText: 'Cerrar ×',
        steps: steps
    });

    // 400 ms: el panel de accesibilidad tarda 0,3 s en deslizarse y driver.js mide el elemento al empezar.
    setTimeout(() => {
        driverObj.drive();
    }, 400);
}