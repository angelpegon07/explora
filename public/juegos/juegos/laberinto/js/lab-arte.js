/**
 * lab-arte.js — pinta con Canvas 2D todo lo que se ve del laberinto: materiales, tablero en relieve y figuras.
 *
 * 3D simulado: la cámara mira desde arriba y algo desde el sur. Un punto a altura t (0 suelo, 1 tapa del muro) se dibuja
 * separado del centro y un poco más arriba (ver `proyectar`). Los muros se apilan en capas del suelo a la tapa, de modo que las
 * caras visibles salen solas, también en las esquinas redondeadas. El tablero se pinta una vez (y de nuevo al cambiar de mundo);
 * después es una sola imagen.
 *
 * API (global `LabArte`): U (px por unidad), ANCHO, ALTO, MUNDOS, proyectar(x, y, t), tablero(mapa, mundo) -> { suelo, muros }, retales(mundo), vestir(nodo, mundo, vigente),
 *                         ovni(), portal(color), resplandor('r,g,b'), penumbra(), laser(), escudo()
 */
(function (raiz) {
    'use strict';

    var M = raiz.LabMapas;
    var U = 88, W = Math.round(M.ANCHO * U), H = Math.round(M.ALTO * U);
    var APERTURA = 0.03, SUBIDA = 28;     // perspectiva: apertura hacia los bordes y subida constante de la tapa (px)
    var CAPAS = 40;                       // capas por muro: una por px de altura, así no se ven escalones
    var T = 384;                          // lado de las texturas que se repiten

    function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
    function proyectar(x, y, t) { return { x: x + (x - W / 2) * APERTURA * t, y: y + (y - H / 2) * APERTURA * t - SUBIDA * t }; }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function uno(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

    /* ---------------------------------------------- Ruido y texturas ---------------------------------------------- */

    /** Ruido fractal periódico en T: f(x, y, periodo, octavas) en [0, 1]; las texturas repiten sin costura. */
    function crearRuido() {
        var tabla = [], i;
        for (i = 0; i < 1024; i++) { tabla.push(Math.random()); }
        function v(x, y, p) { return tabla[(((x % p) + p) % p * 57 + ((y % p) + p) % p * 131 + p * 17) & 1023]; }
        function suave(x, y, p) {
            var xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
            a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
            return (v(xi, yi, p) * (1 - a) + v(xi + 1, yi, p) * a) * (1 - b) + (v(xi, yi + 1, p) * (1 - a) + v(xi + 1, yi + 1, p) * a) * b;
        }
        return function (x, y, p, octavas) {
            var s = 0, amp = 1, total = 0;
            for (var o = 0; o < octavas; o++) { s += suave(x * p / T, y * p / T, p) * amp; total += amp; amp /= 2; p *= 2; }
            return s / total;
        };
    }
    /** Líneas finas (grietas, vetas, reflejos del agua) a partir de un valor de ruido. */
    function cresta(n, finura) { return Math.pow(1 - Math.abs(n * 2 - 1), finura); }

    /**
     * Textura con relieve: `altura(x, y, ruido)` da la forma, iluminada desde arriba a la izquierda.
     * @param {number[]} color [r, g, b] · @param {number} relieve fuerza de la luz sobre la rugosidad
     */
    function relieve(color, fuerza, altura) {
        var ruido = crearRuido(), h = new Float32Array(T * T), x, y;
        for (y = 0; y < T; y++) { for (x = 0; x < T; x++) { h[y * T + x] = altura(x, y, ruido); } }
        var c = lienzo(T), g = c.getContext('2d'), img = g.createImageData(T, T);
        for (y = 0; y < T; y++) {
            for (x = 0; x < T; x++) {
                var a = h[y * T + x], p = (y * T + x) * 4;
                var luz = 0.62 + a * 0.62 + (2 * a - h[y * T + (x + T - 1) % T] - h[((y + T - 1) % T) * T + x]) * fuerza;
                var tinte = (ruido(x, y, 2, 2) - 0.5) * 0.22;                      // manchas amplias, cálidas y frías
                img.data[p] = color[0] * luz * (1 + tinte); img.data[p + 1] = color[1] * luz;
                img.data[p + 2] = color[2] * luz * (1 - tinte); img.data[p + 3] = 255;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }

    /** Textura hecha de muchas pinceladas sueltas (hojas, paja, hierba). `pincelada(g)` dibuja una alrededor del origen. */
    function pinceladas(fondo, cuantas, pincelada) {
        var c = lienzo(T), g = c.getContext('2d');
        g.fillStyle = fondo; g.fillRect(0, 0, T, T);
        for (var i = 0; i < cuantas; i++) {
            var x = Math.random() * T, y = Math.random() * T, giro = Math.random() * Math.PI * 2, trazo = pincelada(i / cuantas);
            for (var dx = -T; dx <= T; dx += T) {
                for (var dy = -T; dy <= T; dy += T) {                              // repetida al otro lado para que no haya costura
                    if (x + dx < -30 || x + dx > T + 30 || y + dy < -30 || y + dy > T + 30) { continue; }
                    g.save(); g.translate(x + dx, y + dy); trazo(g, giro); g.restore();
                }
            }
        }
        return c;
    }
    function hoja(colores, largo) {
        return function (avance) {
            var color = colores[Math.min(colores.length - 1, Math.floor((avance * 0.75 + Math.random() * 0.3) * colores.length))], l = azar(largo * 0.7, largo * 1.3);
            return function (g, giro) {
                g.rotate(giro);
                g.fillStyle = 'rgba(0,18,4,.35)'; g.beginPath(); g.ellipse(1.5, 2, l, l * 0.5, 0, 0, 7); g.fill();
                g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, l, l * 0.48, 0, 0, 7); g.fill();
                g.strokeStyle = 'rgba(255,255,220,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke();
            };
        };
    }
    function hebra(colores, largo, ancho, inclinacion) {
        return function () {
            var color = uno(colores), l = azar(largo * 0.5, largo), a = inclinacion === undefined ? null : inclinacion + azar(-0.35, 0.35);
            return function (g, giro) {
                g.rotate(a === null ? giro : a);
                g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = 'round';
                g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, l * 0.2, l, 0); g.stroke();
            };
        };
    }

    function tramar(g, textura) { g.fillStyle = g.createPattern(textura, 'repeat'); g.fillRect(0, 0, W, H); }

    /* ---------------------------------------------- Materiales por mundo ---------------------------------------------- */

    function roca(color, fuerza, crateres) {
        var hoyos = [];
        for (var k = 0; k < crateres; k++) { hoyos.push([Math.random() * T, Math.random() * T, azar(5, 22)]); }
        return relieve(color, fuerza, function (x, y, n) {
            var h = n(x, y, 6, 6) - cresta(n(x, y, 3, 4), 24) * 0.3;
            hoyos.forEach(function (o) {
                var dx = Math.abs(x - o[0]), dy = Math.abs(y - o[1]);
                dx = Math.min(dx, T - dx); dy = Math.min(dy, T - dy);
                var d = Math.sqrt(dx * dx + dy * dy) / o[2];
                if (d < 1.25) { h += d < 1 ? (d * d - 0.75) * 0.22 : (1.25 - d) * 0.22; }
            });
            return h;
        });
    }

    /** Sillares: hiladas de piedra de 48 × 24 px trabadas. */
    function sillares(color) {
        return relieve(color, 3.4, function (x, y, n) {
            var fila = Math.floor(y / 32), mx = (x + (fila % 2) * 32) % 64, my = y % 32;
            return 0.3 + n(x, y, 8, 5) * 0.5 + (n(fila * 40 + Math.floor((x + (fila % 2) * 32) / 64) * 64, fila * 32, 12, 1) - 0.5) * 0.22 - (mx < 2 || my < 2 ? 0.13 : 0);
        });
    }

    /** Bloques de juguete: un color por tramo de muro, con sus botones. Se pinta sobre el mapa, no con una textura repetida. */
    function bloques(g, mapa) {
        var colores = ['#e5484d', '#f5c02c', '#3a86e8', '#3fae5a', '#f07f2e', '#9a5bd6'];
        mapa.forEach(function (fila, f) {
            for (var c = 0; c < fila.length; c++) {
                if (fila[c] !== '*') { continue; }
                var w = M.tamano(c) * U, h = M.tamano(f) * U, x = M.centro(c) * U - w / 2, y = M.centro(f) * U - h / 2;
                g.fillStyle = colores[(f * 7 + c * 5 + (f * c) % 4) % colores.length];
                g.fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
                g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
                var n = w > h * 1.5 || h > w * 1.5 ? 2 : 1;
                for (var i = 0; i < n; i++) {
                    var bx = x + (w > h ? w * (i + 0.5) / n : w / 2), by = y + (h > w ? h * (i + 0.5) / n : h / 2), r = M.MURO * U * 0.28;
                    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(bx + 2, by + 3, r, 0, 7); g.fill();
                    g.fillStyle = g.createRadialGradient(bx - r * 0.4, by - r * 0.4, 1, bx, by, r * 1.1);
                    g.fillStyle.addColorStop(0, 'rgba(255,255,255,.75)'); g.fillStyle.addColorStop(1, 'rgba(255,255,255,.12)');
                    g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill();
                }
            }
        });
    }

    /** Reparte adornos sobre la zona `donde` ('*' muros, '_' suelo). `dibujo(g)` pinta uno en el origen. */
    function sembrar(g, mapa, donde, probabilidad, dibujo) {
        mapa.forEach(function (fila, f) {
            for (var c = 0; c < fila.length; c++) {
                if (fila[c] !== donde || Math.random() > probabilidad) { continue; }
                var w = M.tamano(c), h = M.tamano(f);
                g.save();
                g.translate((M.centro(c) + azar(-0.32, 0.32) * w) * U, (M.centro(f) + azar(-0.32, 0.32) * h) * U);
                dibujo(g); g.restore();
            }
        });
    }
    function florecilla(colores) {
        return function (g) {
            var color = uno(colores), r = azar(3, 5);
            g.rotate(Math.random() * 6); g.fillStyle = color;
            for (var i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.ellipse(r, 0, r, r * 0.7, 0, 0, 7); g.fill(); }
            g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(0, 0, r * 0.55, 0, 7); g.fill();
        };
    }
    function guijarro(colores) {
        return function (g) {
            var r = azar(3, 8);
            g.rotate(azar(-0.5, 0.5));
            g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(2, 3, r, r * 0.7, 0, 0, 7); g.fill();
            g.fillStyle = uno(colores); g.beginPath(); g.ellipse(0, 0, r, r * 0.7, 0, 0, 7); g.fill();
            g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-r * 0.25, -r * 0.25, r * 0.45, r * 0.22, 0, 0, 7); g.fill();
        };
    }
    function caracola(g) {
        g.rotate(Math.random() * 6);
        g.fillStyle = uno(['#fff1e4', '#ffc9b5', '#f7a6a0']); g.strokeStyle = 'rgba(120,60,40,.55)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, 7); g.arc(0, 0, 8, 0.75 * Math.PI, 0.25 * Math.PI); g.closePath(); g.fill(); g.stroke();
        for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, 7); g.lineTo(i * 3.4, -7 + Math.abs(i)); g.stroke(); }
    }

    /**
     * Un material por mundo del marco (claves de body[data-world]).
     *   muro(g, mapa), suelo(g, mapa): pintan todo el lienzo · tarjeta(g): material de las tarjetas de tema y nave (si falta, el muro)
 *   desenfoque: cuánto se suaviza la textura en las tarjetas (8 si falta) · marco(g): material del marco de los diálogos (si falta, el muro) · radio: redondeo de las esquinas · estratos: irregularidad de las
     *   capas laterales · bultos: contorno abultado (arbustos) · sombra: fuerza de la penumbra lejos de la nave
     */
    var MUNDOS = {
        espacio: {
            nombre: 'roca', radio: 15, estratos: 0.3, sombra: 0.5,
            muro: function (g) { tramar(g, roca([176, 128, 98], 5, 14)); },
            suelo: function (g) { tramar(g, roca([52, 46, 62], 5, 22)); },
            marco: function (g) { tramar(g, roca([138, 142, 152], 6, 20)); },
            tarjeta: function (g) { tramar(g, roca([138, 142, 152], 6, 26)); }                                                      // meteorito gris
        },
        montana: {
            nombre: 'arbustos', radio: 17, estratos: 0.16, bultos: 7, sombra: 0.3,
            muro: function (g, mapa) {
                tramar(g, pinceladas('#143a17', 5200, hoja(['#1d5422', '#2a6e2c', '#3a8a36', '#56a844', '#86cc5c'], 7)));
                sembrar(g, mapa, '*', 0.35, florecilla(['#ffffff', '#ff8fb1', '#ffe27a']));
            },
            suelo: function (g, mapa) {
                tramar(g, roca([126, 96, 68], 3.4, 0));
                sembrar(g, mapa, '_', 0.5, guijarro(['#9b8a76', '#b5a48e', '#7f7264']));
            }
        },
        desierto: {
            nombre: 'arenisca', radio: 6, estratos: 0.34, sombra: 0.3,
            muro: function (g) { tramar(g, sillares([218, 160, 96])); },
            suelo: function (g, mapa) {
                tramar(g, relieve([134, 88, 58], 3.2, function (x, y, n) {
                    return 0.5 + Math.sin((y + n(x, y, 3, 3) * 120) * Math.PI * 2 / 24) * 0.13 + (n(x, y, 40, 2) - 0.5) * 0.25;   // ondas del viento
                }));
                sembrar(g, mapa, '_', 0.2, guijarro(['#a87850', '#c79a6c']));
            },
            tarjeta: function (g) {                                                                                                 // arena de duna
                tramar(g, relieve([232, 182, 112], 2.6, function (x, y, n) {
                    return 0.44 + Math.sin((y + n(x, y, 2, 3) * 150) * Math.PI * 2 / 32) * 0.1 + n(x, y, 3, 2) * 0.16 + (n(x, y, 96, 2) - 0.5) * 0.24;
                }));
            }
        },
        playa: {
            nombre: 'arena', radio: 17, estratos: 0.12, sombra: 0.24,
            muro: function (g, mapa) {
                tramar(g, relieve([236, 206, 150], 2.4, function (x, y, n) { return 0.42 + n(x, y, 5, 4) * 0.28 + n(x, y, 90, 2) * 0.22; }));
                sembrar(g, mapa, '*', 0.12, caracola);
            },
            suelo: function (g) {
                tramar(g, relieve([34, 142, 168], 0.6, function (x, y, n) {
                    var d = n(x, y, 3, 2) * 50;
                    return 0.4 + n(x, y, 4, 3) * 0.24 + cresta(n(x + d, y - d, 7, 2), 9) * 0.6;                                     // reflejos del agua
                }));
            },
            tarjeta: function (g) {                                                                                                 // agua clara
                tramar(g, relieve([52, 178, 206], 0.8, function (x, y, n) {
                    var d = n(x, y, 3, 2) * 50;
                    return 0.44 + n(x, y, 3, 3) * 0.26 + cresta(n(x + d, y - d, 6, 2), 8) * 0.7;
                }));
            }
        },
        pradera: {
            nombre: 'heno', radio: 12, estratos: 0.26, bultos: 3, sombra: 0.26,
            muro: function (g) { tramar(g, pinceladas('#8a6420', 5200, hebra(['#b98a30', '#d8ab48', '#eccb6c', '#f7e2a0', '#a1752a'], 20, 1.8))); },
            suelo: function (g, mapa) {
                tramar(g, pinceladas('#2f5a24', 6500, hebra(['#3a6c2b', '#467c32', '#548c3a', '#2c5522'], 9, 1.7, -Math.PI / 2)));
                sembrar(g, mapa, '_', 0.4, florecilla(['#ffffff', '#f3a6d0', '#9fb8ff']));
            }
        },
        aula: {
            nombre: 'bloques', desenfoque: 20, radio: 7, estratos: 0.05, sombra: 0.26,
            muro: bloques,
            suelo: function (g) {
                tramar(g, relieve([142, 100, 66], 2.2, function (x, y, n) {                                                         // tarima
                    var tabla = Math.floor(y / 48), corte = (x + tabla * 150) % T;
                    return 0.42 + n(x, y * 8 % T, 6, 3) * 0.26 + (n(tabla * 48, 7, 8, 1) - 0.5) * 0.24 - (y % 48 < 2 || corte < 2 ? 0.4 : 0);
                }));
            }
        }
    };

    /* ---------------------------------------------- Tablero ---------------------------------------------- */

    /** Silueta de los muros en blanco: esquinas salientes redondeadas y, en los materiales blandos, contorno abultado. */
    function silueta(mapa, m) {
        var c = lienzo(W, H), g = c.getContext('2d');
        function muro(f, col) { return !mapa[f] || mapa[f][col] !== '_'; }
        g.fillStyle = '#fff';
        mapa.forEach(function (fila, f) {
            for (var col = 0; col < fila.length; col++) {
                if (!muro(f, col)) { continue; }
                var w = M.tamano(col) * U, h = M.tamano(f) * U, x = M.centro(col) * U - w / 2, y = M.centro(f) * U - h / 2;
                var n = muro(f - 1, col), s = muro(f + 1, col), o = muro(f, col - 1), e = muro(f, col + 1);
                g.beginPath();
                // Medio px de solape: sin él quedan rendijas entre casillas con medidas no enteras.
                g.roundRect(x - 0.5, y - 0.5, w + 1, h + 1, [!n && !o ? m.radio : 0, !n && !e ? m.radio : 0, !s && !e ? m.radio : 0, !s && !o ? m.radio : 0]);
                g.fill();
                if (!m.bultos) { continue; }
                for (var i = 0; i < (w + h) / 9; i++) {
                    var px = azar(x, x + w), py = azar(y, y + h);
                    if (Math.random() < 0.5) { px = Math.random() < 0.5 ? x : x + w; } else { py = Math.random() < 0.5 ? y : y + h; }
                    g.beginPath(); g.arc(px, py, azar(m.bultos * 0.5, m.bultos), 0, 7); g.fill();
                }
            }
        });
        return c;
    }

    /** Copia de `fuente` combinada con `otra` según el modo de composición. */
    function combinar(fuente, otra, modo, dx, dy) {
        var c = lienzo(W, H), g = c.getContext('2d');
        g.drawImage(fuente, 0, 0);
        g.globalCompositeOperation = modo;
        g.drawImage(otra, dx || 0, dy || 0);
        return c;
    }
    function tenir(mascara, color) {
        var c = lienzo(W, H), g = c.getContext('2d');
        g.drawImage(mascara, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color; g.fillRect(0, 0, W, H);
        return c;
    }
    /** Filo de la silueta del lado contrario al desplazamiento: con (3, 3) queda el de arriba y el de la izquierda. */
    function filo(mascara, color, dx, dy) { return tenir(combinar(mascara, mascara, 'destination-out', dx, dy), color); }

    function tablero(mapa, mundo) {
        var m = MUNDOS[mundo] || MUNDOS.espacio, c = lienzo(W, H), g = c.getContext('2d'), mascara = silueta(mapa, m), i;
        var material = lienzo(W, H);
        m.muro(material.getContext('2d'), mapa);
        m.suelo(g, mapa);
        var suelo = c;

        // Oclusión junto a los muros y sombra arrojada (la luz viene de arriba a la izquierda).
        [[0, 0, 22, 0.7], [15, 19, 10, 0.5]].forEach(function (s) {
            g.save();
            g.shadowColor = 'rgba(0,0,0,' + s[3] + ')'; g.shadowBlur = s[2];
            g.shadowOffsetX = s[0] + W * 2; g.shadowOffsetY = s[1];
            g.drawImage(mascara, -W * 2, 0);
            g.restore();
        });

        c = lienzo(W, H); g = c.getContext('2d');   // desde aquí, los muros: en otra capa, para que tapen lo que está en el suelo

        // Cara lateral: el material con el oeste iluminado y el este en sombra.
        // Los materiales blandos usan varias versiones desplazadas: con una sola, el lateral saldría a rayas verticales.
        var oeste = filo(mascara, 'rgba(255,240,220,.18)', 12, 0), este = filo(mascara, 'rgba(0,0,12,.4)', -12, 0), caras = [];
        for (i = 0; i < (m.bultos ? 5 : 1); i++) {
            var cara = lienzo(W, H), gc = cara.getContext('2d');
            gc.drawImage(material, 0, 0);
            if (i) { gc.drawImage(material, i * 37 - 90, i * 23 - 60); }
            gc.fillStyle = 'rgba(0,0,0,.26)'; gc.fillRect(0, 0, W, H);
            gc.drawImage(oeste, 0, 0); gc.drawImage(este, 0, 0);
            caras.push(combinar(cara, mascara, 'destination-in'));
        }
        var negra = tenir(mascara, '#04060c');

        // Capas del suelo a la tapa, más oscuras abajo y con estratos irregulares de 3 px.
        function enAltura(img, t, alfa) {
            var k = 1 + APERTURA * t;
            g.globalAlpha = alfa;
            g.drawImage(img, W / 2 * (1 - k), H / 2 * (1 - k) - SUBIDA * t, W * k, H * k);
            g.globalAlpha = 1;
        }
        for (i = 0; i < CAPAS; i++) {
            var t = i / CAPAS, estrato = i % 3 ? estrato : Math.random() * m.estratos;
            enAltura(caras[Math.floor(i / 4) % caras.length], t, 1);
            enAltura(negra, t, Math.min(0.85, 0.58 * (1 - t) * (1 - t) + estrato));
        }

        // Tapa con bisel: filo claro arriba y a la izquierda, oscuro abajo y a la derecha.
        var tapa = lienzo(W, H), gt = tapa.getContext('2d');
        gt.drawImage(material, 0, 0);
        gt.fillStyle = 'rgba(255,255,255,.07)'; gt.fillRect(0, 0, W, H);
        [['rgba(0,0,0,.16)', -9], ['rgba(0,0,0,.26)', -4], ['rgba(255,255,255,.14)', 8], ['rgba(255,250,235,.48)', 2.5]].forEach(function (b) {
            gt.drawImage(filo(mascara, b[0], b[1], b[1]), 0, 0);
        });
        enAltura(combinar(tapa, mascara, 'destination-in'), 1, 1);
        return { suelo: suelo, muros: c };
    }

    /**
     * Retales del material de un mundo, 720 × 480, para vestir los diálogos: { muro (marco), suelo, tarjeta }.
     * El de las tarjetas va desenfocado, para que el icono y el texto destaquen sobre la textura.
     */
    function retales(mundo) {
        var m = MUNDOS[mundo] || MUNDOS.espacio;
        function retal(pintar, casilla) {
            var c = lienzo(720, 480);
            pintar(c.getContext('2d'), new Array(M.FILAS).fill(casilla.repeat(M.COLS)));
            return c;
        }
        return { muro: retal(m.marco || m.muro, '*'), suelo: retal(m.suelo, '_'), tarjeta: desenfocar(retal(m.tarjeta || m.muro, '*'), m.desenfoque || 8) };
    }
    /** Desenfoque por reducción y ampliación: funciona en todos los navegadores (`ctx.filter` falta en Safari). */
    function desenfocar(c, veces) {
        var chico = lienzo(Math.round(c.width / veces), Math.round(c.height / veces)), g = chico.getContext('2d'), s = lienzo(c.width, c.height), gs = s.getContext('2d');
        g.imageSmoothingQuality = gs.imageSmoothingQuality = 'high';
        g.drawImage(c, 0, 0, chico.width, chico.height);
        gs.drawImage(chico, 0, 0, s.width, s.height);
        return s;
    }

    /**
     * Deja los retales de `mundo` en `nodo` como variables CSS --lab-muro, --lab-suelo y --lab-tarjeta. Se pintan una vez por mundo.
     * `vigente()` dice si ese mundo sigue elegido cuando las imágenes están listas. Devuelve una promesa que se cumple con ellas puestas.
     */
    var vestidos = {}, PARTES = ['muro', 'suelo', 'tarjeta'];
    function vestir(nodo, mundo, vigente) {
        function poner(v) { if (vigente()) { PARTES.forEach(function (p) { nodo.style.setProperty('--lab-' + p, v[p]); }); } }
        if (vestidos[mundo]) { poner(vestidos[mundo]); return Promise.resolve(); }
        var partes = retales(mundo), listo = {};
        return Promise.all(PARTES.map(function (parte) {
            return new Promise(function (hecho) {
                partes[parte].toBlob(function (b) { listo[parte] = 'url("' + raiz.URL.createObjectURL(b) + '")'; hecho(); }, 'image/jpeg', 0.88);
            });
        })).then(function () { vestidos[mundo] = listo; poner(listo); });
    }

    /* ---------------------------------------------- Figuras ---------------------------------------------- */

    function radial(g, x, y, r0, r1, paradas) {
        var d = g.createRadialGradient(x, y, r0, x, y, r1);
        paradas.forEach(function (p) { d.addColorStop(p[0], p[1]); });
        return d;
    }
    function lineal(g, x0, y0, x1, y1, paradas) {
        var d = g.createLinearGradient(x0, y0, x1, y1);
        paradas.forEach(function (p) { d.addColorStop(p[0], p[1]); });
        return d;
    }

    /** Platillo enemigo, 256 × 256. */
    function ovni() {
        var c = lienzo(256), g = c.getContext('2d');
        g.scale(2, 2); g.translate(64, 70);
        g.beginPath(); g.ellipse(0, 8, 54, 26, 0, 0, 7);
        g.fillStyle = lineal(g, 0, -16, 0, 34, [[0, '#667089'], [1, '#141826']]); g.fill();
        g.beginPath(); g.ellipse(0, 0, 56, 25, 0, 0, 7);
        g.fillStyle = lineal(g, -50, -22, 44, 24, [[0, '#f3f6fc'], [0.4, '#a3aec4'], [1, '#48536b']]); g.fill();
        g.lineWidth = 1.5; g.strokeStyle = '#1b2130'; g.stroke();
        g.beginPath(); g.ellipse(0, -3, 36, 15, 0, 0, 7); g.fillStyle = 'rgba(20,26,42,.55)'; g.fill();
        for (var i = 0; i < 10; i++) {
            var a = i / 10 * Math.PI * 2, x = Math.cos(a) * 46, y = Math.sin(a) * 19;
            g.fillStyle = radial(g, x, y, 0, 7, [[0, '#fff'], [0.3, i % 2 ? '#ffd23d' : '#ff4668'], [1, 'rgba(255,70,104,0)']]);
            g.fillRect(x - 7, y - 7, 14, 14);
        }
        g.fillStyle = '#3f8f2f'; g.beginPath(); g.ellipse(0, -14, 11, 13, 0, 0, 7); g.fill();                                     // piloto
        g.fillStyle = '#0a140a'; g.beginPath(); g.ellipse(-5, -13, 3, 5, 0.4, 0, 7); g.ellipse(5, -13, 3, 5, -0.4, 0, 7); g.fill();
        g.beginPath(); g.ellipse(0, -5, 28, 9, 0, 0, Math.PI); g.ellipse(0, -5, 28, 31, 0, Math.PI, 0); g.closePath();           // cúpula
        g.fillStyle = radial(g, -10, -24, 2, 40, [[0, 'rgba(255,255,255,.75)'], [0.35, 'rgba(160,255,190,.32)'], [1, 'rgba(40,150,90,.6)']]); g.fill();
        g.strokeStyle = 'rgba(215,255,225,.85)'; g.stroke();
        return c;
    }

    /** Remolino de portal, 256 × 256, opaco hasta el borde: llena el suelo de la esquina y los muros recortan lo que sobra. */
    function portal(color) {
        var c = lienzo(256), g = c.getContext('2d');
        g.translate(128, 128);
        g.fillStyle = radial(g, 0, 0, 8, 128, [[0, '#02030a'], [0.3, '#0a0f2a'], [0.72, color], [0.97, color], [1, 'rgba(0,0,0,0)']]);
        g.fillRect(-128, -128, 256, 256);
        g.lineCap = 'round';
        for (var b = 0; b < 6; b++) {
            g.rotate(Math.PI * 2 / 6);
            for (var i = 0; i < 40; i++) {
                var a = i * 0.075;
                g.globalAlpha = 0.85 * (1 - i / 44); g.strokeStyle = i % 3 ? '#fff' : color; g.lineWidth = 9 * (1 - i / 60);
                g.beginPath(); g.arc(0, 0, 22 + i * 2.4, a, a + 0.1); g.stroke();
            }
        }
        g.globalAlpha = 1;
        return c;
    }

    /** Halo suave para sumar luz, 256 × 256. */
    function resplandor(rgb) {
        var c = lienzo(256), g = c.getContext('2d');
        g.fillStyle = radial(g, 128, 128, 0, 128, [[0, 'rgba(' + rgb + ',.85)'], [0.35, 'rgba(' + rgb + ',.3)'], [1, 'rgba(' + rgb + ',0)']]);
        g.fillRect(0, 0, 256, 256);
        return c;
    }

    /** Oscuridad con un claro en el centro. Representa el doble del tablero, para cubrirlo siempre al seguir a la nave. */
    function penumbra() {
        var c = lienzo(W / 2, H / 2), g = c.getContext('2d');
        g.fillStyle = radial(g, c.width / 2, c.height / 2, 0, W * 0.16, [[0, 'rgba(4,6,24,0)'], [0.4, 'rgba(4,6,24,.12)'], [1, 'rgba(4,6,24,1)']]);
        g.fillRect(0, 0, c.width, c.height);
        return c;
    }

    /** Rayo láser hacia la derecha, 128 × 48, con la punta en el borde derecho. */
    function laser() {
        var c = lienzo(128, 48), g = c.getContext('2d');
        [[22, 'rgba(255,40,110,.22)'], [13, 'rgba(255,70,130,.55)'], [5, '#fff']].forEach(function (l) {
            g.strokeStyle = lineal(g, 0, 0, 128, 0, [[0, 'rgba(255,70,130,0)'], [0.6, l[1]], [1, l[1]]]);
            g.lineWidth = l[0]; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, 24); g.lineTo(114, 24); g.stroke();
        });
        return c;
    }

    /** Burbuja de protección, 192 × 192. */
    function escudo() {
        var c = lienzo(192), g = c.getContext('2d');
        g.fillStyle = radial(g, 96, 96, 40, 92, [[0, 'rgba(90,210,255,0)'], [0.75, 'rgba(90,210,255,.28)'], [0.93, 'rgba(200,245,255,.95)'], [1, 'rgba(90,210,255,0)']]);
        g.fillRect(0, 0, 192, 192);
        g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(62, 48, 22, 9, -0.7, 0, 7); g.fill();
        return c;
    }

    raiz.LabArte = {
        U: U, ANCHO: W, ALTO: H, MUNDOS: MUNDOS, proyectar: proyectar, tablero: tablero, retales: retales, vestir: vestir, ovni: ovni,
        portal: portal, resplandor: resplandor, penumbra: penumbra, laser: laser, escudo: escudo
    };
}(window));
