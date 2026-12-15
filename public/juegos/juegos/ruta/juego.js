/**
 * ruta/juego.js — «Ruta por Colombia» (2026-12-15).
 * =============================================================================
 * Mapa político con una mecánica de PLANEAR UN RECORRIDO: «Viaja de Nariño a La Guajira». Se elige un departamento VECINO
 * (que comparte límite con aquel donde se está) tras otro hasta llegar. Se aprenden la ubicación de los departamentos, sus
 * límites y sus capitales.
 *
 * Reglas:
 *   - 5 viajes por partida. Cada viaje empieza con 3 vidas.
 *   - Elegir un departamento que NO limita con el actual quita una vida (y no se viaja).
 *   - Al llegar (pasando por la parada obligatoria, si la hay) se gana 30 puntos más una bonificación de 20 que baja 5 por cada
 *     paso de más sobre la ruta más corta.
 *   - Sin vidas, el viaje se cierra mostrando la ruta más corta y se pasa al siguiente.
 *
 * Niveles: Principiante viajes de 2–3 pasos con todos los nombres en el mapa; Intermedio de 4–5 pasos y solo se ven los
 * nombres de la salida, la llegada y lo ya visitado; Experto de 5–7 pasos con una parada obligatoria y sin nombres (salvo
 * salida, llegada, parada y dónde se está).
 * Categorías (datos.json `categorias`, campo `modo`): cómo se elige el vecino — «mapa» (se toca en el mapa), «nombre» (etiquetas
 * de equipaje con nombres: los vecinos y algunos que no lo son) o «capital» (lo mismo con las capitales).
 *
 * Datos: datos.json `departamentos` = {id (el data-depto de mapa.svg), nombre, capital, region, vecinos[], punto [x, y]}.
 * Bogotá, D. C., se dibuja dentro de Cundinamarca y San Andrés queda fuera de las rutas (no tiene límites terrestres).
 *
 * Accesibilidad: en el modo mapa cada departamento es un botón (role=button, tabindex, aria-label con su nombre) en orden
 * alfabético; las etiquetas son <button>. Los avisos van a #np-estado (aria-live). Todo el texto se pinta con textContent.
 * =============================================================================
 */
