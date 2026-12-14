/**
 * ah-partida.js — reglas y estado de una partida de «Adivina la palabra» (sin DOM).
 *
 * De las palabras del nivel (pistas.json: [[palabra, pista], …]) se juegan 10 al azar (o todas, si hay menos), una tras otra.
 * Cada palabra se escribe en mayúsculas y sin tildes (la Ñ se conserva); solo se ocultan letras y números: espacios y signos
 * se ven desde el principio. Hay 6 intentos por palabra: cada letra que no está gasta uno.
 *
 * Estados de la palabra en juego: jugando → ganada (todas las letras a la vista) | perdida (sin intentos o saltada).
 * Después de ganarla o perderla, `siguiente()` pasa a la próxima; tras la última, el estado es `fin`.
 *
 * API (global `AhPartida`): REGLAS, NIVELES, normalizar(texto), esLetra(c), crear({ palabras, azar }) -> Partida
 *   Partida: total · ronda (1…total) · palabra · pista · intentos (restantes) · usadas [letras] · estado
 *            adivinadas · racha (seguidas) · mejorRacha · ayudas (letras descubiertas con ayuda)
 *            casillas() -> [{ letra, visible, esLetra }] · intentar(letra) -> { ok, repetida, posiciones }
 *            puedeDescubrir() · descubrir() -> { ok, letra, posiciones } (cuesta un intento; no con el último)
 *            saltar() · siguiente() -> true si hay otra palabra · on(evento, fn)
 * Eventos: acierto({ letra, posiciones }) · fallo({ letra }) · descubierta({ letra, posiciones })
 *          ganada({ palabra }) · perdida({ palabra, motivo: 'intentos'|'saltada' }) · fin({ adivinadas, total, mejorRacha })
 */
(function (raiz) {
    'use strict';

    var REGLAS = { PALABRAS: 10, INTENTOS: 6 };
    var NIVELES = { 1: 'Principiante', 2: 'Experto' };   // nivel elegido -> nombre que se guarda con el resultado
    var TILDES = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U', 'Ü': 'U', 'À': 'A', 'È': 'E', 'Ì': 'I', 'Ò': 'O', 'Ù': 'U' };

    /** Mayúsculas y sin tildes; la Ñ queda como está. */
    function normalizar(texto) {
        return String(texto).toUpperCase().split('').map(function (c) { return TILDES[c] || c; }).join('');
    }
    /** Lo que se adivina con el teclado: letras de la A a la Z, la Ñ y los números. */
    function esLetra(c) { return /^[A-ZÑ0-9]$/.test(c); }

    /** Baraja en el sitio (Fisher-Yates) con el azar dado. */
    function barajar(lista, azar) {
        for (var i = lista.length - 1; i > 0; i--) {
            var j = Math.floor(azar() * (i + 1)), t = lista[i];
            lista[i] = lista[j]; lista[j] = t;
        }
        return lista;
    }

    function crear(op) {
        var azar = op.azar || Math.random, oyentes = {};
        var lista = barajar(op.palabras.slice(), azar).slice(0, REGLAS.PALABRAS);
        var visibles = [];   // por posición de la palabra en juego: ¿se ve?

        var p = {
            total: lista.length, ronda: 0, palabra: '', pista: '', intentos: REGLAS.INTENTOS, usadas: [], estado: 'jugando',
            adivinadas: 0, racha: 0, mejorRacha: 0, ayudas: 0,
            on: function (evento, fn) { (oyentes[evento] = oyentes[evento] || []).push(fn); return p; },
            casillas: casillas, intentar: intentar, puedeDescubrir: puedeDescubrir, descubrir: descubrir,
            saltar: saltar, siguiente: siguiente
        };
        function emitir(evento, dato) { (oyentes[evento] || []).forEach(function (fn) { fn(dato); }); }

        function empezarPalabra() {
            var par = lista[p.ronda];
            p.ronda++;
            p.palabra = normalizar(par[0]);
            p.pista = String(par[1] || '');
            p.intentos = REGLAS.INTENTOS;
            p.usadas = [];
            p.estado = 'jugando';
            visibles = p.palabra.split('').map(function (c) { return !esLetra(c); });
        }

        function casillas() {
            return p.palabra.split('').map(function (c, i) { return { letra: c, visible: visibles[i], esLetra: esLetra(c) }; });
        }
        /** Destapa todas las apariciones de `letra` y devuelve sus posiciones. */
        function destapar(letra) {
            var pos = [];
            p.palabra.split('').forEach(function (c, i) { if (c === letra && !visibles[i]) { visibles[i] = true; pos.push(i); } });
            return pos;
        }
        function comprobar() {
            if (visibles.every(Boolean)) {
                p.estado = 'ganada';
                p.adivinadas++;
                p.racha++;
                p.mejorRacha = Math.max(p.mejorRacha, p.racha);
                emitir('ganada', { palabra: p.palabra });
            } else if (p.intentos <= 0) {
                perder('intentos');
            }
        }
        function perder(motivo) {
            p.estado = 'perdida';
            p.racha = 0;
            visibles = visibles.map(function () { return true; });   // se enseña la solución
            emitir('perdida', { palabra: p.palabra, motivo: motivo });
        }

        function intentar(letra) {
            letra = normalizar(letra);
            if (p.estado !== 'jugando' || !esLetra(letra)) { return { ok: false, repetida: false, posiciones: [] }; }
            if (p.usadas.indexOf(letra) !== -1) { return { ok: false, repetida: true, posiciones: [] }; }
            p.usadas.push(letra);
            var pos = destapar(letra);
            if (pos.length) {
                emitir('acierto', { letra: letra, posiciones: pos });
            } else {
                p.intentos--;
                emitir('fallo', { letra: letra });
            }
            comprobar();
            return { ok: pos.length > 0, repetida: false, posiciones: pos };
        }

        function puedeDescubrir() { return p.estado === 'jugando' && p.intentos > 1 && !visibles.every(Boolean); }
        /** Ayuda: destapa una letra oculta al azar (todas sus apariciones) a cambio de un intento. */
        function descubrir() {
            if (!puedeDescubrir()) { return { ok: false, letra: null, posiciones: [] }; }
            var ocultas = [];
            p.palabra.split('').forEach(function (c, i) { if (!visibles[i] && ocultas.indexOf(c) === -1) { ocultas.push(c); } });
            var letra = ocultas[Math.floor(azar() * ocultas.length)];
            p.intentos--;
            p.ayudas++;
            p.usadas.push(letra);
            var pos = destapar(letra);
            emitir('descubierta', { letra: letra, posiciones: pos });
            comprobar();
            return { ok: true, letra: letra, posiciones: pos };
        }

        function saltar() { if (p.estado === 'jugando') { perder('saltada'); } }

        function siguiente() {
            if (p.estado !== 'ganada' && p.estado !== 'perdida') { return false; }
            if (p.ronda >= p.total) {
                p.estado = 'fin';
                emitir('fin', { adivinadas: p.adivinadas, total: p.total, mejorRacha: p.mejorRacha });
                return false;
            }
            empezarPalabra();
            return true;
        }

        empezarPalabra();
        return p;
    }

    raiz.AhPartida = { REGLAS: REGLAS, NIVELES: NIVELES, normalizar: normalizar, esLetra: esLetra, crear: crear };
}(window));
