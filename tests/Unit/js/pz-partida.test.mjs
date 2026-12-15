// Pruebas de public/juegos/juegos/puzzle/js/pz-partida.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, conSemilla } from './ayudas-laberinto.mjs';

const { PzPartida: P } = cargar(['pz-cortes.js', 'pz-partida.js'], {}, 'puzzle');

test('niveles y reglas del juego de siempre', () => {
    assert.equal(P.REGLAS.AYUDAS, 3);
    assert.equal(P.REGLAS.AYUDA_MS, 1500);
    assert.deepEqual({ ...P.NIVELES }, { 4: 'Principiante', 6: 'Intermedio', 8: 'Experto' });
});

test('el reloj empieza al coger la primera pieza', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) });
    p.avanzar(5000); assert.equal(p.segundos, 0); assert.equal(p.estado, 'listo');
    p.coger('0-0'); assert.equal(p.estado, 'jugando');
    p.avanzar(2500); assert.equal(p.segundos, 2);
});

test('el reloj avisa cada segundo', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }), visto = [];
    p.on('tiempo', (s) => visto.push(s)); p.coger('0-0'); p.avanzar(900); p.avanzar(1200);
    assert.deepEqual(visto, [1, 2]);
});

test('una pieza solo encaja en su casilla y una sola vez', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }), encajes = [], fallos = [];
    p.on('encaje', (x) => encajes.push(x.id)); p.on('fallo', (x) => fallos.push(x.id));
    p.coger('1-2');
    assert.equal(p.soltar('1-2', 2, 1), false); assert.equal(p.puestas, 0);
    assert.equal(p.soltar('1-2', 1, 2), true); assert.equal(p.soltar('1-2', 1, 2), false); assert.equal(p.puestas, 1);
    assert.equal(p.piezas.find((x) => x.id === '1-2').puesta, true);
    assert.deepEqual(encajes, ['1-2']); assert.deepEqual(fallos, ['1-2', '1-2']);
});

test('al poner todas termina una vez con el tiempo y las piezas', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }), fines = [];
    p.on('fin', (r) => fines.push({ ...r })); p.coger('0-0'); p.avanzar(61000);
    p.piezas.forEach((x) => p.soltar(x.id, x.f, x.c));
    assert.deepEqual(fines, [{ segundos: 61, piezas: 16 }]); assert.equal(p.estado, 'fin');
    p.avanzar(5000); assert.equal(p.segundos, 61);
});

test('tres ayudas y ninguna más', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }), restantes = [];
    p.on('ayudas', (n) => restantes.push(n));
    assert.equal(p.ayuda(), false); p.coger('0-0');
    assert.deepEqual([p.ayuda(), p.ayuda(), p.ayuda(), p.ayuda()], [true, true, true, false]);
    assert.equal(p.ayudas, 0); assert.deepEqual(restantes, [2, 1, 0]);
});

test('el reparto queda dentro de la mesa, con giro moderado y sin dos piezas en el mismo sitio', () => {
    for (const n of [4, 6, 8]) {
        const p = P.crear({ n, azar: conSemilla(n) }), vistos = new Set();
        assert.equal(p.piezas.length, n * n);
        for (const x of p.piezas) {
            assert.ok(x.mesa.x >= 0 && x.mesa.x <= 1 && x.mesa.y >= 0 && x.mesa.y <= 1 && Math.abs(x.mesa.giro) <= 15);
            vistos.add(Math.round(x.mesa.x * 50) + ':' + Math.round(x.mesa.y * 50));
        }
        assert.equal(vistos.size, n * n);
    }
});

test('el reparto mezcla las piezas: no salen en el orden del tablero', () => {
    const p = P.crear({ n: 6, azar: conSemilla(9) });
    const orden = [...p.piezas].sort((a, b) => a.mesa.y - b.mesa.y || a.mesa.x - b.mesa.x).map((x) => x.id);
    assert.notDeepEqual(orden, p.piezas.map((x) => x.id));
});
