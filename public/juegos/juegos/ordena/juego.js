/**
 * ordena/juego.js — «Ordena la historia» (secuenciar).
 * =============================================================================
 * Se reordenan tarjetas (hechos, ciudades por fundación, departamentos por tamaño) y se pulsa «Comprobar».
 *
 * Azar: los elementos de cada partida se sortean con EvAzar.elegirSinRepetir (clave = categoría + nivel), de modo que NO se
 * repiten los de la partida anterior mientras el banco alcance, y el orden inicial se baraja con Fisher-Yates y NUNCA
 * coincide con el correcto.
 *
 * Reglas: 3 comprobaciones. Puntaje = max(0, 10 × tarjetas bien colocadas − 5 × comprobaciones fallidas anteriores).
 * Termina al acertar todo o al fallar la tercera comprobación (se muestra el orden correcto en el resultado).
 * El esqueleto (categoría → nivel → HUD → resultados → guardar resultado) lo pone EvPartida (public/juegos/js/ev-partida.js).
 *
 * Interacción: botones Subir/Bajar (o flechas ↑/↓ sobre ellos), arrastre de la tarjeta entera con ratón y del asa ⋮⋮ con el dedo;
 * la tarjeta sigue al puntero y las demás se apartan con animación (se omite con prefers-reduced-motion). Las etiquetas de los
 * extremos («Más antiguo» arriba, «Más reciente» abajo) dicen cómo se ordena.
 * Accesibilidad: cada tarjeta tiene botones Subir/Bajar con nombre propio (sirven con teclado y lector de pantalla); cada
 * cambio se anuncia en #np-estado (aria-live) y el foco se queda en el botón de la tarjeta movida. Todo el texto se pinta con textContent.
 * =============================================================================
 */
