/**
 * Explora vivo · public/js/ev/aviso-inicio.js
 * Aviso inicial de la portada («Explora a pantalla completa») — maqueta portada.js «Aviso inicial».
 *
 * Gestiona la sección #myModal (partials/aviso-pantalla-completa.blade.php), que NO es un modal de Bootstrap sino un aviso
 * no bloqueante de vidrio arriba a la derecha:
 *   · Activar    → pantallaCompleta() (mapa-comun.js) y cierra.
 *   · Tour       → cierra e inicia el recorrido guiado completo: iniciarTour('inicio') (driver/tutorial.js).
 *   · Ahora no   → cierra.
 *   · Escape     → cierra (solo si el foco está en el aviso o en el documento, para no competir con otros paneles).
 *   · Abrir un lugar del mapa (la tarjeta/tooltip de Mapplic) → lo cierra, porque tapa el mapa.
 *   · «No mostrar más» guarda localStorage 'ev-pv-welcome' = 'hidden' y se respeta en TODAS las vías de cierre.
 * Aparece DESPUÉS de la animación de carga del mapa (evento `explora:carga-terminada`, js/ev/cargando-mapa.js).
 * localStorage siempre con try/catch (puede lanzar en modo privado). Script clásico, sin dependencias salvo jQuery
 * (solo para escuchar el cierre por abrir un lugar).
 */
(function () {
    'use strict';

    var CLAVE = 'ev-pv-welcome';
    var aviso = document.getElementById('myModal');
    if (!aviso || aviso.classList.contains('modal')) return; // otra página con el modal de Bootstrap: no aplica

    var cerrado = false;

    /** Lee localStorage sin lanzar. @returns {string|null} */
    function leer() { try { return window.localStorage.getItem(CLAVE); } catch (e) { return null; } }
    /** Escribe en localStorage sin lanzar. */
    function guardar(v) { try { window.localStorage.setItem(CLAVE, v); } catch (e) { /* sin persistencia */ } }
    /** @returns {boolean} true si el usuario pidió no ver más el aviso. */
    function reducido() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    /** Muestra el aviso salvo que «No mostrar más» esté guardado. */
    function mostrar() {
        if (leer() === 'hidden' || cerrado) return;
        aviso.hidden = false;
        if (!reducido()) aviso.classList.add('is-in');
    }

    /**
     * Cierra el aviso (una sola vez). Respeta la casilla «No mostrar más» sea cual sea la vía de cierre.
     * Si el foco estaba dentro del aviso, lo pasa al buscador de Mapplic (o al cuerpo) para no perderlo.
     */
    function cerrar() {
        if (cerrado) return;
        cerrado = true;
        var casilla = document.getElementById('pv-w-never');
        if (casilla && casilla.checked) guardar('hidden');
        var teniaFoco = aviso.contains(document.activeElement);
        aviso.classList.remove('is-in');
        var ocultar = function () { aviso.hidden = true; };
        if (reducido()) { ocultar(); } else {
            aviso.classList.add('is-out');
            window.setTimeout(ocultar, 240);
        }
        if (teniaFoco) {
            var destino = document.querySelector('.mapplic-search-input');
            if (destino) destino.focus(); else document.body.focus();
        }
    }

    document.getElementById('pv-w-fs').addEventListener('click', function () {
        if (typeof pantallaCompleta === 'function') pantallaCompleta();
        cerrar();
    });
    document.getElementById('pv-w-tour').addEventListener('click', function () {
        cerrar();
        if (typeof iniciarTour === 'function') iniciarTour((window.EXPLORA_MAPA && window.EXPLORA_MAPA.tutorial) || 'inicio');
    });
    document.getElementById('pv-w-later').addEventListener('click', cerrar);

    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || aviso.hidden || cerrado) return;
        var a = document.activeElement;
        if (aviso.contains(a) || a === document.body) cerrar();
    });

    // Abrir un lugar (clic en el mapa o en la lista) muestra la tarjeta de Mapplic: el aviso deja de hacer falta.
    document.addEventListener('click', function (e) {
        if (cerrado || aviso.hidden) return;
        var t = e.target;
        if (t && t.closest && !aviso.contains(t) && t.closest('.mapplic-list-location, .mapplic-clickable, #mapplic svg a')) cerrar();
    });

    // El aviso espera a que termine la animación «Construyendo el mapa» (js/ev/cargando-mapa.js, que dispara
    // `explora:carga-terminada` al cerrarse, también por su tope de 15 s): así no compite con ella y aparece cuando el
    // mapa ya se ve. Si el cargador no existe o ya se cerró, se muestra de inmediato.
    var carga = document.getElementById('ev-carga-mapa');
    if (carga && !carga.hidden && !carga.classList.contains('is-out')) {
        document.addEventListener('explora:carga-terminada', mostrar, { once: true });
    } else {
        mostrar();
    }
})();
