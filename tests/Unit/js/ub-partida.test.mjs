// Pruebas de public/juegos/juegos/arrastra/js/ub-partida.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, conSemilla } from './ayudas-laberinto.mjs';

const { UbPartida: P } = cargar(['ub-partida.js'], {}, 'arrastra');

/** Lugares de prueba como los de data.js: nombre y coordenadas en texto, de 0 a 1. */
function lugares(n) {
    return Array.from({ length: n }, (_, i) => ({ name: 'L' + i, x: String(0.05 + (i % 4) * 0.25), y: String(0.05 + Math.floor(i / 4) * 0.25) }));
}
function nueva(n = 12, semilla = 1) { return P.crear({ lugares: lugares(n), minutos: 4, azar: conSemilla(semilla) }); }

test('reglas y niveles de siempre', () => {
    assert.deepEqual({ ...P.REGLAS }, { PUNTOS: 8, RADIO: 0.1 });
    assert.deepEqual({ ...P.NIVELES }, { 4: 'Principiante', 2: 'Experto' });
});

test('elige 8 puntos distintos con coordenadas numéricas y las etiquetas son esos 8', () => {
    const p = nueva();
    assert.equal(p.puntos.length, 8);
    const ids = p.puntos.map((q) => q.id);
    assert.equal(new Set(ids).size, 8);
    for (const q of p.puntos) { assert.equal(typeof q.x, 'number'); assert.equal(typeof q.y, 'number'); assert.equal(q.puesto, false); }
    assert.deepEqual([...p.etiquetas].sort(), [...ids].sort());
    assert.equal(p.estado, 'jugando');
});

test('con menos de 8 lugares usa todos', () => {
    assert.equal(nueva(5).puntos.length, 5);
});

test('acierta solo su punto', () => {
    const p = nueva();
    const [a, b] = p.puntos;
    const mal = p.intentar(a.id, b.x, b.y);
    assert.equal(mal.ok, false);
    assert.equal(mal.punto.id, b.id);
    const bien = p.intentar(a.id, a.x + 0.02, a.y - 0.02);
    assert.equal(bien.ok, true);
    assert.equal(bien.punto.id, a.id);
    assert.equal(p.aciertos, 1);
    assert.equal(a.puesto, true);
});

test('solo cuentan los 8 de la partida', () => {
    const p = nueva(12);
    const fuera = lugares(12).find((l) => !p.puntos.some((q) => q.nombre === l.name));
    const r = p.intentar(p.puntos[0].id, Number(fuera.x), Number(fuera.y));
    assert.equal(r.punto, null);
    assert.equal(r.ok, false);
});

test('fuera del radio no hay punto', () => {
    const p = P.crear({ lugares: [{ name: 'A', x: '0.5', y: '0.5' }], minutos: 4, azar: conSemilla(2) });
    assert.equal(p.intentar(p.puntos[0].id, 0.61, 0.5).punto, null);
    assert.equal(p.intentar(p.puntos[0].id, 0.59, 0.5).ok, true);
});

test('un punto puesto no se vuelve a aceptar', () => {
    const p = nueva();
    const a = p.puntos[0];
    assert.equal(p.intentar(a.id, a.x, a.y).ok, true);
    assert.equal(p.intentar(a.id, a.x, a.y).ok, false);
    assert.equal(p.aciertos, 1);
});

test('emite acierto y fallo', () => {
    const p = nueva();
    const visto = [];
    p.on('acierto', (q) => visto.push('acierto:' + q.id));
    p.on('fallo', (f) => visto.push('fallo:' + f.id));
    const [a, b] = p.puntos;
    p.intentar(a.id, b.x, b.y);
    p.intentar(a.id, a.x, a.y);
    assert.deepEqual(visto, ['fallo:' + a.id, 'acierto:' + a.id]);
});

test('fin con 8 aciertos y los segundos jugados', () => {
    const p = nueva();
    let fin = null;
    p.on('fin', (f) => { fin = f; });
    p.avanzar(3500);
    for (const q of p.puntos) p.intentar(q.id, q.x, q.y);
    assert.equal(p.estado, 'fin');
    assert.deepEqual({ ...fin }, { segundos: 3, aciertos: 8 });
    p.avanzar(5000);
    assert.equal(p.segundos, 3, 'el reloj se para al terminar');
});

test('el reloj emite cada segundo', () => {
    const p = nueva();
    const s = [];
    p.on('tiempo', (n) => s.push(n));
    p.avanzar(999); p.avanzar(2);
    p.avanzar(1000);
    assert.deepEqual(s, [1, 2]);
});

test('agotar detiene los intentos', () => {
    const p = nueva();
    let agotado = false;
    p.on('agotado', () => { agotado = true; });
    p.agotar();
    assert.equal(agotado, true);
    assert.equal(p.estado, 'agotado');
    const a = p.puntos[0];
    assert.equal(p.intentar(a.id, a.x, a.y).ok, false);
    assert.equal(p.aciertos, 0);
});
