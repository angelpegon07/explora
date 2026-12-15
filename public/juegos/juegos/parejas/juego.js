/**
 * parejas/juego.js — «Parejas» (memoria de Explora): «Mesa con mapa vivo» (2026-12-14).
 * =============================================================================
 * Se voltean tarjetas de dos en dos; si forman pareja (a ↔ b del banco), se quedan abiertas, su pareja vuela al mapa de
 * Colombia y su departamento (`depto` en datos.json) se ilumina con el color de la pareja.
 *
 * Reglas: 10 puntos por pareja menos 2 por cada fallo (mínimo 0). Principiante 6 parejas, Intermedio 8 y Experto 10.
 * Croquis (2026-12-14): en las categorías «Departamentos y su croquis» y «Capitales y su croquis» un lado de la pareja es la
 * silueta del departamento (`croquis: "b"` en datos.json), dibujada con su trazo de mapa.svg. Su texto en datos.json («Croquis
 * de X») no se muestra ni se lee: la carta se anuncia como «Croquis de un departamento» para no regalar la respuesta. Si
 * mapa.svg no carga, esas dos categorías no se ofrecen.
 * Azar: las parejas de cada partida se sortean con EvAzar.elegirSinRepetir (clave = categoría + nivel), de modo que NO se
 * repiten las de la partida anterior mientras el banco alcance, y las tarjetas se barajan con Fisher-Yates.
 * El esqueleto (categoría → nivel → HUD → resultados → guardar resultado con la API) lo pone EvPartida (ev-partida.js).
 *
 * Lo que se ve y se oye (todo decorativo; con prefers-reduced-motion no hay reparto, vuelos, chispas ni reacciones del fondo):
 *   · Marco de madera del mundo (UbTableros.marco) en el tablero y el mapa; variables en <body>: --pj-marco, --pj-marco-corte,
 *     --pj-tablero, --pj-acento. El dorso de las cartas es del mundo (CSS). Cambian al momento si se elige otro mundo.
 *   · Al empezar, las cartas se reparten desde el centro del tablero (--dx, --dy, --i en cada carta; clase .is-repartiendo).
 *   · Acierto: chispas, ficha que vuela al departamento, departamento iluminado con marca y etiqueta, racha (2+ seguidas),
 *     sonido «ok» y reacción «acierto» del fondo vivo (LabFondo). Fallo: sacudida, sonido «over» y reacción «error».
 *   · Última pareja: el mapa celebra («¡Mapa completo!») y, tras una pausa, EvPartida.terminar abre los resultados.
 *   Sin mapa (mapa.svg no cargó) el juego funciona igual y el panel del mapa se oculta.
 *   Memorizar: tras el reparto, todas las cartas se ven boca arriba 5 segundos (cuenta atrás en #pj-memoriza y aviso en
 *   #np-estado) y luego se voltean. Mientras, no se pueden abrir cartas. El tablero lleva data-fase="memoriza" y después
 *   data-fase="juego" (las pruebas esperan a esta). Pasa igual en las cuatro categorías y con movimiento reducido.
 *
 * Accesibilidad: cada tarjeta es un <button> con aria-pressed; los aciertos, fallos y departamentos iluminados se anuncian en
 * #np-estado (aria-live). El mapa es role="img" con un nombre que dice qué departamentos están iluminados.
 * Con ?pj-prueba=1 expone window.PjDebug: { partida, reacciones, iluminados() } para las pruebas de navegador.
 * =============================================================================
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document;
    var PAREJAS = { Principiante: 6, Intermedio: 8, Experto: 10 };
    var PUNTOS_ACIERTO = 10;
    var PUNTOS_FALLO = 2;
    var MS_VER_FALLO = 900;
    var MS_VUELO = 850;
    var MS_CELEBRAR = 2200;          // pausa con el mapa celebrando antes de los resultados
    var MS_MEMORIZAR = 5000;         // las cartas se ven boca arriba al empezar, antes de voltearse (2026-12-14)
    var MS_GIRO_ESCALON = 30;        // escalonado del giro de todas las cartas (al mostrarlas y al voltearlas)
    /** Qué es cada lado de la pareja (rótulo pequeño en la cara de la carta). */
    var TIPOS = {
        'Departamentos y capitales': ['Departamento', 'Capital'], 'Ciudades y departamentos': ['Ciudad', 'Departamento'],
        'Departamentos y su croquis': ['Departamento', 'Croquis'], 'Capitales y su croquis': ['Capital', 'Croquis']
    };
    var NS = 'http://www.w3.org/2000/svg';
    var NOMBRE_CROQUIS = 'Croquis de un departamento';
    /** Colores de las parejas halladas (la carta y su departamento comparten color). */
    var COLORES = ['#ff8a5b', '#ffc531', '#4fb8ff', '#7dcc4a', '#b98cff', '#ff6b9b', '#2ec4a6', '#ff9f43', '#6f8cff', '#e05d8a'];
    /** Departamentos que se iluminan junto a otro (Bogotá D. C. queda dentro de Cundinamarca en el mapa). */
    var JUNTO = { cundinamarca: ['bogota'] };

    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var prueba = /[?&]pj-prueba=1\b/.test(raiz.location.search);
    var debug = prueba ? (raiz.PjDebug = { partida: null, reacciones: [] }) : null;

    function $(id) { return doc.getElementById(id); }
    var tablero = $('np-tablero'), estado = $('np-estado'), contexto = $('np-contexto'), racha = $('pj-racha');
    var memoriza = $('pj-memoriza');
    var capa = $('pj-capa'), mapaCaja = $('pj-mapa'), mapaZona = $('pj-mapa-zona'), cuenta = $('pj-cuenta');
    var banco = null, mapa = null;   // mapa: { svg, rutas: { depto: [path…] }, cajas: { depto: {x,y,w,h} }, marcas }
    var nombres = {};                // depto → nombre del departamento (de «Departamentos y capitales»), para anunciar y el mapa
    var partida = null;              // { total, aciertos, fallos, racha, abiertas:[btn], bloqueado, tiempos:[id], tipos, categoria }

    function nodo(tag, clase, texto) {
        var e = doc.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }
    function centro(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function mundo() { return doc.body.getAttribute('data-world'); }
    /** setTimeout que se cancela al limpiar la partida. */
    function luego(fn, ms) { var p = partida, id = setTimeout(function () { if (partida === p) { fn(); } }, ms); if (p) { p.tiempos.push(id); } return id; }

    /* ------------------------------------------- Altura del HUD (para el alto de las cartas) ------------------------------------------- */
    var hud = $('hud');
    if (hud) {
        var medirHud = function () { doc.body.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px'); };
        medirHud();
        if (raiz.ResizeObserver) { new raiz.ResizeObserver(medirHud).observe(hud); } else { raiz.addEventListener('resize', medirHud); }
    }

    /* ------------------------------------------- Fondo vivo y marco del mundo ------------------------------------------- */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido }) : null;
    function reaccionar(suceso, punto) { if (debug) { debug.reacciones.push(suceso); } if (fondo) { fondo.reaccionar(suceso, punto); } }

    function vestir(m) {
        var T = raiz.UbTableros;
        if (!T) { return; }
        var lado = 480, pal = T.paleta(m), est = doc.body.style;
        est.setProperty('--pj-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--pj-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--pj-tablero', pal.fondo);
        est.setProperty('--pj-acento', pal.acento);
    }
    vestir(mundo());
    new raiz.MutationObserver(function () {
        vestir(mundo());
        if (fondo) { fondo.cambiarMundo(mundo()); }
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    /* ------------------------------------------- Sonido ------------------------------------------- */
    function sonar(nombre, volumen) {
        try {
            var a = new raiz.Audio('../sounds/' + nombre + '.mp3');
            a.volume = volumen;
            var p = a.play();
            if (p && p.catch) { p.catch(function () { /* sin permiso para sonar todavía: se sigue sin sonido */ }); }
        } catch (e) { /* sin audio */ }
    }

    /* ------------------------------------------- Puntaje, HUD, mensajes y racha ------------------------------------------- */
    function puntaje() { return Math.max(0, partida.aciertos * PUNTOS_ACIERTO - partida.fallos * PUNTOS_FALLO); }
    function pintarHud() { EvPartida.actualizar({ texto: 'Parejas ' + partida.aciertos + ' de ' + partida.total, puntaje: puntaje() }); }

    function anunciar(texto, clase) {
        estado.textContent = texto;
        estado.classList.toggle('is-ok', clase === 'ok');
        estado.classList.toggle('is-bad', clase === 'bad');
    }

    /** Muestra «¡Racha ×n!» desde la segunda pareja seguida; un fallo la apaga. La animación se reinicia en cada acierto. */
    function pintarRacha() {
        var n = partida ? partida.racha : 0;
        racha.classList.remove('is-visible');
        if (n < 2) { racha.textContent = ''; return; }
        racha.textContent = '¡Racha ×' + n + '!';
        void racha.offsetWidth; // reinicia la animación de entrada
        racha.classList.add('is-visible');
    }

    /* ------------------------------------------- Mapa vivo ------------------------------------------- */
    function cargarMapa() {
        return fetch('mapa.svg')
            .then(function (r) { if (!r.ok) { throw new Error('mapa.svg ' + r.status); } return r.text(); })
            .then(function (texto) {
                var svg = new raiz.DOMParser().parseFromString(texto, 'image/svg+xml').documentElement;
                if (!svg || svg.nodeName.toLowerCase() !== 'svg') { throw new Error('mapa.svg no es un SVG'); }
                svg = doc.importNode(svg, true);
                svg.setAttribute('focusable', 'false');
                svg.setAttribute('aria-hidden', 'true');
                var rutas = {};
                Array.prototype.forEach.call(svg.querySelectorAll('[data-depto]'), function (p) {
                    (rutas[p.getAttribute('data-depto')] = rutas[p.getAttribute('data-depto')] || []).push(p);
                });
                var marcas = doc.createElementNS(NS, 'g');
                marcas.setAttribute('class', 'pj-marcas');
                svg.appendChild(marcas);
                mapa = { svg: svg, rutas: rutas, marcas: marcas, cajas: medirCajas(svg, rutas) };
                mapaCaja.appendChild(svg);
            })
            .catch(function (e) {
                console.error('Parejas: no se pudo cargar el mapa', e);
                mapaZona.hidden = true;
                tablero.closest('.pj-mesa').classList.add('is-sin-mapa');
            });
    }

    /**
     * Caja (en unidades del mapa) de cada departamento, para encuadrar su croquis. Se mide con el SVG fuera de la vista pero
     * dibujado (visibility hidden): dentro de la sección de juego, oculta con display:none, getBBox() devolvería ceros.
     */
    function medirCajas(svg, rutas) {
        var fuera = nodo('div');
        fuera.setAttribute('aria-hidden', 'true');
        fuera.style.cssText = 'position:absolute;left:-10000px;top:0;width:350px;height:450px;visibility:hidden;pointer-events:none';
        fuera.appendChild(svg);
        doc.body.appendChild(fuera);
        var cajas = {};
        Object.keys(rutas).forEach(function (d) {
            var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            rutas[d].forEach(function (p) { var b = p.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
            if (x1 > x0) { cajas[d] = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
        });
        fuera.remove();
        return cajas;
    }

    /** Silueta (croquis) de un departamento: sus trazos del mapa en un <svg> encuadrado a su caja, con un margen. */
    function croquis(depto) {
        var c = mapa && mapa.cajas[depto];
        if (!c) { return null; }
        var m = Math.max(c.w, c.h) * 0.06;
        var svg = doc.createElementNS(NS, 'svg');
        svg.setAttribute('class', 'pj-croquis');
        svg.setAttribute('viewBox', [c.x - m, c.y - m, c.w + 2 * m, c.h + 2 * m].map(function (v) { return v.toFixed(2); }).join(' '));
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        // Grosor del borde en proporción al tamaño del departamento (los pequeños, como Quindío, no se emborronan)
        svg.style.setProperty('--pj-trazo', (Math.max(c.w, c.h) * 0.018).toFixed(2));
        mapa.rutas[depto].forEach(function (p) {
            var q = doc.createElementNS(NS, 'path');
            q.setAttribute('d', p.getAttribute('d'));
            svg.appendChild(q);
        });
        return svg;
    }

    /** Nombre del departamento de una pareja, para anunciarlo y para el nombre accesible del mapa. */
    function nombreDepto(par) {
        if (par.depto === 'san_andres') { return 'San Andrés y Providencia'; }
        return nombres[par.depto] || par.a;
    }

    /** Lo que dice la ficha que vuela y la etiqueta del mapa: «A · B», o solo el nombre si el otro lado es un croquis. */
    function rotulo(par) { return par.croquis ? par.a : par.a + ' · ' + par.b; }

    function rutasDe(depto) {
        if (!mapa) { return []; }
        var r = (mapa.rutas[depto] || []).slice();
        (JUNTO[depto] || []).forEach(function (otro) { r = r.concat(mapa.rutas[otro] || []); });
        return r;
    }

    /** Caja (en px de pantalla y en unidades del SVG) de las rutas de un departamento. */
    function cajaDe(depto) {
        var rs = rutasDe(depto);
        if (!rs.length) { return null; }
        var b = rs[0].getBBox(), x0 = b.x, y0 = b.y, x1 = b.x + b.width, y1 = b.y + b.height;
        rs.slice(1).forEach(function (p) { var c = p.getBBox(); x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x + c.width); y1 = Math.max(y1, c.y + c.height); });
        var ctm = mapa.svg.getScreenCTM(), pt = mapa.svg.createSVGPoint();
        pt.x = (x0 + x1) / 2; pt.y = (y0 + y1) / 2;
        var p = ctm ? pt.matrixTransform(ctm) : { x: 0, y: 0 };
        return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ancho: x1 - x0, alto: y1 - y0, pantalla: { x: p.x, y: p.y } };
    }

    function reiniciarMapa(pares) {
        if (!mapa) { return; }
        mapaZona.classList.remove('is-completo');
        mapa.marcas.textContent = '';
        Object.keys(mapa.rutas).forEach(function (d) {
            mapa.rutas[d].forEach(function (p) { p.classList.remove('is-hallado', 'is-pendiente'); p.style.removeProperty('--pj-color'); p.style.removeProperty('--k'); });
        });
        Array.prototype.forEach.call(mapaCaja.querySelectorAll('.pj-etiqueta'), function (e) { e.remove(); });
        // Los departamentos en juego se marcan «por descubrir» (borde punteado): se sabe dónde buscar, no cuál es cuál.
        (pares || []).forEach(function (par) { rutasDe(par.depto).forEach(function (p) { p.classList.add('is-pendiente'); }); });
    }

    function pintarCuenta() {
        if (!partida) { cuenta.textContent = ''; return; }
        cuenta.textContent = partida.aciertos + ' de ' + partida.total;
        mapaCaja.setAttribute('aria-label', partida.hallados.length
            ? 'Mapa de Colombia. Departamentos iluminados: ' + partida.hallados.join(', ') + '.'
            : 'Mapa de Colombia. Aún no hay departamentos iluminados.');
    }

    /** Ilumina el departamento con el color de la pareja, le pone una marca con su número y una etiqueta pasajera. */
    function iluminar(par, color, orden) {
        var rs = rutasDe(par.depto);
        rs.forEach(function (p) {
            p.classList.remove('is-pendiente');
            p.style.setProperty('--pj-color', color);
            p.style.setProperty('--k', String(orden));
            p.classList.add('is-hallado');
        });
        var c = cajaDe(par.depto);
        if (!c) { return; }
        var NS = 'http://www.w3.org/2000/svg', g = doc.createElementNS(NS, 'g');
        g.setAttribute('class', 'pj-marca');
        g.setAttribute('transform', 'translate(' + c.cx.toFixed(1) + ' ' + c.cy.toFixed(1) + ')');
        var aro = doc.createElementNS(NS, 'circle'); aro.setAttribute('class', 'pj-marca__onda'); aro.setAttribute('r', '9');
        var punto = doc.createElementNS(NS, 'circle'); punto.setAttribute('class', 'pj-marca__punto'); punto.setAttribute('r', '6.5');
        punto.style.setProperty('--pj-color', color);
        var num = doc.createElementNS(NS, 'text'); num.setAttribute('class', 'pj-marca__num'); num.setAttribute('y', '3'); num.textContent = String(orden);
        g.appendChild(aro); g.appendChild(punto); g.appendChild(num);
        mapa.marcas.appendChild(g);
        // Etiqueta pasajera sobre el mapa con la pareja (texto con textContent).
        var caja = mapaCaja.getBoundingClientRect(), et = nodo('span', 'pj-etiqueta', rotulo(par));
        et.style.left = Math.max(8, Math.min(caja.width - 8, c.pantalla.x - caja.left)) + 'px';
        et.style.top = Math.max(8, c.pantalla.y - caja.top) + 'px';
        et.style.setProperty('--pj-color', color);
        mapaCaja.appendChild(et);
        setTimeout(function () { et.remove(); }, reducido ? 1800 : 2400);
    }

    /* ------------------------------------------- Efectos: chispas y vuelo al mapa ------------------------------------------- */
    function chispas(el, color) {
        if (reducido) { return; }
        var c = centro(el), tonos = ['#ffd23d', '#ffffff', color, '#fff3b0'];
        for (var i = 0; i < 12; i++) {
            var s = nodo('span', 'pj-chispa');
            s.style.left = c.x + 'px'; s.style.top = c.y + 'px';
            s.style.setProperty('--a', (i * 30 + Math.random() * 20) + 'deg');
            s.style.setProperty('--d', (46 + Math.random() * 40) + 'px');
            s.style.background = tonos[i % tonos.length];
            capa.appendChild(s);
            setTimeout(s.remove.bind(s), 800);
        }
    }

    /** La ficha «A · B» sale de entre las dos cartas y vuela en arco hasta el departamento; al llegar, lo ilumina. */
    function volarAlMapa(a, b, par, color, orden, alLlegar) {
        var destino = mapa && !mapaZona.hidden ? cajaDe(par.depto) : null;
        if (reducido || !destino || !capa.animate) { iluminar(par, color, orden); if (alLlegar) { alLlegar(); } return; }
        var p0 = centro(a), p1 = centro(b), x0 = (p0.x + p1.x) / 2, y0 = (p0.y + p1.y) / 2;
        var x1 = destino.pantalla.x, y1 = destino.pantalla.y, xm = (x0 + x1) / 2, ym = Math.min(y0, y1) - 110;
        var ficha = nodo('span', 'pj-vuelo', rotulo(par));
        ficha.style.setProperty('--pj-color', color);
        capa.appendChild(ficha);
        var anim = ficha.animate([
            { transform: 'translate(' + x0 + 'px,' + y0 + 'px) translate(-50%,-50%) scale(1)', opacity: 1 },
            { transform: 'translate(' + xm + 'px,' + ym + 'px) translate(-50%,-50%) scale(1.08)', opacity: 1, offset: 0.5 },
            { transform: 'translate(' + x1 + 'px,' + y1 + 'px) translate(-50%,-50%) scale(0.25)', opacity: 0.35 }
        ], { duration: MS_VUELO, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'forwards' });
        anim.onfinish = function () { ficha.remove(); iluminar(par, color, orden); if (alLlegar) { alLlegar(); } };
    }

    /* ------------------------------------------- Cartas ------------------------------------------- */
    function limpiar() {
        if (partida) { partida.tiempos.forEach(clearTimeout); }
        partida = null;
        if (debug) { debug.partida = null; }
        tablero.textContent = '';
        tablero.classList.remove('is-repartiendo');
        capa.textContent = '';
        racha.classList.remove('is-visible');
        racha.textContent = '';
        memoriza.hidden = true;
        tablero.removeAttribute('data-fase');
        tablero.classList.remove('is-girando');
        reiniciarMapa(null);
        pintarCuenta();
    }

    function tarjeta(par, lado, tipo) {
        var b = nodo('button', 'pj-carta');
        b.type = 'button';
        b.dataset.par = par.id;
        b.setAttribute('aria-pressed', 'false');
        var cara = nodo('span', 'pj-carta__cara');
        var dorso = nodo('span', 'pj-carta__dorso');
        dorso.appendChild(nodo('span', 'pj-carta__emblema'));
        cara.appendChild(dorso);
        var frente = nodo('span', 'pj-carta__frente');
        if (tipo) { frente.appendChild(nodo('span', 'pj-carta__tipo', tipo)); }
        var dibujo = par.croquis === lado ? croquis(par.depto) : null;
        var texto = nodo('span', 'pj-carta__texto', dibujo ? '' : par[lado]);
        if (dibujo) { texto.classList.add('pj-carta__texto--croquis'); texto.appendChild(dibujo); b.classList.add('pj-carta--croquis'); }
        frente.appendChild(texto);
        frente.appendChild(nodo('span', 'pj-carta__sello'));
        cara.appendChild(frente);
        b.appendChild(cara);
        b.setAttribute('aria-label', 'Tarjeta cerrada');
        b._texto = dibujo ? NOMBRE_CROQUIS : par[lado];
        b._croquis = !!dibujo;
        b._par = par;
        b.addEventListener('click', function () { voltear(b); });
        return b;
    }

    function mostrar(b, abierta) {
        b.classList.toggle('is-abierta', abierta);
        b.setAttribute('aria-pressed', abierta ? 'true' : 'false');
        b.setAttribute('aria-label', abierta ? b._texto : 'Tarjeta cerrada');
    }

    /** Reinicia una animación de clase (sacudida, latido) aunque la clase ya estuviera. */
    function golpe(el, clase) { el.classList.remove(clase); void el.offsetWidth; el.classList.add(clase); }

    function voltear(b) {
        if (!partida || partida.bloqueado || b.classList.contains('is-abierta')) { return; } // doble clic o tarjeta ya abierta
        mostrar(b, true);
        partida.abiertas.push(b);
        if (partida.abiertas.length < 2) { return; }

        var a = partida.abiertas[0], c = partida.abiertas[1];
        partida.abiertas = [];
        if (a.dataset.par === c.dataset.par) { acertar(a, c); } else { fallar(a, c); }
    }

    function acertar(a, c) {
        var p = partida, par = a._par, orden = p.aciertos + 1, color = COLORES[p.aciertos % COLORES.length];
        [a, c].forEach(function (x) {
            x.style.setProperty('--pj-color', color);
            x.classList.add('is-acierto');
            golpe(x, 'is-latido');
            x.disabled = true;
            x.querySelector('.pj-carta__sello').textContent = String(orden);
        });
        p.aciertos++;
        p.racha++;
        p.hallados.push(nombreDepto(par));
        var dicho = a._croquis || c._croquis
            ? (a._croquis ? c._texto : a._texto) + ' con su croquis'
            : a._texto + ' con ' + c._texto;
        anunciar('¡Pareja! ' + dicho + '. Se ilumina ' + p.hallados[p.hallados.length - 1] + ' en el mapa.', 'ok');
        pintarHud();
        pintarRacha();
        pintarCuenta();
        chispas(a, color); chispas(c, color);
        sonar('ok', 0.29);
        reaccionar('acierto', centro(c));
        var ultima = p.aciertos === p.total;
        if (ultima) { p.bloqueado = true; }
        volarAlMapa(a, c, par, color, orden, ultima ? function () { if (partida === p) { celebrar(); } } : null);
    }

    function fallar(a, c) {
        var p = partida;
        p.fallos++;
        p.racha = 0;
        p.bloqueado = true;
        [a, c].forEach(function (x) { x.classList.add('is-fallo'); golpe(x, 'is-sacudida'); });
        anunciar(a._croquis || c._croquis
            ? (a._croquis ? c._texto : a._texto) + ' y ese croquis no van juntos.'
            : a._texto + ' y ' + c._texto + ' no van juntos.', 'bad');
        pintarHud();
        pintarRacha();
        sonar('over', 0.18);
        reaccionar('error', centro(c));
        luego(function () {
            [a, c].forEach(function (x) { x.classList.remove('is-fallo', 'is-sacudida'); mostrar(x, false); });
            p.bloqueado = false;
        }, MS_VER_FALLO);
    }

    /** Mapa completo: los departamentos hallados laten uno tras otro, aparece el rótulo y el fondo celebra; luego, resultados. */
    function celebrar() {
        mapaZona.classList.add('is-completo');
        anunciar('¡Encontraste todas las parejas! El mapa está completo.', 'ok');
        reaccionar('victoria');
        luego(terminar, reducido ? 400 : MS_CELEBRAR);
    }

    function terminar() {
        var p = partida;
        var pts = puntaje();
        var msg = pts >= p.total * PUNTOS_ACIERTO * 0.6
            ? '¡Felicidades! Encontraste las ' + p.total + ' parejas con ' + pts + ' puntos.'
            : '¡Lo lograste! Encontraste las ' + p.total + ' parejas con ' + pts + ' puntos. ¡Sigue practicando!';
        EvPartida.terminar(pts, msg, pts / (p.total * PUNTOS_ACIERTO));
    }

    /** Filas reales del tablero (las columnas las decide el CSS según el ancho): el alto de fila las usa para caber en pantalla. */
    function medirFilas() {
        var n = tablero.children.length;
        if (!n) { return; }
        var cols = raiz.getComputedStyle(tablero).gridTemplateColumns.split(' ').filter(Boolean).length || 4;
        tablero.style.setProperty('--filas', String(Math.ceil(n / cols)));
    }
    raiz.addEventListener('resize', medirFilas);

    /** Reparto: cada carta sale del centro del tablero hacia su sitio, una tras otra. */
    function repartir(cartas) {
        if (reducido) { return; }
        var t = tablero.getBoundingClientRect(), cx = t.left + t.width / 2, cy = t.top + t.height / 2;
        cartas.forEach(function (c, i) {
            var r = c.getBoundingClientRect();
            c.style.setProperty('--dx', Math.round(cx - (r.left + r.width / 2)) + 'px');
            c.style.setProperty('--dy', Math.round(cy - (r.top + r.height / 2)) + 'px');
            c.style.setProperty('--i', String(i));
        });
        tablero.classList.add('is-repartiendo');
        luego(function () { tablero.classList.remove('is-repartiendo'); }, cartas.length * 45 + 700);
    }

    /**
     * Fase de memorizar: muestra todas las cartas boca arriba (giro escalonado), cuenta atrás de MS_MEMORIZAR y las voltea.
     * Las cartas quedan bloqueadas hasta que termina; todo va con luego(), así que «Elegir otra categoría» lo cancela.
     */
    function memorizar(cartas, espera) {
        var p = partida;
        p.bloqueado = true;
        tablero.dataset.fase = 'memoriza';
        tablero.classList.add('is-girando');
        var segundos = Math.round(MS_MEMORIZAR / 1000);
        anunciar('Memoriza las cartas: se voltean en ' + segundos + ' segundos.', '');
        luego(function () {
            cartas.forEach(function (c) { mostrar(c, true); });
            memoriza.hidden = false;
            memoriza.style.setProperty('--pj-memo-ms', MS_MEMORIZAR + 'ms');
            golpe(memoriza, 'is-contando');
            var quedan = segundos;
            memoriza.querySelector('.pj-memoriza__num').textContent = String(quedan);
            (function tic() {
                if (quedan <= 0) { return; }
                luego(function () {
                    quedan--;
                    memoriza.querySelector('.pj-memoriza__num').textContent = String(Math.max(quedan, 0));
                    tic();
                }, 1000);
            }());
            luego(function () {
                memoriza.hidden = true;
                cartas.forEach(function (c) { mostrar(c, false); });
                luego(function () {
                    tablero.classList.remove('is-girando');
                    tablero.dataset.fase = 'juego';
                    p.bloqueado = false;
                    anunciar('¡A jugar! Encuentra las ' + p.total + ' parejas.', '');
                }, reducido ? 0 : cartas.length * MS_GIRO_ESCALON + 550);
            }, MS_MEMORIZAR);
        }, espera);
    }

    function empezar(categoria, nivel) {
        limpiar();
        var n = PAREJAS[nivel] || PAREJAS.Principiante;
        var elegidas = EvAzar.elegirSinRepetir('parejas:' + categoria + ':' + nivel, banco[categoria], n, function (p) { return p.id; });
        var tipos = TIPOS[categoria] || ['', ''];
        var cartas = [];
        elegidas.forEach(function (par) { cartas.push(tarjeta(par, 'a', tipos[0]), tarjeta(par, 'b', tipos[1])); });
        cartas = EvAzar.barajar(cartas);
        partida = { total: elegidas.length, aciertos: 0, fallos: 0, racha: 0, abiertas: [], bloqueado: false, tiempos: [], hallados: [], categoria: categoria };
        if (debug) { debug.partida = partida; }
        tablero.dataset.n = String(cartas.length);
        cartas.forEach(function (c) { tablero.appendChild(c); });
        medirFilas();
        contexto.textContent = nivel + ' · ' + categoria;
        reiniciarMapa(elegidas);
        cartas.forEach(function (c, i) { c.style.setProperty('--i', String(i)); });
        pintarHud();
        pintarCuenta();
        repartir(cartas);
        // Se muestran cuando el reparto ha terminado (sin reparto con movimiento reducido)
        memorizar(cartas, reducido ? 0 : cartas.length * 45 + 650);
        var primera = tablero.querySelector('button');
        if (primera) { primera.focus({ preventScroll: true }); }
    }

    if (debug) {
        debug.iluminados = function () { return mapa ? Array.prototype.map.call(mapa.svg.querySelectorAll('.is-hallado'), function (p) { return p.getAttribute('data-depto'); }) : []; };
    }

    Promise.all([
        fetch('datos.json').then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); }),
        cargarMapa()
    ])
        .then(function (res) {
            banco = res[0];
            (banco['Departamentos y capitales'] || []).forEach(function (par) { nombres[par.depto] = par.a; });
            // Sin mapa no hay croquis: esas categorías no se ofrecen
            if (!mapa) {
                Object.keys(banco).forEach(function (k) { if (banco[k].some(function (par) { return par.croquis; })) { delete banco[k]; } });
            }
            EvPartida.iniciar({
                juegoApi: 'Parejas',
                categorias: Object.keys(banco).map(function (nombre) { return { nombre: nombre, desc: banco[nombre].length + ' parejas en el banco' }; }),
                niveles: [
                    { nombre: 'Principiante', desc: '6 parejas', estrellas: 1 },
                    { nombre: 'Intermedio', desc: '8 parejas', estrellas: 2 },
                    { nombre: 'Experto', desc: '10 parejas', estrellas: 3 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { console.error('Parejas: no se pudieron cargar los datos', e); });
}(window));
