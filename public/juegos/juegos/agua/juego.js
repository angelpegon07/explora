/**
 * agua/juego.js — «Haz llegar el agua» (2026-12-15).
 * =============================================================================
 * Hidrografía de Colombia con una mecánica de girar piezas. El agua nace en la montaña (a la izquierda del tablero) y hay que
 * girar los tramos del río para llevarla hasta SU vertiente, que espera en el borde junto a otras: Caribe, Pacífico, Orinoco,
 * Amazonas o Catatumbo. Saber a qué vertiente va cada río es lo que se aprende.
 *
 * Reglas:
 *   - 5 tableros por partida. Cada tablero empieza con 3 vidas.
 *   - Tocar un tramo lo gira 90° a la derecha. El agua corre sola por los tramos conectados (se ve en azul).
 *   - Si el agua llega a una vertiente que NO es la del río, se pierde una vida (una vez por vertiente).
 *   - Si llega a la suya, el río queda resuelto. Con todos los ríos del tablero resueltos se ve su ficha y se sigue.
 *   - Sin vidas, el tablero se cierra mostrando el camino correcto y se pasa al siguiente.
 *   - Puntos por río: 30, más 20 de bonificación que baja 2 por cada giro de más sobre el mínimo del tablero.
 *
 * Niveles: Principiante 4×4 con 2 vertientes en el borde; Intermedio 5×5 con 3; Experto 6×6, DOS ríos a la vez y 4 vertientes.
 * Categorías (datos.json `categorias`): qué ríos salen (grupos «grandes» y/o «regiones»).
 *
 * Tablero: se GENERA a partir de una solución (un camino al azar desde cada fuente hasta su vertiente, sin cruzarse) y luego
 * se desordena: siempre tiene solución. Los demás tramos son de relleno (rectos, curvas y tes) al azar. Es un esquema, no el
 * trazado real del río (se dice en pantalla).
 *
 * Tramos: máscara de lados abiertos N=1, E=2, S=4, O=8. Formas base: recto (N+S), curva (N+E), te (N+E+S); el giro (0-3) las
 * rota en el sentido del reloj. El agua entra por el lado oeste de la casilla de su fuente y se extiende por los lados que
 * coinciden entre vecinos (inundar).
 *
 * Accesibilidad: los tramos son botones con foco itinerante (flechas para moverse, Intro o Espacio para girar) y su
 * aria-label dice su fila, columna, forma, lados abiertos y si lleva agua. Los avisos van a #np-estado (aria-live). Con
 * prefers-reduced-motion los tramos giran sin animación (lo resuelve la piel CSS). Todo el texto se pinta con textContent.
 * =============================================================================
 */
