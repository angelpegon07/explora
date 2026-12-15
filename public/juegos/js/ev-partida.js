/**
 * ev-partida.js
 * =============================================================================
 * Esqueleto de partida COMPARTIDO por los juegos nuevos (Parejas, Ordena la historia, Clasifica al vuelo):
 * tarjetas de categoría y de nivel, cambio de secciones, reloj, HUD del marco (#hud-stats) y fin de partida
 * (resultados + `guardar_resultado` de terminar_juego.js, que guarda el puntaje y muestra el Top 5).
 *
 * Marcado que espera (resources/views/juegos/partials/partida-nueva.blade.php + la sección #seccion-juego de cada vista):
 *   #seccion-categorias > #categorias-container      #seccion-niveles > #niveles-container
 *   #seccion-juego (con `.oculto` al inicio)         #seccion-resultados > #np-resultado-texto, #np-jugar-de-nuevo
 *   #np-contexto (opcional): se lleva bajo el título del encabezado (.jv-hud__ctx del marco)
 *   [data-hud="vidas"] (opcional): vidas o comprobaciones; se llevan a la bandeja del encabezado, junto al puntaje
 *   «Reiniciar» es el botón común del encabezado (#btn-reiniciar): vuelve a empezar con la misma categoría y nivel.
 *   (2026-12-15: se quitó el botón «Elegir otra categoría» de abajo; otra categoría se elige al terminar.)
 *
 * API (global `EvPartida`):
 *   iniciar({ juegoApi, categorias:[{nombre, desc}], niveles:[{nombre, desc, estrellas}], alEmpezar(categoria, nivel), alCancelar?() })
 *   actualizar({ texto?, puntaje? })   refresca el HUD (texto del juego a la izquierda y puntaje)
 *   segundos()                         segundos jugados (el reloj termina al llamar a terminar/cancelar)
 *   terminar(puntaje, mensaje)         cierra la partida: sonido y ventana final (guardar_resultado: estrellas, Top 5,
 *                                      «Jugar de nuevo» y «Volver al portal»). El tablero terminado queda de fondo; el panel
 *                                      #seccion-resultados (2026-12-14) solo sale si esa ventana no está disponible.
 *   cancelar()                         vuelve a elegir categoría sin guardar
 *   reiniciar()                        vuelve a empezar con la misma categoría y nivel, sin guardar
 *   categoria() / nivel()              lo elegido
 *
 * Todo el texto se pinta con textContent (los datos nunca van por innerHTML).
 * =============================================================================
 */
