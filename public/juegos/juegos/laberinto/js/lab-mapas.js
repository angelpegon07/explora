/**
 * lab-mapas.js — generador de laberintos (lógica pura, sin DOM).
 *
 * Un mapa es un string[] de FILAS × COLS: '*' muro, '_' pasillo. Las casillas con fila y columna impares son SALAS (por ellas se
 * mueven nave y ovnis); entre dos salas vecinas hay una PUERTA que está abierta o no. Al dibujar, las filas y columnas pares
 * (muros) son más finas que las impares (carriles): ver MURO y `centro`.
 *
 * Cada tipo de laberinto solo decide el PESO de cada puerta: se abre el árbol de peso mínimo (Kruskal), que siempre conecta todas
 * las salas, y después se añaden vueltas. Así cualquier tipo, con cualquier azar, da un mapa jugable.
 *
 * API (global `LabMapas`):
 *   FILAS, COLS, ESQUINAS, INICIO, TIPOS, DIRS, MURO, ANCHO, ALTO (tamaño en unidades; 1 unidad = ancho de un carril)
 *   generar(tipo, azar?) -> mapa · elegir(almacen?, azar?) -> { tipo, mapa } nunca jugado antes en ese almacén
 *   centro(i), tamano(i) -> posición y ancho, en unidades, de la fila o columna i
 *   abierta(mapa, sala, dir) · vecina(sala, dir) · siguienteDir(mapa, desde, hacia) · distancias(mapa, origen)
 *   salaLejana(mapa, origen, ocupadas, minimo, azar?) -> sala al azar a `minimo` casillas o más (o la más lejana)
 */
