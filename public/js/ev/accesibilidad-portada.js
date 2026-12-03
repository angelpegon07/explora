/**
 * Explora vivo · public/js/ev/accesibilidad-portada.js
 * Diálogo de accesibilidad de la portada (maqueta portada.js, «Diálogo de accesibilidad»).
 *
 * Gobierna el <dialog id="contenido_menu_accesibilidad"> de partials/dialogo-accesibilidad.blade.php:
 *   · Tamaño del texto  → `font-size` de <html> en % (SIZES). Todo lo que mide en rem (la piel Explora vivo) escala con él.
 *   · Modo dislexia     → atributo data-ev-dislexia="1" en <html> (css/ev/piel-portada.css §7).
 *   · Contraste alto    → atributo data-ev-contraste="1" en <html> (css/ev/piel-portada.css §7).
 *   · Empezar tour      → cierra el diálogo y llama a iniciarTour('inicio') (driver/tutorial.js).
 *   · Restablecer       → 100 %, sin dislexia ni contraste.
 * Las preferencias se guardan en localStorage 'ev-a11y' ({size, dys, con}). Un script inline del <head> de inicio.blade.php
 * las aplica ANTES del primer pintado (sin parpadeo); este archivo las vuelve a aplicar y sincroniza los controles.
 *
 * API pública (la usan mapa-comun.js → toggleMenuAccesibilidad() y driver/tutorial.js):
 *   window.ExploraAccesibilidad.abrir() / cerrar() / alternar(forzarAbierto?) / estaAbierto()
 * El botón #btn_menu_accesibilidad (barra superior) refleja el estado en aria-expanded.
 *
 * Abre y cierra con EV.openDialog/closeDialog (js/ev/ui.js, cargado antes): animación, foco al título y retorno del foco al
 * botón. ui.js solo enlaza Escape y el clic en el fondo para `dialog.ev-dialog`; este diálogo usa la clase `pv-dlg` (la piel
 * de la portada no carga components.css, incompatible con Bootstrap), así que esos dos cierres se enlazan aquí.
 * localStorage siempre con try/catch (puede lanzar en modo privado). Script clásico, sin dependencias.
 */
