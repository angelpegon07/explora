/**
 * cm-juego.js — une las piezas de «Completa la oración» (2026-12-14): la página (ventanas de tema y nivel, barra del juego,
 * construcción, oración con su hueco, carril de objetos, comodines), las reglas (CmPartida), la construcción del mundo
 * (CmObra), los objetos que cruzan (CmCarril), el fondo vivo (LabFondo) y el sonido.
 *
 * Flujo: pantalla completa → #cmTemaModal (paso 1 de 2) → #cmNivelModal (paso 2 de 2; sin parpadeo: EVJuego.cambiarVentana)
 * → partida de 10 oraciones. En cada una las opciones cruzan la escena y se atrapa una (clic, arrastre al hueco o teclas 1–4).
 * Acierto: la palabra vuela al hueco y se pone una pieza de la construcción; fallo: se ve la respuesta y queda el hueco de la
 * pieza. Tras la última, estrellas sobre la construcción y la ventana final común (guardar_resultado con el modo de siempre,
 * «Completa la oración»: los puntos como puntaje, el nombre del tema como categoría y la parte acertada como logro).
 *
 * Marco del mundo: el de Ubica (UbTableros.marco) como border-image; variables en <body>: --cm-marco, --cm-marco-corte,
 * --cm-tablero, --cm-acento (ver la cabecera de css/ev/piel-juego-completa.css).
 * Con ?cm-prueba=1 expone window.CmDebug: { partida, resultado, reacciones, elegir(op), acertar(), fallar(), escapar(), siguiente() }.
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document, P = raiz.CmPartida;
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var prueba = /[?&]cm-prueba=1\b/.test(raiz.location.search);
    var debug = prueba ? (raiz.CmDebug = { partida: null, resultado: null, reacciones: [] }) : null;
    var CRUCE = { nivel1: 13000, nivel2: 8500 };   // ms que tarda cada objeto en cruzar la escena
    var LENTO = 1.7;                               // comodín «Más tiempo»
    var PAUSA_BIEN = 1900, PAUSA_MAL = 3000, PAUSA_FIN = 2600;

    function $(id) { return doc.getElementById(id); }
    var progreso = $('cm-progreso'), puntosEl = $('cm-puntos'), rachaEl = $('cm-racha'), rachaCaja = $('cm-racha-caja');
    var multiEl = $('cm-multi'), aviso = $('cm-aviso'), principal = $('cm-principal'), categoriaEl = $('cm-categoria');
    var antes = $('cm-antes'), despues = $('cm-despues'), hueco = $('cm-hueco'), papel = $('cm-papel'), mensaje = $('cm-mensaje');
    var estrellasEl = $('cm-estrellas');
    var botones = { mitad: $('cm-mitad'), letra: $('cm-letra'), tiempo: $('cm-tiempo') };
    var datos = null, tema = null, nivelClave = null, partida = null, segundos = 0, reloj = null, musica = null, espera = null;

    function mundo() { return doc.body.getAttribute('data-world'); }

    /* ------------------------------------------- Altura del HUD ------------------------------------------- */
    // marco-juego.js la publica en <html>, pero piel-juego.css la redeclara en body.jv-game (64 px): se mide aquí sobre <body>.
    var hud = $('hud');
    if (hud) {
        var medirHud = function () { doc.body.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px'); };
        medirHud();
        if (raiz.ResizeObserver) { new raiz.ResizeObserver(medirHud).observe(hud); } else { raiz.addEventListener('resize', medirHud); }
    }

    /* ------------------------------ Fondo vivo, marco del mundo y construcción (cambian con el mundo) ------------------------------ */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido }) : null;
    function reaccionar(suceso, punto) { if (debug) { debug.reacciones.push(suceso); } if (fondo) { fondo.reaccionar(suceso, punto); } }
    function centro(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

    function vestir(m) {
        var T = raiz.UbTableros, lado = 480, pal = T.paleta(m), est = doc.body.style;
        est.setProperty('--cm-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--cm-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--cm-tablero', pal.fondo);
        est.setProperty('--cm-acento', pal.acento);
    }
    vestir(mundo());
    var obra = raiz.CmObra.crear($('cm-obra'), mundo());
    var carril = raiz.CmCarril.crear({ caja: $('cm-carril'), destino: hueco, reducido: reducido });
    new raiz.MutationObserver(function () {
        vestir(mundo());
        if (fondo) { fondo.cambiarMundo(mundo()); }
        obra.cambiarMundo(mundo());
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    /* ------------------------------------------- Sonido ------------------------------------------- */
    function sonar(nombre, volumen, bucle) {
        var a = new raiz.Audio('../sounds/' + nombre + '.mp3');
        a.volume = volumen; a.loop = !!bucle;
        var p = a.play();
        if (p && p.catch) { p.catch(function () { /* sin permiso para sonar todavía: se sigue sin sonido */ }); }
        return a;
    }

    /* ------------------------------------------- Ventanas ------------------------------------------- */
    function abrirModal(id) {
        var el = $(id);
        el.addEventListener('shown.bs.modal', function () { el.dataset.abierto = '1'; }, { once: true });
        raiz.bootstrap.Modal.getOrCreateInstance(el).show();
    }
    /** Bootstrap ignora `hide()` mientras el diálogo aún se está abriendo: en ese caso se espera a que termine. */
    function cerrarModal(id) {
        var el = $(id), m = raiz.bootstrap.Modal.getOrCreateInstance(el);
        if (el.dataset.abierto) { m.hide(); } else { el.addEventListener('shown.bs.modal', function () { m.hide(); }, { once: true }); }
    }
    var cargaDatos = raiz.fetch('completa.json').then(function (r) { return r.json(); }).then(function (d) { datos = d; pintarTemas(); });

    /** Tarjetas de tema: <button> con el mapa del tema y su nombre (textContent). */
    function pintarTemas() {
        var caja = $('cm-temas');
        caja.textContent = '';
        Object.keys(datos).forEach(function (clave) {
            var t = datos[clave], b = doc.createElement('button'), img = doc.createElement('img'), nombre = doc.createElement('span');
            b.type = 'button'; b.className = 'jv-choice jv-choice--cat'; b.dataset.tema = clave;
            img.src = t.mapa; img.alt = ''; img.className = 'cm-tema__img';
            nombre.className = 'jv-choice__name'; nombre.textContent = t.nombre;
            b.append(img, nombre);
            b.addEventListener('click', function () { elegirTema(clave); });
            caja.appendChild(b);
        });
    }
    function elegirTema(clave) {
        if (tema) { return; }
        tema = datos[clave];
        categoriaEl.textContent = tema.nombre;
        raiz.EVJuego.cambiarVentana('cmTemaModal', 'cmNivelModal', abrirModal, cerrarModal);
    }
    Array.prototype.forEach.call(doc.querySelectorAll('#cmNivelModal [data-nivel]'), function (b) {
        b.addEventListener('click', function () {
            if (nivelClave || !tema) { return; }
            nivelClave = b.getAttribute('data-nivel');
            if (raiz.EVJuego && raiz.EVJuego.contexto) { raiz.EVJuego.contexto(P.NIVELES[nivelClave] + ' · ' + tema.nombre); } // nivel · tema bajo el título del encabezado
            cerrarModal('cmNivelModal');
            empezar(tema[nivelClave] || []);
        });
    });

    /* ------------------------------------------- Partida ------------------------------------------- */
    function anunciar(texto) { if (mensaje) { mensaje.textContent = texto; } }

    /** Aviso breve en la barra («+20», «¡Fallo!», «¡Otra vez!»). */
    var avisoBarra = null;
    function avisarBarra(texto, tipo) {
        aviso.textContent = texto;
        aviso.className = 'is-' + tipo;
        raiz.clearTimeout(avisoBarra);
        avisoBarra = raiz.setTimeout(function () { aviso.className = ''; aviso.textContent = ''; }, 1100);
    }

    function pintarBarra() {
        progreso.textContent = 'Oración ' + partida.ronda + ' de ' + partida.total;
        puntosEl.textContent = String(partida.puntos);
        rachaEl.textContent = String(partida.racha);
        var m = P.multiplicador(partida.racha + 1);   // lo que valdrá el próximo acierto
        multiEl.textContent = m > 1 ? '×' + m : '';
        rachaCaja.classList.toggle('is-on', partida.racha >= 2);
        Object.keys(botones).forEach(function (n) {
            botones[n].disabled = !partida.comodines[n] || partida.estado !== 'jugando';
            botones[n].classList.toggle('is-gastado', !partida.comodines[n]);
        });
    }
    function duracion() { return CRUCE[nivelClave] * (partida.lenta ? LENTO : 1); }

    /** Hueco de la oración: vacío (con la primera letra si Genio la dio), o con la palabra puesta. */
    function pintarHueco(texto, estado) {
        hueco.textContent = texto || '';
        hueco.className = 'cm-hueco' + (estado ? ' is-' + estado : '');
    }

    /** La palabra atrapada vuela desde su objeto hasta el hueco (sin movimiento reducido). */
    function volar(el, texto, alLlegar) {
        if (reducido || !el) { alLlegar(); return; }
        var o = el.getBoundingClientRect(), d = hueco.getBoundingClientRect();
        var v = doc.createElement('span');
        v.className = 'cm-vuela';
        v.textContent = texto;
        v.style.left = o.left + 'px'; v.style.top = o.top + 'px';
        doc.body.appendChild(v);
        var w = v.getBoundingClientRect();
        var dx = d.left + d.width / 2 - (o.left + w.width / 2), dy = d.top + d.height / 2 - (o.top + w.height / 2);
        raiz.requestAnimationFrame(function () {
            v.style.transform = 'translate(' + dx + 'px, ' + dy + 'px) scale(1.1)';
        });
        var hecho = false;
        function fin() { if (hecho) { return; } hecho = true; v.remove(); alLlegar(); }
        v.addEventListener('transitionend', fin, { once: true });
        raiz.setTimeout(fin, 700);
    }

    function empezar(lista) {
        partida = P.crear({ oraciones: lista, nivel: nivelClave });
        if (debug) { debug.partida = partida; }

        partida.on('acierto', function (d) {
            var el = carril.objeto(d.opcion), ronda = partida.ronda;
            carril.detener();
            carril.marcar(d.opcion, 'bien');
            sonar('ok', 0.29);
            avisarBarra('+' + d.puntos, 'bien');
            pintarBarra();
            anunciar('¡Bien! «' + d.opcion + '». ' + (d.multiplicador > 1 ? 'Racha de ' + d.racha + ': puntos ×' + d.multiplicador + '. ' : '') + 'Pieza ' + ronda + ' puesta.');
            volar(el, d.opcion, function () {
                pintarHueco(d.opcion, 'bien');
                papel.classList.add('is-bien');
                obra.poner(ronda);
                reaccionar('acierto', centro(hueco));
            });
            espera = raiz.setTimeout(siguiente, PAUSA_BIEN);
        });
        partida.on('fallo', function (d) {
            carril.detener();
            if (d.opcion) { carril.marcar(d.opcion, 'mal'); }
            sonar('over', 0.29);
            avisarBarra('¡Fallo!', 'mal');
            pintarHueco(d.respuesta, 'solucion');
            papel.classList.add('is-mal');
            obra.hueco(partida.ronda);
            reaccionar('error', centro(hueco));
            anunciar((d.motivo === 'escapada' ? 'Se escaparon todas. ' : 'No era «' + d.opcion + '». ') + 'La respuesta era «' + d.respuesta + '».');
            pintarBarra();
            espera = raiz.setTimeout(siguiente, PAUSA_MAL);
        });
        partida.on('vuelta', function () {
            avisarBarra('¡Otra vez!', 'vuelta');
            anunciar('Se escaparon. ¡Vuelven a pasar!');
            carril.otraVuelta();
        });
        partida.on('comodin', function (r) {
            sonar('ok', 0.15);
            if (r.nombre === 'mitad') {
                r.quitadas.forEach(carril.quitar);
                anunciar('Quedan dos opciones.');
            } else if (r.nombre === 'letra') {
                pintarHueco(r.letra + '…', 'pista');
                anunciar('Genio dice: empieza por ' + r.letra + '.');
            } else {
                carril.cambiarDuracion(duracion());
                anunciar('Ahora van más despacio.');
            }
            pintarBarra();
        });
        partida.on('fin', function (r) {
            raiz.clearInterval(reloj);
            if (musica) { musica.pause(); }
            obra.celebrar();
            mostrarEstrellas(r.estrellas);
            var bien = r.estrellas >= 2;
            sonar(bien ? 'victory' : 'game_over', 0.29);
            reaccionar(bien ? 'victoria' : 'derrota');
            anunciar('Fin de la partida: ' + r.aciertos + ' de ' + r.total + ' oraciones, ' + r.puntos + ' puntos y ' + r.estrellas + (r.estrellas === 1 ? ' estrella.' : ' estrellas.'));
            raiz.setTimeout(function () {
                var res = { juego: 'Completa la oración', puntaje: r.puntos, segundos: segundos, nivel: P.NIVELES[nivelClave], categoria: tema.nombre, logro: r.aciertos / r.total };
                if (debug) { debug.resultado = res; }
                raiz.guardar_resultado(res.juego, res.puntaje, res.segundos, res.nivel, res.categoria, res.logro);
            }, PAUSA_FIN);
        });

        principal.hidden = false;
        obra.reiniciar();
        musica = sonar('fondo_arrastra', 0.1, true);
        reloj = raiz.setInterval(function () { segundos++; }, 1000);
        mostrarOracion();
    }

    function mostrarOracion() {
        var partes = partida.partes(), largo = Math.max.apply(null, partida.opciones.map(function (o) { return o.length; }));
        antes.textContent = partes[0];
        despues.textContent = partes[1];
        hueco.style.setProperty('--cm-hueco-ch', String(Math.max(6, largo)));
        pintarHueco('');
        papel.classList.remove('is-bien', 'is-mal');
        carril.lanzar(partida.opciones, duracion());
        pintarBarra();
        anunciar('Oración ' + partida.ronda + ' de ' + partida.total + ': ' + partes[0] + ' ___ ' + partes[1] + ' Opciones: ' + partida.opciones.join(', ') + '.');
    }
    function siguiente() {
        raiz.clearTimeout(espera);
        if (partida.siguiente()) { mostrarOracion(); }
    }

    /** Estrellas sobre la construcción al terminar (0 a 3; las no ganadas quedan apagadas). */
    function mostrarEstrellas(n) {
        Array.prototype.forEach.call(estrellasEl.querySelectorAll('.cm-estrella'), function (e, i) { e.classList.toggle('is-ganada', i < n); });
        estrellasEl.setAttribute('aria-label', n + (n === 1 ? ' estrella' : ' estrellas') + ' de 3');
        estrellasEl.hidden = false;
    }

    /* ------------------------------------------- Atrapar, comodines y teclado ------------------------------------------- */
    carril.on('elegir', function (opcion) { if (partida) { partida.elegir(opcion); } });
    carril.on('escapan', function () { if (partida) { partida.escapar(); } });
    Object.keys(botones).forEach(function (n) {
        botones[n].addEventListener('click', function () { if (partida) { partida.usar(n); } });
    });
    doc.addEventListener('keydown', function (e) {
        if (!partida || partida.estado !== 'jugando' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) { return; }
        if (doc.querySelector('.modal.show, dialog[open]')) { return; }
        var n = Number(e.key);
        if (n >= 1 && n <= 4) {
            var el = carril.objetos()[n - 1];
            if (el) { e.preventDefault(); partida.elegir(el.getAttribute('data-opcion')); }
        }
    });

    if (debug) {
        debug.elegir = function (op) { return partida.elegir(op); };
        debug.acertar = function () { return partida.elegir(partida.respuesta); };
        debug.fallar = function () { return partida.elegir(partida.opciones.filter(function (o) { return o !== partida.respuesta; })[0]); };
        debug.escapar = function () { return partida.escapar(); };
        debug.siguiente = siguiente;
    }

    /* ------------------------------------------- Arranque ------------------------------------------- */
    function abrirTemas() { cargaDatos.then(function () { abrirModal('cmTemaModal'); }); }
    if (typeof raiz.pantalla_completa === 'function') {
        raiz.pantalla_completa('#8a5025', '#422612').then(abrirTemas, abrirTemas);
    } else {
        abrirTemas();
    }
}(window));