(function (raiz, doc) {
    'use strict';

    var NIVELES = {
        Principiante: { min: 2, max: 3, nombres: 'todos', parada: false },
        Intermedio: { min: 4, max: 5, nombres: 'visitados', parada: false },
        Experto: { min: 5, max: 7, nombres: 'ninguno', parada: true }
    };
    var VIAJES = 5;
    var VIDAS = 3;
    var FIN_ESPERA = 3000; // ms que se ve la última ficha antes de pasar solo al resultado
    var BASE = 30;       // por llegar
    var BONO = 20;       // si la ruta es la más corta
    var POR_PASO = 5;    // lo que baja la bonificación por cada paso de más
    var SENUELOS = 3;    // etiquetas que no son vecinas (modos nombre y capital)
    var SVG = 'http://www.w3.org/2000/svg';
    var UNIDO = { bogota: 'cundinamarca' };   // trozos del mapa que se juegan como parte de otro departamento

    function $(id) { return doc.getElementById(id); }
    var mapaCaja = $('rt-mapa');
    var opcionesEl = $('rt-opciones');
    var ayudaEl = $('rt-ayuda');
    var billeteEl = $('rt-billete');
    var sellosEl = $('rt-sellos');
    var pasosEl = $('rt-pasos');
    var ficha = $('rt-ficha');
    var diario = $('rt-diario');
    var estadoEl = $('np-estado');
    var contexto = $('np-contexto');
    var vidasEl = $('np-vidas');
    var banco = null, deptos = {}, partida = null;
    var svgMapa = null, grupos = {}, capaRuta = null, capaMarcas = null, capaNombres = null, bus = null;

    function nodo(tag, clase, texto) {
        var e = doc.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }
    function svg(tag, attrs) {
        var e = doc.createElementNS(SVG, tag);
        Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
        return e;
    }
    function reducido() { return !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    function mundo() { return doc.body.getAttribute('data-world') || 'pradera'; }

    /* ------------------------------------------------ Fondo del mundo ------------------------------------------------ */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido() }) : null;
    function vestir(m) {
        var T = raiz.UbTableros;
        if (T) { doc.body.style.setProperty('--rt-acento', T.paleta(m).acento); }
    }
    vestir(mundo());
    new raiz.MutationObserver(function () {
        vestir(mundo());
        if (fondo) { fondo.cambiarMundo(mundo()); }
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    function sonar(nombre, volumen) {
        try {
            var a = new raiz.Audio('../sounds/' + nombre + '.mp3');
            a.volume = volumen;
            var p = a.play();
            if (p && p.catch) { p.catch(function () { /* sin permiso para sonar todavía */ }); }
        } catch (e) { /* sin audio */ }
    }

    /* ------------------------------------------------------ Grafo ------------------------------------------------------ */
    /** Distancias (en pasos) desde `a` a todos los departamentos y el anterior de cada uno en una ruta más corta. */
    function bfs(a) {
        var dist = {}, prev = {}, cola = [a];
        dist[a] = 0;
        while (cola.length) {
            var x = cola.shift();
            deptos[x].vecinos.forEach(function (y) {
                if (dist[y] === undefined) { dist[y] = dist[x] + 1; prev[y] = x; cola.push(y); }
            });
        }
        return { dist: dist, prev: prev };
    }
    var distancias = {};
    function dist(a, b) { return distancias[a].dist[b]; }
    /** Una ruta más corta de `a` a `b` (lista de ids, con los dos extremos). */
    function rutaCorta(a, b) {
        var r = [b], prev = distancias[a].prev;
        while (r[0] !== a) { r.unshift(prev[r[0]]); }
        return r;
    }
    function limita(a, b) { return deptos[a].vecinos.indexOf(b) !== -1; }

    /** Viajes posibles del nivel: pares (salida, llegada) a la distancia pedida, con su parada obligatoria en Experto. */
    function viajesDe(cfg) {
        var ids = Object.keys(deptos), lista = [];
        ids.forEach(function (a) {
            ids.forEach(function (b) {
                var d = dist(a, b);
                if (a !== b && d >= cfg.min && d <= cfg.max) { lista.push({ id: a + '>' + b, origen: a, destino: b }); }
            });
        });
        return lista;
    }
    function ponerParada(v) {
        var d = dist(v.origen, v.destino);
        var candidatas = Object.keys(deptos).filter(function (x) {
            if (x === v.origen || x === v.destino) { return false; }
            var a = dist(v.origen, x), b = dist(x, v.destino);
            // Que obligue a pensar la ruta: no está pegada a los extremos y el desvío es corto (hasta 2 pasos de más).
            return a >= 2 && b >= 2 && a + b <= d + 2;
        });
        v.parada = candidatas.length ? EvAzar.elegir(candidatas, 1)[0] : null;
    }

    /* ------------------------------------------------------- Mapa ------------------------------------------------------- */
    function montarMapa(texto) {
        var r = new raiz.DOMParser().parseFromString(texto, 'image/svg+xml').documentElement;
        if (!r || r.nodeName !== 'svg') { return; }
        svgMapa = doc.importNode(r, true);
        svgMapa.setAttribute('class', 'rt-mapa__svg');
        svgMapa.setAttribute('focusable', 'false');
        svgMapa.setAttribute('role', 'group');
        svgMapa.setAttribute('aria-labelledby', 'rt-titulo-mapa');
        var islas = svg('g', { 'class': 'rt-isla', 'aria-hidden': 'true' });
        Array.prototype.slice.call(svgMapa.querySelectorAll('path[data-depto]')).forEach(function (ruta) {
            var id = ruta.getAttribute('data-depto');
            id = UNIDO[id] || id;
            if (!deptos[id]) { islas.appendChild(ruta); return; }
            if (!grupos[id]) {
                grupos[id] = svg('g', { 'class': 'rt-depto', 'data-depto': id });
            }
            grupos[id].appendChild(ruta);
        });
        svgMapa.appendChild(islas);
        // En orden alfabético: así se recorren con Tab.
        Object.keys(grupos).sort(function (a, b) { return deptos[a].nombre.localeCompare(deptos[b].nombre, 'es'); })
            .forEach(function (id) { svgMapa.appendChild(grupos[id]); });
        capaRuta = svg('g', { 'class': 'rt-ruta', 'aria-hidden': 'true' });
        capaNombres = svg('g', { 'class': 'rt-nombres', 'aria-hidden': 'true' });
        capaMarcas = svg('g', { 'class': 'rt-marcas', 'aria-hidden': 'true' });
        // Bus: g.rt-bus (posición, CSS transform) > g.rt-bus__cuerpo (mira hacia donde va: .is-derecha lo voltea) >
        // g.rt-bus__salto (rebota al andar, salta al llegar, niega con un error) > texto 🚌; detrás, tres bocanadas de humo.
        bus = svg('g', { 'class': 'rt-bus', 'aria-hidden': 'true' });
        var cuerpoBus = svg('g', { 'class': 'rt-bus__cuerpo' });
        var salto = svg('g', { 'class': 'rt-bus__salto' });
        var humo = svg('g', { 'class': 'rt-bus__humo' });
        [0, 1, 2].forEach(function (i) { humo.appendChild(svg('circle', { 'class': 'rt-humo rt-humo--' + i, cx: 12, cy: 4, r: 3 })); });
        var icono = svg('text', { 'class': 'rt-bus__icono', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
        icono.textContent = '🚌';
        salto.appendChild(humo);
        salto.appendChild(icono);
        cuerpoBus.appendChild(salto);
        bus.appendChild(cuerpoBus);
        svgMapa.appendChild(capaRuta);
        svgMapa.appendChild(capaNombres);
        svgMapa.appendChild(capaMarcas);
        svgMapa.appendChild(bus);
        mapaCaja.appendChild(svgMapa);
    }

    function punto(id) {
        var d = deptos[id];
        if (d.punto) { return d.punto; }
        var b = grupos[id].getBBox();
        return [b.x + b.width / 2, b.y + b.height / 2];
    }

    function etiqueta(d) { return partida && partida.modo === 'capital' ? d.capital : d.nombre; }

    /** Qué nombres se ven en el mapa según el nivel: todos, los visitados o solo los marcados del viaje. */
    function nombreVisible(id) {
        var v = partida.viaje, cfg = partida.cfg;
        if (id === v.origen || id === v.destino || id === v.parada || id === v.actual) { return true; }
        if (cfg.nombres === 'todos') { return true; }
        if (cfg.nombres === 'visitados') { return v.ruta.indexOf(id) !== -1; }
        return false;
    }

    function pintarMapa() {
        var v = partida.viaje, modoMapa = partida.modo === 'mapa', cerrado = v.cerrado;
        Object.keys(grupos).forEach(function (id) {
            var g = grupos[id], d = deptos[id];
            g.classList.toggle('is-origen', id === v.origen);
            g.classList.toggle('is-destino', id === v.destino);
            g.classList.toggle('is-parada', id === v.parada);
            g.classList.toggle('is-actual', id === v.actual);
            g.classList.toggle('is-visitado', v.ruta.indexOf(id) !== -1);
            g.classList.toggle('is-pista', partida.cfg.nombres === 'todos' && !cerrado && limita(v.actual, id));
            var titulo = g.querySelector('title');
            if (modoMapa && !cerrado) {
                g.setAttribute('role', 'button');
                g.setAttribute('tabindex', '0');
                g.setAttribute('aria-label', etiqueta(d) + (id === v.actual ? ' (estás aquí)' : ''));
                // El cuadrito con el nombre al pasar el ratón solo cuando los nombres se ven.
                if (partida.cfg.nombres === 'todos') {
                    if (!titulo) { titulo = svg('title'); g.insertBefore(titulo, g.firstChild); }
                    titulo.textContent = etiqueta(d);
                } else if (titulo) { titulo.remove(); }
            } else {
                g.removeAttribute('role');
                g.removeAttribute('tabindex');
                g.removeAttribute('aria-label');
                if (titulo) { titulo.remove(); }
            }
        });
        // Nombres
        capaNombres.textContent = '';
        Object.keys(grupos).forEach(function (id) {
            if (!nombreVisible(id) && !cerrado) { return; }
            var p = punto(id), t = svg('text', { x: p[0], y: p[1] + 9, 'class': 'rt-nombre', 'text-anchor': 'middle' });
            t.textContent = etiqueta(deptos[id]);
            capaNombres.appendChild(t);
        });
        // Carretera: un tramo curvo por cada paso (asfalto, borde y línea del centro). El tramo recién hecho se TRAZA.
        capaRuta.textContent = '';
        if (v.solucion) {
            capaRuta.appendChild(svg('polyline', { 'class': 'rt-ruta__corta', points: v.solucion.map(function (id) { return punto(id).join(','); }).join(' ') }));
        }
        var ultimo = null;
        for (var i = 1; i < v.ruta.length; i++) {
            var d = curva(punto(v.ruta[i - 1]), punto(v.ruta[i]), i);
            var tramo = svg('g', { 'class': 'rt-carretera' });
            tramo.appendChild(svg('path', { 'class': 'rt-carretera__borde', d: d }));
            tramo.appendChild(svg('path', { 'class': 'rt-carretera__asfalto', d: d }));
            tramo.appendChild(svg('path', { 'class': 'rt-carretera__linea', d: d }));
            capaRuta.appendChild(tramo);
            ultimo = tramo;
        }
        // Marcas: salida, llegada y parada
        capaMarcas.textContent = '';
        marca(v.origen, '📍', 'rt-marca--origen');
        marca(v.destino, '🏁', 'rt-marca--destino');
        if (v.parada) { marca(v.parada, v.paradaHecha ? '✅' : '📌', 'rt-marca--parada'); }
        var b = punto(v.actual);
        if (v.tramoNuevo && ultimo && !reducido()) {
            trazar(ultimo);
            conducir(ultimo.querySelector('.rt-carretera__asfalto'));
        } else {
            colocarBus(b[0], b[1]);
        }
        v.tramoNuevo = false;
    }

    /** Tramo de carretera de `a` a `b`, un poco curvo (hacia un lado u otro según el paso `k`) para que parezca un camino. */
    function curva(a, b, k) {
        var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
        var giro = (k % 2 ? 1 : -1) * 0.18;
        return 'M' + a[0] + ' ' + a[1] + ' Q' + (mx - dy * giro).toFixed(1) + ' ' + (my + dx * giro).toFixed(1) + ' ' + b[0] + ' ' + b[1];
    }

    var RODAR = 900; // ms que tarda el bus en un tramo (y en trazarse la carretera)
    function colocarBus(x, y) { bus.style.transform = 'translate(' + x + 'px, ' + (y - 4) + 'px)'; }

    /** La carretera nueva se dibuja de un extremo al otro (asfalto y borde); la línea del centro aparece al final. */
    function trazar(tramo) {
        Array.prototype.forEach.call(tramo.querySelectorAll('path'), function (ruta) {
            var largo = ruta.getTotalLength();
            if (ruta.classList.contains('rt-carretera__linea')) {
                ruta.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: RODAR, easing: 'linear' });
                return;
            }
            ruta.style.strokeDasharray = largo + ' ' + largo;
            var a = ruta.animate([{ strokeDashoffset: largo }, { strokeDashoffset: 0 }], { duration: RODAR, easing: 'ease-in-out' });
            a.onfinish = function () { ruta.style.strokeDasharray = ''; };
        });
    }

    /** El bus recorre el tramo: sigue la curva, mira hacia donde va, rebota y echa humo; al final da un saltito. */
    function conducir(ruta) {
        var largo = ruta.getTotalLength(), marcos = [];
        for (var i = 0; i <= 16; i++) {
            var q = ruta.getPointAtLength(largo * i / 16);
            marcos.push({ transform: 'translate(' + q.x + 'px, ' + (q.y - 4) + 'px)' });
        }
        var ini = ruta.getPointAtLength(0), fin = ruta.getPointAtLength(largo);
        // El emoji 🚌 mira a la izquierda: se voltea si va hacia la derecha.
        bus.querySelector('.rt-bus__cuerpo').classList.toggle('is-derecha', fin.x > ini.x + 0.5);
        bus.classList.add('is-andando');
        colocarBus(fin.x, fin.y);
        var a = bus.animate(marcos, { duration: RODAR, easing: 'ease-in-out' });
        a.onfinish = function () {
            bus.classList.remove('is-andando');
            saltoBus('is-llega');
        };
    }
    function saltoBus(clase) {
        if (reducido()) { return; }
        var s2 = bus.querySelector('.rt-bus__salto');
        s2.classList.remove('is-llega', 'is-niega');
        void s2.getBoundingClientRect();
        s2.classList.add(clase);
    }
    function marca(id, icono, clase) {
        var p = punto(id), t = svg('text', { x: p[0] + 9, y: p[1] - 9, 'class': 'rt-marca ' + clase, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
        t.textContent = icono;
        capaMarcas.appendChild(t);
    }

    /* --------------------------------------------- Etiquetas (modos nombre y capital) --------------------------------------------- */
    function pintarOpciones() {
        opcionesEl.textContent = '';
        var v = partida.viaje;
        if (partida.modo === 'mapa' || v.cerrado) { opcionesEl.hidden = true; return; }
        opcionesEl.hidden = false;
        var nuevas = false;
        if (!v.opciones) {
            var vecinos = deptos[v.actual].vecinos.slice();
            var lejos = Object.keys(deptos).filter(function (x) { return dist(v.actual, x) === 2; });
            if (lejos.length < SENUELOS) {
                lejos = Object.keys(deptos).filter(function (x) { return x !== v.actual && !limita(v.actual, x); });
            }
            v.opciones = vecinos.concat(EvAzar.elegir(lejos, Math.min(SENUELOS, lejos.length)))
                .sort(function (a, b) { return etiqueta(deptos[a]).localeCompare(etiqueta(deptos[b]), 'es'); });
            v.descartadas = {};
            nuevas = true;
        }
        v.opciones.forEach(function (id, i) {
            var b = nodo('button', 'rt-etiqueta' + (nuevas ? ' is-entra' : ''));
            b.style.setProperty('--rt-i', String(i));
            b.type = 'button';
            b.setAttribute('data-depto', id);
            b.appendChild(nodo('span', 'rt-etiqueta__nombre', etiqueta(deptos[id])));
            if (partida.modo === 'capital') { b.setAttribute('aria-label', 'Viajar a ' + deptos[id].capital); }
            if (v.descartadas[id]) { b.disabled = true; b.classList.add('is-error'); }
            opcionesEl.appendChild(b);
        });
    }

    /* ------------------------------------------------------ Pasaporte ------------------------------------------------------ */
    function sello(id, n) {
        var d = deptos[id], li = nodo('li', 'rt-sello rt-sello--' + d.region.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase());
        li.style.setProperty('--rt-giro', (((n * 37) % 13) - 6) + 'deg');
        li.appendChild(nodo('span', 'rt-sello__num', String(n)));
        li.appendChild(nodo('span', 'rt-sello__nombre', d.nombre));
        li.appendChild(nodo('span', 'rt-sello__capital', d.capital));
        return li;
    }
    function pintarPasaporte() {
        var v = partida.viaje;
        sellosEl.textContent = '';
        v.ruta.forEach(function (id, i) { sellosEl.appendChild(sello(id, i + 1)); });
        pasosEl.textContent = v.pasos === 1 ? '1 paso' : v.pasos + ' pasos';
    }

    function oculto(texto) {
        var e = nodo('span', 'rt-billete__flecha', texto);
        e.setAttribute('aria-hidden', 'true');
        return e;
    }
    function pintarBillete() {
        var v = partida.viaje;
        billeteEl.textContent = '';
        billeteEl.appendChild(nodo('span', 'rt-billete__etiqueta', 'Viaje ' + v.numero + ' de ' + VIAJES));
        var linea = nodo('span', 'rt-billete__ruta');
        // Se ve «📍 Pasto → 🏁 Riohacha»; el lector de pantalla oye «De Pasto hasta Riohacha».
        linea.appendChild(nodo('span', 'rt-oculto', 'De '));
        linea.appendChild(oculto('📍 '));
        linea.appendChild(nodo('span', 'rt-billete__lugar', etiqueta(deptos[v.origen])));
        linea.appendChild(oculto(' → '));
        linea.appendChild(nodo('span', 'rt-oculto', ' hasta '));
        linea.appendChild(oculto('🏁 '));
        linea.appendChild(nodo('span', 'rt-billete__lugar', etiqueta(deptos[v.destino])));
        billeteEl.appendChild(linea);
        if (v.parada) {
            billeteEl.appendChild(nodo('span', 'rt-billete__parada', (v.paradaHecha ? '✅ ' : '📌 ') + 'Pasando por ' + etiqueta(deptos[v.parada])));
        }
    }

    function pintarAyuda() {
        var v = partida.viaje;
        if (v.cerrado) { ayudaEl.textContent = ''; return; }
        var aqui = etiqueta(deptos[v.actual]);
        ayudaEl.textContent = partida.modo === 'mapa'
            ? 'Estás en ' + aqui + '. Toca en el mapa un departamento que limite con él.'
            : partida.modo === 'capital'
                ? 'Estás en ' + aqui + '. ¿A qué capital vecina viajas?'
                : 'Estás en ' + aqui + '. ¿A qué departamento vecino viajas?';
    }

    function pintarVidas() {
        if (!vidasEl.children.length) {
            for (var i = 0; i < VIDAS; i++) { vidasEl.appendChild(nodo('span', 'rt-vida', '♥')); }
        }
        Array.prototype.forEach.call(vidasEl.children, function (c, i) { c.classList.toggle('is-perdida', i >= partida.viaje.vidas); });
        vidasEl.setAttribute('aria-label', 'Vidas: ' + partida.viaje.vidas);
    }

    function pintarTodo() {
        pintarBillete();
        pintarMapa();
        pintarOpciones();
        pintarPasaporte();
        pintarAyuda();
        pintarVidas();
    }

    function anunciar(texto, clase) {
        estadoEl.textContent = texto;
        estadoEl.classList.toggle('is-ok', clase === 'ok');
        estadoEl.classList.toggle('is-bad', clase === 'bad');
    }

    /* ------------------------------------------------------- Jugada ------------------------------------------------------- */
    function viajar(id) {
        var p = partida, v = p && p.viaje;
        if (!v || v.cerrado || !deptos[id] || id === v.actual) { return; }
        if (!limita(v.actual, id)) {
            v.vidas--;
            if (v.opciones) { v.descartadas[id] = true; }
            sonar('over', 0.25);
            sacudir(id);
            saltoBus('is-niega');
            anunciar(etiqueta(deptos[id]) + ' no limita con ' + etiqueta(deptos[v.actual]) + '. Pierdes una vida.', 'bad');
            pintarVidas();
            pintarOpciones();
            if (v.vidas <= 0) { cerrarViaje(false); } else { enfocarOpcion(); }
            return;
        }
        v.actual = id;
        v.ruta.push(id);
        v.tramoNuevo = true;
        v.pasos++;
        v.opciones = null;
        if (id === v.parada) { v.paradaHecha = true; }
        sonar('ok', 0.2);
        if (id === v.destino && (!v.parada || v.paradaHecha)) {
            cerrarViaje(true);
            return;
        }
        var falta = id === v.destino ? ' Todavía falta pasar por ' + etiqueta(deptos[v.parada]) + '.' : '';
        anunciar('Llegas a ' + etiqueta(deptos[id]) + '.' + falta, '');
        pintarTodo();
        enfocarOpcion();
    }

    function sacudir(id) {
        var el = partida.modo === 'mapa' ? grupos[id] : opcionesEl.querySelector('[data-depto="' + id + '"]');
        if (!el || reducido()) { return; }
        el.classList.remove('is-sacude');
        void el.getBoundingClientRect();
        el.classList.add('is-sacude');
    }

    /** Tras moverse con las etiquetas, el foco vuelve a la primera disponible (el botón pulsado ya no existe). */
    function enfocarOpcion() {
        if (partida.modo === 'mapa') { return; }
        var b = opcionesEl.querySelector('.rt-etiqueta:not([disabled])');
        if (b && doc.activeElement && (doc.activeElement === doc.body || !doc.activeElement.isConnected || opcionesEl.contains(doc.activeElement))) {
            b.focus({ preventScroll: true });
        }
    }

    function nombres(ruta) { return ruta.map(function (id) { return etiqueta(deptos[id]); }).join(' → '); }

    function cerrarViaje(llego) {
        var p = partida, v = p.viaje;
        v.cerrado = true;
        var pts = 0;
        if (llego) {
            pts = BASE + Math.max(0, BONO - POR_PASO * Math.max(0, v.pasos - v.minimo));
            p.llegadas++;
            sonar('ok', 0.4);
        } else {
            v.solucion = v.parada ? rutaCorta(v.origen, v.parada).concat(rutaCorta(v.parada, v.destino).slice(1)) : rutaCorta(v.origen, v.destino);
            anunciar('Te quedaste sin vidas en este viaje. Mira la ruta más corta en el mapa.', 'bad');
        }
        p.puntos += pts;
        p.idx++;
        EvPartida.actualizar({ puntaje: p.puntos });
        pintarTodo();
        diario.classList.add('is-cerrado');

        // Al llegar, la postal espera a que el bus termine su último tramo (sin espera con movimiento reducido).
        var espera = llego && !reducido() ? RODAR + 400 : 0;
        var corta = v.parada ? rutaCorta(v.origen, v.parada).concat(rutaCorta(v.parada, v.destino).slice(1)) : rutaCorta(v.origen, v.destino);
        ficha.textContent = '';
        ficha.classList.toggle('is-ok', llego);
        ficha.classList.toggle('is-bad', !llego);
        ficha.appendChild(nodo('p', 'rt-ficha__eyebrow', llego ? '¡Viaje completo! +' + pts + ' puntos' : 'Sin vidas en este viaje'));
        var titulo = nodo('h2', 'rt-ficha__titulo', llego ? 'Llegaste a ' + etiqueta(deptos[v.destino]) : 'Así se llegaba a ' + etiqueta(deptos[v.destino]));
        titulo.id = 'rt-ficha-titulo';
        titulo.tabIndex = -1;
        ficha.appendChild(titulo);
        var dl = nodo('dl', 'rt-ficha__datos');
        if (llego) {
            fila(dl, 'Tu ruta', nombres(v.ruta) + ' (' + v.pasos + (v.pasos === 1 ? ' paso)' : ' pasos)'));
        }
        fila(dl, v.pasos > v.minimo || !llego ? 'La más corta' : 'Ruta más corta', nombres(corta) + ' (' + v.minimo + ' pasos)');
        fila(dl, 'Capital de llegada', deptos[v.destino].capital + ' · región ' + deptos[v.destino].region);
        ficha.appendChild(dl);
        if (llego) {
            ficha.appendChild(nodo('p', 'rt-ficha__nota', v.pasos <= v.minimo ? '¡Ruta perfecta: no sobró ningún paso!' : 'Te sobraron ' + (v.pasos - v.minimo) + ' paso(s): la bonificación baja 5 por cada uno.'));
        }
        var fin = p.idx >= VIAJES;
        if (fin) {
            // Última ficha: sin botón; el resultado llega solo (FIN_ESPERA ms) mientras se lee la ficha.
            var cierre = nodo('p', 'rt-ficha__cierre', 'Preparando tu resultado…');
            cierre.appendChild(nodo('span', 'rt-ficha__barra'));
            ficha.appendChild(cierre);
            raiz.setTimeout(function () { if (partida === p) { finalizar(); } }, espera + FIN_ESPERA);
        } else {
            var seguir = nodo('button', 'ev-btn rt-ficha__seguir', 'Siguiente viaje');
            seguir.type = 'button';
            seguir.id = 'rt-siguiente';
            seguir.addEventListener('click', function () {
                if (partida !== p) { return; }
                nuevoViaje();
            });
            ficha.appendChild(seguir);
        }
        function mostrar() {
            if (partida !== p) { return; }
            ficha.hidden = false;
            titulo.focus({ preventScroll: true });
        }
        if (espera) { raiz.setTimeout(mostrar, espera); } else { mostrar(); }
    }
    function fila(dl, termino, valor) {
        dl.appendChild(nodo('dt', '', termino));
        dl.appendChild(nodo('dd', '', valor));
    }

    function nuevoViaje() {
        var p = partida, base = p.viajes[p.idx];
        var v = { numero: p.idx + 1, origen: base.origen, destino: base.destino, parada: null, paradaHecha: false };
        if (p.cfg.parada) { ponerParada(v); }
        v.minimo = v.parada ? dist(v.origen, v.parada) + dist(v.parada, v.destino) : dist(v.origen, v.destino);
        v.actual = v.origen;
        v.ruta = [v.origen];
        v.pasos = 0;
        v.vidas = VIDAS;
        v.cerrado = false;
        v.opciones = null;
        v.solucion = null;
        p.viaje = v;
        ficha.hidden = true;
        ficha.textContent = '';
        diario.classList.remove('is-cerrado');
        pintarTodo();
        EvPartida.actualizar({ texto: 'Viaje ' + (p.idx + 1) + ' de ' + VIAJES, puntaje: p.puntos });
        anunciar('Viaje ' + (p.idx + 1) + ': de ' + etiqueta(deptos[v.origen]) + ' a ' + etiqueta(deptos[v.destino]) +
            (v.parada ? ', pasando por ' + etiqueta(deptos[v.parada]) : '') + '.', '');
    }

    function finalizar() {
        var p = partida;
        if (!p || p.terminada) { return; }
        p.terminada = true;
        var msg = 'Completaste ' + p.llegadas + ' de ' + VIAJES + ' viajes. Conseguiste ' + p.puntos + ' puntos.';
        EvPartida.terminar(p.puntos, msg, Math.min(1, p.puntos / (VIAJES * (BASE + BONO))));
    }

    function limpiar() {
        partida = null;
        opcionesEl.textContent = '';
        sellosEl.textContent = '';
        billeteEl.textContent = '';
        ayudaEl.textContent = '';
        vidasEl.textContent = '';
        ficha.hidden = true;
        ficha.textContent = '';
        diario.classList.remove('is-cerrado');
        if (capaRuta) { capaRuta.textContent = ''; capaMarcas.textContent = ''; capaNombres.textContent = ''; }
    }

    function empezar(categoria, nivel) {
        limpiar();
        var cfg = NIVELES[nivel] || NIVELES.Principiante;
        var viajes = EvAzar.elegirSinRepetir('ruta:' + nivel, viajesDe(cfg), VIAJES, function (v) { return v.id; });
        partida = {
            cfg: cfg, modo: banco.categorias[categoria].modo, viajes: viajes,
            idx: 0, puntos: 0, llegadas: 0, viaje: null, terminada: false
        };
        diario.setAttribute('data-modo', partida.modo);
        // La pregunta va junto a lo que se toca: bajo el mapa, o sobre las etiquetas en los modos nombre y capital.
        if (partida.modo === 'mapa') { mapaCaja.after(ayudaEl); } else { opcionesEl.before(ayudaEl); }
        contexto.textContent = nivel + ' · ' + categoria;
        nuevoViaje();
    }

    /* ------------------------------------------------- Ratón, toque y teclado ------------------------------------------------- */
    mapaCaja.addEventListener('click', function (e) {
        if (!partida || partida.modo !== 'mapa') { return; }
        var g = e.target && e.target.closest ? e.target.closest('.rt-depto') : null;
        if (g) { viajar(g.getAttribute('data-depto')); }
    });
    mapaCaja.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') { return; }
        var g = e.target && e.target.closest ? e.target.closest('.rt-depto[role="button"]') : null;
        if (!g) { return; }
        e.preventDefault();
        var id = g.getAttribute('data-depto');
        viajar(id);
        // El foco se queda en el departamento al que se llegó (o en el que se intentó).
        var otro = grupos[partida && partida.viaje && !partida.viaje.cerrado ? partida.viaje.actual : id];
        if (otro && otro.getAttribute('tabindex') === '0') { otro.focus(); }
    });
    // La entrada de las etiquetas se hace una sola vez (si no, volvería a empezar al dejar de pasar el ratón).
    // También si se cancela (p. ej. una regla que cambie la animación): la clase no debe quedarse puesta.
    ['animationend', 'animationcancel'].forEach(function (tipo) {
        opcionesEl.addEventListener(tipo, function (e) {
            if (e.animationName === 'rt-etiqueta-entra' && e.target.classList) { e.target.classList.remove('is-entra'); }
        });
    });
    opcionesEl.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.rt-etiqueta') : null;
        if (b && !b.disabled) { viajar(b.getAttribute('data-depto')); }
    });

    Promise.all([
        fetch('datos.json').then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); }),
        fetch('mapa.svg').then(function (r) { if (!r.ok) { throw new Error('mapa.svg ' + r.status); } return r.text(); })
    ]).then(function (res) {
        banco = res[0];
        banco.departamentos.forEach(function (d) { deptos[d.id] = d; });
        Object.keys(deptos).forEach(function (id) { distancias[id] = bfs(id); });
        montarMapa(res[1]);
        EvPartida.iniciar({
            juegoApi: 'Ruta por Colombia',
            categorias: Object.keys(banco.categorias).map(function (nombre) {
                return { nombre: nombre, desc: banco.categorias[nombre].desc };
            }),
            niveles: [
                { nombre: 'Principiante', desc: 'Viajes cortos (2 o 3 pasos) · todos los nombres en el mapa', estrellas: 1 },
                { nombre: 'Intermedio', desc: 'Viajes medianos (4 o 5 pasos) · solo los nombres por donde pasas', estrellas: 2 },
                { nombre: 'Experto', desc: 'Viajes largos con una parada obligatoria · sin nombres', estrellas: 3 }
            ],
            alEmpezar: empezar,
            alCancelar: limpiar
        });
    }).catch(function (e) { raiz.console.error('Ruta por Colombia: no se pudieron cargar los datos', e); });
}(window, document));
