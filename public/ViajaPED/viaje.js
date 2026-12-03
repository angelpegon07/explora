/* ==========================================================================
   VIAJA Y EXPLORA EL TIEMPO · Rediseño
   ---------------------------------------------------------------------------
   Viaje por cinco eras de la historia UNIVERSAL. Hermano de `/lineaTiempo/`
   (historia de Colombia): mismo lenguaje visual y misma mecánica de progreso,
   pero aquí el lienzo es la escena ilustrada de cada era, no un mapa.

   DATOS: `data.json` con rutas RELATIVAS (la URL canónica lleva barra final).
   Pesa ~6,5 MB porque las descripciones traen imágenes en base64 y marcado de
   Word, así que se pide UNA sola vez y bajo demanda, al entrar en la primera
   era, no al abrir la página: el portal de eras no lo necesita.

   MARCADORES: el SVG de cada era (`epocas/<era>.svg`) trae las zonas con el
   id de cada hallazgo. El centro de cada zona se calcula con getBBox() sobre
   el viewBox, de modo que no hay coordenadas escritas a mano y los marcadores
   siguen cuadrando si la ilustración cambia.

   ACCESIBILIDAD
     - Todo es <button>: el módulo anterior usaba zonas SVG no enfocables.
     - La lista de hallazgos bajo la escena da la misma información sin
       depender de la imagen (y es la vía principal en móvil).
     - Ficha como diálogo modal con foco gestionado y cierre con Escape.
     - Acierto y error del reto no dependen solo del color.
   ========================================================================== */

