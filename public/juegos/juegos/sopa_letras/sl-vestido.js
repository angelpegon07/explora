/**
 * sl-vestido.js — la sopa de letras «vestida» (2026-12-12): lo que se ve alrededor de la lógica, sin tocarla.
 *
 * Escucha los avisos de wordfindgame.js en `document` y pinta:
 *   · el TRAZO: una cápsula de color sobre la palabra (capa SVG `.sl-trazos` encima de la rejilla #juego). Mientras se
 *     arrastra hay uno provisional (`.sl-trazo--vivo`); al acertar queda fijo con el color de esa palabra, que también
 *     lleva la palabra tachada en la lista (#Palabras). Al rendirse, las que faltaban quedan con un trazo gris.
 *   · el DESTELLO de las casillas al acertar y la OLA de las fichas al completar (nada de eso con movimiento reducido);
 *   · el FONDO VIVO de la nave (LabFondo): `acierto` donde se encontró la palabra y `victoria` al completar;
 *   · el MATERIAL del mundo (LabArte.vestir) en ventanas, tarjetas y bandeja, también al cambiar de mundo.
 * Además marca #juego con `.sl-arrastrando` y `data-color` mientras se selecciona (lo usa el cursor rotulador).
 *
 * API (global `SlVestido`): colores (10 colores de trazo) · listo (promesa: material e iconos preparados, 2,5 s como mucho).
 * Necesita LabArte/LabMapas (los carga el layout) y LabFondo (laberinto/js/lab-fondo.js, lo carga la vista).
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document, NS = 'http://www.w3.org/2000/svg';
    // Colores de trazo: vivos, distintos entre sí y legibles con letra oscura encima (el trazo va semitransparente).
    var COLORES = ['#ff6b6b', '#ffb020', '#3ecf6e', '#3aa0ff', '#b46bff', '#ff5fb2', '#18c7c2', '#ffd23d', '#8fd14f', '#ff8a3d'];
    var GROSOR = 0.8;   // alto del trazo respecto al lado de la casilla
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var juego = doc.getElementById('juego');
    var trazos = [];    // [{palabra, casillas, color, nodo}]
    var vivo = null, capa = null;

    function mundo() { return doc.body.getAttribute('data-world'); }
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: doc.getElementById('mundo-fondo'), mundo: mundo(), reducido: reducido }) : null;

    /* ------------------------------------------- Material del mundo ------------------------------------------- */

    function vestir(id) { return raiz.LabArte.vestir(doc.getElementById('contenido-principal'), id, function () { return mundo() === id; }); }
    /** Descarga los iconos de los temas: el navegador no pide las máscaras de un diálogo cerrado. */
    function precargarIconos() {
        return raiz.fetch('datos.json').then(function (r) { return r.json(); }).then(function (datos) {
            return Promise.all(Object.keys(datos).map(function (k) {
                return new Promise(function (hecho) {
                    var img = new raiz.Image();
                    img.crossOrigin = 'anonymous';   // igual que las pide mask-image, para que sirva la misma copia
                    img.onload = img.onerror = hecho;
                    img.src = datos[k].mapa;
                });
            }));
        });
    }
    /** Espera a `promesa` como mucho `ms`: si algo tarda o falla, el juego sigue igual. */
    function comoMucho(promesa, ms) {
        return Promise.race([promesa.catch(function () {}), new Promise(function (hecho) { raiz.setTimeout(hecho, ms); })]);
    }
    new raiz.MutationObserver(function () {
        vestir(mundo());
        if (fondo) { fondo.cambiarMundo(mundo()); }
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    /* ------------------------------------------- Trazos ------------------------------------------- */

    /** Capa SVG encima de la rejilla. Se crea cuando ya hay casillas (#juego vacío oculta el panel por CSS). */
    function laCapa() {
        if (capa && capa.parentNode === juego) { return capa; }
        capa = doc.createElementNS(NS, 'svg');
        capa.setAttribute('class', 'sl-trazos');
        capa.setAttribute('aria-hidden', 'true');
        juego.appendChild(capa);
        return capa;
    }
    /** Coloca `nodo` (rect) como cápsula de la primera a la última casilla, en coordenadas de #juego. */
    function colocar(nodo, casillas) {
        var base = juego.getBoundingClientRect();
        var a = casillas[0].getBoundingClientRect(), b = casillas[casillas.length - 1].getBoundingClientRect();
        var ax = a.left + a.width / 2 - base.left, ay = a.top + a.height / 2 - base.top;
        var bx = b.left + b.width / 2 - base.left, by = b.top + b.height / 2 - base.top;
        var alto = a.width * GROSOR, largo = Math.hypot(bx - ax, by - ay) + alto;
        var angulo = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
        nodo.setAttribute('x', (-largo / 2).toFixed(1)); nodo.setAttribute('y', (-alto / 2).toFixed(1));
        nodo.setAttribute('width', largo.toFixed(1)); nodo.setAttribute('height', alto.toFixed(1));
        nodo.setAttribute('rx', (alto / 2).toFixed(1));
        nodo.setAttribute('transform', 'translate(' + ((ax + bx) / 2).toFixed(1) + ' ' + ((ay + by) / 2).toFixed(1) + ') rotate(' + angulo.toFixed(2) + ')');
    }
    function nuevoTrazo(clase, color) {
        var nodo = doc.createElementNS(NS, 'rect');
        nodo.setAttribute('class', clase);
        if (color) { nodo.style.setProperty('--sl-c', color); }
        laCapa().appendChild(nodo);
        return nodo;
    }
    function siguienteColor() { return trazos.filter(function (t) { return !t.resuelta; }).length % COLORES.length; }
    function recolocar() {
        trazos.forEach(function (t) { colocar(t.nodo, t.casillas); });
    }
    if (raiz.ResizeObserver) { new raiz.ResizeObserver(recolocar).observe(juego); }
    raiz.addEventListener('resize', recolocar);

    doc.addEventListener('sl:seleccion', function (e) {
        var casillas = e.detail.casillas;
        if (!casillas.length) {
            if (vivo) { vivo.remove(); vivo = null; }
            juego.classList.remove('sl-arrastrando');
            return;
        }
        var n = siguienteColor();
        if (!vivo || !vivo.isConnected) { vivo = nuevoTrazo('sl-trazo sl-trazo--vivo', COLORES[n]); }
        colocar(vivo, casillas);
        juego.classList.add('sl-arrastrando');
        juego.setAttribute('data-color', String(n));
    });

    doc.addEventListener('sl:encontrada', function (e) {
        var color = COLORES[siguienteColor()], palabra = e.detail.palabra, casillas = e.detail.casillas;
        var nodo = nuevoTrazo('sl-trazo', color);
        nodo.setAttribute('data-palabra', palabra);
        colocar(nodo, casillas);
        trazos.push({ palabra: palabra, casillas: casillas, nodo: nodo });
        Array.prototype.forEach.call(doc.querySelectorAll('#Palabras .word'), function (li) {
            if (li.classList.contains(palabra)) { li.style.setProperty('--sl-c', color); }
        });
        if (!reducido) {
            nodo.classList.add('sl-trazo--nuevo');
            casillas.forEach(function (c) {
                c.classList.add('sl-destello');
                raiz.setTimeout(function () { c.classList.remove('sl-destello'); }, 450);
            });
        }
        if (fondo) {
            var r = nodo.getBoundingClientRect();
            fondo.reaccionar('acierto', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
        }
    });

    doc.addEventListener('sl:resuelta', function (e) {
        e.detail.palabras.forEach(function (p) {
            var nodo = nuevoTrazo('sl-trazo sl-trazo--resuelta');
            nodo.setAttribute('data-palabra', p.palabra);
            colocar(nodo, p.casillas);
            trazos.push({ palabra: p.palabra, casillas: p.casillas, nodo: nodo, resuelta: true });
        });
    });

    doc.addEventListener('sl:completa', function () {
        if (fondo) { fondo.reaccionar('victoria'); }
        if (reducido) { return; }
        // La ola recorre la rejilla en diagonal: cada ficha espera según su fila y su columna.
        Array.prototype.forEach.call(juego.querySelectorAll('.puzzleSquare'), function (c) {
            c.style.setProperty('--sl-i', String(Number(c.getAttribute('x')) + Number(c.getAttribute('y'))));
        });
        juego.classList.add('sl-ola');
    });

    raiz.SlVestido = {
        colores: COLORES,
        listo: comoMucho(Promise.all([vestir(mundo()), precargarIconos()]), 2500)
    };
}(window));
