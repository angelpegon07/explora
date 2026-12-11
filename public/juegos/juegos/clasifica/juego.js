/**
 * clasifica/juego.js — «Clasifica al vuelo» (reflejos).
 * =============================================================================
 * Cae una tarjeta a la vez; se envía a su región natural antes de que llegue al fondo. Tres vidas: se pierde una al
 * equivocarse o al dejar que la tarjeta llegue al fondo. Cada acierto vale 10 puntos.
 *
 * Azar: las tarjetas de cada partida se sortean con EvAzar.elegirSinRepetir (clave = categoría + nivel), de modo que NO se
 * repiten las de la partida anterior mientras el banco alcance; el orden se baraja con Fisher-Yates y, en Principiante,
 * las 3 regiones en juego se sortean entre las 5. La posición horizontal de cada tarjeta también es aleatoria.
 *
 * Dificultad: la caída dura `inicio` ms y se acorta `paso` ms por tarjeta hasta `minimo`.
 * Movimiento reducido (prefers-reduced-motion): la tarjeta NO cae; aparece quieta y espera la respuesta (sin vidas por tiempo).
 * La caída se pausa mientras la pestaña está oculta. El esqueleto (categoría → nivel → HUD → resultados → guardar resultado)
 * lo pone EvPartida (public/juegos/js/ev-partida.js).
 *
 * Accesibilidad: #np-campo es una región aria-live (anuncia cada tarjeta nueva); el resultado de cada respuesta se anuncia en
 * #np-estado. Se responde con los botones de región o con las teclas 1–N. Todo el texto se pinta con textContent.
 * =============================================================================
 */
