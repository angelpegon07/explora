/**
 * lab-sonido.js — sonido del laberinto con Howler.
 *
 * Láser, explosión y portales se sintetizan aquí (WAV en memoria): no hay archivos ni licencias de terceros. El resto son
 * los mp3 que ya tenía el portal. Si Howler falta o el navegador bloquea el audio, el juego sigue en silencio y sin errores.
 *
 * API (global `LabSonido`): crear({ Howl, almacen }) -> { sonar(nombre), musica(encendida), silenciar(si), silenciado() }
 * El silencio se recuerda en localStorage['ev-lab-silencio'].
 */
(function (raiz) {
    'use strict';

    var CLAVE = 'ev-lab-silencio', FRECUENCIA = 22050;

    /** WAV mono de 16 bits como data URI. `onda(t)` devuelve la muestra en [-1, 1] en el segundo t. */
    function sintetizar(segundos, onda) {
        var n = Math.floor(segundos * FRECUENCIA), bytes = [], i;
        function texto(s) { for (var k = 0; k < s.length; k++) { bytes.push(s.charCodeAt(k)); } }
        function numero(v, cuantos) { for (var k = 0; k < cuantos; k++) { bytes.push((v >> (8 * k)) & 255); } }
        texto('RIFF'); numero(36 + n * 2, 4); texto('WAVEfmt '); numero(16, 4); numero(1, 2); numero(1, 2);
        numero(FRECUENCIA, 4); numero(FRECUENCIA * 2, 4); numero(2, 2); numero(16, 2); texto('data'); numero(n * 2, 4);
        for (i = 0; i < n; i++) { numero(Math.round(Math.max(-1, Math.min(1, onda(i / FRECUENCIA))) * 32000), 2); }
        var s = '';
        for (i = 0; i < bytes.length; i++) { s += String.fromCharCode(bytes[i]); }
        return 'data:audio/wav;base64,' + raiz.btoa(s);
    }
    /** Barrido de tono de `f0` a `f1` Hz en `dur` segundos (fase acumulada, sin chasquidos). */
    function barrido(t, dur, f0, f1) { return Math.PI * 2 * (f0 * t + (f1 - f0) * t * t / (2 * dur)); }

    var SINTETICOS = {
        laser: function () {
            return sintetizar(0.22, function (t) { var f = barrido(t, 0.22, 1900, 260); return (Math.sin(f) * 0.6 + Math.sin(f * 2.01) * 0.3) * Math.exp(-t * 13); });
        },
        vacio: function () {
            return sintetizar(0.2, function (t) { return (t % 0.1 < 0.05 ? 0.4 : 0) * (Math.sin(Math.PI * 2 * 150 * t) > 0 ? 1 : -1) * Math.exp(-(t % 0.1) * 30); });
        },
        aviso: function () {
            return sintetizar(0.9, function (t) { return Math.sin(barrido(t, 0.9, 130, 760)) * (0.55 + 0.45 * Math.sin(Math.PI * 2 * 17 * t)) * Math.sin(Math.PI * t / 0.9) * 0.6; });
        },
        portal: function () {
            return sintetizar(0.55, function (t) {
                var nota = [523, 659, 784, 1047][Math.min(3, Math.floor(t / 0.09))];
                return (Math.sin(Math.PI * 2 * nota * t) * 0.6 + Math.sin(Math.PI * 4 * nota * t) * 0.15) * Math.exp(-(t < 0.27 ? t % 0.09 : t - 0.27) * 8);
            });
        },
        /** Estallido corto: ruido que se va apagando (filtro cada vez más grave) sobre un golpe de bajo. */
        explosion: function () {
            var previo = 0;
            return sintetizar(0.9, function (t) {
                previo += (Math.random() * 2 - 1 - previo) * (0.04 + 0.6 * Math.exp(-t * 9));
                return previo * 1.5 * Math.exp(-t * 4.5) + Math.sin(barrido(t, 0.9, 110, 30)) * 0.7 * Math.exp(-t * 6);
            });
        },
        impacto: function () { return sintetizar(0.12, function (t) { return (Math.random() * 2 - 1) * Math.exp(-t * 45) * 0.6; }); }
    };
    var ARCHIVOS = {
        musica: '../sounds/fondo_nave.mp3', acierto: '../sounds/ok.mp3', error: '../sounds/over.mp3',
        victoria: '../sounds/victory.mp3', derrota: '../sounds/game_over.mp3'
    };
    var VOLUMEN = { musica: 0.4, explosion: 0.5, laser: 0.35, vacio: 0.3, aviso: 0.25, portal: 0.35, impacto: 0.2 };

    function crear(op) {
        var pistas = {}, mudo = false;
        try { mudo = op.almacen.getItem(CLAVE) === '1'; } catch (e) { /* sin memoria */ }

        function pista(nombre) {
            if (!op.Howl) { return null; }
            if (!pistas[nombre]) {
                var sintetico = SINTETICOS[nombre];
                pistas[nombre] = new op.Howl({
                    src: [sintetico ? sintetico() : ARCHIVOS[nombre]], format: sintetico ? ['wav'] : ['mp3'],
                    volume: VOLUMEN[nombre] || 0.3, loop: nombre === 'musica', mute: mudo
                });
            }
            return pistas[nombre];
        }
        return {
            sonar: function (nombre) { var p = pista(nombre); if (p) { p.play(); } },
            musica: function (encendida) {
                var p = pista('musica');
                if (!p) { return; }
                if (!encendida) { p.pause(); } else if (!p.playing()) { p.play(); }
            },
            silenciar: function (si) {
                mudo = !!si;
                Object.keys(pistas).forEach(function (n) { pistas[n].mute(mudo); });
                try { op.almacen.setItem(CLAVE, mudo ? '1' : '0'); } catch (e) { /* sin memoria */ }
            },
            silenciado: function () { return mudo; }
        };
    }

    raiz.LabSonido = { crear: crear };
}(window));
