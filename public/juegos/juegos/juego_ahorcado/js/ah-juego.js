/**
 * ah-juego.js — une las piezas de «Adivina la palabra» (2026-12-14): la página (ventanas de tema y nivel,
 * barra del juego, tablero con fichas, nota con la pista, teclado en pantalla y físico, botones), las reglas (AhPartida),
 * el rescate de cada mundo (AhRescate), el fondo vivo (LabFondo) y el sonido.
 *
 * Flujo: pantalla completa → #ahTemaModal (paso 1 de 2) → #ahNivelModal (paso 2 de 2;
 * sin parpadeo entre las dos: EVJuego.cambiarVentana) → partida de 10 palabras. Cada palabra ganada o perdida deja ver el
 * final del rescate un momento y pasa a la siguiente; tras la última se abre la ventana final común (guardar_resultado con
 * el modo «Ahorcado», las palabras adivinadas como puntaje y la parte adivinada como logro: el contrato de siempre).
 *
 * Marco del mundo: el de Ubica (UbTableros.marco) como border-image del tablero, de la escena y de las ventanas; variables en
 * <body>: --ah-marco, --ah-marco-corte, --ah-tablero, --ah-acento (ver la cabecera de css/ev/piel-juego-ahorcado.css).
 * Con ?ah-prueba=1 expone window.AhDebug: { partida, resultado, reacciones, jugar(letra), resolver(), fallar() }.
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document, P = raiz.AhPartida;
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var prueba = /[?&]ah-prueba=1\b/.test(raiz.location.search);
    var debug = prueba ? (raiz.AhDebug = { partida: null, resultado: null, reacciones: [] }) : null;
    var TECLAS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789'.split('');
    var PAUSA_GANADA = 2200, PAUSA_PERDIDA = 3200;   // ms que se ve el final del rescate antes de la siguiente palabra

    function $(id) { return doc.getElementById(id); }
    var numero = $('numero'), intentos = $('intentos'), racha = $('racha'), rachaCaja = $('ah-racha'), acierto = $('acierto');
    var principal = $('principal'), palabraEl = $('palabra'), pistaEl = $('pista_palabra'), categoriaEl = $('categoria');
    var teclado = $('abcdario'), aviso = $('ah-aviso'), mensaje = $('ah-mensaje');
    var btnDescubrir = $('ah-descubrir'), btnSaltar = $('reset');
    var datos = null, tema = null, nivel = null, partida = null, segundos = 0, reloj = null, musica = null, espera = null;

    function mundo() { return doc.body.getAttribute('data-world'); }

    /* ------------------------------------------- Altura del HUD ------------------------------------------- */
    // marco-juego.js la publica en <html>, pero piel-juego.css la redeclara en body.jv-game (64 px): se mide aquí sobre <body>
    // para que los calc(100dvh - var(--jv-hud-h)) de la piel sean exactos aunque el HUD crezca.
    var hud = $('hud');
    if (hud) {
        var medirHud = function () { doc.body.style.setProperty('--jv-hud-h', Math.ceil(hud.getBoundingClientRect().height) + 'px'); };
        medirHud();
        if (raiz.ResizeObserver) { new raiz.ResizeObserver(medirHud).observe(hud); } else { raiz.addEventListener('resize', medirHud); }
    }

    /* ------------------------------ Fondo vivo, marco del mundo y rescate (cambian con el mundo) ------------------------------ */
    var fondo = raiz.LabFondo ? raiz.LabFondo.crear({ caja: $('mundo-fondo'), mundo: mundo(), reducido: reducido }) : null;
    function reaccionar(suceso, punto) { if (debug) { debug.reacciones.push(suceso); } if (fondo) { fondo.reaccionar(suceso, punto); } }
    function centro(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

    function vestir(m) {
        var T = raiz.UbTableros, lado = 480, pal = T.paleta(m), est = doc.body.style;
        est.setProperty('--ah-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--ah-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--ah-tablero', pal.fondo);
        est.setProperty('--ah-acento', pal.acento);
    }
    vestir(mundo());
    var rescate = raiz.AhRescate.crear($('ah-rescate'), mundo());
    new raiz.MutationObserver(function () {
        vestir(mundo());
        if (fondo) { fondo.cambiarMundo(mundo()); }
        rescate.cambiarMundo(mundo());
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
    var cargaDatos = raiz.fetch('pistas.json').then(function (r) { return r.json(); }).then(function (d) { datos = d; pintarTemas(); });

    /** Tarjetas de tema: <button> con el mapa de la categoría y su nombre. */
    function pintarTemas() {
        var caja = $('ah-temas');
        caja.textContent = '';
        Object.keys(datos).forEach(function (clave) {
            var t = datos[clave], b = doc.createElement('button'), img = doc.createElement('img'), nombre = doc.createElement('span');
            b.type = 'button'; b.className = 'jv-choice jv-choice--cat'; b.dataset.tema = clave;
            img.src = t.mapa; img.alt = ''; img.className = 'ah-tema__img';
            nombre.className = 'jv-choice__name'; nombre.textContent = t.categoria;
            b.append(img, nombre);
            b.addEventListener('click', function () { elegirTema(clave); });
            caja.appendChild(b);
        });
    }
    function elegirTema(clave) {
        if (tema) { return; }
        tema = datos[clave];
        categoriaEl.textContent = tema.categoria;
        raiz.EVJuego.cambiarVentana('ahTemaModal', 'ahNivelModal', abrirModal, cerrarModal);
    }
    Array.prototype.forEach.call(doc.querySelectorAll('#ahNivelModal [data-nivel]'), function (b) {
        b.addEventListener('click', function () {
            if (nivel || !tema) { return; }
            var n = Number(b.getAttribute('data-nivel'));
            nivel = P.NIVELES[n];
            if (raiz.EVJuego && raiz.EVJuego.contexto) { raiz.EVJuego.contexto(nivel + ' · ' + tema.categoria); } // nivel · tema bajo el título del encabezado
            cerrarModal('ahNivelModal');
            empezar(tema['nivel_' + n]);
        });
    });

    /* ------------------------------------------- Partida ------------------------------------------- */
    function anunciar(texto) { if (mensaje) { mensaje.textContent = texto; } }
    function intentosQuedan() { return partida.intentos === 1 ? 'Queda 1 intento' : 'Quedan ' + partida.intentos + ' intentos'; }

    /** Aviso breve en la barra («¡Bien!» o «¡Fallo!»). */
    var avisoBarra = null;
    function avisarBarra(bien) {
        acierto.textContent = bien ? '¡Bien!' : '¡Fallo!';
        acierto.className = bien ? 'is-bien' : 'is-fallo';
        raiz.clearTimeout(avisoBarra);
        avisoBarra = raiz.setTimeout(function () { acierto.className = ''; acierto.textContent = ''; }, 900);
    }
    /** Cartel sobre el tablero al terminar la palabra. */
    function cartel(texto, tipo) {
        aviso.textContent = texto;
        aviso.className = 'ah-aviso' + (tipo ? ' is-' + tipo : '');
    }

    function pintarBarra() {
        numero.textContent = 'Palabra ' + partida.ronda + ' de ' + partida.total;
        intentos.textContent = String(partida.intentos);
        racha.textContent = String(partida.racha);
        rachaCaja.classList.toggle('is-on', partida.racha >= 2);
        btnDescubrir.disabled = !partida.puedeDescubrir();
        btnSaltar.disabled = partida.estado !== 'jugando';
    }

    /** Fichas de la palabra: cada palabra en su grupo (para no partirla al cambiar de línea), espacios y signos a la vista. */
    function pintarPalabra(nuevas) {
        var casillas = partida.casillas(), grupo = null, nombre = [];
        palabraEl.textContent = '';
        casillas.forEach(function (c, i) {
            if (c.letra === ' ') { grupo = null; nombre.push('espacio'); return; }
            if (!grupo) { grupo = doc.createElement('span'); grupo.className = 'ah-pal'; palabraEl.appendChild(grupo); }
            var f = doc.createElement('span');
            f.className = c.esLetra ? 'ah-ficha' : 'ah-signo';
            f.setAttribute('data-i', String(i));
            f.style.setProperty('--i', String(i));   // retraso de la ola al ganar
            if (c.visible) { f.textContent = c.letra; f.classList.add('is-vista'); }
            if (nuevas && nuevas.indexOf(i) !== -1) { f.classList.add('is-nueva'); }
            if (partida.estado === 'perdida' && c.esLetra && partida.usadas.indexOf(c.letra) === -1) { f.classList.add('is-solucion'); }
            grupo.appendChild(f);
            nombre.push(c.visible ? c.letra : 'hueco');
        });
        palabraEl.setAttribute('aria-label', 'Palabra de ' + casillas.filter(function (c) { return c.esLetra; }).length + ' letras: ' + nombre.join(', '));
        // Fichas por línea: frases cortas (hasta 12) en una línea; si no, la palabra más larga o la mitad de la frase (dos líneas como mucho).
        var total = partida.palabra.length, largo = Math.max.apply(null, partida.palabra.split(' ').map(function (p) { return p.length; }));
        palabraEl.style.setProperty('--ah-largo', String(total <= 12 ? Math.max(8, total) : Math.max(largo, Math.ceil((total + 2) / 2))));
    }

    /**
     * Teclado en filas: las letras en orden alfabético (A–I, J–Q con la Ñ, R–Z: tres filas de 9) y los números aparte, en
     * una cuarta fila más baja. Cada tecla conserva su id (la letra) y la clase `letra`.
     */
    var FILAS = ['ABCDEFGHI', 'JKLMNÑOPQ', 'RSTUVWXYZ', '1234567890'];
    function pintarTeclado() {
        teclado.textContent = '';
        FILAS.forEach(function (fila) {
            var caja = doc.createElement('div');
            caja.className = 'ah-fila' + (/[0-9]/.test(fila) ? ' ah-fila--num' : '');
            fila.split('').forEach(function (letra, i) {
                var b = doc.createElement('button');
                b.type = 'button'; b.className = 'letra'; b.id = letra; b.value = letra; b.textContent = letra;
                b.setAttribute('aria-label', letra);
                b.style.setProperty('--n', String(i));   // posición en la fila (el aula alterna colores con ella)
                if (/[0-9]/.test(letra)) { b.classList.add('letra--num'); }
                b.addEventListener('click', function () { jugar(letra); });
                caja.appendChild(b);
            });
            teclado.appendChild(caja);
        });
    }
    function tecla(letra) { return doc.getElementById(letra); }
    function marcarTecla(letra, ok) {
        var t = tecla(letra);
        if (!t) { return; }
        t.disabled = true;
        t.classList.add(ok ? 'is-hit' : 'is-miss');
        t.setAttribute('aria-label', letra + (ok ? ', acierto' : ', fallo'));
    }
    function bloquearTeclado() { Array.prototype.forEach.call(teclado.querySelectorAll('.letra'), function (t) { t.disabled = true; }); }

    function jugar(letra) {
        if (!partida || partida.estado !== 'jugando') { return; }
        letra = P.normalizar(letra);
        var r = partida.intentar(letra);
        if (r.repetida) {
            var t = tecla(letra);
            if (t && !reducido) { t.classList.remove('is-sacude'); void t.offsetWidth; t.classList.add('is-sacude'); }
            anunciar('Ya probaste la ' + letra + '.');
        }
    }

    function empezar(lista) {
        partida = P.crear({ palabras: lista });
        if (debug) { debug.partida = partida; }

        partida.on('acierto', function (d) {
            sonar('ok', 0.29);
            marcarTecla(d.letra, true);
            avisarBarra(true);
            pintarPalabra(d.posiciones);
            var f = palabraEl.querySelector('[data-i="' + d.posiciones[0] + '"]');
            reaccionar('acierto', f ? centro(f) : null);
            anunciar('¡Bien! La ' + d.letra + (d.posiciones.length > 1 ? ' está ' + d.posiciones.length + ' veces.' : ' está en la palabra.'));
            pintarBarra();
        });
        partida.on('fallo', function (d) {
            sonar('over', 0.29);
            marcarTecla(d.letra, false);
            avisarBarra(false);
            rescate.pintar(P.REGLAS.INTENTOS - partida.intentos);
            reaccionar('error', centro($('ah-rescate')));
            anunciar('La ' + d.letra + ' no está. ' + intentosQuedan() + '.');
            pintarBarra();
        });
        partida.on('descubierta', function (d) {
            sonar('ok', 0.2);
            marcarTecla(d.letra, true);
            pintarPalabra(d.posiciones);
            rescate.pintar(P.REGLAS.INTENTOS - partida.intentos);
            anunciar('Genio descubre la ' + d.letra + '. ' + intentosQuedan() + '.');
            pintarBarra();
        });
        partida.on('ganada', function (d) {
            bloquearTeclado();
            rescate.ganar();
            palabraEl.classList.add('is-ganada');
            reaccionar('victoria', centro(palabraEl));
            cartel('¡Rescate logrado!', 'ganada');
            anunciar('¡Adivinaste la palabra ' + d.palabra + '! Racha: ' + partida.racha + '.');
            pintarBarra();
            espera = raiz.setTimeout(siguiente, PAUSA_GANADA);
        });
        partida.on('perdida', function (d) {
            bloquearTeclado();
            sonar('game_over', 0.2);
            rescate.perder();
            pintarPalabra();
            reaccionar('derrota', centro($('ah-rescate')));
            cartel(d.motivo === 'saltada' ? 'Saltaste esta palabra' : '¡Oh, no! Era esta palabra', 'perdida');
            anunciar((d.motivo === 'saltada' ? 'Saltaste la palabra. ' : 'Se acabaron los intentos. ') + 'La palabra era ' + d.palabra + '.');
            pintarBarra();
            espera = raiz.setTimeout(siguiente, PAUSA_PERDIDA);
        });
        partida.on('fin', function (r) {
            raiz.clearInterval(reloj);
            if (musica) { musica.pause(); }
            var bien = r.adivinadas >= Math.ceil(r.total * 0.6);
            sonar(bien ? 'victory' : 'game_over', 0.29);
            reaccionar(bien ? 'victoria' : 'derrota');
            anunciar('Fin de la partida: adivinaste ' + r.adivinadas + ' de ' + r.total + ' palabras.');
            raiz.setTimeout(function () {
                var res = { juego: 'Ahorcado', puntaje: r.adivinadas, segundos: segundos, nivel: nivel, categoria: tema.categoria, logro: r.adivinadas / r.total };
                if (debug) { debug.resultado = res; }
                raiz.guardar_resultado(res.juego, res.puntaje, res.segundos, res.nivel, res.categoria, res.logro);
            }, 1200);
        });

        principal.hidden = false;
        musica = sonar('fondo_pirata', 0.1, true);
        reloj = raiz.setInterval(function () { segundos++; }, 1000);
        mostrarPalabra();
    }

    function mostrarPalabra() {
        cartel('');
        palabraEl.classList.remove('is-ganada');
        rescate.reiniciar();
        pistaEl.textContent = partida.pista;
        pintarTeclado();
        pintarPalabra();
        pintarBarra();
        anunciar('Palabra ' + partida.ronda + ' de ' + partida.total + '. Pista: ' + partida.pista);
    }
    function siguiente() {
        raiz.clearTimeout(espera);
        if (partida.siguiente()) { mostrarPalabra(); }
    }

    /* ------------------------------------------- Botones y teclado físico ------------------------------------------- */
    btnDescubrir.addEventListener('click', function () { if (partida) { partida.descubrir(); } });
    btnSaltar.addEventListener('click', function () { if (partida) { partida.saltar(); } });
    doc.addEventListener('keydown', function (e) {
        if (!partida || e.ctrlKey || e.metaKey || e.altKey || e.repeat) { return; }
        if (doc.querySelector('.modal.show, dialog[open]') || (e.target.closest && e.target.closest('input, textarea, select'))) { return; }
        var letra = P.normalizar(e.key || '');
        if (letra.length === 1 && P.esLetra(letra)) { e.preventDefault(); jugar(letra); }
    });

    if (debug) {
        debug.jugar = jugar;
        /** Juega todas las letras de la palabra en curso. */
        debug.resolver = function () { partida.palabra.split('').filter(P.esLetra).forEach(jugar); };
        /** Falla hasta perder la palabra en curso. */
        debug.fallar = function () { TECLAS.filter(function (c) { return partida.palabra.indexOf(c) === -1; }).forEach(jugar); };
        debug.siguiente = siguiente;
    }

    /* ------------------------------------------- Arranque ------------------------------------------- */
    // Sin intro de Genio: tras la pantalla completa se abre la ventana de tema (cuando ya están los temas).
    function abrirTemas() { cargaDatos.then(function () { abrirModal('ahTemaModal'); }); }
    if (typeof raiz.pantalla_completa === 'function') {
        raiz.pantalla_completa('#8a5025', '#422612').then(abrirTemas, abrirTemas);
    } else {
        abrirTemas();
    }
}(window));