(function () {
    'use strict';

    var TARJETAS = { Principiante: 5, Experto: 8 };
    var COMPROBACIONES = 3;
    var PUNTOS_BIEN = 10;
    var PENALIZACION = 5;

    var lista = document.getElementById('np-tablero');
    var estado = document.getElementById('np-estado');
    var contexto = document.getElementById('np-contexto');
    var consigna = document.getElementById('np-consigna');
    var extremoArriba = document.getElementById('np-extremo-arriba');
    var extremoAbajo = document.getElementById('np-extremo-abajo');
    var btnComprobar = document.getElementById('np-comprobar');
    var banco = null;
    var partida = null; // { correcto:[item], comprobaciones, terminada }

    function nodo(tag, clase, texto) {
        var e = document.createElement(tag);
        if (clase) { e.className = clase; }
        if (texto !== undefined) { e.textContent = texto; }
        return e;
    }

    function anunciar(texto, clase) {
        estado.textContent = texto;
        estado.classList.toggle('is-ok', clase === 'ok');
        estado.classList.toggle('is-bad', clase === 'bad');
    }

    function filas() { return Array.prototype.slice.call(lista.children); }

    function pintarHud() {
        EvPartida.actualizar({ texto: 'Intentos ' + partida.comprobaciones + ' de ' + COMPROBACIONES });
    }

    function limpiar() {
        partida = null;
        lista.textContent = '';
    }

    /** Numera las filas, marca los extremos y quita las marcas de una comprobación anterior. */
    function renumerar() {
        var f = filas();
        f.forEach(function (li, i) {
            li.querySelector('.od-item__pos').textContent = String(i + 1);
            li.querySelector('.od-subir').setAttribute('aria-disabled', i === 0 ? 'true' : 'false');
            li.querySelector('.od-bajar').setAttribute('aria-disabled', i === f.length - 1 ? 'true' : 'false');
        });
    }

    function quitarMarcas() {
        filas().forEach(function (li) {
            li.classList.remove('is-ok', 'is-bad');
            li.querySelector('.od-item__valor').hidden = true;
        });
    }

    function posicion(li) { return filas().indexOf(li) + 1; }

    function anunciarPosicion(li) {
        anunciar('«' + li._item.texto + '» ahora en la posición ' + posicion(li) + ' de ' + lista.children.length + '.', '');
    }

    function reducido() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    /**
     * Ejecuta `cambio` (que reordena el DOM) y anima cada tarjeta desde su posición anterior a la nueva (técnica FLIP con la
     * Web Animations API). `salvo` es la tarjeta que se arrastra: la mueve el puntero, no la animación.
     */
    function animarCambio(cambio, salvo) {
        var antes = filas().map(function (li) { return [li, li.offsetTop]; });
        cambio();
        if (reducido()) { return; }
        antes.forEach(function (par) {
            var li = par[0], delta = par[1] - li.offsetTop;
            if (li === salvo || delta === 0 || !li.animate) { return; }
            li.animate([{ transform: 'translateY(' + delta + 'px)' }, { transform: 'translateY(0)' }], { duration: 180, easing: 'ease-out' });
        });
    }

    function mover(li, delta, tipoBoton) {
        if (!partida || partida.terminada) { return; }
        var f = filas();
        var i = f.indexOf(li), j = i + delta;
        if (j < 0 || j >= f.length) { return; }
        animarCambio(function () {
            if (delta < 0) { lista.insertBefore(li, f[j]); } else { lista.insertBefore(f[j], li); }
        }, null);
        quitarMarcas();
        renumerar();
        anunciarPosicion(li);
        var b = li.querySelector(tipoBoton);
        if (b) { b.focus(); }
    }

    /**
     * Arrastre con puntero. Con ratón o lápiz se agarra la tarjeta ENTERA (menos sus botones); con el dedo, solo el asa ⋮⋮
     * (así el resto de la tarjeta deja desplazar la página). La tarjeta sigue al puntero, las demás se apartan con animación
     * y al soltar se asienta en su hueco. Cerca del borde de la ventana la página se desplaza sola.
     */
    function enlazarArrastre(li, asa) {
        li.addEventListener('pointerdown', function (e) {
            if (!partida || partida.terminada || (e.button !== undefined && e.button > 0)) { return; }
            if (e.target.closest && e.target.closest('.od-btn')) { return; }
            var desdeAsa = e.target === asa || (asa.contains && asa.contains(e.target));
            if (e.pointerType === 'touch' && !desdeAsa) { return; }
            e.preventDefault();
            li.setPointerCapture(e.pointerId);
            li.classList.add('is-arrastrando');
            var inicio = posicion(li);
            var agarre = e.clientY - li.getBoundingClientRect().top; // dónde dentro de la tarjeta se agarró
            var dy = 0;

            /** «top» de una tarjeta en coordenadas de la lista (offsetTop va relativo al mismo ancestro posicionado que la lista). */
            function posLista(x) { return x.offsetTop - lista.offsetTop; }

            function colocar(clientY) {
                var arriba = lista.getBoundingClientRect().top;
                var deseado = clientY - arriba - agarre;                 // «top» deseado de la tarjeta, en coordenadas de la lista
                var centro = deseado + li.offsetHeight / 2;
                var otras = filas().filter(function (x) { return x !== li; });
                var destino = null;
                for (var k = 0; k < otras.length; k++) {
                    if (centro < posLista(otras[k]) + otras[k].offsetHeight / 2) { destino = otras[k]; break; }
                }
                if (destino !== li.nextElementSibling) {
                    animarCambio(function () { lista.insertBefore(li, destino); }, li);
                    renumerar(); // los números siguen al orden mientras se arrastra
                }
                dy = deseado - posLista(li);
                li.style.transform = 'translateY(' + Math.round(dy) + 'px)';
            }
            function alMover(ev) {
                if (ev.pointerId !== e.pointerId) { return; }
                if (ev.clientY < 70) { window.scrollBy(0, -14); } else if (ev.clientY > window.innerHeight - 70) { window.scrollBy(0, 14); }
                colocar(ev.clientY);
            }
            function alSoltar(ev) {
                if (ev.pointerId !== e.pointerId) { return; }
                document.removeEventListener('pointermove', alMover);
                document.removeEventListener('pointerup', alSoltar);
                document.removeEventListener('pointercancel', alSoltar);
                try { li.releasePointerCapture(ev.pointerId); } catch (x) { /* ya liberado */ }
                var resto = dy;
                li.classList.remove('is-arrastrando');
                li.style.transform = '';
                if (!reducido() && li.animate && Math.abs(resto) > 1) {
                    li.animate([{ transform: 'translateY(' + Math.round(resto) + 'px)' }, { transform: 'translateY(0)' }], { duration: 160, easing: 'ease-out' });
                }
                renumerar();
                if (posicion(li) !== inicio) { quitarMarcas(); anunciarPosicion(li); }
            }
            // En el documento y no en la tarjeta: al recolocarla en el DOM el navegador libera la captura del puntero.
            document.addEventListener('pointermove', alMover);
            document.addEventListener('pointerup', alSoltar);
            document.addEventListener('pointercancel', alSoltar);
        });
    }

    /** Flechas ↑/↓ sobre un botón de la tarjeta: la mueven y el foco la acompaña (sin cambiar de botón). */
    function flecha(e, li, tipoBoton) {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') { return; }
        e.preventDefault();
        mover(li, e.key === 'ArrowUp' ? -1 : 1, tipoBoton);
    }

    function fila(item) {
        var li = nodo('li', 'od-item');
        li._item = item;
        li.dataset.id = item.id;
        var asa = nodo('span', 'od-item__asa', '⋮⋮');
        asa.setAttribute('aria-hidden', 'true');
        li.appendChild(asa);
        li.appendChild(nodo('span', 'od-item__pos'));
        var cuerpo = nodo('span', 'od-item__cuerpo');
        cuerpo.appendChild(nodo('span', 'od-item__texto', item.texto));
        var valor = nodo('span', 'od-item__valor', String(item.valor));
        valor.hidden = true;
        cuerpo.appendChild(valor);
        li.appendChild(cuerpo);
        var botones = nodo('span', 'od-item__botones');
        var sube = nodo('button', 'od-btn od-subir', '▲');
        sube.type = 'button';
        sube.setAttribute('aria-label', 'Subir «' + item.texto + '»');
        sube.addEventListener('click', function () { mover(li, -1, '.od-subir'); });
        sube.addEventListener('keydown', function (e) { flecha(e, li, '.od-subir'); });
        var baja = nodo('button', 'od-btn od-bajar', '▼');
        baja.type = 'button';
        baja.setAttribute('aria-label', 'Bajar «' + item.texto + '»');
        baja.addEventListener('click', function () { mover(li, 1, '.od-bajar'); });
        baja.addEventListener('keydown', function (e) { flecha(e, li, '.od-bajar'); });
        botones.appendChild(sube);
        botones.appendChild(baja);
        li.appendChild(botones);
        enlazarArrastre(li, asa);
        return li;
    }

    function mismoOrden(a, b) {
        return a.every(function (x, i) { return x.id === b[i].id; });
    }

    function comprobar() {
        if (!partida || partida.terminada) { return; }
        var f = filas();
        var bien = 0;
        f.forEach(function (li, i) {
            var ok = li._item.id === partida.correcto[i].id;
            li.classList.toggle('is-ok', ok);
            li.classList.toggle('is-bad', !ok);
            li.querySelector('.od-item__valor').hidden = !ok;
            if (ok) { bien++; }
        });
        partida.comprobaciones++;
        var n = f.length;
        var puntos = Math.max(0, PUNTOS_BIEN * bien - PENALIZACION * (partida.comprobaciones - 1));
        EvPartida.actualizar({ puntaje: puntos });
        pintarHud();
        if (bien === n) {
            partida.terminada = true;
            EvPartida.terminar(puntos, '¡Ordenaste las ' + n + ' tarjetas! Conseguiste ' + puntos + ' puntos.', puntos / (PUNTOS_BIEN * n));
        } else if (partida.comprobaciones >= COMPROBACIONES) {
            partida.terminada = true;
            var solucion = partida.correcto.map(function (x) { return x.texto + ' (' + x.valor + ')'; }).join(' → ');
            EvPartida.terminar(puntos, 'Se acabaron las comprobaciones: ' + bien + ' de ' + n + ' bien colocadas, ' + puntos + ' puntos. El orden correcto era: ' + solucion + '.', puntos / (PUNTOS_BIEN * n));
        } else {
            var quedan = COMPROBACIONES - partida.comprobaciones;
            anunciar('Bien colocadas: ' + bien + ' de ' + n + '. Te ' + (quedan === 1 ? 'queda 1 comprobación' : 'quedan ' + quedan + ' comprobaciones') + '.', 'bad');
        }
    }

    function empezar(categoria, nivel) {
        limpiar();
        var cat = banco[categoria];
        var n = TARJETAS[nivel] || TARJETAS.Principiante;
        var elegidos = EvAzar.elegirSinRepetir('ordena:' + categoria + ':' + nivel, cat.items, n, function (x) { return x.id; });
        var correcto = elegidos.slice().sort(function (a, b) { return cat.mayor_primero ? b.valor - a.valor : a.valor - b.valor; });
        var barajado;
        do { barajado = EvAzar.barajar(elegidos); } while (barajado.length > 1 && mismoOrden(barajado, correcto));
        partida = { correcto: correcto, comprobaciones: 0, terminada: false };
        barajado.forEach(function (it) { lista.appendChild(fila(it)); });
        renumerar();
        consigna.textContent = cat.instruccion;
        extremoArriba.textContent = '▲ ' + cat.arriba + ' (arriba)';
        extremoAbajo.textContent = '▼ ' + cat.abajo + ' (abajo)';
        contexto.textContent = nivel + ' · ' + categoria;
        anunciar('Ordena las ' + barajado.length + ' tarjetas y pulsa «Comprobar».', '');
        pintarHud();
        var primero = lista.querySelector('.od-bajar');
        if (primero) { primero.focus(); }
    }

    btnComprobar.addEventListener('click', comprobar);

    fetch('datos.json')
        .then(function (r) { if (!r.ok) { throw new Error('datos.json ' + r.status); } return r.json(); })
        .then(function (datos) {
            banco = datos;
            EvPartida.iniciar({
                juegoApi: 'Ordena la historia',
                categorias: Object.keys(datos).map(function (nombre) { return { nombre: nombre, desc: datos[nombre].items.length + ' tarjetas en el banco' }; }),
                niveles: [
                    { nombre: 'Principiante', desc: '5 tarjetas', estrellas: 1 },
                    { nombre: 'Experto', desc: '8 tarjetas', estrellas: 2 }
                ],
                alEmpezar: empezar,
                alCancelar: limpiar
            });
        })
        .catch(function (e) { console.error('Ordena: no se pudieron cargar los datos', e); });
}());