(function () {
    'use strict';

    var CLAVE = 'ev-a11y';
    /** Escalones de tamaño (% del tamaño base), los mismos de la maqueta. */
    var SIZES = [87.5, 100, 112.5, 125, 150];

    var root = document.documentElement;
    var dlg = document.getElementById('contenido_menu_accesibilidad');
    if (!dlg || dlg.tagName !== 'DIALOG') return; // página con el panel heredado: no aplica

    var boton = document.getElementById('btn_menu_accesibilidad');
    var $ = function (id) { return document.getElementById(id); };

    /** Estado actual de las preferencias. */
    var estado = leer();

    /**
     * Lee las preferencias guardadas, validando cada campo.
     * @returns {{size: number, dys: boolean, con: boolean}}
     */
    function leer() {
        var e = { size: 100, dys: false, con: false };
        try {
            var g = JSON.parse(window.localStorage.getItem(CLAVE) || '{}');
            if (g && typeof g === 'object') {
                e.size = SIZES.indexOf(g.size) >= 0 ? g.size : 100;
                // Solo `true` literal (igual que el script del <head>): un valor corrupto no activa nada.
                e.dys = g.dys === true;
                e.con = g.con === true;
            }
        } catch (err) { /* valores por defecto */ }
        return e;
    }

    /** Guarda las preferencias sin lanzar. */
    function guardar() {
        try { window.localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (err) { /* sin persistencia */ }
    }

    /** Aplica las preferencias a <html> y sincroniza los controles del diálogo. */
    function aplicar() {
        root.style.fontSize = estado.size === 100 ? '' : estado.size + '%';
        if (estado.dys) root.setAttribute('data-ev-dislexia', '1'); else root.removeAttribute('data-ev-dislexia');
        if (estado.con) root.setAttribute('data-ev-contraste', '1'); else root.removeAttribute('data-ev-contraste');

        $('pv-size-out').textContent = String(estado.size).replace('.', ',') + ' %';
        var i = SIZES.indexOf(estado.size);
        $('btn_disminuir_fuente').disabled = i <= 0;
        $('btn_aumentar_fuente').disabled = i >= SIZES.length - 1;
        $('pv-dys').checked = estado.dys;
        $('pv-con').checked = estado.con;
    }

    /** Aplica y guarda (tras cada cambio del usuario). */
    function cambiar() { aplicar(); guardar(); }

    /**
     * Sube o baja un escalón el tamaño del texto.
     * @param {number} paso +1 o -1.
     */
    function escalon(paso) {
        var i = SIZES.indexOf(estado.size) + paso;
        if (i < 0 || i >= SIZES.length) return;
        estado.size = SIZES[i];
        cambiar();
    }

    /** @returns {boolean} true si el diálogo está abierto. */
    function estaAbierto() { return dlg.open && !dlg.classList.contains('is-closing'); }

    /** Pone aria-expanded del botón de la barra según el estado real. */
    function sincronizarBoton() {
        if (boton) boton.setAttribute('aria-expanded', dlg.open ? 'true' : 'false');
    }

    /** Abre el diálogo (EV.openDialog si está, si no showModal). */
    function abrir() {
        if (dlg.open) return;
        if (window.EV) window.EV.openDialog(dlg); else dlg.showModal();
        sincronizarBoton();
    }

    /**
     * Cierra el diálogo; aria-expanded se actualiza con el evento `close`.
     * @param {boolean} [inmediato] true cierra sin animación. Lo usa iniciarSesion.js antes de abrir el modal de Bootstrap o
     *   la confirmación de SweetAlert: mientras dura la animación (~200 ms) el diálogo sigue en la capa superior y deja inerte
     *   el resto de la página, así que lo que se abre debajo no recibiría el foco ni lo que se escribe.
     */
    function cerrar(inmediato) {
        if (!dlg.open) return;
        if (inmediato === true || !window.EV) {
            dlg.classList.remove('is-closing');
            dlg.close();
            return;
        }
        window.EV.closeDialog(dlg);
    }

    /**
     * Abre o cierra el diálogo.
     * @param {boolean} [forzarAbierto] true abre, false cierra; sin argumento alterna.
     */
    function alternar(forzarAbierto) {
        var abrirlo = typeof forzarAbierto === 'boolean' ? forzarAbierto : !estaAbierto();
        if (abrirlo) abrir(); else cerrar();
    }

    // Controles
    $('btn_disminuir_fuente').addEventListener('click', function () { escalon(-1); });
    $('btn_aumentar_fuente').addEventListener('click', function () { escalon(1); });
    $('pv-dys').addEventListener('change', function (e) { estado.dys = e.target.checked; cambiar(); });
    $('pv-con').addEventListener('change', function (e) { estado.con = e.target.checked; cambiar(); });
    $('pv-a11y-reset').addEventListener('click', function () { estado = { size: 100, dys: false, con: false }; cambiar(); });
    $('pv-a11y-tour').addEventListener('click', function () {
        cerrar();
        // Se espera al final de la animación de cierre: driver.js no debe resaltar nada mientras el diálogo modal sigue abierto.
        var reducido = window.EV && window.EV.prefersReducedMotion();
        window.setTimeout(function () {
            if (typeof iniciarTour === 'function') iniciarTour((window.EXPLORA_MAPA && window.EXPLORA_MAPA.tutorial) || 'inicio');
        }, reducido ? 20 : 320);
    });

    // Escape (evento `cancel` nativo) y clic en el fondo: cerrar con animación (ui.js solo lo hace con `dialog.ev-dialog`).
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); cerrar(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) cerrar(); });
    dlg.addEventListener('close', sincronizarBoton);

    aplicar();

    window.ExploraAccesibilidad = { abrir: abrir, cerrar: cerrar, alternar: alternar, estaAbierto: estaAbierto };
})();
