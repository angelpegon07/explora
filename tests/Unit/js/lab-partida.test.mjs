// Pruebas de public/juegos/juegos/laberinto/js/lab-partida.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, conSemilla } from './ayudas-laberinto.mjs';

const { LabMapas: M, LabPartida: P } = cargar(['lab-mapas.js', 'lab-partida.js']);
const R = P.REGLAS;
const plano = (x) => JSON.parse(JSON.stringify(x));

/** Todas las salas unidas: pasillos rectos en las dos direcciones. */
const ABIERTO = Array.from({ length: M.FILAS }, (_, f) => Array.from({ length: M.COLS }, (_, c) => (
    f === 0 || c === 0 || f === M.FILAS - 1 || c === M.COLS - 1 || (f % 2 === 0 && c % 2 === 0) ? '*' : '_')).join(''));

function nueva(op = {}) {
    const p = P.crear({ nivel: 1, mapa: ABIERTO, preguntas: [0, 1, 2, 3, 4, 5].map((n) => ({ pregunta: 'P' + n })), azar: conSemilla(7), ...op });
    const visto = {};
    for (const e of ['pregunta', 'fin', 'explosion', 'aviso', 'regreso', 'vacio', 'impacto', 'choque']) { visto[e] = []; p.on(e, (d) => visto[e].push(d)); }
    return { p, visto };
}
/** Aparta los ovnis para que no interfieran. */
const sinOvnis = (p) => p.ovnis.forEach((o) => { o.estado = 'fuera'; o.espera = 1e9; });
const poner = (o, sala) => { o.estado = 'vivo'; o.a = sala.slice(); o.de = sala.slice(); o.k = 0; };

test('la nave avanza mientras se mantiene la dirección y se detiene en el muro', () => {
    const { p } = nueva(); sinOvnis(p); p.jugar();
    p.dirigir(['izquierda']); p.avanzar(R.NAVE_MS * 3 + 20);
    assert.deepEqual(plano(p.nave.de), [9, 7]);
    p.avanzar(5000);
    assert.deepEqual(plano(p.nave.a), [9, 1]);
    assert.equal(p.nave.k, 1);
});

test('un toque mueve una sola sala y, en marcha, se puede dar media vuelta', () => {
    const { p } = nueva(); sinOvnis(p); p.jugar();
    p.empujar('arriba'); p.avanzar(2000);
    assert.deepEqual(plano(p.nave.a), [7, 13]);
    p.empujar('abajo'); p.avanzar(80); p.empujar('arriba'); p.avanzar(2000);
    assert.deepEqual(plano(p.nave.a), [7, 13]);
});

test('en mapas reales la nave nunca entra en un muro con entradas al azar', () => {
    for (const tipo of Object.keys(M.TIPOS)) {
        const azar = conSemilla(3), { p } = nueva({ mapa: M.generar(tipo, conSemilla(5)), azar }); p.jugar();
        for (let i = 0; i < 400 && p.estado !== 'fin'; i++) {
            const d = Object.keys(M.DIRS)[Math.floor(azar() * 4)];
            if (azar() < 0.5) p.empujar(d); else p.dirigir([d]);
            p.avanzar(azar() * 200);
            assert.equal(p.mapa[p.nave.a[0]][p.nave.a[1]], '_');
            assert.equal(p.mapa[(p.nave.a[0] + p.nave.de[0]) / 2][(p.nave.a[1] + p.nave.de[1]) / 2], '_');
            if (p.estado === 'pregunta') { p.responder(true); p.continuar(); }
        }
    }
});

test('el láser gasta munición, destruye al ovni y este reaparece lejos tras el aviso', () => {
    const { p, visto } = nueva(); sinOvnis(p); p.jugar();
    const o = p.ovnis[0]; poner(o, [9, 19]);
    assert.equal(p.disparar(), true);
    assert.equal(p.municion, 2);
    assert.equal(p.disparar(), false); // uno a la vez
    p.avanzar(600);
    assert.equal(visto.explosion.length, 1);
    assert.equal(o.estado, 'fuera');
    p.avanzar(R.OVNI_FUERA_MS - 800);
    assert.equal(o.estado, 'fuera');
    p.avanzar(500);
    assert.equal(o.estado, 'aviso');
    assert.ok(M.distancias(ABIERTO, p.nave.a)[o.a[0]][o.a[1]] >= R.OVNI_LEJOS);
    p.avanzar(R.OVNI_AVISO_MS + 20);
    assert.equal(o.estado, 'vivo');
    assert.equal(visto.regreso.length, 1);
    assert.equal(p.ovnis.length, 4);
});

