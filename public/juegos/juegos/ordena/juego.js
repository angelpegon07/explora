/**
 * ordena/juego.js — «Ordena la historia»: «Línea del tiempo viva» (2026-12-14).
 * =============================================================================
 * Las tarjetas cuelgan con pinzas de una cuerda, dentro del marco de madera del mundo. Se ordenan de izquierda a derecha
 * (de «Más antiguo» a «Más reciente», de «Más alto» a «Más bajo»…) y se pulsa «Comprobar».
 *
 * Datos (datos.json): por categoría { instruccion, mayor_primero, arriba, abajo, formato, separacion, icono, fuente, items }.
 *   «arriba»/«abajo» son los extremos de la cuerda (izquierda/derecha; arriba/abajo en pantallas estrechas).
 *   formato: anio | m | km | km2 | hab (cómo se escribe el dato al voltear la tarjeta).
 *   separacion: diferencia mínima entre dos tarjetas de una misma partida (sin empates ni datos casi iguales).
 *
 * Niveles: Principiante 4 tarjetas, Intermedio 6 y Experto 8 (`TARJETAS`). Se sortean con EvAzar.elegirSinRepetir
 * (clave = categoría + nivel, con la condición `separacion`), de modo que NO se repiten las de la partida anterior mientras el
 * banco alcance; el orden inicial se baraja y NUNCA coincide con el correcto.
 *
 * Reglas: 3 comprobaciones (los corazones). Puntaje = max(0, 10 × tarjetas bien colocadas − 5 × comprobaciones fallidas
 *   anteriores − 5 × pistas). Una «Pista» por partida: cuelga una tarjeta en su sitio y muestra su dato.
 *
 * Lo que se ve y se oye (decorativo; con prefers-reduced-motion no hay volteos escalonados, sacudidas, tren ni confeti):
 *   · Comprobar: las tarjetas se voltean una tras otra. Las bien puestas muestran su dato con un sello verde y se quedan así;
 *     las mal puestas se sacuden en rojo y vuelven a su cara. Se rompe un corazón por cada comprobación fallida.
 *   · Todo bien: un tren recorre la cuerda e ilumina cada tarjeta al pasar, cae confeti y suena la victoria.
 *   · Sin corazones: las tarjetas se cuelgan solas en el orden correcto con su dato, y luego salen los resultados.
 *   · Mover una tarjeta quita la marca solo de las que cambiaron de sitio.
 * El esqueleto (categoría → nivel → HUD → resultados → guardar resultado) lo pone EvPartida (public/juegos/js/ev-partida.js).
 *
 * Interacción: botones «Mover antes»/«Mover después» (y flechas ← → ↑ ↓ sobre ellos); arrastre de la tarjeta entera con ratón
 * o lápiz, y de la pinza con el dedo. La tarjeta sigue al puntero y las demás se apartan (técnica FLIP).
 * Accesibilidad: cada botón tiene nombre propio; cada cambio se anuncia en #np-estado (aria-live) y el foco se queda en el
 * botón de la tarjeta movida. Todo el texto se pinta con textContent.
 * =============================================================================
 */
