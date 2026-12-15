/**
 * ev-azar.js
 * =============================================================================
 * Azar compartido por los juegos nuevos de Explora (Parejas, Ordena la historia, Clasifica al vuelo).
 *
 * Objetivo: que un niño no vea siempre lo mismo, aunque juegue el mismo juego, nivel y categoría.
 *  - `barajar` usa Fisher-Yates (reparto uniforme). NO usar `sort(() => Math.random() - 0.5)`: está sesgado.
 *  - `elegirSinRepetir` recuerda (en localStorage) lo que salió en la última partida de cada clave y lo excluye
 *    mientras el banco alcance; si no alcanza, completa con lo menos reciente. Si localStorage no está disponible
 *    (modo privado, cuota) funciona igual, solo que sin memoria.
 *
 * API (global `EvAzar`, y `module.exports` para `node --test`):
 *   barajar(lista, azar?)                              -> copia barajada
 *   elegir(banco, n, azar?)                            -> n elementos distintos al azar
 *   elegirSinRepetir(clave, banco, n, idDe, opciones?) -> n elementos, evitando los de la partida anterior
 *      opciones: { almacen?: Storage, azar?: () => number, compatible?: (a, b) => boolean }
 *      `compatible` (2026-12-14, Ordena la historia): dos elementos elegidos deben serlo entre sí (p. ej. que sus datos no
 *      empaten ni estén casi iguales). Se elige de forma voraz en orden aleatorio, prefiriendo lo fresco, y se reintenta;
 *      si ningún intento alcanza `n`, se devuelve el mejor (el banco debe permitir `n` compatibles).
 * =============================================================================
 */
(function (raiz, fabrica) {
    var api = fabrica(raiz);
    if (typeof module === 'object' && module.exports) { module.exports = api; }
    else { raiz.EvAzar = api; }
}(typeof window !== 'undefined' ? window : globalThis, function (raiz) {
    'use strict';

    var PREFIJO = 'ev-azar:';

    function barajar(lista, azar) {
        var rnd = azar || Math.random;
        var c = lista.slice();
        for (var i = c.length - 1; i > 0; i--) {
            var j = Math.floor(rnd() * (i + 1));
            var t = c[i]; c[i] = c[j]; c[j] = t;
        }
        return c;
    }

    function elegir(banco, n, azar) {
        return barajar(banco, azar).slice(0, n);
    }

    /** Almacén por defecto: localStorage si existe y responde; si no, null. */
    function almacenPorDefecto() {
        try { return raiz.localStorage || null; } catch (e) { return null; }
    }

    function leer(almacen, clave) {
        try {
            var t = almacen && almacen.getItem(PREFIJO + clave);
            var v = t ? JSON.parse(t) : [];
            return Array.isArray(v) ? v : [];
        } catch (e) { return []; }
    }

    function escribir(almacen, clave, historial) {
        try { if (almacen) { almacen.setItem(PREFIJO + clave, JSON.stringify(historial)); } } catch (e) { /* sin memoria */ }
    }

    /**
     * Elección voraz con restricción: recorre los frescos barajados y luego los repetidos (los menos recientes primero) y
     * toma cada uno que sea compatible con todos los ya tomados. Hasta 60 intentos; se queda con el primero que llega a `n`
     * o, si ninguno llega, con el más largo. Devuelve el resultado barajado.
     */
    function elegirCompatibles(frescos, repetidos, n, compatible, azar, recientes, idDe) {
        var mejor = [];
        for (var intento = 0; intento < 60 && mejor.length < n; intento++) {
            var resto = barajar(repetidos, azar).sort(function (a, b) { return (recientes[idDe(a)] || 0) - (recientes[idDe(b)] || 0); });
            var orden = barajar(frescos, azar).concat(resto);
            var tomados = [];
            for (var i = 0; i < orden.length && tomados.length < n; i++) {
                var c = orden[i];
                if (tomados.every(function (t) { return compatible(t, c); })) { tomados.push(c); }
            }
            if (tomados.length > mejor.length) { mejor = tomados; }
        }
        return barajar(mejor, azar);
    }

    /**
     * El historial es una lista de ids, el más reciente AL FINAL. «Última partida» = los últimos `n` ids.
     */
    function elegirSinRepetir(clave, banco, n, idDe, opciones) {
        var op = opciones || {};
        var almacen = ('almacen' in op) ? op.almacen : almacenPorDefecto();
        var azar = op.azar;
        var historial = leer(almacen, clave);
        var ultimos = historial.slice(-n);
        var recientes = {};
        historial.forEach(function (id, i) { recientes[id] = i; }); // mayor = más reciente

        var frescos = banco.filter(function (x) { return ultimos.indexOf(idDe(x)) === -1; });
        var elegidos;
        if (typeof op.compatible === 'function') {
            elegidos = elegirCompatibles(frescos, banco.filter(function (x) { return frescos.indexOf(x) === -1; }), n, op.compatible, azar, recientes, idDe);
        } else if (frescos.length >= n) {
            elegidos = elegir(frescos, n, azar);
        } else {
            // Todos los frescos + los repetidos MENOS recientes (los nunca vistos cuentan como los más antiguos).
            var resto = banco.filter(function (x) { return ultimos.indexOf(idDe(x)) !== -1; });
            resto = barajar(resto, azar).sort(function (a, b) {
                return (recientes[idDe(a)] || 0) - (recientes[idDe(b)] || 0);
            });
            elegidos = barajar(frescos, azar).concat(resto).slice(0, n);
            elegidos = barajar(elegidos, azar);
        }

        var ids = elegidos.map(idDe);
        var nuevo = historial.filter(function (id) { return ids.indexOf(id) === -1; }).concat(ids);
        escribir(almacen, clave, nuevo.slice(-Math.max(banco.length, n)));
        return elegidos;
    }

    return { barajar: barajar, elegir: elegir, elegirSinRepetir: elegirSinRepetir };
}));
