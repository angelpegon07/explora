/**
 * pz-cortes.js — forma de las piezas del rompecabezas (sin DOM ni Phaser).
 *
 * Cada lado de una pieza es 1 (pestaña hacia fuera), -1 (hueco) o 0 (borde del tablero). El lado que comparten dos vecinas
 * vale lo contrario en cada una: la pestaña de una entra en el hueco de la otra.
 *
 * API (global `PzCortes`):
 *   crear(n, azar) -> { n, lados(f, c) -> { arriba, derecha, abajo, izquierda } }   rejilla de n × n; azar() en [0, 1)
 *   contorno(lados, pestana?) -> string    trazado SVG de la pieza en el cuadrado unidad (0..1); vale para new Path2D()
 *   MARGEN                                  lo que puede salir una pestaña, en fracción del lado: el lienzo de cada pieza lo deja libre
 */
(function (raiz) {
    'use strict';

    var MARGEN = 0.25, PESTANA = 0.22;

    function crear(n, azar) {
        // horizontal[f][c]: lado entre (f, c) y (f + 1, c), visto desde la de arriba. vertical[f][c]: entre (f, c) y (f, c + 1).
        var horizontal = [], vertical = [], f, c;
        for (f = 0; f < n; f++) {
            horizontal.push([]); vertical.push([]);
            for (c = 0; c < n; c++) {
                horizontal[f].push(azar() < 0.5 ? 1 : -1);
                vertical[f].push(azar() < 0.5 ? 1 : -1);
            }
        }
        return {
            n: n,
            lados: function (f, c) {
                return {
                    arriba: f > 0 ? -horizontal[f - 1][c] : 0,
                    derecha: c < n - 1 ? vertical[f][c] : 0,
                    abajo: f < n - 1 ? horizontal[f][c] : 0,
                    izquierda: c > 0 ? -vertical[f][c - 1] : 0
                };
            }
        };
    }

    /** Un lado de (x0, y0) a (x1, y1), recorrido en sentido horario: la pestaña sale hacia fuera de la pieza (a la izquierda del avance). */
    function lado(x0, y0, x1, y1, tipo, pestana) {
        if (!tipo) { return ' L' + x1 + ' ' + y1; }
        var dx = x1 - x0, dy = y1 - y0, nx = dy * tipo, ny = -dx * tipo;   // normal hacia fuera (tipo 1) o hacia dentro (-1)
        function p(a, b) { return (x0 + dx * a + nx * b).toFixed(3) + ' ' + (y0 + dy * a + ny * b).toFixed(3); }
        // Cuello estrecho entre el 36 % y el 64 % del lado y cabeza redonda algo más ancha.
        return ' L' + p(0.36, 0) +
            ' C' + p(0.40, 0.02) + ' ' + p(0.30, pestana) + ' ' + p(0.5, pestana) +
            ' C' + p(0.70, pestana) + ' ' + p(0.60, 0.02) + ' ' + p(0.64, 0) +
            ' L' + x1 + ' ' + y1;
    }

    function contorno(l, pestana) {
        var t = pestana || PESTANA;
        return 'M0 0' + lado(0, 0, 1, 0, l.arriba, t) + lado(1, 0, 1, 1, l.derecha, t) + lado(1, 1, 0, 1, l.abajo, t) + lado(0, 1, 0, 0, l.izquierda, t) + ' Z';
    }

    raiz.PzCortes = { crear: crear, contorno: contorno, MARGEN: MARGEN };
}(window));