test('el láser se detiene en el muro y sin munición solo avisa', () => {
    const { p, visto } = nueva({ mapa: M.generar('columnas', conSemilla(2)) }); sinOvnis(p); p.jugar();
    for (let i = 0; i < 3; i++) { assert.equal(p.disparar(), true); p.avanzar(2000); }
    assert.equal(visto.impacto.length, 3);
    assert.ok(visto.impacto.every((i) => i.x < M.ANCHO && i.x > M.centro(13)));
    assert.equal(p.disparar(), false);
    assert.equal(visto.vacio.length, 1);
    assert.equal(p.municion, 0);
});

test('un ovni vivo quita una vida y protege 3 s; mientras avisa no hace daño', () => {
    const { p, visto } = nueva(); sinOvnis(p); p.jugar();
    const o = p.ovnis[0]; poner(o, p.nave.a); o.estado = 'aviso'; o.espera = 500;
    p.avanzar(400);
    assert.equal(p.vidas, 3);
    p.avanzar(200);
    assert.equal(p.vidas, 2);
    assert.equal(visto.choque.length, 1);
    poner(o, p.nave.a); p.avanzar(1000);
    assert.equal(p.vidas, 2);
    assert.equal(p.protegida, true);
});

test('sin vidas termina la partida', () => {
    const { p, visto } = nueva(); sinOvnis(p); p.jugar();
    for (let i = 0; i < 3; i++) { p.chocar(); p.avanzar(R.PROTECCION_MS + 20); }
    assert.equal(p.estado, 'fin');
    assert.equal(visto.fin[0].motivo, 'vidas');
    assert.equal(visto.fin[0].gano, false);
});

test('al llegar al destino abre la pregunta; acertar da +2 de munición con tope 6 y se cuenta una vez', () => {
    const { p, visto } = nueva(); sinOvnis(p); p.jugar();
    for (let n = 1; n <= 6; n++) {
        for (let i = 0; i < 400 && p.estado === 'jugando'; i++) { p.dirigir([M.siguienteDir(ABIERTO, p.nave.a, p.destino)].filter(Boolean)); p.avanzar(50); }
        assert.equal(p.estado, 'pregunta');
        assert.deepEqual(plano(p.nave.a), plano(p.destino));
        assert.equal(p.responder(true), true);
        assert.equal(p.responder(true), false);
        assert.equal(p.municion, Math.min(6, 3 + 2 * n));
        p.continuar();
        if (n < 6) assert.notDeepEqual(plano(p.destino), plano(p.nave.a));
    }
    assert.equal(visto.pregunta.length, 6);
    assert.equal(visto.fin[0].gano, true);
    assert.equal(visto.fin[0].motivo, 'preguntas');
});

test('en pausa no avanza nada; con la pregunta abierta solo corre el reloj', () => {
    const { p } = nueva(); p.jugar(); p.avanzar(500);
    p.pausar();
    const foto = () => JSON.stringify([p.nave, p.ovnis, p.segundos]);
    const antes = foto();
    p.dirigir(['derecha']); p.empujar('derecha'); p.avanzar(5000);
    assert.equal(p.disparar(), false);
    assert.equal(foto(), antes);
    p.jugar(); p.estado = 'pregunta';
    const ovnis = JSON.stringify(p.ovnis);
    p.avanzar(3000);
    assert.equal(JSON.stringify(p.ovnis), ovnis);
    assert.equal(p.segundos, 3);
    p.pausar(); p.jugar();
    assert.equal(p.estado, 'pregunta');
});

test('el tiempo se acaba a los 300 s', () => {
    const { p, visto } = nueva(); sinOvnis(p); p.jugar(); p.avanzar(301000);
    assert.equal(visto.fin.length, 1);
    assert.equal(visto.fin[0].motivo, 'tiempo');
    assert.equal(p.segundos, 300);
});

test('puntaje y formato de tiempo', () => {
    assert.equal(P.calcularPuntaje(6, 6, 0), 1000);
    assert.equal(P.calcularPuntaje(6, 6, 9999), 800);
    assert.equal(P.calcularPuntaje(3, 6, 150), 450);
    assert.equal(P.calcularPuntaje(0, 6, 0), 0);
    assert.equal(P.formatoTiempo(65), '01:05');
});
