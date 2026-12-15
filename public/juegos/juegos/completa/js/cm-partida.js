/**
 * cm-partida.js — reglas y estado de una partida de «Completa la oración» (sin DOM), 2026-12-14.
 *
 * De las oraciones del nivel (completa.json: { oracion, respuesta, opciones[4] }, con «_div_blanco_» donde va el hueco) se
 * juegan 10 al azar (o todas, si hay menos), una tras otra. En cada oración las cuatro opciones cruzan la escena y el
 * jugador atrapa una: se responde UNA vez por oración.
 *
 *   · Acierto: 10 puntos × multiplicador de la racha (×1; ×2 desde 3 seguidas; ×3 desde 5) y una pieza más de la construcción.
 *   · Fallo: no suma, corta la racha y se muestra la respuesta.
 *   · Si todas las opciones se escapan sin atraparlas: en Principiante vuelven a pasar sin castigo; en Experto, a la
 *     2.ª vez (REGLAS.VUELTAS_EXPERTO) la oración se pierde (fallo «escapada»).
 *   · Tres comodines, cada uno una sola vez por partida: «mitad» (quita dos opciones equivocadas), «letra» (Genio da la
 *     primera letra de la respuesta) y «tiempo» (la oración en curso va más lenta).
 *   · Al final, de 0 a 3 estrellas según los aciertos (estrellas()).
 *
 * Estados: jugando → acertada | fallada; `siguiente()` pasa a la próxima; tras la última, `fin`.
 *
 * API (global `CmPartida`): REGLAS, NIVELES, multiplicador(racha), estrellas(aciertos, total),
 *   crear({ oraciones, nivel: 'nivel1'|'nivel2', azar }) -> Partida
 *   Partida: total · ronda (1…total) · oracion · respuesta · opciones (las que siguen en juego) · estado · aciertos · puntos
 *            racha · mejorRacha · vuelta (pasada de las opciones, desde 1) · comodines { mitad, letra, tiempo } (true = disponible)
 *            pista (letra dada por Genio o '') · lenta (comodín «tiempo» en esta oración)
 *            partes() -> [antes, después] · elegir(opción) -> { ok, opcion, puntos } | null · escapar() -> { otraVuelta }
 *            usar(nombre) -> { ok, … } · siguiente() -> true si hay otra oración · on(evento, fn)
 * Eventos: acierto({ opcion, puntos, racha, multiplicador }) · fallo({ opcion, respuesta, motivo: 'equivocada'|'escapada' })
 *          vuelta({ vuelta }) · comodin({ nombre, … }) · fin({ aciertos, total, puntos, mejorRacha, estrellas })
 */