(function (raiz) {
    'use strict';

    var FILAS = 19, COLS = 27, RF = 9, RC = 13;      // 9 × 13 salas
    var MURO = 0.34;                                 // grosor de un muro respecto a un carril
    var ESQUINAS = [[1, 1], [1, COLS - 2], [FILAS - 2, 1], [FILAS - 2, COLS - 2]];
    var INICIO = [9, 13];
    var DIRS = { arriba: [-1, 0], abajo: [1, 0], izquierda: [0, -1], derecha: [0, 1] };
    var CLAVE = 'lab-mapas-jugados', MAX_JUGADOS = 2000;

    function centro(i) { return Math.floor(i / 2) * (1 + MURO) + (i % 2 ? MURO + 0.5 : MURO / 2); }
    function tamano(i) { return i % 2 ? 1 : MURO; }

    function entero(azar, n) { return Math.floor(azar() * n); }
    function anillo(f, c) { return Math.min(f, RF - 1 - f, c, RC - 1 - c); }

    /**
     * Tipos. Cada uno es una función del azar que devuelve:
     *   peso(a, b)   menor = se abre antes la puerta entre las salas a y b ([fila, col] desde 0; b está debajo o a la derecha)
     *   extra(a, b)  probabilidad de abrir además esa puerta
     *   vueltas      probabilidad de dar una segunda salida a cada callejón
     *   espejo       si es true, cada puerta abierta abre también la simétrica
     */
    var TIPOS = {
        /** Corredores concéntricos unidos por pocas puertas. */
        anillos: function (azar) {
            function mismo(a, b) { return anillo(a[0], a[1]) === anillo(b[0], b[1]); }
            return {
                peso: function (a, b) { return (mismo(a, b) ? 0 : 10) + azar(); },
                extra: function (a, b) { return mismo(a, b) ? 0.7 : 0.18; }, vueltas: 0.8
            };
        },
        /** Muchos muros sueltos: se puede rodear casi todo. */
        islas: function (azar) {
            return { peso: function () { return azar(); }, extra: function () { return 0.45; }, vueltas: 1 };
        },
        /** Un corredor que se enrolla hacia el centro, con algún atajo. */
        espiral: function (azar) {
            var volteoF = azar() < 0.5, volteoC = azar() < 0.5;
            return {
                peso: function (a, b) {
                    var fa = volteoF ? RF - 1 - a[0] : a[0], fb = volteoF ? RF - 1 - b[0] : b[0];
                    var ca = volteoC ? RC - 1 - a[1] : a[1], cb = volteoC ? RC - 1 - b[1] : b[1];
                    var ka = anillo(a[0], a[1]), kb = anillo(b[0], b[1]), k = Math.min(ka, kb), f = Math.min(fa, fb);
                    if (ka === kb) { return ca === k && cb === k && f === k ? 30 : azar(); }            // muro que corta cada anillo
                    return fa === fb && f === k + 1 && Math.min(ca, cb) === k ? 2 : 10 + azar();        // paso al anillo interior
                },
                extra: function (a, b) { return anillo(a[0], a[1]) === anillo(b[0], b[1]) ? 0 : 0.2; }, vueltas: 0.6
            };
        },
        /** Una avenida horizontal y otra vertical que se cruzan; callejuelas a los lados. */
        cruces: function (azar) {
            var f = 2 + entero(azar, RF - 4), c = 3 + entero(azar, RC - 6);
            function avenida(a, b) { return (a[0] === f && b[0] === f) || (a[1] === c && b[1] === c); }
            return {
                peso: function (a, b) { return (avenida(a, b) ? 0 : 5) + azar(); },
                extra: function (a, b) { return avenida(a, b) ? 1 : 0.25; }, vueltas: 1
            };
        },
        /** Pasillos verticales largos con pocos pasos entre ellos. */
        columnas: function (azar) {
            return {
                peso: function (a, b) { return (a[1] === b[1] ? 0 : 5) + azar(); },
                extra: function (a, b) { return a[1] === b[1] ? 0.85 : 0.26; }, vueltas: 1
            };
        },
        /** Pasillos horizontales unidos por un extremo y luego por el otro. */
        zigzag: function (azar) {
            var lado = entero(azar, 2), margen = [];
            for (var i = 0; i < RF; i++) { margen.push(entero(azar, 3)); }
            return {
                peso: function (a, b) {
                    if (a[0] === b[0]) { return azar(); }
                    var c = (a[0] + lado) % 2 ? margen[a[0]] : RC - 1 - margen[a[0]];
                    return a[1] === c ? 2 : 10 + azar();
                },
                extra: function (a, b) { return a[0] === b[0] ? 0.5 : 0.24; }, vueltas: 1
            };
        },
        /** Habitaciones abiertas con columnas, unidas por puertas. */
        camaras: function (azar) {
            var f1 = 3 + entero(azar, 3), c1 = 3 + entero(azar, 3), c2 = c1 + 4 + entero(azar, 2);
            function cuarto(s) { return (s[0] >= f1 ? 3 : 0) + (s[1] >= c1 ? 1 : 0) + (s[1] >= c2 ? 1 : 0); }
            return {
                peso: function (a, b) { return (cuarto(a) === cuarto(b) ? 0 : 10) + azar(); },
                extra: function (a, b) { return cuarto(a) === cuarto(b) ? 0.8 : 0.28; }, vueltas: 1
            };
        },
        /** La mitad derecha es el reflejo de la izquierda. */
        simetrico: function (azar) {
            return { peso: function () { return azar(); }, extra: function () { return 0.16; }, vueltas: 1, espejo: true };
        },
        /** Celdas alternadas como un panal. */
        panal: function (azar) {
            var p = entero(azar, 2);
            function celda(a, b) { return a[0] === b[0] || (a[0] + a[1] + p) % 2 === 0; }
            return {
                peso: function (a, b) { return (celda(a, b) ? 0 : 10) + azar(); },
                extra: function (a, b) { return celda(a, b) ? 0.75 : 0.12; }, vueltas: 1
            };
        },
        /** Laberinto cerrado con zonas derruidas, donde casi no quedan muros. */
        ruinas: function (azar) {
            var focos = [0, 1, 2, 3].map(function () { return [entero(azar, RF), entero(azar, RC)]; });
            function caida(s) { return focos.some(function (f) { return Math.abs(f[0] - s[0]) + Math.abs(f[1] - s[1]) <= 2; }); }
            return {
                peso: function () { return azar(); },
                extra: function (a, b) { return caida(a) && caida(b) ? 0.75 : 0.16; }, vueltas: 1
            };
        }
    };

    function generar(tipo, azar) {
        var rnd = azar || Math.random;
        if (!Object.prototype.hasOwnProperty.call(TIPOS, tipo)) { throw new Error('Tipo de laberinto desconocido: ' + tipo); }
        var def = TIPOS[tipo](rnd), g = [], puertas = [], porClave = {}, padre = {}, f, c;
        for (f = 0; f < FILAS; f++) { g.push(new Array(COLS).fill('*')); }
        for (f = 0; f < RF; f++) {
            for (c = 0; c < RC; c++) {
                g[2 * f + 1][2 * c + 1] = '_';
                padre[f + ',' + c] = f + ',' + c;
                if (f + 1 < RF) { puertas.push({ a: [f, c], b: [f + 1, c] }); }
                if (c + 1 < RC) { puertas.push({ a: [f, c], b: [f, c + 1] }); }
            }
        }
        puertas.forEach(function (p) { p.peso = def.peso(p.a, p.b); p.abierta = false; porClave[p.a + ':' + p.b] = p; });
        function raizDe(k) { while (padre[k] !== k) { padre[k] = padre[padre[k]]; k = padre[k]; } return k; }
        function abrir(p, reflejo) {
            p.abierta = true;
            padre[raizDe(p.a.join())] = raizDe(p.b.join());
            g[p.a[0] + p.b[0] + 1][p.a[1] + p.b[1] + 1] = '_';
            if (!def.espejo || reflejo) { return; }
            var a = [p.a[0], RC - 1 - p.a[1]], b = [p.b[0], RC - 1 - p.b[1]];
            abrir(porClave[a + ':' + b] || porClave[b + ':' + a], true);
        }
        // 1. Árbol mínimo: conecta todas las salas.
        puertas.slice().sort(function (p, q) { return p.peso - q.peso; }).forEach(function (p) {
            if (raizDe(p.a.join()) !== raizDe(p.b.join())) { abrir(p); }
        });
        // 2. Vueltas propias del tipo y, después, una segunda salida en los callejones.
        puertas.forEach(function (p) { if (!p.abierta && rnd() < def.extra(p.a, p.b)) { abrir(p); } });
        for (f = 0; f < RF; f++) {
            for (c = 0; c < RC; c++) {
                var suyas = puertas.filter(function (p) { return (p.a[0] === f && p.a[1] === c) || (p.b[0] === f && p.b[1] === c); });
                if (suyas.filter(function (p) { return p.abierta; }).length !== 1 || rnd() >= def.vueltas) { continue; }
                abrir(suyas.filter(function (p) { return !p.abierta; }).sort(function (p, q) { return p.peso - q.peso; })[0]);
            }
        }
        return g.map(function (fila) { return fila.join(''); });
    }

    /** Huella corta de un mapa: FNV-1a de 32 bits con dos semillas, en base 36. */
    function huella(mapa) {
        var t = mapa.join('');
        function h(s) { for (var i = 0; i < t.length; i++) { s = Math.imul(s ^ t.charCodeAt(i), 16777619); } return (s >>> 0).toString(36); }
        return h(2166136261) + h(84696351);
    }

    /** Tipo al azar (distinto del anterior) y mapa que no esté entre los ya jugados en `almacen`. */
    function elegir(almacen, azar) {
        var rnd = azar || Math.random, memo = { tipo: null, jugados: [] };
        try {
            var leido = JSON.parse(almacen.getItem(CLAVE));
            if (leido && Array.isArray(leido.jugados)) { memo = leido; }
        } catch (e) { /* sin memoria: se juega igual */ }
        var tipos = Object.keys(TIPOS).filter(function (t) { return t !== memo.tipo; });
        var tipo = tipos[entero(rnd, tipos.length)], mapa, id, n = 0;
        do { mapa = generar(tipo, rnd); id = huella(mapa); } while (memo.jugados.indexOf(id) >= 0 && ++n < 50);
        try {
            almacen.setItem(CLAVE, JSON.stringify({ tipo: tipo, jugados: memo.jugados.concat(id).slice(-MAX_JUGADOS) }));
        } catch (e) { /* sin memoria */ }
        return { tipo: tipo, mapa: mapa };
    }

    function abierta(mapa, sala, dir) { var d = DIRS[dir]; return mapa[sala[0] + d[0]][sala[1] + d[1]] === '_'; }
    function vecina(sala, dir) { var d = DIRS[dir]; return [sala[0] + 2 * d[0], sala[1] + 2 * d[1]]; }

    /** Pasos desde `origen` a cada casilla (BFS); Infinity en muros y zonas sin acceso. */
    function distancias(mapa, origen) {
        var d = mapa.map(function (fila) { return new Array(fila.length).fill(Infinity); });
        d[origen[0]][origen[1]] = 0;
        for (var cola = [origen], i = 0; i < cola.length; i++) {
            Object.keys(DIRS).forEach(function (n) {
                var f = cola[i][0] + DIRS[n][0], c = cola[i][1] + DIRS[n][1];
                if (mapa[f] && mapa[f][c] === '_' && d[f][c] === Infinity) {
                    d[f][c] = d[cola[i][0]][cola[i][1]] + 1;
                    cola.push([f, c]);
                }
            });
        }
        return d;
    }

    /** Dirección del camino más corto de la sala `desde` a la sala `hacia`; null si ya está allí. */
    function siguienteDir(mapa, desde, hacia) {
        var d = distancias(mapa, hacia), aqui = d[desde[0]][desde[1]];
        return Object.keys(DIRS).filter(function (n) { return d[desde[0] + DIRS[n][0]][desde[1] + DIRS[n][1]] < aqui; })[0] || null;
    }

    function salaLejana(mapa, origen, ocupadas, minimo, azar) {
        var d = distancias(mapa, origen), vetadas = (ocupadas || []).concat(ESQUINAS), salas = [], f, c;
        for (f = 1; f < FILAS; f += 2) {
            for (c = 1; c < COLS; c += 2) {
                if (d[f][c] > 0 && !vetadas.some(function (o) { return o[0] === f && o[1] === c; })) { salas.push([f, c]); }
            }
        }
        var lejos = salas.filter(function (s) { return d[s[0]][s[1]] >= minimo; });
        if (lejos.length) { return lejos[entero(azar || Math.random, lejos.length)]; }
        return salas.sort(function (a, b) { return d[b[0]][b[1]] - d[a[0]][a[1]]; })[0];
    }

    raiz.LabMapas = {
        FILAS: FILAS, COLS: COLS, ESQUINAS: ESQUINAS, INICIO: INICIO, TIPOS: TIPOS, DIRS: DIRS, MURO: MURO,
        ANCHO: RC + (RC + 1) * MURO, ALTO: RF + (RF + 1) * MURO,
        generar: generar, elegir: elegir, centro: centro, tamano: tamano, abierta: abierta, vecina: vecina,
        siguienteDir: siguienteDir, distancias: distancias, salaLejana: salaLejana
    };
}(window));
