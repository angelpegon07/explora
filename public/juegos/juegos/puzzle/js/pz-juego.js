/**
 * pz-juego.js — une las piezas del rompecabezas «Taller»: página (tarjetas, HUD, texto para lector de pantalla), reglas
 * (PzPartida), dibujo (PzEscena), fondo vivo (LabFondo, el de la nave) y sonido (Howler).
 *
 * Flujo: pantalla completa → #myModal2 (categoría) → #myModal (nivel: 4, 6 u 8 piezas por lado) → partida. El reloj empieza al
 * coger la primera pieza; al poner la última se abre la ventana «¡Partida terminada!» común (guardar_resultado).
 * Con ?pz-prueba=1 expone window.PzDebug para las pruebas de navegador: { partida, vista, poner(k) }.
 */
(function (raiz) {
    'use strict';

    var doc = raiz.document, P = raiz.PzPartida, R = P.REGLAS;
    var lienzo = doc.getElementById('pz-lienzo'), mensaje = doc.getElementById('message');
    var btnAyuda = doc.getElementById('btn_ayuda'), tiempo = doc.getElementById('tiempo');
    var reducido = raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var categorias = null, clave = null, partida = null, vista = null;
    var fondo = raiz.LabFondo.crear({ caja: doc.getElementById('mundo-fondo'), mundo: doc.body.getAttribute('data-world'), reducido: reducido });

    function mundo() { return doc.body.getAttribute('data-world'); }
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
    /** Viste diálogos y tarjetas con el material del mundo (variables --lab-* que usa el CSS). */
    function vestir(id) { return raiz.LabArte.vestir(doc.getElementById('contenido-principal'), id, function () { return mundo() === id; }); }
    /** Descarga los iconos de las categorías: el navegador no pide las máscaras de un diálogo cerrado. */
    function precargarIconos() {
        return Promise.all(Object.keys(categorias).map(function (k) {
            return new Promise(function (hecho) {
                var img = new raiz.Image();
                img.crossOrigin = 'anonymous';   // igual que las pide mask-image, para que sirva la misma copia
                img.onload = img.onerror = hecho;
                img.src = categorias[k].mapa;
            });
        }));
    }
    /** Espera a `promesa` como mucho `ms`: si algo tarda o falla, el juego sigue igual. */
    function comoMucho(promesa, ms) {
        return Promise.race([promesa.catch(function () {}), new Promise(function (hecho) { raiz.setTimeout(hecho, ms); })]);
    }

    /* ---------------------------------------------- Sonido ---------------------------------------------- */

    var sonidos = {};
    function sonido(nombre, ruta, volumen, bucle) {
        if (!raiz.Howl) { return { play: function () {}, stop: function () {} }; }
        if (!sonidos[nombre]) { sonidos[nombre] = new raiz.Howl({ src: [ruta], volume: volumen, loop: !!bucle, html5: !!bucle }); }
        return sonidos[nombre];
    }
    function sonar(nombre) {
        var s = { ok: ['../sounds/ok.mp3', 0.35], victoria: ['../sounds/victory.mp3', 0.3] }[nombre];
        try { sonido(nombre, s[0], s[1]).play(); } catch (e) { /* sin audio: el juego sigue */ }
    }

    /* ---------------------------------------------- Categoría y nivel ---------------------------------------------- */

    function pintarCategorias() {
        var caja = doc.getElementById('categorias');
        caja.textContent = '';
        Object.keys(categorias).forEach(function (k) {
            var boton = doc.createElement('button'), icono = doc.createElement('span'), nombre = doc.createElement('span');
            boton.type = 'button'; boton.className = 'contenedor_categoria'; boton.dataset.categoria = k;
            // El icono (PNG con transparencia) se usa como máscara: toma el color de la tarjeta.
            icono.className = 'pz-icono'; icono.setAttribute('aria-hidden', 'true');
            icono.style.maskImage = icono.style.webkitMaskImage = 'url("' + categorias[k].mapa + '")';
            nombre.className = 'nombre_categoria'; nombre.textContent = categorias[k].nombre;
            boton.append(icono, nombre);
            boton.addEventListener('click', function () { elegirCategoria(k); });
            caja.appendChild(boton);
        });
    }
    function elegirCategoria(k) {
        if (clave) { return; }
        clave = k;
        // Sin parpadeo del velo entre las dos ventanas (js/ev/marco-juego.js).
        raiz.EVJuego.cambiarVentana('myModal2', 'myModal', abrirModal, cerrarModal);
    }

    /** Carga una imagen y espera a poder dibujarla. */
    function cargarImagen(src) {
        return new Promise(function (hecho, fallo) {
            var img = new raiz.Image();
            img.onload = function () { hecho(img); }; img.onerror = fallo;
            img.src = src;
        });
    }

    /**
     * Lienzo cuadrado listo para cortar. Las fotos de geografía y fauna traen su propio marco redondeado (esquinas
     * transparentes, ~4 % por lado): se recorta un 5 % por lado. Si la imagen no es cuadrada (el mapa), se encaja entera sobre
     * el color de su esquina, sin deformarla.
     */
    function cuadrar(img) {
        var LADO = 1024, w = img.naturalWidth, h = img.naturalHeight, c = doc.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = LADO;
        var muestra = doc.createElement('canvas'); muestra.width = muestra.height = 1;
        var gm = muestra.getContext('2d'); gm.drawImage(img, 2, 2, 1, 1, 0, 0, 1, 1);
        var esquina = gm.getImageData(0, 0, 1, 1).data;
        if (esquina[3] < 20) {
            var m = Math.round(Math.min(w, h) * 0.05);
            g.drawImage(img, m, m, w - 2 * m, h - 2 * m, 0, 0, LADO, LADO);
        } else {
            var k = LADO / Math.max(w, h);
            g.fillStyle = 'rgb(' + esquina[0] + ',' + esquina[1] + ',' + esquina[2] + ')'; g.fillRect(0, 0, LADO, LADO);
            g.drawImage(img, (LADO - w * k) / 2, (LADO - h * k) / 2, w * k, h * k);
        }
        return c;
    }

    function elegirNivel(n) {
        if (!clave || partida) { return; }
        var cat = categorias[clave], numero = 1 + Math.floor(Math.random() * cat.imagenes);
        partida = P.crear({ n: n });
        if (raiz.EVJuego && raiz.EVJuego.contexto) { raiz.EVJuego.contexto(P.NIVELES[n] + ' · ' + cat.nombre); } // nivel · tema bajo el título del encabezado
        escuchar(n, cat.nombre);
        cerrarModal('myModal');
        try { sonido('musica', '../sounds/fondo_arrastra.mp3', 0.09, true).play(); } catch (e) { /* sin audio */ }
        cargarImagen(cat.id + '/' + numero + '.png').then(function (img) {
            return raiz.PzEscena.crear(lienzo, { imagen: cuadrar(img), partida: partida, mundo: mundo(), reducido: reducido });
        }).then(function (v) {
            vista = v;
            vista.alEncajar = function (pz, punto) { fondo.reaccionar('acierto', punto); };
            lienzo.dataset.renderer = v.renderer;
            raiz.requestAnimationFrame(cuadro);
        }).catch(function (error) {
            raiz.console.error('No se pudo montar el rompecabezas:', error);
            var aviso = doc.createElement('p');
            aviso.className = 'pz-error'; aviso.setAttribute('role', 'alert');
            aviso.textContent = 'No se pudo dibujar el rompecabezas en este navegador. Recarga la página o prueba con otro.';
            lienzo.appendChild(aviso);
        });
    }

    /* ---------------------------------------------- Partida → página ---------------------------------------------- */

    function formato(s) { var m = Math.floor(s / 60), x = s % 60; return (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; }
    function faltan() {
        var quedan = partida.piezas.length - partida.puestas;
        mensaje.textContent = quedan ? 'Faltan ' + quedan + (quedan === 1 ? ' pieza' : ' piezas') : '¡Rompecabezas completo!';
    }
    function pintarAyuda() {
        var quedan = partida.ayudas, txt = btnAyuda.querySelector('.pz-btn__txt');
        btnAyuda.disabled = partida.estado !== 'jugando' || quedan === 0 || (vista && vista.ayudaVisible);
        btnAyuda.setAttribute('aria-label', quedan ? 'Ayuda: ver la imagen completa (quedan ' + quedan + ')' : 'Sin ayudas');
        txt.textContent = quedan ? 'Ayuda' : 'Sin ayudas';
    }

    function escuchar(n, nombreCategoria) {
        partida.on('tiempo', function (s) { tiempo.textContent = formato(s); });
        partida.on('estado', pintarAyuda);
        partida.on('ayudas', pintarAyuda);
        partida.on('encaje', function () { sonar('ok'); faltan(); });
        partida.on('fin', function (r) {
            faltan();
            try { sonido('musica').stop(); } catch (e) { /* sin audio */ }
            sonar('victoria');
            if (vista) { vista.celebrar(); }
            fondo.reaccionar('victoria');
            raiz.setTimeout(function () { raiz.guardar_resultado('Rompecabezas', r.piezas, r.segundos, P.NIVELES[n], nombreCategoria, 1); }, 1500);
        });
        faltan();
        pintarAyuda();
    }

    var anterior = 0, medidos = 0, suma = 0;
    function cuadro(t) {
        var ms = anterior ? t - anterior : 0;
        anterior = t;
        partida.avanzar(Math.min(250, ms));   // tras un parón el reloj no salta
        // Un segundo y medio de juego por debajo de 30 fps: modo ligero (como en la nave).
        if (partida.estado === 'jugando' && !vista.ligero && ms > 0 && ms < 500) {
            medidos++; suma += ms;
            if (suma > 1500) { if (suma / medidos > 33) { vista.aligerar(); fondo.aligerar(); } medidos = suma = 0; }
        }
        raiz.requestAnimationFrame(cuadro);
    }

    /* ---------------------------------------------- HUD y arranque ---------------------------------------------- */

    btnAyuda.addEventListener('click', function () {
        if (!vista || vista.ayudaVisible || !partida.ayuda()) { return; }
        vista.mostrarAyuda(R.AYUDA_MS, pintarAyuda);   // el botón vuelve cuando la imagen ya se ha ocultado
        pintarAyuda();
    });
    doc.getElementById('btn_reiniciar').addEventListener('click', function () { raiz.location.reload(); });
    doc.querySelectorAll('.pz-choice[data-n]').forEach(function (b) { b.addEventListener('click', function () { elegirNivel(Number(b.dataset.n)); }); });
    new raiz.MutationObserver(function () {
        vestir(mundo());
        fondo.cambiarMundo(mundo());
        if (vista) { vista.cambiarMundo(mundo()); }
    }).observe(doc.body, { attributes: true, attributeFilter: ['data-world'] });

    raiz.fetch('categorias.json').then(function (r) { return r.json(); }).then(function (d) {
        categorias = d;
        pintarCategorias();
        // Mientras se responde a «pantalla completa» se preparan el material y los iconos: las tarjetas se abren ya vestidas.
        var listas = comoMucho(Promise.all([vestir(mundo()), precargarIconos()]), 2500);
        return raiz.pantalla_completa('#8a5025', '#422612').then(function () { return listas; });
    }).then(function () { abrirModal('myModal2'); }).catch(function (error) { raiz.console.error('Error cargando las categorías:', error); });

    if (/[?&]pz-prueba=1(&|$)/.test(raiz.location.search)) {
        raiz.PzDebug = {
            get partida() { return partida; }, get vista() { return vista; },
            /** Coloca las k primeras piezas como si se soltaran en su sitio. */
            poner: function (k) { partida.piezas.slice(0, k).forEach(function (pz) { vista.poner(pz.id); }); }
        };
    }
}(window));