(function (global) {
    'use strict';

    var cfg = null;
    var estado = { categoria: '', nivel: '', inicio: 0, fin: 0, intervalo: null, jugando: false, guardado: null };
    var el = {};

    function $(id) { return document.getElementById(id); }

    /*
     * Aviso de pantalla completa: se pide EN CUANTO carga el guion, como en los demás juegos, y no al llegar los datos del
     * juego (antes la sección de categorías se veía vacía mientras cargaban, se ocultaba para el aviso y volvía a salir).
     * pantalla_completa.js va antes en todas las vistas; si faltara, iniciar() lo vuelve a intentar. (2026-12-14)
     */
    var aviso = typeof global.pantalla_completa === 'function' ? global.pantalla_completa() : null;

    function nodo(tag, clase, texto) {
        var e = document.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }

    function mostrar(seccion) {
        ['seccion-categorias', 'seccion-niveles', 'seccion-juego', 'seccion-resultados'].forEach(function (id) {
            var s = $(id);
            if (s) { s.classList.toggle('oculto', id !== seccion); }
        });
    }

    /** Tarjeta (botón) de categoría o de nivel con el marcado de piel-juego-nuevos.css. */
    function tarjeta(clase, nombre, desc, estrellas, dataCat) {
        var b = nodo('button', 'jv-choice ' + clase);
        b.type = 'button';
        if (dataCat) { b.dataset.cat = dataCat; }
        var caja = nodo('span', 'jv-choice__box');
        if (estrellas) {
            var st = nodo('span', 'jv-choice__stars');
            st.setAttribute('aria-hidden', 'true');
            for (var i = 0; i < estrellas; i++) {
                var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                svg.setAttribute('class', 'ev-icon ev-icon--sm');
                svg.setAttribute('focusable', 'false');
                var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
                use.setAttribute('href', '#i-star');
                svg.appendChild(use);
                st.appendChild(svg);
            }
            caja.appendChild(st);
        }
        caja.appendChild(nodo('span', 'jv-choice__name', nombre));
        caja.appendChild(nodo('span', 'jv-choice__desc', desc));
        b.appendChild(caja);
        return b;
    }

    function pintarCategorias() {
        el.cats.textContent = '';
        cfg.categorias.forEach(function (c, i) {
            var b = tarjeta('jv-choice--cat', c.nombre, c.desc, 0, String((i % 11) + 1));
            b.addEventListener('click', function () { elegirCategoria(c.nombre); });
            el.cats.appendChild(b);
        });
    }

    function elegirCategoria(nombre) {
        estado.categoria = nombre;
        el.nivs.textContent = '';
        cfg.niveles.forEach(function (n) {
            var b = tarjeta('', n.nombre, n.desc, n.estrellas, 0);
            b.addEventListener('click', function () { empezar(n.nombre); });
            el.nivs.appendChild(b);
        });
        mostrar('seccion-niveles');
        var primero = el.nivs.querySelector('button');
        if (primero) { primero.focus(); }
    }

    function formato(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

    function segundos() {
        var fin = estado.jugando ? Date.now() : (estado.fin || Date.now());
        return estado.inicio ? Math.max(0, Math.floor((fin - estado.inicio) / 1000)) : 0;
    }

    function pintarReloj() { if (el.reloj) { el.reloj.textContent = formato(segundos()); } }

    function pararReloj() {
        if (estado.intervalo) { clearInterval(estado.intervalo); estado.intervalo = null; }
        if (estado.jugando) { estado.fin = Date.now(); }
        estado.jugando = false;
    }

    /** Lleva el contexto (nivel · categoría) bajo el título del encabezado, en el sitio de .jv-hud__ctx del marco. */
    function subirContexto() {
        var ctx = $('np-contexto'), hueco = document.querySelector('.jv-hud__title .jv-hud__ctx');
        if (!ctx || !hueco || ctx === hueco) { return; }
        ctx.className = 'jv-hud__ctx';
        hueco.parentNode.replaceChild(ctx, hueco);
    }

    function construirHud() {
        var hud = $('hud-stats');
        if (!hud) { return; }
        var vidas = Array.prototype.slice.call(document.querySelectorAll('main [data-hud="vidas"]'));
        hud.textContent = '';
        el.texto = nodo('p', 'jv-hudtxt');
        var puntaje = nodo('div', 'jv-score');
        puntaje.appendChild(nodo('span', 'jv-score__lbl', 'Puntaje'));
        el.puntaje = nodo('span', 'ev-num', '0');
        el.puntaje.id = 'np-puntaje';
        puntaje.appendChild(el.puntaje);
        var timer = nodo('div', 'jv-timer');
        el.reloj = nodo('span', 'jv-timer__txt ev-num', '0:00');
        el.reloj.id = 'np-reloj';
        el.reloj.setAttribute('role', 'timer');
        el.reloj.setAttribute('aria-label', 'Tiempo de juego');
        timer.appendChild(el.reloj);
        hud.appendChild(el.texto);
        hud.appendChild(puntaje);
        vidas.forEach(function (v) { v.classList.add('jv-hud-vidas'); hud.appendChild(v); });
        hud.appendChild(timer);
        el.hud = hud;
    }

    function actualizar(o) {
        if (!el.hud) { return; }
        if (o.texto !== undefined) { el.texto.textContent = o.texto; }
        if (o.puntaje !== undefined) { el.puntaje.textContent = String(o.puntaje); }
    }

    function empezar(nivel) {
        estado.nivel = nivel;
        pararReloj();
        estado.inicio = Date.now();
        estado.fin = 0;
        estado.jugando = true;
        estado.guardado = null;
        mostrar('seccion-juego');
        if (el.hud) { el.hud.hidden = false; }
        actualizar({ texto: '', puntaje: 0 });
        pintarReloj();
        estado.intervalo = setInterval(pintarReloj, 500);
        cfg.alEmpezar(estado.categoria, estado.nivel);
    }

    function volverAElegir() {
        pararReloj();
        if (el.hud) { el.hud.hidden = true; }
        var ctx = $('np-contexto');
        if (ctx) { ctx.textContent = ''; } // vuelve a verse «Mundo X» bajo el título
        mostrar('seccion-categorias');
        var primero = el.cats.querySelector('button');
        if (primero) { primero.focus(); }
    }

    function cancelar() {
        estado.guardado = null; // si había una ventana final pendiente de abrirse, ya no se abre
        if (cfg.alCancelar) { cfg.alCancelar(); }
        volverAElegir();
    }

    /** «Reiniciar» del encabezado: en plena partida, otra con la misma categoría y nivel; si no, a elegir categoría. */
    function reiniciar() {
        var s = $('seccion-juego');
        estado.guardado = null; // si había una ventana final pendiente de abrirse, ya no se abre
        if (cfg.alCancelar) { cfg.alCancelar(); }
        if (estado.nivel && s && !s.classList.contains('oculto')) {
            empezar(estado.nivel);
            if (global.EVJuego) { global.EVJuego.anunciar('Partida reiniciada: ' + estado.nivel + ', ' + estado.categoria + '.'); }
        } else {
            volverAElegir();
        }
    }

    function sonido(ruta) {
        try {
            var a = new Audio(ruta);
            a.volume = 0.29;
            var p = a.play();
            if (p && p.catch) { p.catch(function () { /* el navegador puede bloquear el audio */ }); }
        } catch (e) { /* sin audio */ }
    }

    /** `logro`: parte del objetivo conseguida (0 a 1), para las estrellas del diálogo final. */
    function terminar(puntaje, mensaje, logro) {
        if (!estado.jugando) { return; } // una sola vez por partida (doble llamada o reinicio en vuelo)
        var seg = segundos();
        pararReloj();
        el.resultado.textContent = mensaje;
        sonido(puntaje > 0 ? '../sounds/victory.mp3' : '../sounds/game_over.mp3');
        if (typeof global.guardar_resultado !== 'function') {
            // Sin la ventana final (terminar_juego.js no cargó): panel propio con «Jugar de nuevo» y «Volver».
            if (cfg.alCancelar) { cfg.alCancelar(); }
            if (el.hud) { el.hud.hidden = true; }
            mostrar('seccion-resultados');
            var botonVolver = $('np-jugar-de-nuevo');
            if (botonVolver) { botonVolver.focus(); }
            return;
        }
        // La ventana final ya trae «Jugar de nuevo» y «Volver al portal»: no se muestra el panel de resultados (sobraba).
        // El tablero terminado se queda de fondo (sin limpiarlo) y la ventana se abre tras una pausa breve.
        var cat = estado.categoria, niv = estado.nivel, token = {};
        estado.guardado = token;
        setTimeout(function () {
            // Si la persona pulsó «Elegir otra categoría» en la pausa, no se abre la ventana sobre la partida nueva.
            if (estado.guardado !== token) { return; }
            global.guardar_resultado(cfg.juegoApi, puntaje, seg, niv, cat, logro);
        }, 500);
    }

    function iniciar(config) {
        cfg = config;
        el.cats = $('categorias-container');
        el.nivs = $('niveles-container');
        el.resultado = $('np-resultado-texto');
        subirContexto();
        construirHud();
        if (el.hud) { el.hud.hidden = true; }
        if (global.EVJuego && global.EVJuego.alReiniciar) { global.EVJuego.alReiniciar(reiniciar); }
        // Como los demás juegos: primero el aviso de pantalla completa (pantalla_completa.js; no pregunta si ya está en
        // pantalla completa, si el navegador no la soporta o si se marcó «No volver a preguntar») y después las categorías.
        mostrar(''); // nada a la vista mientras se pregunta (el marcado ya trae las categorías ocultas)
        var arrancar = function () { pintarCategorias(); mostrar('seccion-categorias'); };
        if (!aviso && typeof global.pantalla_completa === 'function') { aviso = global.pantalla_completa(); }
        if (aviso) { aviso.then(arrancar, arrancar); } else { arrancar(); }
        var j = $('np-jugar-de-nuevo');
        if (j) { j.addEventListener('click', function () { estado.guardado = null; volverAElegir(); }); }
    }

    global.EvPartida = {
        iniciar: iniciar,
        actualizar: actualizar,
        segundos: segundos,
        terminar: terminar,
        cancelar: cancelar,
        reiniciar: reiniciar,
        categoria: function () { return estado.categoria; },
        nivel: function () { return estado.nivel; }
    };
}(window));