(function (raiz) {
    'use strict';

    var REGLAS = { ORACIONES: 10, PUNTOS: 10, VUELTAS_EXPERTO: 2 };
    var NIVELES = { nivel1: 'Principiante', nivel2: 'Experto' };   // clave del JSON -> nombre que se guarda con el resultado
    var HUECO = '_div_blanco_';

    /** ×1 con 0–2 seguidas, ×2 con 3–4 y ×3 desde 5 (la racha cuenta el acierto que se acaba de hacer). */
    function multiplicador(racha) { return racha >= 5 ? 3 : (racha >= 3 ? 2 : 1); }

    /** 3 estrellas desde el 90 % de aciertos, 2 desde el 70 % y 1 desde el 40 %. */
    function estrellas(aciertos, total) {
        var parte = total ? aciertos / total : 0;
        return parte >= 0.9 ? 3 : (parte >= 0.7 ? 2 : (parte >= 0.4 ? 1 : 0));
    }

    /** Baraja una copia (Fisher-Yates) con el azar dado. */
    function barajar(lista, azar) {
        var c = lista.slice();
        for (var i = c.length - 1; i > 0; i--) {
            var j = Math.floor(azar() * (i + 1)), t = c[i];
            c[i] = c[j]; c[j] = t;
        }
        return c;
    }

    function crear(opciones) {
        var azar = opciones.azar || Math.random;
        var experto = opciones.nivel === 'nivel2';
        var lista = barajar(opciones.oraciones || [], azar).slice(0, REGLAS.ORACIONES);
        var oyentes = {};
        function emitir(ev, datos) { (oyentes[ev] || []).forEach(function (fn) { fn(datos); }); }

        var p = {
            total: lista.length, ronda: 0, oracion: '', respuesta: '', opciones: [], estado: 'jugando',
            aciertos: 0, puntos: 0, racha: 0, mejorRacha: 0, vuelta: 1,
            comodines: { mitad: true, letra: true, tiempo: true }, pista: '', lenta: false,
            on: function (ev, fn) { (oyentes[ev] = oyentes[ev] || []).push(fn); return p; },
        };

        function cargar(i) {
            var o = lista[i];
            p.ronda = i + 1;
            p.oracion = String(o.oracion);
            p.respuesta = String(o.respuesta);
            p.opciones = barajar(o.opciones.map(String), azar);
            p.estado = 'jugando';
            p.vuelta = 1;
            p.pista = '';
            p.lenta = false;
        }

        /** Lo que va antes y después del hueco (si el dato no lo trae, el hueco va al final). */
        p.partes = function () {
            var i = p.oracion.indexOf(HUECO);
            return i === -1 ? [p.oracion + ' ', ''] : [p.oracion.slice(0, i), p.oracion.slice(i + HUECO.length)];
        };

        p.elegir = function (opcion) {
            if (p.estado !== 'jugando' || p.opciones.indexOf(opcion) === -1) { return null; }
            if (opcion === p.respuesta) {
                p.racha++;
                p.mejorRacha = Math.max(p.mejorRacha, p.racha);
                var m = multiplicador(p.racha), puntos = REGLAS.PUNTOS * m;
                p.aciertos++;
                p.puntos += puntos;
                p.estado = 'acertada';
                emitir('acierto', { opcion: opcion, puntos: puntos, racha: p.racha, multiplicador: m });
                return { ok: true, opcion: opcion, puntos: puntos };
            }
            fallar(opcion, 'equivocada');
            return { ok: false, opcion: opcion, puntos: 0 };
        };

        function fallar(opcion, motivo) {
            p.racha = 0;
            p.estado = 'fallada';
            emitir('fallo', { opcion: opcion, respuesta: p.respuesta, motivo: motivo });
        }

        /** Todas las opciones salieron de la escena sin que se atrapara ninguna. */
        p.escapar = function () {
            if (p.estado !== 'jugando') { return { otraVuelta: false }; }
            if (experto && p.vuelta >= REGLAS.VUELTAS_EXPERTO) {
                fallar(null, 'escapada');
                return { otraVuelta: false };
            }
            p.vuelta++;
            emitir('vuelta', { vuelta: p.vuelta });
            return { otraVuelta: true };
        };

        p.usar = function (nombre) {
            if (p.estado !== 'jugando' || p.comodines[nombre] !== true) { return { ok: false }; }
            var r = { ok: true, nombre: nombre };
            if (nombre === 'mitad') {
                var malas = barajar(p.opciones.filter(function (o) { return o !== p.respuesta; }), azar);
                r.quitadas = malas.slice(0, Math.max(0, Math.min(2, p.opciones.length - 2)));
                p.opciones = p.opciones.filter(function (o) { return r.quitadas.indexOf(o) === -1; });
            } else if (nombre === 'letra') {
                p.pista = r.letra = p.respuesta.charAt(0);
            } else {
                p.lenta = true;
            }
            p.comodines[nombre] = false;
            emitir('comodin', r);
            return r;
        };

        p.siguiente = function () {
            if (p.estado !== 'acertada' && p.estado !== 'fallada') { return false; }
            if (p.ronda < p.total) { cargar(p.ronda); return true; }
            p.estado = 'fin';
            emitir('fin', { aciertos: p.aciertos, total: p.total, puntos: p.puntos, mejorRacha: p.mejorRacha, estrellas: estrellas(p.aciertos, p.total) });
            return false;
        };

        if (lista.length) { cargar(0); } else { p.estado = 'fin'; }
        return p;
    }

    raiz.CmPartida = { REGLAS: REGLAS, NIVELES: NIVELES, multiplicador: multiplicador, estrellas: estrellas, crear: crear };
}(typeof window !== 'undefined' ? window : globalThis));
