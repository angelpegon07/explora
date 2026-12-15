// Pruebas de public/juegos/juegos/laberinto/js/lab-mapas.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { almacen, cargar, conSemilla } from './ayudas-laberinto.mjs';

const L = cargar(['lab-mapas.js']).LabMapas;

test('hay 10 tipos de laberinto', () => assert.equal(Object.keys(L.TIPOS).length, 10));

for (const tipo of Object.keys(L.TIPOS)) {
    test(`${tipo}: 200 mapas con borde cerrado y todo conectado; 500 sin repetir`, () => {
        const vistos = new Set();
        for (let s = 1; s <= 500; s++) {
            const mapa = L.generar(tipo, conSemilla(s));
            vistos.add(mapa.join(''));
            if (s > 200) continue;
            assert.equal(mapa.length, L.FILAS);
            mapa.forEach((fila) => assert.match(fila, /^\*[*_]{25}\*$/));
            assert.equal(mapa[0] + mapa[L.FILAS - 1], '*'.repeat(L.COLS * 2));
            const d = L.distancias(mapa, L.INICIO);
            [...L.ESQUINAS, L.INICIO].forEach(([f, c]) => assert.equal(mapa[f][c], '_'));
            mapa.forEach((fila, f) => [...fila].forEach((x, c) => {
                if (x === '_') assert.ok(d[f][c] < Infinity, `semilla ${s}: [${f},${c}] aislada`);
            }));
        }
        assert.equal(vistos.size, 500);
    });
}

test('simetrico: la mitad derecha refleja la izquierda', () => {
    for (let s = 1; s <= 50; s++) L.generar('simetrico', conSemilla(s)).forEach((f) => assert.equal(f, [...f].reverse().join('')));
});

test('elegir no repite un mapa jugado ni el tipo anterior', () => {
    const alm = almacen(), vistos = new Set();
    let previo = null;
    for (let i = 0; i < 100; i++) {
        const { tipo, mapa } = L.elegir(alm, conSemilla(i % 3 + 1)); // azar repetido a propósito
        assert.notEqual(tipo, previo);
        assert.ok(!vistos.has(mapa.join('')), `partida ${i} repite mapa`);
        vistos.add(mapa.join('')); previo = tipo;
    }
});

test('elegir funciona sin almacén, con uno que lanza y con datos corruptos', () => {
    assert.equal(L.elegir(null).mapa.length, L.FILAS);
    assert.equal(L.elegir({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }).mapa.length, L.FILAS);
    const roto = almacen(); roto.setItem('lab-mapas-jugados', '{mal');
    assert.equal(L.elegir(roto).mapa.length, L.FILAS);
});

test('un tipo desconocido da un error claro', () => {
    assert.throws(() => L.generar('nada'), /desconocido/);
    assert.throws(() => L.generar('toString'), /desconocido/);
});

test('centro y tamano: los carriles miden 1, los muros MURO, y encajan con ANCHO', () => {
    let total = 0;
    for (let i = 0; i < L.COLS; i++) { assert.ok(Math.abs(L.centro(i) - (total + L.tamano(i) / 2)) < 1e-9); total += L.tamano(i); }
    assert.ok(Math.abs(total - L.ANCHO) < 1e-9);
});

test('salaLejana respeta la distancia, las ocupadas y las esquinas', () => {
    for (let s = 1; s <= 100; s++) {
        const mapa = L.generar('islas', conSemilla(s)), ocupadas = [[9, 1], [9, 25]];
        const [f, c] = L.salaLejana(mapa, L.INICIO, ocupadas, 10, conSemilla(s));
        assert.ok(L.distancias(mapa, L.INICIO)[f][c] >= 10);
        assert.ok(![...ocupadas, ...L.ESQUINAS].some((o) => o[0] === f && o[1] === c));
    }
    assert.ok(L.salaLejana(L.generar('islas', conSemilla(1)), L.INICIO, [], 9999)); // imposible: devuelve la más lejana
});

test('hay caminos de sobra: de media, un 15 % más de puertas que el mínimo', () => {
    for (const tipo of Object.keys(L.TIPOS)) {
        let puertas = 0;
        for (let s = 1; s <= 50; s++) L.generar(tipo, conSemilla(s)).forEach((fila, f) => [...fila].forEach((x, c) => { if (x === '_' && (f + c) % 2) puertas++; }));
        const salas = 9 * 13;
        assert.ok(puertas / 50 >= (salas - 1) * 1.15, `${tipo}: ${puertas / 50} puertas`);
    }
});
