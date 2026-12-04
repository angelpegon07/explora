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
 * Accesibilidad: cada tarjeta tiene botones Subir/Bajar con nombre propio (sirven con teclado y lector de pantalla); cada
 * cambio se anuncia en #np-estado (aria-live) y el foco se queda en el botón de la tarjeta movida. El arrastre con puntero
 * (asa ⋮⋮) es un extra. Todo el texto se pinta con textContent.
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

    function mover(li, delta, tipoBoton) {
        if (!partida || partida.terminada) { return; }
        var f = filas();
        var i = f.indexOf(li), j = i + delta;
        if (j < 0 || j >= f.length) { return; }
        if (delta < 0) { lista.insertBefore(li, f[j]); } else { lista.insertBefore(f[j], li); }
        quitarMarcas();
        renumerar();
        anunciarPosicion(li);
        var b = li.querySelector(tipoBoton);
        if (b) { b.focus(); }
    }

    /** Arrastre con puntero: la tarjeta sigue al puntero y se recoloca entre sus vecinas. */
    function enlazarArrastre(li, asa) {
        asa.addEventListener('pointerdown', function (e) {
            if (!partida || partida.terminada || (e.button !== undefined && e.button > 0)) { return; }
            e.preventDefault();
            asa.setPointerCapture(e.pointerId);
            li.classList.add('is-arrastrando');
            var inicio = posicion(li);
            function alMover(ev) {
                var y = ev.clientY;
                var otras = filas().filter(function (x) { return x !== li; });
                var destino = null;
                for (var k = 0; k < otras.length; k++) {
                    var r = otras[k].getBoundingClientRect();
                    if (y < r.top + r.height / 2) { destino = otras[k]; break; }
                }
                if (destino !== li.nextElementSibling) { lista.insertBefore(li, destino); }
            }
            function alSoltar(ev) {
                asa.removeEventListener('pointermove', alMover);
                asa.removeEventListener('pointerup', alSoltar);
                asa.removeEventListener('pointercancel', alSoltar);
                try { asa.releasePointerCapture(ev.pointerId); } catch (x) { /* ya liberado */ }
                li.classList.remove('is-arrastrando');
                renumerar();
                if (posicion(li) !== inicio) { quitarMarcas(); anunciarPosicion(li); }
            }
            asa.addEventListener('pointermove', alMover);
            asa.addEventListener('pointerup', alSoltar);
            asa.addEventListener('pointercancel', alSoltar);
        });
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
        var baja = nodo('button', 'od-btn od-bajar', '▼');
        baja.type = 'button';
        baja.setAttribute('aria-label', 'Bajar «' + item.texto + '»');
        baja.addEventListener('click', function () { mover(li, 1, '.od-bajar'); });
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
            EvPartida.terminar(puntos, '¡Ordenaste las ' + n + ' tarjetas! Conseguiste ' + puntos + ' puntos.');
        } else if (partida.comprobaciones >= COMPROBACIONES) {
            partida.terminada = true;
            var solucion = partida.correcto.map(function (x) { return x.texto + ' (' + x.valor + ')'; }).join(' → ');
            EvPartida.terminar(puntos, 'Se acabaron las comprobaciones: ' + bien + ' de ' + n + ' bien colocadas, ' + puntos + ' puntos. El orden correcto era: ' + solucion + '.');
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
