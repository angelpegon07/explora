/**
 * clasifica/juego.js — «Clasifica al vuelo» · «Lluvia del mundo» (2026-12-14).
 * =============================================================================
 * Cae un objeto del mundo elegido (meteorito, coco, hoja, copo de nieve, avión de papel o cactus) con una tarjeta, y hay que
 * lanzarlo a su recipiente (planeta, cofre, canasta, cabaña, caja o vasija) antes de que toque el suelo. Se responde con clic
 * en el recipiente, con las teclas 1–5 o arrastrando la tarjeta hasta él.
 *
 * Reglas:
 *   - 3 vidas: se pierde una al equivocarse o al dejar que la tarjeta toque el suelo.
 *   - Puntos por acierto según la racha de aciertos seguidos: 1.º y 2.º, 10; del 3.º al 5.º, 15; desde el 6.º, 20.
 *   - Cada 5 aciertos seguidos se gana un ESCUDO (como máximo uno): el siguiente error no quita vida.
 *   - RELOJ LENTO (una vez por partida): la tarjeta actual y las 2 siguientes caen más despacio (×1,6).
 *   - Un error enseña el recipiente correcto (is-correcta) para aprender del fallo.
 *
 * Niveles: Principiante 3 recipientes y 12 tarjetas, Intermedio 4 y 16, Experto 5 y 20; la caída dura `inicio` ms y se acorta
 * `paso` ms por tarjeta hasta `minimo`. Cada nivel tiene su propio banco (30 o más tarjetas por nivel en datos.json).
 *
 * Azar: los recipientes en juego se sortean entre los 5 de la categoría (EvAzar.elegir) y las tarjetas con
 * EvAzar.elegirSinRepetir (clave = categoría + nivel): no se repiten las de la partida anterior mientras el banco alcance.
 *
 * Mundo: body[data-world] decide qué cae (MUNDOS) y la piel CSS dibuja el cielo y los recipientes; si el jugador cambia de
 * mundo a mitad de partida, el objeto y los rótulos se cambian al momento (MutationObserver). El marco de madera es el de
 * UbTableros y el fondo vivo el de LabFondo (los dos opcionales).
 *
 * Movimiento reducido (prefers-reduced-motion): la tarjeta NO cae ni vuela; aparece quieta y espera la respuesta.
 * La caída se pausa mientras la pestaña está oculta y mientras se arrastra la tarjeta.
 *
 * Accesibilidad: #np-campo es una región aria-live (anuncia cada tarjeta); el resultado de cada respuesta se anuncia en
 * #np-estado. Los recipientes son botones con aria-label («Andina, planeta, tecla 1»). Todo el texto se pinta con textContent.
 * El esqueleto (categoría → nivel → HUD → ventana final) lo pone EvPartida (public/juegos/js/ev-partida.js).
 * =============================================================================
 */