(function () {
    'use strict';

    var REGIONES = ['Andina', 'Caribe', 'Pacífica', 'Orinoquía', 'Amazonía'];
    var NIVELES = {
        Principiante: { regiones: 3, tarjetas: 12, inicio: 9000, minimo: 6000, paso: 300 },
        Experto: { regiones: 5, tarjetas: 20, inicio: 6500, minimo: 3500, paso: 150 }
    };
    var VIDAS = 3;
    var PUNTOS = 10;
    var PAUSA_ENTRE_TARJETAS = 450;

    var campo = document.getElementById('np-campo');
    var contenedorRegiones = document.getElementById('np-regiones');
    var estado = document.getElementById('np-estado');
    var contexto = document.getElementById('np-contexto');
    var vidasEl = document.getElementById('np-vidas');
    var seccionJuego = document.getElementById('seccion-juego');
    var banco = null;
    var partida = null; // { cfg, regiones, cartas, idx, vidas, puntos, actual, carta, raf, espera, inicioCaida, ocultoDesde, token }

    function nodo(tag, clase, texto) {
        var e = document.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }

    function reducido() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function anunciar(texto, clase) {
        estado.textContent = texto;
        estado.classList.toggle('is-ok', clase === 'ok');
        estado.classList.toggle('is-bad', clase === 'bad');
    }

    function pintarVidas() {
        vidasEl.textContent = '';
        for (var i = 0; i < VIDAS; i++) {
            var c = nodo('span', 'cl-vida' + (i >= partida.vidas ? ' is-perdida' : ''), '♥');
            vidasEl.appendChild(c);
        }
        vidasEl.setAttribute('aria-label', 'Vidas: ' + partida.vidas);
    }

    function pintarHud() {
        EvPartida.actualizar({ texto: 'Tarjeta ' + Math.min(partida.idx + 1, partida.cartas.length) + ' de ' + partida.cartas.length, puntaje: partida.puntos });
    }

    function detenerCaida() {
        if (partida && partida.raf) { cancelAnimationFrame(partida.raf); partida.raf = 0; }
    }

    function limpiar() {
        if (partida) {
            detenerCaida();
            if (partida.espera) { clearTimeout(partida.espera); }
            partida.token = null;
        }
        partida = null;
        campo.textContent = '';
        contenedorRegiones.textContent = '';
        vidasEl.textContent = '';
    }

    /** Altura (px) que recorre la tarjeta: el campo menos la propia tarjeta. */
    function recorrido() {
        return Math.max(0, campo.clientHeight - partida.carta.offsetHeight);
    }

    function duracion() {
        var c = partida.cfg;
        return Math.max(c.minimo, c.inicio - c.paso * partida.idx);
    }

    function cuadro(ahora) {
        var p = partida;
        if (!p || !p.actual || !p.carta) { return; }
        var avance = (ahora - p.inicioCaida) / duracion();
        if (avance >= 1) {
            p.carta.style.transform = 'translateY(' + recorrido() + 'px)';
            resolver(null, true);
            return;
        }
        p.carta.style.transform = 'translateY(' + Math.round(avance * recorrido()) + 'px)';
        p.raf = requestAnimationFrame(cuadro);
    }

    function siguiente() {
        var p = partida;
        if (!p) { return; }
        if (p.vidas <= 0) { return finalizar(false); }
        if (p.idx >= p.cartas.length) { return finalizar(true); }
        campo.textContent = '';
        var item = p.cartas[p.idx];
        var carta = nodo('div', 'cl-carta');
        carta.appendChild(nodo('span', 'cl-carta__texto', item.texto));
        // Posición horizontal al azar (la tarjeta mide ~44 % del campo).
        carta.style.left = Math.round(Math.random() * 52) + '%';
        campo.appendChild(carta);
        p.actual = item;
        p.carta = carta;
        pintarHud();
        if (!reducido()) {
            p.inicioCaida = performance.now();
            p.raf = requestAnimationFrame(cuadro);
        }
    }

    function finalizar(todas) {
        var p = partida;
        if (!p) { return; }
        var pts = p.puntos;
        var msg = todas
            ? '¡Clasificaste las ' + p.cartas.length + ' tarjetas! Conseguiste ' + pts + ' puntos.'
            : 'Te quedaste sin vidas. Conseguiste ' + pts + ' puntos. ¡Inténtalo de nuevo!';
        EvPartida.terminar(pts, msg, pts / (p.cartas.length * PUNTOS));
    }

    /** Resuelve la tarjeta actual: `region` elegida (o null si llegó al fondo). Una sola vez por tarjeta. */
    function resolver(region, seCayo) {
        var p = partida;
        if (!p || !p.actual) { return; } // doble pulsación o respuesta con la partida ya cerrada
        var item = p.actual;
        p.actual = null;
        detenerCaida();
        var correcta = !seCayo && region === item.region;
        if (correcta) {
            p.puntos += PUNTOS;
            anunciar('¡Correcto! «' + item.texto + '» es de la región ' + item.region + '. +' + PUNTOS + ' puntos', 'ok');
        } else {
            p.vidas--;
            anunciar((seCayo ? 'Se te pasó «' + item.texto + '»: ' : '«' + item.texto + '» ') + (seCayo ? 'es' : 'es') + ' de la región ' + item.region + '. Te quedan ' + p.vidas + ' vidas.', 'bad');
        }
        if (p.carta) { p.carta.classList.add(correcta ? 'is-ok' : 'is-bad'); }
        p.idx++;
        pintarVidas();
        pintarHud();
        EvPartida.actualizar({ puntaje: p.puntos });
        var token = p.token;
        p.espera = setTimeout(function () {
            if (!partida || partida.token !== token) { return; } // la partida se reinició mientras se veía el resultado
            siguiente();
        }, PAUSA_ENTRE_TARJETAS);
    }

    function responderRegion(region) {
        if (partida && partida.actual) { resolver(region, false); }
    }

    function empezar(categoria, nivel) {
        limpiar();
        var cfg = NIVELES[nivel] || NIVELES.Principiante;
        var elegidas = EvAzar.elegir(REGIONES, cfg.regiones);
        var regiones = REGIONES.filter(function (r) { return elegidas.indexOf(r) !== -1; });
        var pool = banco[categoria].filter(function (i) { return regiones.indexOf(i.region) !== -1; });
        var cartas = EvAzar.elegirSinRepetir('clasifica:' + categoria + ':' + nivel, pool, cfg.tarjetas, function (i) { return i.id; });
        partida = { cfg: cfg, regiones: regiones, cartas: cartas, idx: 0, vidas: VIDAS, puntos: 0, actual: null, carta: null, raf: 0, espera: 0, inicioCaida: 0, token: {} };
        regiones.forEach(function (r, i) {
            var b = nodo('button', 'cl-region', (i + 1) + ' · ' + r);
            b.type = 'button';
            b.dataset.region = r;
            b.setAttribute('aria-keyshortcuts', String(i + 1));
            b.addEventListener('click', function () { responderRegion(r); });
            contenedorRegiones.appendChild(b);
        });
        contenedorRegiones.style.setProperty('--cl-n', String(regiones.length));
        contexto.textContent = nivel + ' · ' + categoria;
        anunciar('Envía cada tarjeta a su región.', '');
        pintarVidas();
        siguiente();
    }

    document.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey || !partida || seccionJuego.classList.contains('oculto')) { return; }
        if (/^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '')) { return; }
        if (!/^[1-9]$/.test(e.key)) { return; }
        var region = partida.regiones[Number(e.key) - 1];
        if (region) { e.preventDefault(); responderRegion(region); }
    });

    // La caída se pausa mientras la pestaña está oculta (si no, se perderían vidas sin poder jugar).
    document.addEventListener('visibilitychange', function () {
        if (!partida || !partida.actual || reducido()) { return; }
        if (document.hidden) {
            partida.ocultoDesde = performance.now();
            detenerCaida();
        } else {
            partida.inicioCaida += performance.now() - partida.ocultoDesde;
            partida.raf = requestAnimationFrame(cuadro);
        }
    });

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) {
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Clasifica al vuelo',
                categorias: Object.keys(datos).map(function (nombre) { return { nombre: nombre, desc: datos[nombre].length + ' tarjetas en el banco' }; }),
                niveles: [
                    { nombre: 'Principiante', desc: '3 regiones · 12 tarjetas · más lento', estrellas: 1 },
                    { nombre: 'Experto', desc: '5 regiones · 20 tarjetas · más rápido', estrellas: 2 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { console.error('Clasifica: no se pudieron cargar los datos', e); });
}());
