/**
 * lab-partida.js — reglas y simulación de una partida del laberinto (sin DOM ni Phaser).
 *
 * El tiempo solo avanza con `avanzar(ms)`: la página la llama en cada cuadro y las pruebas con los milisegundos que quieran.
 * Las posiciones se dan en unidades de LabMapas (1 = ancho de un carril).
 *
 * Estados: listo → jugando ⇄ pausa; jugando → pregunta → respondida → jugando … → fin.
 * API (global `LabPartida`): REGLAS, NIVELES, calcularPuntaje, formatoTiempo, crear({ nivel, mapa, preguntas, azar? }) -> Partida
 * Eventos (`partida.on(nombre, fn)`): estado, marcador, vidas, municion, destino, disparo, vacio, impacto, explosion, aviso,
 *                                     regreso, choque, pregunta, fin
 */
(function (raiz) {
    'use strict';

    var M = raiz.LabMapas;
    var REGLAS = {
        TOTAL_PREGUNTAS: 6, ACIERTOS_PARA_GANAR: 4, TIEMPO_TOTAL_S: 300, VIDAS: 3, PROTECCION_MS: 3000, RESPIRO_MS: 1500,
        MUNICION_INICIAL: 3, MUNICION_POR_ACIERTO: 2, MUNICION_MAX: 6,
        OVNI_FUERA_MS: 4000, OVNI_AVISO_MS: 1200, OVNI_LEJOS: 12,   // reaparece a 12 casillas de camino o más (6 salas)
        NAVE_MS: 230, LASER_VEL: 0.017, TOQUE: 0.6, GOLPE_LASER: 0.55, MEMORIA_GIRO_MS: 320
    };
    // `cazadores`: cuántos persiguen siempre; los demás patrullan y solo persiguen de cerca (CERCA casillas de camino).
    var NIVELES = {
        1: { nombre: 'Principiante', ovnis: 4, salaMs: 1350, cazadores: 1 },
        2: { nombre: 'Experto', ovnis: 5, salaMs: 950, cazadores: 2 }
    };
    var OPUESTA = { arriba: 'abajo', abajo: 'arriba', izquierda: 'derecha', derecha: 'izquierda' };
    var CERCA = 8;

    /** Puntaje 0–1000: 800 por acertar todo y hasta 200 por rapidez, ambos en proporción a los aciertos. */
    function calcularPuntaje(aciertos, total, segundos) {
        var fraccion = Math.max(0, Math.min(1, aciertos / total));
        return Math.round(fraccion * (800 + 200 * Math.max(0, Math.min(1, 1 - segundos / REGLAS.TIEMPO_TOTAL_S))));
    }
    function formatoTiempo(total) {
        var m = Math.floor(total / 60), s = total % 60;
        return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    function igual(a, b) { return a[0] === b[0] && a[1] === b[1]; }

    /** Algo que va de sala en sala: de `de` a `a`, con avance `k` de 0 a 1. */
    function movil(sala, dir) { return { de: sala.slice(), a: sala.slice(), k: 1, dir: dir }; }
    function salir(o, dir) { o.de = o.a; o.a = M.vecina(o.a, dir); o.k = 0; o.dir = dir; }
    function posicion(o) {
        return {
            x: M.centro(o.de[1]) + (M.centro(o.a[1]) - M.centro(o.de[1])) * o.k,
            y: M.centro(o.de[0]) + (M.centro(o.a[0]) - M.centro(o.de[0])) * o.k
        };
    }

    function crear(op) {
        var rnd = op.azar || Math.random, nivel = NIVELES[op.nivel], mapa = op.mapa, escuchas = {};
        var nave = movil(M.INICIO, 'derecha'), ovnis = [], laser = null;
        var dirs = [], pulso = null, pulsoMs = 0, reloj = 0, proteccion = 0, alReanudar = 'jugando';

        var p = {
            nivel: op.nivel, nombreNivel: nivel.nombre, mapa: mapa, estado: 'listo', vidas: REGLAS.VIDAS, municion: REGLAS.MUNICION_INICIAL,
            aciertos: 0, fallos: 0, respondidas: 0, segundos: 0, destino: null, motivo: null, nave: nave, ovnis: ovnis, posicion: posicion,
            get laser() { return laser; },
            get protegida() { return proteccion > 0; }
        };

        function emitir(e, dato) { (escuchas[e] || []).forEach(function (fn) { fn(dato); }); }
        function cambiar(estado) { p.estado = estado; emitir('estado', estado); }
        function terminar(motivo) { p.motivo = motivo; laser = null; cambiar('fin'); emitir('fin', p.resultado()); }
        function nuevoDestino() {
            var otras = M.ESQUINAS.filter(function (e) { return !igual(e, nave.a); });
            p.destino = otras[Math.floor(rnd() * otras.length)];
            emitir('destino', p.destino);
        }

        /* ---- Nave ---- */
        function elegirRumbo() {
            var candidatas = (pulso ? [pulso] : []).concat(dirs);
            for (var i = 0; i < candidatas.length; i++) {
                if (!M.abierta(mapa, nave.a, candidatas[i])) { continue; }
                if (candidatas[i] === pulso) { pulso = null; }
                salir(nave, candidatas[i]);
                return true;
            }
            if (candidatas.length) { nave.dir = candidatas[0]; }   // ante un muro, gira para poder apuntar
            return false;
        }
        function moverNave(ms) {
            if (pulso && (pulsoMs -= ms) <= 0) { pulso = null; }
            if (nave.k >= 1 && !elegirRumbo()) { return; }
            var quiere = pulso || dirs[0];
            if (nave.k < 1 && quiere === OPUESTA[nave.dir]) {      // media vuelta sin esperar a la sala siguiente
                var t = nave.de; nave.de = nave.a; nave.a = t; nave.k = 1 - nave.k; nave.dir = quiere; pulso = null;
            }
            nave.k += ms / REGLAS.NAVE_MS;
            if (nave.k < 1) { return; }
            var resto = nave.k - 1;
            nave.k = 1; nave.de = nave.a;
            if (igual(nave.a, p.destino)) {
                laser = null; dirs = []; pulso = null;
                cambiar('pregunta');
                emitir('pregunta', op.preguntas[p.respondidas]);
                return;
            }
            if (elegirRumbo()) { nave.k = resto; }
        }

        /* ---- Ovnis ---- */
        function rumboOvni(o) {
            var libres = Object.keys(M.DIRS).filter(function (d) {
                if (!M.abierta(mapa, o.a, d)) { return false; }
                var s = M.vecina(o.a, d);
                return !ovnis.some(function (x) { return x !== o && x.estado !== 'fuera' && igual(x.a, s); });
            });
            if (!libres.length) { return null; }
            if (!p.protegida && (o.id < nivel.cazadores || M.distancias(mapa, nave.a)[o.a[0]][o.a[1]] <= CERCA)) {
                var d = M.siguienteDir(mapa, o.a, nave.a);
                if (libres.indexOf(d) >= 0) { return d; }
            }
            var adelante = libres.filter(function (x) { return x !== OPUESTA[o.dir]; });
            if (adelante.length) { libres = adelante; }
            return libres[Math.floor(rnd() * libres.length)];
        }
        function moverOvni(o, ms) {
            if (o.estado === 'fuera') {
                if ((o.espera -= ms) > 0) { return; }
                var ocupadas = ovnis.filter(function (x) { return x.estado !== 'fuera'; }).map(function (x) { return x.a; });
                o.a = M.salaLejana(mapa, nave.a, ocupadas, REGLAS.OVNI_LEJOS, rnd); o.de = o.a; o.k = 1;
                o.estado = 'aviso'; o.espera = REGLAS.OVNI_AVISO_MS;
                emitir('aviso', o);
            } else if (o.estado === 'aviso') {
                if ((o.espera -= ms) <= 0) { o.estado = 'vivo'; emitir('regreso', o); }
            } else {
                o.k = Math.min(1, o.k + ms / nivel.salaMs);
                if (o.k < 1) { return; }
                o.de = o.a;
                var d = rumboOvni(o);
                if (d) { salir(o, d); }
            }
        }

        /* ---- Láser ---- */
        function moverLaser(ms) {
            if (!laser) { return; }
            var d = M.DIRS[laser.dir];
            laser.recorrido = Math.min(laser.alcance, laser.recorrido + ms * REGLAS.LASER_VEL);
            laser.x = laser.x0 + d[1] * laser.recorrido; laser.y = laser.y0 + d[0] * laser.recorrido;
            var herido = ovnis.filter(function (o) {
                var q = posicion(o);
                return o.estado === 'vivo' && Math.hypot(q.x - laser.x, q.y - laser.y) < REGLAS.GOLPE_LASER;
            })[0];
            if (herido) {
                var donde = posicion(herido);
                herido.estado = 'fuera'; herido.espera = REGLAS.OVNI_FUERA_MS; laser = null;
                emitir('explosion', { id: herido.id, x: donde.x, y: donde.y });
            } else if (laser.recorrido >= laser.alcance) {
                emitir('impacto', { x: laser.x, y: laser.y });
                laser = null;
            }
        }

        function contarReloj(ms) {
            reloj += ms;
            if (reloj < 1000) { return; }
            reloj -= 1000; p.segundos++;
            emitir('marcador', p);
            if (p.segundos >= REGLAS.TIEMPO_TOTAL_S) { terminar('tiempo'); }
        }
        function paso(ms) {
            if (p.estado === 'jugando' || p.estado === 'pregunta') { contarReloj(ms); }
            if (p.estado !== 'jugando') { return; }
            proteccion = Math.max(0, proteccion - ms);
            ovnis.forEach(function (o) { moverOvni(o, ms); });
            moverLaser(ms);
            moverNave(ms);
            var n = posicion(nave);
            if (ovnis.some(function (o) {
                var q = posicion(o);
                return o.estado === 'vivo' && Math.hypot(q.x - n.x, q.y - n.y) < REGLAS.TOQUE;
            })) { p.chocar(); }
        }

        p.on = function (e, fn) { (escuchas[e] = escuchas[e] || []).push(fn); };
        p.avanzar = function (ms) { for (; ms > 0; ms -= 16) { paso(Math.min(16, ms)); } };
        p.jugar = function () { if (p.estado === 'listo' || p.estado === 'pausa') { cambiar(alReanudar); } };
        p.pausar = function () {
            if (p.estado !== 'jugando' && p.estado !== 'pregunta') { return; }
            alReanudar = p.estado; dirs = []; pulso = null; cambiar('pausa');
        };
        /** Direcciones mantenidas, la más reciente primero. */
        p.dirigir = function (lista) { dirs = p.estado === 'jugando' ? lista.slice() : []; };
        /** Un toque suelto: avanza una sala; si aún no se puede girar, lo recuerda un momento. */
        p.empujar = function (dir) { if (p.estado === 'jugando') { pulso = dir; pulsoMs = REGLAS.MEMORIA_GIRO_MS; } };
        p.disparar = function () {
            if (p.estado !== 'jugando' || laser) { return false; }
            if (!p.municion) { emitir('vacio'); return false; }
            p.municion--;
            var o = posicion(nave), d = M.DIRS[nave.dir], f = nave.a[0], c = nave.a[1];
            while (mapa[f + d[0]][c + d[1]] === '_') { f += d[0]; c += d[1]; }
            var alcance = Math.abs(d[0] ? M.centro(f) - o.y : M.centro(c) - o.x) + 0.5;
            laser = { x0: o.x, y0: o.y, x: o.x, y: o.y, dir: nave.dir, recorrido: 0, alcance: alcance };
            emitir('municion', p.municion);
            emitir('disparo', laser);
            return true;
        };
        p.chocar = function () {
            if (p.estado !== 'jugando' || proteccion > 0) { return; }
            p.vidas--; proteccion = REGLAS.PROTECCION_MS;
            emitir('vidas', p.vidas);
            emitir('choque', posicion(nave));
            if (!p.vidas) { terminar('vidas'); }
        };
        /** Cuenta la respuesta una sola vez. La partida sigue con `continuar()`, cuando la pregunta ya salió de pantalla. */
        p.responder = function (correcta) {
            if (p.estado !== 'pregunta') { return false; }
            p.respondidas++;
            if (correcta) {
                p.aciertos++;
                p.municion = Math.min(REGLAS.MUNICION_MAX, p.municion + REGLAS.MUNICION_POR_ACIERTO);
                emitir('municion', p.municion);
            } else { p.fallos++; }
            emitir('marcador', p);
            cambiar('respondida');
            return true;
        };
        p.continuar = function () {
            if (p.estado !== 'respondida') { return; }
            if (p.respondidas >= REGLAS.TOTAL_PREGUNTAS) { terminar('preguntas'); return; }
            proteccion = Math.max(proteccion, REGLAS.RESPIRO_MS);
            nuevoDestino();
            cambiar('jugando');
        };
        p.resultado = function () {
            return {
                gano: p.motivo === 'preguntas' && p.aciertos >= REGLAS.ACIERTOS_PARA_GANAR, aciertos: p.aciertos, segundos: p.segundos,
                puntaje: calcularPuntaje(p.aciertos, REGLAS.TOTAL_PREGUNTAS, p.segundos), motivo: p.motivo
            };
        };

        for (var i = 0; i < nivel.ovnis; i++) {
            var o = movil(M.salaLejana(mapa, nave.a, ovnis.map(function (x) { return x.a; }), REGLAS.OVNI_LEJOS, rnd), 'derecha');
            o.id = i; o.estado = 'vivo'; o.espera = 0;
            ovnis.push(o);
        }
        nuevoDestino();
        return p;
    }

    raiz.LabPartida = { REGLAS: REGLAS, NIVELES: NIVELES, calcularPuntaje: calcularPuntaje, formatoTiempo: formatoTiempo, crear: crear };
}(window));
