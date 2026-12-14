/**
 * ah-rescate.js — el dibujo de «Adivina la palabra» (2026-12-14): en lugar del ahorcado, una pequeña escena de RESCATE
 * distinta en cada mundo. Cada fallo la empeora un paso (son 6, como los intentos); al adivinar la palabra se celebra y al
 * perderla se ve el final triste. Lo que pasa en cada mundo:
 *   · playa     una ola se acerca y derrumba el castillo de arena pieza a pieza
 *   · espacio   el cohete pierde combustible (el indicador se apaga casilla a casilla); al ganar despega
 *   · montana   la escaladora resbala hacia abajo y saltan los clavos de la cuerda; al ganar llega a la bandera
 *   · pradera   el globo se desinfla y baja hacia el suelo; al ganar sube
 *   · aula      el borrador va borrando el dibujo de tiza de la pizarra; al ganar salen estrellas
 *   · desierto  la cantimplora se vacía bajo el sol; al ganar aparece el oasis
 *
 * Cómo se mueve: el SVG lleva `data-fallos` (0 a 6) y la variable CSS `--f` (el mismo número), y `data-fin` = ganada|perdida
 * al acabar la palabra. Las piezas con `data-paso="k"` reciben `.is-ido` cuando hay k fallos o más. Todo el movimiento
 * (transiciones y animaciones) vive en css/ev/piel-juego-ahorcado.css («Rescate»), que también lo quita con movimiento reducido.
 *
 * API (global `AhRescate`): MUNDOS · crear(caja, mundo) -> { pintar(fallos), ganar(), perder(), reiniciar(), cambiarMundo(m) }
 * La caja recibe el <svg role="img"> con un nombre que dice cómo va el rescate (para el lector de pantalla).
 */
