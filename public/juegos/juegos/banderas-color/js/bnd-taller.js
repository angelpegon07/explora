/**
 * bnd-taller.js — utensilios del taller de pintura, distintos en cada mundo (SVG), y sus sonidos sintetizados.
 *
 * API (global `BndTaller`):
 *   recipiente(mundo) -> SVG (cadena) con la pintura en el color `var(--c)`: cápsula, cuenco, vasija, concha, flor o bote
 *   pincel(mundo)     -> SVG (cadena) con la punta en la esquina inferior izquierda (8, 92) y el color en `var(--c)`
 *   sonidos(almacen)  -> { sonar('brocha'|'gota'|'tela'), archivo(ruta, volumen), musica(ruta) }
 */
(function (raiz) {
    'use strict';

    function svg(clase, dibujo) { return '<svg class="' + clase + '" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + dibujo + '</svg>'; }
    var TINTA = '#2b2440';

    /* La pintura lleva siempre un borde oscuro y un brillo: así se distinguen el blanco, el negro y los tonos parecidos. */
    var RECIPIENTES = {
        espacio: '<rect x="20" y="16" width="60" height="68" rx="18" fill="#dfe9fb" stroke="' + TINTA + '" stroke-width="3"/><path d="M24 40q13-8 26 0t26 0v28a14 14 0 0 1-14 14H38a14 14 0 0 1-14-14Z" fill="var(--c)" stroke="' + TINTA + '" stroke-width="1.5"/>' +
            '<g fill="#fff" opacity=".6"><circle cx="40" cy="62" r="4"/><circle cx="58" cy="54" r="3"/><circle cx="62" cy="70" r="5"/></g><path d="M30 26v40" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".85"/>' +
            '<path d="M22 6h56a6 6 0 0 1 6 6v10H16V12a6 6 0 0 1 6-6ZM16 80h68v8a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6Z" fill="#8793b4" stroke="' + TINTA + '" stroke-width="3"/><path d="M22 12h50M22 86h50" stroke="#d3dbf0" stroke-width="3" stroke-linecap="round"/>',
        montana: '<path d="M6 42Q10 92 50 94 90 92 94 42Z" fill="#a8703c" stroke="#4a2c12" stroke-width="3"/><path d="M14 62q36 14 72 0M22 78q28 10 56 0" stroke="#7a4a22" stroke-width="3" fill="none"/><path d="M70 90Q88 78 93 46" stroke="#5d3819" stroke-width="7" fill="none" opacity=".4"/>' +
            '<ellipse cx="50" cy="40" rx="45" ry="20" fill="#d29a5e" stroke="#4a2c12" stroke-width="3"/><ellipse cx="50" cy="40" rx="37" ry="15" fill="var(--c)" stroke="#4a2c12" stroke-width="1.5"/><ellipse cx="38" cy="35" rx="13" ry="4" fill="#fff" opacity=".55"/><path d="M84 30Q78 8 98 6q4 18-14 24Z" fill="#62b04a" stroke="#2f6e2a" stroke-width="2"/>',
        desierto: '<path d="M34 18h32l-4 14q28 12 28 36 0 18-18 26H28Q10 86 10 68q0-24 28-36Z" fill="#c9713d" stroke="#5e2d12" stroke-width="3"/><path d="M70 34q18 12 18 34 0 18-16 24H58q20-20 12-58Z" fill="#8f4520" opacity=".45"/>' +
            '<path d="M14 60l9-9 9 9 9-9 9 9 9-9 9 9 9-9 9 9" stroke="#ffe3b0" stroke-width="4" fill="none" stroke-linejoin="round"/><ellipse cx="50" cy="18" rx="26" ry="10" fill="#e39a62" stroke="#5e2d12" stroke-width="3"/><ellipse cx="50" cy="18" rx="20" ry="7" fill="var(--c)" stroke="#5e2d12" stroke-width="1.5"/>' +
            '<path d="M26 72h48q4 0 2 5-4 9-12 13H34q-8-4-11-13-1-5 3-5Z" fill="var(--c)" stroke="#5e2d12" stroke-width="1.5"/><path d="M34 20q0 24 6 24t6-18 6 8 5-13Z" fill="var(--c)" stroke="#5e2d12" stroke-width="1.5"/><ellipse cx="44" cy="15.5" rx="8" ry="2" fill="#fff" opacity=".55"/>',
        playa: '<path d="M50 96 34 88Q2 70 5 40 14 12 32 20 40 4 50 10 60 4 68 20 86 12 95 40 98 70 66 88Z" fill="#ffd9c2" stroke="#9a5340" stroke-width="3" stroke-linejoin="round"/><path d="M50 90V12M44 88 32 24M56 88 68 24M38 84 10 44M62 84 90 44" stroke="#e79a80" stroke-width="3.5" stroke-linecap="round"/>' +
            '<path d="M14 46Q50 26 86 46 84 74 50 80 16 74 14 46Z" fill="var(--c)" stroke="#9a5340" stroke-width="2"/><path d="M22 50q12-9 28-9" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/><circle cx="72" cy="60" r="5" fill="#fff" opacity=".5"/>',
        pradera: '<path d="M50 60v38" stroke="#2f8a3c" stroke-width="7" stroke-linecap="round"/><path d="M50 92Q26 92 22 74 44 70 50 92ZM50 88q22-2 26-18-20-4-26 18Z" fill="#4fae4a" stroke="#1f6630" stroke-width="2"/>' +
            [0, 60, 120, 180, 240, 300].map(function (a) { return '<ellipse cx="50" cy="18" rx="15" ry="18" transform="rotate(' + a + ' 50 40)" fill="var(--c)" stroke="' + TINTA + '" stroke-width="2.5"/>'; }).join('') +
            [0, 60, 120, 180, 240, 300].map(function (a) { return '<path d="M46 10q4-5 9 0" transform="rotate(' + a + ' 50 40)" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>'; }).join('') +
            '<circle cx="50" cy="40" r="11" fill="#ffc928" stroke="#8a5a08" stroke-width="2.5"/><g fill="#b87a08"><circle cx="46" cy="37" r="1.6"/><circle cx="53" cy="36" r="1.6"/><circle cx="50" cy="43" r="1.6"/></g>',
        aula: '<path d="M14 24Q50-16 86 24" stroke="#8793a6" stroke-width="3.5" fill="none"/><path d="M12 26v56q38 24 76 0V26Z" fill="#d3dae4" stroke="#39445a" stroke-width="3"/><path d="M66 34v60q14-4 22-12V26Z" fill="#8f9bad" opacity=".5"/><path d="M12 44v30q38 22 76 0V44q-38 20-76 0Z" fill="var(--c)" stroke="#39445a" stroke-width="2"/>' +
            '<ellipse cx="50" cy="26" rx="38" ry="13" fill="#f2f5f9" stroke="#39445a" stroke-width="3"/><ellipse cx="50" cy="26" rx="31" ry="9" fill="var(--c)" stroke="#39445a" stroke-width="1.5"/><path d="M24 30q0 28 6 28t6-16 6 8 6-16Z" fill="var(--c)" stroke="#39445a" stroke-width="1.5"/><ellipse cx="42" cy="22" rx="11" ry="2.5" fill="#fff" opacity=".6"/>'
    };

    var PINCELES = {
        espacio: '<path d="M30 70 78 22" stroke="' + TINTA + '" stroke-width="20" stroke-linecap="round"/><path d="M30 70 78 22" stroke="#c9d3ea" stroke-width="14" stroke-linecap="round"/><path d="M42 50 74 18" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="m56 32 14 14" stroke="#ff5c6c" stroke-width="6"/><circle cx="20" cy="80" r="16" fill="var(--c)" opacity=".35"/><path d="M8 92 18 66q10-4 16 2t0 16Z" fill="var(--c)" stroke="' + TINTA + '" stroke-width="2.5" stroke-linejoin="round"/>',
        montana: '<path d="M30 70Q60 46 88 10" stroke="#4a2c12" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M30 70Q60 46 88 10" stroke="#a8703c" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M62 42q4-24 26-16-4 20-26 16Z" fill="#62b04a" stroke="#2f6e2a" stroke-width="2"/><path d="M8 92Q4 64 34 58 44 84 8 92ZM8 92Q14 70 40 74 36 96 8 92Z" fill="var(--c)" stroke="#2f3a1c" stroke-width="2.5" stroke-linejoin="round"/>',
        desierto: '<path d="M26 74Q34 24 92 6 88 60 36 72Z" fill="#fff3d6" stroke="#5e2d12" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 60q24-10 36-30M44 66q24-2 38-22" stroke="#e0b060" stroke-width="5" fill="none"/><path d="M20 80Q48 44 88 10" stroke="#5e2d12" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8 92 18 68q10 2 14 12Z" fill="var(--c)" stroke="#5e2d12" stroke-width="2.5" stroke-linejoin="round"/>',
        playa: '<path d="M44 34 72 8q20 2 22 24L66 62Z" fill="#ffd24d" stroke="#8a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M12 64 44 34 66 62 38 92 8 92Z" fill="var(--c)" stroke="#8a5a08" stroke-width="3" stroke-linejoin="round"/><g fill="#c98d10"><circle cx="70" cy="24" r="4"/><circle cx="82" cy="36" r="3"/><circle cx="62" cy="38" r="3"/><circle cx="72" cy="44" r="4"/></g><g fill="#000" opacity=".18"><circle cx="34" cy="62" r="4"/><circle cx="46" cy="70" r="3"/><circle cx="26" cy="78" r="3"/></g>',
        pradera: '<g stroke="#4c7c94" stroke-width="2" fill="#e4f5ff"><ellipse cx="70" cy="26" rx="13" ry="22" transform="rotate(25 70 26)"/><ellipse cx="46" cy="26" rx="11" ry="19" transform="rotate(-20 46 26)"/></g><ellipse cx="60" cy="54" rx="28" ry="19" transform="rotate(-35 60 54)" fill="#ffc928" stroke="#3a2a0c" stroke-width="3"/><path d="m56 38 18 26M67 31l17 22" stroke="#3a2a0c" stroke-width="7"/><circle cx="38" cy="68" r="13" fill="#3a2a0c"/><circle cx="34" cy="65" r="4" fill="#fff"/><circle cx="33" cy="65" r="2" fill="#111"/><path d="M8 92q-2-16 14-22 12 14-14 22Z" fill="var(--c)" stroke="#3a2a0c" stroke-width="2.5" stroke-linejoin="round"/>',
        aula: '<path d="M46 54 88 12" stroke="#5e2d12" stroke-width="15" stroke-linecap="round"/><path d="M46 54 88 12" stroke="#e8913d" stroke-width="10" stroke-linecap="round"/><path d="M54 42 84 12" stroke="#ffd09a" stroke-width="3" stroke-linecap="round"/><path d="m30 56 14-14 14 14-14 14Z" fill="#c9d1dc" stroke="#39445a" stroke-width="2.5"/><path d="M8 92Q6 66 30 56L44 70Q36 94 8 92Z" fill="var(--c)" stroke="#39445a" stroke-width="2.5" stroke-linejoin="round"/>'
    };

    /* ---------------------------------------------- Sonido ---------------------------------------------- */

    function sonidos() {
        var ctx = null, fondo = null;
        function contexto() {
            if (!ctx) { var C = raiz.AudioContext || raiz.webkitAudioContext; if (!C) { return null; } ctx = new C(); }
            if (ctx.state === 'suspended') { ctx.resume(); }
            return ctx;
        }
        /** Ruido filtrado: `desde`→`hasta` Hz en `dur` s. */
        function soplo(desde, hasta, dur, volumen) {
            var c = contexto(); if (!c) { return; }
            var n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
            for (var i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); }
            var s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain();
            s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; v.gain.value = volumen;
            f.frequency.setValueAtTime(desde, c.currentTime); f.frequency.linearRampToValueAtTime(hasta, c.currentTime + dur);
            s.connect(f); f.connect(v); v.connect(c.destination); s.start();
        }
        function tono(desde, hasta, dur, volumen) {
            var c = contexto(); if (!c) { return; }
            var o = c.createOscillator(), v = c.createGain(), t = c.currentTime;
            o.frequency.setValueAtTime(desde, t); o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
            v.gain.setValueAtTime(volumen, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
            o.connect(v); v.connect(c.destination); o.start(); o.stop(t + dur);
        }
        var EFECTOS = {
            brocha: function () { soplo(900, 2600, 0.32, 0.5); },
            gota: function () { tono(420, 1250, 0.13, 0.16); },
            tela: function () { soplo(220, 700, 0.5, 0.7); raiz.setTimeout(function () { soplo(300, 900, 0.35, 0.45); }, 180); }
        };
        function archivo(ruta, volumen, enBucle) {
            var a = raiz.document.createElement('audio');
            a.src = ruta; a.volume = volumen; a.loop = !!enBucle;
            var p = a.play(); if (p && p.catch) { p.catch(function () { /* el navegador bloqueó el audio: se juega en silencio */ }); }
            return a;
        }
        return {
            sonar: function (n) { try { EFECTOS[n](); } catch (e) { /* sin audio */ } },
            archivo: function (ruta) { archivo(ruta, 0.29); },
            musica: function (ruta) { if (!fondo) { fondo = archivo(ruta, 0.09, true); } }
        };
    }

    raiz.BndTaller = {
        recipiente: function (mundo) { return svg('bnd-recipiente', RECIPIENTES[mundo] || RECIPIENTES.aula); },
        pincel: function (mundo) { return svg('bnd-pincel__svg', PINCELES[mundo] || PINCELES.aula); },
        MUNDOS: Object.keys(RECIPIENTES),
        sonidos: sonidos
    };
}(window));
