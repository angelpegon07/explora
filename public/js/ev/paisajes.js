/**
 * paisajes.js — los seis mundos del marco como paisajes SVG vivos, en lugar de una imagen fija.
 *
 * Cada paisaje es un cielo (degradado CSS) y varias piezas SVG sueltas, colocadas en % del visor. Cada pieza se mueve sola con
 * animaciones CSS de transform u opacity (css/ev/paisajes.css), así que el navegador las anima en la tarjeta gráfica sin repintar.
 * Las piezas van en capas con distinta profundidad: al mover el puntero, las cercanas se desplazan más que las lejanas.
 *
 * API (global `EvPaisajes`): crear({ caja, mundo, reducido }) -> { cambiarMundo(mundo), celebrar(), nodo }
 *   caja: #mundo-fondo (las <img> del marco quedan debajo, tapadas) · celebrar(): las piezas `pj-alegre` dan un brinco
 * Con movimiento reducido todo queda quieto (lo hace el CSS) y no hay paralaje.
 */
(function (raiz) {
    'use strict';

    var serie = 0;

    /* ---------------------------------------------- Herramientas de dibujo ---------------------------------------------- */

    /**
     * Una pieza SVG. `o`: { x, y (desde abajo), w, h en %, c: clases de movimiento, e: estilos extra, estira: deformar al tamaño }
     * Con solo `w` la altura sale de la proporción del viewBox.
     */
    function pieza(vb, o, dibujo) {
        return '<svg class="pj-p ' + (o.c || '') + '" viewBox="0 0 ' + vb[0] + ' ' + vb[1] + '"' + (o.estira ? ' preserveAspectRatio="none"' : '') +
            ' style="left:' + (o.x || 0) + '%;bottom:' + (o.y || 0) + '%;width:' + o.w + (o.vw === false ? 'px' : 'vw') + ';' +
            (o.h ? 'height:' + o.h + 'vh;' : 'aspect-ratio:' + vb[0] + '/' + vb[1] + ';') + (o.e || '') + '">' + dibujo + '</svg>';
    }
    function capa(profundidad, piezas) { return '<div class="pj-capa" style="--prof:' + profundidad + '">' + piezas.join('') + '</div>'; }
    /** Degradado con id propio: devuelve { def, url }. `giro` en grados (90 = de arriba abajo). */
    function degradado(colores, radial, giro) {
        var id = 'pj' + (serie += 1), n = radial ? 'radialGradient' : 'linearGradient';
        return {
            def: '<' + n + ' id="' + id + '"' + (radial ? '' : ' gradientTransform="rotate(' + (giro === undefined ? 90 : giro) + ')"') + '>' + colores.map(function (c, i) {
                return '<stop offset="' + i / (colores.length - 1) + '" stop-color="' + c + '"/>';
            }).join('') + '</' + n + '>',
            url: 'url(#' + id + ')'
        };
    }
    /** Perfil suave que pasa por unas alturas (0 arriba, 100 abajo), cerrado por debajo. */
    function perfil(alturas, w, h) {
        var paso = w / (alturas.length - 1), d = 'M0 ' + alturas[0];
        for (var i = 1; i < alturas.length; i++) {
            var x0 = (i - 1) * paso, x1 = i * paso, m = (x0 + x1) / 2;
            d += 'C' + m + ' ' + alturas[i - 1] + ' ' + m + ' ' + alturas[i] + ' ' + x1 + ' ' + alturas[i];
        }
        return d + 'V' + h + 'H0Z';
    }
    /** Franja de terreno de lado a lado; sigue hacia abajo para que no asome un hueco entre dos. */
    function terreno(alturas, y, h, colores, extra) {
        var g = degradado(colores), d = perfil(alturas, 1000, 100);
        return pieza([1000, 100], { x: -6, y: y, w: 112, h: h, estira: true }, g.def + '<path d="M0 99H1000V700H0Z" fill="' + colores[colores.length - 1] + '"/><path d="' + d + '" fill="' + g.url + '"/>' + (extra ? extra(d) : ''));
    }
    /** Franja que se repite y avanza sin costura (olas, niebla, arena). */
    function corriente(y, h, dibujoDeUnPeriodo, segundos, estilo, alReves) {
        var uno = dibujoDeUnPeriodo;
        return pieza([1000, 100], { x: 0, y: y, w: 220, h: h, estira: true, c: 'pj-corre' + (alReves ? ' pj-vuelve' : ''), e: '--d:' + segundos + 's;' + (estilo || '') },
            uno + '<g transform="translate(500)">' + uno + '</g>');
    }
    function ola(amplitud, periodos, base) {
        var d = 'M0 ' + base, p = 500 / periodos;
        for (var i = 0; i < periodos; i++) { d += 'q' + p / 4 + ' ' + -amplitud + ' ' + p / 2 + ' 0t' + p / 2 + ' 0'; }
        return d + 'V600H0Z';
    }
    function nube(x, y, w, segundos, color, opacidad) {
        return pieza([200, 90], { x: 0, y: y, w: w, c: 'pj-nube', e: '--d:' + segundos + 's;--r:' + -(x / 100 * segundos) + 's;opacity:' + (opacidad || 0.92) },
            '<path d="M34 82a27 27 0 0 1 2-54 42 42 0 0 1 78-12 34 34 0 0 1 50 22 23 23 0 0 1 2 44z" fill="' + (color || '#fff') + '"/><path d="M34 82a27 27 0 0 1-20-10q40 4 80-6t92-12a23 23 0 0 1-20 28z" fill="#5a7fb0" opacity=".16"/>');
    }
    function sol(x, y, w, colores) {
        var g = degradado(colores, true), rayos = '';
        for (var i = 0; i < 12; i++) { rayos += '<path d="M194 0 270-13V13Z" transform="rotate(' + i * 30 + ')" fill="' + colores[1] + '" opacity=".5"/>'; }
        return pieza([600, 600], { x: x, y: y, w: w, c: 'pj-gira', e: '--d:90s' }, '<g transform="translate(300 300)">' + rayos + '</g>') +
            pieza([600, 600], { x: x, y: y, w: w, c: 'pj-late pj-alegre', e: '--d:5s' }, g.def + '<circle cx="300" cy="300" r="230" fill="' + colores[1] + '" opacity=".22"/><circle cx="300" cy="300" r="165" fill="' + g.url + '"/>');
    }

    /* ---------------------------------------------- Figuras ---------------------------------------------- */

    function cactus(x, y, w, retraso) {
        return pieza([120, 200], { x: x, y: y, w: w, c: 'pj-mece', e: '--d:6s;--a:1.1deg;--r:' + retraso + 's' },
            '<ellipse cx="62" cy="196" rx="44" ry="8" fill="#7a3d12" opacity=".3"/><g fill="none" stroke="#2f8566" stroke-width="26" stroke-linecap="round"><path d="M60 184V34"/><path d="M60 130H24V88"/><path d="M60 108h38V58"/></g>' +
            '<g fill="none" stroke="#5fc08c" stroke-width="5" stroke-linecap="round" opacity=".8"><path d="M54 184V36"/><path d="M18 120V90"/><path d="M92 92V60"/></g>' +
            '<g fill="none" stroke="#1d5a48" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M66 184V36M30 126V90M104 100V60"/></g>' +
            '<g fill="#ff7fa8"><circle cx="60" cy="18" r="8"/><circle cx="98" cy="42" r="6"/></g><g fill="#ffd9e5"><circle cx="60" cy="17" r="3"/><circle cx="98" cy="41" r="2.5"/></g>');
    }
    function palmera(x, y, w, alReves) {
        var hoja = '<path d="M0 0Q40-46 112-18 70-26 44-8 78-14 108 14 60-2 0 0Z" fill="#2fa35a"/><path d="M0 0Q46-32 104-14" stroke="#8fe08a" stroke-width="3" fill="none"/>';
        var hojas = [-172, -140, -104, -70, -34, -4, 24].map(function (a, i) {
            return '<g transform="translate(150 92) rotate(' + a + ')' + (a < -90 ? ' scale(1 -1)' : '') + '" opacity="' + (i % 2 ? 1 : 0.94) + '">' + hoja + '</g>';
        }).join('');
        var g = degradado(['#c98d52', '#7d4b22'], false, 0);
        return pieza([280, 420], { x: x, y: y, w: w, c: 'pj-mece', e: '--d:5.5s;--a:2.2deg;' + (alReves ? 'scale:-1 1;' : '') }, g.def + '<ellipse cx="140" cy="416" rx="60" ry="9" fill="#8a5a20" opacity=".3"/>' +
            '<path d="M118 420Q104 250 142 92H160Q134 250 156 420Z" fill="' + g.url + '"/><path d="M120 380q16 8 34 0M116 330q16 8 32 0M116 280q16 8 30 0M120 230q14 8 28 0M128 180q12 7 24 0M136 134q10 6 20 0" stroke="#5f3717" stroke-width="4" fill="none" opacity=".6"/>' +
            hojas + '<g fill="#7a4420" stroke="#4d2810" stroke-width="2"><circle cx="140" cy="104" r="11"/><circle cx="160" cy="106" r="11"/><circle cx="150" cy="116" r="11"/></g>');
    }
    function pino(x, y, w, retraso, tono) {
        var c = tono ? ['#2d6b58', '#235546', '#3f8a70'] : ['#2f8a4c', '#1f6637', '#58b56a'];
        return pieza([120, 210], { x: x, y: y, w: w, c: 'pj-mece', e: '--d:' + (5 + w / 4) + 's;--a:1.3deg;--r:' + retraso + 's' },
            '<path d="M52 160h16v50H52z" fill="#6b4426"/>' + [[168, 58, 78], [124, 48, 58], [80, 36, 12]].map(function (t) {
                return '<path d="M60 ' + t[2] + 'L' + (60 + t[1]) + ' ' + t[0] + 'Q60 ' + (t[0] + 12) + ' ' + (60 - t[1]) + ' ' + t[0] + 'Z" fill="' + c[0] + '"/><path d="M60 ' + t[2] + 'L' + (60 + t[1]) + ' ' + t[0] + 'Q' + (60 + t[1] / 2) + ' ' + (t[0] + 8) + ' 66 ' + (t[0] + 6) + 'Z" fill="' + c[1] + '"/><path d="M60 ' + (t[2] + 8) + 'L' + (60 - t[1] * 0.7) + ' ' + (t[0] - 8) + '" stroke="' + c[2] + '" stroke-width="4" stroke-linecap="round"/>';
            }).join(''));
    }
    function arbol(x, y, w, retraso) {
        var g = degradado(['#8fdc5c', '#3d9a3c'], true);
        return pieza([200, 240], { x: x, y: y, w: w, c: 'pj-mece', e: '--d:6s;--a:1.2deg;--r:' + retraso + 's' }, g.def +
            '<path d="M88 240q8-60 2-110h22q-6 50 4 110zM100 160 62 120M102 150l38-34" fill="#7a4d2a" stroke="#7a4d2a" stroke-width="9" stroke-linecap="round"/>' +
            '<g fill="#2f8236"><circle cx="54" cy="104" r="44"/><circle cx="148" cy="102" r="44"/><circle cx="100" cy="62" r="56"/></g><g fill="' + g.url + '"><circle cx="54" cy="96" r="38"/><circle cx="146" cy="94" r="38"/><circle cx="98" cy="54" r="50"/><circle cx="100" cy="104" r="36"/></g>' +
            '<g fill="#e8483f"><circle cx="48" cy="104" r="7"/><circle cx="92" cy="40" r="7"/><circle cx="136" cy="80" r="7"/><circle cx="112" cy="110" r="7"/><circle cx="158" cy="114" r="7"/></g>');
    }
    function hierba(x, w, retraso, colores, flor) {
        var d = '', f = '';
        for (var i = 0; i < 13; i++) {
            var bx = 10 + i * 15, alto = 40 + (i * 37) % 48, va = (i % 2 ? 1 : -1) * (6 + (i * 13) % 16);
            d += '<path d="M' + (bx - 6) + ' 120Q' + bx + ' ' + (120 - alto * 0.5) + ' ' + (bx + va) + ' ' + (120 - alto) + 'Q' + (bx + 6) + ' ' + (120 - alto * 0.4) + ' ' + (bx + 6) + ' 120Z" fill="' + colores[i % colores.length] + '"/>';
            if (flor && i % 4 === 1) {
                var fx = bx + va, fy = 120 - alto - 4;
                f += '<g fill="' + flor[i % flor.length] + '">' + [0, 72, 144, 216, 288].map(function (a) { return '<ellipse cx="' + fx + '" cy="' + (fy - 8) + '" rx="5" ry="8" transform="rotate(' + a + ' ' + fx + ' ' + fy + ')"/>'; }).join('') + '</g><circle cx="' + fx + '" cy="' + fy + '" r="5" fill="#ffd23d"/>';
            }
        }
        return pieza([200, 120], { x: x, y: -1, w: w, c: 'pj-mece', e: '--d:3.8s;--a:2.6deg;--r:' + retraso + 's' }, d + f);
    }
    function estrellas(cuantas, semilla, segundos, retraso, r) {
        var d = '';
        function azar(n) { var v = Math.sin(n * 127.1 + semilla * 311.7) * 43758.5453; return v - Math.floor(v); }   // siempre el mismo cielo
        for (var i = 0; i < cuantas; i++) { d += '<circle cx="' + (azar(i * 3) * 1600).toFixed(0) + '" cy="' + (azar(i * 3 + 1) * 900).toFixed(0) + '" r="' + (r * (0.5 + azar(i * 3 + 2) * 0.8)).toFixed(1) + '"/>'; }
        return pieza([1600, 900], { x: 0, y: 0, w: 100, h: 100, estira: false, c: 'pj-titila', e: '--d:' + segundos + 's;--r:' + retraso + 's' }, '<g fill="#fff">' + d + '</g>').replace('viewBox', 'preserveAspectRatio="xMidYMid slice" viewBox');
    }

    /* ---------------------------------------------- Los seis mundos ---------------------------------------------- */

    var MUNDOS = {
        desierto: function () {
            var mesa = degradado(['#c9613f', '#8d3b35']);
            function estratos(d) { return '<path d="' + d + '" fill="none" stroke="#ffd9a0" stroke-width="1.5" opacity=".75" vector-effect="non-scaling-stroke"/>'; }
            return { cielo: 'linear-gradient(#e8644f,#ff9d62 34%,#ffd08a 62%,#ffe6b3)', capas: [
                capa(4, [sol(62, 42, 24, ['#fffbe0', '#ffe27a', '#ffb84d']), nube(12, 78, 15, 130, '#ffe9d6', 0.8), nube(55, 66, 11, 165, '#ffd9c0', 0.75), nube(85, 86, 18, 150, '#ffe9d6', 0.7)]),
                capa(9, [pieza([1000, 220], { x: -4, y: 33, w: 108, h: 34, estira: true }, mesa.def +
                    '<path d="M0 220V120h40l16-70h110l20 66h60l12 34h90l14-104h70l10 50h44l16 54h130l20-30h60l14-78h96l18 70h50l12 38h92V220Z" fill="' + mesa.url + '"/><path d="M52 66h118M46 92h132M364 56h66M354 92h100M704 82h98M698 106h116" stroke="#f0a070" stroke-width="6" opacity=".55"/>')]),
                capa(16, [terreno([52, 30, 46, 14, 40, 26, 50], 18, 30, ['#f3b061', '#d98844'], estratos), cactus(8, 33, 4.5, -2), cactus(90, 35, 4, -4), cactus(72, 33, 3, -1)]),
                capa(26, [terreno([20, 48, 22, 56, 30, 50, 12], 5, 27, ['#ffc877', '#e39a4c'], estratos), corriente(13, 12, '<path d="M20 60h130M210 30h90M330 72h120M420 20h60M90 88h70" stroke="#fff1cf" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>', 14), cactus(2, 17, 9, 0), cactus(88, 12, 10.5, -3)]),
                capa(40, [terreno([54, 18, 44, 60, 36, 14, 40], -3, 18, ['#ffd68e', '#eeb062'], estratos), corriente(0, 11, '<path d="M60 40h160M300 66h110M400 26h70M20 80h90" stroke="#fff6dd" stroke-width="3" stroke-linecap="round" opacity=".7"/>', 8),
                    pieza([160, 70], { x: 22, y: 3, w: 9 }, '<path d="M4 70Q10 22 54 20T108 8q40 4 48 62z" fill="#a5603a"/><path d="M14 62q8-32 42-32t48-10q22 2 32 22" stroke="#e0a06a" stroke-width="7" fill="none" stroke-linecap="round"/>')])
            ] };
        },

        playa: function () {
            var mar = degradado(['#1f9fc4', '#27c0cf', '#66dcd4']), vela = degradado(['#ffffff', '#dbe9f5'], false, 0), isla = degradado(['#4fa572', '#2c7558']);
            return { cielo: 'linear-gradient(#36a9e6,#8fdcf5 42%,#d9f6f7 58%)', capas: [
                capa(4, [sol(6, 58, 21, ['#fffef0', '#ffe56b', '#ffc21f']), nube(20, 82, 17, 120), nube(48, 70, 12, 150), nube(80, 88, 20, 135), nube(92, 64, 10, 170)]),
                capa(9, [pieza([400, 120], { x: 66, y: 43, w: 24 }, isla.def + '<path d="M0 120Q40 66 96 70q30-60 86-60 60 4 84 56 70-10 134 54Z" fill="' + isla.url + '"/><path d="M96 70q30-60 86-60-40 30-40 76z" fill="#8fd29a" opacity=".5"/>')]),
                capa(12, [pieza([1000, 100], { x: -6, y: 10, w: 112, h: 36, estira: true }, mar.def + '<path d="M0 0H1000V100H0Z" fill="' + mar.url + '"/>'),
                    corriente(38, 6, '<path d="M20 60h60M130 30h40M220 70h80M340 40h50M430 66h40" stroke="#eaffff" stroke-width="4" stroke-linecap="round" opacity=".8"/>', 30)]),
                capa(18, [pieza([160, 190], { x: 70, y: 34, w: 9, c: 'pj-barco', e: '--d:60s' }, '<g class="pj-dentro pj-mece" style="--d:4s;--a:3deg">' + vela.def + '<path d="M80 12V140" stroke="#7a4a22" stroke-width="6"/><path d="M86 16Q150 70 142 128H86Z" fill="' + vela.url + '"/><path d="M74 30Q30 80 26 128H74Z" fill="#ff6b5e"/><path d="M8 140H152Q140 178 112 180H46Q18 178 8 140Z" fill="#b0622c"/><path d="M8 140H152l-4 12H12Z" fill="#fff"/></g>'),
                    corriente(27, 12, '<path d="' + ola(26, 4, 46) + '" fill="#2fc3d2"/><path d="' + ola(26, 4, 46).replace('V600H0Z', '') + '" stroke="#f2ffff" stroke-width="7" fill="none" opacity=".85"/>', 22)]),
                capa(24, [corriente(19, 13, '<path d="' + ola(30, 3, 44) + '" fill="#4fd3d6"/><path d="' + ola(30, 3, 44).replace('V600H0Z', '') + '" stroke="#ffffff" stroke-width="9" fill="none" opacity=".9"/>', 15, '', true)]),
                capa(34, [terreno([48, 34, 50, 60, 42, 30, 50], -2, 27, ['#ffe7b0', '#f0c27a']), pieza([1000, 100], { x: -6, y: 17, w: 112, h: 9, estira: true, c: 'pj-marea', e: '--d:6s' }, '<path d="M0 50Q60 92 130 60T280 66 430 52 590 74 740 48 880 66 1000 44" stroke="#fff" stroke-width="13" fill="none"/>')]),
                capa(46, [palmera(-5, 9, 23), palmera(83, 7, 21, true),
                    pieza([120, 115], { x: 20, y: 5, w: 5, c: 'pj-alegre' }, '<path d="M60 4 76 42l40 4-31 26 10 40-35-22-35 22 10-40L4 46l40-4z" fill="#ff8a5c" stroke="#d9603a" stroke-width="4" stroke-linejoin="round"/><g fill="#ffd0b0"><circle cx="60" cy="34" r="4"/><circle cx="60" cy="60" r="5"/><circle cx="40" cy="66" r="3.5"/><circle cx="80" cy="66" r="3.5"/></g>'),
                    pieza([150, 100], { x: 74, y: 3, w: 6.5, c: 'pj-cangrejo', e: '--d:9s' }, '<g stroke="#b8322a" stroke-width="7" stroke-linecap="round" fill="none"><path d="M38 66 16 84M44 76 28 96M112 66l22 18M106 76l16 20M36 50 16 32M114 50l20-18"/></g><ellipse cx="75" cy="60" rx="42" ry="28" fill="#f0503f"/><path d="M44 50q30-22 62 0" stroke="#ff9a86" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="14" cy="26" r="13" fill="#f0503f"/><circle cx="136" cy="26" r="13" fill="#f0503f"/><path d="M62 34V20M88 34V20" stroke="#b8322a" stroke-width="5"/><g fill="#fff"><circle cx="62" cy="17" r="8"/><circle cx="88" cy="17" r="8"/></g><g fill="#222"><circle cx="64" cy="17" r="4"/><circle cx="86" cy="17" r="4"/></g><path d="M64 66q11 9 22 0" stroke="#7d1b16" stroke-width="4" fill="none" stroke-linecap="round"/>')])
            ] };
        },

        espacio: function () {
            var gas = degradado(['#ffcf8a', '#f08a5d', '#a8456b'], false, 60), tierra = degradado(['#7fe0ff', '#2f7fd6', '#173a8a'], true), luna = degradado(['#a9b3cf', '#5b6488']), luna2 = degradado(['#8089ad', '#3a4166']);
            function crateres(lista) { return function (d) { return '<path d="' + d + '" fill="none" stroke="#dfe6fb" stroke-width="2" opacity=".6" vector-effect="non-scaling-stroke"/>' + lista.map(function (c) { return '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="' + c[2] * 0.22 + '" fill="#3b4368" opacity=".6"/><ellipse cx="' + c[0] + '" cy="' + (c[1] + c[2] * 0.07) + '" rx="' + c[2] * 0.86 + '" ry="' + c[2] * 0.15 + '" fill="#6a749c"/>'; }).join(''); }; }
            return { cielo: 'radial-gradient(60vw 50vh at 22% 26%,#5b2f8f99,transparent),radial-gradient(55vw 60vh at 84% 52%,#1d6b9c88,transparent),linear-gradient(#0a0d2b,#1a1c52 55%,#2d2a6b)', capas: [
                capa(3, [estrellas(80, 11, 4, 0, 2), estrellas(60, 77, 5.5, -2, 2.6), estrellas(34, 303, 3.2, -1, 3.6)]),
                capa(8, [pieza([220, 12], { x: 60, y: 84, w: 15, c: 'pj-fugaz', e: '--d:9s' }, '<path d="M0 6H206" stroke="#bfe6ff" stroke-width="3" stroke-linecap="round" opacity=".6"/><circle cx="208" cy="6" r="5" fill="#fff"/>'),
                    pieza([220, 12], { x: 30, y: 92, w: 11, c: 'pj-fugaz', e: '--d:13s;--r:-6s' }, '<path d="M0 6H206" stroke="#ffe3b0" stroke-width="3" stroke-linecap="round" opacity=".6"/><circle cx="208" cy="6" r="5" fill="#fff"/>'),
                    pieza([300, 300], { x: 79, y: 60, w: 13, c: 'pj-flota', e: '--d:11s' }, tierra.def + '<circle cx="150" cy="150" r="142" fill="#69c8ff" opacity=".18"/><circle cx="150" cy="150" r="122" fill="' + tierra.url + '"/><path d="M92 70q30-24 54 0t2 40-44 20-40-30zM160 130q44-16 66 16t-14 60-46 8-20-40zM70 180q24-8 40 12t-6 40-38-20z" fill="#5fc27a"/><path d="M60 110q50-20 100 0t90-10M70 214q50 18 110 0" stroke="#fff" stroke-width="8" fill="none" opacity=".55" stroke-linecap="round"/>')]),
                capa(14, [pieza([420, 280], { x: 1, y: 50, w: 22, c: 'pj-flota pj-alegre', e: '--d:8s' }, gas.def + '<path d="M40 178A190 46-18 0 1 366 72" stroke="#ffe6b8" stroke-width="15" fill="none" opacity=".7"/><circle cx="208" cy="132" r="92" fill="' + gas.url + '"/><path d="M122 106q84 24 172 0M117 138q90 26 182 0M128 174q80 20 160 0" stroke="#ffe0b0" stroke-width="11" fill="none" opacity=".45"/><path d="M40 178c-20 30 80 30 190-6s170-92 136-100" stroke="#ffe6b8" stroke-width="15" fill="none" stroke-linecap="round"/>'),
                    pieza([160, 90], { x: 0, y: 70, w: 8, c: 'pj-nube', e: '--d:70s;--r:-30s' }, '<g transform="rotate(-8 80 45)"><g fill="#3f74c9" stroke="#a9c8ff" stroke-width="3"><path d="M4 30h44v30H4zM112 30h44v30h-44z"/></g><path d="M26 30v30M134 30v30" stroke="#a9c8ff" stroke-width="3"/><rect x="58" y="22" width="44" height="46" rx="8" fill="#e8ecf7"/><path d="M48 45h10M102 45h10" stroke="#c4cce0" stroke-width="6"/><circle cx="80" cy="45" r="12" fill="#ffb84d"/><path d="M80 22V6" stroke="#e8ecf7" stroke-width="4"/><circle class="pj-dentro pj-titila" style="--d:1s" cx="80" cy="6" r="6" fill="#ff4d5e"/></g>')]),
                capa(24, [terreno([40, 18, 46, 24, 52, 16, 42], 6, 24, ['#8089ad', '#3a4166'], crateres([[180, 56, 50], [520, 60, 70], [850, 50, 44]]))]),
                capa(40, [terreno([24, 50, 30, 60, 44, 22, 40], -3, 22, ['#b4bddb', '#5b6488'], crateres([[90, 70, 60], [350, 72, 46], [690, 76, 80], [930, 64, 40]])),
                    pieza([160, 260], { x: 6, y: 12, w: 8, c: 'pj-flota', e: '--d:6s;--s:6px' }, '<path d="M36 138Q6 170 4 246L50 208ZM124 138q30 32 32 108l-46-38Z" fill="#d93f52"/><path d="M80 4q52 62 46 150l-10 60H44l-10-60Q28 66 80 4Z" fill="#f2f5fc"/><path d="M80 4q52 62 46 150l-10 60H84Z" fill="#c3cbe0"/><path d="M80 4q20 24 31 52H49Q60 28 80 4Z" fill="#ff5c6c"/><circle cx="80" cy="104" r="22" fill="#27457f" stroke="#ff5c6c" stroke-width="7"/><path d="M68 98q6-10 16-10" stroke="#bfe6ff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M56 214h48l-6 18H62z" fill="#7f8aa8"/>'),
                    pieza([120, 170], { x: 88, y: 14, w: 5.5, c: 'pj-alegre' }, '<path d="M20 0V170" stroke="#d5dbec" stroke-width="7"/><g><path d="M24 8h84v54H24z" fill="#ffd23d"/><path d="M24 35h84v14H24z" fill="#2f6fd0"/><path d="M24 49h84v13H24z" fill="#e5484d"/></g>')])
            ] };
        },

        pradera: function () {
            var torre = degradado(['#fff6e2', '#d9c3a0'], false, 0);
            function aspa(a) { return '<g transform="rotate(' + a + ')"><path d="M-3 0H3L5-112H-5Z" fill="#8a5a30"/><path d="M5-28H30V-110H5Z" fill="#fffaf0" stroke="#b88a5a" stroke-width="3"/><path d="M5-50H30M5-70H30M5-90H30" stroke="#d8b88e" stroke-width="3"/></g>'; }
            return { cielo: 'linear-gradient(#58b9ee,#b4e6f7 50%,#f1fbe6 66%)', capas: [
                capa(4, [sol(70, 56, 22, ['#fffef0', '#ffe56b', '#ffc21f']), nube(8, 80, 18, 125), nube(40, 88, 13, 155), nube(66, 72, 16, 140), nube(95, 82, 11, 170)]),
                capa(9, [terreno([50, 22, 46, 12, 40, 24, 48], 28, 30, ['#9fd4b4', '#78bd92'])]),
                capa(15, [terreno([30, 52, 24, 50, 34, 10, 36], 17, 32, ['#a3dc72', '#67b552']), arbol(17, 36, 6, -2), arbol(58, 33, 5, -4), arbol(64, 33, 4, -1),
                    pieza([200, 260], { x: 79, y: 41, w: 12 }, torre.def + '<path d="M72 92h56l22 168H50Z" fill="' + torre.url + '"/><path d="M62 96q38-52 76 0z" fill="#c9503f"/><path d="M88 260v-42a12 12 0 0 1 24 0v42z" fill="#7a4d2a"/><rect x="88" y="136" width="24" height="28" rx="12" fill="#5fa8d0" stroke="#fff" stroke-width="4"/>'),
                    pieza([260, 260], { x: 77.2, y: 49, w: 15.6, c: 'pj-gira', e: '--d:16s' }, '<g transform="translate(130 130)">' + [0, 90, 180, 270].map(aspa).join('') + '<circle r="10" fill="#6b4426"/></g>')]),
                capa(26, [terreno([44, 20, 54, 36, 16, 48, 28], 3, 28, ['#8fd25a', '#4da043']),
                    pieza([300, 90], { x: 30, y: 19, w: 18 }, '<g fill="#fff3dc" stroke="#c9a878" stroke-width="3">' + [10, 60, 110, 160, 210, 260].map(function (x) { return '<path d="M' + x + ' 90V26l12-16 12 16V90Z"/>'; }).join('') + '<path d="M0 38h300v10H0zM0 66h300v10H0z"/></g>'), arbol(-4, 17, 17, 0), arbol(88, 14, 15, -3)]),
                capa(42, [terreno([30, 46, 24, 40, 52, 26, 40], -5, 17, ['#5db548', '#2f7f35']), hierba(-3, 24, 0, ['#3f9a3c', '#5fbb4a', '#2f7f35'], ['#ff7fb0', '#ffffff']), hierba(19, 20, -1.2, ['#4aa843', '#6cc552'], ['#ffb84d', '#b58cff']), hierba(39, 22, -2.4, ['#3f9a3c', '#5fbb4a'], null), hierba(60, 21, -0.6, ['#4aa843', '#2f7f35'], ['#ffffff', '#ff7fb0']), hierba(79, 24, -1.8, ['#3f9a3c', '#6cc552', '#2f7f35'], ['#b58cff', '#ffb84d'])])
            ] };
        },

        montana: function () {
            var lejos = degradado(['#b9d3ea', '#8fb3d4']), cerca = degradado(['#7f9cc4', '#4d6b98']), lago = degradado(['#5fb9d8', '#2f86b5']);
            return { cielo: 'linear-gradient(#4aa3dc,#a6dbf2 48%,#eaf7f4 66%)', capas: [
                capa(4, [sol(14, 58, 19, ['#fffef2', '#ffe98a', '#ffcd3c']), nube(30, 84, 17, 130), nube(62, 76, 14, 155), nube(88, 88, 19, 140)]),
                capa(8, [pieza([1000, 300], { x: -4, y: 32, w: 108, h: 44, estira: true }, lejos.def + '<path d="M0 300V170L110 60 200 150 320 20 440 160 540 80 660 190 800 40 910 150 1000 90V300Z" fill="' + lejos.url + '"/><path d="M110 60 74 96l22-4 14 14 20-12 18 4zM320 20l-46 52 26-6 18 18 24-18 28 6zM540 80l-34 32 24-4 14 12 34-2zM800 40l-46 46 26-6 20 18 24-16 24 4z" fill="#fff"/>')]),
                capa(14, [pieza([1000, 340], { x: -4, y: 22, w: 108, h: 48, estira: true }, cerca.def + '<path d="M0 340V120L90 30 210 190 300 120 430 250 560 220 700 260 800 110 890 20 1000 160V340Z" fill="' + cerca.url + '"/><path d="M90 30 210 190 170 340H120L104 200Z M890 20 1000 160V340H930L904 190Z" fill="#33507c" opacity=".45"/><path d="M90 30 44 76l24-4 18 22 20-16 24 12 14-4zM890 20l-50 50 26-6 18 24 20-18 22 10 22-8z" fill="#fff"/>'),
                ]),
                capa(20, [corriente(27, 13, '<path d="M0 70q60-50 130-20t120-10 130 20 120 10V100H0Z" fill="#fff" opacity=".5"/>', 60), terreno([40, 20, 44, 58, 50, 24, 36], 15, 22, ['#6fb87a', '#3f8a5c']), pino(4, 29, 4.5, 0, true), pino(9, 28, 3.5, -2, true), pino(27, 27, 3.5, -1, true), pino(66, 26, 4, -3, true), pino(93, 28, 5, -1, true)]),
                capa(26, [pieza([300, 260], { x: 60, y: 20, w: 17 }, '<path d="M0 260Q10 120 40 70 70 26 120 34L190 30Q250 30 270 90 296 160 300 260Z" fill="#75808f"/><path d="M40 70Q70 26 120 34L112 260H60Q20 160 40 70ZM196 40q50 0 66 60t20 160h-60Z" fill="#566173" opacity=".6"/><path d="M34 84Q58 14 120 24L190 20q62 0 84 76-34-34-84-38l-70 4q-50-2-86 22Z" fill="#5cae55"/>'),
                    '<div class="pj-cascada" style="left:66.5%;bottom:20%;width:4vw;height:calc(13vw - 1vh)"><i></i></div>',
                    pieza([1000, 100], { x: 24, y: 9, w: 60, h: 14, estira: true }, lago.def + '<path d="M20 50Q120 0 420 8T900 22q120 30 60 54T520 98 20 50Z" fill="' + lago.url + '"/>'),
                    pieza([600, 60], { x: 34, y: 12, w: 38, c: 'pj-titila', e: '--d:3.5s' }, '<path d="M10 14h90M180 10h60M300 22h130M90 34h110M260 46h70M420 42h110" stroke="#e6fbff" stroke-width="4" stroke-linecap="round" opacity=".85"/>')]),
                capa(40, [terreno([26, 52, 62, 70, 60, 48, 22], -4, 24, ['#5cae55', '#2c6e3c']), pino(-3, 8, 13, 0), pino(8, 5, 9, -2), pino(80, 5, 9.5, -3), pino(89, 8, 14, -1), hierba(20, 18, -1, ['#3f8f43', '#5bb04f'], ['#ffffff', '#ffd23d']), hierba(62, 18, -2, ['#3f8f43', '#2c6e3c'], ['#ff8fb1', '#ffffff']),
                    pieza([160, 80], { x: 40, y: 1, w: 7 }, '<path d="M6 80Q8 30 50 26T110 14q38 6 44 66z" fill="#7c8699"/><path d="M20 66q6-26 38-28t54-10" stroke="#b4bccb" stroke-width="7" fill="none" stroke-linecap="round"/>')])
            ] };
        },

        aula: function () {
            var suelo = degradado(['#c98d58', '#9a6234']), tablero = degradado(['#2f7058', '#1f5140']), fuera = degradado(['#6cc4f0', '#d3f1fa']);
            var libros = ['#e5484d', '#3a86e8', '#3fae5a', '#ffc52e', '#9a5bd6', '#f07f2e'];
            function estante(y) {
                var x = 14, d = '<rect x="4" y="' + (y + 92) + '" width="312" height="14" rx="4" fill="#9a6234"/><rect x="4" y="' + (y + 92) + '" width="312" height="5" rx="2" fill="#c98d58"/>';
                for (var i = 0; x < 290; i++) { var w = 16 + (i * 7 + y) % 13, h = 60 + (i * 23 + y) % 30; d += '<rect x="' + x + '" y="' + (y + 92 - h) + '" width="' + w + '" height="' + h + '" rx="3" fill="' + libros[(i + y) % 6] + '"/><path d="M' + (x + 3) + ' ' + (y + 102 - h) + 'h' + (w - 6) + 'M' + (x + 3) + ' ' + (y + 108 - h) + 'h' + (w - 6) + '" stroke="#fff" stroke-width="3" opacity=".7"/>'; x += w + 2; }
                return d;
            }
            function bote(x, w, color) {
                return pieza([100, 100], { x: x, y: 4, w: w }, '<path d="M12 26V84Q50 104 88 84V26Z" fill="#c9d1dc"/><path d="M60 30V93Q78 90 88 84V26Z" fill="#8f9bad" opacity=".6"/><path d="M12 44V72Q50 90 88 72V44Q50 62 12 44Z" fill="' + color + '"/><ellipse cx="50" cy="26" rx="38" ry="13" fill="#eef2f7" stroke="#8f9bad" stroke-width="3"/><ellipse cx="50" cy="26" rx="31" ry="9" fill="' + color + '"/><path d="M22 32q0 22 6 22t6-18 6 10 6-6z" fill="' + color + '"/>');
            }
            return { cielo: 'repeating-linear-gradient(90deg,#fff3d6 0 3.2vw,#fde8bd 3.2vw 6.4vw)', capas: [
                capa(6, [pieza([420, 360], { x: 2, y: 42, w: 23 }, fuera.def + '<rect width="420" height="360" rx="16" fill="#b9763f"/><rect x="18" y="18" width="384" height="324" rx="6" fill="' + fuera.url + '"/><circle cx="330" cy="84" r="34" fill="#ffe27a"/><path d="M18 342V262q80-50 170-12t214-30V342Z" fill="#7cc65a"/><g class="pj-dentro pj-vaga" style="--d:14s" fill="#fff"><path d="M60 120a18 18 0 0 1 4-36 28 28 0 0 1 52-6 22 22 0 0 1 34 42z"/><path d="M220 170a14 14 0 0 1 2-28 22 22 0 0 1 42-4 17 17 0 0 1 26 32z"/></g><path d="M203 18h14V342H203zM18 172H402v14H18z" fill="#d99a60"/>'),
                    pieza([460, 380], { x: 0, y: 41, w: 25.2, c: 'pj-mece', e: '--d:7s;--a:.500deg;transform-origin:50% 0' }, '<path d="M0 0H92Q104 190 60 380H6Q26 190 0 0ZM460 0H368Q356 190 400 380h54Q434 190 460 0Z" fill="#ff8a6b"/><path d="M30 0q12 190-10 380M62 0q12 190-20 380M430 0q-12 190 10 380M398 0q-12 190 20 380" stroke="#d9603f" stroke-width="5" fill="none" opacity=".6"/><rect x="-4" y="-4" width="468" height="22" rx="8" fill="#e0a13a"/>'),
                    pieza([900, 460], { x: 29, y: 41, w: 42 }, tablero.def + '<rect width="900" height="460" rx="14" fill="#b9763f"/><rect x="20" y="20" width="860" height="420" rx="6" fill="' + tablero.url + '"/><g fill="#e9f5ee" opacity=".75" font-family="Fredoka, cursive" font-size="62"><text x="52" y="96">Abc</text><text x="690" y="96">1+2</text></g><g stroke="#e9f5ee" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"><path d="M56 396q26-56 52 0t52 0 52 0M756 396V300M756 304h86v56h-86"/></g><rect x="300" y="440" width="300" height="16" rx="6" fill="#8d5626"/><g fill="#fff"><rect x="340" y="434" width="46" height="8" rx="4"/><rect x="410" y="434" width="30" height="8" rx="4" fill="#ffd23d"/></g>'),
                    pieza([320, 330], { x: 76, y: 46, w: 21 }, estante(0) + estante(110) + estante(220)),
                    pieza([120, 120], { x: 71.6, y: 82, w: 5 }, '<circle cx="60" cy="60" r="56" fill="#e5484d"/><circle cx="60" cy="60" r="46" fill="#fff"/><path d="M60 20v8M60 92v8M20 60h8M92 60h8" stroke="#333" stroke-width="5"/><g transform="translate(60 60)"><path class="pj-dentro pj-aguja" style="--d:3600s" d="M0 4V-24" stroke="#333" stroke-width="7" stroke-linecap="round"/><path class="pj-dentro pj-aguja" style="--d:60s" d="M0 6V-36" stroke="#333" stroke-width="4" stroke-linecap="round"/></g><circle cx="60" cy="60" r="5" fill="#e5484d"/>')]),
                capa(12, [pieza([1000, 120], { x: 0, y: 89, w: 100, h: 11, estira: true, c: 'pj-mece', e: '--d:5s;--a:.350deg;transform-origin:50% 0' }, '<path d="M0 4Q250 100 500 4Q750 100 1000 4" stroke="#8a5a30" stroke-width="3" fill="none"/>' + [60, 130, 205, 280, 350, 420, 490, 560, 640, 715, 790, 865, 935].map(function (x, i) { var y = 47 * Math.sin(x % 500 / 500 * 3.1416) + 4; return '<path d="M' + (x - 22) + ' ' + y + 'h44l-22 52z" fill="' + libros[i % 6] + '"/>'; }).join(''))]),
                capa(20, [pieza([1000, 260], { x: -5, y: -2, w: 110, h: 33, estira: true }, suelo.def + '<path d="M0 0H1000V260H0Z" fill="' + suelo.url + '"/><path d="M0 0H1000V12H0Z" fill="#fff3dc"/><path d="M0 60H1000M0 120H1000M0 190H1000M160 12V60M470 12V60M800 12V60M300 60v60M640 60v60M920 60v60M120 120v70M520 120v70M780 120v70M340 190v70M680 190v70" stroke="#7d4b22" stroke-width="3" opacity=".5"/>')]),
                capa(34, [pieza([200, 260], { x: 2, y: 8, w: 12 }, '<path d="M96 180h12v40H96zM50 226q50-26 100 0v14H50z" fill="#a86f3c"/><circle cx="100" cy="100" r="78" fill="#2f8fd6"/><g class="pj-dentro pj-vaga" style="--d:9s" fill="#6cc46a"><path d="M60 60q30-24 50 0t-6 40-40 10zM112 110q36-10 40 18t-30 34-26-30zM50 122q20-4 26 16t-16 14z"/></g><circle cx="100" cy="100" r="78" fill="none" stroke="#1b5f95" stroke-width="5"/><path d="M66 48q18-16 40-14" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".7"/><path d="M36 30a96 96 0 0 0 64 156 96 96 0 0 0 70-30" stroke="#d99a45" stroke-width="10" fill="none" stroke-linecap="round"/>'),
                    bote(15, 6, '#3a86e8'), bote(20.5, 5.5, '#ffc52e'), bote(76, 5.5, '#3fae5a'), bote(81, 6, '#e5484d'),
                    pieza([160, 240], { x: 88, y: 5, w: 10, c: 'pj-mece', e: '--d:5s;--a:1.5deg' }, '<g fill="none" stroke="#2f8a4c" stroke-width="7" stroke-linecap="round"><path d="M80 170Q78 90 40 50M80 170Q84 70 92 30M80 170q6-60 48-90"/></g><g fill="#45b565"><path d="M44 56Q4 60 8 18 46 14 44 56ZM92 36Q58 18 86 0 122 14 92 36ZM126 82q-2-38 32-34 4 36-32 34ZM74 120q-38 4-46-28 36-10 46 28ZM84 104q10-34 42-22-6 30-42 22Z"/></g><path d="M44 166h72l-10 70H54Z" fill="#d9703f"/><path d="M38 156h84v18H38z" fill="#f08a52"/>')])
            ] };
        }
    };

    function crear(op) {
        var doc = raiz.document, actual = null, marco = doc.createElement('div'), alegria = 0;
        marco.className = 'pj';
        op.caja.appendChild(marco);

        function cambiarMundo(mundo) {
            if (mundo === actual || !MUNDOS[mundo]) { return; }
            actual = mundo;
            var m = MUNDOS[mundo](), nuevo = doc.createElement('div'), viejos = Array.prototype.slice.call(marco.children);
            nuevo.className = 'pj-mundo pj-mundo--' + mundo;
            nuevo.style.background = m.cielo;
            nuevo.innerHTML = m.capas.join('');
            marco.appendChild(nuevo);
            raiz.setTimeout(function () { viejos.forEach(function (v) { v.remove(); }); }, 700);   // el nuevo entra con fundido (CSS)
        }
        cambiarMundo(op.mundo);

        if (!op.reducido) {
            var pendiente = false, x = 0, y = 0;
            raiz.addEventListener('pointermove', function (e) {
                x = e.clientX / raiz.innerWidth - 0.5; y = e.clientY / raiz.innerHeight - 0.5;
                if (pendiente) { return; }
                pendiente = true;
                raiz.requestAnimationFrame(function () {
                    pendiente = false;
                    marco.style.setProperty('--mx', (-x).toFixed(3)); marco.style.setProperty('--my', (-y).toFixed(3));
                });
            }, { passive: true });
        }
        return {
            nodo: marco,
            cambiarMundo: cambiarMundo,
            celebrar: function () {
                raiz.clearTimeout(alegria); marco.classList.remove('is-fiesta'); void marco.offsetWidth; marco.classList.add('is-fiesta');
                alegria = raiz.setTimeout(function () { marco.classList.remove('is-fiesta'); }, 1800);
            }
        };
    }

    raiz.EvPaisajes = { crear: crear, MUNDOS: Object.keys(MUNDOS) };
}(window));
