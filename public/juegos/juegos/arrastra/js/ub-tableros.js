/**
 * ub-tableros.js — pinta con Canvas 2D los tableros de «Ubica los puntos» (sin Phaser ni imágenes nuevas).
 *
 * Cada mundo tiene su tablero PROPIO, distinto de los muros de LabArte que usan los otros juegos:
 *   aula: corcho con chinchetas · montana: tablones atados con cuerda · playa: madera de playa con cuerda y conchas ·
 *   desierto: cuero cosido con borde de pergamino · espacio: panel metálico con remaches y luces ·
 *   pradera: madera pintada de verde con margaritas y hojas en las esquinas.
 * El azar va sembrado por mundo: el mismo tablero en cada carga.
 *
 * API (global `UbTableros`):
 *   MUNDOS · GROSOR (grosor del marco respecto al lado menor)
 *   paleta(mundo) -> { marco, fondo, acento, texto, confeti: [5 colores] }
 *   marco(mundo, ancho, alto, escala) -> canvas: marco con el hueco del mapa transparente
 *   liston(mundo, ancho, alto, escala) -> canvas: listón del que cuelgan las etiquetas
 *   etiqueta(mundo, texto, escala) -> { lienzo, ancho, alto, lineas, agujero: { x, y } }: tarjeta de papel con agujero arriba;
 *     el texto en 1 o 2 líneas (con «…» si no cabe), como mucho ANCHO_ETIQUETA px de ancho a escala 1.
 */
