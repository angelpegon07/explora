/**
 * ub-juego.js — une las piezas de «Ubica los puntos»: la página (ventanas de tema y nivel, HUD, botones, texto para el lector
 * de pantalla), las reglas (UbPartida), la escena (UbEscena) y el sonido (Howler).
 *
 * Flujo: pantalla completa → #categoryModal (tema, paso 1 de 2) → #nivelModal (paso 2 de 2: selectNivel(4|2) = minutos) →
 * partida. El reloj cuenta hacia atrás en #contador y mueve la barra del HUD (aviso «poco tiempo» en los 30 últimos segundos).
 * Al ubicar los 8 se abre la ventana «¡Partida terminada!» común (guardar_resultado); si se acaba el tiempo, el aviso de siempre.
 * Los datos son los de data.js (`gameData`, global de ese archivo).
 * Con ?ub-prueba=1 expone window.UbDebug: { partida, vista, ubicar(id), agotar(), resultado }.
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document, P = raiz.UbPartida;
    var datos = typeof gameData !== 'undefined' ? gameData : raiz.gameData;   // eslint-disable-line no-undef
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var prueba = /[?&]ub-prueba=1\b/.test(raiz.location.search);
    // Solo para pruebas: ?ub-prueba=1&ub-sin-ligero=1 no pasa solo a modo ligero aunque los fotogramas bajen.
    var sinLigero = prueba && /[?&]ub-sin-ligero=1\b/.test(raiz.location.search);
    var contador = doc.getElementById('contador'), cajaTiempo = doc.getElementById('ar-timer');
    var barra = cajaTiempo ? cajaTiempo.querySelector('.ev-progress__bar') : null;
    var mensaje = doc.getElementById('ub-mensaje'), titulo = doc.getElementById('categoryTitle');
    var categoria = null, nivel = null, partida = null, vista = null, reloj = null, mapaListo = null;
    var debug = prueba ? (raiz.UbDebug = { partida: null, vista: null, resultado: null, reacciones: [] }) : null;

    function mundo() { return doc.body.getAttribute('data-world'); }

    /* ----------------------------- Fondo vivo (el de la nave) y cambio de mundo a mitad de partida ----------------------------- */
    var fondo = raiz.LabFondo.crear({ caja: doc.getElementById('mundo-fondo'), mundo: mundo(), reducido: reducido });
    function reaccionar(suceso, punto) { if (debug) { debug.reacciones.push(suceso); } fondo.reaccionar(suceso, punto); }
    /**
     * Viste la página con el tablero del mundo: el marco (480 × 480, como border-image de las ventanas), su grosor, el color
     * del fondo del tablero y el de acento (chinchetas y cintas). Ver la cabecera de piel-juego-arrastra.css.
     */
    function vestir(m) {
        var T = raiz.UbTableros, lado = 480, pal = T.paleta(m), est = doc.body.style;
        est.setProperty('--ub-marco', 'url("' + T.marco(m, lado, lado, 1).toDataURL('image/png') + '")');
        est.setProperty('--ub-marco-corte', String(Math.round(lado * T.GROSOR)));
        est.setProperty('--ub-tablero', pal.fondo);
        est.setProperty('--ub-acento', pal.acento);
    }
    vestir(mundo());
    new raiz.MutationObserver(function () {
        vestir(mundo());
        fondo.cambiarMundo(mundo());
        if (vista) { vista.cambiarMundo(mundo()); }
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    /* ------------------------------------------- Sonido ------------------------------------------- */
    var sonidos = {};
    function sonar(nombre, volumen, bucle) {
        if (!raiz.Howl) { return null; }
        if (!sonidos[nombre]) { sonidos[nombre] = new raiz.Howl({ src: ['../sounds/' + nombre + '.mp3'], volume: volumen, loop: !!bucle }); }
        sonidos[nombre].play();
        return sonidos[nombre];
    }

    /* ------------------------------------------- Ventanas ------------------------------------------- */
    function abrirModal(id) {
        var el = doc.getElementById(id);
        el.addEventListener('shown.bs.modal', function () { el.dataset.abierto = '1'; }, { once: true });
        raiz.bootstrap.Modal.getOrCreateInstance(el).show();
    }
    /** Bootstrap ignora `hide()` mientras el diálogo aún se está abriendo: en ese caso se espera a que termine. */
    function cerrarModal(id) {
        var el = doc.getElementById(id), m = raiz.bootstrap.Modal.getOrCreateInstance(el);
        if (el.dataset.abierto) { m.hide(); } else { el.addEventListener('shown.bs.modal', function () { m.hide(); }, { once: true }); }
    }

    /** Tarjetas de tema: <button> con la imagen del mapa de la categoría y su nombre. */
    function pintarTemas() {
        var caja = doc.getElementById('categoriesGrid');
        caja.textContent = '';
        datos.categories.forEach(function (cat) {
            var b = doc.createElement('button'), img = doc.createElement('img'), nombre = doc.createElement('span');
            b.type = 'button'; b.className = 'jv-choice jv-choice--cat'; b.dataset.categoria = cat.id;
            img.src = cat.mapa; img.alt = ''; img.className = 'ub-tema__img';
            nombre.className = 'jv-choice__name'; nombre.textContent = cat.name;
            b.append(img, nombre);
            b.addEventListener('click', function () { elegirTema(cat); });
            caja.appendChild(b);
        });
    }
    function elegirTema(cat) {
        categoria = cat;
        // El mapa (hasta 3 MB) se empieza a bajar ya, mientras se elige el nivel.
        mapaListo = cargarMapa(cat.image);
        mapaListo.catch(function () { /* el fallo se atiende en empezar() */ });
        if (titulo) { titulo.textContent = cat.name; }
        // Sin parpadeo del velo entre las dos ventanas (js/ev/marco-juego.js).
        raiz.EVJuego.cambiarVentana('categoryModal', 'nivelModal', abrirModal, cerrarModal);
    }

    /** Nivel (minutos de la partida): lo llaman los onclick de las tarjetas de #nivelModal. */
    raiz.selectNivel = function (minutos) {
        if (nivel || !categoria) { return; }
        nivel = P.NIVELES[minutos] || 'Experto';
        if (raiz.EVJuego && raiz.EVJuego.contexto) { raiz.EVJuego.contexto(nivel + ' · ' + categoria.name); } // nivel · tema bajo el título del encabezado
        cerrarModal('nivelModal');
        empezar(minutos);
    };

    /* ------------------------------------------- Partida ------------------------------------------- */
    /** Carga la imagen del mapa y la reduce a 3072 px de lado como mucho (algunas pasan de 6000 px y no caben en la GPU). */
    function cargarMapa(src) {
        return new Promise(function (hecho, fallo) {
            var img = new raiz.Image();
            img.onload = function () {
                var k = Math.min(1, 3072 / Math.max(img.naturalWidth, img.naturalHeight));
                var c = doc.createElement('canvas');
                c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
                var g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
                g.drawImage(img, 0, 0, c.width, c.height);
                hecho(c);
            };
            img.onerror = fallo;
            img.src = src;
        });
    }
    function anunciar(texto) { if (mensaje) { mensaje.textContent = texto; } }
    function mmss(s) { s = Math.max(0, s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    function pintarReloj(restan, total) {
        contador.textContent = mmss(restan);
        if (barra) { barra.style.setProperty('--ev-p', (Math.max(0, restan) / total).toFixed(3)); }
        if (cajaTiempo) { cajaTiempo.classList.toggle('is-low', restan <= 30); }
    }

    function empezar(minutos) {
        partida = P.crear({ lugares: categoria.locations, minutos: minutos });
        var total = minutos * 60;
        pintarReloj(total, total);
        partida.on('tiempo', function (s) { pintarReloj(total - s, total); if (s >= total) { partida.agotar(); } });
        partida.on('acierto', function (q) {
            sonar('ok', 0.29);
            anunciar('Correcto: ' + q.nombre + '. Faltan ' + (partida.puntos.length - partida.aciertos) + '.');
        });
        partida.on('fallo', function () { sonar('over', 0.29); anunciar('No es ahí. Prueba otra vez.'); });
        partida.on('fin', function (r) {
            raiz.clearInterval(reloj);
            sonar('victory', 0.29);
            // La última etiqueta aún está volando a su punto: se celebra cuando ya está clavada.
            raiz.setTimeout(function () { if (vista) { vista.celebrar(); } }, 300);
            reaccionar('victoria');
            anunciar('¡Ubicaste los ' + r.aciertos + ' puntos!');
            raiz.setTimeout(function () {
                if (debug) { debug.resultado = { juego: 'Arrastra y suelta', puntaje: r.aciertos, segundos: r.segundos, nivel: nivel, categoria: categoria.name }; }
                raiz.guardar_resultado('Arrastra y suelta', r.aciertos, r.segundos, nivel, categoria.name, 1);
            }, 1500);
        });
        partida.on('agotado', function () {
            raiz.clearInterval(reloj);
            if (vista) { vista.bloquear(); }
            sonar('game_over', 0.29);
            raiz.Swal.fire({
                html: '<img src="../assets/images/derrota.webp" alt="" style="width: 400px; max-width: 100%;"> <br> <h2 style="font-size: 1.8rem;">¡Opps, se ha acabado el tiempo! <br> ¿Quieres volver a intentarlo?</h2>',
                confirmButtonText: 'Sí, jugar', cancelButtonText: 'No, salir', showCancelButton: true, allowOutsideClick: false
            }).then(function (r) { if (r.isConfirmed) { raiz.location.reload(); } else { raiz.location.href = '/juegos'; } });
        });
        if (debug) { debug.partida = partida; debug.agotar = function () { partida.agotar(); }; }

        sonar('fondo_arrastra', 0.09, true);
        var vertical = raiz.innerWidth / raiz.innerHeight < 0.9;
        doc.getElementById('ub-escenario').classList.toggle('ub-escenario--vertical', vertical);
        anunciar('Cargando el mapa de ' + categoria.name + '…');
        (mapaListo || cargarMapa(categoria.image)).then(function (mapa) {
            return raiz.UbEscena.crear(doc.getElementById('ub-lienzo'), {
                mundo: mundo(), mapa: mapa, puntos: partida.puntos, etiquetas: partida.etiquetas, vertical: vertical, reducido: reducido,
                alSoltar: function (id, x, y) { return partida.intentar(id, x, y); }
            });
        }).then(function (v) {
            vista = v;
            v.alClavar = function (id, punto) { reaccionar('acierto', punto); };
            v.alFallar = function (id, punto) { reaccionar('error', punto); };
            colocarControles(v.layout);
            raiz.requestAnimationFrame(cuadro);
            if (debug) {
                debug.vista = v;
                debug.ubicar = function (id) { var q = partida.puntos.filter(function (p) { return p.id === id; })[0]; if (partida.intentar(id, q.x, q.y).ok) { v.clavar(id); } };
            }
            // El reloj: cuenta el tiempo real entre ticks (aunque el navegador retrase los intervalos).
            var antes = raiz.performance.now();
            reloj = raiz.setInterval(function () { var ahora = raiz.performance.now(); partida.avanzar(ahora - antes); antes = ahora; }, 200);
            anunciar('Ubica ' + partida.puntos.length + ' nombres en el mapa de ' + categoria.name + '.');
        }).catch(function (error) {
            // Sin mapa (red caída, archivo que falta) no hay partida: se avisa y se ofrece volver a cargar la página.
            raiz.console.error('No se pudo cargar el mapa de ' + categoria.name, error);
            anunciar('No se pudo cargar el mapa.');
            raiz.Swal.fire({
                title: 'No se pudo cargar el mapa',
                text: 'Revisa la conexión e inténtalo otra vez.',
                confirmButtonText: 'Reintentar', cancelButtonText: 'Salir', showCancelButton: true, allowOutsideClick: false
            }).then(function (r) { if (r.isConfirmed) { raiz.location.reload(); } else { raiz.location.href = '/juegos'; } });
        });
    }

    /** Un segundo y medio de juego por debajo de 30 fps: modo ligero (como en la nave y el rompecabezas). */
    var anterior = 0, medidos = 0, suma = 0;
    function cuadro(t) {
        var ms = anterior ? t - anterior : 0;
        anterior = t;
        if (partida.estado !== 'jugando' || vista.ligero || sinLigero) { return; }
        if (ms > 0 && ms < 500) {
            medidos++; suma += ms;
            if (suma > 1500) { if (suma / medidos > 33) { vista.aligerar(); fondo.aligerar(); } medidos = suma = 0; }
        }
        raiz.requestAnimationFrame(cuadro);
    }

    /**
     * Coloca los botones de la página sobre la escena (en % de ella, que escala sola): las chinchetas de zoom y flechas en
     * columna sobre el listón izquierdo del marco, centradas en su grosor, y el menú en la franja que la escena le reserva
     * bajo las etiquetas.
     */
    function colocarControles(L) {
        var her = doc.querySelector('.ub-herramientas'), menu = doc.querySelector('.ub-menu');
        function pc(v, total) { return (100 * v / total).toFixed(2) + '%'; }
        if (her) {
            her.style.left = pc(L.marco.x + L.grosor / 2, L.W);
            her.style.top = pc(L.hueco.y + 14, L.H);
        }
        if (menu) {
            menu.style.left = pc(L.menu.x, L.W);
            menu.style.width = pc(L.menu.w, L.W);
            menu.style.top = pc(L.menu.y, L.H);
            menu.style.height = pc(L.menu.h, L.H);
        }
        doc.getElementById('ub-escenario').classList.add('ub-escenario--lista');
    }

    /* ------------------------------------------- Botones ------------------------------------------- */
    // Zoom y flechas: las flechas llevan la vista hacia ese lado (el mapa se desliza al contrario), como antes con panzoom.
    var PASO = 120, botones = { zoomIn: function (v) { v.zoom(1.25); }, zoomOut: function (v) { v.zoom(0.8); },
        panUp: function (v) { v.mover(0, -PASO); }, panDown: function (v) { v.mover(0, PASO); },
        panLeft: function (v) { v.mover(-PASO, 0); }, panRight: function (v) { v.mover(PASO, 0); } };
    Object.keys(botones).forEach(function (id) {
        var b = doc.getElementById(id);
        if (b) { b.addEventListener('click', function () { if (vista) { botones[id](vista); } }); }
    });
    var reiniciar = doc.getElementById('resetGame');
    if (reiniciar) { reiniciar.addEventListener('click', function () { raiz.location.reload(); }); }

    /* ------------------------------------------- Arranque ------------------------------------------- */
    pintarTemas();
    function abrirTemas() { abrirModal('categoryModal'); }
    if (typeof raiz.pantalla_completa === 'function') {
        raiz.pantalla_completa('#34230d', '#5a391f').then(abrirTemas, abrirTemas);
    } else {
        abrirTemas();
    }
}(window));
