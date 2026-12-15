/**
 * script.js — «Pinta la bandera» y «Adivina la bandera» (página /juegos/juegos/banderas-color/).
 *
 * Aquí están las reglas y lo que une las piezas con la página:
 *   BndTela (banderas de tela) · BndTaller (recipientes, pinceles y sonidos) ·
 *   LabFondo (destellos y ondas que reaccionan; el paisaje animado lo pone el marco) · LabArte (materiales de cada mundo para ventanas y letreros) · EvAzar (sorteo)
 *
 * Flujo: pantalla completa → #myModal (elegir juego) → 10 banderas (o reloj agotado) → repaso de unos segundos → guardar_resultado().
 *   Pinta:   elegir color y tocar una franja, o arrastrar el color hasta ella; «Validar». Si falla, se marcan las franjas
 *            equivocadas, la bandera se repinta con sus colores y se pasa con «Siguiente».
 *   Adivina: elegir entre cuatro banderas, con 5 minutos en total. Nunca salen dos banderas iguales en la misma pregunta
 *            (p. ej. Nariño y Vichada).
 * El aspecto sigue a body[data-world] y cambia al momento si se elige otro mundo.
 *
 * Para pruebas, con ?bnd-prueba=1 se expone `window.BndDebug`.
 */
(function (raiz, $) {
    'use strict';

    var doc = raiz.document, body = doc.body, Tela = raiz.BndTela, Taller = raiz.BndTaller;
    var TOTAL = 10, MINIMO = 6, MINUTOS = 5;
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function id(n) { return doc.getElementById(n); }
    function mundo() { return body.getAttribute('data-world') || 'aula'; }
    function crear(etiqueta, clase, texto) { var n = doc.createElement(etiqueta); if (clase) { n.className = clase; } if (texto) { n.textContent = texto; } return n; }
    function icono(nombre) { return '<svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-' + nombre + '"/></svg>'; }
    function anunciar(texto) { if (raiz.EVJuego && raiz.EVJuego.anunciar) { raiz.EVJuego.anunciar(texto); } }

    var sonido = Taller.sonidos();
    var fondo = raiz.LabFondo.crear({ caja: id('mundo-fondo'), mundo: mundo(), reducido: reducido });

    /* ---------------------------------------------- Datos ---------------------------------------------- */

    var imagenes = {};
    /** Imagen cargada (o null si falla): siempre resuelve, para que una imagen rota no pare el juego. */
    function cargar(ruta) {
        if (!imagenes[ruta]) {
            imagenes[ruta] = new Promise(function (listo) {
                var i = new Image();
                i.onload = function () { listo(i); }; i.onerror = function () { listo(null); };
                i.src = ruta;
            });
        }
        return imagenes[ruta];
    }
    function pedir(ruta) { return fetch(ruta).then(function (r) { if (!r.ok) { throw new Error(ruta + ': ' + r.status); } return r.json(); }); }
    /** Dos banderas con la misma firma se ven iguales. */
    function firma(b) { return b.imagen ? b.Departamento : JSON.stringify([b.bandera, Tela.geometria(b).map(function (z) { return [z.color, z.puntos.map(function (p) { return [p[0].toFixed(2), p[1].toFixed(2)]; })]; })]); }

    var datos = Promise.all([pedir('json_banderas.json'), pedir('json_banderas_imagenes.json'), pedir('colores.json')]).then(function (r) {
        var ruta = {};
        r[1].forEach(function (b) { ruta[b.nombre] = b.imagen; });
        return {
            colores: r[2],
            banderas: r[0].map(function (b) { return { nombre: b.Departamento, zonas: Tela.geometria(b), dibujo: b.imagen, imagen: ruta[b.Departamento], firma: firma(b) }; })
        };
    });
    datos.catch(function () {
        Swal.fire({ icon: 'error', title: 'No se pudieron cargar las banderas', text: 'Revisa tu conexión e inténtalo de nuevo.', confirmButtonText: 'Reintentar', allowOutsideClick: false }).then(function () { raiz.location.reload(); });
    });

    /* ---------------------------------------------- Común a los dos juegos ---------------------------------------------- */

    var partida = null;   // { tipo, banderas, n, correctas, incorrectas, racha, bloqueada, segundos }

    /** Lleva las estadísticas del juego elegido al hueco del HUD (mismos nodos: conservan su id). */
    function llenarHud(plantilla) {
        var hud = id('hud-stats'), origen = id(plantilla);
        if (!hud) { return; }
        while (origen.firstElementChild) { hud.appendChild(origen.firstElementChild); }
        hud.hidden = false;
    }
    function barra(nombre, fraccion) { var b = id(nombre); if (b) { b.style.setProperty('--ev-p', String(Math.max(0, Math.min(1, fraccion)))); } }

    /** Guirnalda de diez banderines: cada bandera resuelta cuelga aquí su miniatura. */
    function guirnalda() {
        doc.querySelectorAll('.bnd-avance').forEach(function (ol) {
            ol.textContent = '';
            for (var i = 0; i < TOTAL; i++) { ol.appendChild(crear('li')); }
        });
    }
    function banderin(n, estado, ruta) {
        doc.querySelectorAll('.bnd-avance').forEach(function (ol) {
            var li = ol.children[n];
            if (!li) { return; }
            li.className = 'is-' + estado;
            li.innerHTML = estado === 'actual' ? '' : '<img src="' + encodeURI(ruta) + '" alt="">' + icono(estado === 'bien' ? 'check' : 'close');
        });
    }
    /** Centro de un nodo en px de pantalla, de donde salen las reacciones del fondo. */
    function centroDe(nodo) { var r = nodo.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function mensaje(nodo, texto, tono) { nodo.className = 'bnd-mensaje' + (tono ? ' is-' + tono : ''); nodo.textContent = texto; if (texto) { anunciar(texto); } }

    function anotar(bien, bandera) {
        partida[bien ? 'correctas' : 'incorrectas'] += 1;
        partida.racha = bien ? partida.racha + 1 : 0;
        partida.hechas.push({ bien: bien, bandera: bandera });
        banderin(partida.n, bien ? 'bien' : 'mal', bandera.imagen);
        sonido.archivo(bien ? '../sounds/ok.mp3' : '../sounds/over.mp3');
        fondo.reaccionar(bien ? 'acierto' : 'error');
        if (bien) { sonido.sonar('tela'); }
    }
    function textoAcierto(nombre) { return partida.racha >= 3 ? '¡Increíble! ' + partida.racha + ' aciertos seguidos' : '¡Muy bien! Es la bandera de ' + nombre; }

    function empezar(tipo) {
        partida = { tipo: tipo, banderas: [], hechas: [], n: 0, correctas: 0, incorrectas: 0, racha: 0, bloqueada: true, segundos: 0 };
        if (raiz.EVJuego && raiz.EVJuego.contexto) { raiz.EVJuego.contexto('Normal · ' + (tipo === 'pinta' ? 'Pinta la bandera' : 'Adivina la bandera')); } // nivel · tema bajo el título del encabezado
        partida.cronometro = raiz.setInterval(function () { partida.segundos += 1; }, 1000);
        guirnalda();
        sonido.musica('../sounds/fondo.mp3');
    }
    /** Fin de la partida (diez banderas o reloj agotado): repaso breve y, solo, la ventana final de estrellas y Top 5. */
    function terminar(sinTiempo) {
        raiz.clearInterval(partida.cronometro); raiz.clearInterval(partida.reloj);
        partida.bloqueada = true;
        var gano = !sinTiempo && partida.correctas >= MINIMO;
        var titulo = sinTiempo ? '¡Se acabó el tiempo!' : (gano ? '¡Felicidades!' : '¡Casi!');
        // Sin botón «Ver mi puntaje»: el repaso se ve unos segundos y luego se abre la ventana final
        // (esa ya no se puede cerrar: solo sale con «Jugar de nuevo» o «Volver al portal»).
        resumen(titulo, 'Acertaste ' + partida.correctas + ' de ' + TOTAL + ' banderas.', function () {
            var nombre = partida.tipo === 'pinta' ? 'Pinta la bandera' : 'Adivina la bandera';
            guardar_resultado(nombre, partida.correctas, partida.segundos, 'Normal', 'Categoría Única', partida.correctas / TOTAL);
        });
        raiz.setTimeout(function () {
            sonido.archivo(gano ? '../sounds/victory.mp3' : '../sounds/game_over.mp3');
            fondo.reaccionar(gano ? 'victoria' : 'derrota');
        }, 350);
    }
    var REPASO_MS = 4500;   // lo que dura el repaso antes de pasar solo al resultado
    /** Repaso final de las banderas (acertadas y falladas), con barra de espera; `despues` se llama al cerrarse solo. */
    function resumen(titulo, texto, despues) {
        var caja = crear('div'), lista = crear('ol', 'bnd-repaso');
        partida.hechas.forEach(function (h) {
            var li = crear('li', h.bien ? 'is-bien' : 'is-mal');
            li.innerHTML = '<span class="bnd-repaso__tela"><img src="' + encodeURI(h.bandera.imagen) + '" alt="">' + icono(h.bien ? 'check' : 'close') + '</span>';
            li.append(crear('span', 'bnd-repaso__nombre', h.bandera.nombre), crear('span', 'ev-sr-only', h.bien ? ': acertada' : ': fallada'));
            lista.appendChild(li);
        });
        caja.append(crear('p', 'bnd-repaso__texto', texto), lista, crear('p', 'bnd-repaso__espera', 'Preparando tu resultado…'));
        Swal.fire({
            title: titulo, html: caja, customClass: { popup: 'bnd-final' }, allowOutsideClick: false, allowEscapeKey: false,
            showConfirmButton: false, timer: REPASO_MS, timerProgressBar: true
        }).then(function () { despues(); });
    }

    /* ---------------------------------------------- Pinta la bandera ---------------------------------------------- */

    var caja = id('contenedor_bandera'), paleta = doc.querySelector('.paleta-colores'), avisoPinta = id('bnd-mensaje-pinta');
    var color = null, dibujo = null, tela = null, pincel = id('bnd-pincel');

    function pintarPaleta(colores) {
        paleta.textContent = '';
        raiz.EvAzar.barajar(colores).forEach(function (c) {
            var b = crear('button', 'color');
            b.type = 'button'; b.dataset.hex = c.hex; b.style.setProperty('--c', c.hex);
            b.setAttribute('aria-label', 'Color ' + c.color); b.setAttribute('aria-pressed', 'false');
            b.append(crear('span', 'bnd-utensilio'), crear('span', 'bnd-color__nombre', c.color));
            b.addEventListener('click', function () { elegirColor(b); });
            b.addEventListener('pointerdown', function (e) { agarrar(e, b); });
            paleta.appendChild(b);
        });
        vestirUtensilios();
    }
    function vestirUtensilios() {
        doc.querySelectorAll('.bnd-utensilio').forEach(function (u) { u.innerHTML = Taller.recipiente(mundo()); });
        doc.querySelectorAll('.bnd-pincel').forEach(function (p) { p.innerHTML = Taller.pincel(mundo()); });
    }
    function elegirColor(boton) {
        if (color === boton.dataset.hex) { return; }
        color = boton.dataset.hex;
        paleta.querySelectorAll('.color').forEach(function (c) { var si = c === boton; c.classList.toggle('activo', si); c.setAttribute('aria-pressed', si ? 'true' : 'false'); });
        pincel.style.setProperty('--c', color);
        sonido.sonar('gota');
    }

    function mostrarBandera() {
        var b = partida.banderas[partida.n];
        id('departamento').textContent = b.nombre;
        id('pregunta').textContent = partida.n + 1;
        barra('bnd-barra-pinta', (partida.n + 1) / TOTAL);
        banderin(partida.n, 'actual');
        mensaje(avisoPinta, '');
        return (b.dibujo ? cargar(b.dibujo) : Promise.resolve(null)).then(function (imagen) {
            if (tela) { tela.destruir(); }
            caja.textContent = '';
            dibujo = Tela.pintable(b.zonas, imagen);
            var lienzo = crear('canvas', 'bnd-tela'), zonas = crear('div', 'bnd-zonas');
            lienzo.setAttribute('aria-hidden', 'true');
            b.zonas.forEach(function (z, i) { zonas.appendChild(zona(z, i)); });
            caja.append(lienzo, zonas);
            tela = Tela.ondear(lienzo, dibujo, { reducido: reducido });
            caja.className = 'contenedor'; void caja.offsetWidth; caja.classList.add('is-izada');
            accion('validar');
            sonido.sonar('tela');
            partida.bloqueada = false;
        });
    }
    /** Botón transparente con la forma de la zona: recibe el toque, el arrastre y el teclado; lo que se ve lo dibuja la tela. */
    function zona(z, i) {
        var xs = z.puntos.map(function (p) { return p[0]; }), ys = z.puntos.map(function (p) { return p[1]; });
        var x = Math.min.apply(null, xs), y = Math.min.apply(null, ys), w = Math.max.apply(null, xs) - x, h = Math.max.apply(null, ys) - y;
        var b = crear('button', 'seccion_bandera');
        b.type = 'button'; b.dataset.zona = i;
        b.setAttribute('aria-label', 'Pintar la franja ' + (i + 1) + ' de la bandera');
        b.style.cssText = 'left:' + x * 100 + '%;top:' + y * 100 + '%;width:' + w * 100 + '%;height:' + h * 100 + '%;clip-path:polygon(' +
            z.puntos.map(function (p) { return (p[0] - x) / w * 100 + '% ' + (p[1] - y) / h * 100 + '%'; }).join(',') + ')';
        b.addEventListener('click', function (e) { pintarZona(b, e.detail ? e.clientX : null, e.clientY); });
        b.addEventListener('focus', function () { if (b.matches(':focus-visible')) { dibujo.resaltar(i); } });
        b.addEventListener('blur', function () { dibujo.resaltar(-1); });
        return b;
    }
    /** `x`, `y`: punto tocado en px de pantalla; sin él (teclado) la pintura sale del centro de la franja. */
    function pintarZona(boton, x, y) {
        if (!partida || partida.bloqueada) { return; }
        if (!color) {
            Swal.fire({ icon: 'info', title: 'Elige un color', text: 'Primero toca un color de la repisa y después la franja que quieres pintar.', showConfirmButton: false, timer: 2500 });
            return;
        }
        var i = Number(boton.dataset.zona), r = caja.getBoundingClientRect(), c = dibujo.centro(i);
        var p = x === null ? { x: c[0], y: c[1] } : { x: (x - r.left) / r.width, y: (y - r.top) / r.height };
        dibujo.pintar(i, color, p.x, p.y, reducido);
        boton.dataset.colorPintado = color;
        boton.setAttribute('aria-label', 'Franja ' + (i + 1) + ' pintada de ' + nombreColor(color));
        sonido.sonar('brocha');
        var punto = { x: r.left + p.x * r.width, y: r.top + p.y * r.height };
        salpicar(punto, color);
        fondo.reaccionar('toque', punto);
        moverPincel(punto.x, punto.y, true);
        mensaje(avisoPinta, '');
    }
    function nombreColor(hex) { var b = paleta.querySelector('[data-hex="' + hex + '"] .bnd-color__nombre'); return b ? b.textContent : ''; }
    /** Gotas que saltan desde donde se pinta. */
    function salpicar(p, tono) {
        if (reducido) { return; }
        for (var i = 0; i < 12; i++) {
            var g = crear('i', 'bnd-gota'), a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 80, t = 8 + Math.random() * 14;
            g.style.cssText = 'left:' + p.x + 'px;top:' + p.y + 'px;width:' + t + 'px;height:' + t + 'px;background:' + tono;
            body.appendChild(g);
            g.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d - 30) + 'px)', offset: 0.55, easing: 'ease-in' }, { transform: 'translate(' + Math.cos(a) * d * 1.2 + 'px,' + (Math.sin(a) * d + 70) + 'px) scale(.2)', opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish = quitar(g);
        }
    }
    function quitar(n) { return function () { n.remove(); }; }

    /** Botones del juego: «Validar» y «Limpiar» mientras se pinta; «Siguiente» cuando se muestra la solución. */
    function accion(cual) {
        id('boton_validar').hidden = id('boton_limpiar').hidden = cual !== 'validar';
        id('boton_siguiente').hidden = cual !== 'siguiente';
        enEspera(false);
    }
    /** Apaga «Validar» y «Limpiar» mientras se muestra el resultado, sin quitarles el foco del teclado. */
    function enEspera(si) { ['boton_validar', 'boton_limpiar'].forEach(function (b) { id(b).setAttribute('aria-disabled', si ? 'true' : 'false'); }); }
    function verificarBanderas() {
        if (!partida || partida.bloqueada) { return; }
        var b = partida.banderas[partida.n], colores = b.zonas.map(function (z, i) { return dibujo.color(i); });
        if (colores.indexOf(null) >= 0) {
            mensaje(avisoPinta, 'Te falta pintar alguna franja', 'aviso');
            caja.classList.remove('is-temblor'); void caja.offsetWidth; caja.classList.add('is-temblor');
            return;
        }
        partida.bloqueada = true;   // hasta la próxima bandera: un segundo «Validar» no cuenta
        enEspera(true);
        var malas = b.zonas.map(function (z, i) { return i; }).filter(function (i) { return colores[i] !== b.zonas[i].color; }), bien = !malas.length;
        anotar(bien, b);
        id('correctas_pinta').textContent = partida.correctas;
        caja.appendChild(crear('span', bien ? 'bandera-correcta bnd-sello' : 'bandera-incorrecta bnd-sello')).innerHTML = icono(bien ? 'check' : 'close');
        if (bien) {
            mensaje(avisoPinta, textoAcierto(b.nombre), 'bien');
            tela.fuerza(1);
            raiz.setTimeout(function () { caja.classList.add('is-arriba'); }, reducido ? 1500 : 1700);
            raiz.setTimeout(siguiente, reducido ? 1700 : 2350);
            return;
        }
        mensaje(avisoPinta, malas.length === 1 ? 'Casi: una franja no es de ese color' : 'Casi: ' + malas.length + ' franjas no son de ese color', 'mal');
        dibujo.marcar(malas);
        raiz.setTimeout(function () {
            dibujo.marcar([]);
            malas.forEach(function (i) { var c = dibujo.centro(i); dibujo.pintar(i, b.zonas[i].color, c[0], c[1], reducido); });
            mensaje(avisoPinta, 'Así es la bandera de ' + b.nombre, 'solucion');
            sonido.sonar('brocha');
            accion('siguiente');
            id('boton_siguiente').focus({ preventScroll: true });
        }, 1700);
    }
    function siguiente() {
        partida.n += 1;
        if (partida.n >= TOTAL) { terminar(); return; }
        if (partida.tipo === 'pinta') { mostrarBandera(); } else { mostrarOpciones(); }
    }
    function limpiarBanderas() {
        if (!partida || partida.bloqueada) { return; }
        dibujo.limpiar();
        caja.querySelectorAll('.seccion_bandera').forEach(function (b, i) { delete b.dataset.colorPintado; b.setAttribute('aria-label', 'Pintar la franja ' + (i + 1) + ' de la bandera'); });
        mensaje(avisoPinta, '');
        sonido.sonar('tela');
    }

    /* ---- Pincel y arrastre ---- */

    var arrastre = null, ocultar = 0;
    function moverPincel(x, y, unMomento) {
        pincel.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        pincel.classList.add('is-visible');
        raiz.clearTimeout(ocultar);
        if (unMomento) { pincel.classList.remove('is-pintando'); void pincel.offsetWidth; pincel.classList.add('is-pintando'); }
        if (unMomento && !raiz.matchMedia('(hover: hover)').matches) { ocultar = raiz.setTimeout(function () { pincel.classList.remove('is-visible'); }, 650); }
    }
    function agarrar(e, boton) {
        if (!partida || partida.bloqueada || e.button) { return; }
        elegirColor(boton);
        arrastre = { x: e.clientX, y: e.clientY, activo: false };
        if (boton.hasPointerCapture && boton.hasPointerCapture(e.pointerId)) { boton.releasePointerCapture(e.pointerId); }
    }
    function zonaEn(x, y) { var n = doc.elementFromPoint(x, y); return n && n.closest ? n.closest('.seccion_bandera') : null; }
    doc.addEventListener('pointermove', function (e) {
        if (arrastre && !arrastre.activo && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 10) { arrastre.activo = true; body.classList.add('bnd-arrastrando'); }
        var enTaller = e.target.closest && e.target.closest('.bnd-bandera, .bnd-repisa') && partida && partida.tipo === 'pinta';
        if ((arrastre && arrastre.activo) || (enTaller && e.pointerType === 'mouse')) { moverPincel(e.clientX, e.clientY); } else if (e.pointerType === 'mouse') { pincel.classList.remove('is-visible'); }
    }, { passive: true });
    doc.addEventListener('pointerup', function (e) {
        var a = arrastre; arrastre = null; body.classList.remove('bnd-arrastrando');
        if (!a || !a.activo) { return; }
        var destino = zonaEn(e.clientX, e.clientY);
        if (destino) { pintarZona(destino, e.clientX, e.clientY); } else if (e.pointerType !== 'mouse') { pincel.classList.remove('is-visible'); }
    });
    doc.addEventListener('pointercancel', function () { arrastre = null; body.classList.remove('bnd-arrastrando'); pincel.classList.remove('is-visible'); });

    /* ---------------------------------------------- Adivina la bandera ---------------------------------------------- */

    var fila = id('contenedor_banderas_row'), avisoAdivina = id('bnd-mensaje-adivina'), telas = [], todas = [];

    /** Bandera ya pintada, con los mismos datos que «Pinta»: los dos juegos enseñan siempre lo mismo. */
    function dibujoDe(b) {
        return (b.dibujo ? cargar(b.dibujo) : Promise.resolve(null)).then(function (imagen) {
            var d = Tela.pintable(b.zonas, imagen);
            b.zonas.forEach(function (z, i) { d.pintar(i, z.color, 0.5, 0.5, true); });
            return d;
        });
    }
    function mostrarOpciones() {
        var b = partida.banderas[partida.n], opciones = [b];
        // Tres distractores al azar que no se vean igual que la respuesta ni entre sí.
        raiz.EvAzar.barajar(todas).forEach(function (o) {
            if (opciones.length < 4 && opciones.every(function (x) { return x.firma !== o.firma; })) { opciones.push(o); }
        });
        opciones = raiz.EvAzar.barajar(opciones);
        id('departamento_adivinar').textContent = b.nombre;
        id('pregunta_adivina').textContent = partida.n + 1;
        banderin(partida.n, 'actual');
        mensaje(avisoAdivina, '');
        return Promise.all(opciones.map(function (o) { return dibujoDe(o); })).then(function (dibujos) {
            telas.forEach(function (t) { t.destruir(); });
            fila.textContent = '';
            telas = opciones.map(function (o, i) {
                var hueco = crear('div', 'bnd-opcion'), boton = crear('button', 'bandera-adivinar'), lienzo = crear('canvas', 'bnd-tela');
                hueco.style.setProperty('--i', i);
                boton.type = 'button'; boton.setAttribute('aria-label', 'Bandera ' + (i + 1)); lienzo.setAttribute('aria-hidden', 'true');
                boton.appendChild(lienzo); hueco.appendChild(boton); fila.appendChild(hueco);
                var t = Tela.ondear(lienzo, dibujos[i], { reducido: reducido });
                boton.addEventListener('click', function () { responder(o, hueco); });
                boton.addEventListener('pointerenter', function () { t.fuerza(0.75); });
                boton.addEventListener('pointerleave', function () { t.fuerza(0.4); });
                t.opcion = o; t.hueco = hueco;
                return t;
            });
            partida.bloqueada = false;
        });
    }
    function responder(opcion, hueco) {
        if (partida.bloqueada) { return; }
        partida.bloqueada = true;
        var b = partida.banderas[partida.n], bien = opcion === b;
        anotar(bien, b);
        id(bien ? 'correctas_adivina' : 'incorrectas_adivina').textContent = partida[bien ? 'correctas' : 'incorrectas'];
        telas.forEach(function (t) {
            var esta = t.opcion === b;
            t.hueco.classList.add(esta ? 'is-correcta' : 'is-otra');
            if (esta) { t.fuerza(1); }
            if (esta || t.hueco === hueco) { t.hueco.appendChild(crear('span', (esta ? 'bandera-correcta-adivina' : 'bandera-incorrecta-adivina') + ' bnd-sello')).innerHTML = icono(esta ? 'check' : 'close'); }
        });
        mensaje(avisoAdivina, bien ? textoAcierto(b.nombre) : 'Esa es la de ' + opcion.nombre + '. La de ' + b.nombre + ' es la marcada en verde', bien ? 'bien' : 'mal');
        raiz.setTimeout(siguiente, bien ? 1700 : 3000);
    }
    function iniciarReloj() {
        var quedan = MINUTOS * 60, texto = id('timer_text_adivina');
        partida.reloj = raiz.setInterval(function () {
            quedan -= 1;
            texto.textContent = String(Math.floor(quedan / 60)).padStart(2, '0') + ':' + String(quedan % 60).padStart(2, '0');
            barra('bnd-barra-adivina', quedan / (MINUTOS * 60));
            id('bnd-reloj').classList.toggle('is-low', quedan <= 60);
            if (quedan > 0) { return; }
            partida.n = TOTAL;
            terminar(true);   // antes abría el repaso sin seguir al resultado (y fallaba al cerrarlo)
        }, 1000);
    }

    /* ---------------------------------------------- Elección de juego ---------------------------------------------- */

    /** Banderas de muestra de las dos tarjetas: una a medio pintar y otra con la interrogación. */
    function pintarMuestras() {
        doc.querySelectorAll('.bnd-muestra canvas').forEach(function (c) {
            var franjas = ['#ffcd00', '#1047ae', '#d5202c'].map(function (color, i) { return { color: color, puntos: [[0, [0, 0.5, 0.75][i]], [1, [0, 0.5, 0.75][i]], [1, [0.5, 0.75, 1][i]], [0, [0.5, 0.75, 1][i]]] }; });
            var d = Tela.pintable(franjas, null);
            if (c.dataset.muestra === 'pinta') {
                d.pintar(0, franjas[0].color, 0.5, 0.2, true); d.pintar(1, franjas[1].color, 0.5, 0.6, true);
            } else {
                d.avanzar(0);
                var g = d.plano.getContext('2d');
                g.fillStyle = '#fffdf5'; g.fillRect(0, 0, Tela.W, Tela.H); g.fillStyle = '#d5202c'; g.font = '700 330px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', Tela.W / 2, Tela.H / 2 + 20);
                d = { plano: d.plano, avanzar: function () {} };
            }
            Tela.ondear(c, d, { reducido: reducido }).fuerza(0.6);
        });
    }
    /** Bootstrap ignora `hide` mientras la ventana aún se abre: si se toca una tarjeta tan pronto, se cierra en cuanto termina. */
    var eleccionAbierta = false;
    function cerrarEleccion() { if (eleccionAbierta) { $('#myModal').modal('hide'); } }
    function iniciarJuego(tipo) {
        if (partida) { return; }   // dos toques rápidos en las tarjetas no abren dos partidas
        cerrarEleccion();
        empezar(tipo);
        llenarHud(tipo === 'pinta' ? 'bnd-hud-pinta' : 'bnd-hud-adivina');
        id(tipo === 'pinta' ? 'contenedor_juego1' : 'contenedor_juego2').hidden = false;
        datos.then(function (d) {
            todas = d.banderas;
            partida.banderas = raiz.EvAzar.elegirSinRepetir('banderas:' + tipo, d.banderas, TOTAL, function (b) { return b.nombre; });
            if (tipo === 'pinta') { pintarPaleta(d.colores); return mostrarBandera(); }
            iniciarReloj();
            return mostrarOpciones();
        });
    }

    /* ---------------------------------------------- Arranque ---------------------------------------------- */

    function vestir() {
        var m = mundo();
        fondo.cambiarMundo(m);
        raiz.LabArte.vestir(body, m, function () { return mundo() === m; });
        vestirUtensilios();
    }
    vestir();
    new raiz.MutationObserver(vestir).observe(body, { attributes: true, attributeFilter: ['data-world'] });
    pintarMuestras();

    doc.querySelectorAll('.cajon_juego').forEach(function (b) { b.addEventListener('click', function () { iniciarJuego(b.dataset.juego); }); });
    id('boton_validar').addEventListener('click', verificarBanderas);
    id('boton_limpiar').addEventListener('click', limpiarBanderas);
    id('boton_siguiente').addEventListener('click', function () { accion(''); siguiente(); });
    doc.querySelectorAll('.bnd-reiniciar').forEach(function (b) { b.addEventListener('click', function () { raiz.location.reload(); }); });
    // Bootstrap no atrapa el foco (data-focus="false": el HUD del marco sigue usable), así que se lleva a la primera tarjeta.
    $('#myModal').on('shown.bs.modal', function () {
        eleccionAbierta = true;
        if (partida) { cerrarEleccion(); } else { doc.querySelector('#myModal .cajon_juego').focus(); }
    });
    pantalla_completa('#201dab', '#e30e0e', 'bold').then(function () { $('#myModal').modal('show'); });

    if (/[?&]bnd-prueba=1/.test(raiz.location.search)) {
        raiz.BndDebug = {
            partida: function () { return partida; }, opciones: function () { return telas.map(function (t) { return t.opcion; }); },
            /** Pinta la bandera actual con sus colores (o mal la primera franja) y valida. */
            resolver: function (bien) {
                partida.banderas[partida.n].zonas.forEach(function (z, i) { dibujo.pintar(i, bien || i ? z.color : (z.color === '#ff69b4' ? '#000000' : '#ff69b4'), 0.5, 0.5, true); });
                verificarBanderas();
            },
            ultima: function () { partida.n = TOTAL - 1; }
        };
    }
}(window, window.jQuery));
