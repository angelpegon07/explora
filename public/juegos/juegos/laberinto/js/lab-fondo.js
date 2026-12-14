/**
 * lab-fondo.js — fondo vivo del laberinto: figuras SVG sobre el paisaje del marco que reaccionan a lo que pasa en el juego.
 *
 * DESDE 2026-12-14 las figuras flotantes están APAGADAS (CON_FIGURAS = false): el marco ya pone un paisaje SVG animado
 * (img/mundos/<id>.svg) y estas figuras de los fondos anteriores (asteroides, planetas, hojas…) se mezclaban con él.
 * Siguen las reacciones de la capa: ondas, destellos de color, temblor y confeti (los colores salen de `trozos`).
 *
 * Cada mundo tiene sus figuras (asteroides, hojas, rodadoras, burbujas, mariposas, aviones de papel…). Flotan con una velocidad
 * propia (`base`) y los sucesos les dan impulsos que se van apagando. Además:
 *   · se apartan del puntero y estallan si se tocan;
 *   · el paisaje entero se desplaza un poco con la nave (paralaje).
 *
 * API (global `LabFondo`): crear({ caja, mundo, reducido }) -> { cambiarMundo(mundo), nave(fx, fy), reaccionar(suceso, punto?), aligerar() }
 *   caja: #mundo-fondo · fx, fy: posición de la nave de 0 a 1 · punto: { x, y } en px de pantalla
 *   sucesos: toque, disparo, explosion, choque, pregunta, despedida, acierto, error, victoria, derrota
 * `aligerar()` deja la mitad de las figuras y quita el paralaje (equipos sin tarjeta gráfica).
 * Con movimiento reducido las figuras quedan quietas y no hay reacciones.
 */
