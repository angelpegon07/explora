/**
 * pz-escena.js — el taller del rompecabezas con Phaser 4: tablero con marco del mundo a la izquierda y mesa de madera a la derecha.
 *
 * Dibuja, anima y lleva el arrastre de las piezas; las reglas son de la partida (PzPartida): al coger una pieza llama a
 * `partida.coger(id)` y al soltarla a `partida.soltar(id, f, c)`, que decide si encaja.
 *
 * API (global `PzEscena`): crear(contenedor, { imagen, partida, mundo, reducido }) -> Promise<Vista>
 *   imagen: la foto ya cuadrada (lienzo o imagen; pz-juego.js la prepara). La escena mide 1600 × 900 y se escala sola (Scale.FIT).
 *   Vista: cambiarMundo(mundo)      repinta el marco con el material de otro mundo (las piezas no se mueven)
 *          mostrarAyuda(ms, alAcabar) enseña la imagen entera durante `ms`; `ayudaVisible` mientras dura; avisa al ocultarla
 *          celebrar()               brillo sobre el tablero y confeti (`confeti`: papelitos lanzados; 0 con movimiento reducido)
 *          aligerar()               quita las sombras y los destellos (equipos lentos)
 *          alEncajar(pz, punto)     la pone el juego: se llama cuando una pieza acaba de encajar (punto en px de pantalla)
 *          piezaEnPantalla(id)      centro de la pieza en px de pantalla · casillaEnPantalla(f, c): centro de la casilla
 *          poner(id)                coloca la pieza en su casilla como si se hubiera soltado bien (pruebas)
 *          mundo, renderer, reducido, ligero, ayudaVisible, destruir()
 * Necesita PzArte, PzCortes y LabArte (material del marco).
 */
