/**
 * bnd-tela.js — banderas de tela que ondean y se pintan (Canvas 2D).
 *
 * La bandera se compone plana en un lienzo de 600 × 400 y se muestra columna a columna, con una onda que crece desde el mástil
 * (a la izquierda) y luces y sombras según la pendiente de cada pliegue.
 *
 * API (global `BndTela`):
 *   geometria(bandera)        -> [{ color, puntos }]: zonas de una entrada de json_banderas.json como polígonos de 0 a 1
 *   pintable(zonas, imagen)   -> dibujo con { plano, zonas, pintar(i, color, x, y), color(i), limpiar(), marcar(indices), resaltar(i) }
 *   ondear(canvas, dibujo, { reducido }) -> { fuerza(valor), destruir() }: anima el canvas mientras siga en la página
 *   MARGEN: parte del alto del canvas reservada arriba y abajo para la onda
 */
(function (raiz) {
    'use strict';

    var W = 600, H = 400, MARGEN = 0.09, COLUMNA = 3, PINTADO_MS = 650;

    function lienzo(w, h) { var c = raiz.document.createElement('canvas'); c.width = w; c.height = h; return c; }

    /* ---------------------------------------------- Zonas ---------------------------------------------- */

    function rect(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
    var GRUESO = 0.17, G2 = GRUESO / 2 * 1.2;   // aspa de San Andrés
    var FIGURAS = {
        triangulo_uno: [[0, 0], [1, 0], [0, 1]],
        triangulo_dos: [[1, 0], [1, 1], [0, 1]],
        diagonal_1: [[0, 0], [G2, 0], [1, 1 - GRUESO / 1.2], [1, 1], [1 - G2, 1], [0, GRUESO / 1.2]],
        diagonal_2: [[1, 0], [1, GRUESO / 1.2], [G2, 1], [0, 1], [0, 1 - GRUESO / 1.2], [1 - G2, 0]]
    };
    /** Las medidas de json_banderas.json son porcentajes que no siempre suman 100 (p. ej. 50/50/50): se reparten en proporción. */
    function geometria(bandera) {
        var zonas = [];
        if (bandera.bandera === 'especial') {
            zonas = bandera.secciones.map(function (s) { return { puntos: FIGURAS[s[0]], color: s[1] }; });
        } else {
            var eje = bandera.bandera === 'horizontal' ? 0 : 1, avance = 0;
            var total = bandera.secciones.reduce(function (t, s) { return t + Number(s[eje]); }, 0);
            zonas = bandera.secciones.map(function (s) {
                var parte = Number(s[eje]) / total, p = eje ? rect(0, avance, 1, parte) : rect(avance, 0, parte, 1);
                avance += parte;
                return { puntos: p, color: s[2] };
            });
            var extra = bandera.cuadro_extra;
            if (extra) { zonas.push({ puntos: rect(0, 0, extra[0] / 100, extra[1] / 100), color: extra[4] }); }
            (bandera.extra || []).forEach(function (e) { zonas.push({ puntos: FIGURAS[e[0]], color: e[1] }); });
        }
        return zonas;
    }
    function trazar(g, puntos) {
        g.beginPath();
        puntos.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0] * W, p[1] * H); });
        g.closePath();
    }

    /* ---------------------------------------------- Tela ---------------------------------------------- */

    var trama = null;
    /** Trama del tejido: hilos finos claros y oscuros. */
    function tejido(g) {
        if (!trama) {
            trama = lienzo(6, 6);
            var t = trama.getContext('2d');
            t.fillStyle = 'rgba(0,0,0,.09)'; t.fillRect(0, 0, 6, 1.5); t.fillRect(0, 3, 1.5, 3); t.fillRect(3, 0, 1.5, 3);
            t.fillStyle = 'rgba(255,255,255,.12)'; t.fillRect(0, 3, 6, 1.5);
        }
        g.fillStyle = g.createPattern(trama, 'repeat'); g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 5; g.strokeRect(2, 2, W - 4, H - 4);                                        // dobladillo
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.setLineDash([8, 6]); g.strokeRect(10, 10, W - 20, H - 20); g.setLineDash([]);
    }
    var rayado = null;
    /** Tela sin pintar: lino crudo con un rayado suave, para no confundirla con el blanco. */
    function crudo(g) {
        if (!rayado) {
            rayado = lienzo(24, 24);
            var t = rayado.getContext('2d');
            t.fillStyle = '#dccfb4'; t.fillRect(0, 0, 24, 24);
            t.strokeStyle = '#c9b994'; t.lineWidth = 4;
            [-24, 0, 24].forEach(function (d) { t.beginPath(); t.moveTo(d, 24); t.lineTo(d + 24, 0); t.stroke(); });
        }
        return g.createPattern(rayado, 'repeat');
    }

    function pintable(zonas, imagen) {
        var plano = lienzo(W, H), g = plano.getContext('2d'), sucio = true, marcas = [], elegida = -1;
        var estado = zonas.map(function () { return { color: null, antes: null, t: 1, x: 0, y: 0, fase: 0 }; });

        /** Mancha que crece desde (x, y) con el borde irregular. */
        function mancha(e) {
            var r = (1 - Math.pow(1 - e.t, 2.2)) * Math.hypot(W, H) * 1.02, i, a, k;
            g.beginPath();
            for (i = 0; i <= 48; i++) {
                a = i / 48 * Math.PI * 2; k = r * (1 + 0.13 * Math.sin(a * 5 + e.fase) + 0.08 * Math.sin(a * 11 - e.fase * 2) + 0.05 * Math.sin(a * 19));
                g[i ? 'lineTo' : 'moveTo'](e.x + Math.cos(a) * k, e.y + Math.sin(a) * k);
            }
            g.closePath();
        }
        function componer() {
            g.clearRect(0, 0, W, H);
            zonas.forEach(function (z, i) {
                var e = estado[i];
                trazar(g, z.puntos);
                g.fillStyle = (e.t < 1 ? e.antes : e.color) || crudo(g);
                g.fill();
                if (e.t < 1 && e.color) {
                    g.save(); trazar(g, z.puntos); g.clip(); mancha(e);
                    g.fillStyle = e.color; g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 7; g.stroke(); g.restore();
                }
                trazar(g, z.puntos); g.strokeStyle = 'rgba(40,28,12,.55)'; g.lineWidth = e.color ? 1.5 : 3; g.stroke();
            });
            if (imagen) { g.drawImage(imagen, 0, 0, W, H); }
            tejido(g);
            if (elegida >= 0) { trazar(g, zonas[elegida].puntos); g.strokeStyle = '#fff'; g.lineWidth = 11; g.stroke(); g.strokeStyle = '#1b2a4a'; g.lineWidth = 5; g.stroke(); }
            marcas.forEach(function (i) {
                var c = centro(i), r = Math.min(30, alto(i) * 0.46);
                g.fillStyle = '#c81e3a'; g.strokeStyle = '#fff'; g.lineWidth = r * 0.17;
                g.beginPath(); g.arc(c[0] * W, c[1] * H, r, 0, 7); g.fill(); g.stroke();
                g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
                [[-1, -1, 1, 1], [1, -1, -1, 1]].forEach(function (l) { g.moveTo(c[0] * W + l[0] * r * 0.4, c[1] * H + l[1] * r * 0.4); g.lineTo(c[0] * W + l[2] * r * 0.4, c[1] * H + l[3] * r * 0.4); });
                g.stroke(); g.lineCap = 'butt';
            });
        }
        function alto(i) { var ys = zonas[i].puntos.map(function (p) { return p[1]; }); return (Math.max.apply(null, ys) - Math.min.apply(null, ys)) * H; }
        function centro(i) {
            var p = zonas[i].puntos, s = p.reduce(function (t, q) { return [t[0] + q[0] / p.length, t[1] + q[1] / p.length]; }, [0, 0]);
            return s;
        }

        return {
            plano: plano, zonas: zonas, centro: centro,
            /** Pinta la zona `i` desde el punto (x, y), de 0 a 1; `alMomento` evita la animación. */
            pintar: function (i, color, x, y, alMomento) {
                var e = estado[i];
                e.antes = e.color; e.color = color; e.x = x * W; e.y = y * H; e.fase = Math.random() * 6; e.t = alMomento ? 1 : 0; sucio = true;
            },
            color: function (i) { return estado[i].color; },
            limpiar: function () { estado.forEach(function (e) { e.color = e.antes = null; e.t = 1; }); marcas = []; sucio = true; },
            marcar: function (indices) { marcas = indices; sucio = true; },
            resaltar: function (i) { if (i !== elegida) { elegida = i; sucio = true; } },
            /** Avanza la pintura `ms` milisegundos y recompone si algo cambió. */
            avanzar: function (ms) {
                var viva = false;
                estado.forEach(function (e) { if (e.t < 1) { e.t = Math.min(1, e.t + ms / PINTADO_MS); viva = true; } });
                if (viva || sucio) { componer(); sucio = false; }
            }
        };
    }
    /* ---------------------------------------------- Movimiento ---------------------------------------------- */

    var vivas = [], corriendo = false, anterior = 0;

    function mostrar(v, t) {
        var c = v.canvas, ancho = c.clientWidth, densidad = Math.min(2, raiz.devicePixelRatio || 1);
        if (!ancho) { return; }
        var w = Math.round(ancho * densidad), h = Math.round(c.clientHeight * densidad);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        var g = v.g, m = h * MARGEN, alto = h - m * 2, paso = COLUMNA * densidad, seg = t / 1000 + v.fase;
        g.clearRect(0, 0, w, h);
        for (var x = 0; x < w; x += paso) {
            var u = x / w, amp = m * 0.92 * v.valor * Math.pow(u, 0.7);
            var fase = u * 8.5 - seg * 3.1, fase2 = u * 15 - seg * 4.7;
            var dy = (Math.sin(fase) * 0.72 + Math.sin(fase2) * 0.28) * amp, luz = (Math.cos(fase) * 0.72 + Math.cos(fase2) * 0.4) * v.valor * Math.min(1, u * 4);
            g.drawImage(v.dibujo.plano, u * W, 0, Math.min(W - u * W, paso / w * W + 0.6), H, x, m + dy, paso + 0.6, alto);
            g.fillStyle = luz > 0 ? 'rgba(255,255,255,' + (luz * 0.3).toFixed(3) + ')' : 'rgba(10,10,40,' + (-luz * 0.36).toFixed(3) + ')';
            g.fillRect(x, m + dy, paso + 0.3, alto);
        }
    }
    function bucle(t) {
        var ms = Math.min(60, t - anterior || 16);
        anterior = t;
        vivas = vivas.filter(function (v) { return v.canvas.isConnected && !v.fin; });
        vivas.forEach(function (v) {
            v.dibujo.avanzar(v.reducido ? 1e6 : ms);
            v.valor += (v.meta - v.valor) * Math.min(1, ms / 260);
            mostrar(v, v.reducido ? 0 : t);
        });
        corriendo = vivas.length > 0;
        if (corriendo) { raiz.requestAnimationFrame(bucle); }
    }
    function ondear(canvas, dibujo, op) {
        var calma = op && op.reducido, v = { canvas: canvas, g: canvas.getContext('2d'), dibujo: dibujo, reducido: calma, valor: calma ? 0.25 : 0.4, meta: calma ? 0.25 : 0.4, fase: Math.random() * 9, fin: false };
        vivas.push(v);
        if (!corriendo) { corriendo = true; raiz.requestAnimationFrame(bucle); }
        return {
            /** Viento: 0,4 en calma, 1 en plena celebración. */
            fuerza: function (valor) { if (!calma) { v.meta = valor; } },
            destruir: function () { v.fin = true; }
        };
    }

    raiz.BndTela = { W: W, H: H, MARGEN: MARGEN, geometria: geometria, pintable: pintable, ondear: ondear };
}(window));
