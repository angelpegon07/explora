/**
 * ub-partida.js — reglas y estado de una partida de «Ubica los puntos» (sin DOM ni Phaser).
 *
 * De los lugares de la categoría (data.js: { name, x, y } con x e y en texto, de 0 a 1 sobre el mapa) se eligen 8 al azar.
 * Cada etiqueta se suelta en unas coordenadas del mapa: el intento busca el punto más cercano ENTRE LOS 8 de la partida
 * (el juego antiguo buscaba entre todos los de la categoría) a menos de RADIO; acierta si es el suyo y aún no estaba puesto.
 * El tiempo solo avanza con `avanzar(ms)`: la página la llama en cada cuadro y las pruebas con los milisegundos que quieran.
 *
 * Estados: jugando → fin (8 aciertos) | agotado (se acabó el reloj: ya no se aceptan intentos).
 * API (global `UbPartida`): REGLAS, NIVELES, crear({ lugares, minutos, azar }) -> Partida
 *   Partida: puntos [{ id, nombre, x, y, puesto }] · etiquetas [id] (barajadas) · estado · aciertos · segundos · minutos
 *            intentar(id, x, y) -> { ok, punto|null } · avanzar(ms) · agotar() · on(evento, fn)
 * Eventos: acierto(punto) · fallo({ id, punto }) · tiempo(segundos) · fin({ segundos, aciertos }) · agotado()
 */
(function (raiz) {
    'use strict';

    var REGLAS = { PUNTOS: 8, RADIO: 0.1 };
    var NIVELES = { 4: 'Principiante', 2: 'Experto' };   // minutos de la partida -> nombre que se guarda con el resultado

    /** Baraja en el sitio (Fisher-Yates) con el azar dado. */
    function barajar(lista, azar) {
        for (var i = lista.length - 1; i > 0; i--) {
            var j = Math.floor(azar() * (i + 1)), t = lista[i];
            lista[i] = lista[j]; lista[j] = t;
        }
        return lista;
    }

    function crear(op) {
        var azar = op.azar || Math.random, oyentes = {}, ms = 0;
        var elegidos = barajar(op.lugares.slice(), azar).slice(0, REGLAS.PUNTOS);
        var puntos = elegidos.map(function (l, i) {
            return { id: 'p' + i, nombre: l.name, x: Number(l.x), y: Number(l.y), puesto: false };
        });
        var p = {
            puntos: puntos,
            etiquetas: barajar(puntos.map(function (q) { return q.id; }), azar),
            estado: 'jugando', aciertos: 0, segundos: 0, minutos: op.minutos,
            on: function (evento, fn) { (oyentes[evento] = oyentes[evento] || []).push(fn); return p; },
            intentar: intentar, avanzar: avanzar, agotar: agotar
        };
        function emitir(evento, dato) { (oyentes[evento] || []).forEach(function (fn) { fn(dato); }); }
        function porId(id) { return puntos.filter(function (q) { return q.id === id; })[0] || null; }

        /** Suelta la etiqueta `id` en (x, y) del mapa. El punto más cercano solo cuenta si está a menos de RADIO. */
        function intentar(id, x, y) {
            if (p.estado !== 'jugando') { return { ok: false, punto: null }; }
            var cerca = null, mejor = Infinity;
            puntos.forEach(function (q) {
                var d = Math.hypot(x - q.x, y - q.y);
                if (d < mejor) { mejor = d; cerca = q; }
            });
            if (mejor >= REGLAS.RADIO) { cerca = null; }
            var suyo = porId(id);
            var ok = !!(cerca && suyo && cerca === suyo && !suyo.puesto);
            if (ok) {
                suyo.puesto = true;
                p.aciertos++;
                emitir('acierto', suyo);
                if (p.aciertos === puntos.length) {
                    p.estado = 'fin';
                    emitir('fin', { segundos: p.segundos, aciertos: p.aciertos });
                }
            } else {
                emitir('fallo', { id: id, punto: cerca });
            }
            return { ok: ok, punto: cerca };
        }
        function avanzar(d) {
            if (p.estado !== 'jugando') { return; }
            ms += d;
            while (ms >= (p.segundos + 1) * 1000) { p.segundos++; emitir('tiempo', p.segundos); }
        }
        function agotar() {
            if (p.estado !== 'jugando') { return; }
            p.estado = 'agotado';
            emitir('agotado');
        }
        return p;
    }

    raiz.UbPartida = { REGLAS: REGLAS, NIVELES: NIVELES, crear: crear };
}(window));
