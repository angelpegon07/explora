/**
 * Arranque mínimo del panel (sustituye a app-assets/js/demo.js, que era solo de demostración de la plantilla).
 *
 * De demo.js el panel solo usaba dos inicializaciones; el resto (selector de skins, barra de ajustes, layout de demostración) no
 * se usa, y su manejador `$('[data-theme]').on('click', preventDefault)` llegó a bloquear TODOS los enlaces del panel cuando la
 * piel «Explora vivo» puso `data-theme` en <html>. Por eso ya no se carga demo.js ni hace falta el parche que lo deshacía.
 *
 * Requiere jQuery y template.js (plugins pushMenu y, si existe, controlSidebar) cargados antes.
 */
jQuery(function ($) {
    'use strict';

    // Botón «Mostrar u ocultar el menú lateral».
    if ($.fn.pushMenu) {
        $('[data-toggle="push-menu"]').pushMenu();
    }

    // Barra lateral de control: el panel actual no la tiene; se inicia solo si alguna vista la añade.
    if ($.fn.controlSidebar && $('[data-toggle="control-sidebar"]').length) {
        $('[data-toggle="control-sidebar"]').controlSidebar();
    }

    // Tooltips de Bootstrap en los elementos que los piden.
    if ($.fn.tooltip) {
        $('[data-toggle="tooltip"]').tooltip();
    }
});
