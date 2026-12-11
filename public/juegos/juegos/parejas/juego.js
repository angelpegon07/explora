/**
 * parejas/juego.js — «Parejas» (memoria de Explora).
 * =============================================================================
 * Se voltean tarjetas de dos en dos; si forman pareja (a ↔ b del banco), se quedan abiertas.
 *
 * Azar: las parejas de cada partida se sortean con EvAzar.elegirSinRepetir (clave = categoría + nivel), de modo que NO se
 * repiten las de la partida anterior mientras el banco alcance, y las tarjetas se barajan con Fisher-Yates.
 *
 * Puntaje: 10 por pareja menos 2 por cada fallo (mínimo 0). El esqueleto (categoría → nivel → HUD → resultados → guardar
 * resultado con la API) lo pone EvPartida (public/juegos/js/ev-partida.js).
 *
 * Accesibilidad: cada tarjeta es un <button> con aria-pressed; los aciertos y fallos se anuncian en #np-estado (aria-live).
 * Con prefers-reduced-motion el giro no se anima (lo decide el CSS); la lógica de tiempos es la misma.
 * =============================================================================
 */
(function () {
    'use strict';

    var PAREJAS = { Principiante: 6, Experto: 10 };
    var PUNTOS_ACIERTO = 10;
    var PUNTOS_FALLO = 2;
    var MS_VER_FALLO = 900;

    var tablero = document.getElementById('np-tablero');
    var estado = document.getElementById('np-estado');
    var contexto = document.getElementById('np-contexto');
    var banco = null;

    var partida = null; // { total, aciertos, fallos, abiertas:[btn], bloqueado, temporizador }

    function nodo(tag, clase, texto) {
        var e = document.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }

    function puntaje() {
        return Math.max(0, partida.aciertos * PUNTOS_ACIERTO - partida.fallos * PUNTOS_FALLO);
    }

    function pintarHud() {
        EvPartida.actualizar({ texto: 'Parejas ' + partida.aciertos + ' de ' + partida.total, puntaje: puntaje() });
    }

    function anunciar(texto, clase) {
        estado.textContent = texto;
        estado.classList.toggle('is-ok', clase === 'ok');
        estado.classList.toggle('is-bad', clase === 'bad');
    }

    function limpiar() {
        if (partida && partida.temporizador) { clearTimeout(partida.temporizador); }
        partida = null;
        tablero.textContent = '';
    }

    function tarjeta(par, lado) {
        var b = nodo('button', 'pj-carta');
        b.type = 'button';
        b.dataset.par = par.id;
        b.setAttribute('aria-pressed', 'false');
        var inner = nodo('span', 'pj-carta__cara');
        inner.appendChild(nodo('span', 'pj-carta__dorso', '?'));
        inner.appendChild(nodo('span', 'pj-carta__texto', par[lado]));
        b.appendChild(inner);
        b.setAttribute('aria-label', 'Tarjeta cerrada');
        b._texto = par[lado];
        b.addEventListener('click', function () { voltear(b); });
        return b;
    }

    function mostrar(b, abierta) {
        b.classList.toggle('is-abierta', abierta);
        b.setAttribute('aria-pressed', abierta ? 'true' : 'false');
        b.setAttribute('aria-label', abierta ? b._texto : 'Tarjeta cerrada');
    }

    function voltear(b) {
        if (!partida || partida.bloqueado || b.classList.contains('is-abierta')) { return; } // doble clic o tarjeta ya abierta
        mostrar(b, true);
        partida.abiertas.push(b);
        if (partida.abiertas.length < 2) { return; }

        var a = partida.abiertas[0], c = partida.abiertas[1];
        partida.abiertas = [];
        if (a.dataset.par === c.dataset.par) {
            a.classList.add('is-acierto'); c.classList.add('is-acierto');
            a.disabled = true; c.disabled = true;
            partida.aciertos++;
            anunciar('¡Pareja! ' + a._texto + ' con ' + c._texto + '.', 'ok');
            pintarHud();
            if (partida.aciertos === partida.total) { terminar(); }
        } else {
            partida.fallos++;
            partida.bloqueado = true;
            a.classList.add('is-fallo'); c.classList.add('is-fallo');
            anunciar(a._texto + ' y ' + c._texto + ' no van juntos.', 'bad');
            pintarHud();
            var p = partida;
            p.temporizador = setTimeout(function () {
                if (partida !== p) { return; } // la partida se reinició mientras se veía el fallo
                [a, c].forEach(function (x) { x.classList.remove('is-fallo'); mostrar(x, false); });
                p.bloqueado = false;
            }, MS_VER_FALLO);
        }
    }

    function terminar() {
        var p = partida;
        var pts = puntaje();
        var msg = pts >= p.total * PUNTOS_ACIERTO * 0.6
            ? '¡Felicidades! Encontraste las ' + p.total + ' parejas con ' + pts + ' puntos.'
            : '¡Lo lograste! Encontraste las ' + p.total + ' parejas con ' + pts + ' puntos. ¡Sigue practicando!';
        EvPartida.terminar(pts, msg, pts / (p.total * PUNTOS_ACIERTO));
    }

    function empezar(categoria, nivel) {
        limpiar();
        var n = PAREJAS[nivel] || PAREJAS.Principiante;
        var elegidas = EvAzar.elegirSinRepetir('parejas:' + categoria + ':' + nivel, banco[categoria], n, function (p) { return p.id; });
        var cartas = [];
        elegidas.forEach(function (par) { cartas.push(tarjeta(par, 'a'), tarjeta(par, 'b')); });
        cartas = EvAzar.barajar(cartas);
        partida = { total: elegidas.length, aciertos: 0, fallos: 0, abiertas: [], bloqueado: false, temporizador: null };
        tablero.dataset.n = String(cartas.length);
        cartas.forEach(function (c) { tablero.appendChild(c); });
        contexto.textContent = nivel + ' · ' + categoria;
        anunciar('Encuentra las ' + partida.total + ' parejas.', '');
        pintarHud();
        var primera = tablero.querySelector('button');
        if (primera) { primera.focus(); }
    }

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) {
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Parejas',
                categorias: Object.keys(datos).map(function (nombre) { return { nombre: nombre, desc: datos[nombre].length + ' parejas en el banco' }; }),
                niveles: [
                    { nombre: 'Principiante', desc: '6 parejas', estrellas: 1 },
                    { nombre: 'Experto', desc: '10 parejas', estrellas: 2 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { console.error('Parejas: no se pudieron cargar los datos', e); });
}());
