/**
 * pz-partida.js — reglas y estado de una partida del rompecabezas (sin DOM ni Phaser).
 *
 * El tiempo solo avanza con `avanzar(ms)`: la página la llama en cada cuadro y las pruebas con los milisegundos que quieran.
 * El reloj no corre hasta que se coge la primera pieza.
 *
 * Estados: listo → jugando → fin.
 * API (global `PzPartida`): REGLAS, NIVELES, crear({ n, azar }) -> Partida
 *   Partida: n, cortes (PzCortes), piezas [{ id: 'f-c', f, c, puesta, mesa: { x, y, giro } }], estado, segundos, puestas, ayudas
 *            coger(id) · soltar(id, f, c) -> bool · ayuda() -> bool · avanzar(ms) · on(evento, fn)
 *   mesa.x y mesa.y: centro de la pieza en la mesa, de 0 a 1; giro: grados, de -15 a 15.
 * Eventos: estado(estado), tiempo(segundos), encaje(pieza), fallo(pieza), ayudas(restantes), fin({ segundos, piezas })
 */
(function (raiz) {
    'use strict';

    var REGLAS = { AYUDAS: 3, AYUDA_MS: 1500, GIRO_MAX: 15, HOLGURA: 0.3 };
    var NIVELES = { 4: 'Principiante', 6: 'Intermedio', 8: 'Experto' };

    /** Baraja en el sitio (Fisher-Yates) con el azar dado. */
    function barajar(lista, azar) {
        for (var i = lista.length - 1; i > 0; i--) {
            var j = Math.floor(azar() * (i + 1)), t = lista[i];
            lista[i] = lista[j]; lista[j] = t;
        }
        return lista;
    }

    /**
     * Huecos de la mesa: una rejilla algo más alta que ancha (la mesa lo es), cada pieza en su celda con un desplazamiento
     * de hasta el 30 % de la celda. Así parecen sueltas, pero ninguna tapa del todo a otra.
     */
    function repartir(total, azar) {
        var cols = Math.ceil(Math.sqrt(total * 0.8)), filas = Math.ceil(total / cols), huecos = [], f, c;
        for (f = 0; f < filas; f++) { for (c = 0; c < cols; c++) { huecos.push([f, c]); } }
        return barajar(huecos, azar).slice(0, total).map(function (h) {
            var dx = (azar() - 0.5) * REGLAS.HOLGURA, dy = (azar() - 0.5) * REGLAS.HOLGURA;
            return { x: (h[1] + 0.5 + dx) / cols, y: (h[0] + 0.5 + dy) / filas, giro: Math.round((azar() * 2 - 1) * REGLAS.GIRO_MAX) };
        });
    }

    function crear(op) {
        var n = op.n, azar = op.azar || Math.random, oyentes = {}, ms = 0, f, c;
        var piezas = [];
        for (f = 0; f < n; f++) { for (c = 0; c < n; c++) { piezas.push({ id: f + '-' + c, f: f, c: c, puesta: false, mesa: null }); } }
        var cortes = raiz.PzCortes.crear(n, azar);
        repartir(piezas.length, azar).forEach(function (lugar, i) { piezas[i].mesa = lugar; });

        function emitir(evento, dato) { (oyentes[evento] || []).forEach(function (fn) { fn(dato); }); }
        function buscar(id) { for (var i = 0; i < piezas.length; i++) { if (piezas[i].id === id) { return piezas[i]; } } return null; }
        function cambiar(estado) { p.estado = estado; emitir('estado', estado); }

        var p = {
            n: n, cortes: cortes, piezas: piezas, estado: 'listo', segundos: 0, puestas: 0, ayudas: REGLAS.AYUDAS,
            on: function (evento, fn) { (oyentes[evento] = oyentes[evento] || []).push(fn); },
            coger: function (id) {
                if (p.estado === 'listo' && buscar(id)) { cambiar('jugando'); }
            },
            soltar: function (id, fila, col) {
                var pieza = buscar(id);
                if (!pieza || p.estado !== 'jugando') { return false; }
                if (pieza.puesta || pieza.f !== fila || pieza.c !== col) { emitir('fallo', pieza); return false; }
                pieza.puesta = true;
                p.puestas++;
                emitir('encaje', pieza);
                if (p.puestas === piezas.length) {
                    cambiar('fin');
                    emitir('fin', { segundos: p.segundos, piezas: p.puestas });
                }
                return true;
            },
            ayuda: function () {
                if (p.estado !== 'jugando' || p.ayudas <= 0) { return false; }
                p.ayudas--;
                emitir('ayudas', p.ayudas);
                return true;
            },
            avanzar: function (dt) {
                if (p.estado !== 'jugando') { return; }
                ms += dt;
                var s = Math.floor(ms / 1000);
                while (p.segundos < s) { p.segundos++; emitir('tiempo', p.segundos); }
            }
        };
        return p;
    }

    raiz.PzPartida = { REGLAS: REGLAS, NIVELES: NIVELES, crear: crear };
}(window));