(function (raiz) {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';
    var ALCANCE_PUNTERO = 130, MAX_TROZOS = 90;
    /** Figuras flotantes de cada mundo: apagadas, el paisaje animado del marco ya tiene sus propios seres (ver arriba). */
    var CON_FIGURAS = false;

    /**
     * Figuras por mundo, dibujadas alrededor del (0, 0) en unos 100 px.
     *   n: cuántas · vx, vy: velocidad de base en px/s (se varía un poco) · giro: grados/s · zona: franja vertical donde nacen (0–1)
     *   aleteo: la figura se estrecha y ensancha (alas) · trozos: colores de los restos al estallar
     */
    var MUNDOS = {
        espacio: [
            { n: 6, vx: -14, vy: 5, giro: 14, zona: [0, 1], trozos: ['#8b93ad', '#c3c9da'],
                svg: '<path d="M-34-18-8-38 24-30 42-4 30 28 0 38-30 24-42 2z" fill="#7d86a3"/><path d="M-34-18-8-38 24-30 10-14-22-4z" fill="#a9b1c8"/><circle cx="12" cy="10" r="8" fill="#5f6885"/><circle cx="-14" cy="14" r="5" fill="#5f6885"/>' },
            { n: 2, vx: 9, vy: -3, giro: 0, zona: [0.05, 0.6], trozos: ['#ffb86b', '#ff8a5c', '#ffe0a3'],
                svg: '<circle r="28" fill="#ff9d5c"/><path d="M-27-8q27 12 54 0M-26 10q26 10 52 0" stroke="#ffc893" stroke-width="5" fill="none"/><ellipse rx="50" ry="12" fill="none" stroke="#ffe0a3" stroke-width="6" transform="rotate(-18)" stroke-dasharray="118 78" stroke-dashoffset="-2"/>' },
            { n: 10, vx: -5, vy: 0, giro: 30, zona: [0, 1], escala: 0.3, trozos: ['#fff6c9', '#ffe27a'],
                svg: '<path d="M0-44 10-10 44 0 10 10 0 44-10 10-44 0-10-10z" fill="#ffe27a"/>' }
        ],
        montana: [
            { n: 12, vx: 22, vy: 26, giro: 50, zona: [0, 1], escala: 0.45, trozos: ['#8fce5e', '#56a844', '#e7a73e'],
                svg: '<path d="M-40 0Q-10-34 40 0-10 34-40 0z" fill="#62b04a"/><path d="M-40 0H36" stroke="#2f6e2a" stroke-width="4"/>' },
            { n: 4, vx: 48, vy: -4, giro: 0, zona: [0.04, 0.45], escala: 0.6, aleteo: 5, trozos: ['#3b4a6b', '#6f83ad'],
                svg: '<path d="M-48-10Q-22-34 0 0 22-34 48-10 20-18 0 14-20-18-48-10z" fill="#33415f"/>' },
            { n: 3, vx: 12, vy: 0, giro: 0, zona: [0.02, 0.3], escala: 1.4, trozos: ['#ffffff', '#dcecf8'],
                svg: '<path d="M-44 18a18 18 0 0 1 4-35 26 26 0 0 1 48-6 21 21 0 0 1 34 20 12 12 0 0 1-2 21z" fill="#fff" opacity=".9"/>' }
        ],
        desierto: [
            { n: 4, vx: 70, vy: 0, giro: 150, zona: [0.78, 0.95], escala: 0.8, trozos: ['#a87337', '#d09a52'],
                svg: '<g fill="none" stroke="#94612c" stroke-width="5"><circle r="38"/><path d="M-36-10Q0 30 36-12M-26-28Q10 0 20 32M-20 32Q-8-10 24-30M-38 6Q0-30 38 8"/></g>' },
            { n: 3, vx: 34, vy: 0, giro: 0, zona: [0.05, 0.35], escala: 0.7, aleteo: 2.5, trozos: ['#5b3a24', '#8d6242'],
                svg: '<path d="M-50-6Q-24-26 0 0 24-26 50-6 24-12 0 12-24-12-50-6z" fill="#5b3a24"/>' },
            { n: 12, vx: 60, vy: 6, giro: 0, zona: [0.3, 1], escala: 0.14, trozos: ['#ffe2a8', '#f2b95f'],
                svg: '<circle r="40" fill="#ffe2a8"/>' }
        ],
        playa: [
            { n: 14, vx: 4, vy: -34, giro: 0, zona: [0, 1], escala: 0.5, trozos: ['#d8f7ff', '#8fe3f7'],
                svg: '<circle r="38" fill="#bff1ff" opacity=".4"/><circle r="38" fill="none" stroke="#fff" stroke-width="4" opacity=".9"/><path d="M-24-12a26 26 0 0 1 16-16" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>' },
            { n: 3, vx: 42, vy: -3, giro: 0, zona: [0.04, 0.35], escala: 0.7, aleteo: 3.5, trozos: ['#ffffff', '#cfd8e3'],
                svg: '<path d="M-50-8Q-24-30 0 0 24-30 50-8 24-14 0 12-24-14-50-8z" fill="#fff" stroke="#8fa2b8" stroke-width="3"/>' },
            { n: 2, vx: 26, vy: 0, giro: 60, zona: [0.75, 0.92], escala: 0.75, trozos: ['#ff5a5f', '#ffd23d', '#ffffff'],
                svg: '<circle r="38" fill="#fff"/><path d="M0 0-38 0A38 38 0 0 1-19-33zM0 0 19-33A38 38 0 0 1 38 0zM0 0 19 33A38 38 0 0 1-19 33z" fill="#ff5a5f"/><circle r="7" fill="#ffd23d"/>' }
        ],
        pradera: [
            { n: 7, vx: 22, vy: -5, giro: 0, zona: [0.1, 0.95], escala: 0.5, aleteo: 9, trozos: ['#ff8fc4', '#ffd23d', '#9fb8ff'],
                svg: '<path d="M0 0Q-18-44-44-30T-6 2Q-40 8-32 30T0 6zM0 0Q18-44 44-30T6 2Q40 8 32 30T0 6z" fill="#ff8fc4" stroke="#b63d80" stroke-width="3"/><path d="M0-16V20" stroke="#3a2238" stroke-width="6" stroke-linecap="round"/>' },
            { n: 10, vx: 20, vy: -12, giro: 24, zona: [0.2, 1], escala: 0.4, trozos: ['#ffffff', '#eef6e6'],
                svg: '<path d="M0 40V0M0 0-22-24M0 0 22-24M0 0V-34M0 0-34-8M0 0 34-8" stroke="#fff" stroke-width="4" stroke-linecap="round"/><g fill="#fff"><circle cx="-22" cy="-24" r="6"/><circle cx="22" cy="-24" r="6"/><circle cy="-34" r="6"/><circle cx="-34" cy="-8" r="6"/><circle cx="34" cy="-8" r="6"/></g>' },
            { n: 3, vx: 10, vy: 0, giro: 0, zona: [0.02, 0.25], escala: 1.3, trozos: ['#ffffff', '#dcecf8'],
                svg: '<path d="M-44 18a18 18 0 0 1 4-35 26 26 0 0 1 48-6 21 21 0 0 1 34 20 12 12 0 0 1-2 21z" fill="#fff" opacity=".9"/>' }
        ],
        aula: [
            { n: 5, vx: 56, vy: -8, giro: 0, zona: [0.08, 0.8], escala: 0.7, trozos: ['#ffffff', '#b9d2ff'],
                svg: '<path d="M48-18-46 4-14 14z" fill="#fff"/><path d="M48-18-14 14-8 36z" fill="#b9d2ff"/><path d="M48-18-8 36 8 18z" fill="#e6efff"/>' },
            { n: 4, vx: -14, vy: 9, giro: 26, zona: [0, 1], escala: 0.6, trozos: ['#ffc93d', '#ff8a5c', '#3a2a1c'],
                svg: '<path d="M-46-9H24V9H-46z" fill="#ffc93d"/><path d="M-46-3H24V3H-46z" fill="#f2a71b"/><path d="M24-9 46 0 24 9z" fill="#f7d9b0"/><path d="M38-3.500 46 0 38 3.500z" fill="#3a2a1c"/><path d="M-56-9h12V9h-12z" fill="#ff7a8a"/>' },
            { n: 9, vx: 8, vy: -14, giro: 12, zona: [0, 1], escala: 0.6, trozos: ['#e5484d', '#3a86e8', '#3fae5a'],
                letras: 'ABC123+?ñ', colores: ['#e5484d', '#3a86e8', '#3fae5a', '#9a5bd6', '#f07f2e'] }
        ]
    };

    function azar(a, b) { return a + Math.random() * (b - a); }
    function uno(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
    function nodo(nombre, atributos) {
        var n = raiz.document.createElementNS(NS, nombre);
        Object.keys(atributos || {}).forEach(function (a) { n.setAttribute(a, atributos[a]); });
        return n;
    }

    function crear(op) {
        var svg = nodo('svg', { class: 'lab-fondo', 'aria-hidden': 'true', focusable: 'false' });
        var capaFiguras = nodo('g'), capaTrozos = nodo('g'), velo = nodo('rect', { width: '100%', height: '100%', opacity: 0 });
        svg.append(velo, capaFiguras, capaTrozos);
        op.caja.appendChild(svg);

        var figuras = [], trozos = [], ondas = [], mundo = null, ligero = false;
        var ancho = raiz.innerWidth, alto = raiz.innerHeight, puntero = null;
        var mira = { x: 0, y: 0 }, vista = { x: 0, y: 0 }, velado = 0, temblor = 0;

        function nacer(f, alEntrar) {
            var d = f.def;
            f.x = azar(0, ancho); f.y = azar(d.zona[0], d.zona[1]) * alto;
            if (alEntrar) {   // reaparece por el borde del que viene
                if (Math.abs(d.vx) >= Math.abs(d.vy)) { f.x = d.vx > 0 ? -80 : ancho + 80; } else { f.y = d.vy > 0 ? -80 : alto + 80; }
            }
            f.ix = f.iy = f.ig = 0; f.giro = azar(0, 360) * (d.giro ? 1 : 0); f.fase = azar(0, 7);
            f.factor = azar(0.6, 1.4); f.escala = (d.escala || 1) * azar(0.7, 1.25);
        }
        function cambiarMundo(nuevo) {
            if (nuevo === mundo) { return; }
            mundo = MUNDOS[nuevo] ? nuevo : 'espacio';
            capaFiguras.textContent = ''; figuras = [];
            if (!CON_FIGURAS) { return; }
            MUNDOS[mundo].forEach(function (def) {
                for (var i = 0; i < (ligero ? Math.ceil(def.n / 2) : def.n); i++) {
                    var f = { def: def, g: nodo('g') };
                    if (def.letras) {
                        var t = nodo('text', { 'text-anchor': 'middle', y: 30, 'font-size': 92, 'font-weight': 700, fill: def.colores[i % def.colores.length], stroke: '#fff', 'stroke-width': 8, 'paint-order': 'stroke' });
                        t.textContent = def.letras[i % def.letras.length];
                        f.g.appendChild(t);
                    } else { f.g.innerHTML = def.svg; }
                    nacer(f);
                    capaFiguras.appendChild(f.g);
                    figuras.push(f);
                }
            });
            figuras.forEach(colocar);
        }
        function colocar(f) {
            var alas = f.def.aleteo ? 0.72 + 0.28 * Math.sin(f.fase * f.def.aleteo) : 1;
            f.g.setAttribute('transform', 'translate(' + f.x.toFixed(1) + ' ' + f.y.toFixed(1) + ') rotate(' + f.giro.toFixed(1) + ') scale(' + f.escala.toFixed(3) + ' ' + (f.escala * alas).toFixed(3) + ')');
        }

        /* ---- Efectos ---- */
        function estallar(x, y, colores, cuantos, fuerza) {
            for (var i = 0; i < cuantos && trozos.length < MAX_TROZOS; i++) {
                var a = azar(0, 6.283), v = azar(0.3, 1) * fuerza, lado = azar(5, 13);
                var n = nodo('rect', { width: lado, height: lado * azar(0.5, 1), rx: 2, fill: uno(colores) });
                capaTrozos.appendChild(n);
                trozos.push({ n: n, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fuerza * 0.3, giro: 0, vg: azar(-500, 500), vida: azar(0.7, 1.5) });
            }
        }
        /** Onda que crece desde un punto y empuja lo que encuentra. */
        function onda(x, y, fuerza, color, alcance) {   // alcance: radio final en px (por defecto, casi toda la pantalla)
            var n = nodo('circle', { cx: x, cy: y, r: 1, fill: 'none', stroke: color, 'stroke-width': 10 });
            capaTrozos.appendChild(n);
            ondas.push({ n: n, vida: 0, r: alcance || Math.max(ancho, alto) * 0.7 });
            figuras.forEach(function (f) {
                var dx = f.x - x, dy = f.y - y, d = Math.max(60, Math.hypot(dx, dy)), k = fuerza * Math.min(1, 320 / d);
                f.ix += dx / d * k; f.iy += dy / d * k; f.ig += azar(-1, 1) * k;
            });
        }
        function empujar(x, y, g) { figuras.forEach(function (f) { var k = azar(0.6, 1.2); f.ix += x * k; f.iy += y * k; f.ig += azar(-g, g); }); }
        function velar(color, cuanto) { velo.setAttribute('fill', color); velado = cuanto; }
        function confeti(veces) {
            var colores = MUNDOS[mundo].reduce(function (l, d) { return l.concat(d.trozos); }, []);
            for (var i = 0; i < veces; i++) { estallar(azar(0.05, 0.95) * ancho, azar(0.15, 0.85) * alto, colores, 12, 420); }
        }

        var SUCESOS = {
            toque: function (p) { onda(p.x, p.y, 60, 'rgba(255,255,255,.5)', 150); },
            disparo: function (p) { onda(p.x, p.y, 90, 'rgba(255,90,140,.45)'); },
            explosion: function (p) { onda(p.x, p.y, 620, 'rgba(255,210,110,.9)'); temblor = 0.35; confeti(2); },
            choque: function (p) { onda(p.x, p.y, 460, 'rgba(255,60,90,.9)'); velar('#ff2848', 0.4); temblor = 0.5; },
            pregunta: function () { empujar(520, 0, 120); },       // viento que deja la nave al entrar por la izquierda
            despedida: function () { empujar(700, -40, 160); },
            acierto: function () { empujar(0, -420, 420); velar('#35d07f', 0.28); confeti(5); },
            error: function () { empujar(0, 360, 60); velar('#1a2038', 0.4); },
            victoria: function () { empujar(0, -620, 700); velar('#ffd23d', 0.3); confeti(8); raiz.setTimeout(function () { confeti(8); }, 700); },
            derrota: function () { empujar(0, 520, 80); velar('#10142a', 0.55); }
        };

        /* ---- Bucle ---- */
        var anterior = 0;
        function cuadro(t) {
            var s = Math.min(0.05, (t - anterior) / 1000 || 0.016), freno = Math.exp(-s * 1.7);
            anterior = t;
            figuras.forEach(function (f) {
                var d = f.def;
                if (puntero) {
                    var dx = f.x - puntero.x, dy = f.y - puntero.y, dist = Math.hypot(dx, dy) || 1;
                    if (dist < ALCANCE_PUNTERO) { var k = (1 - dist / ALCANCE_PUNTERO) * 1500 * s; f.ix += dx / dist * k; f.iy += dy / dist * k; }
                }
                f.fase += s; f.ix *= freno; f.iy *= freno; f.ig *= freno;
                f.x += (d.vx * f.factor + f.ix) * s;
                f.y += (d.vy * f.factor + f.iy + Math.sin(f.fase * 1.3) * 7) * s;
                if (d.giro) { f.giro += (d.giro * f.factor + f.ig) * s; }
                if (f.x < -110 || f.x > ancho + 110 || f.y < -110 || f.y > alto + 110) { nacer(f, true); }
                colocar(f);
            });
            trozos = trozos.filter(function (p) {
                p.vida -= s; p.vy += 520 * s; p.x += p.vx * s; p.y += p.vy * s; p.giro += p.vg * s;
                if (p.vida <= 0) { p.n.remove(); return false; }
                p.n.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') rotate(' + p.giro.toFixed(0) + ')');
                p.n.setAttribute('opacity', Math.min(1, p.vida * 2).toFixed(2));
                return true;
            });
            ondas = ondas.filter(function (o) {
                o.vida += s / 0.9;
                if (o.vida >= 1) { o.n.remove(); return false; }
                o.n.setAttribute('r', (Math.sqrt(o.vida) * o.r).toFixed(0));
                o.n.setAttribute('opacity', (1 - o.vida).toFixed(2));
                return true;
            });
            if (velado > 0.003) { velado *= Math.exp(-s * 2.2); velo.setAttribute('opacity', velado.toFixed(3)); } else if (velado) { velado = 0; velo.setAttribute('opacity', 0); }

            // Paralaje del paisaje entero (el CSS lo pinta un poco más grande para que no asome el borde).
            if (ligero) { raiz.requestAnimationFrame(cuadro); return; }
            temblor = Math.max(0, temblor - s);
            vista.x += (mira.x - vista.x) * Math.min(1, s * 3); vista.y += (mira.y - vista.y) * Math.min(1, s * 3);
            var golpe = temblor * Math.min(16, ancho * 0.01);
            op.caja.style.transform = 'translate(' + (vista.x + azar(-golpe, golpe)).toFixed(1) + 'px,' + (vista.y + azar(-golpe, golpe)).toFixed(1) + 'px) scale(1.06)';
            raiz.requestAnimationFrame(cuadro);
        }

        cambiarMundo(op.mundo);
        raiz.addEventListener('resize', function () { ancho = raiz.innerWidth; alto = raiz.innerHeight; });
        if (!op.reducido) {
            raiz.addEventListener('pointermove', function (e) { puntero = { x: e.clientX, y: e.clientY }; }, { passive: true });
            raiz.document.addEventListener('pointerleave', function () { puntero = null; });
            raiz.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { puntero = null; } }, { passive: true });
            raiz.addEventListener('pointerdown', function (e) {
                // Sobre el tablero o un control el toque es del juego, no del fondo.
                if (!e.target.closest || e.target.closest('button, a, input, dialog, .lab-juego, .modal-content, .lab-q, .bnd-letrero, .bnd-repisa')) { return; }
                figuras.forEach(function (f) {
                    if (Math.hypot(f.x - e.clientX, f.y - e.clientY) > 20 + 45 * f.escala) { return; }
                    estallar(f.x, f.y, f.def.trozos, 12, 320);
                    nacer(f, true);
                });
                onda(e.clientX, e.clientY, 240, 'rgba(255,255,255,.5)');
            }, { passive: true });
            raiz.requestAnimationFrame(cuadro);
        }

        return {
            cambiarMundo: cambiarMundo,
            aligerar: function () { var m = mundo; ligero = true; mundo = null; cambiarMundo(m); },
            nave: function (fx, fy) { mira.x = (0.5 - fx) * ancho * 0.05; mira.y = (0.5 - fy) * alto * 0.04; },
            reaccionar: function (suceso, punto) { if (!op.reducido) { SUCESOS[suceso](punto || { x: ancho / 2, y: alto / 2 }); } }
        };
    }

    raiz.LabFondo = { crear: crear, MUNDOS: MUNDOS };
}(window));
