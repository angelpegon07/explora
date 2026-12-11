/**
 * lab-naves.js — la nave del jugador, una por mundo: lanzadera (espacio), nave de madera y hojas (montaña), halcón dorado
 * (desierto), submarino (playa), abeja (pradera) y lápiz con alas de regla (aula).
 *
 * API (global `LabNaves`): crear(mundo, acento) -> canvas de 256 × 256, vista desde arriba y mirando a la derecha.
 *   `acento` es el color del nivel: aparece en todas (puntas de las alas y morro) para distinguir Principiante de Experto.
 *
 * Cada dibujo trabaja en un cuadro de 128 × 128 centrado en el (0, 0), con el morro en x = 58. Los trazados son cadenas SVG.
 */
(function (raiz) {
    'use strict';

    var BORDE = '#2b3547';

    /** Herramientas de dibujo sobre un contexto. */
    function pincel(g) {
        function degradado(y0, y1, colores) {
            var d = g.createLinearGradient(0, y0, 0, y1);
            colores.forEach(function (c, i) { d.addColorStop(i / (colores.length - 1), c); });
            return d;
        }
        var p = {
            g: g, degradado: degradado,
            /** Rellena un trazado; `borde` (color) es opcional. */
            forma: function (d, relleno, borde, grosor) {
                var t = new raiz.Path2D(d);
                if (relleno) { g.fillStyle = relleno; g.fill(t); }
                if (borde) { g.strokeStyle = borde; g.lineWidth = grosor || 2; g.lineJoin = g.lineCap = 'round'; g.stroke(t); }
            },
            /** Pinta `dibujo` solo dentro del trazado. */
            dentro: function (d, dibujo) { g.save(); g.clip(new raiz.Path2D(d)); dibujo(); g.restore(); },
            caja: function (color, x, y, w, h) { g.fillStyle = color; g.fillRect(x, y, w, h); },
            /** Repite el dibujo reflejado: `s` es 1 en el lado de abajo y -1 en el de arriba. */
            lados: function (dibujo) { [1, -1].forEach(function (s) { g.save(); g.scale(1, s); dibujo(s); g.restore(); }); },
            elipse: function (color, x, y, rx, ry, borde) {
                g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7);
                g.fillStyle = color; g.fill();
                if (borde) { g.strokeStyle = borde; g.lineWidth = 2; g.stroke(); }
            },
            cabina: function (x, rx, ry) {
                p.elipse(degradado(-ry, ry, ['#9be8ff', '#1c6fa8', '#08203d']), x, 0, rx, ry, BORDE);
                p.elipse('rgba(255,255,255,.8)', x + 2, -ry * 0.45, rx * 0.6, ry * 0.26);
            }
        };
        return p;
    }

    var FUSELAJE = 'M58 0C36-15 0-17-42-11L-42 11C0 17 36 15 58 0Z', MORRO = 'M58 0Q44-10 34-11L34 11Q44 10 58 0Z';

    var NAVES = {
        espacio: function (p, acento) {
            p.lados(function (s) {
                p.forma('M18 8L-22 50-42 52-32 10Z', p.degradado(8, 52, s < 0 ? ['#f2f6fb', '#9fb0c6'] : ['#b9c6d8', '#5f6f87']), BORDE);
                p.forma('M-6 34L-22 50-42 52-39 36Z', acento);
                p.forma('M-42 14H-20Q-14 14-14 21T-20 28H-42Q-48 28-48 21T-42 14Z', p.degradado(14, 30, ['#8492a8', '#dfe7f1', '#3d485b']), BORDE);
                p.elipse('#7ff0ff', -48, 21, 3, 5);
            });
            p.forma(FUSELAJE, p.degradado(-16, 16, ['#ffffff', '#d5deea', '#66758c']), BORDE);
            p.forma(MORRO, acento);
            p.forma('M-18-14V14M-32-12V12', null, 'rgba(43,53,71,.45)', 1);
            p.cabina(12, 17, 8);
        },

        montana: function (p, acento) {
            var ala = 'M20 8C20 34-8 58-50 56-48 34-24 10 20 8Z', cola = 'M-30 8C-36 24-50 28-60 25-60 14-50 6-30 6Z', borde = '#1c3f1a';
            p.lados(function (s) {
                p.forma(cola, acento, borde);
                p.forma(ala, p.degradado(8, 58, s < 0 ? ['#b6ea7c', '#5fae45'] : ['#7cc552', '#2f7a2f']), borde);
                p.dentro(ala, function () {
                    p.forma('M-60 40L-20 62-60 70Z', acento);
                    p.forma('M14 10Q-14 26-50 56M-2 18L-8 38M-14 26L-24 46M-2 18L-24 18M-14 26L-38 30', null, 'rgba(255,255,220,.6)', 1.6);
                });
            });
            p.forma(FUSELAJE, p.degradado(-16, 16, ['#d9a56a', '#a86f3c', '#5d3819']), '#3b2412');                   // casco de madera
            p.dentro(FUSELAJE, function () {
                p.forma('M-44-6Q-10-11 40-5M-44 1H36M-44 7Q-8 12 38 5M-24-16V16', null, 'rgba(59,36,18,.5)', 1.3);
            });
            p.forma(MORRO, acento, '#3b2412', 1.5);
            p.cabina(10, 16, 8);
        },

        desierto: function (p, acento) {
            var ala = 'M24 7C16 30-2 46-18 56L-28 47-34 55-40 44-48 48-38 9Z', borde = '#5b3a12';
            p.lados(function (s) {
                p.forma(ala, p.degradado(8, 56, s < 0 ? ['#ffe39a', '#e0a53a'] : ['#e9b650', '#a8701f']), borde);
                p.dentro(ala, function () {                                                                         // plumas
                    p.caja('#15788a', -60, 18, 90, 7); p.caja('#fff1c9', -60, 25, 90, 3); p.caja('#15788a', -60, 33, 90, 6);
                    p.caja(acento, -60, 42, 90, 20);
                    p.forma('M-10 10L-28 58M4 10L-12 58M-24 10L-40 54', null, 'rgba(91,58,18,.6)', 1.5);
                });
            });
            p.forma('M-36-8L-62-17-55-6-63 0-55 6-62 17-36 8Z', acento, borde);                                     // cola
            p.forma(FUSELAJE, p.degradado(-16, 16, ['#fff0b8', '#e9b650', '#8f5c17']), borde);
            p.dentro(FUSELAJE, function () { [-34, -24, -14].forEach(function (x) { p.caja('#15788a', x, -20, 4, 40); }); });
            p.forma(MORRO, '#5b3a12', borde, 1);
            p.forma('M34-11Q31 0 34 11', null, acento, 4);
            p.cabina(12, 15, 8);
        },

        playa: function (p, acento) {
            var casco = 'M-30-20H22C46-20 58-10 58 0S46 20 22 20H-30C-44 20-50 10-50 0S-44-20-30-20Z', borde = '#4a3508';
            p.elipse('rgba(200,225,235,.75)', -57, 0, 3.5, 19, BORDE);                                             // hélice
            p.caja(BORDE, -58, -3, 10, 6);
            p.lados(function () {
                p.forma('M20 16L2 46-18 48-10 16Z', acento, borde);
                p.forma('M-28 14L-44 36-56 36-46 10Z', acento, borde);
            });
            p.forma(casco, p.degradado(-20, 20, ['#fff3a6', '#ffcf2e', '#b87a08']), borde);
            p.dentro(casco, function () {
                p.caja('#ffffff', -22, -22, 5, 44); p.caja(acento, -17, -22, 7, 44); p.caja('#ffffff', -10, -22, 5, 44);
                p.forma('M44-22V22', null, 'rgba(74,53,8,.4)', 1.5);
            });
            p.lados(function () { [4, 18, 32].forEach(function (x) { p.elipse('#bfe9f7', x, 14.500, 2.8, 2.2, borde); }); });
            p.elipse('#8a97a6', -34, 0, 7, 7, borde); p.elipse('#3c4856', -34, 0, 3, 3);                           // escotilla
            p.cabina(22, 17, 9.500);
        },

        pradera: function (p, acento) {
            var cuerpo = 'M36 0C36-14 14-21-12-21-38-21-52-9-60 0-52 9-38 21-12 21 14 21 36 14 36 0Z', borde = '#3a2a0c';
            var alas = ['M16 12C22 40 4 60-14 58-28 54-20 26 4 10Z', 'M-8 12C-18 24-36 48-50 44-60 36-40 16-16 10Z'];
            p.lados(function () {
                alas.forEach(function (ala, i) {
                    p.forma(ala, p.degradado(8, 60, ['#ffffff', '#b9e2f6']), '#4c7c94');
                    p.dentro(ala, function () { if (i) { p.caja(acento, -70, 36, 40, 20); } else { p.caja(acento, -40, 44, 80, 20); } });
                });
                p.forma('M6 18Q8 36-8 50M-18 16Q-30 28-44 38', null, 'rgba(76,124,148,.65)', 1.3);
                p.forma('M48 7Q56 10 57 18', null, borde, 2.5); p.elipse(acento, 57, 19, 3.5, 3.5, borde);          // antenas
            });
            p.elipse(p.degradado(-15, 15, ['#6b5326', '#3a2a0c']), 41, 0, 15, 14, borde);                          // cabeza
            p.lados(function () { p.elipse('#ffffff', 48, 7, 4.500, 4.500, borde); p.elipse('#111111', 49.500, 7, 2, 2); });
            p.forma(cuerpo, p.degradado(-21, 21, ['#fff0a0', '#ffc928', '#c07f0a']), borde);
            p.dentro(cuerpo, function () { [-48, -32, -16].forEach(function (x) { p.caja('#3a2a0c', x, -24, 8, 48); }); });
            p.cabina(12, 14, 9);
        },

        aula: function (p, acento) {
            var ala = 'M18 12L-20 54-44 54-28 12Z', borde = '#4a3508';
            p.lados(function () {
                p.forma(ala, p.degradado(12, 54, ['#e8f4ff', '#8fc2f2']), BORDE);                                   // reglas
                p.dentro(ala, function () { p.caja(acento, -60, 43, 90, 14); });
                p.forma('M14 17L9 17M8 23L0 23M3 29L-2 29M-3 35L-11 35M-9 41L-14 41', null, BORDE, 1.8);
            });
            p.forma('M-46-13H-54Q-62-13-62 0T-54 13H-46Z', acento, BORDE);                                          // goma
            p.caja(p.degradado(-14, 14, ['#f4f7fb', '#b4c0ce', '#6b7889']), -48, -14, 11, 28);
            p.forma('M-48-14H-37V14H-48ZM-44-14V14M-41-14V14', null, BORDE, 1.3);
            p.forma('M26-14L58 0 26 14Q21 9 26 5 21 0 26-5 21-9 26-14Z', p.degradado(-14, 14, ['#ffe9c7', '#f0c68e', '#c99353']), borde);
            p.forma('M46-5L59 0 46 5Z', '#26242a');
            p.forma('M-37-14H26Q21-9 26-5 21 0 26 5 21 9 26 14H-37Z', '#ffc52e', borde);                            // lápiz
            p.caja('#ffe488', -36, -13, 60, 8); p.caja('#d98f10', -36, 5, 60, 8);
            p.cabina(-2, 15, 8.500);
        }
    };

    function crear(mundo, acento) {
        var c = raiz.document.createElement('canvas');
        c.width = c.height = 256;
        var g = c.getContext('2d');
        g.scale(2, 2); g.translate(64, 64);
        (NAVES[mundo] || NAVES.espacio)(pincel(g), acento);
        return c;
    }

    raiz.LabNaves = { crear: crear, MUNDOS: Object.keys(NAVES) };
}(window));
