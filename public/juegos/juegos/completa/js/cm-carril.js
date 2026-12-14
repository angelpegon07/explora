/**
 * cm-carril.js — las opciones de «Completa la oración» CRUZAN la escena (2026-12-14): cada una va en su carril, con salidas
 * escalonadas, como un objeto del mundo (botella, meteorito, piedra, globo, avión de papel o planta rodadora; el aspecto lo
 * da css/ev/piel-juego-completa.css según body[data-world]). Se atrapan con un clic (o Enter/Espacio: son <button>) o
 * arrastrándolas al hueco de la oración. Si todas salen sin atrapar ninguna, avisa con «escapan» (el juego decide si vuelven).
 *
 * Sentido: de izquierda a derecha en playa, pradera y aula; de derecha a izquierda en espacio, montaña y desierto.
 * Con movimiento reducido no se mueven: quedan quietas en sus carriles y nunca se escapan.
 *
 * API (global `CmCarril`): DIRECCION, crear({ caja, destino, reducido }) -> {
 *   lanzar(opciones, duracionMs)   crea los objetos y empieza una pasada (duración = lo que tarda cada uno en cruzar)
 *   otraVuelta()                   otra pasada con los que quedan
 *   quitar(opcion)                 lo saca de la escena (comodín «mitad»)
 *   detener()                      los deja quietos donde están (tras responder)
 *   marcar(opcion, 'bien'|'mal')   estado visual
 *   objeto(opcion) -> el · objetos() -> [el] en el orden de los carriles
 *   on('elegir', fn(opcion, el)) · on('escapan', fn())
 * }
 * Los textos se ponen con textContent.
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document;
    var DIRECCION = { playa: 1, pradera: 1, aula: 1, espacio: -1, montana: -1, desierto: -1 };
    var UMBRAL = 6;   // px que hay que mover el puntero para que el clic sea un arrastre
    var MARGEN = 40;  // px de más a cada lado: los adornos (corcho, estela, cuerda) salen del botón y no deben asomar

    function crear(op) {
        var caja = op.caja, destino = op.destino, reducido = !!op.reducido;
        var oyentes = {}, items = [], duracion = 10000, t0 = 0, cuadro = 0, activo = false, avisado = false;

        function emitir(ev) { var a = [].slice.call(arguments, 1); (oyentes[ev] || []).forEach(function (fn) { fn.apply(null, a); }); }
        function sentido() { return DIRECCION[doc.body.getAttribute('data-world')] || 1; }

        /** Carril de cada objeto: repartidos a lo alto de la caja. */
        function colocarCarriles() {
            var alto = caja.clientHeight, n = items.length;
            items.forEach(function (it, i) {
                var h = it.el.offsetHeight;
                it.top = Math.round((alto / n) * (i + 0.5) - h / 2);
                it.el.style.top = it.top + 'px';
            });
        }
        /** Quietos (movimiento reducido): en dos columnas, centrados. */
        function colocarQuietos() {
            var ancho = caja.clientWidth;
            items.forEach(function (it, i) {
                var x = (i % 2 === 0 ? 0.27 : 0.73) * ancho - it.el.offsetWidth / 2;
                it.el.style.transform = 'translate(' + Math.round(x) + 'px, 0)';
            });
        }

        function paso(ahora) {
            if (!activo) { return; }
            var ancho = caja.clientWidth, dir = sentido(), fuera = 0, vivos = 0;
            items.forEach(function (it) {
                if (it.quitado) { return; }
                vivos++;
                if (it.arrastrando) { return; }
                var w = it.el.offsetWidth, prog = (ahora - t0 - it.retraso) / duracion;
                it.prog = prog;
                var tramo = ancho + w + 2 * MARGEN;
                var x = dir === 1 ? -w - MARGEN + prog * tramo : ancho + MARGEN - prog * tramo;
                it.el.style.transform = 'translate(' + Math.round(x) + 'px, 0)';
                if (prog >= 1) { fuera++; }
            });
            if (vivos && fuera === vivos && !avisado) {
                avisado = true;
                activo = false;
                emitir('escapan');
                return;
            }
            cuadro = raiz.requestAnimationFrame(paso);
        }

        function arrancar() {
            raiz.cancelAnimationFrame(cuadro);
            avisado = false;
            if (reducido) { colocarQuietos(); return; }
            // Salidas escalonadas: cada carril sale un poco después que el anterior, en orden al azar.
            var orden = items.map(function (_, i) { return i; }).sort(function () { return Math.random() - 0.5; });
            orden.forEach(function (i, k) { items[i].retraso = k * duracion * 0.16; items[i].prog = -1; });
            t0 = raiz.performance.now();
            activo = true;
            cuadro = raiz.requestAnimationFrame(paso);
        }

        /* --------------------------- Arrastre con el puntero (ratón, lápiz o dedo) --------------------------- */
        function sobreDestino(x, y) {
            var r = destino.getBoundingClientRect(), m = 24;   // margen generoso: el hueco es pequeño
            return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
        }
        function enganchar(it) {
            var el = it.el, ini = null, arrastre = false, base = null;
            el.addEventListener('pointerdown', function (e) {
                if (el.disabled || e.button > 0) { return; }
                ini = { x: e.clientX, y: e.clientY };
                arrastre = false;
                el.setPointerCapture(e.pointerId);
            });
            el.addEventListener('pointermove', function (e) {
                if (!ini) { return; }
                var dx = e.clientX - ini.x, dy = e.clientY - ini.y;
                if (!arrastre && Math.abs(dx) + Math.abs(dy) < UMBRAL) { return; }
                if (!arrastre) {
                    arrastre = true; it.arrastrando = true;
                    base = el.style.transform;
                    el.classList.add('is-arrastrando');
                    caja.classList.add('con-arrastre');   // el carril deja salir el objeto por arriba, sobre la oración
                }
                el.style.transform = (base || '') + ' translate(' + dx + 'px, ' + dy + 'px)';
                destino.classList.toggle('is-encima', sobreDestino(e.clientX, e.clientY));
            });
            function soltar(e) {
                if (!ini) { return; }
                ini = null;
                destino.classList.remove('is-encima');
                if (!arrastre) { return; }
                el.classList.remove('is-arrastrando');
                caja.classList.remove('con-arrastre');
                it.saltaClic = true;   // el «click» que sigue al soltar no cuenta
                var dentro = e && e.type === 'pointerup' && sobreDestino(e.clientX, e.clientY);
                if (dentro) { emitir('elegir', it.opcion, el); }
                if (!dentro) {
                    // Vuelve a su carril y sigue desde donde lo cogieron.
                    if (activo && it.prog >= 0) { it.retraso = raiz.performance.now() - t0 - it.prog * duracion; }
                    el.style.transform = base;
                }
                it.arrastrando = false;
            }
            el.addEventListener('pointerup', soltar);
            el.addEventListener('pointercancel', soltar);
            el.addEventListener('click', function () {
                if (it.saltaClic) { it.saltaClic = false; return; }
                emitir('elegir', it.opcion, el);
            });
        }

        var api = {
            on: function (ev, fn) { (oyentes[ev] = oyentes[ev] || []).push(fn); return api; },
            lanzar: function (opciones, ms) {
                api.detener();
                caja.textContent = '';
                duracion = ms;
                items = opciones.map(function (texto, i) {
                    var el = doc.createElement('button'), txt = doc.createElement('span');
                    el.type = 'button';
                    el.className = 'cm-obj';
                    el.setAttribute('data-opcion', texto);
                    el.setAttribute('aria-label', (i + 1) + ': ' + texto);
                    txt.className = 'cm-obj__txt';
                    txt.textContent = texto;
                    el.appendChild(txt);
                    el.style.transform = 'translate(-9999px, 0)';   // fuera de la vista hasta su salida
                    caja.appendChild(el);
                    var it = { el: el, opcion: texto, retraso: 0, prog: -1 };
                    enganchar(it);
                    return it;
                });
                colocarCarriles();
                arrancar();
            },
            otraVuelta: function () { arrancar(); },
            /** Cambia lo que tarda cada objeto en cruzar SIN saltos: cada uno sigue desde donde está (y los que aún no
             *  salieron, salen más tarde en proporción). */
            cambiarDuracion: function (ms) {
                if (!activo || reducido) { duracion = ms; return; }
                var ahora = raiz.performance.now();
                items.forEach(function (it) {
                    var prog = (ahora - t0 - it.retraso) / duracion;
                    it.retraso = ahora - t0 - prog * ms;
                });
                duracion = ms;
            },
            quitar: function (opcion) {
                items.forEach(function (it) {
                    if (it.opcion !== opcion) { return; }
                    it.quitado = true;
                    it.el.disabled = true;
                    it.el.classList.add('is-quitado');
                });
            },
            detener: function () {
                activo = false;
                raiz.cancelAnimationFrame(cuadro);
                items.forEach(function (it) {
                    it.el.disabled = true;
                    // los que aún no habían entrado o ya habían salido no se ven parados en el borde
                    if (!reducido && (it.prog < 0 || it.prog > 1)) { it.el.classList.add('is-fuera'); }
                });
            },
            marcar: function (opcion, estado) {
                var el = api.objeto(opcion);
                if (el) { el.classList.add(estado === 'bien' ? 'is-bien' : 'is-mal'); }
            },
            objeto: function (opcion) {
                for (var i = 0; i < items.length; i++) { if (items[i].opcion === opcion) { return items[i].el; } }
                return null;
            },
            objetos: function () { return items.filter(function (it) { return !it.quitado; }).map(function (it) { return it.el; }); },
        };
        raiz.addEventListener('resize', function () { if (items.length) { colocarCarriles(); if (reducido) { colocarQuietos(); } } });
        return api;
    }

    raiz.CmCarril = { DIRECCION: DIRECCION, crear: crear };
}(window));
