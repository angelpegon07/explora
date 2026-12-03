/**
 * JS propio de las páginas de mapas temáticos (climatico, coordilleras, etnias, parques_naturales, vertientes): el panel
 * «Dato de interés» (solo climatico) y la inicialización de Mapplic con las opciones temáticas.
 *
 * Lo común con la portada (acordeón, modales, visores, accesibilidad, ocultar niveles) está en `mapa-comun.js`, que se
 * carga ANTES y de donde se toma `EXPLORA_MAPA_CFG` (la configuración `window.EXPLORA_MAPA` que imprime la vista
 * `mapas/tematico.blade.php`; ver su descripción en mapa-comun.js).
 *
 * Script CLÁSICO: las funciones son globales porque el HTML las invoca con `onclick="..."`.
 */

/**
 * Panel «Dato de interés» (solo climatico): lo desliza dentro de la pantalla (right: 20%) o lo esconde
 * (right: -800px). Si la página no lo tiene (#dato_interes ausente) no hace nada.
 */
function mostrarCerrarDatoInteres() {
    var datoInteres = document.getElementById("dato_interes");
    if (!datoInteres) return;
    if (datoInteres.style.right == "20%") {
        datoInteres.style.right = "-800px";
    } else {
        datoInteres.style.right = "20%";
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Mapplic. Las opciones son EXACTAMENTE las de los HTML originales (también startScale/minZoom/maxZoom, que pueden
// no tener efecto en esta versión de Mapplic: no se «arreglan» aquí). Solo cambian `source` y `variante`.
// ---------------------------------------------------------------------------------------------------------------
$(document).ready(function () {
    var opcionesMapplic = {};
    // `variante` va primero, como en el HTML original de vertientes.
    if (EXPLORA_MAPA_CFG.variante) {
        opcionesMapplic.variante = EXPLORA_MAPA_CFG.variante;
    }
    opcionesMapplic.source = EXPLORA_MAPA_CFG.json;
    Object.assign(opcionesMapplic, {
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
        minscale: 1.4,
        zoom: true,
        searchdescription: true,
        searcheverywhere: true,
        thumbholder: true,
        hovertipdesc: true,
        alphabetical: true,
        startScale: 1.4,
        minZoom: 1.4,
        maxZoom: 20,
        // Explora vivo: permite alejar hasta ver el mapa ENTERO (encuadre «contain» bajo la barra superior y a la derecha del
        // panel «Categorías»); ver `alejar` en mapplic/mapplic_generico.js. El encuadre inicial y «Reencuadrar» siguen siendo el que cubre.
        alejar: true,
    });
    $('#mapplic').mapplic(opcionesMapplic);

    // Barra superior (Explora vivo): los controles del mapa pasan a ella (mapa-comun.js) y el buscador y el panel
    // «Categorías» los coloca categorias-portada.js, como en la portada.
    moverControlesAlaBarra();
    if (window.ExploraCategorias) window.ExploraCategorias.iniciar();

    // `.usage` y pestañas de la ficha (mapa-comun.js), tras iniciar Mapplic como en el original.
    enlazarControlesMapa();

    if (EXPLORA_MAPA_CFG.datoInteres) abrirDatoInteresTrasElAviso();
});

/**
 * Mapa climático: el panel «Dato de interés» se abría al cerrar el modal de pantalla completa (sus dos botones llamaban a
 * mostrarCerrarDatoInteres()). El aviso nuevo (#myModal, partials/aviso-pantalla-completa) es una <section hidden> que
 * js/ev/aviso-inicio.js muestra y oculta, así que se espera a que vuelva a quedar oculta. Si el usuario eligió «No mostrar más»
 * ('ev-pv-welcome' = 'hidden') el aviso no aparece nunca y el panel se abre al cargar el mapa.
 */
function abrirDatoInteresTrasElAviso() {
    var aviso = document.getElementById('myModal');
    var abierto = false;
    var abrir = function () {
        if (abierto) return;
        abierto = true;
        mostrarCerrarDatoInteres();
    };
    var sinAviso = false;
    try { sinAviso = window.localStorage.getItem('ev-pv-welcome') === 'hidden'; } catch (e) { /* sin localStorage */ }
    if (!aviso || sinAviso) { window.setTimeout(abrir, 1500); return; }

    var visto = !aviso.hidden;
    new MutationObserver(function () {
        if (!aviso.hidden) { visto = true; return; }
        if (visto) abrir();
    }).observe(aviso, { attributes: true, attributeFilter: ['hidden'] });
}
