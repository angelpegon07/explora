/**
 * Portada (`/`): vida del fondo y de la mascota del logo. Es solo un adorno: sin este archivo la portada se ve y funciona igual.
 *
 *  - Telón: cuando la escena está completa la muestra de una vez (ver partials/portada-telon).
 *  - Profundidad: escribe en `--mx` / `--my` (de -1 a 1) la posición del cursor; css/portada.css desplaza con ellas las capas.
 *  - Mascota: los ojos siguen el cursor (o pasean solos en pantallas táctiles), parpadea y salta al señalar una opción.
 *  - Globo de la escena «isla»: la mascota dice el `data-dice` de la opción señalada.
 *  - Motas de luz que suben desde el prado (escena «minimalista»).
 *
 * Con «movimiento reducido» solo levanta el telón. Con la pestaña oculta, `requestAnimationFrame` se detiene solo.
 */
(function () {
    'use strict';

    var ESPERA_MAXIMA = 2500; // ms: con una conexión muy lenta se muestra lo que haya

    /** Espera a que las imágenes estén decodificadas y las fuentes listas; una que falle no detiene a las demás. */
    function escenaCompleta() {
        var partes = Array.prototype.map.call(document.images, function (img) {
            return img.decode().catch(function () {});
        });
        partes.push(document.fonts.ready);
        return Promise.all(partes);
    }
    function levantarTelon() {
        var raiz = document.documentElement;
        raiz.classList.add('pt-monta'); // la escena se dibuja debajo del telón…
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () { raiz.classList.add('pt-lista'); }); // …y después se desvanece
        });
    }
    Promise.race([
        escenaCompleta(),
        new Promise(function (listo) { window.setTimeout(listo, ESPERA_MAXIMA); })
    ]).then(levantarTelon);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var main = document.querySelector('.pt-main');
    var marca = document.querySelector('.pt-marca');
    if (!main || !marca) return;

    var ALCANCE_PUPILA = 17;   // cuánto se mueve la pupila, en unidades del SVG de los ojos
    var RECORRIDO_PARPADO = 96;
    var CADA_PARPADEO = 4.3;   // segundos
    var DURA_PARPADEO = 0.22;

    var pupilas = marca.querySelectorAll('.pt-pupila');
    var parpados = marca.querySelectorAll('.pt-parpado');
    var cursor = null;         // null hasta que haya un ratón
    var ojoX = 0;
    var ojoY = 0;

    window.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        cursor = { x: e.clientX, y: e.clientY };
        document.body.style.setProperty('--mx', (e.clientX / window.innerWidth * 2 - 1).toFixed(3));
        document.body.style.setProperty('--my', (e.clientY / window.innerHeight * 2 - 1).toFixed(3));
    }, { passive: true });

    function saltar() {
        marca.classList.remove('is-salta');
        void marca.offsetWidth; // reinicia la animación si ya estaba saltando
        marca.classList.add('is-salta');
    }
    marca.addEventListener('animationend', function () { marca.classList.remove('is-salta'); });

    var globo = document.querySelector('.pt-globo');
    var saludo = globo ? globo.textContent : '';
    function decir(texto) {
        if (!globo || !texto || globo.textContent === texto) return;
        globo.textContent = texto;
        globo.classList.remove('is-nuevo');
        void globo.offsetWidth;
        globo.classList.add('is-nuevo');
    }

    document.querySelectorAll('.pt-cartas a').forEach(function (opcion) {
        ['pointerenter', 'focus'].forEach(function (evento) {
            opcion.addEventListener(evento, function () { saltar(); decir(opcion.dataset.dice); });
        });
        ['pointerleave', 'blur'].forEach(function (evento) {
            opcion.addEventListener(evento, function () { decir(saludo); });
        });
    });

    var MOTAS = document.querySelector('.pt-paisaje') ? 22 : 0;
    for (var i = 0; i < MOTAS; i++) {
        var mota = document.createElement('i');
        mota.className = 'pt-mota';
        mota.setAttribute('aria-hidden', 'true');
        mota.style.left = (i * 37) % 100 + 'vw';
        mota.style.top = 62 + (i * 13) % 38 + 'vh';
        mota.style.scale = String(0.4 + (i % 4) * 0.22);
        mota.style.animationDuration = 8 + (i * 5) % 9 + 's';
        mota.style.animationDelay = -i * 1.3 + 's';
        main.appendChild(mota);
    }

    function mirar(ms) {
        var t = ms / 1000;
        var dx = Math.sin(t * 0.5);
        var dy = 0.3;
        if (cursor) {
            var r = marca.getBoundingClientRect();
            dx = (cursor.x - r.left - r.width / 2) / 300;
            dy = (cursor.y - r.top - r.height * 0.3) / 300;
        }
        var largo = Math.hypot(dx, dy) || 1;
        var k = Math.min(1, largo) / largo * ALCANCE_PUPILA;
        ojoX += (dx * k - ojoX) * 0.12;
        ojoY += (dy * k - ojoY) * 0.12;
        pupilas.forEach(function (p) { p.setAttribute('transform', 'translate(' + ojoX.toFixed(2) + ' ' + ojoY.toFixed(2) + ')'); });

        var fase = t % CADA_PARPADEO;
        var cierre = fase < DURA_PARPADEO ? Math.sin(fase / DURA_PARPADEO * Math.PI) : 0;
        parpados.forEach(function (p) { p.setAttribute('transform', 'translate(0 ' + (cierre * RECORRIDO_PARPADO).toFixed(2) + ')'); });

        window.requestAnimationFrame(mirar);
    }
    window.requestAnimationFrame(mirar);
})();