(function () {
    'use strict';

    /* ----------------------------------------------------------------------
       Configuración
       ---------------------------------------------------------------------- */

    var CLAVE_PROGRESO = 'explora.viajaped.progreso.v1';
    var CLAVE_SUGERENCIA = 'explora.viajaped.sugerencia.v1';
    var RUTA_DATOS = 'data.json';

    /* Orden y rótulos del portal. Las claves son las de `data.json`. */
    var ERAS = [
        { clave: 'prehistoria',   nombre: 'Prehistoria',       rango: '2.5M a.C. – 3500 a.C.', isla: 'img/epocaPrehistoria.png' },
        { clave: 'antigua',       nombre: 'Edad Antigua',      rango: '3500 a.C. – 476 d.C.',  isla: 'img/epocaAntigua.png' },
        { clave: 'media',         nombre: 'Edad Media',        rango: '476 – 1492',            isla: 'img/epocaMedia.png' },
        { clave: 'moderna',       nombre: 'Edad Moderna',      rango: '1492 – 1789',           isla: 'img/epocaModerna.png' },
        { clave: 'contemporanea', nombre: 'Edad Contemporánea', rango: '1789 – hoy',           isla: 'img/epocaContemporanea.png' }
    ];

    /* Reto de cierre por era: comprueba lo recién explorado. */
    var RETOS = {
        prehistoria: {
            pregunta: '¿Qué cambio permitió que los grupos humanos dejaran de ser nómadas?',
            opciones: ['El dominio del fuego', 'El inicio de la agricultura', 'Las pinturas rupestres', 'La caza con lanzas'],
            correcta: 1,
            explicacion: 'Cultivar el propio alimento hizo innecesario seguir a los animales: por eso surgieron las primeras aldeas permanentes.'
        },
        antigua: {
            pregunta: '¿Por qué la invención de la escritura marca el final de la Prehistoria?',
            opciones: ['Porque permitió construir pirámides', 'Porque dio origen a la democracia', 'Porque desde entonces hay registros escritos de los hechos', 'Porque terminó el Imperio Romano'],
            correcta: 2,
            explicacion: 'La historia como disciplina se apoya en fuentes escritas. Antes de la escritura hablamos de Prehistoria.'
        },
        media: {
            pregunta: '¿Qué invento permitió difundir el conocimiento de forma masiva al final de la Edad Media?',
            opciones: ['La imprenta', 'El feudalismo', 'Las cruzadas', 'La brújula'],
            correcta: 0,
            explicacion: 'La imprenta de tipos móviles abarató los libros y multiplicó la circulación de ideas en toda Europa.'
        },
        moderna: {
            pregunta: 'El Renacimiento se caracterizó sobre todo por…',
            opciones: ['El regreso al feudalismo', 'Recuperar el saber clásico y poner al ser humano en el centro', 'La expansión del Imperio Romano', 'El fin de la escritura'],
            correcta: 1,
            explicacion: 'El humanismo recuperó la cultura grecolatina y situó a la persona como medida del conocimiento y del arte.'
        },
        contemporanea: {
            pregunta: '¿Qué transformó la Revolución Industrial?',
            opciones: ['Solo la forma de viajar', 'La producción, el trabajo y la vida en las ciudades', 'Únicamente la agricultura', 'La escritura'],
            correcta: 1,
            explicacion: 'La máquina cambió cómo se producía, atrajo población a las ciudades y creó formas de trabajo y de sociedad nuevas.'
        }
    };

    /* ----------------------------------------------------------------------
       Estado
       ---------------------------------------------------------------------- */

    var datos = null;          // contenido de data.json, una vez cargado
    var cargando = null;       // promesa en curso, para no pedirlo dos veces
    var eraActual = null;      // clave de la era abierta
    var hallazgos = [];        // hallazgos de la era actual
    var indiceActual = -1;
    var vistos = cargarProgreso();
    var ultimoFoco = null;
    var escalaTexto = 1;

    /* ----------------------------------------------------------------------
       Utilidades
       ---------------------------------------------------------------------- */

    function $(sel, raiz) { return (raiz || document).querySelector(sel); }
    function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }

    /** localStorage puede fallar (modo privado, cuota): nunca debe romper el módulo. */
    function cargarProgreso() {
        try {
            var crudo = window.localStorage.getItem(CLAVE_PROGRESO);
            var d = crudo ? JSON.parse(crudo) : null;
            return (d && typeof d === 'object' && d.vistos && typeof d.vistos === 'object') ? d.vistos : {};
        } catch (e) {
            return {};
        }
    }

    function guardarProgreso() {
        try {
            window.localStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ vistos: vistos }));
        } catch (e) { /* sin memoria persistente el viaje sigue funcionando */ }
    }

    function estaVisto(era, id) {
        return !!(vistos[era] && vistos[era].indexOf(id) !== -1);
    }

    function marcarVisto(era, id) {
        if (!vistos[era]) { vistos[era] = []; }
        if (vistos[era].indexOf(id) === -1) {
            vistos[era].push(id);
            guardarProgreso();
            pintarProgreso();
            refrescarMarcas();
        }
    }

    function totalHallazgos() {
        if (!datos) { return 26; }  // 26 hallazgos: valor real del JSON actual
        var n = 0;
        ERAS.forEach(function (e) {
            var ep = datos[e.clave];
            if (ep && ep.elementos) { n += ep.elementos.length; }
        });
        return n || 26;
    }

    function totalVistos() {
        var n = 0;
        Object.keys(vistos).forEach(function (k) { n += vistos[k].length; });
        return n;
    }

    /* ----------------------------------------------------------------------
       Carga de datos (bajo demanda)
       ---------------------------------------------------------------------- */

    function pedirDatos() {
        if (datos) { return Promise.resolve(datos); }
        if (cargando) { return cargando; }

        cargando = fetch(RUTA_DATOS).then(function (r) {
            if (!r.ok) { throw new Error('No se pudo leer ' + RUTA_DATOS); }
            return r.json();
        }).then(function (json) {
            // El archivo es una lista con un único objeto que agrupa las eras.
            datos = (Object.prototype.toString.call(json) === '[object Array]') ? (json[0] || {}) : (json || {});
            return datos;
        });

        return cargando;
    }

    /* ----------------------------------------------------------------------
       Portal de eras
       ---------------------------------------------------------------------- */

    function pintarPortal() {
        var lista = $('#vp-islas');
        if (!lista) { return; }

        lista.innerHTML = '';

        ERAS.forEach(function (era) {
            var li = document.createElement('li');
            var boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'vp-isla';
            boton.dataset.era = era.clave;

            var img = document.createElement('img');
            img.src = era.isla;
            img.alt = '';
            img.loading = 'lazy';
            img.addEventListener('error', function () { img.style.visibility = 'hidden'; });

            var nombre = document.createElement('span');
            nombre.className = 'vp-isla-nombre';
            nombre.textContent = era.nombre;

            var avance = document.createElement('span');
            avance.className = 'vp-isla-avance';
            avance.textContent = era.rango;

            var puntos = document.createElement('span');
            puntos.className = 'vp-isla-puntos';
            puntos.setAttribute('aria-hidden', 'true');

            boton.appendChild(img);
            boton.appendChild(nombre);
            boton.appendChild(avance);
            boton.appendChild(puntos);

            boton.addEventListener('click', function () { abrirEra(era.clave, boton); });
            li.appendChild(boton);
            lista.appendChild(li);
        });

        refrescarPuntosPortal();
    }

    /** Puntos de avance de cada isla. Necesita los datos para saber cuántos hay. */
    function refrescarPuntosPortal() {
        ERAS.forEach(function (era) {
            var boton = $('#vp-islas .vp-isla[data-era="' + era.clave + '"]');
            if (!boton) { return; }

            var puntos = $('.vp-isla-puntos', boton);
            var ep = datos ? datos[era.clave] : null;
            var total = (ep && ep.elementos) ? ep.elementos.length : 0;
            var hechos = vistos[era.clave] ? vistos[era.clave].length : 0;

            if (puntos) {
                puntos.innerHTML = '';
                for (var i = 0; i < total; i++) {
                    var p = document.createElement('span');
                    p.className = 'vp-isla-punto' + (i < hechos ? ' visto' : '');
                    puntos.appendChild(p);
                }
            }

            boton.setAttribute('aria-label', total
                ? era.nombre + ', ' + era.rango + '. ' + hechos + ' de ' + total + ' hallazgos descubiertos.'
                : era.nombre + ', ' + era.rango + '.');
        });
    }

    /* ----------------------------------------------------------------------
       Escena de una era
       ---------------------------------------------------------------------- */

    function abrirEra(clave, origen) {
        ultimoFoco = origen || document.activeElement;

        var raiz = $('.vp');
        var titulo = $('#vp-escena-titulo');
        if (titulo) { titulo.textContent = 'Cargando…'; }
        if (raiz) {
            raiz.dataset.era = clave;
            raiz.dataset.vista = 'era';
        }

        pedirDatos().then(function () {
            var ep = datos[clave];
            if (!ep) { throw new Error('Era desconocida: ' + clave); }

            eraActual = clave;
            hallazgos = (ep.elementos || []).map(function (el, i) {
                return { id: el.id, texto: el.texto, numero: i + 1 };
            });

            refrescarPuntosPortal();
            pintarEscena(ep);
            pintarProgreso();

            var volver = $('#vp-volver');
            if (volver) { volver.focus(); }
        }).catch(function (err) {
            mostrarError(err);
        });
    }

    function volverAlPortal() {
        var raiz = $('.vp');
        if (raiz) {
            raiz.dataset.vista = 'portal';
            raiz.removeAttribute('data-era');
        }
        var activa = eraActual;
        eraActual = null;
        refrescarPuntosPortal();

        var boton = activa ? $('#vp-islas .vp-isla[data-era="' + activa + '"]') : null;
        if (boton) { boton.focus(); }
    }

    function pintarEscena(ep) {
        var titulo = $('#vp-escena-titulo');
        if (titulo) { titulo.textContent = (ep.title || '').trim(); }

        var pista = $('#vp-escena-pista');
        if (pista) {
            /* En pantallas estrechas `viaje.css` oculta los marcadores de la escena y la lista
               pasa a ser la única vía, así que la pista no debe mandar a tocar números que no
               se ven. El ancho es el mismo que el de la media query, para que no se separen. */
            var soloLista = window.matchMedia && window.matchMedia('(max-width: 680px)').matches;
            pista.textContent = hallazgos.length + ' hallazgos por descubrir. ' +
                (soloLista ? 'Elige uno de la lista.' : 'Toca un número en la escena o elígelo de la lista.');
        }

        // Ilustración de la era.
        var lienzo = $('#vp-lienzo');
        if (lienzo) {
            $$('.vp-marcador', lienzo).forEach(function (m) { m.remove(); });

            var img = $('#vp-lienzo-img');
            if (img && ep.image) {
                img.src = ep.image;
                img.alt = 'Escena ilustrada de ' + (ep.title || 'la era');
            }
        }

        pintarListaHallazgos();
        pintarReto();

        // Las zonas del SVG dan la posición de cada marcador.
        if (ep.image2) { montarMarcadores(ep.image2); }
    }

    /**
     * Coloca un marcador por hallazgo sobre la escena, en el centro de su zona
     * del SVG. Usa getBBox() y el viewBox, así que no hay coordenadas a mano.
     */
    function montarMarcadores(rutaSvg) {
        var capa = $('#vp-zonas');
        var lienzo = $('#vp-lienzo');
        if (!capa || !lienzo) { return; }

        capa.innerHTML = '';

        fetch(rutaSvg).then(function (r) {
            return r.ok ? r.text() : null;
        }).then(function (svgTexto) {
            if (!svgTexto) { return; }

            capa.innerHTML = svgTexto;
            var svg = capa.querySelector('svg');
            if (!svg) { return; }

            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('focusable', 'false');
            svg.setAttribute('preserveAspectRatio', 'none');

            // Tamaño del lienzo del SVG, para pasar de sus unidades a porcentaje.
            var vb = (svg.getAttribute('viewBox') || '0 0 1920 1080').split(/[\s,]+/).map(Number);
            var ancho = vb[2] || 1920;
            var alto = vb[3] || 1080;

            hallazgos.forEach(function (h) {
                var zona = svg.querySelector('#' + CSS.escape(h.id));
                if (!zona || !zona.getBBox) { return; }

                var caja;
                try { caja = zona.getBBox(); } catch (e) { return; }
                if (!caja || (!caja.width && !caja.height)) { return; }

                var cx = ((caja.x + caja.width / 2) / ancho) * 100;
                var cy = ((caja.y + caja.height / 2) / alto) * 100;

                var marcador = document.createElement('button');
                marcador.type = 'button';
                marcador.className = 'vp-marcador' + (estaVisto(eraActual, h.id) ? ' visto' : '');
                marcador.dataset.id = h.id;
                marcador.style.left = cx + '%';
                marcador.style.top = cy + '%';
                marcador.textContent = String(h.numero);
                marcador.setAttribute('aria-label', h.numero + '. ' + h.texto +
                    (estaVisto(eraActual, h.id) ? ' (ya descubierto)' : ''));

                var nombre = document.createElement('span');
                nombre.className = 'vp-marcador-nombre';
                nombre.textContent = h.texto;
                nombre.setAttribute('aria-hidden', 'true');
                marcador.appendChild(nombre);

                marcador.addEventListener('click', function () { abrirHallazgo(h.numero - 1, marcador); });
                lienzo.appendChild(marcador);
            });
        }).catch(function () {
            /* Sin SVG no hay marcadores sobre la imagen: la lista sigue sirviendo. */
        });
    }

    function pintarListaHallazgos() {
        var lista = $('#vp-hallazgos');
        if (!lista) { return; }

        lista.innerHTML = '';

        hallazgos.forEach(function (h, i) {
            var li = document.createElement('li');
            var boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'vp-hallazgo' + (estaVisto(eraActual, h.id) ? ' visto' : '');
            boton.dataset.id = h.id;

            var num = document.createElement('span');
            num.className = 'vp-hallazgo-numero';
            num.textContent = String(h.numero);
            num.setAttribute('aria-hidden', 'true');

            var texto = document.createElement('span');
            texto.textContent = h.texto;

            if (estaVisto(eraActual, h.id)) {
                var marca = document.createElement('span');
                marca.textContent = ' ✓';
                marca.setAttribute('aria-label', '(ya descubierto)');
                texto.appendChild(marca);
            }

            boton.appendChild(num);
            boton.appendChild(texto);
            boton.addEventListener('click', function () { abrirHallazgo(i, boton); });

            li.appendChild(boton);
            lista.appendChild(li);
        });
    }

    function refrescarMarcas() {
        if (!eraActual) { return; }

        $$('#vp-hallazgos .vp-hallazgo').forEach(function (b) {
            if (estaVisto(eraActual, b.dataset.id)) { b.classList.add('visto'); }
        });

        $$('#vp-lienzo .vp-marcador').forEach(function (m) {
            if (estaVisto(eraActual, m.dataset.id)) { m.classList.add('visto'); }
        });

        pintarListaHallazgos();
    }

    function pintarReto() {
        var caja = $('#vp-reto');
        if (!caja) { return; }

        caja.innerHTML = '';
        var reto = RETOS[eraActual];
        if (!reto) { return; }

        var icono = document.createElement('span');
        icono.setAttribute('aria-hidden', 'true');
        icono.textContent = '🎯';

        var texto = document.createElement('p');
        texto.textContent = 'Pon a prueba lo que descubriste en esta era.';

        var boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'vp-boton vp-boton--sol';
        boton.textContent = 'Resolver el reto';
        boton.addEventListener('click', function () { abrirReto(boton); });

        caja.appendChild(icono);
        caja.appendChild(texto);
        caja.appendChild(boton);
    }

    function mostrarError(err) {
        var titulo = $('#vp-escena-titulo');
        var pista = $('#vp-escena-pista');
        if (titulo) { titulo.textContent = 'No se pudo cargar esta era'; }
        if (pista) { pista.textContent = 'Vuelve al portal e inténtalo de nuevo.'; }
        if (window.console && console.error) { console.error(err); }
    }

    /* ----------------------------------------------------------------------
       Ficha de hallazgo
       ---------------------------------------------------------------------- */

    function abrirHallazgo(indice, origen) {
        var h = hallazgos[indice];
        if (!h || !eraActual) { return; }

        var ep = datos[eraActual];
        if (!ep) { return; }

        indiceActual = indice;
        ultimoFoco = origen || document.activeElement;

        var cuerpo = $('#vp-ficha-cuerpo');
        if (!cuerpo) { return; }

        cuerpo.innerHTML = '';

        var era = document.createElement('span');
        era.className = 'vp-ficha-era';
        era.textContent = (ep.title || '').trim();

        var titulo = document.createElement('h2');
        titulo.className = 'vp-ficha-titulo';
        titulo.id = 'vp-ficha-titulo';
        titulo.textContent = h.texto;

        // Tamaño de letra: útil en aula y en proyección.
        var herramientas = document.createElement('div');
        herramientas.className = 'vp-ficha-herramientas';
        var etiqueta = document.createElement('span');
        etiqueta.textContent = 'Tamaño del texto';
        var menos = document.createElement('button');
        menos.type = 'button';
        menos.className = 'vp-letra';
        menos.textContent = 'A−';
        menos.setAttribute('aria-label', 'Reducir el tamaño del texto');
        var mas = document.createElement('button');
        mas.type = 'button';
        mas.className = 'vp-letra';
        mas.textContent = 'A+';
        mas.setAttribute('aria-label', 'Aumentar el tamaño del texto');
        herramientas.appendChild(etiqueta);
        herramientas.appendChild(menos);
        herramientas.appendChild(mas);

        var texto = document.createElement('div');
        texto.className = 'vp-ficha-texto';
        // El HTML procede de `data.json`, un archivo del propio proyecto.
        texto.innerHTML = (ep.descriptionElementos && ep.descriptionElementos[h.id]) || '';
        limpiarMarcadoDeWord(texto);
        texto.style.fontSize = escalaTexto + 'rem';

        menos.addEventListener('click', function () {
            escalaTexto = Math.max(0.8, escalaTexto - 0.1);
            texto.style.fontSize = escalaTexto + 'rem';
        });
        mas.addEventListener('click', function () {
            escalaTexto = Math.min(1.8, escalaTexto + 0.1);
            texto.style.fontSize = escalaTexto + 'rem';
        });

        var pies = document.createElement('div');
        pies.className = 'vp-ficha-pies';

        var anterior = document.createElement('button');
        anterior.type = 'button';
        anterior.className = 'vp-boton';
        anterior.textContent = '← Anterior';
        anterior.disabled = indice === 0;
        anterior.addEventListener('click', function () { abrirHallazgo(indice - 1, origen); });

        var siguiente = document.createElement('button');
        siguiente.type = 'button';
        siguiente.className = 'vp-boton';
        siguiente.textContent = 'Siguiente →';
        siguiente.disabled = indice === hallazgos.length - 1;
        siguiente.addEventListener('click', function () { abrirHallazgo(indice + 1, origen); });

        pies.appendChild(anterior);
        pies.appendChild(siguiente);

        cuerpo.appendChild(era);
        cuerpo.appendChild(titulo);
        cuerpo.appendChild(herramientas);
        cuerpo.appendChild(texto);
        cuerpo.appendChild(pies);

        abrirFicha();
        marcarVisto(eraActual, h.id);
    }

    /**
     * El contenido viene pegado de Word: tamaños en pt, márgenes en cm y
     * colores fijos que se pelean con el diseño y con el modo oscuro. Se
     * quitan los estilos inline y se deja que mande la hoja del módulo.
     */
    function limpiarMarcadoDeWord(raiz) {
        $$('[style]', raiz).forEach(function (el) { el.removeAttribute('style'); });
        $$('[lang]', raiz).forEach(function (el) { el.removeAttribute('lang'); });

        // Las imágenes incrustadas no llevan texto alternativo: son decorativas.
        $$('img', raiz).forEach(function (img) {
            if (!img.getAttribute('alt')) { img.setAttribute('alt', ''); }
            img.setAttribute('loading', 'lazy');
        });

        // <span> sin atributos tras la limpieza: estorban, se desenvuelven.
        $$('span', raiz).forEach(function (sp) {
            if (!sp.attributes.length) {
                while (sp.firstChild) { sp.parentNode.insertBefore(sp.firstChild, sp); }
                sp.parentNode.removeChild(sp);
            }
        });
    }

    /* ----------------------------------------------------------------------
       Reto
       ---------------------------------------------------------------------- */

    function abrirReto(origen) {
        var reto = RETOS[eraActual];
        if (!reto) { return; }

        ultimoFoco = origen || document.activeElement;

        var cuerpo = $('#vp-ficha-cuerpo');
        if (!cuerpo) { return; }

        cuerpo.innerHTML = '';

        var h2 = document.createElement('h2');
        h2.className = 'vp-pregunta';
        h2.id = 'vp-ficha-titulo';
        h2.textContent = reto.pregunta;
        cuerpo.appendChild(h2);

        var lista = document.createElement('ul');
        lista.className = 'vp-opciones';
        var respondido = false;

        reto.opciones.forEach(function (texto, i) {
            var li = document.createElement('li');
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'vp-opcion';
            btn.textContent = texto;

            btn.addEventListener('click', function () {
                if (respondido) { return; }
                respondido = true;

                var botones = $$('.vp-opcion', lista);
                botones.forEach(function (b) { b.disabled = true; });

                // Icono + texto: el resultado no se comunica solo con color.
                if (i === reto.correcta) {
                    btn.classList.add('correcta');
                    btn.textContent = '✓ ' + texto;
                } else {
                    btn.classList.add('incorrecta');
                    btn.textContent = '✗ ' + texto;
                    var buena = botones[reto.correcta];
                    buena.classList.add('correcta');
                    buena.textContent = '✓ ' + buena.textContent;
                }

                var resp = document.createElement('p');
                resp.className = 'vp-respuesta';
                resp.setAttribute('role', 'status');
                resp.textContent = (i === reto.correcta ? '¡Correcto! ' : 'La respuesta correcta era la marcada. ') + reto.explicacion;
                cuerpo.appendChild(resp);
            });

            li.appendChild(btn);
            lista.appendChild(li);
        });

        cuerpo.appendChild(lista);
        abrirFicha();
    }

    /* ----------------------------------------------------------------------
       Ficha (diálogo)
       ---------------------------------------------------------------------- */

    function abrirFicha() {
        var ficha = $('#vp-ficha');
        if (!ficha) { return; }

        ficha.classList.add('abierta');
        ficha.setAttribute('aria-hidden', 'false');
        ficha.removeAttribute('inert');
        document.body.style.overflow = 'hidden';

        var cerrar = $('#vp-ficha-cerrar');
        if (cerrar) { cerrar.focus(); }

        var caja = $('.vp-ficha-caja', ficha);
        if (caja) { caja.scrollTop = 0; }
    }

    function cerrarFicha() {
        var ficha = $('#vp-ficha');
        if (!ficha) { return; }

        ficha.classList.remove('abierta');
        ficha.setAttribute('aria-hidden', 'true');
        /* `inert` saca del foco y del árbol de accesibilidad el contenido que queda en el
           DOM al cerrar (los botones del reto, por ejemplo). Los navegadores sin soporte
           se apoyan en `visibility: hidden` y en `aria-hidden`. */
        ficha.setAttribute('inert', '');
        document.body.style.overflow = '';
        indiceActual = -1;

        if (ultimoFoco && ultimoFoco.focus) { ultimoFoco.focus(); }
    }

    /* ----------------------------------------------------------------------
       Progreso
       ---------------------------------------------------------------------- */

    function pintarProgreso() {
        var total = totalHallazgos();
        var hechos = totalVistos();
        var pct = total ? Math.round((hechos / total) * 100) : 0;

        var relleno = $('#vp-progreso-relleno');
        var texto = $('#vp-progreso-texto');
        var barra = $('#vp-progreso-barra');

        if (relleno) { relleno.style.width = pct + '%'; }
        if (texto) { texto.textContent = hechos + ' / ' + total; }
        if (barra) {
            barra.setAttribute('aria-valuenow', String(hechos));
            barra.setAttribute('aria-valuemax', String(total));
            barra.setAttribute('aria-valuetext', hechos + ' de ' + total + ' hallazgos descubiertos');
        }
    }

    /* ----------------------------------------------------------------------
       Sugerencia de pantalla completa
       ---------------------------------------------------------------------- */

    function prepararSugerencia() {
        var caja = $('#vp-sugerencia');
        if (!caja) { return; }

        var oculta = false;
        try { oculta = window.localStorage.getItem(CLAVE_SUGERENCIA) === 'oculta'; } catch (e) {}

        if (oculta || !document.documentElement.requestFullscreen) {
            caja.remove();
            return;
        }

        caja.hidden = false;

        var activar = $('#vp-sugerencia-activar', caja);
        var cerrar = $('#vp-sugerencia-cerrar', caja);

        if (activar) {
            activar.addEventListener('click', function () {
                var el = document.documentElement;
                if (el.requestFullscreen) { el.requestFullscreen().catch(function () {}); }
                ocultarSugerencia(caja);
            });
        }

        if (cerrar) {
            cerrar.addEventListener('click', function () { ocultarSugerencia(caja); });
        }
    }

    function ocultarSugerencia(caja) {
        caja.remove();
        try { window.localStorage.setItem(CLAVE_SUGERENCIA, 'oculta'); } catch (e) {}
    }

    /* ----------------------------------------------------------------------
       Arranque
       ---------------------------------------------------------------------- */

    function iniciar() {
        pintarPortal();
        pintarProgreso();
        prepararSugerencia();

        var volver = $('#vp-volver');
        if (volver) { volver.addEventListener('click', volverAlPortal); }

        var cerrar = $('#vp-ficha-cerrar');
        if (cerrar) { cerrar.addEventListener('click', cerrarFicha); }

        var ficha = $('#vp-ficha');
        if (ficha) {
            ficha.addEventListener('click', function (e) {
                if (e.target === ficha) { cerrarFicha(); }
            });
        }

        document.addEventListener('keydown', function (e) {
            var abierta = ficha && ficha.classList.contains('abierta');

            if (e.key === 'Escape') {
                if (abierta) { cerrarFicha(); }
                else if (eraActual) { volverAlPortal(); }
                return;
            }

            if (abierta && indiceActual >= 0) {
                if (e.key === 'ArrowRight' && indiceActual < hallazgos.length - 1) {
                    e.preventDefault();
                    abrirHallazgo(indiceActual + 1, ultimoFoco);
                } else if (e.key === 'ArrowLeft' && indiceActual > 0) {
                    e.preventDefault();
                    abrirHallazgo(indiceActual - 1, ultimoFoco);
                }
            }
        });

        // Los datos se piden en segundo plano para que los puntos de avance del
        // portal aparezcan sin esperar a que se entre en una era.
        pedirDatos().then(function () {
            refrescarPuntosPortal();
            pintarProgreso();
        }).catch(function () { /* el portal sigue siendo navegable */ });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
