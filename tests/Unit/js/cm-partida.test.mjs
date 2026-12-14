// Pruebas de public/juegos/juegos/completa/js/cm-partida.js (node --test tests/Unit/js/*.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, conSemilla } from './ayudas-laberinto.mjs';

const { CmPartida: P } = cargar(['cm-partida.js'], {}, 'completa');

/** Oraciones de prueba como las de completa.json. La respuesta de la i-ésima es «R<i>». */
function oraciones(n) {
    return Array.from({ length: n }, (_, i) => ({
        oracion: 'Antes ' + i + ' _div_blanco_ después ' + i + '.',
        respuesta: 'R' + i,
        opciones: ['R' + i, 'X' + i, 'Y' + i, 'Z' + i],
    }));
}
function nueva(opc = {}) {
    return P.crear({ oraciones: opc.lista || oraciones(12), nivel: opc.nivel || 'nivel1', azar: conSemilla(opc.semilla || 1) });
}
/** Una opción equivocada de la oración en juego. */
function equivocada(p) { return [...p.opciones].find((o) => o !== p.respuesta); }
/** Registra los eventos de una partida como [nombre, datos]. */
function oir(p) {
    const vistos = [];
    // Copia de los datos: vienen del contexto del script (otro «realm») y deepEqual distingue sus prototipos.
    for (const ev of ['acierto', 'fallo', 'vuelta', 'comodin', 'fin']) { p.on(ev, (d) => vistos.push([ev, { ...d }])); }
    return vistos;
}

test('reglas, niveles y multiplicador de racha', () => {
    assert.deepEqual({ ...P.REGLAS }, { ORACIONES: 10, PUNTOS: 10, VUELTAS_EXPERTO: 2 });
    assert.deepEqual({ ...P.NIVELES }, { nivel1: 'Principiante', nivel2: 'Experto' });
    assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(P.multiplicador), [1, 1, 1, 2, 2, 3, 3]);
});

test('estrellas al final según los aciertos', () => {
    assert.deepEqual([0, 3, 4, 6, 7, 8, 9, 10].map((a) => P.estrellas(a, 10)), [0, 0, 1, 1, 2, 2, 3, 3]);
    assert.equal(P.estrellas(4, 4), 3);
});

test('una partida tiene 10 oraciones distintas y empieza en la primera', () => {
    const p = nueva();
    assert.equal(p.total, 10);
    assert.equal(p.ronda, 1);
    assert.equal(p.estado, 'jugando');
    assert.equal(p.aciertos, 0);
    assert.equal(p.puntos, 0);
    assert.match(p.respuesta, /^R\d+$/);
});

test('con menos de 10 oraciones se juegan todas', () => {
    assert.equal(nueva({ lista: oraciones(4) }).total, 4);
});

test('la oración se parte en lo de antes y lo de después del hueco', () => {
    const p = nueva({ lista: oraciones(1) });
    assert.deepEqual([...p.partes()], ['Antes 0 ', ' después 0.']);
});

test('las opciones son las cuatro del dato, barajadas, y contienen la respuesta', () => {
    const p = nueva({ lista: oraciones(1), semilla: 7 });
    assert.deepEqual([...p.opciones].sort(), ['R0', 'X0', 'Y0', 'Z0']);
    assert.ok(p.opciones.includes(p.respuesta));
});

test('acertar suma 10 puntos por el multiplicador de la racha y añade una pieza', () => {
    const p = nueva();
    const vistos = oir(p);
    const r = p.elegir(p.respuesta);
    assert.equal(r.ok, true);
    assert.equal(r.puntos, 10);
    assert.equal(p.estado, 'acertada');
    assert.equal(p.aciertos, 1);
    assert.equal(p.racha, 1);
    assert.equal(vistos[0][0], 'acierto');
    assert.equal(vistos[0][1].multiplicador, 1);
});

test('la racha multiplica: ×2 desde la 3.ª seguida y ×3 desde la 5.ª', () => {
    const p = nueva();
    const puntos = [];
    for (let i = 0; i < 6; i++) { puntos.push(p.elegir(p.respuesta).puntos); p.siguiente(); }
    assert.deepEqual(puntos, [10, 10, 20, 20, 30, 30]);
    assert.equal(p.puntos, 120);
    assert.equal(p.mejorRacha, 6);
});