(function (raiz, doc) {
    'use strict';

    var NIVELES = {
        Principiante: { grupos: 3, tarjetas: 12, inicio: 9000, minimo: 6500, paso: 200 },
        Intermedio: { grupos: 4, tarjetas: 16, inicio: 7800, minimo: 5000, paso: 180 },
        Experto: { grupos: 5, tarjetas: 20, inicio: 6500, minimo: 3600, paso: 150 }
    };
    var VIDAS = 3;
    var RACHA_ESCUDO = 5;
    var LENTO_TARJETAS = 3;
    var LENTO_FACTOR = 1.6;
    var MS_PAUSA = 650;       // entre una respuesta y la tarjeta siguiente
    var MS_PAUSA_ERROR = 1100; // tras un error, algo más: se ve cuál era el recipiente correcto
    var MS_VUELO = 380;
    var MS_FINAL = 1000;      // confeti antes de la ventana final (si se clasificaron todas)
    var COLORES = ['#e8413a', '#3a86e8', '#f2b632', '#3ecf6e', '#b46bff'];

    /** Qué cae y en qué se recoge en cada mundo. `vaiven`: px de balanceo lateral al caer (hoja, copo…). */
    var MUNDOS = {
        espacio: { objeto: '☄️', cosa: 'meteorito', cesta: 'planeta', vaiven: 0 },
        playa: { objeto: '🥥', cosa: 'coco', cesta: 'cofre', vaiven: 10 },
        pradera: { objeto: '🍃', cosa: 'hoja', cesta: 'canasta', vaiven: 34 },
        montana: { objeto: '❄️', cosa: 'copo de nieve', cesta: 'cabaña', vaiven: 22 },
        aula: { objeto: '✈️', cosa: 'avión de papel', cesta: 'caja', vaiven: 16 },
        desierto: { objeto: '🌵', cosa: 'cactus', cesta: 'vasija', vaiven: 6 }
    };

    function $(id) { return doc.getElementById(id); }
    var campo = $('np-campo');
    var cestasEl = $('np-regiones');
    var estadoEl = $('np-estado');
    var contexto = $('np-contexto');
    var consigna = $('np-consigna');
    var vidasEl = $('np-vidas');
    var rachaEl = $('cl-racha');
    var escudoEl = $('cl-escudo');
    var lentoBtn = $('cl-lento');
    var escena = $('cl-escena');
    var seccionJuego = $('seccion-juego');
    var banco = null;
    var partida = null;

    function nodo(tag, clase, texto) {
        var e = doc.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }

    function reducido() {
        return !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function mundo() { return doc.body.getAttribute('data-world') || 'espacio'; }
    function tema() { return MUNDOS[mundo()] || MUNDOS.espacio; }

    /* ------------------------------------------------ Marco y fondo del mundo ------------------------------------------------ */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido() }) : null;

    function vestir(m) {
        var T = raiz.UbTableros;
        if (!T) { return; }
        var lado = 480, pal = T.paleta(m), est = doc.body.style;
        est.setProperty('--cl-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--cl-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--cl-tablero', pal.fondo);
        est.setProperty('--cl-acento', pal.acento);
    }

    /** Cambia lo que depende del mundo en la partida en curso: el objeto que cae y el nombre de los recipientes. */
    function rotular() {
        if (!partida) { return; }
        var t = tema();
        if (partida.carta) {
            var o = partida.carta.querySelector('.cl-carta__objeto');
            if (o) { o.textContent = t.objeto; }
        }
        Array.prototype.forEach.call(cestasEl.querySelectorAll('.cl-cesta'), function (b, i) {
            b.setAttribute('aria-label', b.dataset.grupo + ', ' + t.cesta + ', tecla ' + (i + 1));
        });
        if (partida.saludo) { saludar(); } // el mensaje del comienzo nombra el objeto y el recipiente del mundo
    }

    /** Mensaje del comienzo de la partida (se rehace si cambia el mundo antes de la primera respuesta). */
    function saludar() {
        anunciar('Lanza cada ' + tema().cosa + ' a su ' + tema().cesta + ' antes de que toque el suelo.', '');
    }

    vestir(mundo());
    new raiz.MutationObserver(function () {
        vestir(mundo());
        if (fondo) { fondo.cambiarMundo(mundo()); }
        rotular();
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    function sonar(nombre, volumen) {
        try {
            var a = new raiz.Audio('../sounds/' + nombre + '.mp3');
            a.volume = volumen;
            var p = a.play();
            if (p && p.catch) { p.catch(function () { /* sin permiso para sonar todavía */ }); }
        } catch (e) { /* sin audio */ }
    }

    /* --------------------------------------------- Mensajes, HUD e insignias --------------------------------------------- */
    function anunciar(texto, clase) {
        estadoEl.textContent = texto;
        estadoEl.classList.toggle('is-ok', clase === 'ok');
        estadoEl.classList.toggle('is-bad', clase === 'bad');
    }

    function pintarVidas() {
        if (!vidasEl.children.length) {
            for (var i = 0; i < VIDAS; i++) { vidasEl.appendChild(nodo('span', 'cl-vida', '♥')); }
        }
        Array.prototype.forEach.call(vidasEl.children, function (c, i) { c.classList.toggle('is-perdida', i >= partida.vidas); });
        vidasEl.setAttribute('aria-label', 'Vidas: ' + partida.vidas);
    }

    function pintarInsignias() {
        var p = partida;
        rachaEl.hidden = p.racha < 2;
        rachaEl.textContent = '🔥 Racha ' + p.racha;
        escudoEl.hidden = !p.escudo;
        lentoBtn.disabled = p.lentoUsado;
    }

    function pintarHud() {
        EvPartida.actualizar({ texto: 'Tarjeta ' + Math.min(partida.idx + 1, partida.cartas.length) + ' de ' + partida.cartas.length, puntaje: partida.puntos });
    }

    /** Puntos de un acierto con la racha `r` (contando ese acierto). */
    function valor(r) { return r >= 6 ? 20 : (r >= 3 ? 15 : 10); }

    function maximo(n) {
        var s = 0;
        for (var r = 1; r <= n; r++) { s += valor(r); }
        return s;
    }

    /* ------------------------------------------------------- Caída ------------------------------------------------------- */
    function duracion() {
        var c = partida.cfg;
        var d = Math.max(c.minimo, c.inicio - c.paso * partida.idx);
        return partida.lento > 0 ? d * LENTO_FACTOR : d;
    }

    /** Altura (px) que recorre la tarjeta: el campo menos la propia tarjeta. */
    function recorrido() {
        return Math.max(0, campo.clientHeight - partida.carta.offsetHeight);
    }

    /** Transformación de la tarjeta en el punto `avance` (0–1) de su caída. */
    function posicion(avance) {
        var v = reducido() ? 0 : tema().vaiven;
        return { x: Math.round(v * Math.sin(avance * Math.PI * 3)), y: Math.round(avance * recorrido()) };
    }

    function colocar(x, y) { partida.carta.style.transform = 'translate(' + x + 'px, ' + y + 'px)'; }

    function detenerCaida() {
        if (partida && partida.raf) { raiz.cancelAnimationFrame(partida.raf); partida.raf = 0; }
    }

    function cuadro(ahora) {
        var p = partida;
        if (!p || !p.actual || !p.carta || p.arrastre) { return; }
        p.avance = Math.min(1, (ahora - p.inicioCaida) / duracion());
        var pos = posicion(p.avance);
        colocar(pos.x, pos.y);
        if (p.avance >= 1) { resolver(null, true); return; }
        p.raf = raiz.requestAnimationFrame(cuadro);
    }

    /** Sigue cayendo desde `partida.avance` (tras una pausa, un arrastre o el reloj lento). */
    function reanudar() {
        var p = partida;
        if (!p || !p.actual || reducido()) { return; }
        detenerCaida();
        p.inicioCaida = raiz.performance.now() - p.avance * duracion();
        p.raf = raiz.requestAnimationFrame(cuadro);
    }

    /* ---------------------------------------------------- Recipientes ---------------------------------------------------- */
    function cestaDe(grupo) {
        return cestasEl.querySelector('.cl-cesta[data-grupo="' + grupo.replace(/"/g, '') + '"]');
    }

    /** Recipiente bajo el punto (x, y) de la pantalla, o null. */
    function cestaEn(x, y) {
        var hallada = null;
        Array.prototype.forEach.call(cestasEl.querySelectorAll('.cl-cesta'), function (b) {
            var r = b.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { hallada = b; }
        });
        return hallada;
    }

    function pintarCestas(grupos) {
        cestasEl.textContent = '';
        grupos.forEach(function (g, i) {
            var b = nodo('button', 'cl-cesta');
            b.type = 'button';
            b.dataset.grupo = g.nombre;
            b.setAttribute('aria-keyshortcuts', String(i + 1));
            b.style.setProperty('--cl-color', COLORES[i % COLORES.length]);
            var forma = nodo('span', 'cl-cesta__forma');
            forma.setAttribute('aria-hidden', 'true');
            forma.appendChild(nodo('span', 'cl-cesta__icono', g.icono));
            b.appendChild(forma);
            var rotulo = nodo('span', 'cl-cesta__rotulo');
            rotulo.appendChild(nodo('span', 'cl-cesta__tecla', String(i + 1)));
            rotulo.appendChild(nodo('span', 'cl-cesta__nombre', g.nombre));
            b.appendChild(rotulo);
            if (g.nota) { b.appendChild(nodo('span', 'cl-cesta__nota', g.nota)); }
            b.addEventListener('click', function () { responder(g.nombre); });
            cestasEl.appendChild(b);
        });
        cestasEl.style.setProperty('--cl-n', String(grupos.length));
        rotular();
    }

    function marcarUnRato(el, clase, ms) {
        if (!el) { return; }
        el.classList.remove(clase);
        void el.offsetWidth; // reinicia la animación si ya estaba
        el.classList.add(clase);
        setTimeout(function () { el.classList.remove(clase); }, ms);
    }

    /** «+15» que sube desde el recipiente. */
    function flotar(cesta, texto) {
        if (!cesta) { return; }
        var f = nodo('span', 'cl-flota', texto);
        f.setAttribute('aria-hidden', 'true');
        cesta.appendChild(f);
        setTimeout(function () { if (f.parentNode) { f.parentNode.removeChild(f); } }, 900);
    }

    /** La tarjeta vuela al recipiente y se encoge dentro (solo con movimiento). */
    function volar(carta, cesta) {
        if (reducido() || !cesta || !carta.animate) { return; }
        var a = carta.getBoundingClientRect(), b = cesta.querySelector('.cl-cesta__forma').getBoundingClientRect();
        var dx = Math.round(b.left + b.width / 2 - (a.left + a.width / 2));
        var dy = Math.round(b.top + b.height / 2 - (a.top + a.height / 2));
        var desde = carta.style.transform || 'translate(0px, 0px)';
        carta.animate([
            { transform: desde, opacity: 1 },
            { transform: desde + ' translate(' + dx + 'px, ' + dy + 'px) scale(0.25)', opacity: 0.15 }
        ], { duration: MS_VUELO, easing: 'cubic-bezier(0.45, 0, 0.8, 0.4)', fill: 'forwards' });
        setTimeout(function () { marcarUnRato(cesta, 'is-recibe', 500); }, MS_VUELO - 60);
    }

    /* ------------------------------------------------------ Respuesta ------------------------------------------------------ */
    /** Resuelve la tarjeta actual con el recipiente `grupo` (o null si tocó el suelo). Una sola vez por tarjeta. */
    function resolver(grupo, seCayo) {
        var p = partida;
        if (!p || !p.actual) { return; } // doble pulsación o partida ya cerrada
        var item = p.actual, carta = p.carta;
        p.actual = null;
        p.arrastre = null;
        p.saludo = false;
        detenerCaida();
        carta.classList.remove('is-arrastrando');
        Array.prototype.forEach.call(cestasEl.querySelectorAll('.is-encima'), function (b) { b.classList.remove('is-encima'); });
        var elegida = grupo ? cestaDe(grupo) : null, buena = cestaDe(item.grupo);
        var correcta = !seCayo && grupo === item.grupo;
        if (correcta) {
            p.racha++;
            var pts = valor(p.racha);
            p.puntos += pts;
            var texto = '¡Correcto! «' + item.texto + '» va en ' + item.grupo + '. +' + pts + ' puntos';
            if (p.racha >= 3) { texto += ' (racha de ' + p.racha + ')'; }
            if (p.racha % RACHA_ESCUDO === 0 && !p.escudo) { p.escudo = true; texto += '. ¡Ganaste un escudo!'; }
            anunciar(texto, 'ok');
            carta.classList.add('is-ok');
            volar(carta, elegida);
            flotar(elegida, '+' + pts);
            sonar('ok', 0.5);
        } else {
            p.racha = 0;
            var paso = seCayo ? 'Se te pasó «' + item.texto + '»' : '«' + item.texto + '» no va en ' + grupo;
            if (p.escudo) {
                p.escudo = false;
                anunciar('¡El escudo te salvó! ' + paso + ': va en ' + item.grupo + '.', 'bad');
            } else {
                p.vidas--;
                anunciar(paso + ': va en ' + item.grupo + '. Te quedan ' + p.vidas + (p.vidas === 1 ? ' vida.' : ' vidas.'), 'bad');
            }
            carta.classList.add('is-bad', seCayo ? 'is-aplasta' : 'is-sacude');
            marcarUnRato(elegida, 'is-sacude', 500);
            if (buena) { buena.classList.add('is-correcta'); }
            sonar('over', 0.4);
        }
        if (p.lento > 0) {
            p.lento--;
            if (!p.lento) { campo.classList.remove('is-lento'); }
        }
        p.idx++;
        pintarVidas();
        pintarInsignias();
        pintarHud();
        var token = p.token;
        p.espera = setTimeout(function () {
            if (!partida || partida.token !== token) { return; } // la partida se reinició mientras se veía el resultado
            siguiente();
        }, correcta ? MS_PAUSA : MS_PAUSA_ERROR);
    }

    function responder(grupo) {
        if (partida && partida.actual) { resolver(grupo, false); }
    }

    function usarLento() {
        var p = partida;
        if (!p || p.lentoUsado) { return; }
        p.lentoUsado = true;
        p.lento = LENTO_TARJETAS;
        p.saludo = false;
        campo.classList.add('is-lento');
        pintarInsignias();
        anunciar('⏳ Reloj lento: esta tarjeta y las 2 siguientes caen más despacio.', '');
        if (p.actual && p.raf) { reanudar(); } // la tarjeta en el aire sigue desde donde iba, ya más lenta
    }

    /* ------------------------------------------------------ Arrastre ------------------------------------------------------ */
    function enlazarArrastre(carta) {
        carta.addEventListener('pointerdown', function (e) {
            var p = partida;
            if (!p || !p.actual || p.carta !== carta || e.button !== 0) { return; }
            e.preventDefault();
            detenerCaida();
            var m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(carta.style.transform || '') || [0, 0, 0];
            p.arrastre = { id: e.pointerId, x0: e.clientX, y0: e.clientY, tx: Number(m[1]), ty: Number(m[2]) };
            carta.classList.add('is-arrastrando');
            try { carta.setPointerCapture(e.pointerId); } catch (err) { /* sin captura: se sigue igual */ }
        });
        carta.addEventListener('pointermove', function (e) {
            var a = partida && partida.arrastre;
            if (!a || a.id !== e.pointerId) { return; }
            colocar(a.tx + e.clientX - a.x0, a.ty + e.clientY - a.y0);
            var encima = cestaEn(e.clientX, e.clientY);
            Array.prototype.forEach.call(cestasEl.querySelectorAll('.cl-cesta'), function (b) { b.classList.toggle('is-encima', b === encima); });
        });
        function soltar(e) {
            var p = partida, a = p && p.arrastre;
            if (!a || a.id !== e.pointerId) { return; }
            var cesta = e.type === 'pointerup' ? cestaEn(e.clientX, e.clientY) : null;
            if (cesta) { resolver(cesta.dataset.grupo, false); return; }
            // Soltada fuera de un recipiente: vuelve a su camino y sigue cayendo.
            p.arrastre = null;
            carta.classList.remove('is-arrastrando');
            Array.prototype.forEach.call(cestasEl.querySelectorAll('.is-encima'), function (b) { b.classList.remove('is-encima'); });
            var pos = posicion(p.avance);
            colocar(pos.x, pos.y);
            reanudar();
        }
        carta.addEventListener('pointerup', soltar);
        carta.addEventListener('pointercancel', soltar);
    }

    /* ------------------------------------------------------ Partida ------------------------------------------------------ */
    function siguiente() {
        var p = partida;
        if (!p) { return; }
        Array.prototype.forEach.call(cestasEl.querySelectorAll('.is-correcta'), function (b) { b.classList.remove('is-correcta'); });
        if (p.vidas <= 0) { return finalizar(false); }
        if (p.idx >= p.cartas.length) { return finalizar(true); }
        campo.textContent = '';
        var item = p.cartas[p.idx];
        var carta = nodo('div', 'cl-carta');
        var objeto = nodo('span', 'cl-carta__objeto', tema().objeto);
        objeto.setAttribute('aria-hidden', 'true');
        carta.appendChild(objeto);
        carta.appendChild(nodo('span', 'cl-carta__texto', item.texto));
        campo.appendChild(carta);
        // Posición horizontal al azar dentro del campo (con margen para el vaivén); quieta y centrada sin movimiento.
        var libre = Math.max(0, campo.clientWidth - carta.offsetWidth - 2 * tema().vaiven);
        carta.style.left = Math.round(reducido() ? libre / 2 : tema().vaiven + Math.random() * libre) + 'px';
        enlazarArrastre(carta);
        p.actual = item;
        p.carta = carta;
        p.avance = 0;
        colocar(0, 0);
        pintarHud();
        reanudar();
    }

    function confeti() {
        var T = raiz.UbTableros, colores = T ? T.paleta(mundo()).confeti : COLORES;
        var capa = nodo('div', 'cl-confeti');
        capa.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < 46; i++) {
            var c = nodo('span');
            c.style.setProperty('--x', Math.round(Math.random() * 100) + '%');
            c.style.setProperty('--dx', Math.round(Math.random() * 120 - 60) + 'px');
            c.style.setProperty('--r', Math.round(Math.random() * 720 - 360) + 'deg');
            c.style.setProperty('--t', (0.9 + Math.random() * 0.8).toFixed(2) + 's');
            c.style.setProperty('--d', (Math.random() * 0.25).toFixed(2) + 's');
            c.style.background = colores[i % colores.length];
            capa.appendChild(c);
        }
        escena.appendChild(capa);
    }

    function finalizar(todas) {
        var p = partida;
        if (!p || p.cerrada) { return; }
        p.cerrada = true;
        campo.textContent = '';
        var pts = p.puntos, n = p.cartas.length;
        var msg = todas
            ? '¡Clasificaste las ' + n + ' tarjetas! Conseguiste ' + pts + ' puntos.'
            : 'Te quedaste sin vidas. Conseguiste ' + pts + ' puntos. ¡Inténtalo de nuevo!';
        var logro = Math.min(1, pts / maximo(n));
        function cerrar() { if (partida === p) { EvPartida.terminar(pts, msg, logro); } }
        if (todas && !reducido()) {
            confeti();
            p.espera = setTimeout(cerrar, MS_FINAL);
        } else {
            cerrar();
        }
    }

    function limpiar() {
        if (partida) {
            detenerCaida();
            if (partida.espera) { clearTimeout(partida.espera); }
            partida.token = null;
        }
        partida = null;
        campo.textContent = '';
        campo.classList.remove('is-lento');
        cestasEl.textContent = '';
        vidasEl.textContent = '';
        Array.prototype.forEach.call(escena.querySelectorAll('.cl-confeti'), function (c) { c.parentNode.removeChild(c); });
    }

    function empezar(categoria, nivel) {
        limpiar();
        var cfg = NIVELES[nivel] || NIVELES.Principiante;
        var cat = banco[categoria];
        var elegidos = EvAzar.elegir(cat.grupos.map(function (g) { return g.nombre; }), cfg.grupos);
        var grupos = cat.grupos.filter(function (g) { return elegidos.indexOf(g.nombre) !== -1; });
        var pool = (cat.niveles[nivel] || []).filter(function (i) { return elegidos.indexOf(i.grupo) !== -1; });
        var cartas = EvAzar.elegirSinRepetir('clasifica:' + categoria + ':' + nivel, pool, cfg.tarjetas, function (i) { return i.id; });
        partida = {
            cfg: cfg, cartas: cartas, idx: 0, vidas: VIDAS, puntos: 0, racha: 0, escudo: false, lento: 0, lentoUsado: false,
            actual: null, carta: null, avance: 0, raf: 0, espera: 0, inicioCaida: 0, arrastre: null, cerrada: false, saludo: true, token: {}
        };
        pintarCestas(grupos);
        contexto.textContent = nivel + ' · ' + categoria;
        consigna.textContent = cat.consigna;
        saludar();
        pintarVidas();
        pintarInsignias();
        siguiente();
    }

    lentoBtn.addEventListener('click', usarLento);

    doc.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey || !partida || seccionJuego.classList.contains('oculto')) { return; }
        if (/^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '')) { return; }
        if (!/^[1-9]$/.test(e.key)) { return; }
        var b = cestasEl.querySelectorAll('.cl-cesta')[Number(e.key) - 1];
        if (b) { e.preventDefault(); responder(b.dataset.grupo); }
    });

    // La caída se pausa mientras la pestaña está oculta (si no, se perderían vidas sin poder jugar).
    doc.addEventListener('visibilitychange', function () {
        if (!partida || !partida.actual || partida.arrastre || reducido()) { return; }
        if (doc.hidden) { detenerCaida(); } else { reanudar(); }
    });

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) {
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Clasifica al vuelo',
                categorias: Object.keys(datos).map(function (nombre) {
                    var c = datos[nombre];
                    return { nombre: nombre, desc: c.grupos.map(function (g) { return g.nombre; }).join(' · ') };
                }),
                niveles: [
                    { nombre: 'Principiante', desc: '3 recipientes · 12 tarjetas · caída lenta', estrellas: 1 },
                    { nombre: 'Intermedio', desc: '4 recipientes · 16 tarjetas · caída media', estrellas: 2 },
                    { nombre: 'Experto', desc: '5 recipientes · 20 tarjetas · caída rápida', estrellas: 3 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { raiz.console.error('Clasifica: no se pudieron cargar los datos', e); });
}(window, document));