(function (raiz) {
    'use strict';

    var PASOS = 6;

    /** Cielo redondeado común a todas las escenas (el marco del tablero las rodea). */
    function cielo(id, arriba, abajo) {
        return '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + arriba + '"/>' +
            '<stop offset="1" stop-color="' + abajo + '"/></linearGradient></defs>' +
            '<rect width="400" height="300" rx="14" fill="url(#' + id + ')"/>';
    }

    var ESCENAS = {
        playa: {
            nombre: 'el castillo de arena',
            dibujo: function () {
                return cielo('ah-c-playa', '#8fd6ef', '#d9f2fa') +
                    '<circle cx="330" cy="56" r="26" fill="#ffd54a"/><circle cx="330" cy="56" r="36" fill="#ffd54a" opacity=".25"/>' +
                    '<path d="M0 170 H400 V200 H0Z" fill="#2fa3bf"/><path d="M0 182 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#bfeaf3" stroke-width="3"/>' +
                    '<path d="M0 196 H400 V300 H0Z" fill="#f1d58e"/><path d="M0 196 q200 -14 400 0" fill="#e9c877"/>' +
                    '<g fill="#d9b765"><circle cx="60" cy="270" r="3"/><circle cx="120" cy="286" r="2"/><circle cx="352" cy="276" r="3"/></g>' +
                    // Castillo: base (6), torre central (5), torres laterales (4 y 3), almenas (2), bandera (1)
                    '<g class="ah-pieza" data-paso="6"><path d="M196 262 h150 v-34 h-150z" fill="#e7bf6c"/><path d="M196 262 h150" stroke="#c99b45" stroke-width="3"/><path d="M262 262 v-18 a9 9 0 0 1 18 0 v18z" fill="#a97a35"/></g>' +
                    '<g class="ah-pieza" data-paso="5"><path d="M246 228 h50 v-56 h-50z" fill="#edc877"/><path d="M262 204 h18 v14 h-18z" fill="#a97a35" opacity=".7"/></g>' +
                    '<g class="ah-pieza" data-paso="4"><path d="M204 228 h34 v-40 h-34z" fill="#e3b964"/></g>' +
                    '<g class="ah-pieza" data-paso="3"><path d="M304 228 h34 v-40 h-34z" fill="#e3b964"/></g>' +
                    '<g class="ah-pieza" data-paso="2" fill="#edc877"><path d="M246 172 v-10 h10 v10 h10 v-10 h10 v10 h10 v-10 h10 v10z"/><path d="M204 188 v-8 h8 v8 h9 v-8 h8 v8 h9 v-8z"/><path d="M304 188 v-8 h8 v8 h9 v-8 h8 v8 h9 v-8z"/></g>' +
                    '<g class="ah-pieza ah-bandera" data-paso="1"><path d="M271 162 v-34" stroke="#7a4a24" stroke-width="3"/><path class="ah-ondea" d="M272 128 l26 8 -26 8z" fill="#ff6b6b"/></g>' +
                    // Cangrejo (baila al ganar)
                    '<g class="ah-cangrejo"><ellipse cx="120" cy="262" rx="18" ry="11" fill="#ff7a59"/><circle cx="113" cy="248" r="3.5" fill="#fff"/><circle cx="127" cy="248" r="3.5" fill="#fff"/><circle cx="113" cy="248" r="1.8" fill="#222"/><circle cx="127" cy="248" r="1.8" fill="#222"/>' +
                    '<path d="M102 258 q-12 -8 -8 -18 M138 258 q12 -8 8 -18" stroke="#ff7a59" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M106 270 l-8 6 M112 272 l-4 7 M134 270 l8 6 M128 272 l4 7" stroke="#e25b3c" stroke-width="3" stroke-linecap="round"/></g>' +
                    // Ola: avanza hacia el castillo con cada fallo
                    '<g class="ah-ola"><path d="M-260 300 V224 Q-170 212 -80 196 Q-20 186 8 214 Q-10 204 -26 216 Q-38 232 -18 244 Q4 254 18 300z" fill="#3cb4d4" opacity=".94"/>' +
                    '<path d="M-250 232 Q-170 220 -90 206" fill="none" stroke="#7fd8e8" stroke-width="3" opacity=".7"/>' +
                    '<path d="M-80 196 Q-20 186 8 214 Q-10 204 -26 216" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><g fill="#fff"><circle cx="14" cy="222" r="4"/><circle cx="22" cy="236" r="3"/><circle cx="-4" cy="190" r="3"/></g></g>';
            }
        },
        espacio: {
            nombre: 'el combustible del cohete',
            dibujo: function () {
                var celdas = '';
                for (var k = 1; k <= PASOS; k++) {
                    // La casilla de arriba se apaga primero (paso 1)
                    celdas += '<rect class="ah-pieza ah-celda" data-paso="' + k + '" x="338" y="' + (78 + (k - 1) * 26) + '" width="30" height="20" rx="4"/>';
                }
                return cielo('ah-c-espacio', '#0b1022', '#26204a') +
                    '<g fill="#fff"><circle class="ah-brillo" cx="40" cy="40" r="1.6"/><circle cx="96" cy="88" r="1.2"/><circle class="ah-brillo" cx="160" cy="30" r="1.4"/><circle cx="250" cy="70" r="1.2"/><circle class="ah-brillo" cx="300" cy="24" r="1.6"/><circle cx="60" cy="150" r="1.1"/><circle cx="210" cy="120" r="1"/></g>' +
                    '<circle cx="70" cy="70" r="20" fill="#b46bff"/><path d="M44 74 q26 -12 52 -6" stroke="#e7d1ff" stroke-width="4" fill="none"/>' +
                    '<path d="M0 262 q100 -24 200 -6 t200 -8 V300 H0Z" fill="#5d5577"/><g fill="#4a4363"><ellipse cx="60" cy="284" rx="16" ry="5"/><ellipse cx="300" cy="280" rx="12" ry="4"/></g>' +
                    // Plataforma y torre
                    '<path d="M150 258 h120 l-10 14 h-100z" fill="#8f97a8"/><path d="M150 258 h120" stroke="#c9d1e0" stroke-width="3"/>' +
                    '<g stroke="#8f97a8" stroke-width="4"><path d="M266 256 V120"/><path d="M266 150 h-24 M266 200 h-24"/></g>' +
                    // Cohete (despega al ganar; tiembla con poco combustible)
                    '<g class="ah-cohete"><g class="ah-cohete__cuerpo">' +
                    '<path class="ah-llama" d="M198 248 q12 40 12 40 q0 -14 12 -40z" fill="#ffb020"/>' +
                    '<path d="M188 244 q-24 4 -26 14 l26 -2z M232 244 q24 4 26 14 l-26 -2z" fill="#e8413a"/>' +
                    '<path d="M188 252 V150 q22 -46 44 0 V252z" fill="#eef2f8"/><path d="M188 252 h44 v-12 h-44z" fill="#c9d1e0"/>' +
                    '<circle cx="210" cy="176" r="13" fill="#3aa0ff" stroke="#8f97a8" stroke-width="4"/><path d="M196 132 q14 -30 28 0z" fill="#e8413a"/></g>' +
                    '<g class="ah-humo" fill="#cfd3de"><circle cx="196" cy="268" r="10"/><circle cx="222" cy="272" r="12"/><circle cx="208" cy="282" r="9"/></g></g>' +
                    // Indicador de combustible: 6 casillas
                    '<rect x="330" y="64" width="46" height="176" rx="8" fill="#1b1f33" stroke="#8f97a8" stroke-width="3"/>' + celdas +
                    '<path d="M346 54 h14 l-3 8 h-8z" fill="#18c7c2"/>';
            }
        },
        montana: {
            nombre: 'la escaladora',
            dibujo: function () {
                var clavos = '', puntos = [[300, 84], [272, 112], [246, 140], [220, 168], [194, 196], [168, 224]];
                puntos.forEach(function (q, i) {
                    clavos += '<g class="ah-pieza ah-clavo" data-paso="' + (i + 1) + '"><circle cx="' + q[0] + '" cy="' + q[1] + '" r="5" fill="#c9d1e0" stroke="#5a6170" stroke-width="2"/></g>';
                });
                return cielo('ah-c-montana', '#9fd0f2', '#e6f4fb') +
                    '<path d="M0 220 L70 150 L120 190 L190 120 L260 200 L400 140 V300 H0Z" fill="#a9c7b0" opacity=".7"/>' +
                    '<path d="M60 300 L318 60 L400 150 V300z" fill="#7d6a58"/><path d="M318 60 L290 90 l12 -4 8 10 8 -14 12 6z" fill="#fff"/>' +
                    '<path d="M60 300 L318 60" stroke="#5f4f40" stroke-width="3"/>' +
                    '<g stroke="#5f4f40" stroke-width="2" opacity=".5"><path d="M200 220 l30 10 M250 170 l24 8 M150 268 l40 8"/></g>' +
                    '<path d="M0 288 q200 -18 400 0 V300 H0Z" fill="#6aa84f"/>' +
                    // Cumbre con la bandera
                    '<path class="ah-cima" d="M318 62 V22" stroke="#7a4a24" stroke-width="3"/><path class="ah-ondea" d="M319 22 l24 7 -24 7z" fill="#2f6e2a"/>' +
                    // Cuerda y clavos
                    '<path d="M312 70 L160 232" stroke="#e88a2e" stroke-width="2.5" stroke-dasharray="6 4" fill="none"/>' + clavos +
                    // Escaladora: baja un tramo por cada fallo (CSS: --f)
                    '<g class="ah-escalador"><g transform="translate(296 66)"><g class="ah-escalador__cuerpo">' +
                    '<circle cx="0" cy="0" r="7" fill="#f1c27d"/><path d="M-8 -3 q8 -10 16 0z" fill="#e8413a"/>' +
                    '<path d="M-6 6 h12 l2 18 h-16z" fill="#2f6e2a"/><path d="M-7 10 l-10 -8 M7 10 l10 -6" stroke="#f1c27d" stroke-width="4" stroke-linecap="round"/>' +
                    '<path d="M-4 24 l-6 14 M4 24 l8 12" stroke="#3b2a1e" stroke-width="5" stroke-linecap="round"/><path d="M-12 8 h-6 v14 h6z" fill="#e88a2e"/></g></g></g>' +
                    '<g class="ah-piedras" fill="#5f4f40"><circle cx="290" cy="100" r="4"/><circle cx="300" cy="112" r="3"/></g>';
            }
        },
        pradera: {
            nombre: 'el globo',
            dibujo: function () {
                var parches = '';
                for (var k = 1; k <= PASOS; k++) {
                    // Cada fallo deja escapar un poco de aire (una bocanada)
                    parches += '<circle class="ah-pieza ah-bocanada" data-paso="' + k + '" cx="' + (232 + (k % 2) * 30) + '" cy="' + (48 + k * 10) + '" r="7"/>';
                }
                return cielo('ah-c-pradera', '#a8dcf5', '#eef9e4') +
                    '<g fill="#fff" opacity=".9"><ellipse cx="80" cy="60" rx="34" ry="12"/><ellipse cx="100" cy="52" rx="20" ry="12"/><ellipse cx="320" cy="40" rx="28" ry="10"/></g>' +
                    '<path d="M0 236 q100 -40 200 -10 t200 -14 V300 H0Z" fill="#8fd14f"/><path d="M0 262 q120 -20 240 0 t160 -6 V300 H0Z" fill="#6ab04c"/>' +
                    '<g fill="#ffd23d"><circle cx="60" cy="276" r="3"/><circle cx="300" cy="284" r="3"/><circle cx="350" cy="270" r="3"/></g>' +
                    '<g fill="#ff6b9b"><circle cx="90" cy="288" r="3"/><circle cx="250" cy="280" r="3"/></g>' +
                    // Globo: baja y se encoge con cada fallo (CSS: --f)
                    '<g class="ah-globo"><g class="ah-globo__tela">' +
                    '<path d="M200 30 c-56 0 -76 48 -60 86 c10 24 34 40 44 58 h32 c10 -18 34 -34 44 -58 c16 -38 -4 -86 -60 -86z" fill="#e88a2e"/>' +
                    '<path d="M200 30 c-22 0 -30 48 -24 86 c4 24 8 40 8 58 h32 c0 -18 4 -34 8 -58 c6 -38 -2 -86 -24 -86z" fill="#ffd23d"/>' +
                    '<path d="M200 30 c-6 0 -8 48 -6 86 c1 24 2 40 2 58 h8 c0 -18 1 -34 2 -58 c2 -38 0 -86 -6 -86z" fill="#e8413a"/></g>' +
                    '<path d="M186 174 l4 22 M214 174 l-4 22" stroke="#7a4a24" stroke-width="2"/><path d="M186 196 h28 l-3 18 h-22z" fill="#a0642c"/><path d="M186 196 h28" stroke="#7a4a24" stroke-width="3"/>' +
                    '<circle cx="200" cy="190" r="5" fill="#f1c27d"/></g>' +
                    '<g class="ah-bocanadas" fill="#fff" opacity=".85">' + parches + '</g>';
            }
        },
        aula: {
            nombre: 'el dibujo de la pizarra',
            dibujo: function () {
                return '<rect width="400" height="300" rx="14" fill="#c8915a"/><rect x="14" y="14" width="372" height="240" rx="6" fill="#244a3a"/>' +
                    '<rect x="14" y="254" width="372" height="12" fill="#a8743f"/><rect x="60" y="250" width="26" height="6" rx="2" fill="#f4f1e8"/><rect x="96" y="251" width="16" height="5" rx="2" fill="#ffd23d"/>' +
                    '<g fill="none" stroke="#f4f1e8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">' +
                    // Dibujo de tiza: sol (1), nube (2), flor (3), árbol (4), tejado (5), casa (6)
                    '<g class="ah-pieza" data-paso="1"><circle cx="330" cy="62" r="16"/><path d="M330 34 v-8 M330 90 v8 M302 62 h-8 M358 62 h8 M310 42 l-6 -6 M350 42 l6 -6"/></g>' +
                    '<g class="ah-pieza" data-paso="2"><path d="M60 70 q0 -18 18 -14 q8 -14 24 -4 q18 -4 18 14 q10 8 0 16 h-56 q-12 -6 -4 -12z"/></g>' +
                    '<g class="ah-pieza" data-paso="3" stroke="#ffd23d"><circle cx="300" cy="196" r="6"/><path d="M300 202 v34 M300 222 q10 -10 16 -4"/><path d="M292 190 q8 -12 16 0 q12 6 0 14 q-8 12 -16 0 q-12 -6 0 -14z" stroke="#ff9bbd"/></g>' +
                    '<g class="ah-pieza" data-paso="4" stroke="#9be39b"><path d="M66 236 v-40"/><circle cx="66" cy="178" r="22"/><path d="M58 182 q8 6 16 0"/></g>' +
                    '<g class="ah-pieza" data-paso="5" stroke="#ff9b8a"><path d="M140 150 l60 -44 l60 44z"/></g>' +
                    '<g class="ah-pieza" data-paso="6"><path d="M150 150 v86 h100 v-86"/><path d="M188 236 v-36 h24 v36"/><path d="M160 166 h22 v20 h-22z M218 166 h22 v20 h-22z"/></g>' +
                    '</g>' +
                    // Estrellas de tiza (al ganar)
                    '<g class="ah-estrellas" fill="#ffd23d"><path d="M112 118 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z"/><path d="M280 118 l3 7 8 1 -6 5 2 8 -7 -5 -7 5 2 -8 -6 -5 8 -1z"/><path d="M200 60 l3 7 8 1 -6 5 2 8 -7 -5 -7 5 2 -8 -6 -5 8 -1z"/></g>' +
                    // Borrador: se coloca sobre la pieza que borra
                    '<g class="ah-borrador"><rect x="-26" y="-12" width="52" height="24" rx="4" fill="#3a86e8"/><rect x="-26" y="4" width="52" height="8" rx="2" fill="#d9cdb8"/></g>';
            }
        },
        desierto: {
            nombre: 'el agua de la cantimplora',
            dibujo: function () {
                return cielo('ah-c-desierto', '#ffcf7a', '#ffeccb') +
                    '<g class="ah-sol"><circle cx="70" cy="64" r="28" fill="#ffb020"/><circle cx="70" cy="64" r="42" fill="#ffb020" opacity=".25"/></g>' +
                    '<path d="M0 222 q90 -36 180 -6 t220 -20 V300 H0Z" fill="#e9b872"/><path d="M0 256 q140 -26 260 -4 t140 -4 V300 H0Z" fill="#d9963f"/>' +
                    // Cactus
                    '<g fill="#5f9e4a"><rect x="330" y="176" width="16" height="70" rx="8"/><path d="M330 206 h-12 a6 6 0 0 1 -6 -6 v-18 a6 6 0 0 1 12 0 v12 h6z M346 196 h10 v-14 a6 6 0 0 1 12 0 v20 a6 6 0 0 1 -6 6 h-16z"/></g>' +
                    // Oasis (aparece al ganar, a la izquierda, bajo el sol)
                    '<g transform="translate(-246 0)"><g class="ah-oasis"><ellipse cx="320" cy="266" rx="56" ry="10" fill="#3aa0ff"/><path d="M300 262 q-4 -40 6 -62" stroke="#8a5a2b" stroke-width="5" fill="none"/>' +
                    '<path d="M306 200 q-26 -8 -36 8 q18 -6 36 -8 q-16 -18 -38 -12 q22 0 38 12 q4 -22 26 -24 q-18 10 -26 24 q24 -6 34 8 q-20 -6 -34 -8z" fill="#3ecf6e"/></g></g>' +
                    // Cantimplora con el nivel del agua (CSS: --f) y gotas que se evaporan
                    '<defs><clipPath id="ah-cantimplora"><circle cx="190" cy="186" r="56"/></clipPath></defs>' +
                    '<path d="M168 112 q22 -30 44 0" stroke="#7a3e1a" stroke-width="5" fill="none"/>' +
                    '<circle cx="190" cy="186" r="60" fill="#7a3e1a"/><circle cx="190" cy="186" r="56" fill="#c7a06a"/>' +
                    '<g clip-path="url(#ah-cantimplora)"><g class="ah-agua"><rect x="120" y="130" width="140" height="120" fill="#3aa0ff"/><path d="M120 132 q18 -8 35 0 t35 0 t35 0 t35 0" fill="none" stroke="#bfe3ff" stroke-width="4"/></g></g>' +
                    '<circle cx="190" cy="186" r="56" fill="none" stroke="#5e2f12" stroke-width="3" stroke-dasharray="6 5"/>' +
                    '<rect x="178" y="112" width="24" height="16" rx="4" fill="#5e2f12"/><path d="M164 158 q-10 20 0 40" stroke="#fff" stroke-width="5" opacity=".4" fill="none" stroke-linecap="round"/>' +
                    '<g class="ah-vapor" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M172 100 q-6 -10 0 -20"/><path d="M204 96 q6 -10 0 -20"/></g>';
            }
        }
    };

    function crear(caja, mundoInicial) {
        var svg = null, fallos = 0, mundo = null;

        function nombrar() {
            var e = ESCENAS[mundo], fin = svg.getAttribute('data-fin');
            var texto = fin === 'ganada' ? 'Rescate logrado: ' + e.nombre + ' está a salvo.'
                : fin === 'perdida' ? 'Rescate fallido: se perdió ' + e.nombre + '.'
                : 'Rescate de ' + e.nombre + ': ' + (PASOS - fallos) + ' de ' + PASOS + ' intentos a salvo.';
            svg.setAttribute('aria-label', texto);
        }
        function aplicar() {
            svg.setAttribute('data-fallos', String(fallos));
            svg.style.setProperty('--f', String(fallos));
            Array.prototype.forEach.call(svg.querySelectorAll('[data-paso]'), function (n) {
                n.classList.toggle('is-ido', Number(n.getAttribute('data-paso')) <= fallos);
            });
            // Aula: el borrador se coloca sobre la última pieza borrada.
            var borrador = svg.querySelector('.ah-borrador'), ultima = svg.querySelector('[data-paso="' + fallos + '"]');
            if (borrador && ultima && ultima.getBBox) {
                var b = ultima.getBBox();
                borrador.style.transform = 'translate(' + Math.round(b.x + b.width / 2) + 'px,' + Math.round(b.y + b.height / 2) + 'px)';
            } else if (borrador) {
                borrador.style.transform = 'translate(350px,236px)';
            }
            nombrar();
        }
        function cambiarMundo(m) {
            mundo = ESCENAS[m] ? m : 'playa';
            caja.innerHTML = '<svg class="ah-rescate ah-rescate--' + mundo + '" viewBox="0 0 400 300" role="img" xmlns="http://www.w3.org/2000/svg">' +
                ESCENAS[mundo].dibujo() + '</svg>';
            svg = caja.firstChild;
            var fin = caja.dataset.fin;
            if (fin) { svg.setAttribute('data-fin', fin); }
            aplicar();
        }
        function terminar(fin) { caja.dataset.fin = fin; svg.setAttribute('data-fin', fin); nombrar(); }

        cambiarMundo(mundoInicial);
        return {
            pintar: function (n) { fallos = Math.max(0, Math.min(PASOS, n)); aplicar(); },
            ganar: function () { terminar('ganada'); },
            perder: function () { fallos = PASOS; aplicar(); terminar('perdida'); },
            reiniciar: function () { delete caja.dataset.fin; svg.removeAttribute('data-fin'); fallos = 0; aplicar(); },
            cambiarMundo: cambiarMundo,
            get svg() { return svg; }
        };
    }

    raiz.AhRescate = { MUNDOS: Object.keys(ESCENAS), PASOS: PASOS, crear: crear };
}(window));
