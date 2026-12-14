/**
 * pz-arte.js — pinta con Canvas lo que el rompecabezas muestra: piezas de cartón, mesa de madera y silueta del tablero.
 *
 * Sin Phaser: devuelve lienzos que la escena convierte en texturas. Las sombras NO se hornean (la escena las pone y las cambia
 * al coger una pieza).
 *
 * API (global `PzArte`):
 *   pieza(imagen, lados, f, c, n, lado) -> canvas   trozo (f, c) de la imagen (cuadrada, escalada a n·lado) recortado por su contorno,
 *                                                    con canto de cartón, bisel y borde claro. Mide lado·(1 + 2·MARGEN): las
 *                                                    pestañas caben en el margen y el cuadrado de la pieza queda centrado.
 *   mesa(ancho, alto) -> canvas                      tablones de madera con vetas y canto oscuro (igual en todos los mundos)
 *   silueta(imagen, lado) -> canvas                  la imagen en gris y muy tenue sobre papel crema, para orientar
 * Necesita PzCortes.
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document;
    function lienzo(w, h) { var c = doc.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h || w); return c; }

    /** Path2D del contorno, escalado a `lado` y desplazado `m` (el margen). */
    function camino(lados, lado, m) {
        var p = new raiz.Path2D(), base = new raiz.Path2D(raiz.PzCortes.contorno(lados));
        p.addPath(base, new raiz.DOMMatrix([lado, 0, 0, lado, m, m]));
        return p;
    }

    function pieza(imagen, lados, f, c, n, lado) {
        var m = lado * raiz.PzCortes.MARGEN, total = lado + 2 * m, lz = lienzo(total), g = lz.getContext('2d');
        var trazo = camino(lados, lado, m), grosor = Math.max(1.5, lado * 0.02);

        // Canto de cartón: la silueta desplazada abajo a la derecha, en marrón claro.
        g.save(); g.translate(grosor, grosor); g.fillStyle = '#b89a72'; g.fill(trazo); g.restore();

        // La imagen, recortada.
        g.save(); g.clip(trazo);
        g.drawImage(imagen, m - c * lado, m - f * lado, n * lado, n * lado);
        // Bisel: luz arriba a la izquierda, sombra abajo a la derecha (trazo grueso recortado por dentro).
        g.lineWidth = lado * 0.07;
        g.translate(-lado * 0.015, -lado * 0.015); g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke(trazo);
        g.translate(lado * 0.03, lado * 0.03); g.strokeStyle = 'rgba(255,255,255,.32)'; g.stroke(trazo);
        g.restore();

        // Borde claro, como el papel impreso cortado.
        g.lineWidth = Math.max(1, lado * 0.012); g.strokeStyle = 'rgba(255,250,240,.85)'; g.stroke(trazo);
        return lz;
    }

    function mesa(ancho, alto) {
        var lz = lienzo(ancho, alto), g = lz.getContext('2d'), tablon = Math.max(40, ancho / 5), x, i;
        var tonos = ['#a8713f', '#9b6535', '#b47b47', '#a06a3a', '#ad7642'];
        for (x = 0, i = 0; x < ancho; x += tablon, i++) {
            g.fillStyle = tonos[i % tonos.length]; g.fillRect(x, 0, tablon, alto);
            // Vetas: líneas onduladas finas a lo largo del tablón.
            for (var v = 0; v < 7; v++) {
                var vx = x + tablon * (0.1 + 0.8 * Math.random()), amp = 2 + Math.random() * 5, fase = Math.random() * 6;
                g.beginPath();
                for (var y = 0; y <= alto; y += 12) { g.lineTo(vx + Math.sin(y / 60 + fase) * amp, y); }
                g.strokeStyle = 'rgba(60,30,10,' + (0.08 + Math.random() * 0.12) + ')'; g.lineWidth = 1 + Math.random() * 1.5; g.stroke();
            }
            // Nudo de vez en cuando.
            if (Math.random() < 0.6) {
                var nx = x + tablon * (0.3 + 0.4 * Math.random()), ny = alto * Math.random();
                g.beginPath(); g.ellipse(nx, ny, tablon * 0.08, tablon * 0.16, 0, 0, 7); g.fillStyle = 'rgba(70,35,12,.35)'; g.fill();
            }
            // Junta entre tablones.
            g.fillStyle = 'rgba(40,20,5,.45)'; g.fillRect(x + tablon - 2, 0, 2, alto);
        }
        // Canto oscuro y brillo arriba.
        var borde = Math.max(6, ancho * 0.02);
        g.lineWidth = borde; g.strokeStyle = 'rgba(40,20,5,.35)'; g.strokeRect(borde / 2, borde / 2, ancho - borde, alto - borde);
        var luz = g.createLinearGradient(0, 0, 0, alto);
        luz.addColorStop(0, 'rgba(255,240,215,.18)'); luz.addColorStop(1, 'rgba(0,0,0,.12)');
        g.fillStyle = luz; g.fillRect(0, 0, ancho, alto);
        return lz;
    }

    function silueta(imagen, lado) {
        var lz = lienzo(lado), g = lz.getContext('2d');
        g.fillStyle = 'rgba(250,240,225,.92)'; g.fillRect(0, 0, lado, lado);
        var gris = lienzo(lado), gg = gris.getContext('2d');
        gg.drawImage(imagen, 0, 0, lado, lado);
        var datos = gg.getImageData(0, 0, lado, lado), d = datos.data;
        for (var i = 0; i < d.length; i += 4) { var y = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; d[i] = d[i + 1] = d[i + 2] = y; }
        gg.putImageData(datos, 0, 0);
        g.globalAlpha = 0.16; g.drawImage(gris, 0, 0); g.globalAlpha = 1;
        return lz;
    }

    raiz.PzArte = { pieza: pieza, mesa: mesa, silueta: silueta };
}(window));