(function (raiz, doc) {
    'use strict';

    var NIVELES = {
        Principiante: { lado: 4, rios: 1, salidas: 2 },
        Intermedio: { lado: 5, rios: 1, salidas: 3 },
        Experto: { lado: 6, rios: 2, salidas: 4 }
    };
    var TABLEROS = 5;
    var VIDAS = 3;
    var FIN_ESPERA = 3000; // ms que se ve la última ficha antes de pasar solo al resultado
    var BASE = 30;      // por río resuelto
    var BONO = 20;      // por río, si no sobran giros
    var POR_GIRO = 2;   // lo que baja la bonificación por cada giro de más

    var N = 1, E = 2, S = 4, O = 8;
    var LADOS = [N, E, S, O];
    var PASO = {}; PASO[N] = [-1, 0]; PASO[E] = [0, 1]; PASO[S] = [1, 0]; PASO[O] = [0, -1];
    var OPUESTO = {}; OPUESTO[N] = S; OPUESTO[E] = O; OPUESTO[S] = N; OPUESTO[O] = E;
    var NOMBRE_LADO = {}; NOMBRE_LADO[N] = 'norte'; NOMBRE_LADO[E] = 'este'; NOMBRE_LADO[S] = 'sur'; NOMBRE_LADO[O] = 'oeste';
    var FORMAS = { recto: N | S, curva: N | E, te: N | E | S };
    var NOMBRE_FORMA = { recto: 'tramo recto', curva: 'tramo curvo', te: 'tramo en te' };
    var SVG = 'http://www.w3.org/2000/svg';

    function $(id) { return doc.getElementById(id); }
    var tableroEl = $('ag-tablero');
    var riosEl = $('ag-rios');
    var girosEl = $('ag-giros');
    var ficha = $('ag-ficha');
    var mesa = $('ag-mesa');
    var estadoEl = $('np-estado');
    var contexto = $('np-contexto');
    var vidasEl = $('np-vidas');
    var banco = null;
    var partida = null;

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
    function mundo() { return doc.body.getAttribute('data-world') || 'montana'; }
    function azar(n) { return Math.floor(Math.random() * n); }

    /* ------------------------------------------------ Marco y fondo del mundo ------------------------------------------------ */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido() }) : null;
    function vestir(m) {
        var T = raiz.UbTableros, est = doc.body.style;
        if (!T) { return; }
        var lado = 480, pal = T.paleta(m);
        est.setProperty('--ag-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--ag-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--ag-fondo', pal.fondo);
        est.setProperty('--ag-acento', pal.acento);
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

    /* ------------------------------------------------------ Tramos ------------------------------------------------------ */
    function rotar(m) { return ((m << 1) | (m >> 3)) & 15; }
    function rotarVeces(m, k) { for (var i = 0; i < k; i++) { m = rotar(m); } return m; }
    function mascara(t) { return rotarVeces(FORMAS[t.forma], t.giro); }
    /** Forma y giro de un tramo con lados abiertos `m` (dos o tres lados). */
    function formaDe(m) {
        var formas = Object.keys(FORMAS);
        for (var i = 0; i < formas.length; i++) {
            for (var g = 0; g < 4; g++) { if (rotarVeces(FORMAS[formas[i]], g) === m) { return { forma: formas[i], giro: g }; } }
        }
        return null;
    }
    /** Giros a la derecha que lleva pasar del tramo `t` a los lados `m` (o -1 si no se puede). */
    function girosHasta(t, m) {
        for (var k = 0; k < 4; k++) { if (rotarVeces(mascara(t), k) === m) { return k; } }
        return -1;
    }
    function direccion(a, b) {
        var df = b[0] - a[0], dc = b[1] - a[1];
        for (var i = 0; i < LADOS.length; i++) { if (PASO[LADOS[i]][0] === df && PASO[LADOS[i]][1] === dc) { return LADOS[i]; } }
        return 0;
    }

    /* ----------------------------------------------------- Generador ----------------------------------------------------- */
    /** Camino al azar sin repetir casillas desde `ini` hasta `meta` (casilla), con largo entre `min` y `max`. */
    function buscarCamino(n, ini, meta, ocupado, min, max) {
        var visto = {}, ruta = [], pasos = 0;
        function clave(f, c) { return f * n + c; }
        function dfs(f, c) {
            if (++pasos > 4000) { return false; }
            visto[clave(f, c)] = true;
            ruta.push([f, c]);
            if (f === meta[0] && c === meta[1]) {
                if (ruta.length >= min) { return true; }
            } else if (ruta.length < max) {
                var dirs = EvAzar.barajar(LADOS.slice());
                for (var i = 0; i < dirs.length; i++) {
                    var nf = f + PASO[dirs[i]][0], nc = c + PASO[dirs[i]][1];
                    if (nf < 0 || nc < 0 || nf >= n || nc >= n || visto[clave(nf, nc)] || ocupado[clave(nf, nc)]) { continue; }
                    var esMeta = nf === meta[0] && nc === meta[1];
                    if (esMeta && ruta.length + 1 < min) { continue; }
                    if (dfs(nf, nc)) { return true; }
                }
            }
            visto[clave(f, c)] = false;
            ruta.pop();
            return false;
        }
        return dfs(ini[0], ini[1]) ? ruta : null;
    }

    /** Lugares del borde (norte, este y sur) donde puede esperar una vertiente: casilla + lado por el que se sale. */
    function bordes(n) {
        var b = [], i;
        for (i = 0; i < n; i++) { b.push({ f: 0, c: i, lado: N }); }
        for (i = 0; i < n; i++) { b.push({ f: i, c: n - 1, lado: E }); }
        for (i = 0; i < n; i++) { b.push({ f: n - 1, c: i, lado: S }); }
        return b;
    }

    /**
     * Tablero para los ríos `rios` (1 o 2, de vertientes distintas). Devuelve
     * { n, celdas[f][c] = {forma, giro, vuelta}, fuentes[k] = {f, rio}, salidas[] = {id, f, c, lado, vertiente},
     *   caminos[k] = [{f, c, forma, giro}], minimo }.
     */
    function generar(cfg, rios) {
        var n = cfg.lado, vertientes = Object.keys(banco.vertientes);
        for (var intento = 0; intento < 300; intento++) {
            var filas = EvAzar.barajar(Array.apply(null, Array(n)).map(function (_, i) { return i; })).slice(0, rios.length);
            // Las vertientes de los ríos y otras distintas para completar.
            var propias = rios.map(function (r) { return r.vertiente; });
            var otras = EvAzar.barajar(vertientes.filter(function (v) { return propias.indexOf(v) === -1; }));
            var lista = EvAzar.barajar(propias.concat(otras.slice(0, cfg.salidas - propias.length)));
            // Lugares en el borde, en casillas distintas y no pegadas entre sí.
            var lugares = [], usados = {};
            EvAzar.barajar(bordes(n)).forEach(function (b) {
                if (lugares.length >= lista.length) { return; }
                // Ninguna vertiente junto a una fuente: se vería de lejos que no puede ser (o que sí).
                if (filas.some(function (f) { return Math.abs(f - b.f) + b.c < 3; })) { return; }
                var cerca = Object.keys(usados).some(function (k) {
                    var u = usados[k];
                    return Math.abs(u.f - b.f) + Math.abs(u.c - b.c) < 2;
                });
                if (cerca) { return; }
                usados[b.f * n + b.c] = b;
                lugares.push(b);
            });
            if (lugares.length < lista.length) { continue; }
            var salidas = lugares.map(function (b, i) { return { id: 's' + i, f: b.f, c: b.c, lado: b.lado, vertiente: lista[i] }; });

            // Un camino por río, sin cruzarse ni pasar por la casilla de la otra fuente.
            var ocupado = {}, caminos = [], ok = true;
            filas.forEach(function (f) { ocupado[f * n] = true; });
            for (var k = 0; k < rios.length && ok; k++) {
                var meta = salidas.filter(function (s) { return s.vertiente === rios[k].vertiente; })[0];
                ocupado[filas[k] * n] = false;
                var max = rios.length > 1 ? Math.ceil(n * n * 0.42) : Math.ceil(n * n * 0.6);
                var ruta = buscarCamino(n, [filas[k], 0], [meta.f, meta.c], ocupado, n, max);
                ocupado[filas[k] * n] = true;
                if (!ruta) { ok = false; break; }
                var tramo = ruta.map(function (p, i) {
                    var entra = i === 0 ? O : direccion(p, ruta[i - 1]);
                    var sale = i === ruta.length - 1 ? meta.lado : direccion(p, ruta[i + 1]);
                    var fg = formaDe(entra | sale);
                    return { f: p[0], c: p[1], forma: fg.forma, giro: fg.giro };
                });
                tramo.forEach(function (t) { ocupado[t.f * n + t.c] = true; });
                caminos.push(tramo);
            }
            if (!ok) { continue; }

            var t = { n: n, celdas: [], fuentes: filas.map(function (f, k) { return { f: f, rio: rios[k] }; }), salidas: salidas, caminos: caminos };
            for (var f = 0; f < n; f++) {
                t.celdas.push([]);
                for (var c = 0; c < n; c++) {
                    var r = Math.random();
                    t.celdas[f].push({ forma: r < 0.35 ? 'recto' : r < 0.82 ? 'curva' : 'te', giro: azar(4), vuelta: 0 });
                }
            }
            caminos.forEach(function (tramo) {
                tramo.forEach(function (p) { t.celdas[p.f][p.c] = { forma: p.forma, giro: p.giro, vuelta: 0 }; });
            });
            // Todas las vertientes deben poder recibir el agua de cada río con las formas que hay: así ninguna se descarta
            // solo por estar donde el agua no puede llegar.
            var posibles = salidas.every(function (sa) {
                return t.fuentes.every(function (_, k) { return alcanzable(t, k, sa); });
            });
            if (!posibles) { continue; }
            if (desordenar(t)) { return t; }
        }
        throw new Error('No se pudo generar el tablero');
    }

    /**
     * ¿Puede el agua de la fuente `k` llegar a la vertiente `sa` girando los tramos? Recorre estados (casilla, lado por el
     * que entra el agua): en cada tramo prueba sus 4 giros que tengan abierto ese lado.
     */
    function alcanzable(t, k, sa) {
        var n = t.n, visto = {}, cola = [];
        function entrar(f, c, desde) {
            var clave = (f * n + c) * 16 + desde;
            if (f < 0 || c < 0 || f >= n || c >= n || visto[clave]) { return; }
            visto[clave] = true;
            cola.push([f, c, desde]);
        }
        entrar(t.fuentes[k].f, 0, O);
        while (cola.length) {
            var e = cola.shift(), cel = t.celdas[e[0]][e[1]];
            for (var g = 0; g < 4; g++) {
                var m = rotarVeces(FORMAS[cel.forma], g);
                if (!(m & e[2])) { continue; }
                for (var i = 0; i < LADOS.length; i++) {
                    var d = LADOS[i];
                    if (d === e[2] || !(m & d)) { continue; }
                    if (e[0] === sa.f && e[1] === sa.c && d === sa.lado) { return true; }
                    entrar(e[0] + PASO[d][0], e[1] + PASO[d][1], OPUESTO[d]);
                }
            }
        }
        return false;
    }

    /** Desordena los tramos del camino (y los demás) hasta que el agua no llegue a ninguna vertiente; calcula el mínimo de giros. */
    function desordenar(t) {
        for (var vez = 0; vez < 60; vez++) {
            var minimo = 0;
            t.celdas.forEach(function (fila) { fila.forEach(function (cel) { cel.giro = azar(4); }); });
            t.caminos.forEach(function (tramo) {
                tramo.forEach(function (p) {
                    var cel = t.celdas[p.f][p.c], sol = rotarVeces(FORMAS[p.forma], p.giro);
                    if (mascara(cel) === sol) { cel.giro = (cel.giro + 1) % 4; }
                    minimo += girosHasta(cel, sol);
                });
            });
            var limpio = t.fuentes.every(function (_, k) { return inundar(t, k).llega.length === 0; });
            if (limpio) {
                t.minimo = minimo;
                t.celdas.forEach(function (fila) { fila.forEach(function (cel) { cel.vuelta = cel.giro; }); });
                return true;
            }
        }
        return false;
    }

    /** Por dónde corre el agua de la fuente `k`: casillas mojadas (claves f*n+c) e ids de las vertientes a las que llega. */
    function inundar(t, k) {
        var n = t.n, moja = {}, llega = {}, cola = [];
        function entrar(f, c, desde) {
            if (f < 0 || c < 0 || f >= n || c >= n || moja[f * n + c]) { return; }
            if (!(mascara(t.celdas[f][c]) & desde)) { return; }
            moja[f * n + c] = true;
            cola.push([f, c]);
        }
        entrar(t.fuentes[k].f, 0, O);
        while (cola.length) {
            var p = cola.shift(), m = mascara(t.celdas[p[0]][p[1]]);
            for (var i = 0; i < LADOS.length; i++) {
                var d = LADOS[i];
                if (!(m & d)) { continue; }
                var nf = p[0] + PASO[d][0], nc = p[1] + PASO[d][1];
                if (nf < 0 || nc < 0 || nf >= n || nc >= n) {
                    t.salidas.forEach(function (s) { if (s.f === p[0] && s.c === p[1] && s.lado === d) { llega[s.id] = true; } });
                } else {
                    entrar(nf, nc, OPUESTO[d]);
                }
            }
        }
        return { moja: moja, llega: Object.keys(llega) };
    }

    /* ---------------------------------------------------- Pintar el tablero ---------------------------------------------------- */
    /** Dibujo de un tramo en su forma base (giro 0); el giro lo pone la piel con --ag-vuelta. */
    function dibujoTramo(forma) {
        var s = svg('svg', { viewBox: '0 0 100 100', 'class': 'ag-tramo__svg', 'aria-hidden': 'true', focusable: 'false' });
        s.appendChild(svg('rect', { 'class': 'ag-tramo__suelo', x: '0', y: '0', width: '100', height: '100', rx: '10' }));
        var g = svg('g', { 'class': 'ag-tramo__giro' });
        var brazos = { recto: ['M50 50V-4', 'M50 50V104'], curva: ['M50 50V-4', 'M50 50H104'], te: ['M50 50V-4', 'M50 50H104', 'M50 50V104'] }[forma];
        ['ag-tramo__orilla', 'ag-tramo__cauce'].forEach(function (capa) {
            brazos.forEach(function (d) { g.appendChild(svg('path', { 'class': capa, d: d })); });
            g.appendChild(svg('circle', { 'class': capa + ' ag-tramo__nudo', cx: '50', cy: '50', r: capa === 'ag-tramo__orilla' ? '19' : '12' }));
        });
        s.appendChild(g);
        return s;
    }

    function celdaEl(f, c) { return tableroEl.querySelector('.ag-tramo[data-f="' + f + '"][data-c="' + c + '"]'); }

    function pintarTablero() {
        var t = partida.tablero, n = t.n;
        tableroEl.textContent = '';
        tableroEl.style.setProperty('--ag-n', String(n));
        for (var i = 0; i < n + 2; i++) {
            for (var j = 0; j < n + 2; j++) {
                var f = i - 1, c = j - 1;
                if (f >= 0 && f < n && c >= 0 && c < n) {
                    tableroEl.appendChild(botonTramo(f, c));
                } else {
                    tableroEl.appendChild(bordeEl(f, c, n));
                }
            }
        }
        var primero = celdaEl(0, 0);
        if (primero) { primero.tabIndex = 0; }
    }

    function botonTramo(f, c) {
        var cel = partida.tablero.celdas[f][c];
        var b = nodo('button', 'ag-tramo');
        b.type = 'button';
        b.tabIndex = -1;
        b.dataset.f = String(f);
        b.dataset.c = String(c);
        b.dataset.forma = cel.forma;
        b.style.setProperty('--ag-vuelta', String(cel.vuelta));
        b.appendChild(dibujoTramo(cel.forma));
        return b;
    }

    /** El nevado donde nace el río: montaña con nieve y un hilo de agua que baja hacia el tablero. */
    function montana() {
        var s = svg('svg', { viewBox: '0 0 100 100', 'class': 'ag-fuente__montana', 'aria-hidden': 'true', focusable: 'false' });
        s.appendChild(svg('path', { 'class': 'ag-fuente__roca', d: 'M4 92 L38 22 L54 46 L66 30 L98 92 Z' }));
        s.appendChild(svg('path', { 'class': 'ag-fuente__sombra', d: 'M38 22 L54 46 L46 92 L4 92 Z' }));
        s.appendChild(svg('path', { 'class': 'ag-fuente__nieve', d: 'M38 22 L48 38 L42 36 L36 42 L30 37 Z M66 30 L74 45 L68 43 L63 47 L59 41 Z' }));
        s.appendChild(svg('path', { 'class': 'ag-fuente__hilo', d: 'M44 40 C50 58 40 66 58 76 S84 80 104 80' }));
        return s;
    }

    /** Casilla del marco: la fuente (oeste), una vertiente (norte, este o sur) o nada. */
    function bordeEl(f, c, n) {
        var t = partida.tablero, caja = nodo('div', 'ag-borde');
        caja.setAttribute('aria-hidden', 'true');
        if (c === -1 && f >= 0 && f < n) {
            t.fuentes.forEach(function (fu, k) {
                if (fu.f !== f) { return; }
                caja.className = 'ag-borde ag-fuente ag-fuente--' + (k + 1);
                caja.appendChild(montana());
                caja.appendChild(nodo('span', 'ag-fuente__nombre', fu.rio.nombre));
            });
            return caja;
        }
        t.salidas.forEach(function (s) {
            var aqui = (s.lado === N && f === -1 && c === s.c) || (s.lado === S && f === n && c === s.c) || (s.lado === E && c === n && f === s.f);
            if (!aqui) { return; }
            var v = banco.vertientes[s.vertiente];
            caja.className = 'ag-borde ag-salida ag-salida--' + NOMBRE_LADO[s.lado];
            caja.dataset.salida = s.id;
            caja.dataset.vertiente = s.vertiente;
            caja.appendChild(nodo('span', 'ag-salida__icono', v.icono));
            caja.appendChild(nodo('span', 'ag-salida__nombre', v.corto));
        });
        return caja;
    }

    /** Agua, nombres accesibles y estado de las vertientes según el tablero actual. */
    function pintarAgua(inundaciones) {
        var t = partida.tablero, n = t.n;
        for (var f = 0; f < n; f++) {
            for (var c = 0; c < n; c++) {
                var b = celdaEl(f, c), cel = t.celdas[f][c], rio = -1;
                inundaciones.forEach(function (inu, k) { if (rio === -1 && inu.moja[f * n + c]) { rio = k; } });
                b.classList.toggle('is-agua', rio !== -1);
                b.classList.toggle('is-agua-2', rio === 1);
                var abiertos = LADOS.filter(function (d) { return mascara(cel) & d; }).map(function (d) { return NOMBRE_LADO[d]; });
                b.setAttribute('aria-label', 'Fila ' + (f + 1) + ', columna ' + (c + 1) + ': ' + NOMBRE_FORMA[cel.forma] +
                    ', abierto al ' + abiertos.slice(0, -1).join(', al ') + ' y al ' + abiertos[abiertos.length - 1] +
                    (rio !== -1 ? '. Lleva agua del río ' + t.fuentes[rio].rio.nombre : '') + '.');
            }
        }
        Array.prototype.forEach.call(tableroEl.querySelectorAll('.ag-salida'), function (el) {
            var id = el.dataset.salida;
            var llegaBien = t.fuentes.some(function (fu, k) { return partida.resueltos[k] && fu.rio.vertiente === el.dataset.vertiente; });
            var llega = inundaciones.some(function (inu) { return inu.llega.indexOf(id) !== -1; });
            el.classList.toggle('is-llega', llegaBien);
            el.classList.toggle('is-agua', llega);
            el.classList.toggle('is-error', !llegaBien && partida.errores[id] === true);
        });
    }

    function pintarRios() {
        var t = partida.tablero;
        riosEl.textContent = '';
        t.fuentes.forEach(function (fu, k) {
            var li = nodo('li', 'ag-rio ag-rio--' + (k + 1) + (partida.resueltos[k] ? ' is-resuelto' : ''));
            li.appendChild(nodo('p', 'ag-rio__nombre', 'Río ' + fu.rio.nombre));
            li.appendChild(nodo('p', 'ag-rio__nace', 'Nace ' + fu.rio.nace + '.'));
            li.appendChild(nodo('p', 'ag-rio__estado', partida.resueltos[k]
                ? '✓ Llegó a la vertiente del ' + fu.rio.vertiente + '.'
                : '¿A qué vertiente llega? Lleva el agua hasta ella.'));
            riosEl.appendChild(li);
        });
        girosEl.textContent = partida.giros === 1 ? '1 giro' : partida.giros + ' giros';
    }

    function pintarVidas() {
        if (!vidasEl.children.length) {
            for (var i = 0; i < VIDAS; i++) { vidasEl.appendChild(nodo('span', 'ag-vida', '♥')); }
        }
        Array.prototype.forEach.call(vidasEl.children, function (c, i) { c.classList.toggle('is-perdida', i >= partida.vidas); });
        vidasEl.setAttribute('aria-label', 'Vidas: ' + partida.vidas);
    }

    function anunciar(texto, clase) {
        estadoEl.textContent = texto;
        estadoEl.classList.toggle('is-ok', clase === 'ok');
        estadoEl.classList.toggle('is-bad', clase === 'bad');
    }

    /* ------------------------------------------------------- Jugada ------------------------------------------------------- */
    function girar(f, c) {
        var p = partida;
        if (!p || p.cerrado) { return; }
        var cel = p.tablero.celdas[f][c];
        cel.giro = (cel.giro + 1) % 4;
        cel.vuelta++;
        p.giros++;
        var b = celdaEl(f, c);
        b.style.setProperty('--ag-vuelta', String(cel.vuelta));
        comprobar();
    }

    /** Recalcula el agua y decide: río resuelto, vertiente equivocada, tablero terminado o sin vidas. */
    function comprobar() {
        var p = partida, t = p.tablero;
        var inundaciones = t.fuentes.map(function (_, k) { return inundar(t, k); });
        var avisos = [], clase = '';
        t.fuentes.forEach(function (fu, k) {
            if (p.resueltos[k]) { return; }
            var suya = t.salidas.filter(function (s) { return s.vertiente === fu.rio.vertiente; })[0];
            var llega = inundaciones[k].llega;
            if (llega.indexOf(suya.id) !== -1) {
                p.resueltos[k] = true;
                avisos.push('¡El río ' + fu.rio.nombre + ' llegó a la vertiente del ' + fu.rio.vertiente + '!');
                clase = 'ok';
                sonar('ok', 0.5);
                return;
            }
            llega.forEach(function (id) {
                var clave = k + ':' + id;
                if (p.probadas[clave]) { return; }
                p.probadas[clave] = true;
                p.errores[id] = true;
                p.vidas--;
                var s = t.salidas.filter(function (x) { return x.id === id; })[0];
                avisos.push('El río ' + fu.rio.nombre + ' no va a la vertiente del ' + s.vertiente + '.');
                clase = 'bad';
                sonar('over', 0.4);
            });
        });
        pintarAgua(inundaciones);
        pintarRios();
        if (clase === 'bad') {
            pintarVidas();
            if (p.vidas > 0) { avisos.push(p.vidas === 1 ? 'Te queda 1 vida.' : 'Te quedan ' + p.vidas + ' vidas.'); }
        }
        if (avisos.length) { anunciar(avisos.join(' '), clase); }
        if (p.resueltos.every(Boolean)) {
            cerrarTablero(true);
        } else if (p.vidas <= 0) {
            cerrarTablero(false);
        }
    }

    /* ---------------------------------------------------- Ficha y tableros ---------------------------------------------------- */
    function fila(dl, termino, valor) {
        dl.appendChild(nodo('dt', '', termino));
        dl.appendChild(nodo('dd', '', valor));
    }

    /** Muestra el camino correcto de los ríos que no llegaron (al quedarse sin vidas). */
    function mostrarSolucion() {
        var p = partida, t = p.tablero;
        t.caminos.forEach(function (tramo, k) {
            if (p.resueltos[k]) { return; }
            tramo.forEach(function (q) {
                var cel = t.celdas[q.f][q.c], sol = rotarVeces(FORMAS[q.forma], q.giro);
                var k2 = girosHasta(cel, sol);
                cel.giro = (cel.giro + k2) % 4;
                cel.vuelta += k2;
                celdaEl(q.f, q.c).style.setProperty('--ag-vuelta', String(cel.vuelta));
            });
        });
        var inundaciones = t.fuentes.map(function (_, k) { return inundar(t, k); });
        pintarAgua(inundaciones);
    }

    function cerrarTablero(completo) {
        var p = partida, t = p.tablero;
        p.cerrado = true;
        var resueltos = p.resueltos.filter(Boolean).length;
        var pts = resueltos * BASE;
        if (completo) { pts += Math.max(0, BONO * t.fuentes.length - POR_GIRO * Math.max(0, p.giros - t.minimo)); }
        p.puntos += pts;
        p.rios += resueltos;
        p.idx++;
        EvPartida.actualizar({ puntaje: p.puntos }); // «Tablero N de 5» cambia al empezar el siguiente
        if (!completo) {
            mostrarSolucion();
            anunciar('Te quedaste sin vidas en este tablero. Mira el camino del agua hasta su vertiente.', 'bad');
        }
        mesa.classList.add('is-cerrada');
        tableroEl.setAttribute('aria-disabled', 'true');

        ficha.textContent = '';
        ficha.classList.toggle('is-ok', completo);
        ficha.classList.toggle('is-bad', !completo);
        ficha.appendChild(nodo('p', 'ag-ficha__eyebrow', completo ? '¡El agua llegó! +' + pts + ' puntos' : 'Así llega el agua' + (pts ? ' · +' + pts + ' puntos' : '')));
        t.fuentes.forEach(function (fu, k) {
            var titulo = nodo('h2', 'ag-ficha__nombre', 'Río ' + fu.rio.nombre);
            if (k === 0) { titulo.id = 'ag-ficha-nombre'; titulo.tabIndex = -1; }
            ficha.appendChild(titulo);
            var dl = nodo('dl', 'ag-ficha__datos');
            fila(dl, 'Vertiente', banco.vertientes[fu.rio.vertiente].icono + ' ' + fu.rio.vertiente);
            fila(dl, 'Nace', fu.rio.nace);
            fila(dl, 'Desemboca', fu.rio.desemboca);
            ficha.appendChild(dl);
            ficha.appendChild(nodo('p', 'ag-ficha__dato', fu.rio.dato));
        });
        var fin = p.idx >= TABLEROS;
        if (fin) {
            // Última ficha: sin botón; el resultado llega solo (FIN_ESPERA ms) mientras se lee la ficha.
            var cierre = nodo('p', 'ag-ficha__cierre', 'Preparando tu resultado…');
            cierre.appendChild(nodo('span', 'ag-ficha__barra'));
            ficha.appendChild(cierre);
            raiz.setTimeout(function () { if (partida === p) { finalizar(); } }, FIN_ESPERA);
        } else {
            var seguir = nodo('button', 'ev-btn ag-ficha__seguir', 'Siguiente tablero');
            seguir.type = 'button';
            seguir.id = 'ag-siguiente';
            seguir.addEventListener('click', function () {
                if (partida !== p) { return; }
                nuevoTablero();
            });
            ficha.appendChild(seguir);
        }
        ficha.hidden = false;
        var foco = $('ag-ficha-nombre');
        if (foco) { foco.focus({ preventScroll: true }); }
    }

    function nuevoTablero() {
        var p = partida;
        p.tablero = generar(p.cfg, p.lotes[p.idx]);
        p.vidas = VIDAS;
        p.giros = 0;
        p.resueltos = p.tablero.fuentes.map(function () { return false; });
        p.probadas = {};
        p.errores = {};
        p.cerrado = false;
        ficha.hidden = true;
        ficha.textContent = '';
        mesa.classList.remove('is-cerrada');
        tableroEl.removeAttribute('aria-disabled');
        pintarVidas();
        pintarTablero();
        comprobar();
        EvPartida.actualizar({ texto: 'Tablero ' + (p.idx + 1) + ' de ' + TABLEROS, puntaje: p.puntos });
        var nombres = p.tablero.fuentes.map(function (fu) { return 'el río ' + fu.rio.nombre; }).join(' y ');
        anunciar('Tablero ' + (p.idx + 1) + ': lleva el agua de ' + nombres + ' hasta su vertiente. Toca los tramos para girarlos.', '');
    }

    function finalizar() {
        var p = partida;
        if (!p || p.terminada) { return; }
        p.terminada = true;
        var total = TABLEROS * p.cfg.rios;
        var msg = 'Llevaste el agua de ' + p.rios + ' de ' + total + ' ríos a su vertiente. Conseguiste ' + p.puntos + ' puntos.';
        var logro = Math.min(1, p.puntos / (total * (BASE + BONO)));
        EvPartida.terminar(p.puntos, msg, logro);
    }

    /** Reparte los ríos en tableros; en Experto, de dos en dos y de vertientes distintas. */
    function repartir(elegidos, pool, porTablero) {
        var lotes = [], resto = elegidos.slice();
        for (var i = 0; i < TABLEROS; i++) {
            var a = resto.shift(), lote = [a];
            if (porTablero > 1) {
                var j = -1;
                for (var x = 0; x < resto.length; x++) { if (resto[x].vertiente !== a.vertiente) { j = x; break; } }
                var b = j >= 0 ? resto.splice(j, 1)[0] : EvAzar.elegir(pool.filter(function (r) { return r.vertiente !== a.vertiente; }), 1)[0];
                lote.push(b);
            }
            lotes.push(lote);
        }
        return lotes;
    }

    function limpiar() {
        partida = null;
        tableroEl.textContent = '';
        riosEl.textContent = '';
        girosEl.textContent = '';
        vidasEl.textContent = '';
        ficha.hidden = true;
        ficha.textContent = '';
        mesa.classList.remove('is-cerrada');
    }

    function empezar(categoria, nivel) {
        limpiar();
        var cfg = NIVELES[nivel] || NIVELES.Principiante;
        var grupos = banco.categorias[categoria].grupos;
        var pool = banco.rios.filter(function (r) { return grupos.indexOf(r.grupo) !== -1; });
        var cuantos = Math.min(pool.length, TABLEROS * cfg.rios);
        var elegidos = EvAzar.elegirSinRepetir('agua:' + categoria + ':' + nivel, pool, cuantos, function (r) { return r.id; });
        partida = {
            cfg: cfg,
            lotes: repartir(elegidos, pool, cfg.rios),
            idx: 0, puntos: 0, rios: 0, vidas: VIDAS, giros: 0,
            tablero: null, resueltos: [], probadas: {}, errores: {}, cerrado: false, terminada: false
        };
        contexto.textContent = nivel + ' · ' + categoria;
        nuevoTablero();
    }

    /* ------------------------------------------------- Ratón, toque y teclado ------------------------------------------------- */
    tableroEl.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.ag-tramo') : null;
        if (!b) { return; }
        mover(b);
        girar(Number(b.dataset.f), Number(b.dataset.c));
    });

    /** Foco itinerante: solo un tramo está en el orden de tabulación; las flechas lo mueven. */
    function mover(b) {
        Array.prototype.forEach.call(tableroEl.querySelectorAll('.ag-tramo[tabindex="0"]'), function (x) { x.tabIndex = -1; });
        b.tabIndex = 0;
    }

    tableroEl.addEventListener('keydown', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.ag-tramo') : null;
        if (!b || !partida) { return; }
        var d = { ArrowUp: N, ArrowRight: E, ArrowDown: S, ArrowLeft: O }[e.key];
        if (!d) { return; }
        e.preventDefault();
        var n = partida.tablero.n;
        var f = Math.min(n - 1, Math.max(0, Number(b.dataset.f) + PASO[d][0]));
        var c = Math.min(n - 1, Math.max(0, Number(b.dataset.c) + PASO[d][1]));
        var otro = celdaEl(f, c);
        if (otro) { mover(otro); otro.focus(); }
    });

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) {
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Haz llegar el agua',
                categorias: Object.keys(datos.categorias).map(function (nombre) {
                    return { nombre: nombre, desc: datos.categorias[nombre].desc };
                }),
                niveles: [
                    { nombre: 'Principiante', desc: 'Tablero de 4×4 · 2 vertientes en el borde', estrellas: 1 },
                    { nombre: 'Intermedio', desc: 'Tablero de 5×5 · 3 vertientes', estrellas: 2 },
                    { nombre: 'Experto', desc: 'Tablero de 6×6 · dos ríos a la vez y 4 vertientes', estrellas: 3 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { raiz.console.error('Haz llegar el agua: no se pudieron cargar los datos', e); });
}(window, document));