(function () {
    'use strict';

    var raiz = window, doc = document;
    var TARJETAS = { Principiante: 4, Intermedio: 6, Experto: 8 };
    var COMPROBACIONES = 3;
    var PUNTOS_BIEN = 10;
    var PENALIZACION = 5;            // por comprobación fallida anterior y por pista
    var PISTAS = 1;
    var MS_ESCALON = 140;            // entre el volteo de una tarjeta y el de la siguiente
    var MS_VOLVER = 1500;            // cuánto se ven los datos de las mal puestas antes de volver a su cara
    var MS_TREN = 520;               // lo que tarda el tren de una tarjeta a la siguiente
    var MS_ANTES_RESULTADOS = 1300;  // pausa al final antes de abrir los resultados
    var ICONOS = { historia: '📜', departamento: '🏛️', mapa: '🗺️', montana: '🏔️', rio: '🌊', altitud: '⛰️', ciudad: '🏙️', poblacion: '👥' };
    var UNIDADES = { m: ' m', km: ' km', km2: ' km²', hab: ' hab.' };

    function $(id) { return doc.getElementById(id); }
    var lista = $('np-tablero'), via = $('od-via'), capa = $('od-capa');
    var estado = $('np-estado'), contexto = $('np-contexto'), consigna = $('np-consigna'), fuente = $('od-fuente');
    var extremoArriba = $('np-extremo-arriba'), extremoAbajo = $('np-extremo-abajo');
    var btnComprobar = $('np-comprobar'), btnPista = $('od-pista'), corazones = $('od-corazones');
    var banco = null;
    // { cat, correcto:[item], comprobaciones, pistas, terminada, ocupado, tiempos:[id] }
    var partida = null;

    function nodo(tag, clase, texto) {
        var e = doc.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }
    function reducido() { return !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    function mundo() { return doc.body.getAttribute('data-world'); }
    /** setTimeout que se cancela al limpiar la partida. */
    function luego(fn, ms) {
        var p = partida;
        var id = setTimeout(function () { if (partida === p) { fn(); } }, ms);
        if (p) { p.tiempos.push(id); }
        return id;
    }
    function filas() { return Array.prototype.slice.call(lista.children); }
    function jugable() { return !!partida && !partida.terminada && !partida.ocupado; }

    /** Dato de una tarjeta como se escribe al voltearla: «1810», «5730 m», «63.612 km²»… */
    function dato(item, formato) {
        if (formato === 'anio') { return String(item.valor); }
        return item.valor.toLocaleString('es-CO') + (UNIDADES[formato] || '');
    }

    /* ------------------------------------------- Fondo vivo y marco del mundo (como en Parejas) ------------------------------------------- */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido() }) : null;
    function reaccionar(suceso) { if (fondo) { try { fondo.reaccionar(suceso); } catch (e) { /* decorativo */ } } }
    function vestir(m) {
        var T = raiz.UbTableros;
        if (!T) { return; }
        var lado = 480, pal = T.paleta(m), est = doc.body.style;
        est.setProperty('--od-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--od-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--od-tablero', pal.fondo);
        est.setProperty('--od-acento', pal.acento);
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

    /* ------------------------------------------- Mensajes, HUD y corazones ------------------------------------------- */
    function anunciar(texto, clase) {
        estado.textContent = texto;
        estado.classList.toggle('is-ok', clase === 'ok');
        estado.classList.toggle('is-bad', clase === 'bad');
    }
    function puntaje(bien) {
        return Math.max(0, PUNTOS_BIEN * bien - PENALIZACION * (Math.max(0, partida.comprobaciones - 1) + partida.pistas));
    }
    function pintarHud(puntos) {
        var d = { texto: 'Intentos ' + partida.comprobaciones + ' de ' + COMPROBACIONES };
        if (puntos !== undefined) { d.puntaje = puntos; }
        EvPartida.actualizar(d);
    }
    /** Un corazón roto por cada comprobación FALLIDA (la que acierta todo no rompe ninguno). */
    function pintarCorazones(fallidas) {
        // Se crean una vez; luego solo cambian de clase (así solo se anima el corazón que se acaba de romper).
        if (corazones.children.length !== COMPROBACIONES) {
            corazones.textContent = '';
            for (var i = 0; i < COMPROBACIONES; i++) { corazones.appendChild(nodo('span', 'od-corazon', '♥')); }
        }
        Array.prototype.forEach.call(corazones.children, function (c, k) {
            c.classList.toggle('is-roto', k >= COMPROBACIONES - fallidas);
        });
        corazones.setAttribute('aria-label', 'Comprobaciones que quedan: ' + (COMPROBACIONES - fallidas) + ' de ' + COMPROBACIONES);
    }
    function pintarPista() {
        var quedan = partida ? PISTAS - partida.pistas : 0;
        btnPista.disabled = !partida || quedan <= 0 || partida.terminada;
        btnPista.querySelector('.od-pista__quedan').textContent = String(Math.max(0, quedan));
    }

    function limpiar() {
        if (partida) { partida.tiempos.forEach(clearTimeout); }
        partida = null;
        lista.textContent = '';
        capa.textContent = '';
        corazones.textContent = '';
        via.classList.remove('is-final');
        Array.prototype.slice.call(via.querySelectorAll('.od-tren')).forEach(function (t) { t.remove(); });
        btnComprobar.disabled = false;
    }

    /* ------------------------------------------- Tarjetas ------------------------------------------- */
    /** Numera, marca los extremos y deshabilita «antes» en la primera y «después» en la última. */
    function renumerar() {
        var f = filas();
        f.forEach(function (li, i) {
            li.style.setProperty('--i', String(i));
            li.querySelector('.od-item__pos').textContent = String(i + 1);
            li.querySelector('.od-antes').setAttribute('aria-disabled', i === 0 ? 'true' : 'false');
            li.querySelector('.od-despues').setAttribute('aria-disabled', i === f.length - 1 ? 'true' : 'false');
        });
    }
    function voltear(li, ver) {
        li.classList.toggle('is-volteada', ver);
        li.querySelector('.od-item__dorso').setAttribute('aria-hidden', ver ? 'false' : 'true');
    }
    function desmarcar(li) {
        li.classList.remove('is-ok', 'is-bad', 'is-pista', 'is-sacude');
        voltear(li, false);
    }
    function posicion(li) { return filas().indexOf(li) + 1; }
    function anunciarPosicion(li) {
        anunciar('«' + li._item.texto + '» ahora en la posición ' + posicion(li) + ' de ' + lista.children.length + '.', '');
    }
    /** ¿Las tarjetas van en fila (cuerda horizontal) o en columna (pantallas estrechas)? */
    function enFila() { return raiz.getComputedStyle(lista).flexDirection !== 'column'; }

    /**
     * Ejecuta `cambio` (que reordena el DOM), anima cada tarjeta desde su sitio anterior (FLIP con la Web Animations API) y
     * quita la marca de las que cambiaron de sitio. `salvo` es la que se arrastra: la mueve el puntero, no la animación.
     */
    function cambiarOrden(cambio, salvo) {
        var antes = filas().map(function (li, i) { return [li, li.offsetLeft, li.offsetTop, i]; });
        cambio();
        var ahora = filas();
        antes.forEach(function (a) {
            var li = a[0];
            if (ahora.indexOf(li) !== a[3]) { desmarcar(li); }
            if (reducido() || li === salvo || !li.animate) { return; }
            var dx = a[1] - li.offsetLeft, dy = a[2] - li.offsetTop;
            if (dx === 0 && dy === 0) { return; }
            li.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(0,0)' }], { duration: 220, easing: 'ease-out' });
        });
        renumerar();
    }

    function mover(li, delta, boton) {
        if (!jugable()) { return; }
        var f = filas();
        var i = f.indexOf(li), j = i + delta;
        if (j < 0 || j >= f.length) { return; }
        cambiarOrden(function () {
            if (delta < 0) { lista.insertBefore(li, f[j]); } else { lista.insertBefore(f[j], li); }
        }, null);
        anunciarPosicion(li);
        var b = li.querySelector(boton);
        if (b) { b.focus(); }
    }

    /**
     * Arrastre con puntero, en el eje de la cuerda. Con ratón o lápiz se agarra la tarjeta ENTERA (menos sus botones); con el
     * dedo, solo la pinza (así el resto deja desplazar la página). La tarjeta sigue al puntero y las demás se apartan.
     */
    function enlazarArrastre(li, asa) {
        li.addEventListener('pointerdown', function (e) {
            if (!jugable() || (e.button !== undefined && e.button > 0)) { return; }
            if (e.target.closest && e.target.closest('.od-btn')) { return; }
            var desdeAsa = e.target === asa || (asa.contains && asa.contains(e.target));
            if (e.pointerType === 'touch' && !desdeAsa) { return; }
            e.preventDefault();
            try { li.setPointerCapture(e.pointerId); } catch (x) { /* sin captura */ }
            li.classList.add('is-arrastrando');
            var x = enFila();
            var inicio = posicion(li);
            var r = li.getBoundingClientRect();
            var agarre = x ? e.clientX - r.left : e.clientY - r.top;
            var d = 0;

            /** Inicio de una tarjeta en coordenadas de la lista (la lista es su offsetParent). */
            function ini(el) {
                var v = x ? el.offsetLeft : el.offsetTop;
                return el.offsetParent === lista ? v : v - (x ? lista.offsetLeft : lista.offsetTop);
            }
            function tam(el) { return x ? el.offsetWidth : el.offsetHeight; }
            function colocar(ev) {
                var lr = lista.getBoundingClientRect();
                var deseado = (x ? ev.clientX - lr.left : ev.clientY - lr.top) - agarre;
                var centro = deseado + tam(li) / 2;
                var otras = filas().filter(function (o) { return o !== li; });
                var destino = null;
                for (var k = 0; k < otras.length; k++) {
                    if (centro < ini(otras[k]) + tam(otras[k]) / 2) { destino = otras[k]; break; }
                }
                if (destino !== li.nextElementSibling) {
                    cambiarOrden(function () { lista.insertBefore(li, destino); }, li);
                }
                d = deseado - ini(li);
                li.style.transform = x ? 'translateX(' + Math.round(d) + 'px)' : 'translateY(' + Math.round(d) + 'px)';
            }
            function alMover(ev) {
                if (ev.pointerId !== e.pointerId) { return; }
                if (!x) {
                    if (ev.clientY < 70) { raiz.scrollBy(0, -14); } else if (ev.clientY > raiz.innerHeight - 70) { raiz.scrollBy(0, 14); }
                }
                colocar(ev);
            }
            function alSoltar(ev) {
                if (ev.pointerId !== e.pointerId) { return; }
                doc.removeEventListener('pointermove', alMover);
                doc.removeEventListener('pointerup', alSoltar);
                doc.removeEventListener('pointercancel', alSoltar);
                try { li.releasePointerCapture(ev.pointerId); } catch (y) { /* ya liberado */ }
                var resto = d;
                li.classList.remove('is-arrastrando');
                li.style.transform = '';
                if (!reducido() && li.animate && Math.abs(resto) > 1) {
                    var desde = x ? 'translateX(' + Math.round(resto) + 'px)' : 'translateY(' + Math.round(resto) + 'px)';
                    li.animate([{ transform: desde }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
                }
                if (posicion(li) !== inicio) { anunciarPosicion(li); }
            }
            // En el documento y no en la tarjeta: al recolocarla en el DOM el navegador libera la captura del puntero.
            doc.addEventListener('pointermove', alMover);
            doc.addEventListener('pointerup', alSoltar);
            doc.addEventListener('pointercancel', alSoltar);
        });
    }

    /** Flechas sobre un botón de la tarjeta: ← ↑ la llevan antes, → ↓ después; el foco la acompaña. */
    function flecha(e, li, boton) {
        var antes = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
        var despues = e.key === 'ArrowRight' || e.key === 'ArrowDown';
        if (!antes && !despues) { return; }
        e.preventDefault();
        mover(li, antes ? -1 : 1, boton);
    }

    function boton(clase, texto, etiqueta, li, delta) {
        var b = nodo('button', 'od-btn ' + clase, texto);
        b.type = 'button';
        b.setAttribute('aria-label', etiqueta);
        b.addEventListener('click', function () { mover(li, delta, '.' + clase); });
        b.addEventListener('keydown', function (e) { flecha(e, li, '.' + clase); });
        return b;
    }

    function fila(item, cat) {
        var li = nodo('li', 'od-item');
        li._item = item;
        li.dataset.id = item.id;
        var pinza = nodo('span', 'od-item__asa od-item__pinza');
        pinza.setAttribute('aria-hidden', 'true');
        li.appendChild(pinza);
        var cara = nodo('span', 'od-item__cara');
        var frente = nodo('span', 'od-item__frente');
        frente.appendChild(nodo('span', 'od-item__pos'));
        var icono = nodo('span', 'od-item__icono', ICONOS[cat.icono] || '📌');
        icono.setAttribute('aria-hidden', 'true');
        frente.appendChild(icono);
        frente.appendChild(nodo('span', 'od-item__texto', item.texto));
        var dorso = nodo('span', 'od-item__dorso');
        dorso.setAttribute('aria-hidden', 'true');
        dorso.appendChild(nodo('span', 'od-item__valor', dato(item, cat.formato)));
        dorso.appendChild(nodo('span', 'od-item__nombre', item.texto));
        var sello = nodo('span', 'od-item__sello');
        sello.setAttribute('aria-hidden', 'true');
        dorso.appendChild(sello);
        cara.appendChild(frente);
        cara.appendChild(dorso);
        li.appendChild(cara);
        var botones = nodo('span', 'od-item__botones');
        botones.appendChild(boton('od-antes', '◀', 'Mover antes «' + item.texto + '»', li, -1));
        botones.appendChild(boton('od-despues', '▶', 'Mover después «' + item.texto + '»', li, 1));
        li.appendChild(botones);
        enlazarArrastre(li, pinza);
        return li;
    }

    function mismoOrden(a, b) { return a.every(function (x, i) { return x.id === b[i].id; }); }

    /* ------------------------------------------- Comprobar, pista y final ------------------------------------------- */
    function comprobar() {
        if (!jugable()) { return; }
        var f = filas();
        var n = f.length, bien = 0, esc = reducido() ? 0 : MS_ESCALON;
        var oks = f.map(function (li, i) { return li._item.id === partida.correcto[i].id; });
        oks.forEach(function (ok) { if (ok) { bien++; } });
        partida.comprobaciones++;
        partida.ocupado = true;
        btnComprobar.disabled = true;
        f.forEach(function (li, i) {
            li.classList.remove('is-ok', 'is-bad', 'is-sacude');
            var marcar = function () {
                li.classList.add(oks[i] ? 'is-ok' : 'is-bad');
                voltear(li, true);
                if (!oks[i] && !reducido()) { li.classList.add('is-sacude'); }
            };
            if (esc) { luego(marcar, i * esc); } else { marcar(); }
        });
        var puntos = puntaje(bien);
        pintarHud(puntos);
        pintarCorazones(bien === n ? partida.comprobaciones - 1 : partida.comprobaciones);
        var tras = esc ? n * esc + 450 : 0;
        if (bien === n) {
            partida.terminada = true;
            pintarPista();
            sonar('ok', 0.6);
            anunciar('¡Todo en orden! Las ' + n + ' tarjetas están en su sitio.', 'ok');
            reaccionar('acierto');
            luego(function () { celebrar(puntos, n); }, tras);
        } else if (partida.comprobaciones >= COMPROBACIONES) {
            partida.terminada = true;
            pintarPista();
            sonar('over', 0.5);
            reaccionar('error');
            anunciar('Bien colocadas: ' + bien + ' de ' + n + '. Se acabaron los corazones: así va el orden correcto.', 'bad');
            luego(function () { mostrarSolucion(puntos, bien, n); }, tras + 700);
        } else {
            var quedan = COMPROBACIONES - partida.comprobaciones;
            sonar(bien > 0 ? 'ok' : 'over', 0.45);
            reaccionar(bien > 0 ? 'acierto' : 'error');
            anunciar('Bien colocadas: ' + bien + ' de ' + n + '. Te ' + (quedan === 1 ? 'queda 1 comprobación' : 'quedan ' + quedan + ' comprobaciones') + '.', 'bad');
            // Las mal puestas vuelven a su cara (siguen en rojo hasta que se muevan); las bien puestas se quedan con su dato.
            luego(function () {
                filas().forEach(function (li) {
                    li.classList.remove('is-sacude');
                    if (li.classList.contains('is-bad')) { voltear(li, false); }
                });
                partida.ocupado = false;
                btnComprobar.disabled = false;
            }, esc ? tras + MS_VOLVER : 0);
        }
    }

    function usarPista() {
        if (!jugable() || partida.pistas >= PISTAS) { return; }
        var f = filas();
        var malos = [];
        f.forEach(function (li, i) { if (li._item.id !== partida.correcto[i].id) { malos.push(i); } });
        if (!malos.length) { return; }
        var i = malos[Math.floor(Math.random() * malos.length)];
        var li = f.filter(function (x) { return x._item.id === partida.correcto[i].id; })[0];
        var j = f.indexOf(li);
        cambiarOrden(function () {
            if (j > i) { lista.insertBefore(li, f[i]); } else { lista.insertBefore(li, f[i].nextSibling); }
        }, null);
        partida.pistas++;
        li.classList.add('is-ok', 'is-pista');
        voltear(li, true);
        pintarPista();
        anunciar('Pista: «' + li._item.texto + '» (' + dato(li._item, partida.cat.formato) + ') va en la posición ' + (i + 1) + '. Cuesta ' + PENALIZACION + ' puntos.', '');
        sonar('ok', 0.4);
        var b = li.querySelector('.od-antes');
        if (b) { b.focus(); }
    }

    /** Todo bien: el tren recorre la cuerda e ilumina cada tarjeta al pasar; confeti y resultados. */
    function celebrar(puntos, n) {
        var f = filas();
        var fin = function () {
            EvPartida.terminar(puntos, '¡Ordenaste las ' + n + ' tarjetas! Conseguiste ' + puntos + ' puntos.', puntos / (PUNTOS_BIEN * n));
        };
        sonar('victory', 0.55);
        if (reducido()) {
            f.forEach(function (li) { li.classList.add('is-luz'); });
            luego(fin, MS_ANTES_RESULTADOS);
            return;
        }
        via.classList.add('is-final');
        var total = n * MS_TREN + 600;
        if (enFila()) {
            // Locomotora y dos vagones (plantilla SVG de la vista, el mismo dibujo que la portada), mirando a la derecha.
            var tren = nodo('span', 'od-tren');
            tren.setAttribute('aria-hidden', 'true');
            var plantilla = $('od-tren-tpl');
            if (plantilla && plantilla.content) { tren.appendChild(plantilla.content.cloneNode(true)); } else { tren.textContent = '🚃🚃🚂'; }
            via.appendChild(tren);
            var ancho = via.clientWidth, largo = tren.offsetWidth || 140;
            var desde = -largo - 10, hasta = ancho + 10;
            if (tren.animate) {
                tren.animate([{ transform: 'translateX(' + desde + 'px)' }, { transform: 'translateX(' + hasta + 'px)' }],
                    { duration: total, easing: 'linear', fill: 'forwards' });
            }
            f.forEach(function (li) {
                // Se ilumina cuando el frente de la locomotora (borde derecho del tren) pasa por su centro.
                var c = li.getBoundingClientRect().left - via.getBoundingClientRect().left + li.offsetWidth / 2;
                luego(function () { li.classList.add('is-luz'); }, Math.max(0, (c - largo - desde) / (hasta - desde) * total));
            });
        } else {
            f.forEach(function (li, i) { luego(function () { li.classList.add('is-luz'); }, i * MS_TREN); });
        }
        luego(confeti, total - 200);
        luego(fin, total + MS_ANTES_RESULTADOS);
    }

    function confeti() {
        if (reducido()) { return; }
        var colores = ['#ffcf3f', '#ff7a59', '#4fb8ff', '#3ecf6e', '#c77dff', '#fff8e6'];
        for (var i = 0; i < 46; i++) {
            var p = nodo('span', 'od-confeti');
            p.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
            p.style.setProperty('--dx', Math.round(Math.random() * 160 - 80) + 'px');
            p.style.setProperty('--r', Math.round(Math.random() * 720 - 360) + 'deg');
            p.style.setProperty('--t', (1.4 + Math.random() * 1.1).toFixed(2) + 's');
            p.style.setProperty('--d', (Math.random() * 0.35).toFixed(2) + 's');
            p.style.background = colores[i % colores.length];
            capa.appendChild(p);
        }
        luego(function () { capa.textContent = ''; }, 3200);
    }

    /** Sin corazones: las tarjetas se cuelgan solas en el orden correcto, con su dato, y luego salen los resultados. */
    function mostrarSolucion(puntos, bien, n) {
        var porId = {};
        filas().forEach(function (li) { porId[li._item.id] = li; });
        cambiarOrden(function () {
            partida.correcto.forEach(function (it) { lista.appendChild(porId[it.id]); });
        }, null);
        filas().forEach(function (li) {
            li.classList.remove('is-bad', 'is-sacude');
            li.classList.add('is-solucion');
            voltear(li, true);
        });
        var solucion = partida.correcto.map(function (x) { return x.texto + ' (' + dato(x, partida.cat.formato) + ')'; }).join(' → ');
        luego(function () {
            EvPartida.terminar(puntos, 'Se acabaron las comprobaciones: ' + bien + ' de ' + n + ' bien colocadas, ' + puntos + ' puntos. El orden correcto era: ' + solucion + '.', puntos / (PUNTOS_BIEN * n));
        }, reducido() ? 600 : 2400);
    }

    /* ------------------------------------------- Partida ------------------------------------------- */
    function empezar(categoria, nivel) {
        limpiar();
        var cat = banco[categoria];
        var n = TARJETAS[nivel] || TARJETAS.Principiante;
        var sep = cat.separacion || 1;
        var elegidos = EvAzar.elegirSinRepetir('ordena:' + categoria + ':' + nivel, cat.items, n, function (x) { return x.id; },
            { compatible: function (a, b) { return Math.abs(a.valor - b.valor) >= sep; } });
        var correcto = elegidos.slice().sort(function (a, b) { return cat.mayor_primero ? b.valor - a.valor : a.valor - b.valor; });
        var barajado;
        do { barajado = EvAzar.barajar(elegidos); } while (barajado.length > 1 && mismoOrden(barajado, correcto));
        partida = { cat: cat, correcto: correcto, comprobaciones: 0, pistas: 0, terminada: false, ocupado: false, tiempos: [] };
        lista.dataset.n = String(barajado.length);
        via.dataset.icono = cat.icono || '';
        barajado.forEach(function (it) { lista.appendChild(fila(it, cat)); });
        renumerar();
        consigna.textContent = cat.instruccion;
        extremoArriba.textContent = cat.arriba;
        extremoAbajo.textContent = cat.abajo;
        contexto.textContent = nivel + ' · ' + categoria;
        fuente.textContent = cat.fuente || '';
        anunciar('Cuelga las ' + barajado.length + ' tarjetas en orden y pulsa «Comprobar».', '');
        pintarHud(0);
        pintarCorazones(0);
        pintarPista();
        var primero = lista.querySelector('.od-despues');
        if (primero) { primero.focus({ preventScroll: true }); }
    }

    btnComprobar.addEventListener('click', comprobar);
    btnPista.addEventListener('click', usarPista);

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) {
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Ordena la historia',
                categorias: Object.keys(datos).map(function (nombre) { return { nombre: nombre, desc: datos[nombre].items.length + ' tarjetas en el banco' }; }),
                niveles: [
                    { nombre: 'Principiante', desc: '4 tarjetas', estrellas: 1 },
                    { nombre: 'Intermedio', desc: '6 tarjetas', estrellas: 2 },
                    { nombre: 'Experto', desc: '8 tarjetas', estrellas: 3 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { console.error('Ordena: no se pudieron cargar los datos', e); });
}());
