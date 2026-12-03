/**
 * JS COMÚN de la portada (`inicio`) y de los mapas temáticos (climatico, coordilleras, etnias, parques_naturales,
 * vertientes). Fase 11: antes cada página llevaba su copia casi idéntica en un <script> inline (en la Fase 10 las de los
 * mapas pasaron a mapa-tematico.js; ahora lo común vive aquí y cada página conserva solo lo suyo).
 *
 * Contiene: acordeón del panel «CONTENIDO», modal de pantalla completa, pestañas de la ficha, visores de video e
 * imágenes y menú de accesibilidad.
 *
 * Es un script CLÁSICO (sin módulos) que necesita jQuery y Bootstrap ya cargados y que se incluye DESPUÉS del objeto de
 * configuración `window.EXPLORA_MAPA`, que imprime la vista Blade con @json:
 *
 *   {
 *     slug:            clave de la página (p. ej. 'climatico' o 'inicio'),
 *     json:            URL absoluta del archivo de datos de Mapplic,
 *     carpetaImagenes: URL base de las imágenes del carrusel; «{carpeta}» se sustituye por el atributo `carpeta`
 *                      del lugar (etnias y parques naturales),
 *     variante:        valor de la opción `variante` de Mapplic, o null (solo vertientes: 'vertientes'),
 *     datoInteres:     true si la página tiene el panel #dato_interes (solo climatico),
 *     ocultarNiveles:  true para ocultar el selector de niveles a los 800 ms (vertientes y la portada)
 *   }
 *
 * Las funciones son GLOBALES a propósito: el HTML las invoca con atributos `onclick="..."`.
 * Los datos de la configuración nunca se concatenan en HTML como texto: solo se usan como valores de atributos
 * (`.attr()`), que el navegador no interpreta como marcado.
 */

/** Configuración de la página (la imprime la vista). Objeto vacío si falta, para fallar con un error claro más abajo. */
var EXPLORA_MAPA_CFG = window.EXPLORA_MAPA || {};

// ---------------------------------------------------------------------------------------------------------------
// Mapplic crea el selector de niveles de forma asíncrona; a los 800 ms se oculta (comportamiento original de
// vertientes y de la portada). Si el selector no existe, no hace nada.
// ---------------------------------------------------------------------------------------------------------------
if (EXPLORA_MAPA_CFG.ocultarNiveles) {
    setTimeout(() => {
        const niveles = document.querySelector('.mapplic-levels');
        if (niveles) niveles.style.display = 'none';
    }, 800);
}

// ---------------------------------------------------------------------------------------------------------------
// Acordeón del panel «CONTENIDO»: cada botón `.accordion` despliega/pliega el `.panel` que le sigue.
// ---------------------------------------------------------------------------------------------------------------
var acc = document.getElementsByClassName("accordion");
var i;

for (i = 0; i < acc.length; i++) {
    acc[i].addEventListener("click", function () {
        this.classList.toggle("active_acordion");
        var panel = this.nextElementSibling;
        if (panel.style.maxHeight) {
            panel.style.maxHeight = null;
        } else {
            panel.style.maxHeight = (panel.scrollHeight + 20) + "px";
        }
    });
}

// ---------------------------------------------------------------------------------------------------------------
// Modal de pantalla completa
// ---------------------------------------------------------------------------------------------------------------

/**
 * Muestra el modal que sugiere activar la pantalla completa (#myModal).
 * La portada ya no tiene un modal: su #myModal es un aviso no bloqueante (partials/aviso-pantalla-completa, gestionado
 * por js/ev/aviso-inicio.js), así que solo se abre si el elemento es realmente un modal de Bootstrap (`.modal`).
 */
function mostrarModal(params) {
    if (!$('#myModal').hasClass('modal')) return;
    $('#myModal').modal("show")
}

// Se abre al cargar la página, como antes.
mostrarModal();

/** Pide la pantalla completa al navegador (con los prefijos antiguos) y cierra el modal. */
function pantallaCompleta() {
    if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen();
    } else if (document.documentElement.mozRequestFullScreen) {
        document.documentElement.mozRequestFullScreen();
    } else if (document.documentElement.webkitRequestFullscreen) {
        document.documentElement.webkitRequestFullscreen();
    } else if (document.documentElement.msRequestFullscreen) {
        document.documentElement.msRequestFullscreen();
    }

    // Solo si #myModal es un modal de Bootstrap (en la portada es un aviso que cierra aviso-inicio.js).
    if ($('#myModal').hasClass('modal')) $('#myModal').modal("hide")
}

