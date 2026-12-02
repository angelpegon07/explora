/**
 * JS propio de la PORTADA (`/`, vista `inicio`): el mapa general de departamentos.
 *
 * Lo común con los mapas temáticos (acordeón, modales, visores, accesibilidad, ocultar niveles) está en `mapa-comun.js`,
 * que se carga ANTES y de donde se toma `EXPLORA_MAPA_CFG` (configuración `window.EXPLORA_MAPA` impresa por la vista
 * `inicio.blade.php`; `json` es la URL absoluta de departamentos.json).
 *
 * Contiene: inicialización de Mapplic (versión `mapplic/mapplic.js`, no la genérica), el efecto de vuelo del búho
 * del test y el visor ampliado de las imágenes de la ficha.
 *
 * Script CLÁSICO: las funciones son globales porque el HTML las invoca con `onclick="..."`.
 */

// ---------------------------------------------------------------------------------------------------------------
// Mapplic. Las opciones son EXACTAMENTE las del index.html original (nótese `startscale` en minúscula y minscale 0.5,
// distintos de los mapas temáticos; no se «arreglan» aquí). Solo `source` pasa de relativa a absoluta.
// ---------------------------------------------------------------------------------------------------------------
$(document).ready(function () {
    $('#mapplic').mapplic({
        source: EXPLORA_MAPA_CFG.json,
        mapfill: true,
        height: 560,
        animate: true,
        sidebar: true,
        search: true,
        minimap: false,
        locations: true,
        deeplinking: true,
        fullscreen: true,
        hovertip: true,
        developer: true,
        maxscale: 20,
        minscale: 0.5,
        zoom: true,
        searchdescription: true,
        searcheverywhere: true,
        thumbholder: true,
        hovertipdesc: true,
        alphabetical: true,
        // Portada: permite alejar hasta ver el mapa entero (encuadre «contain»); ver `alejar` en mapplic.js.
        alejar: true,
        startscale: 0.9
    });

    // Portada tanda 1: los controles del mapa pasan a la barra superior (los crea Mapplic cuando carga el JSON).
    moverControlesAlaBarra();
    // Tanda 2: buscador a la barra superior y panel «Categorías» (js/ev/categorias-portada.js).
    if (window.ExploraCategorias) window.ExploraCategorias.iniciar();

    // `.usage` y pestañas de la ficha (mapa-comun.js), tras iniciar Mapplic como en el original.
    enlazarControlesMapa();
});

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

// ---------------------------------------------------------------------------------------------------------------
// Búho del test: al pulsar «Comenzar Evaluación» vuela 2 s (clase `flying`, animada en css/utilidad.css).
// ---------------------------------------------------------------------------------------------------------------
document.getElementById('boton_comenzar').addEventListener('click', function () {
    const owl = this.querySelector('.owl');
    owl.classList.add('flying');

    setTimeout(() => {
        owl.classList.remove('flying');
    }, 2000);
});

// ---------------------------------------------------------------------------------------------------------------
// Visor ampliado de las imágenes de la ficha (.containerImagenContenido, parcial `lightbox-imagen`)
// ---------------------------------------------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
    // Selecciona todas las imágenes dentro de .bhoechie-tab-content
    const containers = document.querySelectorAll('.bhoechie-tab-content');

    containers.forEach(container => {
        container.addEventListener('click', function (e) {
            if (e.target.tagName === 'IMG') {
                // Acción al hacer clic en una imagen: se muestra ampliada con un fundido.
                $('.containerImagenContenido').css('display', 'flex');
                $('#imagenModalContenido').attr('src', e.target.src);
                setTimeout(() => {
                    $('.containerImagenContenido').css('opacity', '1');
                }, 100)
            }
        });
    });
});

/** Cierra el visor ampliado con un fundido de 0,6 s. */
function cerrarImagenContenido() {
    $('.containerImagenContenido').css('opacity', '0');
    setTimeout(() => {
        $('.containerImagenContenido').css('display', 'none');
    }, 600)
}
