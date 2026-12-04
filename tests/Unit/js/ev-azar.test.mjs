// Pruebas de public/juegos/js/ev-azar.js (node --test tests/Unit/js/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// package.json es type:module: el .js se carga como script de navegador (sin module), igual que en producción.
const ventana = {};
vm.runInNewContext(readFileSync(new URL('../../../public/juegos/js/ev-azar.js', import.meta.url), 'utf8'), { window: ventana, Math });
const EvAzar = ventana.EvAzar;

/** Almacén falso en memoria con la forma de localStorage. */
function almacen() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
const banco = (n) => Array.from({ length: n }, (_, i) => ({ id: 'x' + i }));
const id = (x) => x.id;

test('barajar no muta la entrada y conserva los elementos', () => {
    const e = [1, 2, 3, 4, 5];
    const s = EvAzar.barajar(e);
    assert.deepEqual(e, [1, 2, 3, 4, 5]);
    assert.deepEqual([...s].sort(), [1, 2, 3, 4, 5]);
});

test('barajar alcanza las 6 permutaciones de 3 elementos', () => {
    const vistas = new Set();
    for (let i = 0; i < 500; i++) vistas.add(EvAzar.barajar([1, 2, 3]).join(''));
    assert.equal(vistas.size, 6);
});

test('barajar es determinista con un azar fijo', () => {
    const a = EvAzar.barajar([1, 2, 3, 4], () => 0.3);
    const b = EvAzar.barajar([1, 2, 3, 4], () => 0.3);
    assert.deepEqual(a, b);
});

test('elegir devuelve n distintos y, si n supera el banco, todo', () => {
    const r = EvAzar.elegir(banco(10), 4);
    assert.equal(new Set(r.map(id)).size, 4);
    assert.equal(EvAzar.elegir(banco(3), 9).length, 3);
});

test('elegirSinRepetir no repite ids de la partida anterior si el banco alcanza', () => {
    const al = almacen();
    for (let i = 0; i < 50; i++) {
        const a = EvAzar.elegirSinRepetir('k', banco(10), 4, id, { almacen: al }).map(id);
        const b = EvAzar.elegirSinRepetir('k', banco(10), 4, id, { almacen: al }).map(id);
        assert.equal(a.filter((x) => b.includes(x)).length, 0);
    }
});

test('elegirSinRepetir rellena con lo menos reciente si el banco no alcanza', () => {
    const al = almacen();
    for (let i = 0; i < 30; i++) {
        const r = EvAzar.elegirSinRepetir('k', banco(5), 4, id, { almacen: al });
        assert.equal(new Set(r.map(id)).size, 4);
    }
});

test('elegirSinRepetir funciona si el almacén lanza', () => {
    const roto = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    assert.equal(EvAzar.elegirSinRepetir('k', banco(8), 3, id, { almacen: roto }).length, 3);
    assert.equal(EvAzar.elegirSinRepetir('k', banco(8), 3, id, { almacen: null }).length, 3);
});

test('claves distintas no se mezclan', () => {
    const al = almacen();
    const a = EvAzar.elegirSinRepetir('a', banco(4), 4, id, { almacen: al }).map(id);
    const b = EvAzar.elegirSinRepetir('b', banco(4), 4, id, { almacen: al }).map(id);
    assert.equal(a.length + b.length, 8);
});