(function (raiz) {
    'use strict';

    var MUNDOS = ['aula', 'montana', 'playa', 'desierto', 'espacio', 'pradera'];
    var GROSOR = 0.06, ANCHO_ETIQUETA = 220;
    var PALETAS = {
        aula: { marco: '#c8915a', fondo: '#3b2414', acento: '#e8413a', texto: '#2a1d10', confeti: ['#e8413a', '#3a86e8', '#ffd23d', '#3ecf6e', '#b46bff'] },
        montana: { marco: '#7a4a24', fondo: '#1f2a1a', acento: '#2f6e2a', texto: '#2a1d10', confeti: ['#2f6e2a', '#8fd14f', '#d8c08a', '#ffffff', '#7a4a24'] },
        playa: { marco: '#c9b79a', fondo: '#0f3b4a', acento: '#2fa3bf', texto: '#2a1d10', confeti: ['#2fa3bf', '#f2b632', '#ff8a6b', '#ffffff', '#7fd8e8'] },
        desierto: { marco: '#9b5a2e', fondo: '#3a1e0e', acento: '#d9963f', texto: '#2a1d10', confeti: ['#d9963f', '#f2d38a', '#c0532b', '#7a3e1a', '#ffe9b8'] },
        espacio: { marco: '#8f97a8', fondo: '#10141f', acento: '#18c7c2', texto: '#10141f', confeti: ['#18c7c2', '#b46bff', '#ffd23d', '#ffffff', '#6a8cff'] },
        pradera: { marco: '#7fae5a', fondo: '#1d2b12', acento: '#e88a2e', texto: '#2a1d10', confeti: ['#8fd14f', '#ffd23d', '#ff6b9b', '#ffffff', '#e88a2e'] }
    };

    function paleta(mundo) { return PALETAS[mundo] || PALETAS.montana; }

    /** Azar reproducible (mulberry32) sembrado con el nombre. */
    function sembrado(nombre) {
        var a = 0;
        for (var i = 0; i < nombre.length; i++) { a = (a * 31 + nombre.charCodeAt(i)) | 0; }
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            var t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function lienzo(an, al) {
        var c = raiz.document.createElement('canvas');
        c.width = Math.max(1, Math.round(an)); c.height = Math.max(1, Math.round(al));
        return c;
    }
    function redondo(g, x, y, an, al, r) {
        g.beginPath();
        if (g.roundRect) { g.roundRect(x, y, an, al, r); } else { g.rect(x, y, an, al); }
    }
    function circulo(g, x, y, r, color) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = color; g.fill(); }

    /* ----------------------------------------- Materiales (rellenan un rectángulo) ----------------------------------------- */

    var MATERIAL = {
        /** Corcho: fondo tostado con miles de granitos claros y oscuros. */
        aula: function (g, an, al, az, u) {
            g.fillStyle = '#c8915a'; g.fillRect(0, 0, an, al);
            var n = Math.round(an * al / (14 * u * u));
            for (var i = 0; i < n; i++) {
                var claro = az() < 0.5;
                g.fillStyle = claro ? 'rgba(240,200,140,0.55)' : 'rgba(110,62,26,0.45)';
                g.fillRect(az() * an, az() * al, (1 + az() * 2) * u, (1 + az() * 2) * u);
            }
        },
        /** Tablones con veta y juntas oscuras. `vertical`: tablones de arriba abajo. */
        montana: function (g, an, al, az, u, vertical) {
            var tabla = 26 * u, largo = vertical ? an : al;
            for (var p = 0; p < largo; p += tabla) {
                var tono = 108 + Math.round(az() * 30);
                g.fillStyle = 'rgb(' + tono + ',' + Math.round(tono * 0.6) + ',' + Math.round(tono * 0.3) + ')';
                if (vertical) { g.fillRect(p, 0, tabla, al); } else { g.fillRect(0, p, an, tabla); }
                g.strokeStyle = 'rgba(60,32,12,0.35)'; g.lineWidth = u;
                for (var v = 0; v < 4; v++) {
                    var o = p + (0.2 + az() * 0.6) * tabla;
                    g.beginPath();
                    if (vertical) { g.moveTo(o, 0); g.bezierCurveTo(o + 4 * u, al * 0.3, o - 4 * u, al * 0.7, o, al); } else { g.moveTo(0, o); g.bezierCurveTo(an * 0.3, o + 4 * u, an * 0.7, o - 4 * u, an, o); }
                    g.stroke();
                }
                g.fillStyle = 'rgba(30,14,4,0.7)';
                if (vertical) { g.fillRect(p, 0, 2 * u, al); } else { g.fillRect(0, p, an, 2 * u); }
            }
        },
        /** Madera de playa: gris arena, veta larga y ondulada, gastada. */
        playa: function (g, an, al, az, u) {
            g.fillStyle = '#c9b79a'; g.fillRect(0, 0, an, al);
            for (var i = 0; i < al / (3 * u); i++) {
                var y = i * 3 * u + az() * 2 * u;
                g.strokeStyle = az() < 0.5 ? 'rgba(120,104,82,0.35)' : 'rgba(250,240,225,0.4)';
                g.lineWidth = (0.6 + az()) * u;
                g.beginPath(); g.moveTo(0, y);
                for (var x = 0; x <= an; x += 40 * u) { g.lineTo(x, y + Math.sin(x / (30 * u) + i) * 2 * u); }
                g.stroke();
            }
        },
        /** Cuero: marrón con poros, más oscuro hacia los bordes. */
        desierto: function (g, an, al, az, u) {
            g.fillStyle = '#9b5a2e'; g.fillRect(0, 0, an, al);
            var n = Math.round(an * al / (10 * u * u));
            for (var i = 0; i < n; i++) {
                g.fillStyle = az() < 0.6 ? 'rgba(70,32,10,0.35)' : 'rgba(210,140,80,0.3)';
                g.beginPath(); g.arc(az() * an, az() * al, (0.5 + az()) * u, 0, Math.PI * 2); g.fill();
            }
        },
        /** Metal cepillado con juntas de panel. */
        espacio: function (g, an, al, az, u) {
            var d = g.createLinearGradient(0, 0, an, al);
            d.addColorStop(0, '#a3abbb'); d.addColorStop(0.5, '#858d9e'); d.addColorStop(1, '#9aa2b2');
            g.fillStyle = d; g.fillRect(0, 0, an, al);
            for (var i = 0; i < al; i += 2 * u) { g.fillStyle = 'rgba(255,255,255,' + (az() * 0.08) + ')'; g.fillRect(0, i, an, u); }
            g.strokeStyle = 'rgba(30,34,46,0.55)'; g.lineWidth = 1.5 * u;
            for (var x = 120 * u; x < an; x += 160 * u) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, al); g.stroke(); }
            for (var y = 120 * u; y < al; y += 160 * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(an, y); g.stroke(); }
        },
        /** Madera pintada de verde salvia, con la veta asomando y algunas vetas claras (valla de jardín). */
        pradera: function (g, an, al, az, u) {
            var d = g.createLinearGradient(0, 0, 0, al);
            d.addColorStop(0, '#8fbf62'); d.addColorStop(1, '#6f9f48');
            g.fillStyle = d; g.fillRect(0, 0, an, al);
            for (var y = 0; y < al; y += 5 * u) {
                g.strokeStyle = az() < 0.5 ? 'rgba(40,70,20,0.18)' : 'rgba(255,255,230,0.14)';
                g.lineWidth = (0.8 + az()) * u;
                g.beginPath(); g.moveTo(0, y);
                for (var x = 0; x <= an; x += 40 * u) { g.lineTo(x, y + Math.sin(x / (60 * u) + y) * 1.5 * u); }
                g.stroke();
            }
            for (var k = 0; k < an * al / (9000 * u * u); k++) {   // nudos
                g.fillStyle = 'rgba(50,80,25,0.25)'; g.beginPath(); g.ellipse(az() * an, az() * al, 6 * u, 2.5 * u, 0, 0, Math.PI * 2); g.fill();
            }
        }
    };

    /* ----------------------------------------- Adornos de las esquinas ----------------------------------------- */

    function chincheta(g, x, y, r, color) {
        circulo(g, x + r * 0.25, y + r * 0.35, r, 'rgba(0,0,0,0.35)');
        circulo(g, x, y, r, color);
        circulo(g, x - r * 0.3, y - r * 0.3, r * 0.35, 'rgba(255,255,255,0.7)');
    }
    function remache(g, x, y, r) {
        var d = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
        d.addColorStop(0, '#f2f4f8'); d.addColorStop(1, '#5b6272');
        circulo(g, x, y, r, d);
    }
    /** Cuerda en diagonal atando una esquina: varias vueltas con hebras. */
    function atadura(g, x, y, t, u, color) {
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
        for (var i = -2; i <= 2; i++) {
            g.fillStyle = color; redondo(g, -t * 0.9, i * 5 * u - 2 * u, t * 1.8, 4.5 * u, 2 * u); g.fill();
            g.strokeStyle = 'rgba(80,60,30,0.6)'; g.lineWidth = 0.8 * u;
            for (var k = -t * 0.8; k < t * 0.8; k += 4 * u) { g.beginPath(); g.moveTo(k, i * 5 * u - 2 * u); g.lineTo(k + 3 * u, i * 5 * u + 2.5 * u); g.stroke(); }
        }
        g.restore();
    }
    function concha(g, x, y, r, u) {
        g.save(); g.translate(x, y);
        g.fillStyle = '#ffd9c4'; g.beginPath(); g.moveTo(0, r * 0.6); g.arc(0, 0, r, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill();
        g.strokeStyle = '#d98a6b'; g.lineWidth = u;
        for (var a = -0.8; a <= 0.8; a += 0.4) { g.beginPath(); g.moveTo(0, r * 0.6); g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); g.stroke(); }
        g.restore();
    }
    function hoja(g, x, y, r, giro) {
        g.save(); g.translate(x, y); g.rotate(giro);
        g.fillStyle = '#3f8f2a'; g.beginPath(); g.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#2a6a1c'; g.lineWidth = r * 0.08; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
        g.restore();
    }
    /** Margarita: pétalos blancos alrededor de un botón amarillo. */
    function margarita(g, x, y, r) {
        g.save(); g.translate(x, y);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(r * 0.12, r * 0.18, r * 1.02, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fffdf4';
        for (var i = 0; i < 10; i++) { g.save(); g.rotate(i * Math.PI / 5); g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.2, r * 0.42, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
        circulo(g, 0, 0, r * 0.32, '#f5b82e'); circulo(g, -r * 0.08, -r * 0.08, r * 0.12, '#ffe08a');
        g.restore();
    }
    /** Pespunte claro a lo largo de un rectángulo. */
    function costura(g, x, y, an, al, u) {
        g.save(); g.setLineDash([6 * u, 5 * u]); g.strokeStyle = '#f0d9a8'; g.lineWidth = 1.8 * u;
        redondo(g, x, y, an, al, 6 * u); g.stroke(); g.restore();
    }

    /** Adornos de cada mundo en las cuatro esquinas de un rectángulo (x, y, an, al) con grosor de marco t. */
    function esquinas(g, mundo, an, al, t, u, az) {
        var cs = [[t / 2, t / 2], [an - t / 2, t / 2], [t / 2, al - t / 2], [an - t / 2, al - t / 2]];
        cs.forEach(function (c, i) {
            if (mundo === 'aula') { chincheta(g, c[0], c[1], t * 0.32, paleta('aula').confeti[i % 5]); }
            if (mundo === 'montana') { atadura(g, c[0], c[1], t * 0.75, u, '#d8c08a'); }
            if (mundo === 'playa') { atadura(g, c[0], c[1], t * 0.75, u, '#e8dcc0'); if (i === 1 || i === 2) { concha(g, c[0] + (i === 1 ? -t * 1.3 : t * 1.3), c[1], t * 0.32, u); } }
            if (mundo === 'desierto') { remache(g, c[0], c[1], t * 0.2); }
            if (mundo === 'espacio') {
                remache(g, c[0], c[1], t * 0.16);
                circulo(g, c[0] + (i % 2 ? -1 : 1) * t * 0.9, c[1], t * 0.09, i % 2 ? '#18c7c2' : '#ffd23d');
            }
            if (mundo === 'pradera') { hoja(g, c[0] - t * 0.35, c[1] + t * 0.15, t * 0.42, 0.5 + az()); hoja(g, c[0] + t * 0.35, c[1] + t * 0.1, t * 0.38, -0.6 - az()); margarita(g, c[0], c[1], t * 0.36); }
        });
    }

    /* ----------------------------------------- Marco, listón y etiqueta ----------------------------------------- */

    /** Marco con el hueco del mapa transparente (redondeado) y sombra interior hacia el hueco. */
    function marco(mundo, ancho, alto, escala) {
        var s = escala || 1, an = ancho * s, al = alto * s, u = s, az = sembrado('marco-' + mundo);
        var t = Math.round(Math.min(ancho, alto) * GROSOR * s), c = lienzo(an, al), g = c.getContext('2d');
        // Material: en la montaña los tablones laterales van de arriba abajo.
        MATERIAL[mundo](g, an, al, az, u, false);
        if (mundo === 'montana') {
            [0, an - t].forEach(function (x) {
                var lado = lienzo(t, al), gl = lado.getContext('2d');
                MATERIAL.montana(gl, t, al, sembrado('lado-' + x), u, true);
                g.drawImage(lado, x, t, t, al - 2 * t);
            });
        }
        // Bordes: luz arriba a la izquierda y sombra abajo a la derecha (relieve).
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2 * u; g.strokeRect(u, u, an - 2 * u, al - 2 * u);
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3 * u; g.strokeRect(1.5 * u, 1.5 * u, an - 3 * u, al - 3 * u);
        if (mundo === 'desierto') {
            // Borde de pergamino hacia el hueco y pespunte en el cuero.
            g.fillStyle = '#efdcae'; redondo(g, t * 0.72, t * 0.72, an - t * 1.44, al - t * 1.44, 10 * u); g.fill();
            costura(g, t * 0.38, t * 0.38, an - t * 0.76, al - t * 0.76, u);
        }
        if (mundo === 'espacio') {
            g.fillStyle = 'rgba(0,0,0,0)';
            for (var x = t * 2; x < an - t * 2; x += t * 1.5) { remache(g, x, t * 0.5, t * 0.08); remache(g, x, al - t * 0.5, t * 0.08); }
        }
        esquinas(g, mundo, an, al, t, u, az);
        // Hueco: sombra interior y luego transparente.
        var r = 14 * u;
        g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 12 * u;
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 4 * u; redondo(g, t, t, an - 2 * t, al - 2 * t, r); g.stroke(); g.restore();
        g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';   // borrar con pintura opaca: si no, queda velado
        redondo(g, t, t, an - 2 * t, al - 2 * t, r); g.fill(); g.restore();
        return c;
    }

    /** Listón del material del mundo, con relieve y dos adornos en los extremos. */
    function liston(mundo, ancho, alto, escala) {
        var s = escala || 1, an = ancho * s, al = alto * s, u = s, az = sembrado('liston-' + mundo);
        var c = lienzo(an, al), g = c.getContext('2d'), t = al;
        g.save(); redondo(g, 0, 0, an, al, Math.min(al / 2, 12 * u)); g.clip();
        MATERIAL[mundo](g, an, al, az, u, false);
        var d = g.createLinearGradient(0, 0, 0, al);
        d.addColorStop(0, 'rgba(255,255,255,0.3)'); d.addColorStop(0.5, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = d; g.fillRect(0, 0, an, al);
        if (mundo === 'desierto') { costura(g, 4 * u, 4 * u, an - 8 * u, al - 8 * u, u); }
        g.restore();
        [[t / 2, t / 2], [an - t / 2, t / 2]].forEach(function (p, i) {
            if (mundo === 'aula') { chincheta(g, p[0], p[1], t * 0.25, paleta('aula').confeti[i]); }
            else if (mundo === 'montana' || mundo === 'playa') { atadura(g, p[0], p[1], t * 0.45, u, mundo === 'playa' ? '#e8dcc0' : '#d8c08a'); }
            else if (mundo === 'pradera') { margarita(g, p[0], p[1], t * 0.3); }
            else { remache(g, p[0], p[1], t * 0.16); }
        });
        return c;
    }

    var medidor = null;
    function fuente(px) {
        var familia = 'Fredoka, Nunito, system-ui, sans-serif';
        try {
            var f = raiz.getComputedStyle(raiz.document.documentElement).getPropertyValue('--ev-font-display').trim();
            if (f) { familia = f; }
        } catch (e) { /* sin estilos: la de reserva */ }
        return '600 ' + px + 'px ' + familia;
    }
    /** Parte `texto` en líneas de como mucho `max` px con la fuente actual de `g`. */
    function partir(g, texto, max) {
        var palabras = String(texto).trim().split(/\s+/), lineas = [], actual = '';
        palabras.forEach(function (p) {
            var prueba = actual ? actual + ' ' + p : p;
            if (g.measureText(prueba).width <= max || !actual) { actual = prueba; } else { lineas.push(actual); actual = p; }
        });
        if (actual) { lineas.push(actual); }
        return lineas;
    }

    /** Tarjeta de papel con agujero y cinta del color del mundo; el texto en 1 o 2 líneas. */
    function etiqueta(mundo, texto, escala) {
        var s = escala || 1, pal = paleta(mundo), pad = 12, max = ANCHO_ETIQUETA - 2 * pad;
        medidor = medidor || lienzo(4, 4).getContext('2d');
        var px = 17, lineas;
        for (; px >= 13; px -= 2) {
            medidor.font = fuente(px);
            lineas = partir(medidor, texto, max);
            if (lineas.length <= 2) { break; }
        }
        px = Math.max(px, 13); medidor.font = fuente(px);
        lineas = partir(medidor, texto, max);
        if (lineas.length > 2) {
            var resto = lineas.slice(1).join(' ');
            while (resto && medidor.measureText(resto + '…').width > max) { resto = resto.slice(0, -1); }
            lineas = [lineas[0], resto.trim() + '…'];
        }
        var anchoTexto = Math.max.apply(null, lineas.map(function (l) { return medidor.measureText(l).width; }));
        var ancho = Math.min(ANCHO_ETIQUETA, Math.max(96, Math.ceil(anchoTexto) + 2 * pad));
        var cinta = 16, alto = cinta + pad + lineas.length * px * 1.2 + pad * 0.6;
        var c = lienzo(ancho * s, alto * s), g = c.getContext('2d');
        g.scale(s, s);
        // Papel con una esquina doblada sutil y sombra corta.
        g.fillStyle = '#fffaf0'; redondo(g, 0, 0, ancho, alto, 8); g.fill();
        g.fillStyle = pal.acento; g.save(); redondo(g, 0, 0, ancho, alto, 8); g.clip(); g.fillRect(0, 0, ancho, cinta); g.restore();
        g.strokeStyle = 'rgba(60,40,20,0.35)'; g.lineWidth = 1.5; redondo(g, 0.75, 0.75, ancho - 1.5, alto - 1.5, 8); g.stroke();
        // Agujero con arandela.
        circulo(g, ancho / 2, cinta / 2, 5, '#fffaf0'); circulo(g, ancho / 2, cinta / 2, 3, 'rgba(40,26,12,0.85)');
        g.fillStyle = pal.texto; g.font = fuente(px); g.textAlign = 'center'; g.textBaseline = 'top';
        lineas.forEach(function (l, i) { g.fillText(l, ancho / 2, cinta + pad * 0.6 + i * px * 1.2); });
        return { lienzo: c, ancho: ancho, alto: alto, lineas: lineas, agujero: { x: ancho / 2, y: cinta / 2 } };
    }

    raiz.UbTableros = { MUNDOS: MUNDOS, GROSOR: GROSOR, ANCHO_ETIQUETA: ANCHO_ETIQUETA, paleta: paleta, marco: marco, liston: liston, etiqueta: etiqueta };
}(window));