// ---------------------------------------------------------------------------------------------------------------
// Controles comunes que se enlazan tras iniciar Mapplic
// ---------------------------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------------------------
// Controles del mapa en la barra superior (Explora vivo, portada tanda 1)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Mueve los controles que Mapplic crea dentro de `.mapplic-container` (acercar/alejar `.mapplic-zoom-buttons`, reencuadrar
 * `.mapplic-clear-button` y pantalla completa `.mapplic-fullscreen-button`) al grupo `#pv-controles-mapa` de la barra superior
 * (partials/barra-superior.blade.php), en ese orden. Los nodos se MUEVEN, no se copian: conservan sus clases y los
 * manejadores de Mapplic (que guarda referencias jQuery), así que tutorial.js y las pruebas siguen encontrándolos.
 *
 * Mapplic los crea de forma asíncrona (tras cargar el JSON), por eso se observa el DOM de #mapplic hasta que aparecen los
 * tres (el de pantalla completa puede no existir si mapplic.css/JS lo omite: se usa un plazo de 15 s y se mueve lo que haya).
 * A zoom y reencuadrar se les añade el icono del sprite inline (#i-zoom-in, #i-zoom-out, #i-refresh); el de pantalla
 * completa conserva su icono por máscara CSS porque cambia a «reducir» en pantalla completa (css/ev/piel-mapplic.css §4).
 */
function moverControlesAlaBarra() {
    const destino = document.getElementById('pv-controles-mapa');
    const mapa = document.getElementById('mapplic');
    if (!destino || !mapa) return;

    /** Icono del sprite como <svg><use/></svg>. */
    const icono = (id) => $('<svg class="pv-ico" aria-hidden="true"><use href="#' + id + '"></use></svg>');
    /** Etiquetas accesibles: los controles de Mapplic son enlaces vacíos sin nombre. */
    const etiquetar = ($el, texto) => $el.attr({ 'aria-label': texto, title: texto, role: 'button' });

    let hecho = false;
    const intentar = () => {
        if (hecho) return true;
        const $zoom = $('.mapplic-zoom-buttons', mapa);
        const $clear = $('.mapplic-clear-button', mapa);
        const $full = $('.mapplic-fullscreen-button', mapa);
        if (!$zoom.length || !$clear.length || !$full.length) return false;
        hecho = true;

        $zoom.find('.mapplic-zoomin-button').append(icono('i-zoom-in'));
        $zoom.find('.mapplic-zoomout-button').append(icono('i-zoom-out'));
        $clear.append(icono('i-refresh'));
        etiquetar($zoom.find('.mapplic-zoomin-button'), 'Acercar');
        etiquetar($zoom.find('.mapplic-zoomout-button'), 'Alejar');
        etiquetar($clear, 'Reencuadrar el mapa');
        etiquetar($full, 'Pantalla completa');

        $(destino).append($zoom, $clear, $full);
        return true;
    };

    if (intentar()) return;
    const observador = new MutationObserver(() => { if (intentar()) observador.disconnect(); });
    observador.observe(mapa, { childList: true, subtree: true });
    setTimeout(() => observador.disconnect(), 15000);
}


/**
 * Enlaza los controles comunes del mapa: la ventana de ejemplo `.editor-window` (resto del demo de Mapplic) y las
 * pestañas del menú de la ficha de departamento (`.bhoechie-tab-*`).
 *
 * Cada página la llama desde su `$(document).ready` justo DESPUÉS de `$('#mapplic').mapplic(...)`, el mismo orden que
 * tenían los scripts inline originales.
 */
function enlazarControlesMapa() {
    $('.usage').click(function (e) {
        e.preventDefault();
        $('.editor-window').slideToggle(200);
    });
    $('.editor-window .window-mockup').click(function () {
        $('.editor-window').slideUp(200);
    });

    // Contrato POSICIONAL (no cambiar): el n-ésimo enlace conmuta el n-ésimo `.bhoechie-tab-content`.
    $("div.bhoechie-tab-menu>div.list-group>a").click(function (e) {
        e.preventDefault();
        $(this).siblings('a.active').removeClass("active");
        $(this).addClass("active");
        var index = $(this).index();
        $("div.bhoechie-tab>div.bhoechie-tab-content").removeClass("active");
        $("div.bhoechie-tab>div.bhoechie-tab-content").eq(index).addClass("active");
        // Accesibilidad y barra horizontal: aria-selected, tabindex itinerante y pestaña activa visible.
        sincronizarBarraSeccionesFicha();
    });

    enlazarBarraSeccionesFicha();
}

// ---------------------------------------------------------------------------------------------------------------
// Barra horizontal de secciones de la ficha (#modal_sitios .bhoechie-tab-menu)
//
// Son ~15 pestañas en una sola fila con scroll horizontal. Esta parte añade, SIN cambiar el conmutador de arriba:
//   - flechas izquierda/derecha que se deshabilitan en los extremos y degradados (clases `ev-mas-izq`/`ev-mas-der`
//     del contenedor, que usa piel-ficha.css) cuando queda contenido por desplazar;
//   - la pestaña activa siempre centrada/visible (sin animación si el usuario pide menos movimiento);
//   - desplazamiento NATURAL: rueda vertical → horizontal, arrastre con el ratón (con umbral; sin disparar el clic de la
//     pestaña tras arrastrar) y táctil nativo (overflow-x + touch-action:pan-x, ver piel-ficha.css §1.3);
//   - teclado del patrón WAI-ARIA «tabs»: ←/→/Inicio/Fin con tabindex itinerante (solo la activa está en el orden de
//     tabulación) y activación automática al mover el foco.
// Solo actúa en la portada (en los mapas temáticos no existe la ficha y todo queda en no-op).
// ---------------------------------------------------------------------------------------------------------------

/** Distancia (px) bajo la cual se considera que el scroll está en un extremo (evita fallos por subpíxeles). */
var FICHA_BARRA_UMBRAL = 2;

/** @returns {HTMLElement|null} La lista desplazable de pestañas (`div.list-group`) de la ficha. */
function listaSeccionesFicha() {
    return document.querySelector('div.bhoechie-tab-menu > div.list-group');
}

/** @returns {boolean} true si el usuario pidió reducir el movimiento (prefers-reduced-motion). */
function prefiereMovimientoReducido() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Centra la pestaña activa en la barra con un cálculo explícito (scrollIntoView movería también el scroll vertical
 * del panel y de la página). Si la ficha no es visible (ancho 0) no hace nada: se repite al abrirla.
 * @param {boolean} [instantaneo] true para saltar sin animación (apertura de la ficha).
 */
function centrarSeccionActivaFicha(instantaneo) {
    var lista = listaSeccionesFicha();
    var activa = lista ? lista.querySelector('a.active') : null;
    if (!activa) return;
    var rl = lista.getBoundingClientRect();
    var ra = activa.getBoundingClientRect();
    if (!rl.width) return;
    var destino = lista.scrollLeft + (ra.left + ra.width / 2) - (rl.left + rl.width / 2);
    lista.scrollTo({
        left: Math.max(0, Math.min(destino, lista.scrollWidth - lista.clientWidth)),
        behavior: (instantaneo || prefiereMovimientoReducido()) ? 'auto' : 'smooth'
    });
}

/**
 * Recalcula, según el scroll actual, las flechas (disabled) y los degradados de los bordes. Se llama al hacer scroll,
 * al cambiar el tamaño y al abrir/ampliar la ficha.
 */
function actualizarBarraSeccionesFicha() {
    var lista = listaSeccionesFicha();
    if (!lista) return;
    var menu = lista.parentElement;
    var flechaIzq = document.getElementById('ev_ficha_flecha_izq');
    var flechaDer = document.getElementById('ev_ficha_flecha_der');
    var maximo = lista.scrollWidth - lista.clientWidth;
    var hayIzq = lista.scrollLeft > FICHA_BARRA_UMBRAL;
    var hayDer = lista.scrollLeft < maximo - FICHA_BARRA_UMBRAL;

    menu.classList.toggle('ev-mas-izq', hayIzq);
    menu.classList.toggle('ev-mas-der', hayDer);
    [[flechaIzq, hayIzq], [flechaDer, hayDer]].forEach(function (par) {
        var boton = par[0];
        if (!boton) return;
        // Un botón deshabilitado pierde el foco: se devuelve a la pestaña activa para no dejar al teclado «en el aire».
        if (!par[1] && document.activeElement === boton) {
            var activa = lista.querySelector('a.active');
            if (activa) activa.focus({ preventScroll: true });
        }
        boton.disabled = !par[1];
    });
}

/**
 * Sincroniza la accesibilidad con la pestaña activa (`.active`, que gobiernan el conmutador y `quitarActive()` de
 * verMas.js): aria-selected y tabindex itinerante (0 solo en la activa), y la deja visible en la barra.
 * @param {boolean} [instantaneo] true para centrar sin animación.
 */
function sincronizarBarraSeccionesFicha(instantaneo) {
    var lista = listaSeccionesFicha();
    if (!lista) return;
    lista.querySelectorAll('a[role="tab"]').forEach(function (enlace) {
        var activa = enlace.classList.contains('active');
        enlace.setAttribute('aria-selected', activa ? 'true' : 'false');
        enlace.setAttribute('tabindex', activa ? '0' : '-1');
    });
    centrarSeccionActivaFicha(instantaneo);
    actualizarBarraSeccionesFicha();
}

/** Enlaza flechas, scroll, tamaño y teclado de la barra de secciones (una sola vez; no-op sin la ficha). */
function enlazarBarraSeccionesFicha() {
    var lista = listaSeccionesFicha();
    if (!lista || lista.dataset.enlazada === '1') return;
    lista.dataset.enlazada = '1';

    lista.addEventListener('scroll', actualizarBarraSeccionesFicha, { passive: true });
    if (window.ResizeObserver) {
        new ResizeObserver(actualizarBarraSeccionesFicha).observe(lista);
    } else {
        window.addEventListener('resize', actualizarBarraSeccionesFicha);
    }

    // Rueda: el movimiento vertical se convierte en horizontal SOLO si hay recorrido en esa dirección (en los extremos no
    // se intercepta). Listener NO pasivo y acotado a la barra: no desplaza el panel de contenido (el modal ya tiene
    // overflow oculto) y, al no estar la ficha dentro de `.mapplic-layer`, tampoco llega al zoom del mapa. Un gesto
    // horizontal (trackpad, deltaX dominante) lo gestiona el navegador de forma nativa.
    lista.addEventListener('wheel', function (evento) {
        if (Math.abs(evento.deltaX) > Math.abs(evento.deltaY)) return;
        var paso = evento.deltaMode === 1 ? evento.deltaY * 16 : evento.deltaY;   // 1 = líneas (algunos ratones/Firefox)
        var maximo = lista.scrollWidth - lista.clientWidth;
        if (!paso || (paso < 0 && lista.scrollLeft <= 0) || (paso > 0 && lista.scrollLeft >= maximo)) return;
        evento.preventDefault();
        lista.scrollLeft += paso;
    }, { passive: false });

    // Arrastre con el ratón (el táctil ya es nativo). Hasta pasar ARRASTRE_UMBRAL px NO se captura el puntero, así un clic
    // normal sigue llegando a la pestaña; al pasarlo se captura, se desactiva el scroll-snap (clase `ev-arrastrando`, que
    // estorbaría al arrastre) y se cancela el clic que el navegador genera al soltar.
    var ARRASTRE_UMBRAL = 5;
    var arrastre = null;   // { id, x, izq, activo }
    var clicSuprimible = false;
    lista.addEventListener('pointerdown', function (evento) {
        if (evento.pointerType !== 'mouse' || evento.button !== 0) return;
        arrastre = { id: evento.pointerId, x: evento.clientX, izq: lista.scrollLeft, activo: false };
    });
    lista.addEventListener('pointermove', function (evento) {
        if (!arrastre || evento.pointerId !== arrastre.id) return;
        var dx = evento.clientX - arrastre.x;
        if (!arrastre.activo) {
            if (Math.abs(dx) <= ARRASTRE_UMBRAL) return;
            arrastre.activo = true;
            lista.classList.add('ev-arrastrando');
            lista.setPointerCapture(evento.pointerId);
        }
        lista.scrollLeft = arrastre.izq - dx;
    });
    var terminarArrastre = function (evento) {
        if (!arrastre || evento.pointerId !== arrastre.id) return;
        if (arrastre.activo) {
            clicSuprimible = true;
            setTimeout(function () { clicSuprimible = false; }, 0);   // el click llega justo después del pointerup
            lista.classList.remove('ev-arrastrando');
        }
        arrastre = null;
    };
    lista.addEventListener('pointerup', terminarArrastre);
    lista.addEventListener('pointercancel', terminarArrastre);
    lista.addEventListener('click', function (evento) {
        if (clicSuprimible) { evento.preventDefault(); evento.stopImmediatePropagation(); }
    }, true);
    lista.addEventListener('dragstart', function (evento) { evento.preventDefault(); });   // los <a href> se arrastran de forma nativa

    // Flechas: avanzan ~70 % del ancho visible (siempre dejan a la vista alguna pestaña ya conocida).
    [['ev_ficha_flecha_izq', -1], ['ev_ficha_flecha_der', 1]].forEach(function (par) {
        var boton = document.getElementById(par[0]);
        if (!boton) return;
        boton.addEventListener('click', function () {
            lista.scrollBy({
                left: par[1] * Math.max(120, lista.clientWidth * 0.7),
                behavior: prefiereMovimientoReducido() ? 'auto' : 'smooth'
            });
        });
    });

    // Teclado (patrón «tabs» de WAI-ARIA con activación automática).
    lista.addEventListener('keydown', function (evento) {
        var actual = evento.target.closest ? evento.target.closest('a[role="tab"]') : null;
        if (!actual) return;
        var enlaces = Array.prototype.slice.call(lista.querySelectorAll('a[role="tab"]'));
        var posicion = enlaces.indexOf(actual);
        var destino = null;
        if (evento.key === 'ArrowRight') destino = enlaces[(posicion + 1) % enlaces.length];
        else if (evento.key === 'ArrowLeft') destino = enlaces[(posicion - 1 + enlaces.length) % enlaces.length];
        else if (evento.key === 'Home') destino = enlaces[0];
        else if (evento.key === 'End') destino = enlaces[enlaces.length - 1];
        else if (evento.key === ' ') destino = actual;   // el Enter ya lo activa el propio <a>; el espacio no
        if (!destino) return;
        evento.preventDefault();
        destino.click();   // lanza el conmutador de arriba (que sincroniza aria/tabindex y centra la pestaña)
        destino.focus({ preventScroll: true });
    });

    sincronizarBarraSeccionesFicha(true);
}

// ---------------------------------------------------------------------------------------------------------------
// Visores de video e imágenes (los abre verMas.js al pulsar los botones de un lugar)
// ---------------------------------------------------------------------------------------------------------------

/** Abre el visor de video con el enlace del atributo `link-video` del botón pulsado. */
function verVideo(elemento) {
    var link = elemento.getAttribute("link-video");
    document.getElementById("video_punto").setAttribute("src", link);

    $('#contenedorVideo').css('display', 'block');
    setTimeout(() => {
        $('#contenedorVideo').css('opacity', '1');
    }, 50)
}

/**
 * Carpeta base (con «/» final) de las imágenes del carrusel de un lugar.
 * En etnias y parques la plantilla lleva «{carpeta}», que se sustituye por el atributo `carpeta` del botón.
 */
function carpetaDeImagenes(elemento) {
    var base = String(EXPLORA_MAPA_CFG.carpetaImagenes || '');
    // asset() quita la barra final y puede codificar las llaves: se normaliza antes de sustituir.
    base = base.replace(/%7Bcarpeta%7D/i, '{carpeta}');
    if (base.indexOf('{carpeta}') !== -1) {
        base = base.replace('{carpeta}', elemento.getAttribute("carpeta"));
    }
    return base.replace(/\/*$/, '/');
}

/** Abre el carrusel con las imágenes (lista separada por comas en el atributo `link-imagenes`). */
function verImagenes(elemento) {
    var link = elemento.getAttribute("link-imagenes");
    var linksArray = link.split(',');
    var carpeta = carpetaDeImagenes(elemento);

    $('#carouselExampleIndicators').empty();

    for (var i = 0; i < linksArray.length; i++) {
        var carouselItem = $('<div class="carousel-item"></div>');
        if (i === 0) {
            carouselItem.addClass('active');
        }
        var img = $('<img class="d-block imagen-carrusel">');
        img.attr('src', carpeta + linksArray[i]);
        carouselItem.append(img);
        $('#carouselExampleIndicators').append(carouselItem);
    }

    $('#contenedorImagenes').css('display', 'block');
    setTimeout(() => {
        $('#contenedorImagenes').css('opacity', '1');
    }, 50)
}

/** Cierra el carrusel con un fundido de 0,5 s. */
function cerrarImagenes() {
    $('#contenedorImagenes').css('opacity', '0');
    setTimeout(() => {
        $('#contenedorImagenes').css('display', 'none');
    }, 500)
}

/** Cierra el visor de video con un fundido de 0,5 s. */
function cerrarVideo() {
    $('#contenedorVideo').css('opacity', '0');
    setTimeout(() => {
        $('#contenedorVideo').css('display', 'none');
    }, 500)
}

// ---------------------------------------------------------------------------------------------------------------
// Menú de accesibilidad
// ---------------------------------------------------------------------------------------------------------------

/**
 * Abre o cierra el menú de accesibilidad y mantiene `aria-expanded` del botón #btn_menu_accesibilidad (Fase 17F-C).
 *
 * En la portada (Explora vivo) no hay panel heredado #menuAccesibilidad sino un <dialog> (partials/dialogo-accesibilidad):
 * se delega en window.ExploraAccesibilidad (js/ev/accesibilidad-portada.js), que también mantiene aria-expanded.
 *
 * @param {boolean} [forzarAbierto] true abre y false cierra; sin argumento alterna (comportamiento de siempre).
 */
function toggleMenuAccesibilidad(forzarAbierto) {
    const menu = document.getElementById('menuAccesibilidad');
    if (!menu) {
        if (window.ExploraAccesibilidad) {
            window.ExploraAccesibilidad.alternar(forzarAbierto);
        }
        return;
    }
    const abierto = typeof forzarAbierto === 'boolean'
        ? menu.classList.toggle('activo', forzarAbierto)
        : menu.classList.toggle('activo');
    const boton = document.getElementById('btn_menu_accesibilidad');
    if (boton) {
        boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    }
}

// Escape cierra el menú de accesibilidad si está abierto y devuelve el foco a su botón (Fase 17F-C).
document.addEventListener('keydown', function (evento) {
    if (evento.key !== 'Escape') {
        return;
    }
    const menu = document.getElementById('menuAccesibilidad');
    if (menu && menu.classList.contains('activo')) {
        toggleMenuAccesibilidad(false);
        const boton = document.getElementById('btn_menu_accesibilidad');
        if (boton) {
            boton.focus();
        }
    }
});

let tamanoTextoActual = 16; // Tamaño base del texto

/** Aumenta 3 px el tamaño del texto de la página. */
function aumentarFuente() {
    tamanoTextoActual += 3;
    const elementos = document.querySelectorAll('body h1, body h2, body h3, body h4, body h5, body h6, body p, body label, body input, body span, body strong, body li');
    elementos.forEach(elemento => {
        elemento.style.fontSize = `${tamanoTextoActual}px`;
    });
}

/** Disminuye 3 px el tamaño del texto de la página. */
function disminuirFuente() {
    tamanoTextoActual -= 3;
    const elementos = document.querySelectorAll('body h1, body h2, body h3, body h4, body h5, body h6, body p, body label, body input, body span, body strong, body li');
    elementos.forEach(elemento => {
        elemento.style.fontSize = `${tamanoTextoActual}px`;
    });
}

/** Activa o desactiva el modo dislexia (tipografía especial, definida en css/general.css). */
function toggleDislexia() {
    document.body.classList.toggle('modo-dislexia');
}


// ---------------------------------------------------------------------------------------------------------------
// Selector de mapas (#modalOpcionesAtlas, partials/modal-tipo-mapa): mapa actual y teclado
// ---------------------------------------------------------------------------------------------------------------

/**
 * Marca en el selector de mapas el que se está viendo (clase `is-actual`, aria-current y «Estás aquí» para lectores) y
 * permite activar las tarjetas con Enter o Espacio (son `div role="button"` con onclick: sin esto solo respondían al ratón).
 * La clave de cada tarjeta es su segunda clase (general, hidrico, coordilleras, climatico, parques_naturales, etnias);
 * la del mapa actual sale de `EXPLORA_MAPA.slug` ('inicio' = general, 'vertientes' = hidrico).
 */
document.addEventListener('DOMContentLoaded', function () {
    var tarjetas = document.querySelectorAll('#modalOpcionesAtlas .opcion_atlas');
    if (!tarjetas.length) return;
    var clave = { inicio: 'general', vertientes: 'hidrico' }[EXPLORA_MAPA_CFG.slug] || EXPLORA_MAPA_CFG.slug;

    tarjetas.forEach(function (tarjeta) {
        if (clave && tarjeta.classList.contains(clave)) {
            tarjeta.classList.add('is-actual');
            tarjeta.setAttribute('aria-current', 'true');
            var etiqueta = document.createElement('span');
            etiqueta.className = 'opcion_atlas__actual';
            etiqueta.textContent = 'Estás aquí';
            tarjeta.appendChild(etiqueta);
        }
        tarjeta.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            tarjeta.click();
        });
    });
});