test('fallar corta la racha, no suma y dice cuál era la respuesta', () => {
    const p = nueva();
    const vistos = oir(p);
    p.elegir(p.respuesta); p.siguiente();
    const correcta = p.respuesta;
    const r = p.elegir(equivocada(p));
    assert.equal(r.ok, false);
    assert.equal(p.estado, 'fallada');
    assert.equal(p.racha, 0);
    assert.equal(p.puntos, 10);
    assert.deepEqual(vistos[1], ['fallo', { opcion: r.opcion, respuesta: correcta, motivo: 'equivocada' }]);
});

test('solo se responde una vez por oración', () => {
    const p = nueva();
    p.elegir(p.respuesta);
    assert.equal(p.elegir(p.respuesta), null);
    assert.equal(p.aciertos, 1);
});

test('una opción que no es de la oración no cuenta', () => {
    const p = nueva();
    assert.equal(p.elegir('Otra cosa'), null);
    assert.equal(p.estado, 'jugando');
});

test('Principiante: si las palabras se escapan, vuelven a pasar sin castigo', () => {
    const p = nueva();
    const vistos = oir(p);
    for (let i = 0; i < 5; i++) { assert.equal(p.escapar().otraVuelta, true); }
    assert.equal(p.estado, 'jugando');
    assert.equal(p.vuelta, 6);
    assert.deepEqual(vistos[0], ['vuelta', { vuelta: 2 }]);
});

test('Experto: a la 2.ª vez que se escapan, la oración se pierde', () => {
    const p = nueva({ nivel: 'nivel2' });
    const vistos = oir(p);
    assert.equal(p.escapar().otraVuelta, true);
    assert.equal(p.escapar().otraVuelta, false);
    assert.equal(p.estado, 'fallada');
    assert.equal(vistos.at(-1)[0], 'fallo');
    assert.equal(vistos.at(-1)[1].motivo, 'escapada');
});

test('comodín «mitad»: quita dos opciones equivocadas, una sola vez por partida', () => {
    const p = nueva();
    const r = p.usar('mitad');
    assert.equal(r.ok, true);
    assert.equal(r.quitadas.length, 2);
    assert.ok(!r.quitadas.includes(p.respuesta));
    assert.equal(p.opciones.length, 2);
    assert.ok(p.opciones.includes(p.respuesta));
    assert.equal(p.comodines.mitad, false);
    assert.equal(p.usar('mitad').ok, false);
});

test('comodín «letra»: Genio da la primera letra de la respuesta', () => {
    const p = nueva();
    const r = p.usar('letra');
    assert.equal(r.ok, true);
    assert.equal(r.letra, 'R');
    assert.equal(p.pista, 'R');
});

test('comodín «tiempo»: marca la oración como lenta hasta la siguiente', () => {
    const p = nueva();
    assert.equal(p.lenta, false);
    assert.equal(p.usar('tiempo').ok, true);
    assert.equal(p.lenta, true);
    p.elegir(p.respuesta); p.siguiente();
    assert.equal(p.lenta, false);
});

test('los comodines no se usan fuera de juego ni con nombres desconocidos', () => {
    const p = nueva();
    assert.equal(p.usar('magia').ok, false);
    p.elegir(p.respuesta);
    assert.equal(p.usar('mitad').ok, false);
    assert.equal(p.comodines.mitad, true);
});

test('la pista y la mitad se reinician al pasar de oración; el comodín gastado no vuelve', () => {
    const p = nueva();
    p.usar('mitad'); p.usar('letra');
    p.elegir(p.respuesta); p.siguiente();
    assert.equal(p.opciones.length, 4);
    assert.equal(p.pista, '');
    assert.equal(p.comodines.mitad, false);
});

test('siguiente() solo avanza con la oración resuelta; tras la última, fin con el resumen', () => {
    const p = nueva({ lista: oraciones(3) });
    const vistos = oir(p);
    assert.equal(p.siguiente(), false);   // aún sin responder
    p.elegir(p.respuesta); assert.equal(p.siguiente(), true);
    p.elegir(equivocada(p)); assert.equal(p.siguiente(), true);
    p.elegir(p.respuesta); assert.equal(p.siguiente(), false);
    assert.equal(p.estado, 'fin');
    assert.deepEqual(vistos.at(-1), ['fin', { aciertos: 2, total: 3, puntos: 20, mejorRacha: 1, estrellas: 1 }]);
});