(function (raiz) {
    'use strict';

    var W = 1600, H = 900;
    // Tablero: cuadrado a la izquierda, con un marco del 4 % del lado. Mesa: el resto a la derecha.
    var TAB = { x: 40, y: 30, lado: 840 }, BORDE = Math.round(TAB.lado * 0.04);
    var MESA = { x: 930, y: 30, ancho: 630, alto: 840 };
    var DENTRO = { x: TAB.x + BORDE, y: TAB.y + BORDE, lado: TAB.lado - 2 * BORDE };
    var SOMBRA = { mesa: { dx: 5, dy: 7, a: 0.35 }, alzada: { dx: 16, dy: 22, a: 0.28 }, puesta: { dx: 1, dy: 1, a: 0.25 } };
    var P = { mesa: 0, marco: 1, silueta: 2, puesta: 3, suelta: 10, ayuda: 900, alzada: 1000, efecto: 1100 };

    /** Lienzo del marco: el material del mundo con un hueco cuadrado y bisel. */
    function marco(mundo) {
        var c = raiz.document.createElement('canvas'), g = c.getContext('2d'), m = raiz.LabArte.retales(mundo).muro;
        c.width = c.height = TAB.lado;
        g.fillStyle = g.createPattern(m, 'repeat'); g.fillRect(0, 0, TAB.lado, TAB.lado);
        // Relieve: luz arriba a la izquierda y sombra abajo a la derecha, por fuera y por dentro.
        g.lineWidth = 6;
        g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(3, TAB.lado - 3); g.lineTo(3, 3); g.lineTo(TAB.lado - 3, 3); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(TAB.lado - 3, 3); g.lineTo(TAB.lado - 3, TAB.lado - 3); g.lineTo(3, TAB.lado - 3); g.stroke();
        g.clearRect(BORDE, BORDE, DENTRO.lado, DENTRO.lado);
        g.lineWidth = 8;
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.moveTo(BORDE, BORDE + DENTRO.lado); g.lineTo(BORDE, BORDE); g.lineTo(BORDE + DENTRO.lado, BORDE); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(BORDE + DENTRO.lado, BORDE); g.lineTo(BORDE + DENTRO.lado, BORDE + DENTRO.lado); g.lineTo(BORDE, BORDE + DENTRO.lado); g.stroke();
        return c;
    }

    function crear(contenedor, op) {
        var partida = op.partida, n = partida.n, lado = DENTRO.lado / n, reducido = !!op.reducido;
        return new Promise(function (resolver, rechazar) {
            var juego = new raiz.Phaser.Game({
                type: raiz.Phaser.AUTO, parent: contenedor, width: W, height: H, transparent: true, banner: false,
                input: { keyboard: false, gamepad: false }, audio: { noAudio: true },
                scale: { mode: raiz.Phaser.Scale.FIT, autoCenter: raiz.Phaser.Scale.CENTER_BOTH },
                scene: { create: function () { try { resolver(montar(this, juego)); } catch (e) { rechazar(e); } } }
            });
        });

        function montar(s, juego) {
            var A = raiz.PzArte, C = raiz.PzCortes, Ph = raiz.Phaser, piezas = {}, alzadas = 0;
            function tex(clave, lienzo) { if (s.textures.exists(clave)) { s.textures.remove(clave); } s.textures.addCanvas(clave, lienzo); }

            // Texturas de los efectos: luz redonda (destellos), aro (encaje) y papelito (confeti).
            tex('luz', (function () { var c = raiz.document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,240,190,.75)'); r.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }()));
            tex('aro', (function () { var c = raiz.document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.strokeStyle = '#fff6c8'; g.lineWidth = 7; g.shadowColor = '#ffd23d'; g.shadowBlur = 10; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke(); return c; }()));
            tex('papel', (function () { var c = raiz.document.createElement('canvas'); c.width = 14; c.height = 8; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 14, 8); return c; }()));
            var SUMA = Ph.BlendModes.ADD;

            // Mesa (siempre de madera) y tablero: marco del mundo e imagen tenue dentro.
            tex('mesa', A.mesa(MESA.ancho, MESA.alto));
            s.add.image(MESA.x, MESA.y, 'mesa').setOrigin(0).setDepth(P.mesa);
            tex('silueta', A.silueta(op.imagen, DENTRO.lado));
            s.add.image(DENTRO.x, DENTRO.y, 'silueta').setOrigin(0).setDepth(P.silueta);
            var vistaMarco = null;
            function ponerMarco(mundo) {
                var clave = 'marco-' + mundo;
                if (!s.textures.exists(clave)) { tex(clave, marco(mundo)); }
                if (vistaMarco) { vistaMarco.setTexture(clave); } else { vistaMarco = s.add.image(TAB.x, TAB.y, clave).setOrigin(0).setDepth(P.marco); }
                vista.mundo = mundo;
            }
            tex('foto', (function () { var c = raiz.document.createElement('canvas'); c.width = c.height = DENTRO.lado; c.getContext('2d').drawImage(op.imagen, 0, 0, DENTRO.lado, DENTRO.lado); return c; }()));
            var ayuda = s.add.image(DENTRO.x, DENTRO.y, 'foto').setOrigin(0).setDepth(P.ayuda).setAlpha(0).setVisible(false);

            // Piezas: escala reducida en la mesa (caben mejor) y tamaño real al cogerlas o en el tablero.
            var cols = Math.ceil(Math.sqrt(n * n * 0.8)), filas = Math.ceil(n * n / cols);
            var enMesa = Math.min(1, 0.95 * Math.min(MESA.ancho / cols, MESA.alto / filas) / lado);
            function casilla(f, c) { return { x: DENTRO.x + (c + 0.5) * lado, y: DENTRO.y + (f + 0.5) * lado }; }
            function sitioMesa(pz) { return { x: MESA.x + pz.mesa.x * MESA.ancho, y: MESA.y + pz.mesa.y * MESA.alto }; }

            partida.piezas.forEach(function (pz, i) {
                var clave = 'pieza-' + pz.id, total = lado * (1 + 2 * C.MARGEN);
                tex(clave, A.pieza(op.imagen, partida.cortes.lados(pz.f, pz.c), pz.f, pz.c, n, lado));
                var sitio = sitioMesa(pz);
                var sombra = s.add.image(sitio.x, sitio.y, clave).setTint(0).setAlpha(SOMBRA.mesa.a).setDepth(P.suelta + i * 2);
                if (Ph.TintModes) { sombra.setTintMode(Ph.TintModes.FILL); }
                var img = s.add.image(sitio.x, sitio.y, clave).setDepth(P.suelta + i * 2 + 1);
                [sombra, img].forEach(function (o) { o.setScale(enMesa).setAngle(pz.mesa.giro); });
                // Se coge por el cuadrado de la pieza (sin las pestañas): coordenadas del lienzo de la pieza.
                img.setInteractive({ hitArea: new Ph.Geom.Rectangle(total * C.MARGEN / (1 + 2 * C.MARGEN), total * C.MARGEN / (1 + 2 * C.MARGEN), lado, lado), hitAreaCallback: Ph.Geom.Rectangle.Contains, draggable: true, useHandCursor: true });
                piezas[pz.id] = { pz: pz, img: img, sombra: sombra, sombraDe: SOMBRA.mesa, profundidad: P.suelta + i * 2 };
            });

            function seguir(o) { o.sombra.setPosition(o.img.x + o.sombraDe.dx * o.img.scale, o.img.y + o.sombraDe.dy * o.img.scale).setAngle(o.img.angle).setScale(o.img.scale).setAlpha(o.sombraDe.a); }
            function mover(o, a, ms, ease, alAcabar) {
                if (reducido) { o.img.setPosition(a.x, a.y).setAngle(a.angle).setScale(a.scale); seguir(o); if (alAcabar) { alAcabar(); } return; }
                s.tweens.add({ targets: o.img, x: a.x, y: a.y, angle: a.angle, scale: a.scale, duration: ms, ease: ease, onUpdate: function () { seguir(o); }, onComplete: function () { seguir(o); if (alAcabar) { alAcabar(); } } });
            }
            function encajar(o) {
                var q = casilla(o.pz.f, o.pz.c);
                o.img.disableInteractive();
                o.sombraDe = SOMBRA.puesta;
                o.img.setDepth(P.puesta + 1); o.sombra.setDepth(P.puesta);
                mover(o, { x: q.x, y: q.y, angle: 0, scale: 1 }, 150, 'Back.easeOut', function () {
                    destello(o, q);
                    if (vista.alEncajar) { vista.alEncajar(o.pz, aPantalla(q.x, q.y)); }
                });
            }
            var chispas = s.add.particles(0, 0, 'luz', {
                emitting: false, blendMode: 'ADD', speed: { min: 60, max: 260 }, angle: { min: 0, max: 360 },
                lifespan: { min: 250, max: 520 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }
            }).setDepth(P.efecto);
            /** «Clic» visual al encajar: la pieza brilla un instante y sale un aro dorado. Con movimiento reducido, solo el aro quieto. */
            function destello(o, q) {
                var aro = s.add.image(q.x, q.y, 'aro').setDepth(P.efecto).setDisplaySize(lado * 1.1, lado * 1.1);
                if (reducido) { raiz.setTimeout(function () { aro.destroy(); }, 400); return; }
                s.tweens.add({ targets: aro, scale: aro.scale * 1.6, alpha: 0, duration: 450, ease: 'Cubic.easeOut', onComplete: function () { aro.destroy(); } });
                if (vista.ligero) { return; }
                var luz = s.add.image(q.x, q.y, o.img.texture.key).setBlendMode(SUMA).setAlpha(0.8).setDepth(P.puesta + 2);
                s.tweens.add({ targets: luz, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: function () { luz.destroy(); } });
                chispas.explode(14, q.x, q.y);
            }

            s.input.on('dragstart', function (puntero, img) {
                var o = buscar(img); if (!o) { return; }
                partida.coger(o.pz.id);
                alzadas++;
                o.img.setDepth(P.alzada + alzadas * 2 + 1); o.sombra.setDepth(P.alzada + alzadas * 2);
                o.sombraDe = SOMBRA.alzada;
                s.tweens.killTweensOf(o.img);
                mover(o, { x: o.img.x, y: o.img.y, angle: 0, scale: 1.06 }, 120, 'Quad.easeOut');
            });
            s.input.on('drag', function (puntero, img, x, y) {
                var o = buscar(img); if (!o) { return; }
                o.img.setPosition(x, y); seguir(o);
            });
            s.input.on('dragend', function (puntero, img) {
                var o = buscar(img); if (!o) { return; }
                var c = Math.floor((o.img.x - DENTRO.x) / lado), f = Math.floor((o.img.y - DENTRO.y) / lado);
                var dentro = f >= 0 && c >= 0 && f < n && c < n;
                if (dentro && partida.soltar(o.pz.id, f, c)) { encajar(o); return; }
                // No encaja: vuelve a su sitio de la mesa, otra vez girada.
                o.sombraDe = SOMBRA.mesa;
                var sitio = sitioMesa(o.pz);
                o.img.setDepth(o.profundidad + 1); o.sombra.setDepth(o.profundidad);
                mover(o, { x: sitio.x, y: sitio.y, angle: o.pz.mesa.giro, scale: enMesa }, 400, 'Back.easeOut');
            });
            function buscar(img) { for (var id in piezas) { if (piezas[id].img === img) { return piezas[id]; } } return null; }

            /** Punto de la escena (1600 × 900) en px de pantalla. */
            function aPantalla(x, y) {
                var r = juego.canvas.getBoundingClientRect();
                return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
            }

            var vista = {
                mundo: null, reducido: reducido, ligero: false, ayudaVisible: false, alEncajar: null,
                renderer: juego.renderer && juego.renderer.type === Ph.WEBGL ? 'webgl' : 'canvas',
                cambiarMundo: ponerMarco,
                mostrarAyuda: function (ms, alAcabar) {
                    vista.ayudaVisible = true;
                    ayuda.setVisible(true).setAlpha(reducido ? 1 : 0);
                    if (!reducido) { s.tweens.add({ targets: ayuda, alpha: 1, duration: 180 }); }
                    // Temporizador de la página: el reloj de la escena de Phaser 4.3 no disparaba este aviso.
                    raiz.setTimeout(function () {
                        function fin() { ayuda.setVisible(false); vista.ayudaVisible = false; if (alAcabar) { alAcabar(); } }
                        if (reducido) { fin(); } else { s.tweens.add({ targets: ayuda, alpha: 0, duration: 250, onComplete: fin }); }
                    }, ms);
                },
                confeti: 0,
                /** Final: un brillo recorre el tablero y cae confeti sobre la escena (nada de eso con movimiento reducido). */
                celebrar: function () {
                    if (reducido) { return; }
                    // La imagen terminada se ilumina dos veces (copia sumada encima, solo dentro del marco).
                    var brillo = s.add.image(DENTRO.x, DENTRO.y, 'foto').setOrigin(0).setBlendMode(SUMA).setDepth(P.efecto).setAlpha(0);
                    s.tweens.add({ targets: brillo, alpha: 0.45, duration: 260, yoyo: true, repeat: 1, ease: 'Sine.easeInOut', onComplete: function () { brillo.destroy(); } });
                    var cuantos = vista.ligero ? 45 : 140;
                    var lluvia = s.add.particles(0, 0, 'papel', {
                        emitting: false, x: { min: 0, max: W }, y: -20, speedY: { min: 180, max: 420 }, speedX: { min: -90, max: 90 },
                        rotate: { start: 0, end: 540 }, lifespan: 3200, gravityY: 120, scale: { min: 0.8, max: 1.5 },
                        tint: [0xff5a5f, 0xffd23d, 0x35d07f, 0x3a86e8, 0xb26bff, 0xff9f1c]
                    }).setDepth(P.efecto);
                    lluvia.explode(cuantos);
                    vista.confeti += cuantos;
                    raiz.setTimeout(function () { lluvia.destroy(); }, 4000);
                },
                /** Equipos lentos: sin sombras (cada una es otro dibujo por pieza) ni destellos. */
                aligerar: function () {
                    vista.ligero = true;
                    Object.keys(piezas).forEach(function (id) { piezas[id].sombra.setVisible(false); });
                },
                piezaEnPantalla: function (id) { var o = piezas[id]; return aPantalla(o.img.x, o.img.y); },
                casillaEnPantalla: function (f, c) { var q = casilla(f, c); return aPantalla(q.x, q.y); },
                poner: function (id) { var o = piezas[id]; partida.coger(id); if (partida.soltar(id, o.pz.f, o.pz.c)) { encajar(o); } },
                destruir: function () { juego.destroy(true); }
            };
            ponerMarco(op.mundo);
            return vista;
        }
    }

    raiz.PzEscena = { crear: crear, ANCHO: W, ALTO: H };
}(window));
