/**
 * descubre/juego.js — «Descubre el pueblo» (2026-12-15).
 * =============================================================================
 * Deducción por descarte sobre los pueblos indígenas de Colombia. En la mesa hay varias tarjetas de pueblos y el juego elige
 * uno en secreto. El jugador hace preguntas de sí o no («¿Vive en la Sierra Nevada de Santa Marta?»); con cada respuesta las
 * tarjetas que no cumplen se tumban solas. Cuando cree saber cuál es, lo selecciona y pulsa «Señalar».
 *
 * Reglas:
 *   - 5 misterios por partida. Cada misterio empieza de cero: 3 vidas y todas las preguntas de su nivel.
 *   - Señalar el pueblo correcto da 20 puntos más 10 por cada pregunta que sobró: cuantas menos preguntas, más puntos.
 *   - Señalar uno equivocado quita una vida; esa tarjeta se tumba y el misterio sigue. Perder las 3 vidas de un misterio
 *     termina la partida.
 *   - Cuando se acaban las preguntas permitidas solo queda señalar.
 *   - Al resolver un misterio (o al perder la última vida) se muestra la ficha del pueblo secreto: región, departamentos,
 *     lengua y un dato. Es el momento de aprender.
 *
 * Pista: cada misterio empieza con una frase sobre el pueblo secreto, en primera persona y sin su nombre (datos.json `pistas`,
 * 5 o más por pueblo). Rotación por pueblo guardada en localStorage (`pistaDe`): no se repite ninguna pista de ese pueblo
 * hasta haber visto todas las demás.
 * Columnas: a un lado, las respuestas dadas (#dp-historial); en el centro, la mesa; al otro, las preguntas.
 * Cómo se pregunta (interactivo):
 *   - Territorio: el MAPA (mapa.svg, copia del de Parejas). Se toca un departamento (`depto`) o un paisaje (`punto`, marca con
 *     `icono`); las regiones (`deptos` = departamentos que se resaltan) y la frontera (`chip`) son fichas bajo el mapa.
 *   - Cultura: el CONSTRUCTOR. Se elige un comienzo (datos.json `comienzos`) y un final (`inicio` + `ficha` de la pregunta).
 *   - La pregunta elegida aparece en #dp-bocadillo y se hace con «Preguntar». Ya respondida, su lugar o su final queda pintado
 *     de verde (sí) o rojo (no) y no se puede volver a elegir: el mapa mismo cuenta lo que ya sabes.
 *   - «De todo un poco» tiene dos pestañas (Mapa / Costumbres); las otras categorías, un solo panel.
 *
 * Niveles: Principiante 8 tarjetas y 6 preguntas, Intermedio 12 y 6, Experto 16 y 5.
 * Categorías (datos.json `categorias`): deciden QUÉ preguntas se pueden hacer (tipos «territorio» y/o «cultura»). El banco
 * está hecho para que, en cada categoría, dos pueblos cualesquiera se diferencien en al menos una pregunta (lo vigila
 * tests/Feature/BancosJuegosNuevosTest::test_descubre_banco): nunca hay que adivinar a ciegas entre dos tarjetas iguales.
 *
 * Respuesta de una pregunta (`cumple`): si la pregunta trae `region`, la región del pueblo; si trae `departamento`, si está en
 * su lista de departamentos principales; si no, si su id está en los `rasgos` del pueblo.
 * Solo se ofrecen las preguntas que separan algo en la mesa del misterio (alguna tarjeta cumple y alguna no).
 *
 * Azar: los 5 pueblos secretos con EvAzar.elegirSinRepetir (clave = categoría + nivel; no repiten los de la partida anterior
 * mientras el banco alcance) y el resto de la mesa con EvAzar.elegir.
 *
 * Mundo: body[data-world] decide el sello del reverso de las tarjetas tumbadas (MUNDOS); el marco de madera es el de
 * UbTableros y el fondo vivo el de LabFondo (los dos opcionales), como en Clasifica.
 *
 * Accesibilidad: las tarjetas y las preguntas son botones (aria-pressed / aria-disabled; en el mapa, <g role="button"
 * tabindex="0"> con Intro/Espacio y su nombre en aria-label y <title>); cada respuesta y cada resultado se
 * anuncian en #np-estado (aria-live). Todo el texto se pinta con textContent. Con prefers-reduced-motion no hay volteos ni
 * sacudidas (lo resuelve la piel CSS). El esqueleto (categoría → nivel → HUD → ventana final) lo pone EvPartida.
 * =============================================================================
 */
