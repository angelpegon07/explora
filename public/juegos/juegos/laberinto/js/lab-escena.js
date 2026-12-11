/**
 * lab-escena.js — tablero del laberinto con Phaser 4: SOLO dibuja y anima. No conoce reglas, tiempos ni teclas.
 *
 * API (global `LabEscena`): crear(contenedor, { mapa, mundo, acento, reducido }) -> Promise<Vista>
 *   Vista: pintar(partida)            refleja el estado de la partida; se llama en cada cuadro
 *          explosion/impacto/choque({ x, y })  efectos puntuales, en unidades de LabMapas
 *          cambiarMundo(mundo)        repinta el tablero y la nave con el aspecto de otro mundo
 *          aligerar()                 quita luces y baja la resolución (equipos sin tarjeta gráfica)
 *          enPantalla({ x, y })       punto del tablero en px de pantalla
 *          naveEnPantalla()           centro de la nave y ancho de un carril, en px de pantalla (para pruebas)
 *          renderer, mundo, ligero, reducido, destruir()
 */
(function (raiz) {
    'use strict';

    var ANGULOS = { derecha: 0, abajo: 90, izquierda: 180, arriba: -90 };
    var VUELO = 0.5;            // altura a la que flotan nave, ovnis y láser (0 suelo, 1 tapa del muro)
    var ESCALA_LIGERA = 0.55;
    var CARRIL_MINIMO = 46;     // px de pantalla: si el tablero entero dejara carriles menores, la cámara se acerca y sigue a la nave
    // Capas de abajo arriba. Los muros tapan lo que hay en el suelo (portales y sombras); las figuras quedan siempre a la vista.
    var P = { suelo: 0, portal: 1, sombra: 2, muros: 3, penumbra: 4, halo: 5, luz: 6, aviso: 7, ovni: 8, laser: 9, estela: 10, nave: 11, escudo: 12, efecto: 13, flecha: 14 };

    function crear(contenedor, op) {
        var A = raiz.LabArte, M = raiz.LabMapas, U = A.U, W = A.ANCHO, H = A.ALTO, reducido = !!op.reducido;

        return new Promise(function (resolver, rechazar) {
            var juego = new raiz.Phaser.Game({
                type: raiz.Phaser.AUTO, parent: contenedor, width: W, height: H, transparent: true, banner: false,
                // La entrada la lleva la página y el sonido, Howler.
                input: { keyboard: false, mouse: false, touch: false, gamepad: false }, audio: { noAudio: true },
                scale: { mode: raiz.Phaser.Scale.FIT, autoCenter: raiz.Phaser.Scale.CENTER_BOTH },
                scene: { create: function () { try { resolver(montar(this, juego)); } catch (e) { rechazar(e); } } }
            });
        });

        function montar(s, juego) {
            var SUMA = raiz.Phaser.BlendModes.ADD, ovnis = [], luces = [];
            function tex(clave, lienzo) { if (s.textures.exists(clave)) { s.textures.remove(clave); } s.textures.addCanvas(clave, lienzo); }
            function enPantalla(pos, t) { return A.proyectar(pos.x * U, pos.y * U, t); }
            function luz(clave, escala, alfa, prof) {
                var l = s.add.image(0, 0, clave).setBlendMode(SUMA).setScale(escala).setAlpha(alfa).setDepth(prof);
                luces.push(l);
                return l;
            }

            tex('ovni', A.ovni()); tex('laser', A.laser()); tex('escudo', A.escudo());
            tex('portal', A.portal('#7a5cff')); tex('portal-destino', A.portal('#ffb52e')); tex('portal-aviso', A.portal('#ff3b62'));
            tex('luz-calida', A.resplandor('255,214,150')); tex('luz-azul', A.resplandor('90,200,255'));
            tex('luz-oro', A.resplandor('255,180,50')); tex('luz-roja', A.resplandor('255,60,90')); tex('penumbra', A.penumbra());

            var capas = [];
            /** Pone (o cambia) las dos capas del tablero: suelo y muros. */
            function ponerTablero(mundo) {
                var nuevo = A.tablero(op.mapa, mundo), viejas = capas, sello = Date.now();
                capas = ['suelo', 'muros'].map(function (n) {
                    s.textures.addCanvas(n + sello, nuevo[n]);
                    return s.add.image(0, 0, n + sello).setOrigin(0).setDepth(P[n]);
                });
                viejas.forEach(function (v) { var clave = v.texture.key; v.destroy(); s.textures.remove(clave); });
            }
            ponerTablero(op.mundo);
            var penumbra = s.add.image(0, 0, 'penumbra').setDisplaySize(W * 2, H * 2).setDepth(P.penumbra);

            // Portales: cada uno llena el suelo de su esquina; el de destino cambia de color y su luz late.
            var portales = M.ESQUINAS.map(function (e) {
                var q = enPantalla({ x: M.centro(e[1]), y: M.centro(e[0]) }, 0);
                return { casilla: e, img: s.add.image(q.x, q.y, 'portal').setDepth(P.portal) };
            });
            var halo = luz('luz-oro', 1, 0.9, P.halo), destino = null;
            if (!reducido) { s.tweens.add({ targets: halo, scale: 1.35, alpha: 0.5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }

            function figura(clave, tam, prof) {
                var sombra = s.add.image(0, 0, clave).setDisplaySize(tam, tam).setTint(0).setAlpha(0.4).setDepth(P.sombra);
                // En Phaser 4 el tinte plano (silueta negra) es un modo aparte.
                if (raiz.Phaser.TintModes) { sombra.setTintMode(raiz.Phaser.TintModes.FILL); }
                return { sombra: sombra, img: s.add.image(0, 0, clave).setDisplaySize(tam, tam).setDepth(prof) };
            }
            function colocar(o, pos, bote) {
                var arriba = enPantalla(pos, VUELO), suelo = enPantalla(pos, 0);
                o.img.setPosition(arriba.x, arriba.y + (bote || 0));
                if (o.luz) { o.luz.setPosition(arriba.x, arriba.y); }
                o.sombra.setPosition(suelo.x + 12, suelo.y + 14);
            }

            /** Textura de la nave del mundo; se pinta la primera vez que hace falta. */
            function texNave(mundo) { var clave = 'nave-' + mundo; if (!s.textures.exists(clave)) { tex(clave, raiz.LabNaves.crear(mundo, op.acento)); } return clave; }
            var nave = figura(texNave(op.mundo), U * 0.98, P.nave);
            nave.luz = luz('luz-calida', 1.9, 0.26, P.luz);
            nave.angulo = 0;
            var escudo = s.add.image(0, 0, 'escudo').setDisplaySize(U * 1.2, U * 1.2).setDepth(P.escudo).setVisible(false);
            var rayo = s.add.image(0, 0, 'laser').setOrigin(0.9, 0.5).setDepth(P.laser).setVisible(false);
            var luzRayo = luz('luz-roja', 0.7, 0.7, P.laser).setVisible(false);

            var marcha = false, radianes = 0;
            /** Estela de los motores: las partículas se quedan atrás, en el sitio donde salieron. */
            var estela = s.add.particles(0, 0, 'luz-azul', {
                x: { onEmit: function () { return nave.img.x - Math.cos(radianes) * U * 0.4; } },
                y: { onEmit: function () { return nave.img.y - Math.sin(radianes) * U * 0.4; } },
                angle: { onEmit: function () { return nave.angulo + 180 + (Math.random() - 0.5) * 24; } },
                speed: { onEmit: function () { return marcha ? 140 : 70; } },
                lifespan: 300, frequency: 18, scale: { start: 0.17, end: 0 }, alpha: { start: 0.85, end: 0 }, blendMode: 'ADD'
            }).setDepth(P.estela);
            if (reducido) { estela.stop(); }

            function chispas(clave, cfg) {
                return s.add.particles(0, 0, clave, Object.assign({ emitting: false, blendMode: 'ADD', angle: { min: 0, max: 360 } }, cfg)).setDepth(P.efecto);
            }
            var fuego = chispas('luz-oro', { speed: { min: 40, max: 330 }, lifespan: { min: 260, max: 700 }, scale: { start: 0.42, end: 0 } });
            var brasas = chispas('luz-roja', { speed: { min: 90, max: 420 }, lifespan: { min: 350, max: 900 }, scale: { start: 0.16, end: 0 } });
            var destellos = chispas('luz-azul', { speed: { min: 60, max: 240 }, lifespan: 320, scale: { start: 0.16, end: 0 } });

            function fogonazo(clave, q, hasta, ms) {
                var f = s.add.image(q.x, q.y, clave).setBlendMode(SUMA).setDepth(P.efecto).setScale(0.3);
                s.tweens.add({ targets: f, scale: hasta, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: function () { f.destroy(); } });
            }
            function sacudir(ms, fuerza) { if (!reducido) { s.cameras.main.shake(ms, fuerza); } }

            function crearOvni(i) {
                var o = figura('ovni', U * 1.02, P.ovni);
                o.luz = luz('luz-roja', 0.8, 0.5, P.luz);
                o.portal = s.add.image(0, 0, 'portal-aviso').setDepth(P.aviso).setVisible(false);
                o.fase = i * 1.7;
                return o;
            }

            /* Cámara: en pantallas anchas se ve el tablero entero; en el móvil, la parte que rodea a la nave, y una flecha dorada
               señala el portal de destino cuando queda fuera de la vista. */
            var camara = s.cameras.main, ancho = W, alto = H;
            var flecha = s.add.triangle(0, 0, 0, 0, 0, 56, 48, 28, 0xffc23d).setStrokeStyle(5, 0x3a2500).setDepth(P.flecha).setVisible(false);
            function encuadrar() {
                var cw = contenedor.clientWidth, ch = contenedor.clientHeight, k = vista.ligero ? ESCALA_LIGERA : 1;
                if (!cw || !ch) { return; }
                ancho = Math.min(W, Math.round(cw / CARRIL_MINIMO * U));
                // Sin acercar se respeta la proporción del tablero (el contenedor puede variar un px por redondeo).
                alto = ancho === W ? H : Math.min(H, Math.round(ancho * ch / cw));
                juego.scale.setGameSize(Math.round(ancho * k), Math.round(alto * k));
                camara.setSize(Math.round(ancho * k), Math.round(alto * k)).setOrigin(0, 0).setZoom(k);
                seguir(1);
            }
            function seguir(suavidad) {
                var x = Math.max(0, Math.min(W - ancho, nave.img.x - ancho / 2)), y = Math.max(0, Math.min(H - alto, nave.img.y - alto / 2));
                camara.setScroll(camara.scrollX + (x - camara.scrollX) * suavidad, camara.scrollY + (y - camara.scrollY) * suavidad);
                var dx = halo.x - camara.scrollX, dy = halo.y - camara.scrollY, borde = 48;
                flecha.setVisible(!!destino && (dx < 0 || dy < 0 || dx > ancho || dy > alto));
                if (flecha.visible) {
                    flecha.setPosition(camara.scrollX + Math.max(borde, Math.min(ancho - borde, dx)), camara.scrollY + Math.max(borde, Math.min(alto - borde, dy)));
                    flecha.setRotation(Math.atan2(halo.y - flecha.y, halo.x - flecha.x));
                }
            }

            var vista = {
                renderer: juego.renderer && juego.renderer.type === raiz.Phaser.WEBGL ? 'webgl' : 'canvas',
                mundo: op.mundo, ligero: false, reducido: reducido,

                pintar: function (partida) {
                    var t = s.time.now, pos = partida.posicion(partida.nave), meta = ANGULOS[partida.nave.dir];
                    // Nave: gira hacia su rumbo por el lado corto.
                    var giro = ((meta - nave.angulo) % 360 + 540) % 360 - 180;
                    nave.angulo += reducido ? giro : giro * 0.35;
                    radianes = nave.angulo * Math.PI / 180;
                    marcha = partida.nave.k < 1;
                    colocar(nave, pos, 0);
                    nave.img.setAngle(nave.angulo); nave.sombra.setAngle(nave.angulo);
                    penumbra.setPosition(nave.img.x, nave.img.y);
                    escudo.setPosition(nave.img.x, nave.img.y).setVisible(partida.protegida).setAlpha(reducido ? 0.8 : 0.65 + Math.sin(t / 90) * 0.3);

                    partida.ovnis.forEach(function (o, i) {
                        var f = ovnis[i] || (ovnis[i] = crearOvni(i)), vivo = o.estado === 'vivo', aviso = o.estado === 'aviso';
                        f.img.setVisible(vivo || aviso); f.sombra.setVisible(vivo); f.luz.setVisible(vivo && !vista.ligero); f.portal.setVisible(aviso);
                        if (!vivo && !aviso) { return; }
                        colocar(f, partida.posicion(o), reducido ? 0 : Math.sin(t / 260 + f.fase) * 4);
                        var k = aviso ? 1 - Math.max(0, o.espera) / raiz.LabPartida.REGLAS.OVNI_AVISO_MS : 1;
                        f.img.setAlpha(aviso ? 0.2 + k * 0.5 : 1).setDisplaySize(U * 1.02 * (0.4 + 0.6 * k), U * 1.02 * (0.4 + 0.6 * k));
                        if (aviso) { f.portal.setPosition(f.img.x, f.img.y).setDisplaySize(U * 1.3, U * 1.3).setAngle(reducido ? 0 : t / 2); }
                    });

                    var l = partida.laser;
                    rayo.setVisible(!!l); luzRayo.setVisible(!!l && !vista.ligero);
                    if (l) {
                        var q = enPantalla(l, VUELO);
                        rayo.setPosition(q.x, q.y).setAngle(ANGULOS[l.dir]); luzRayo.setPosition(q.x, q.y);
                    }

                    if (destino !== partida.destino) {
                        destino = partida.destino;
                        portales.forEach(function (x) {
                            var si = x.casilla === destino, lado = U * 1.6;   // cubre la casilla hasta los rincones
                            x.img.setTexture(si ? 'portal-destino' : 'portal').setDisplaySize(lado, lado);
                            if (si) { halo.setPosition(x.img.x, x.img.y); }
                        });
                    }
                    seguir(reducido ? 1 : 0.12);
                    if (!reducido) { portales.forEach(function (x) { x.img.setAngle(t / (x.casilla === destino ? 9 : 18)); }); }
                },

                explosion: function (pos) {
                    var q = enPantalla(pos, VUELO);
                    fogonazo('luz-oro', q, 2.6, 420);
                    if (reducido) { return; }
                    fogonazo('escudo', q, 2.2, 520);
                    fuego.emitParticleAt(q.x, q.y, vista.ligero ? 10 : 26);
                    brasas.emitParticleAt(q.x, q.y, vista.ligero ? 8 : 30);
                    sacudir(180, 0.006);
                },
                impacto: function (pos) { var q = enPantalla(pos, VUELO); fogonazo('luz-azul', q, 0.8, 200); if (!reducido) { destellos.emitParticleAt(q.x, q.y, 9); } },
                choque: function (pos) {
                    var q = enPantalla(pos, VUELO);
                    fogonazo('luz-roja', q, 2.4, 450);
                    if (!reducido) { brasas.emitParticleAt(q.x, q.y, 16); }
                    sacudir(260, 0.01);
                },

                cambiarMundo: function (mundo) {
                    if (mundo === vista.mundo || !A.MUNDOS[mundo]) { return; }
                    vista.mundo = mundo;
                    ponerTablero(mundo);
                    nave.img.setTexture(texNave(mundo)); nave.sombra.setTexture(texNave(mundo));
                    ajustarPenumbra();
                },
                aligerar: function () {
                    if (vista.ligero) { return; }
                    vista.ligero = true;
                    luces.forEach(function (l) { if (l !== halo) { l.setVisible(false); } });
                    penumbra.setVisible(false); estela.stop();
                    encuadrar();
                },
                enPantalla: function (pos) {
                    var r = juego.canvas.getBoundingClientRect(), k = r.width / ancho, q = enPantalla(pos, VUELO);
                    return { x: r.left + (q.x - camara.scrollX) * k, y: r.top + (q.y - camara.scrollY) * k };
                },
                naveEnPantalla: function () {
                    var r = juego.canvas.getBoundingClientRect(), k = r.width / ancho;
                    return { x: r.left + (nave.img.x - camara.scrollX) * k, y: r.top + (nave.img.y - camara.scrollY) * k, carril: U * k };
                },
                destruir: function () { if (observador) { observador.disconnect(); } juego.destroy(true); }
            };
            /** Cada mundo tiene su fuerza de penumbra: el espacio es oscuro; la pradera, luminosa. */
            function ajustarPenumbra() { penumbra.setAlpha((A.MUNDOS[vista.mundo] || A.MUNDOS.espacio).sombra); }
            ajustarPenumbra();
            encuadrar();
            var observador = raiz.ResizeObserver ? new raiz.ResizeObserver(encuadrar) : null;   // giro del móvil, cambio de ventana
            if (observador) { observador.observe(contenedor); }
            return vista;
        }
    }

    raiz.LabEscena = { crear: crear };
}(window));
