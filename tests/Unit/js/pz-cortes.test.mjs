// Pruebas de public/juegos/juegos/puzzle/js/pz-cortes.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, conSemilla } from './ayudas-laberinto.mjs';

const { PzCortes: C } = cargar(['pz-cortes.js'], {}, 'puzzle');

test('las piezas vecinas casan y los bordes son planos', () => {
    for (const n of [4, 6, 8]) {
        const k = C.crear(n, conSemilla(n));
        for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
            const l = k.lados(f, c);
            if (c < n - 1) assert.equal(l.derecha, -k.lados(f, c + 1).izquierda);
            if (f < n - 1) assert.equal(l.abajo, -k.lados(f + 1, c).arriba);
            if (f === 0) assert.equal(l.arriba, 0);
            if (c === n - 1) assert.equal(l.derecha, 0);
            if (f === n - 1) assert.equal(l.abajo, 0);
            if (c === 0) assert.equal(l.izquierda, 0);
            for (const v of [l.arriba, l.derecha, l.abajo, l.izquierda]) assert.ok([-1, 0, 1].includes(v));
        }
    }
});

test('el contorno es un trazado cerrado que no sale del margen', () => {
    for (const lados of [{ arriba: 0, derecha: 1, abajo: -1, izquierda: 0 }, { arriba: 1, derecha: 1, abajo: 1, izquierda: 1 }, { arriba: -1, derecha: -1, abajo: -1, izquierda: -1 }]) {
        const t = C.contorno(lados);
        assert.match(t, /^M/); assert.match(t, /Z$/);
        const nums = t.match(/-?\d+(\.\d+)?/g).map(Number);
        assert.ok(Math.min(...nums) >= -C.MARGEN && Math.max(...nums) <= 1 + C.MARGEN, t);
    }
});

test('una pestaña sale del cuadrado y un hueco entra en él', () => {
    const nums = (t) => t.match(/-?\d+(\.\d+)?/g).map(Number);
    assert.ok(Math.max(...nums(C.contorno({ arriba: 0, derecha: 1, abajo: 0, izquierda: 0 }))) > 1.1);
    const hueco = nums(C.contorno({ arriba: 0, derecha: -1, abajo: 0, izquierda: 0 }));
    assert.ok(Math.max(...hueco) <= 1 && Math.min(...hueco) >= 0);
});

test('mismo azar, mismos cortes', () => {
    assert.equal(JSON.stringify(C.crear(6, conSemilla(3)).lados(2, 2)), JSON.stringify(C.crear(6, conSemilla(3)).lados(2, 2)));
});