(function (raiz, doc) {
    'use strict';

    var NIVELES = {
        Principiante: { tarjetas: 8, preguntas: 6 },
        Intermedio: { tarjetas: 12, preguntas: 6 },
        Experto: { tarjetas: 16, preguntas: 5 }
    };
    var MISTERIOS = 5;
    var VIDAS = 3;
    var FIN_ESPERA = 3000; // ms que se ve la última ficha antes de pasar solo al resultado
    var BASE = 20;          // puntos por señalar bien
    var POR_SOBRANTE = 10;  // más por cada pregunta que sobró
    var IDEAL = 3;          // preguntas de una partida «de tres estrellas» (para el logro)
    var COLORES = ['#e8413a', '#3a86e8', '#f2b632', '#3ecf6e', '#b46bff', '#ff7a3d', '#1fb5a8', '#e85aa8'];

    /** Sello del reverso de las tarjetas tumbadas en cada mundo. */
    var MUNDOS = {
        espacio: '🪐', playa: '🐚', pradera: '🌿', montana: '🏔️', aula: '📘', desierto: '🌵'
    };

    function $(id) { return doc.getElementById(id); }
    var tablero = $('dp-tablero');
    var listaPreguntas = $('dp-preguntas');
    var historial = $('dp-historial');
    var vacio = $('dp-vacio');
    var pistaTexto = $('dp-pista-texto');
    var restantesEl = $('dp-restantes');
    var senalarBtn = $('dp-senalar');
    var ficha = $('dp-ficha');
    var mesa = $('dp-mesa');
    var estadoEl = $('np-estado');
    var contexto = $('np-contexto');
    var vidasEl = $('np-vidas');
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

    function mundo() { return doc.body.getAttribute('data-world') || 'aula'; }

    /* ------------------------------------------------ Marco y fondo del mundo ------------------------------------------------ */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido() }) : null;

    function vestir(m) {
        var T = raiz.UbTableros, est = doc.body.style;
        est.setProperty('--dp-sello', '"' + (MUNDOS[m] || MUNDOS.aula) + '"');
        if (!T) { return; }
        var lado = 480, pal = T.paleta(m);
        est.setProperty('--dp-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--dp-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--dp-tablero', pal.fondo);
        est.setProperty('--dp-acento', pal.acento);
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

    /* ------------------------------------------------------- Reglas ------------------------------------------------------- */
    /** ¿El pueblo `p` responde «sí» a la pregunta `q`? */
    function cumple(p, q) {
        if (q.region) { return p.region === q.region; }
        if (q.departamento) { return p.departamentos.indexOf(q.departamento) !== -1; }
        return p.rasgos.indexOf(q.id) !== -1;
    }

    /** Puntos por resolver un misterio habiendo usado `usadas` preguntas. */
    function valor(usadas) { return BASE + POR_SOBRANTE * Math.max(0, partida.cfg.preguntas - usadas); }

    function quedan() {
        var r = partida.ronda;
        return r.mesa.filter(function (p) { return !r.descartadas[p.id]; });
    }

    /* --------------------------------------------- Mensajes, HUD y vidas --------------------------------------------- */
    function anunciar(texto, clase) {
        estadoEl.textContent = texto;
        estadoEl.classList.toggle('is-ok', clase === 'ok');
        estadoEl.classList.toggle('is-bad', clase === 'bad');
    }

    function pintarVidas() {
        if (!vidasEl.children.length) {
            for (var i = 0; i < VIDAS; i++) { vidasEl.appendChild(nodo('span', 'dp-vida', '♥')); }
        }
        Array.prototype.forEach.call(vidasEl.children, function (c, i) { c.classList.toggle('is-perdida', i >= partida.vidas); });
        vidasEl.setAttribute('aria-label', 'Vidas: ' + partida.vidas);
    }

    function pintarHud() {
        EvPartida.actualizar({ texto: 'Misterio ' + (partida.idx + 1) + ' de ' + MISTERIOS, puntaje: partida.puntos });
    }

    function pintarRestantes() {
        var r = partida.ronda, sobran = partida.cfg.preguntas - r.usadas;
        restantesEl.textContent = sobran === 1 ? 'Te queda 1 pregunta' : 'Te quedan ' + sobran + ' preguntas';
        restantesEl.classList.toggle('is-agotadas', sobran <= 0);
        var cerrado = r.resuelta || sobran <= 0;
        listaPreguntas.classList.toggle('is-agotado', cerrado);
        Object.keys(r.objetivos || {}).forEach(function (k) {
            var o = r.objetivos[k];
            if (o.hecha) { return; }
            if (o.el.namespaceURI === SVG) {
                o.el.setAttribute('tabindex', cerrado ? '-1' : '0');
                if (cerrado) { o.el.setAttribute('aria-disabled', 'true'); } else { o.el.removeAttribute('aria-disabled'); }
            } else {
                o.el.disabled = cerrado;
            }
        });
        if (cerrado && r.elegida) { elegir(null); } else { pintarBocadillo(); }
    }

    function pintarSenalar() {
        var r = partida.ronda, p = r.seleccion;
        senalarBtn.disabled = !p || r.resuelta;
        senalarBtn.textContent = p ? '¡Es ' + p.nombre + '!' : 'Elige una tarjeta para señalar';
    }

    /* ------------------------------------------------------- Mesa ------------------------------------------------------- */
    function tarjetaDe(id) { return tablero.querySelector('.dp-carta[data-id="' + id.replace(/"/g, '') + '"]'); }

    function pintarMesa() {
        var r = partida.ronda;
        tablero.textContent = '';
        tablero.style.setProperty('--dp-n', String(r.mesa.length));
        r.mesa.forEach(function (p, i) {
            var b = nodo('button', 'dp-carta');
            b.type = 'button';
            b.dataset.id = p.id;
            b.setAttribute('aria-pressed', 'false');
            b.style.setProperty('--dp-color', COLORES[i % COLORES.length]);
            var cara = nodo('span', 'dp-carta__cara');
            var adorno = nodo('span', 'dp-carta__adorno');
            adorno.setAttribute('aria-hidden', 'true');
            cara.appendChild(adorno);
            cara.appendChild(nodo('span', 'dp-carta__nombre', p.nombre));
            b.appendChild(cara);
            var dorso = nodo('span', 'dp-carta__dorso');
            dorso.setAttribute('aria-hidden', 'true');
            b.appendChild(dorso);
            b.addEventListener('click', function () { seleccionar(p); });
            tablero.appendChild(b);
        });
    }

    function tumbar(p, error) {
        var b = tarjetaDe(p.id);
        partida.ronda.descartadas[p.id] = true;
        if (!b) { return; }
        b.classList.add('is-tumbada');
        if (error) { b.classList.add('is-error'); }
        b.setAttribute('aria-disabled', 'true');
        b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', p.nombre + ' (descartado)');
    }

    function seleccionar(p) {
        var r = partida && partida.ronda;
        if (!r || r.resuelta || r.descartadas[p.id]) { return; }
        r.seleccion = r.seleccion === p ? null : p;
        Array.prototype.forEach.call(tablero.querySelectorAll('.dp-carta'), function (b) {
            b.setAttribute('aria-pressed', String(!!r.seleccion && b.dataset.id === r.seleccion.id));
        });
        pintarSenalar();
    }

    /* ----------------------------------------------------- Preguntas ----------------------------------------------------- */
    /*
     * Cada pregunta disponible es un «objetivo» que se toca para elegirla: un departamento o un paisaje del mapa, una región o la
     * frontera (fichas bajo el mapa) o un final del constructor. La elegida aparece en #dp-bocadillo y se hace con «Preguntar».
     * Los objetivos llevan data-pregunta = id de la pregunta, role/aria-pressed y, los del mapa (SVG), tabindex y teclado propio.
     */
    var SVG = 'http://www.w3.org/2000/svg';
    var mapaCaja = $('dp-mapa');
    var chipsCaja = $('dp-chips');
    var iniciosCaja = $('dp-inicios');
    var finalesCaja = $('dp-finales');
    var pestanas = $('dp-pestanas');
    var bocadillo = $('dp-bocadillo');
    var bocLugar = $('dp-bocadillo-lugar');
    var bocTexto = $('dp-bocadillo-texto');
    var preguntarBtn = $('dp-preguntar');
    var svgMapa = null;     // el <svg> de mapa.svg, montado una vez (sin él, todo va en fichas bajo el «mapa»)
    var capaMarcas = null;  // <g> de los paisajes, encima de los departamentos
    var deptosMapa = {};    // id de departamento -> <g class="dp-depto"> con sus siluetas

    function svg(tag, clase) {
        var e = doc.createElementNS(SVG, tag);
        if (clase) { e.setAttribute('class', clase); }
        return e;
    }

    /** Monta mapa.svg: agrupa las siluetas de cada departamento en un <g> y añade la capa de los paisajes. */
    function montarMapa(texto) {
        var r = new raiz.DOMParser().parseFromString(texto, 'image/svg+xml').documentElement;
        if (!r || r.nodeName !== 'svg') { return; }
        svgMapa = doc.importNode(r, true);
        svgMapa.setAttribute('class', 'dp-mapa__svg');
        svgMapa.setAttribute('focusable', 'false');
        Array.prototype.slice.call(svgMapa.querySelectorAll('path[data-depto]')).forEach(function (ruta) {
            var id = ruta.getAttribute('data-depto');
            if (!deptosMapa[id]) {
                deptosMapa[id] = svg('g', 'dp-depto');
                deptosMapa[id].setAttribute('data-depto', id);
                svgMapa.appendChild(deptosMapa[id]);
            }
            deptosMapa[id].appendChild(ruta);
        });
        capaMarcas = svg('g', 'dp-marcas');
        svgMapa.appendChild(capaMarcas);
        mapaCaja.appendChild(svgMapa);
    }

    /** ¿La pregunta separa algo en la mesa de este misterio (alguna tarjeta cumple y alguna no)? */
    function separa(q) {
        var r = partida.ronda, si = r.mesa.filter(function (p) { return cumple(p, q); }).length;
        return si > 0 && si < r.mesa.length;
    }

    function bloqueado() {
        var r = partida && partida.ronda;
        return !r || r.resuelta || r.usadas >= partida.cfg.preguntas;
    }

    /** Convierte `el` en el objetivo de la pregunta `q`; `lugar` es lo que se lee en el bocadillo y en el lector de pantalla. */
    function hacerObjetivo(el, q, lugar, panel) {
        el.setAttribute('data-pregunta', q.id);
        el.setAttribute('aria-pressed', 'false');
        if (el.namespaceURI === SVG) {
            el.setAttribute('role', 'button');
            el.setAttribute('tabindex', '0');
            el.setAttribute('aria-label', lugar);
            var t = svg('title');
            t.textContent = lugar;
            el.insertBefore(t, el.firstChild);
        }
        el.classList.add('is-activo');
        partida.ronda.objetivos[q.id] = { el: el, q: q, lugar: lugar, panel: panel };
    }

    /** Devuelve un departamento del mapa a su estado inicial (sin pregunta). */
    function limpiarDepto(g) {
        ['data-pregunta', 'aria-pressed', 'role', 'tabindex', 'aria-label', 'aria-disabled'].forEach(function (a) { g.removeAttribute(a); });
        g.setAttribute('class', 'dp-depto');
        var t = g.querySelector('title');
        if (t) { g.removeChild(t); }
    }

    function resaltarRegion(deptos) {
        Object.keys(deptosMapa).forEach(function (id) {
            deptosMapa[id].classList.toggle('is-region', !!deptos && deptos.indexOf(id) !== -1);
        });
    }

    function pintarMapa(qs) {
        Object.keys(deptosMapa).forEach(function (id) { limpiarDepto(deptosMapa[id]); });
        if (capaMarcas) { capaMarcas.textContent = ''; }
        chipsCaja.textContent = '';
        mapaCaja.hidden = !svgMapa;
        qs.forEach(function (q) {
            if (svgMapa && q.depto && deptosMapa[q.depto]) {
                hacerObjetivo(deptosMapa[q.depto], q, q.departamento, 'mapa');
            } else if (svgMapa && q.punto) {
                var g = svg('g', 'dp-marca');
                g.setAttribute('transform', 'translate(' + q.punto[0] + ' ' + q.punto[1] + ')');
                g.appendChild(svg('circle')).setAttribute('r', '17');
                var ic = g.appendChild(svg('text'));
                ic.textContent = q.icono || '●';
                ic.setAttribute('aria-hidden', 'true');
                capaMarcas.appendChild(g);
                hacerObjetivo(g, q, q.lugar || q.texto, 'mapa');
            } else {
                // Regiones, frontera y (si no cargó el mapa) departamentos y paisajes: fichas bajo el mapa.
                var nombre = q.region || q.chip || q.departamento || q.lugar || q.texto;
                var b = nodo('button', 'dp-chip' + (q.region ? ' dp-chip--region' : ''));
                b.type = 'button';
                if (q.icono) { b.appendChild(nodo('span', 'dp-chip__icono', q.icono)).setAttribute('aria-hidden', 'true'); }
                b.appendChild(doc.createTextNode(nombre));
                if (q.deptos) {
                    var ver = function () { resaltarRegion(q.deptos); };
                    var dejar = function () {
                        var r = partida && partida.ronda, el = r && r.elegida && r.objetivos[r.elegida];
                        resaltarRegion(el && el.q.deptos);
                    };
                    b.addEventListener('mouseenter', ver);
                    b.addEventListener('focus', ver);
                    b.addEventListener('mouseleave', dejar);
                    b.addEventListener('blur', dejar);
                }
                chipsCaja.appendChild(b);
                hacerObjetivo(b, q, q.region ? 'Región ' + q.region : nombre, 'mapa');
            }
        });
    }

    function pintarConstructor(qs) {
        iniciosCaja.textContent = '';
        finalesCaja.textContent = '';
        var inicios = (banco.comienzos || []).filter(function (ini) { return qs.some(function (q) { return q.inicio === ini.id; }); });
        inicios.forEach(function (ini) {
            var b = nodo('button', 'dp-inicio');
            b.type = 'button';
            b.dataset.inicio = ini.id;
            b.setAttribute('aria-pressed', 'false');
            b.appendChild(nodo('span', 'dp-inicio__icono', ini.icono)).setAttribute('aria-hidden', 'true');
            b.appendChild(doc.createTextNode(ini.texto));
            b.addEventListener('click', function () { abrirInicio(ini.id); });
            iniciosCaja.appendChild(b);
        });
        qs.forEach(function (q) {
            var b = nodo('button', 'dp-final', q.ficha || q.texto);
            b.type = 'button';
            b.dataset.inicio = q.inicio || '';
            b.setAttribute('aria-label', q.texto);
            finalesCaja.appendChild(b);
            hacerObjetivo(b, q, q.grupo, 'costumbres');
        });
        if (inicios.length) { abrirInicio(inicios[0].id); }
    }

    /** Paso 1 del constructor: muestra los finales del comienzo `id`. */
    function abrirInicio(id) {
        Array.prototype.forEach.call(iniciosCaja.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.inicio === id)); });
        Array.prototype.forEach.call(finalesCaja.children, function (b) { b.hidden = b.dataset.inicio !== id; });
    }

    /** Pestañas de «De todo un poco»: Mapa o Costumbres. */
    function mostrarPanel(nombre) {
        Array.prototype.forEach.call(listaPreguntas.querySelectorAll('.dp-panel'), function (p) { p.hidden = p.dataset.panel !== nombre; });
        Array.prototype.forEach.call(pestanas.querySelectorAll('.dp-pestana'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.panel === nombre)); });
        if (partida && partida.ronda) {
            partida.panel = nombre;
            elegir(null);
        }
    }

    function pintarPreguntas() {
        var r = partida.ronda;
        r.objetivos = {};
        r.elegida = null;
        var disponibles = partida.preguntas.filter(separa);
        pintarMapa(disponibles.filter(function (q) { return q.tipo === 'territorio'; }));
        pintarConstructor(disponibles.filter(function (q) { return q.tipo === 'cultura'; }));
        var conMapa = partida.tipos.indexOf('territorio') !== -1;
        pestanas.hidden = !(conMapa && partida.tipos.indexOf('cultura') !== -1);
        mostrarPanel(conMapa ? 'mapa' : 'costumbres');
    }

    /** Elige (o, con null, suelta) la pregunta que se hará con «Preguntar». */
    function elegir(id) {
        var r = partida && partida.ronda;
        if (!r) { return; }
        var o = id ? r.objetivos[id] : null;
        if (id && (!o || o.hecha || bloqueado())) { return; }
        r.elegida = o ? id : null;
        Object.keys(r.objetivos).forEach(function (k) {
            if (!r.objetivos[k].hecha) { r.objetivos[k].el.setAttribute('aria-pressed', String(k === r.elegida)); }
        });
        resaltarRegion(o && o.q.deptos);
        pintarBocadillo();
    }

    function pintarBocadillo() {
        var r = partida && partida.ronda, o = r && r.elegida ? r.objetivos[r.elegida] : null;
        bocLugar.textContent = o ? o.lugar : '';
        if (o) {
            bocTexto.textContent = o.q.texto;
        } else if (!r) {
            bocTexto.textContent = '';
        } else if (bloqueado()) {
            bocTexto.textContent = r.resuelta ? '' : 'Ya no quedan preguntas: elige una tarjeta y señálala.';
        } else {
            bocTexto.textContent = partida.panel === 'costumbres'
                ? 'Elige un comienzo y un final para armar tu pregunta.'
                : 'Toca un departamento o un paisaje del mapa, o una región.';
        }
        bocadillo.classList.toggle('is-lista', !!o);
        preguntarBtn.disabled = !o || bloqueado();
    }

    /** Marca el objetivo de una pregunta ya hecha con su respuesta; deja de poder elegirse. */
    function marcarHecha(o, si) {
        o.hecha = true;
        o.el.classList.add('is-hecha', si ? 'is-si' : 'is-no');
        o.el.setAttribute('aria-pressed', 'false');
        o.el.setAttribute('aria-disabled', 'true');
        if (o.el.namespaceURI === SVG) {
            o.el.setAttribute('tabindex', '-1');
            o.el.setAttribute('aria-label', o.lugar + ': ' + (si ? 'sí' : 'no'));
        } else {
            o.el.disabled = true;
        }
    }

    /** Lleva el foco al siguiente objetivo libre del mismo panel (o a «Señalar» si no queda ninguno). */
    function enfocarSiguiente(panel) {
        var r = partida.ronda;
        var libre = Object.keys(r.objetivos).map(function (k) { return r.objetivos[k]; }).filter(function (o) {
            return !o.hecha && o.panel === panel && !o.el.hidden;
        })[0];
        var destino = bloqueado() || !libre ? senalarBtn : libre.el;
        if (destino.disabled) { destino = preguntarBtn; }
        if (destino.focus) { destino.focus({ preventScroll: true }); }
    }

    function preguntar(q) {
        var r = partida && partida.ronda;
        var o = q && r && r.objetivos[q.id];
        if (!o || o.hecha || bloqueado()) { return; }
        r.usadas++;
        var si = cumple(r.secreto, q);
        var fuera = quedan().filter(function (p) { return cumple(p, q) !== si; });
        fuera.forEach(function (p) {
            if (r.seleccion === p) { r.seleccion = null; }
            tumbar(p, false);
        });
        marcarHecha(o, si);
        r.elegida = null;
        resaltarRegion(null);
        var fila = nodo('li', 'dp-respuesta ' + (si ? 'is-si' : 'is-no'));
        fila.dataset.id = q.id;
        fila.appendChild(nodo('span', 'dp-respuesta__pregunta', q.texto));
        fila.appendChild(nodo('span', 'dp-respuesta__valor', si ? 'Sí' : 'No'));
        historial.appendChild(fila);
        vacio.hidden = true;
        var vivas = quedan();
        var texto = (si ? 'Sí. ' : 'No. ');
        if (!fuera.length) {
            texto += 'Esa pregunta no descartó ninguna tarjeta.';
        } else {
            texto += (fuera.length === 1 ? 'Se descarta 1 tarjeta' : 'Se descartan ' + fuera.length + ' tarjetas') + ': quedan ' + vivas.length + '.';
        }
        if (vivas.length === 1) {
            texto += ' ¡Solo queda ' + vivas[0].nombre + '! Señálalo.';
            seleccionar(vivas[0]);
        } else if (r.usadas >= partida.cfg.preguntas) {
            texto += ' Ya no quedan preguntas: elige una tarjeta y señálala.';
        }
        anunciar(texto, '');
        sonar('ok', 0.25);
        pintarRestantes();
        pintarSenalar();
        enfocarSiguiente(o.panel);
    }

    /* ------------------------------------------------------ Señalar ------------------------------------------------------ */
    function senalar() {
        var p = partida, r = p && p.ronda;
        if (!r || r.resuelta || !r.seleccion) { return; }
        var elegido = r.seleccion;
        if (elegido === r.secreto) {
            var pts = valor(r.usadas);
            p.puntos += pts;
            p.resueltos++;
            r.resuelta = true;
            var b = tarjetaDe(elegido.id);
            if (b) { b.classList.add('is-acierto'); }
            anunciar('¡Correcto! Era ' + elegido.nombre + '. +' + pts + ' puntos (' + r.usadas + (r.usadas === 1 ? ' pregunta).' : ' preguntas).'), 'ok');
            sonar('ok', 0.5);
            cerrarRonda(true, pts);
            return;
        }
        p.vidas--;
        r.seleccion = null;
        tumbar(elegido, true);
        pintarVidas();
        sonar('over', 0.4);
        if (p.vidas <= 0) {
            r.resuelta = true;
            anunciar('No era ' + elegido.nombre + '. Te quedaste sin vidas: el pueblo secreto era ' + r.secreto.nombre + '.', 'bad');
            cerrarRonda(false, 0);
            return;
        }
        anunciar('No es ' + elegido.nombre + '. ' + (p.vidas === 1 ? 'Te queda 1 vida.' : 'Te quedan ' + p.vidas + ' vidas.'), 'bad');
        var vivas = quedan();
        if (vivas.length === 1) { seleccionar(vivas[0]); }
        pintarSenalar();
        pintarRestantes();
    }

    /* ---------------------------------------------------- Ficha y rondas ---------------------------------------------------- */
    function fila(dl, termino, valorTexto) {
        dl.appendChild(nodo('dt', '', termino));
        dl.appendChild(nodo('dd', '', valorTexto));
    }

    /** Muestra la ficha del pueblo secreto al cerrar el misterio. */
    function cerrarRonda(acierto, pts) {
        var p = partida, s = p.ronda.secreto;
        p.idx++;
        EvPartida.actualizar({ puntaje: p.puntos }); // el «Misterio N de 5» cambia al empezar el siguiente
        pintarRestantes();
        pintarSenalar();
        ficha.textContent = '';
        ficha.classList.toggle('is-ok', acierto);
        ficha.classList.toggle('is-bad', !acierto);
        var cabeza = nodo('p', 'dp-ficha__eyebrow', acierto ? '¡Misterio resuelto! +' + pts + ' puntos' : 'El pueblo secreto era…');
        ficha.appendChild(cabeza);
        var titulo = nodo('h2', 'dp-ficha__nombre', s.nombre);
        titulo.id = 'dp-ficha-nombre';
        titulo.tabIndex = -1;
        ficha.appendChild(titulo);
        var dl = nodo('dl', 'dp-ficha__datos');
        fila(dl, 'Región', s.region);
        fila(dl, 'Departamentos principales', s.departamentos.join(', '));
        fila(dl, 'Lengua', s.lengua);
        ficha.appendChild(dl);
        ficha.appendChild(nodo('p', 'dp-ficha__dato', s.dato));
        var fin = p.vidas <= 0 || p.idx >= MISTERIOS;
        if (fin) {
            // Última ficha: sin botón; el resultado llega solo (FIN_ESPERA ms) mientras se lee la ficha.
            var cierre = nodo('p', 'dp-ficha__cierre', 'Preparando tu resultado…');
            cierre.appendChild(nodo('span', 'dp-ficha__barra'));
            ficha.appendChild(cierre);
            raiz.setTimeout(function () { if (partida === p) { finalizar(); } }, FIN_ESPERA);
        } else {
            var seguir = nodo('button', 'ev-btn dp-ficha__seguir', 'Siguiente misterio');
            seguir.type = 'button';
            seguir.id = 'dp-siguiente';
            seguir.addEventListener('click', function () {
                if (partida !== p) { return; }
                nuevaRonda();
            });
            ficha.appendChild(seguir);
        }
        ficha.hidden = false;
        mesa.classList.add('is-cerrada');
        titulo.focus({ preventScroll: true });
    }

    /**
     * Pista del pueblo `p` que no se haya visto desde la última vuelta: guarda en localStorage (clave `ev-descubre-pistas:<id>`)
     * los índices ya mostrados y, cuando se han visto todas, empieza otra vuelta sin repetir la última. Sin almacenamiento, al azar.
     */
    function pistaDe(p) {
        var pistas = p.pistas || [];
        if (!pistas.length) { return ''; }
        var clave = 'ev-descubre-pistas:' + p.id, vistas = [];
        try { vistas = JSON.parse(raiz.localStorage.getItem(clave) || '[]'); } catch (e) { vistas = []; }
        if (!Array.isArray(vistas)) { vistas = []; }
        var libres = pistas.map(function (t, i) { return i; }).filter(function (i) { return vistas.indexOf(i) === -1; });
        var ultima = vistas[vistas.length - 1];
        if (!libres.length) {
            libres = pistas.map(function (t, i) { return i; }).filter(function (i) { return i !== ultima || pistas.length === 1; });
            vistas = [];
        }
        var elegida = libres[Math.floor(Math.random() * libres.length)];
        vistas.push(elegida);
        try { raiz.localStorage.setItem(clave, JSON.stringify(vistas)); } catch (e) { /* sin almacenamiento: solo azar */ }
        return pistas[elegida];
    }

    function nuevaRonda() {
        var p = partida;
        var secreto = p.secretos[p.idx];
        var otros = EvAzar.elegir(banco.pueblos.filter(function (x) { return x !== secreto; }), p.cfg.tarjetas - 1);
        p.vidas = VIDAS; // cada misterio empieza con todas las vidas (y, con usadas = 0, todas las preguntas)
        pintarVidas();
        p.ronda = {
            secreto: secreto,
            mesa: EvAzar.barajar([secreto].concat(otros)),
            usadas: 0,
            descartadas: {},
            seleccion: null,
            resuelta: false
        };
        ficha.hidden = true;
        ficha.textContent = '';
        mesa.classList.remove('is-cerrada');
        historial.textContent = '';
        vacio.hidden = false;
        pistaTexto.textContent = pistaDe(secreto);
        pintarMesa();
        pintarPreguntas();
        pintarRestantes();
        pintarSenalar();
        pintarHud();
        anunciar('Misterio ' + (p.idx + 1) + ': hay ' + p.cfg.tarjetas + ' pueblos en la mesa. Pista: ' + pistaTexto.textContent, '');
    }

    function finalizar() {
        var p = partida;
        if (!p || p.cerrada) { return; }
        p.cerrada = true;
        var pts = p.puntos;
        var msg = p.vidas > 0
            ? '¡Resolviste los ' + MISTERIOS + ' misterios! Conseguiste ' + pts + ' puntos.'
            : 'Te quedaste sin vidas tras resolver ' + p.resueltos + ' de ' + MISTERIOS + ' misterios. Conseguiste ' + pts + ' puntos.';
        var logro = Math.min(1, pts / (MISTERIOS * (BASE + POR_SOBRANTE * Math.max(0, p.cfg.preguntas - IDEAL))));
        EvPartida.terminar(pts, msg, logro);
    }

    function limpiar() {
        partida = null;
        tablero.textContent = '';
        historial.textContent = '';
        vacio.hidden = false;
        pistaTexto.textContent = '';
        vidasEl.textContent = '';
        Object.keys(deptosMapa).forEach(function (id) { limpiarDepto(deptosMapa[id]); });
        if (capaMarcas) { capaMarcas.textContent = ''; }
        chipsCaja.textContent = '';
        iniciosCaja.textContent = '';
        finalesCaja.textContent = '';
        pestanas.hidden = true;
        bocLugar.textContent = '';
        bocTexto.textContent = '';
        preguntarBtn.disabled = true;
        ficha.hidden = true;
        ficha.textContent = '';
        mesa.classList.remove('is-cerrada');
    }

    function empezar(categoria, nivel) {
        limpiar();
        var cfg = NIVELES[nivel] || NIVELES.Principiante;
        var tipos = banco.categorias[categoria].tipos;
        partida = {
            cfg: cfg,
            tipos: tipos,
            panel: 'mapa',
            preguntas: banco.preguntas.filter(function (q) { return tipos.indexOf(q.tipo) !== -1; }),
            secretos: EvAzar.elegirSinRepetir('descubre:' + categoria + ':' + nivel, banco.pueblos, MISTERIOS, function (x) { return x.id; }),
            idx: 0, vidas: VIDAS, puntos: 0, resueltos: 0, ronda: null, cerrada: false
        };
        contexto.textContent = nivel + ' · ' + categoria;
        pintarVidas();
        nuevaRonda();
    }

    senalarBtn.addEventListener('click', senalar);

    preguntarBtn.addEventListener('click', function () {
        var r = partida && partida.ronda, o = r && r.elegida && r.objetivos[r.elegida];
        if (o) { preguntar(o.q); }
    });

    // Tocar un objetivo (botón o lugar del mapa) lo elige; en el mapa, Intro o Espacio hacen lo mismo.
    listaPreguntas.addEventListener('click', function (e) {
        var el = e.target && e.target.closest ? e.target.closest('[data-pregunta]') : null;
        if (el && el.getAttribute('aria-disabled') !== 'true') { elegir(el.getAttribute('data-pregunta')); }
    });
    listaPreguntas.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') { return; }
        var el = e.target && e.target.closest ? e.target.closest('[data-pregunta]') : null;
        if (!el || el.namespaceURI !== SVG) { return; }
        e.preventDefault();
        if (el.getAttribute('aria-disabled') !== 'true') { elegir(el.getAttribute('data-pregunta')); }
    });
    pestanas.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.dp-pestana') : null;
        if (b) { mostrarPanel(b.dataset.panel); }
    });

    // Atajo: Intro sobre una tarjeta ya seleccionada la señala (Espacio/Intro la seleccionan, como cualquier botón).
    tablero.addEventListener('keydown', function (e) {
        var r = partida && partida.ronda;
        if (e.key !== 'Enter' || !r || !r.seleccion || seccionJuego.classList.contains('oculto')) { return; }
        var b = e.target && e.target.closest ? e.target.closest('.dp-carta') : null;
        if (b && b.dataset.id === r.seleccion.id) { e.preventDefault(); senalar(); }
    });

    var cargaMapa = fetch('mapa.svg')
        .then(function (r) { return r.ok ? r.text() : null; })
        .catch(function () { return null; }); // sin mapa, los lugares salen como fichas

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) { return cargaMapa.then(function (texto) { return [datos, texto]; }); })
        .then(function (todo) {
            var datos = todo[0];
            if (todo[1]) { montarMapa(todo[1]); }
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Descubre el pueblo',
                categorias: Object.keys(datos.categorias).map(function (nombre) {
                    return { nombre: nombre, desc: datos.categorias[nombre].desc };
                }),
                niveles: [
                    { nombre: 'Principiante', desc: '8 pueblos en la mesa · 6 preguntas', estrellas: 1 },
                    { nombre: 'Intermedio', desc: '12 pueblos en la mesa · 6 preguntas', estrellas: 2 },
                    { nombre: 'Experto', desc: '16 pueblos en la mesa · 5 preguntas', estrellas: 3 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { raiz.console.error('Descubre el pueblo: no se pudieron cargar los datos', e); });
}(window, document));
