// Pruebas de public/juegos/juegos/juego_ahorcado/js/ah-partida.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, conSemilla } from './ayudas-laberinto.mjs';

const { AhPartida: P } = cargar(['ah-partida.js'], {}, 'juego_ahorcado');

/** Palabras de prueba como las de pistas.json: [palabra, pista]. */
function palabras(n) {
    return Array.from({ length: n }, (_, i) => ['Río Magdalena ' + i, 'Pista ' + i]);
}
function nueva(lista = palabras(12), semilla = 1) { return P.crear({ palabras: lista, azar: conSemilla(semilla) }); }
/** Letras distintas de la palabra en juego que se adivinan con el teclado. */
function letrasDe(p) { return [...new Set(p.palabra.split('').filter(P.esLetra))]; }
/** Una letra del teclado que NO está en la palabra en juego. */
function letraAusente(p) { return 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789'.split('').find((c) => !p.palabra.includes(c)); }

test('reglas y niveles de siempre', () => {
    assert.deepEqual({ ...P.REGLAS }, { PALABRAS: 10, INTENTOS: 6 });
    assert.deepEqual({ ...P.NIVELES }, { 1: 'Principiante', 2: 'Experto' });
});

test('normaliza a mayúsculas sin tildes y conserva la Ñ', () => {
    assert.equal(P.normalizar('Río Atrato, Bogotá y Güicán'), 'RIO ATRATO, BOGOTA Y GUICAN');
    assert.equal(P.normalizar('Nariño'), 'NARIÑO');
    assert.equal(P.esLetra('Ñ'), true);
    assert.equal(P.esLetra('7'), true);
    assert.equal(P.esLetra(' '), false);
    assert.equal(P.esLetra(','), false);
});

test('una partida tiene 10 palabras distintas y empieza en la primera con 6 intentos', () => {
    const p = nueva();
    assert.equal(p.total, 10);
    assert.equal(p.ronda, 1);
    assert.equal(p.intentos, 6);
    assert.equal(p.estado, 'jugando');
    assert.match(p.palabra, /^RIO MAGDALENA \d+$/);
    assert.match(p.pista, /^Pista \d+$/);
});

test('con menos de 10 palabras se juegan todas', () => {
    assert.equal(nueva(palabras(4)).total, 4);
});

test('las casillas ocultan solo letras y números: espacios y signos se ven desde el principio', () => {
    const p = nueva([['Sí, 2 ríos', 'x']]);
    const c = [...p.casillas()];
    assert.deepEqual(c.map((x) => x.letra).join(''), 'SI, 2 RIOS');
    assert.deepEqual([...c.filter((x) => x.visible).map((x) => x.letra)], [',', ' ', ' ']);
    assert.equal(c.find((x) => x.letra === ',').esLetra, false);
});

test('acertar una letra destapa todas sus apariciones y no gasta intentos', () => {
    const p = nueva([['Casa', 'x']]);
    const r = p.intentar('a');
    assert.equal(r.ok, true);
    assert.deepEqual([...r.posiciones], [1, 3]);
    assert.equal(p.intentos, 6);
    assert.equal(p.casillas().filter((x) => x.visible).length, 2);
});

test('fallar gasta un intento; repetir una letra no cuenta', () => {
    const p = nueva([['Casa', 'x']]);
    assert.equal(p.intentar('Z').ok, false);
    assert.equal(p.intentos, 5);
    const otra = p.intentar('Z');
    assert.equal(otra.repetida, true);
    assert.equal(p.intentos, 5);
    assert.deepEqual([...p.usadas], ['Z']);
});

test('adivinar la palabra la gana, suma a la racha y avisa', () => {
    const p = nueva([['Ola', 'x'], ['Sol', 'y']]);
    const ganadas = [];
    p.on('ganada', (d) => ganadas.push(d));
    letrasDe(p).forEach((c) => p.intentar(c));
    assert.equal(p.estado, 'ganada');
    assert.equal(p.adivinadas, 1);
    assert.equal(p.racha, 1);
    assert.equal(ganadas.length, 1);
    // Ya no se aceptan letras hasta pasar a la siguiente.
    assert.equal(p.intentar('Q').ok, false);
    assert.equal(p.intentos, 6);
});

test('seis fallos pierden la palabra y cortan la racha (la mejor racha se guarda)', () => {
    const p = nueva([['Ola', 'x'], ['Sol', 'y'], ['Mar', 'z']]);
    letrasDe(p).forEach((c) => p.intentar(c));
    p.siguiente();
    letrasDe(p).forEach((c) => p.intentar(c));
    assert.equal(p.racha, 2);
    p.siguiente();
    const perdidas = [];
    p.on('perdida', (d) => perdidas.push(d));
    ['B', 'C', 'D', 'E', 'F', 'G'].forEach((c) => p.intentar(c));
    assert.equal(p.estado, 'perdida');
    assert.equal(p.intentos, 0);
    assert.equal(p.racha, 0);
    assert.equal(p.mejorRacha, 2);
    assert.equal(perdidas[0].motivo, 'intentos');
    // Al perder se ven todas las letras (la solución).
    assert.equal(p.casillas().every((x) => x.visible), true);
});

test('descubrir una letra destapa una oculta y cuesta un intento', () => {
    const p = nueva([['Casa', 'x']]);
    const r = p.descubrir();
    assert.equal(r.ok, true);
    assert.ok(['C', 'A', 'S'].includes(r.letra));
    assert.equal(p.intentos, 5);
    assert.ok(p.usadas.includes(r.letra));
    assert.equal(p.ayudas, 1);
});

test('no se puede descubrir con el último intento', () => {
    const p = nueva([['Casa', 'x']]);
    ['B', 'D', 'E', 'F', 'G'].forEach((c) => p.intentar(c));
    assert.equal(p.intentos, 1);
    assert.equal(p.puedeDescubrir(), false);
    assert.equal(p.descubrir().ok, false);
    assert.equal(p.intentos, 1);
});

test('descubrir la última letra que faltaba gana la palabra', () => {
    const p = nueva([['Aa', 'x']]);
    assert.equal(p.descubrir().ok, true);
    assert.equal(p.estado, 'ganada');
    assert.equal(p.adivinadas, 1);
});

test('saltar pierde la palabra sin gastar intentos', () => {
    const p = nueva();
    const perdidas = [];
    p.on('perdida', (d) => perdidas.push(d));
    p.saltar();
    assert.equal(p.estado, 'perdida');
    assert.equal(perdidas[0].motivo, 'saltada');
    assert.equal(p.adivinadas, 0);
});

test('siguiente pasa de palabra con intentos nuevos y al terminar la última avisa el fin con el resultado', () => {
    const p = nueva(palabras(3));
    const fines = [];
    p.on('fin', (d) => fines.push(d));
    const vistas = new Set();
    for (let i = 1; i <= 3; i++) {
        assert.equal(p.ronda, i);
        vistas.add(p.palabra);
        if (i === 2) { p.saltar(); } else { letrasDe(p).forEach((c) => p.intentar(c)); }
        assert.equal(p.siguiente(), i < 3);
        if (i < 3) { assert.equal(p.intentos, 6); assert.equal(p.estado, 'jugando'); assert.deepEqual([...p.usadas], []); }
    }
    assert.equal(vistas.size, 3);
    assert.equal(p.estado, 'fin');
    assert.deepEqual(fines.map((d) => ({ ...d })), [{ adivinadas: 2, total: 3, mejorRacha: 1 }]);
});

test('siguiente no hace nada mientras la palabra se está jugando', () => {
    const p = nueva();
    assert.equal(p.siguiente(), false);
    assert.equal(p.ronda, 1);
});

test('con la misma semilla sale el mismo orden de palabras', () => {
    assert.equal(nueva(palabras(12), 7).palabra, nueva(palabras(12), 7).palabra);
});

test('una letra ausente se reconoce como fallo', () => {
    const p = nueva();
    const r = p.intentar(letraAusente(p));
    assert.equal(r.ok, false);
    assert.deepEqual([...r.posiciones], []);
});
