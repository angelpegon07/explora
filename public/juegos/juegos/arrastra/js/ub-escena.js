/**
 * ub-escena.js — escena de Phaser 4 de «Ubica los puntos»: el mapa clavado en el tablero del mundo y las etiquetas colgadas de
 * listones, que se arrastran (ratón o dedo) hasta su punto.
 *
 * Disposición (escala sola con Scale.FIT):
 *   horizontal 1600 × 900: tablero a la izquierda y, a la derecha, 4 listones con 2 etiquetas cada uno;
 *   vertical    900 × 1400 (pantallas más altas que anchas): tablero arriba y 3 listones de 3 debajo.
 * El mapa vive en su propia zona del mundo (x ≥ MUNDO_MAPA) y lo enseña una cámara recortada al hueco del marco, que se dibuja
 * DEBAJO de la cámara principal: el marco (con el hueco transparente) y las etiquetas quedan siempre encima del mapa.
 * Las coordenadas de los puntos son las de data.js: de 0 a 1 sobre el mapa.
 *
 * Reglas: las decide quien crea la vista. Al soltar dentro del hueco se llama a `alSoltar(id, x, y)` (x, y del mapa, de 0 a 1),
 * que devuelve { ok, punto } (punto: el más cercano, o null); si acierta, la etiqueta vuela y se clava en su punto; si no, el
 * punto cercano tiembla y la etiqueta vuelve a su listón.
 *
 * Efectos (ninguno se mueve con movimiento reducido): destello al clavar, temblor al fallar y, al completar, balanceo de las
 * etiquetas clavadas y confeti con los colores del tablero. `ultimoEfecto` dice cuál fue el último. En modo ligero (equipos
 * lentos) no hay sombras, chispas ni balanceo, y el confeti es más escaso.
 *
 * API (global `UbEscena`): crear(contenedor, op) -> Promise<Vista>
 *   op: { mundo, mapa (lienzo o imagen ya reducida), puntos [{ id, nombre, x, y }], etiquetas [id] (orden en los listones),
 *         vertical, reducido, alSoltar(id, x, y) -> { ok, punto } }
 *   Vista: clavar(id) · devolver(id) · bloquear() · cambiarMundo(m) · puntoEnPantalla(id) · etiquetaEnPantalla(id)
 *          zoom(f)        multiplica el zoom por f (entre 1× y 4×, hacia el centro de lo que se ve) · zoomActual
 *          mover(dx, dy)  desplaza lo que se ve dx, dy px de la escena (el mapa nunca deja hueco vacío dentro del marco)
 *          celebrar() · aligerar() · ultimoEfecto · confeti · balanceos · ligero · animaciones() · sombrasVisibles() · claveMarco()
 *          alClavar(id, punto) y alFallar(id, punto): avisos que pone el juego (punto en px de la página)
 *          huecoEnPantalla() {left, top, right, bottom} · mapaEnPantalla(x, y) · resolucionClavada(id)
 *          layout { W, H, marco, hueco, zona, menu, grosor } · mundo · reducido · lista · bloqueada · destruir()
 *   Además: rueda del ratón (acerca hacia el puntero), pellizco con dos dedos y arrastre del mapa vacío.
 * Necesita UbTableros.
 */
