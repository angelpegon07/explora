/**
 * lab-juego.js — une las piezas del Laberinto Espacial: página (tarjetas, HUD, pregunta, final), entrada (teclado, cruceta, dedo),
 * reglas (LabPartida), dibujo (LabEscena), fondo vivo (LabFondo) y sonido (LabSonido).
 *
 * Flujo: pantalla completa → #miModal2 (tema) → #miModal (nave = nivel) → tablero → «Jugar». Al entrar en el portal
 * dorado se abre la pregunta; con 6 respuestas, 0 vidas o 5:00 se muestra el final y se ofrece guardar el resultado.
 *
 * El material del laberinto, los diálogos y el fondo siguen al mundo del marco (body[data-world]) y cambian al momento si se elige otro.
 * Globales para el Blade: playPause(), replay(). Con ?lab-prueba=1 expone window.LabDebug para las pruebas de navegador.
 */
(function (raiz) {
    'use strict';

    var $ = raiz.jQuery, doc = raiz.document, P = raiz.LabPartida, R = P.REGLAS;
    var TECLAS = {
        ArrowUp: 'arriba', ArrowDown: 'abajo', ArrowLeft: 'izquierda', ArrowRight: 'derecha', w: 'arriba', s: 'abajo', a: 'izquierda', d: 'derecha'
    };
    var ACENTOS = { 1: '#35c46a', 2: '#e8364f' };   // color de la nave de cada nivel
    var ENTRA_MS = 1200, SALE_MS = 900;             // lo que tarda la nave de la pregunta en llegar y en irse (igual que en el CSS)

    var almacen = null;
    try { almacen = raiz.localStorage; } catch (e) { /* bloqueado: sin memoria */ }
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sonido = raiz.LabSonido.crear({ Howl: raiz.Howl, almacen: almacen });
    var laberinto = raiz.LabMapas.elegir(almacen);
    var fondo = raiz.LabFondo.crear({ caja: doc.getElementById('mundo-fondo'), mundo: mundo(), reducido: reducido });
    var datos = null, tema = null, nivel = 1, preguntas = [], partida = null, vista = null, mantenidas = [];
    var $pregunta = $('#pregunta'), $texto = $('#pregunta_text'), $opciones = $('#opciones_container'), zona = doc.getElementById('lab-juego');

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
    function mundo() { return doc.body.getAttribute('data-world'); }

    /* ---------------------------------------------- Elegir tema y nave ---------------------------------------------- */

    function pintarTemas() {
        var caja = doc.getElementById('categorias_container');
        caja.textContent = '';
        Object.keys(datos).forEach(function (clave) {
            var boton = doc.createElement('button'), icono = doc.createElement('span'), nombre = doc.createElement('span');
            boton.type = 'button'; boton.className = 'btn-categoria'; boton.dataset.categoria = clave;
            // El icono (PNG de trazo con transparencia) se usa como máscara: así toma el color de la tarjeta.
            icono.className = 'lab-icono'; icono.setAttribute('aria-hidden', 'true');
            icono.style.maskImage = icono.style.webkitMaskImage = 'url("' + datos[clave].mapa + '")';
            nombre.className = 'nombre-categoria'; nombre.textContent = datos[clave].nombre;
            boton.append(icono, nombre);
            boton.addEventListener('click', function () { elegirTema(clave); });
            caja.appendChild(boton);
        });
    }

    /** Naves del mundo: las dos de las tarjetas (según su nivel) y la que remolca la pregunta (según el nivel elegido). */
    function pintarNaves() {
        doc.querySelectorAll('.lab-hangar, .lab-nave canvas').forEach(function (c) {
            var g = c.getContext('2d');
            g.clearRect(0, 0, c.width, c.height);
            g.drawImage(raiz.LabNaves.crear(mundo(), ACENTOS[c.dataset.nivel || nivel || 1]), 0, 0);
        });
    }

    /** Viste diálogos y tarjetas con el material del mundo (variables que usa el CSS). */
    function vestir(id) { return raiz.LabArte.vestir(doc.getElementById('contenido-principal'), id, function () { return mundo() === id; }); }

    /** Descarga los iconos de los temas: el navegador no pide las máscaras de un diálogo cerrado y las tarjetas se abrirían sin ellos. */
    function precargarIconos() {
        return Promise.all(Object.keys(datos).map(function (clave) {
            return new Promise(function (hecho) {
                var img = new raiz.Image();
                img.crossOrigin = 'anonymous';   // igual que las pide mask-image, para que sirva la misma copia
                img.onload = img.onerror = hecho;
                img.src = datos[clave].mapa;
            });
        }));
    }
    /** Espera a `promesa` como mucho `ms`: si algo tarda o falla, el juego se abre igual. */
    function comoMucho(promesa, ms) {
        return Promise.race([promesa.catch(function () {}), new Promise(function (hecho) { raiz.setTimeout(hecho, ms); })]);
    }

    function elegirTema(clave) {
        if (tema || !datos[clave]) { return; }
        tema = clave;
        // Sin parpadeo del velo entre las dos ventanas (js/ev/marco-juego.js).
        raiz.EVJuego.cambiarVentana('miModal2', 'miModal', abrirModal, cerrarModal);
    }

    function elegirNivel(n) {
        if (!tema || partida) { return; }
        var nombre = datos[tema].nombre;
        preguntas = raiz.EvAzar.elegirSinRepetir('laberinto:' + nombre + ':' + n, datos[tema]['nivel_' + n], R.TOTAL_PREGUNTAS, function (p) { return p.pregunta; })
            .map(function (p) { return Object.assign({}, p, { opciones: raiz.EvAzar.barajar(p.opciones) }); });
        partida = P.crear({ nivel: n, mapa: laberinto.mapa, preguntas: preguntas });
        nivel = n;
        if (raiz.EVJuego && raiz.EVJuego.contexto) { raiz.EVJuego.contexto(partida.nombreNivel + ' · ' + nombre); } // nivel · tema bajo el título del encabezado
        pintarNaves();
        escuchar();
        cerrarModal('miModal');
        sonido.musica(true);
        raiz.LabEscena.crear(zona, { mapa: laberinto.mapa, mundo: mundo(), acento: ACENTOS[n], reducido: reducido }).then(function (v) {
            vista = v;
            zona.dataset.renderer = v.renderer;
            $('#game-container').attr('data-aviso', 'Pulsa «Jugar»');
            $('#contenedor_general').css('opacity', 1);
            raiz.requestAnimationFrame(cuadro);
        }).catch(function (error) {
            raiz.console.error('No se pudo dibujar el laberinto:', error);
            $('#contenedor_general').css('opacity', 1);
            $(zona).append($('<p class="lab-error" role="alert"></p>').text('No se pudo dibujar el laberinto en este navegador. Recarga la página o prueba con otro.'));
        });
    }

    /* ---------------------------------------------- Bucle ---------------------------------------------- */

    var anterior = 0, medidos = 0, suma = 0;
    function cuadro(t) {
        var ms = anterior ? t - anterior : 16;
        anterior = t;
        partida.avanzar(Math.min(100, ms));   // tras un parón la partida no salta
        vista.pintar(partida);
        var lugar = partida.posicion(partida.nave);
        fondo.nave(lugar.x / raiz.LabMapas.ANCHO, lugar.y / raiz.LabMapas.ALTO);
        // Un segundo y medio de juego por debajo de 30 fps: modo ligero.
        if (partida.estado === 'jugando' && !vista.ligero && ms < 500) {
            medidos++; suma += ms;
            if (suma > 1500) { if (suma / medidos > 33) { vista.aligerar(); fondo.aligerar(); } medidos = suma = 0; }
        }
        raiz.requestAnimationFrame(cuadro);
    }

    /* ---------------------------------------------- Partida → página ---------------------------------------------- */

    var REACCIONES = ['disparo', 'explosion', 'choque'];
    function escuchar() {
        function efecto(nombre, audio) { partida.on(nombre, function (pos) {
            sonido.sonar(audio);
            if (vista && vista[nombre]) { vista[nombre](pos); }
            if (vista && REACCIONES.indexOf(nombre) >= 0) { fondo.reaccionar(nombre, vista.enPantalla(pos)); }
        }); }
        efecto('explosion', 'explosion'); efecto('impacto', 'impacto'); efecto('choque', 'explosion');
        efecto('disparo', 'laser'); efecto('aviso', 'aviso');
        partida.on('marcador', function (p) {
            $('#marcador1').text(p.aciertos); $('#marcador2').text(p.fallos);
            $('#timer_text').text(P.formatoTiempo(R.TIEMPO_TOTAL_S - p.segundos));
        });
        partida.on('vidas', function (v) { $('#marcador_vidas').text(v); $('#lab-vidas').attr('aria-label', 'Vidas: ' + v); });
        partida.on('municion', pintarMunicion);
        partida.on('vacio', function () {
            sonido.sonar('vacio');
            var b = doc.getElementById('btn-disparar');
            b.classList.remove('is-vacio'); void b.offsetWidth; b.classList.add('is-vacio');   // reinicia la animación
            $('#lab-aviso').text('Sin disparos: acierta una pregunta para recargar.');
        });
        partida.on('destino', anunciarDestino);
        partida.on('estado', function (e) {
            var corre = e !== 'listo' && e !== 'pausa' && e !== 'fin';
            $('#play_pause').toggleClass('pausa', corre).toggleClass('play', !corre);
            $('#game-container').attr('data-aviso', e === 'pausa' ? 'En pausa' : null);
            if (e === 'jugando') { partida.dirigir(mantenidas); $('.lab-hint__start').remove(); }
        });
        partida.on('pregunta', function (p) { sonido.sonar('portal'); $('#lab-aviso').text(''); raiz.setTimeout(function () { if (partida.estado !== 'fin') { mostrarPregunta(p); } }, 250); });
        partida.on('fin', function (r) { sonido.musica(false); raiz.setTimeout(function () { mostrarFinal(r); }, r.motivo === 'vidas' ? 1000 : 0); });
        pintarMunicion(partida.municion);
        anunciarDestino(partida.destino);
    }

    function pintarMunicion(n) {
        $('#lab-municion').text(n);
        $('#btn-disparar').attr('aria-label', 'Disparar láser. Disparos: ' + n).toggleClass('sin-carga', n === 0);
        $('.lab-carga i').each(function (i) { this.classList.toggle('is-on', i < n); });
        if (n) { $('#lab-aviso').text(''); }
    }
    function anunciarDestino(d) {
        $('#lab-destino').text('Ve al portal dorado: esquina ' + (d[0] < raiz.LabMapas.FILAS / 2 ? 'superior' : 'inferior') + ' ' + (d[1] < raiz.LabMapas.COLS / 2 ? 'izquierda' : 'derecha') + '.');
    }

    /* ---------------------------------------------- Pregunta y final ---------------------------------------------- */

    /** La nave trae la pregunta desde la izquierda y se detiene en el centro; al cerrar, se la lleva por la derecha. */
    function panel(visible) {
        // Si se abre justo después de salir (el resumen final tras la última pregunta), la tarjeta sigue a la derecha y la nave
        // volvería marcha atrás: se la devuelve de golpe a la izquierda para que siempre entre hacia delante.
        if (visible && !$pregunta.hasClass('is-abierta')) {
            var salida = $pregunta.find('.contenedor_pregunta').off('transitionend.lab').css('transition', 'none');
            $pregunta.removeClass('is-saliendo');
            void salida[0].offsetWidth; // aplica la posición inicial antes de animar
            salida.css('transition', '');
        }
        $pregunta.toggleClass('is-abierta', visible).toggleClass('is-saliendo', !visible).attr('aria-hidden', visible ? 'false' : 'true');
        fondo.reaccionar(visible ? 'pregunta' : 'despedida');
        if (visible) { return; }
        // Se espera al final real del viaje (en un equipo lento puede empezar tarde); el temporizador es solo la reserva.
        var caja = $pregunta.find('.contenedor_pregunta');
        function guardar() { caja.off('transitionend.lab'); raiz.clearTimeout(reserva); $pregunta.removeClass('is-saliendo'); }
        var reserva = raiz.setTimeout(guardar, SALE_MS + 1500);
        caja.off('transitionend.lab').on('transitionend.lab', function (e) { if (e.target === caja[0]) { guardar(); } });
    }

    function mostrarPregunta(p) {
        $texto.text(p.pregunta);
        $opciones.empty();
        p.opciones.forEach(function (op) {
            var boton = $('<button type="button" class="btn_opcion"></button>').text(op.texto).data('correcta', !!op.correcta);
            boton.on('click', function () { responder(boton); });
            $opciones.append($('<div class="col-md-6"></div>').append(boton));
        });
        panel(true);
        raiz.setTimeout(function () { $texto.trigger('focus'); }, ENTRA_MS);
    }

    function responder(boton) {
        var bien = boton.data('correcta');
        if (!partida.responder(bien)) { return; }
        var botones = $opciones.find('.btn_opcion').prop('disabled', true);
        boton.append($('<div></div>').addClass(bien ? 'respuesta_correcta' : 'respuesta_incorrecta'));
        // Al fallar se enseña cuál era la buena, con más tiempo para leerla.
        if (!bien) { botones.filter(function () { return $(this).data('correcta'); }).append('<div class="respuesta_correcta"></div>'); }
        sonido.sonar(bien ? 'acierto' : 'error');
        fondo.reaccionar(bien ? 'acierto' : 'error');
        raiz.setTimeout(function () {
            if (partida.estado !== 'respondida') { return; }
            panel(false);
            raiz.setTimeout(function () { partida.continuar(); if (partida.estado === 'jugando') { zona.focus({ preventScroll: true }); } }, SALE_MS);
        }, bien ? 1300 : 2600);
    }

    var MOTIVOS = { vidas: 'Te quedaste sin vidas: los ovnis te alcanzaron.', tiempo: 'Se te acabó el tiempo.' };
    function mostrarFinal(r) {
        $('.texto_final').remove();
        if (MOTIVOS[r.motivo]) { $texto.before($('<p class="texto_final"></p>').text(MOTIVOS[r.motivo])); }
        $texto.empty().append(
            doc.createTextNode('Has contestado ' + r.aciertos + ' de ' + R.TOTAL_PREGUNTAS + ' preguntas correctamente'), '<br>',
            doc.createTextNode('Tiempo: ' + P.formatoTiempo(r.segundos) + ' · Puntaje: ' + r.puntaje), '<br>',
            doc.createTextNode(r.gano ? '¡Felicidades! Has ganado el juego. ¿Quieres jugar de nuevo?' : 'No has alcanzado el objetivo. ¿Quieres volver a intentarlo?')
        );
        $('#perdio_gano').attr('src', r.gano ? 'css/gano.png' : 'css/perdio.png').css('display', 'block');
        $opciones.empty().append(
            $('<div class="col-md-6"></div>').append($('<button type="button" class="ev-btn lab-btn">Sí, jugar</button>').on('click', function () { raiz.location.reload(); })),
            $('<div class="col-md-6"></div>').append($('<button type="button" class="ev-btn ev-btn--secondary lab-btn">No, salir</button>').on('click', function () { raiz.location.href = '/juegos'; }))
        );
        panel(true);
        sonido.sonar(r.gano ? 'victoria' : 'derrota');
        raiz.setTimeout(function () { fondo.reaccionar(r.gano ? 'victoria' : 'derrota'); }, ENTRA_MS);
        raiz.setTimeout(function () { raiz.guardar_resultado("laberinto", r.puntaje, r.segundos, partida.nombreNivel, datos[tema].nombre, r.aciertos / R.TOTAL_PREGUNTAS); }, 2500);
    }

    /* ---------------------------------------------- Entrada ---------------------------------------------- */

    function pulsar(dir) {
        if (!partida) { return; }
        mantenidas = [dir].concat(mantenidas.filter(function (d) { return d !== dir; }));
        partida.empujar(dir); partida.dirigir(mantenidas);
    }
    function soltar(dir) {
        mantenidas = mantenidas.filter(function (d) { return d !== dir; });
        if (partida) { partida.dirigir(mantenidas); }
    }
    function soltarTodo() { mantenidas = []; if (partida) { partida.dirigir(mantenidas); } }
    function tecla(e) { return TECLAS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; }

    doc.addEventListener('keydown', function (e) {
        if (!partida || partida.estado !== 'jugando' || e.ctrlKey || e.metaKey || e.altKey) { return; }
        var dir = tecla(e);
        if (dir) {
            e.preventDefault();   // las flechas no desplazan la página mientras se juega
            if (!e.repeat) { pulsar(dir); }
        } else if (e.key === ' ' && !(e.target.closest && e.target.closest('button, a, input, select'))) {
            e.preventDefault();
            if (!e.repeat) { partida.disparar(); }
        }
    });
    doc.addEventListener('keyup', function (e) { var dir = tecla(e); if (dir) { soltar(dir); } });

    // Cruceta: mantener pulsado = seguir avanzando. Con teclado (Enter/Espacio) cada clic avanza una sala.
    doc.querySelectorAll('.lab-dir').forEach(function (b) {
        var dir = b.dataset.dir;
        b.addEventListener('pointerdown', function () { pulsar(dir); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, function () { soltar(dir); }); });
        b.addEventListener('click', function (e) { if (e.detail === 0 && partida) { partida.empujar(dir); } });
        b.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // la pulsación larga no abre menú
    });
    doc.getElementById('btn-disparar').addEventListener('click', function () { if (partida) { partida.disparar(); } });
    // Los botones del panel no se quedan con el foco del ratón: así Espacio sigue disparando.
    doc.querySelector('.lab-panel').addEventListener('mousedown', function (e) { e.preventDefault(); });

    // Deslizar el dedo sobre el tablero marca el rumbo hasta que se levanta; un toque corto dispara.
    (function () {
        var ancla = null;
        zona.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') { ancla = { id: e.pointerId, x: e.clientX, y: e.clientY, movio: false }; } });
        zona.addEventListener('pointermove', function (e) {
            if (!ancla || e.pointerId !== ancla.id) { return; }
            var dx = e.clientX - ancla.x, dy = e.clientY - ancla.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) { return; }
            var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : (dy > 0 ? 'abajo' : 'arriba');
            ancla.x = e.clientX; ancla.y = e.clientY; ancla.movio = true;
            if (mantenidas[0] !== dir) { mantenidas = []; pulsar(dir); }
        });
        zona.addEventListener('pointerup', function (e) {
            if (!ancla || e.pointerId !== ancla.id) { return; }
            if (!ancla.movio && partida) { partida.disparar(); }
            ancla = null; soltarTodo();
        });
        zona.addEventListener('pointercancel', function () { if (ancla) { ancla = null; soltarTodo(); } });
    }());

    /* ---------------------------------------------- HUD, mundo y arranque ---------------------------------------------- */

    function playPause() {
        if (!vista) { return; }
        if (partida.estado === 'listo' || partida.estado === 'pausa') { partida.jugar(); sonido.musica(true); zona.focus({ preventScroll: true }); } else { partida.pausar(); }
    }
    function pausar() { mantenidas = []; if (partida) { partida.pausar(); } }

    function replay() {
        pausar();
        raiz.Swal.fire({
            title: '¿Seguro que quieres volver al menú principal?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí', cancelButtonText: 'No'
        }).then(function (r) { if (r.isConfirmed) { raiz.location.href = '/juegos'; } });
    }

    doc.addEventListener('visibilitychange', function () { if (doc.hidden) { pausar(); sonido.musica(false); } });
    raiz.addEventListener('blur', soltarTodo);   // si se pierde el foco con una tecla pulsada no llega el keyup
    var btnMundo = doc.getElementById('btn-mundo');
    if (btnMundo) { btnMundo.addEventListener('click', pausar); }
    new raiz.MutationObserver(function () {
        vestir(mundo());
        pintarNaves();
        fondo.cambiarMundo(mundo());
        if (vista) { vista.cambiarMundo(mundo()); }
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    var btnSonido = doc.getElementById('btn-sonido');
    function pintarSonido() { btnSonido.setAttribute('aria-pressed', sonido.silenciado() ? 'true' : 'false'); }
    btnSonido.addEventListener('click', function () { sonido.silenciar(!sonido.silenciado()); pintarSonido(); });
    pintarSonido();

    doc.querySelectorAll('.card_nivel').forEach(function (b) { b.addEventListener('click', function () { elegirNivel(Number(b.dataset.nivel)); }); });
    raiz.playPause = playPause;
    raiz.replay = replay;

    raiz.fetch('js/preguntas.json').then(function (r) { return r.json(); }).then(function (d) {
        datos = d;
        pintarTemas();
        pintarNaves();
        // Mientras se responde a «pantalla completa» se preparan el material y los iconos: las tarjetas se abren ya vestidas.
        var listas = comoMucho(Promise.all([vestir(mundo()), precargarIconos()]), 2500);
        return raiz.pantalla_completa('#2d2d2d', '#7b7b7b', 'bold').then(function () { return listas; });
    }).then(function () { abrirModal('miModal2'); }).catch(function (error) { raiz.console.error('Error cargando los datos:', error); });

    if (/[?&]lab-prueba=1(&|$)/.test(raiz.location.search)) {
        raiz.LabDebug = {
            get partida() { return partida; }, get vista() { return vista; }, laberinto: laberinto,
            preguntas: function () { return preguntas.map(function (p) { return p.pregunta; }); },
            /** Lleva la nave a la sala vecina del destino y la empuja dentro. */
            llegar: function () {
                var d = partida.destino, dir = ['arriba', 'abajo', 'izquierda', 'derecha'].filter(function (x) { return raiz.LabMapas.abierta(partida.mapa, d, x); })[0];
                partida.nave.a = partida.nave.de = raiz.LabMapas.vecina(d, dir); partida.nave.k = 1;
                partida.empujar({ arriba: 'abajo', abajo: 'arriba', izquierda: 'derecha', derecha: 'izquierda' }[dir]);
            },
            /** Aparta a los ovnis el resto de la partida. */
            sinOvnis: function () { partida.ovnis.forEach(function (o) { o.estado = 'fuera'; o.espera = 1e9; }); },
            /** Juega hasta el final con `aciertos` de 6 y `segundos` en el reloj. */
            terminar: function (aciertos, segundos) {
                partida.jugar(); partida.segundos = segundos;
                while (partida.estado !== 'fin') { partida.estado = 'pregunta'; partida.responder(partida.aciertos < aciertos); partida.continuar(); }
            }
        };
    }
}(window));