(function (raiz) {
    'use strict';

    var MUNDO_MAPA = 10000;           // x donde vive el mapa (lejos de lo que ve la cámara principal)
    var RES = 2;                      // resolución de las texturas de etiquetas y listones (nítidas en pantallas densas)
    var CLAVADA = 0.55;               // tamaño de la etiqueta clavada en el mapa respecto a la del listón
    var ZOOM = { min: 1, max: 4 };
    var P = { marco: 10, liston: 20, hilo: 21, sombra: 25, etiqueta: 30, alzada: 1000, efecto: 1100 };
    var SOMBRA = { dx: 3, dy: 5, a: 0.3 };
    function color(hex) { return parseInt(String(hex).replace('#', ''), 16); }

    /** Medidas de la escena según la orientación y la proporción del mapa (ancho / alto). */
    function medir(vertical, aspecto) {
        var T = raiz.UbTableros, W, H, marco, t;
        if (!vertical) {
            W = 1600; H = 900;
            var al = 860; t = Math.round(al * T.GROSOR);
            var huecoAl = al - 2 * t, huecoAn = Math.round(huecoAl * aspecto);
            marco = { x: 30, y: 20, w: huecoAn + 2 * t, h: al };
        } else {
            W = 900; H = 1400;
            var an = 860; t = Math.round(an * T.GROSOR);
            var hAn = an - 2 * t, hAl = Math.round(hAn / aspecto);
            marco = { x: 20, y: 20, w: an, h: hAl + 2 * t };
        }
        var hueco = { x: marco.x + t, y: marco.y + t, w: marco.w - 2 * t, h: marco.h - 2 * t };
        // Zona de las etiquetas, con una franja abajo reservada al menú («Reiniciar» y «Salir», botones de la página).
        var MENU = vertical ? 100 : 90;
        var zona = vertical
            ? { x: 20, y: marco.y + marco.h + 24, w: 860, h: H - (marco.y + marco.h + 24) - 20 - MENU, cols: 3 }
            : { x: marco.x + marco.w + 40, y: 20, w: W - (marco.x + marco.w + 40) - 30, h: 860 - MENU, cols: 2 };
        var menu = { x: zona.x, y: zona.y + zona.h, w: zona.w, h: MENU };
        return { W: W, H: H, marco: marco, hueco: hueco, zona: zona, menu: menu, grosor: t, vertical: !!vertical };
    }

    function crear(contenedor, op) {
        var T = raiz.UbTableros, aspecto = (op.mapa.width || op.mapa.naturalWidth) / (op.mapa.height || op.mapa.naturalHeight);
        var L = medir(op.vertical, aspecto), reducido = !!op.reducido;
        return new Promise(function (resolver, rechazar) {
            var juego = new raiz.Phaser.Game({
                type: raiz.Phaser.AUTO, parent: contenedor, width: L.W, height: L.H, transparent: true, banner: false,
                input: { keyboard: false, gamepad: false }, audio: { noAudio: true },
                scale: { mode: raiz.Phaser.Scale.FIT, autoCenter: raiz.Phaser.Scale.CENTER_BOTH },
                scene: { create: function () { try { resolver(montar(this, juego)); } catch (e) { rechazar(e); } } }
            });
        });

        function montar(s, juego) {
            var Ph = raiz.Phaser, etiquetas = {}, puntos = {}, listones = [], mundo = op.mundo;
            function tex(clave, lienzo) { if (s.textures.exists(clave)) { s.textures.remove(clave); } s.textures.addCanvas(clave, lienzo); }

            // Texturas de los efectos: luz redonda (chispas), aro (clavar) y papelito (confeti); se tiñen con la paleta del mundo.
            tex('luz', (function () { var c = raiz.document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }()));
            tex('aro', (function () { var c = raiz.document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.shadowColor = 'rgba(255,255,255,.8)'; g.shadowBlur = 10; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); return c; }()));
            tex('papel', (function () { var c = raiz.document.createElement('canvas'); c.width = 14; c.height = 8; c.getContext('2d').fillStyle = '#fff'; c.getContext('2d').fillRect(0, 0, 14, 8); return c; }()));

            /* --------------------------- El mapa, con su cámara recortada al hueco del marco --------------------------- */
            tex('mapa', op.mapa);
            s.add.image(MUNDO_MAPA, 0, 'mapa').setOrigin(0).setDisplaySize(L.hueco.w, L.hueco.h);
            var camMapa = s.cameras.add(L.hueco.x, L.hueco.y, L.hueco.w, L.hueco.h);
            // Estado propio de la vista del mapa (centro en coordenadas del mundo del mapa y zoom): las cuentas no dependen de
            // worldView, que Phaser solo actualiza al dibujar el siguiente fotograma.
            var cam = { cx: MUNDO_MAPA + L.hueco.w / 2, cy: L.hueco.h / 2, z: 1 };
            function aplicarCamara() {
                var mw = L.hueco.w / cam.z / 2, mh = L.hueco.h / cam.z / 2;
                cam.cx = Math.min(Math.max(cam.cx, MUNDO_MAPA + mw), MUNDO_MAPA + L.hueco.w - mw);
                cam.cy = Math.min(Math.max(cam.cy, mh), L.hueco.h - mh);
                camMapa.setZoom(cam.z).centerOn(cam.cx, cam.cy);
            }
            aplicarCamara();
            // La cámara del mapa se dibuja primero (debajo): el marco y las etiquetas de la principal quedan encima.
            var lista = s.cameras.cameras;
            lista.splice(lista.indexOf(camMapa), 1); lista.unshift(camMapa);

            /** Punto del mapa (0..1) -> coordenadas del mundo del mapa. */
            function mundoDe(x, y) { return { x: MUNDO_MAPA + x * L.hueco.w, y: y * L.hueco.h }; }
            /** Mundo del mapa -> coordenadas de la escena (lo que ve la pantalla a través de la cámara del mapa). */
            function escenaDe(w) {
                return { x: L.hueco.x + L.hueco.w / 2 + (w.x - cam.cx) * cam.z, y: L.hueco.y + L.hueco.h / 2 + (w.y - cam.cy) * cam.z };
            }
            /** Coordenadas de la escena -> mundo del mapa (sin comprobar si caen dentro del hueco). */
            function mundoEn(x, y) {
                return { x: cam.cx + (x - L.hueco.x - L.hueco.w / 2) / cam.z, y: cam.cy + (y - L.hueco.y - L.hueco.h / 2) / cam.z };
            }
            function dentroHueco(x, y) { return x >= L.hueco.x && y >= L.hueco.y && x <= L.hueco.x + L.hueco.w && y <= L.hueco.y + L.hueco.h; }
            /** Coordenadas de la escena -> punto del mapa (0..1), o null si caen fuera del hueco. */
            function mapaDe(x, y) {
                if (!dentroHueco(x, y)) { return null; }
                var w = mundoEn(x, y);
                return { x: (w.x - MUNDO_MAPA) / L.hueco.w, y: w.y / L.hueco.h };
            }

            /* --------------------------- Puntos del mapa --------------------------- */
            op.puntos.forEach(function (q) {
                var w = mundoDe(q.x, q.y), g = s.add.graphics({ x: w.x, y: w.y });
                pintarPunto(g);
                puntos[q.id] = { q: q, g: g };
            });
            function pintarPunto(g) {
                var pal = T.paleta(mundo);
                g.clear();
                g.fillStyle(0x000000, 0.35); g.fillCircle(1.5, 2.5, 12);
                g.fillStyle(0xffffff, 1); g.fillCircle(0, 0, 12);
                g.fillStyle(Ph.Display.Color.HexStringToColor(pal.acento).color, 1); g.fillCircle(0, 0, 8);
                g.fillStyle(0xffffff, 0.8); g.fillCircle(-2.5, -2.5, 2.5);
            }

            /* --------------------------- Marco y listones (cámara principal) --------------------------- */
            var marco = null;
            var filas = Math.ceil(op.etiquetas.length / L.zona.cols), altoFila = L.zona.h / Math.max(filas, 1);
            function pintarTablero() {
                tex('marco-' + mundo, T.marco(mundo, L.marco.w, L.marco.h, 1));
                if (marco) { marco.setTexture('marco-' + mundo); } else { marco = s.add.image(L.marco.x, L.marco.y, 'marco-' + mundo).setOrigin(0).setDepth(P.marco); }
                tex('liston-' + mundo, T.liston(mundo, L.zona.w, 30, RES));
                listones.forEach(function (l) { l.setTexture('liston-' + mundo).setDisplaySize(L.zona.w, 30); });
                camMapa.setBackgroundColor(T.paleta(mundo).fondo);
                Object.keys(puntos).forEach(function (id) { pintarPunto(puntos[id].g); });
            }
            pintarTablero();
            for (var f = 0; f < filas; f++) {
                listones.push(s.add.image(L.zona.x, L.zona.y + f * altoFila + 6, 'liston-' + mundo).setOrigin(0).setDisplaySize(L.zona.w, 30).setDepth(P.liston));
            }

            /* --------------------------- Etiquetas colgadas --------------------------- */
            var hilos = s.add.graphics().setDepth(P.hilo);
            function casa(i) {
                var f = Math.floor(i / L.zona.cols), c = i % L.zona.cols;
                return { x: L.zona.x + (c + 0.5) * L.zona.w / L.zona.cols, y: L.zona.y + f * altoFila + 6 + 30 + 18, arriba: L.zona.y + f * altoFila + 6 + 22 };
            }
            function texEtiqueta(id) {
                var q = puntos[id].q, e = T.etiqueta(mundo, q.nombre, RES);
                tex('etiqueta-' + id, e.lienzo);
                return e;
            }
            op.etiquetas.forEach(function (id, i) {
                var e = texEtiqueta(id), h = casa(i);
                var origen = e.agujero.y / e.alto;
                var sombra = s.add.image(h.x + SOMBRA.dx, h.y + SOMBRA.dy, 'etiqueta-' + id).setScale(1 / RES).setOrigin(0.5, origen).setDepth(P.sombra).setTint(0).setAlpha(SOMBRA.a);
                if (Ph.TintModes) { sombra.setTintMode(Ph.TintModes.FILL); }
                var img = s.add.image(h.x, h.y, 'etiqueta-' + id).setScale(1 / RES).setOrigin(0.5, origen).setDepth(P.etiqueta + i);
                img.setInteractive({ draggable: true });   // el cursor lo pone la hoja ub-cursores.css (clases de abajo)
                etiquetas[id] = { id: id, img: img, sombra: sombra, casa: h, i: i, estado: 'casa', medidas: e };
            });
            function pintarHilos() {
                hilos.clear();
                hilos.lineStyle(2, 0x2a1d10, 0.8);
                Object.keys(etiquetas).forEach(function (id) {
                    var o = etiquetas[id];
                    if (o.estado !== 'casa') { return; }
                    hilos.lineBetween(o.casa.x, o.casa.arriba, o.img.x, o.img.y);
                });
            }
            pintarHilos();
            /** Cada fotograma: las sombras siguen a su etiqueta y los hilos a las que cuelgan (también durante los vuelos). */
            s.events.on('update', function () {
                Object.keys(etiquetas).forEach(function (id) {
                    var o = etiquetas[id];
                    if (!o.sombra) { return; }
                    if (!o.img.active) { o.sombra.destroy(); o.sombra = null; return; }
                    var alzada = o.estado === 'mano' ? 2 : 1;
                    o.sombra.setPosition(o.img.x + SOMBRA.dx * alzada, o.img.y + SOMBRA.dy * alzada).setScale(o.img.scale).setAngle(o.img.angle)
                        .setDepth(o.img.depth - 0.5).setVisible(!vista.ligero);
                });
                pintarHilos();
            });

            /* --------------------------- Arrastre --------------------------- */
            // Clases para los cursores (ub-cursores.css): .ub-sobre al pasar por una etiqueta y .ub-arrastrando mientras se arrastra
            // una etiqueta o el mapa. Phaser no toca el cursor (las etiquetas no usan useHandCursor).
            var caja = contenedor.classList;
            s.input.on('gameobjectover', function () { caja.add('ub-sobre'); });
            s.input.on('gameobjectout', function () { caja.remove('ub-sobre'); });
            function buscar(img) { for (var id in etiquetas) { if (etiquetas[id].img === img) { return etiquetas[id]; } } return null; }
            var alzadas = 0;
            s.input.on('dragstart', function (puntero, img) {
                var o = buscar(img); if (!o || o.estado === 'clavada') { return; }
                o.estado = 'mano';
                caja.add('ub-arrastrando');
                alzadas++;
                img.setDepth(P.alzada + alzadas);
                s.tweens.killTweensOf(img);
                if (!reducido) { s.tweens.add({ targets: img, scale: 1.08 / RES, angle: 0, duration: 120, ease: 'Quad.easeOut' }); }
                pintarHilos();
            });
            s.input.on('drag', function (puntero, img, x, y) {
                var o = buscar(img); if (!o || o.estado !== 'mano') { return; }
                img.setPosition(x, y);
            });
            s.input.on('dragend', function (puntero, img) {
                caja.remove('ub-arrastrando');
                var o = buscar(img); if (!o || o.estado !== 'mano') { return; }
                var m = vista.bloqueada ? null : mapaDe(puntero.x, puntero.y);
                var r = m ? op.alSoltar(o.id, m.x, m.y) : null;
                if (r && r.ok) { clavar(o.id); return; }
                if (r && r.punto && puntos[r.punto.id]) { temblor(r.punto.id, o.id); }
                devolver(o.id);
            });

            function mover(img, a, ms, ease, alAcabar) {
                if (reducido) { img.setPosition(a.x, a.y).setScale(a.scale).setAngle(a.angle || 0); if (alAcabar) { alAcabar(); } return; }
                s.tweens.add({ targets: img, x: a.x, y: a.y, scale: a.scale, angle: a.angle || 0, duration: ms, ease: ease, onUpdate: pintarHilos, onComplete: function () { if (alAcabar) { alAcabar(); } } });
            }
            /** Vuelve la etiqueta a su listón (fallo o suelta fuera del mapa). */
            function devolver(id) {
                var o = etiquetas[id]; if (!o || o.estado === 'clavada') { return; }
                o.estado = 'volviendo';
                mover(o.img, { x: o.casa.x, y: o.casa.y, scale: 1 / RES }, 380, 'Back.easeOut', function () {
                    o.estado = 'casa'; o.img.setDepth(P.etiqueta + o.i); pintarHilos();
                });
            }
            /** Vuela hasta su punto y se queda clavada en el mapa (se mueve con él al hacer zoom). */
            function clavar(id) {
                var o = etiquetas[id], pq = puntos[id]; if (!o || o.estado === 'clavada') { return; }
                o.estado = 'clavada';
                o.img.disableInteractive();
                pintarHilos();
                var destino = escenaDe(mundoDe(pq.q.x, pq.q.y));
                mover(o.img, { x: destino.x, y: destino.y, scale: CLAVADA * Math.sqrt(cam.z) / RES }, 220, 'Cubic.easeOut', function () {
                    o.img.destroy();
                    var w = mundoDe(pq.q.x, pq.q.y);
                    o.clavada = s.add.image(w.x, w.y, 'etiqueta-' + id).setDepth(5);
                    o.resClavada = 0;
                    nitidez(o);
                    pq.g.setDepth(6);   // la chincheta del punto queda encima del agujero de la etiqueta
                    destello(id);
                    if (vista.alClavar) { vista.alClavar(id, aPantalla(destino.x, destino.y)); }
                });
            }

            /**
             * Etiqueta clavada: su texto se vuelve a pintar con más resolución al acercar (y menos al alejar), para que no se
             * vea borroso a 4×. Resolución = px de textura por px de la escena a zoom 1; se redondea a medios para no repintar
             * con cada paso de la rueda.
             */
            function nitidez(o) {
                if (!o.clavada) { return; }
                var res = Math.min(6, Math.max(1, Math.ceil(CLAVADA * Math.sqrt(cam.z) * RES * 2) / 2));
                if (res === o.resClavada) { tamanos(); return; }
                var e = raiz.UbTableros.etiqueta(mundo, puntos[o.id].q.nombre, res);
                tex('clavada-' + o.id, e.lienzo);
                o.clavada.setTexture('clavada-' + o.id).setOrigin(0.5, e.agujero.y / e.alto);
                o.resClavada = res;
                tamanos();
            }
            /**
             * Tamaño en pantalla al hacer zoom: los puntos no cambian (escala 1/zoom en el mundo del mapa) y las etiquetas
             * clavadas crecen con la raíz del zoom, para que se lean mejor sin tapar el mapa.
             */
            function tamanos() {
                Object.keys(puntos).forEach(function (id) { puntos[id].g.setScale(1 / cam.z); });
                Object.keys(etiquetas).forEach(function (id) {
                    var o = etiquetas[id];
                    if (o.clavada && o.resClavada) { o.clavada.setScale(CLAVADA * Math.sqrt(cam.z) / cam.z / o.resClavada); }
                });
            }
            var temporizadorNitidez = 0;
            function nitidezLuego() {
                raiz.clearTimeout(temporizadorNitidez);
                temporizadorNitidez = raiz.setTimeout(function () { Object.keys(etiquetas).forEach(function (id) { nitidez(etiquetas[id]); }); }, 120);
            }

            /* --------------------------- Zoom y desplazamiento --------------------------- */
            /** Cambia el zoom manteniendo quieto el punto (fx, fy) de la escena (por defecto, el centro del hueco). */
            function zoomEn(f, fx, fy) {
                var z = Math.min(ZOOM.max, Math.max(ZOOM.min, cam.z * f));
                if (fx === undefined) { fx = L.hueco.x + L.hueco.w / 2; fy = L.hueco.y + L.hueco.h / 2; }
                var w = mundoEn(fx, fy);
                cam.z = z;
                cam.cx = w.x - (fx - L.hueco.x - L.hueco.w / 2) / z;
                cam.cy = w.y - (fy - L.hueco.y - L.hueco.h / 2) / z;
                aplicarCamara();
                vista.zoomActual = cam.z;
                tamanos();
                nitidezLuego();
            }
            function desplazar(dx, dy) { cam.cx += dx / cam.z; cam.cy += dy / cam.z; aplicarCamara(); }

            s.input.addPointer(1);   // dos dedos a la vez (pellizco)
            s.input.on('wheel', function (puntero, sobre, dx, dy) {
                if (!dentroHueco(puntero.x, puntero.y)) { return; }
                zoomEn(Math.pow(1.0015, -dy), puntero.x, puntero.y);
            });
            // Arrastrar el mapa vacío lo desplaza; con dos dedos, pellizco (zoom hacia el punto medio).
            var arrastreMapa = null, pellizco = null;
            s.input.on('pointerdown', function (puntero, sobre) {
                var dedos = [s.input.pointer1, s.input.pointer2].filter(function (p) { return p && p.isDown && dentroHueco(p.x, p.y); });
                if (dedos.length === 2) {
                    arrastreMapa = null;
                    pellizco = { d: Math.hypot(dedos[0].x - dedos[1].x, dedos[0].y - dedos[1].y) };
                    return;
                }
                if (sobre.length || !dentroHueco(puntero.x, puntero.y)) { return; }
                arrastreMapa = { id: puntero.id, x: puntero.x, y: puntero.y };
                caja.add('ub-arrastrando');
            });
            s.input.on('pointermove', function (puntero) {
                if (pellizco) {
                    var a = s.input.pointer1, b = s.input.pointer2;
                    if (!a.isDown || !b.isDown) { return; }
                    var d = Math.hypot(a.x - b.x, a.y - b.y);
                    if (d > 0 && pellizco.d > 0) { zoomEn(d / pellizco.d, (a.x + b.x) / 2, (a.y + b.y) / 2); }
                    pellizco.d = d;
                    return;
                }
                if (!arrastreMapa || puntero.id !== arrastreMapa.id || !puntero.isDown) { return; }
                desplazar(arrastreMapa.x - puntero.x, arrastreMapa.y - puntero.y);
                arrastreMapa.x = puntero.x; arrastreMapa.y = puntero.y;
            });
            function soltarMapa() {
                if (pellizco && !(s.input.pointer1.isDown && s.input.pointer2.isDown)) { pellizco = null; }
                if (arrastreMapa) { arrastreMapa = null; caja.remove('ub-arrastrando'); }
            }
            s.input.on('pointerup', soltarMapa);
            s.input.on('pointerupoutside', soltarMapa);

            /* --------------------------- Efectos --------------------------- */
            var chispas = s.add.particles(0, 0, 'luz', {
                emitting: false, blendMode: 'ADD', speed: { min: 50, max: 200 }, angle: { min: 0, max: 360 },
                lifespan: { min: 250, max: 500 }, scale: { start: 0.4, end: 0 }, alpha: { start: 1, end: 0 }
            }).setDepth(7);
            /** Destello al clavar: un aro del color del tablero se abre desde el punto y saltan chispas. Reducido: el aro quieto. */
            function destello(id) {
                var q = puntos[id].q, w = mundoDe(q.x, q.y), pal = T.paleta(mundo);
                vista.ultimoEfecto = 'destello';
                var aro = s.add.image(w.x, w.y, 'aro').setDepth(7).setTint(color(pal.acento)).setScale(0.45 / cam.z);
                if (reducido) { raiz.setTimeout(function () { aro.destroy(); }, 400); return; }
                s.tweens.add({ targets: aro, scale: 1.1 / cam.z, alpha: 0, duration: 450, ease: 'Cubic.easeOut', onComplete: function () { aro.destroy(); } });
                if (vista.ligero) { return; }
                chispas.setParticleTint(pal.confeti.map(color)[0]);
                chispas.explode(14, w.x, w.y);
            }
            /** Fallo: el punto donde se soltó tiembla. Reducido: parpadea una vez, sin moverse. */
            function temblor(idPunto, idEtiqueta) {
                var g = puntos[idPunto].g, x = g.x;
                vista.ultimoEfecto = 'temblor';
                if (vista.alFallar) { var e = escenaDe({ x: g.x, y: g.y }); vista.alFallar(idEtiqueta, aPantalla(e.x, e.y)); }
                if (reducido) { g.setAlpha(0.35); raiz.setTimeout(function () { g.setAlpha(1); }, 250); return; }
                s.tweens.killTweensOf(g);
                s.tweens.add({ targets: g, x: x + 6 / cam.z, duration: 45, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: function () { g.x = x; } });
            }

            /** Coordenadas de la escena -> px de la página. */
            function aPantalla(x, y) {
                var r = juego.canvas.getBoundingClientRect();
                return { x: r.left + x * r.width / L.W, y: r.top + y * r.height / L.H };
            }

            var vista = {
                layout: L, mundo: mundo, reducido: reducido, lista: true, bloqueada: false, alClavar: null,
                renderer: juego.renderer && juego.renderer.type === Ph.WEBGL ? 'webgl' : 'canvas',
                clavar: clavar, devolver: devolver,
                /** Se acabó el tiempo: nada más se puede soltar con acierto; la que esté en la mano vuelve al soltarla. */
                bloquear: function () { vista.bloqueada = true; },
                cambiarMundo: function (m) {
                    mundo = m; vista.mundo = m;
                    pintarTablero();
                    Object.keys(etiquetas).forEach(function (id) {
                        var o = etiquetas[id], e = texEtiqueta(id);
                        o.medidas = e;
                        if (o.img && o.img.active) { o.img.setTexture('etiqueta-' + id); }
                        if (o.sombra) { o.sombra.setTexture('etiqueta-' + id); }
                        if (o.clavada) { o.resClavada = 0; nitidez(o); }
                    });
                },
                zoomActual: 1,
                zoom: function (f) { zoomEn(f); },
                mover: desplazar,
                huecoEnPantalla: function () { var a = aPantalla(L.hueco.x, L.hueco.y), b = aPantalla(L.hueco.x + L.hueco.w, L.hueco.y + L.hueco.h); return { left: a.x, top: a.y, right: b.x, bottom: b.y }; },
                ultimoEfecto: null, confeti: 0, balanceos: 0, ligero: false, alFallar: null,
                /** Final: las etiquetas clavadas se balancean y cae confeti de los colores del tablero (nada con movimiento reducido). */
                celebrar: function () {
                    vista.ultimoEfecto = 'celebrar';
                    if (reducido) { return; }
                    if (!vista.ligero) {
                        Object.keys(etiquetas).forEach(function (id, i) {
                            var c = etiquetas[id].clavada; if (!c) { return; }
                            vista.balanceos++;
                            s.tweens.add({ targets: c, angle: { from: -9, to: 9 }, duration: 320, yoyo: true, repeat: 2, delay: i * 60, ease: 'Sine.easeInOut', onComplete: function () { c.setAngle(0); } });
                        });
                    }
                    var cuantos = vista.ligero ? 45 : 140;
                    var lluvia = s.add.particles(0, 0, 'papel', {
                        emitting: false, x: { min: 0, max: L.W }, y: -20, speedY: { min: 180, max: 420 }, speedX: { min: -90, max: 90 },
                        rotate: { start: 0, end: 540 }, lifespan: 3200, gravityY: 120, scale: { min: 0.8, max: 1.5 },
                        tint: T.paleta(mundo).confeti.map(color)
                    }).setDepth(P.efecto);
                    lluvia.explode(cuantos);
                    vista.confeti += cuantos;
                    raiz.setTimeout(function () { lluvia.destroy(); }, 4000);
                },
                /** Equipos lentos: sin sombras, chispas ni balanceo. */
                aligerar: function () { vista.ligero = true; },
                animaciones: function () { return s.tweens.getTweens().length; },
                sombrasVisibles: function () { return Object.keys(etiquetas).filter(function (id) { var o = etiquetas[id]; return o.sombra && o.sombra.visible && !vista.ligero; }).length; },
                claveMarco: function () { return marco.texture.key; },
                mapaEnPantalla: function (x, y) { var e = escenaDe(mundoDe(x, y)); return aPantalla(e.x, e.y); },
                resolucionClavada: function (id) { var o = etiquetas[id]; return o && o.clavada ? o.resClavada : 0; },
                puntoEnPantalla: function (id) { var q = puntos[id].q, e = escenaDe(mundoDe(q.x, q.y)); return aPantalla(e.x, e.y); },
                etiquetaEnPantalla: function (id) {
                    var o = etiquetas[id], img = o.clavada || o.img, b = img.getBounds();
                    if (o.clavada) { var e = escenaDe({ x: b.centerX, y: b.centerY }); return aPantalla(e.x, e.y); }
                    return aPantalla(b.centerX, b.centerY);
                },
                destruir: function () { juego.destroy(true); }
            };
            return vista;
        }
    }

    raiz.UbEscena = { crear: crear, medir: medir, MUNDO_MAPA: MUNDO_MAPA };
}(window));
