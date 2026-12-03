/* ==========================================================================
   LÍNEA DE TIEMPO · Mapa-tiempo navegable
   ---------------------------------------------------------------------------
   El territorio de Colombia es el lienzo y el tiempo el eje de navegación.
   Al cambiar de período, la atmósfera del mapa cambia y se resaltan los
   departamentos donde ocurren los hechos.

   DATOS: `eventos.json` (5 períodos, 19 eventos) se carga con ruta RELATIVA,
   igual que en la versión anterior, por eso la URL canónica lleva barra final.
   El HTML de las descripciones viene del propio JSON del proyecto.

   PROGRESO: se guarda en localStorage con una clave versionada. Si no está
   disponible (modo privado, cuota llena), el módulo sigue funcionando sin
   memoria en vez de romperse.

   ACCESIBILIDAD
     - Navegación por teclado: flechas entre eventos, Escape cierra la ficha.
     - El foco se devuelve al elemento que abrió la ficha al cerrarla.
     - Acierto y error del reto no dependen SOLO del color (icono + texto).
     - El mapa es decorativo: `aria-hidden`, toda la información está en texto.
   ========================================================================== */

(function () {
    'use strict';

    /* ----------------------------------------------------------------------
       Configuración
       ---------------------------------------------------------------------- */

    var CLAVE_PROGRESO = 'explora.lineaTiempo.progreso.v1';
    var RUTA_DATOS = 'eventos.json';
    var RUTA_MAPA = '../maps/colombia.svg';

    /* Departamentos que ilumina cada evento, por índice global del evento.
       Son los territorios donde ocurre el hecho: dan lectura geográfica a la
       historia, que es el sentido de un mapa-tiempo. */
    var TERRITORIOS = [
        ['cundinamarca', 'boyaca'],                                  // 12000 a.C. El Abra
        ['boyaca', 'cundinamarca', 'narino'],                        // 5000 a.C. agricultura
        ['cundinamarca', 'boyaca', 'magdalena', 'quindio', 'caldas'],// Muiscas, Taironas, Quimbayas
        ['guajira', 'magdalena', 'atlantico'],                       // 1499 Ojeda, costa caribe
        ['magdalena'],                                               // 1525 Santa Marta
        ['cundinamarca', 'bogota'],                                  // 1538 Bogotá
        ['cundinamarca', 'bogota', 'boyaca', 'santander'],           // 1717 Virreinato
        ['cundinamarca', 'bogota'],                                  // 1810 Grito
        ['bolivar'],                                                 // 1811 Cartagena
        ['boyaca'],                                                  // 1819 Boyacá
        ['cundinamarca', 'boyaca', 'santander', 'norte_santander'],  // Gran Colombia
        ['cundinamarca', 'bogota', 'santander'],                     // 1831 disolución
        ['antioquia', 'santander', 'boyaca', 'cauca'],               // 1863 Rionegro
        ['cundinamarca', 'bogota'],                                  // 1886 Constitución
        ['choco', 'antioquia'],                                      // 1903 Panamá
        ['tolima', 'huila', 'valle_cauca', 'caldas'],                // La Violencia
        ['caqueta', 'meta', 'huila', 'arauca'],                      // 1964 guerrillas
        ['cundinamarca', 'bogota'],                                  // 1991 Constitución
        ['bogota', 'cundinamarca', 'meta', 'caqueta']                // 2016 Acuerdo de Paz
    ];

    /* Retos de cierre de período: refuerzan lo recién leído sin interrumpir.
       `correcta` es el índice de la opción válida. */
    var RETOS = [
        {
            pregunta: '¿Qué cambio permitió que las comunidades dejaran de moverse y formaran asentamientos permanentes?',
            opciones: ['El desarrollo de la agricultura', 'La llegada de los españoles', 'La fundación de Bogotá', 'El uso del hierro'],
            correcta: 0,
            explicacion: 'Hacia el 5000 a.C. se domesticaron la papa, el maíz y la quinua. Cultivar el propio alimento hizo posible quedarse en un mismo lugar.'
        },
        {
            pregunta: '¿Cuál fue la primera ciudad permanente fundada en territorio colombiano?',
            opciones: ['Cartagena', 'Bogotá', 'Santa Marta', 'Popayán'],
            correcta: 2,
            explicacion: 'Rodrigo de Bastidas fundó Santa Marta en 1525, trece años antes que Bogotá.'
        },
        {
            pregunta: 'La Batalla de Boyacá (1819) fue decisiva porque…',
            opciones: ['Terminó la Gran Colombia', 'Aseguró la independencia de la Nueva Granada', 'Fundó la capital', 'Separó a Panamá'],
            correcta: 1,
            explicacion: 'El triunfo del 7 de agosto de 1819 abrió el camino a Bogotá y selló la independencia del territorio.'
        },
        {
            pregunta: '¿Qué ocurrió con la Gran Colombia en 1831?',
            opciones: ['Se amplió hacia el sur', 'Cambió de capital', 'Se disolvió', 'Firmó la paz con España'],
            correcta: 2,
            explicacion: 'Las tensiones regionales llevaron a su disolución y a la formación de la República de la Nueva Granada.'
        },
        {
            pregunta: '¿Qué hecho de 1991 transformó el marco institucional del país?',
            opciones: ['La separación de Panamá', 'Una nueva Constitución', 'El Acuerdo de Paz', 'La Constitución de Rionegro'],
            correcta: 1,
            explicacion: 'La Constitución de 1991 reconoció a Colombia como un país pluriétnico y multicultural, y amplió los derechos fundamentales.'
        }
    ];

    /* Glosario: términos que un estudiante puede no conocer. */
    var GLOSARIO = {
        'virreinato': 'División territorial del imperio español gobernada por un virrey, representante directo del rey.',
        'cacicazgo': 'Forma de organización social indígena dirigida por un cacique, con autoridad sobre un territorio.',
        'orfebrería': 'Arte de trabajar metales preciosos como el oro. Los Quimbayas y Muiscas destacaron en ella.',
        'altiplano': 'Llanura extensa situada a gran altura. El cundiboyacense fue el corazón del territorio muisca.',
        'confederación': 'Unión de territorios que conservan parte de su autonomía bajo una autoridad común.',
        'centralista': 'Sistema en el que el poder se concentra en un gobierno nacional, frente al federalismo.'
    };

    /* ----------------------------------------------------------------------
       Estado
       ---------------------------------------------------------------------- */

    var periodos = [];
    var eventosPlanos = [];   // los 19 eventos con su índice global y su período
    var periodoActual = 0;
    var eventoActual = -1;
    var vistos = cargarProgreso();
    var ultimoFoco = null;

    /* ----------------------------------------------------------------------
       Utilidades
       ---------------------------------------------------------------------- */

    function $(sel, raiz) { return (raiz || document).querySelector(sel); }
    function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }

    /** localStorage puede fallar (modo privado, cuota): nunca debe romper el módulo. */
    function cargarProgreso() {
        try {
            var crudo = window.localStorage.getItem(CLAVE_PROGRESO);
            var datos = crudo ? JSON.parse(crudo) : null;
            return (datos && Object.prototype.toString.call(datos.vistos) === '[object Array]') ? datos.vistos : [];
        } catch (e) {
            return [];
        }
    }

    function guardarProgreso() {
        try {
            window.localStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ vistos: vistos }));
        } catch (e) {
            /* Sin memoria persistente el recorrido sigue funcionando. */
        }
    }

    function marcarVisto(indice) {
        if (vistos.indexOf(indice) === -1) {
            vistos.push(indice);
            guardarProgreso();
            pintarProgreso();
            pintarRiel();
            pintarEventos();
        }
    }

    /** Enlaza los términos del glosario dentro de un bloque de HTML ya confiable. */
    function enlazarGlosario(contenedor) {
        var terminos = Object.keys(GLOSARIO);
        $$('p', contenedor).forEach(function (p) {
            terminos.forEach(function (termino) {
                // Solo la primera aparición de cada término, y nunca dentro de otro botón.
                if (p.querySelector('.mt-termino[data-termino="' + termino + '"]')) { return; }
                var re = new RegExp('(^|[\\s(,.;])(' + termino + ')([\\s),.;:]|$)', 'i');
                recorrerTexto(p, re, termino);
            });
        });
    }

    /** Sustituye texto por un botón de glosario sin tocar el HTML existente. */
    function recorrerTexto(nodo, re, termino) {
        for (var i = 0; i < nodo.childNodes.length; i++) {
            var hijo = nodo.childNodes[i];
            if (hijo.nodeType === 3) {
                var m = re.exec(hijo.nodeValue);
                if (m) {
                    var antes = hijo.nodeValue.slice(0, m.index + m[1].length);
                    var palabra = m[2];
                    var despues = hijo.nodeValue.slice(m.index + m[1].length + palabra.length);
                    var boton = document.createElement('button');
                    boton.type = 'button';
                    boton.className = 'mt-termino';
                    boton.dataset.termino = termino;
                    boton.textContent = palabra;
                    boton.setAttribute('aria-label', palabra + ': ver definición');
                    var frag = document.createDocumentFragment();
                    frag.appendChild(document.createTextNode(antes));
                    frag.appendChild(boton);
                    frag.appendChild(document.createTextNode(despues));
                    nodo.replaceChild(frag, hijo);
                    return true;
                }
            } else if (hijo.nodeType === 1 && hijo.className !== 'mt-termino') {
                if (recorrerTexto(hijo, re, termino)) { return true; }
            }
        }
        return false;
    }

    /* ----------------------------------------------------------------------
       Carga
       ---------------------------------------------------------------------- */

    function iniciar() {
        Promise.all([
            fetch(RUTA_DATOS).then(function (r) {
                if (!r.ok) { throw new Error('No se pudo leer ' + RUTA_DATOS); }
                return r.json();
            }),
            // El mapa es un adorno informativo: si falla, el módulo sigue con el texto.
            fetch(RUTA_MAPA).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; })
        ]).then(function (res) {
            periodos = res[0] || [];
            aplanarEventos();
            montarMapa(res[1]);
            pintarRiel();
            irAPeriodo(0, true);
            pintarProgreso();
            conectarEventosGlobales();
            var cargando = $('#mt-cargando');
            if (cargando) { cargando.remove(); }
        }).catch(function (err) {
            mostrarError(err);
        });
    }

    function aplanarEventos() {
        var indice = 0;
        periodos.forEach(function (p, ip) {
            (p.eventos || []).forEach(function (e) {
                eventosPlanos.push({ datos: e, periodo: ip, indice: indice });
                indice++;
            });
        });
    }

    function mostrarError(err) {
        var cont = $('#mt-panel');
        if (!cont) { return; }
        cont.innerHTML = '<div class="mt-periodo-cabecera">' +
            '<h2 class="mt-periodo-nombre">No se pudo cargar la línea de tiempo</h2>' +
            '<p class="mt-periodo-rango">Vuelve a cargar la página para intentarlo de nuevo.</p></div>';
        if (window.console && console.error) { console.error(err); }
    }

    /* ----------------------------------------------------------------------
       Mapa
       ---------------------------------------------------------------------- */

    function montarMapa(svgTexto) {
        var caja = $('#mt-mapa');
        if (!caja || !svgTexto) { return; }

        // La <image> del SVG apunta a `maps/colombia.webp` con ruta relativa, que desde /lineaTiempo/ no resuelve y
        // daba un 404. Se quita del TEXTO antes de insertarlo: si se quitara del DOM, el navegador ya habría
        // lanzado la petición.
        var limpio = svgTexto.replace(/<image\b[^>]*>(?:<\/image>)?/gi, '');

        caja.innerHTML = limpio;
        var svg = caja.querySelector('svg');
        if (!svg) { return; }

        // El mapa duplica en imagen lo que el texto ya dice: para lectores de
        // pantalla es decorativo.
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.removeAttribute('width');
        svg.removeAttribute('height');
    }

    function resaltarTerritorios(indiceEvento) {
        var svg = $('#mt-mapa svg');
        if (!svg) { return; }

        $$('path.mt-destacado', svg).forEach(function (p) { p.classList.remove('mt-destacado'); });

        var ids = TERRITORIOS[indiceEvento] || [];
        ids.forEach(function (id) {
            var path = svg.querySelector('#' + id);
            if (path) { path.classList.add('mt-destacado'); }
        });
    }

    /* ----------------------------------------------------------------------
       Riel de períodos
       ---------------------------------------------------------------------- */

    function pintarRiel() {
        var pista = $('#mt-riel-pista');
        if (!pista) { return; }

        pista.innerHTML = '';
        periodos.forEach(function (p, i) {
            var boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'mt-hito';
            boton.dataset.periodo = String(i);
            if (i === periodoActual) { boton.setAttribute('aria-current', 'step'); }

            var rango = document.createElement('span');
            rango.className = 'mt-hito-rango';
            rango.textContent = p.rango_fecha || '';

            var nombre = document.createElement('span');
            nombre.className = 'mt-hito-nombre';
            nombre.textContent = (p.periodo || '').trim();

            var puntos = document.createElement('span');
            puntos.className = 'mt-hito-puntos';
            puntos.setAttribute('aria-hidden', 'true');
            eventosDe(i).forEach(function (ev) {
                var punto = document.createElement('span');
                punto.className = 'mt-hito-punto' + (vistos.indexOf(ev.indice) !== -1 ? ' visto' : '');
                puntos.appendChild(punto);
            });

            boton.appendChild(rango);
            boton.appendChild(nombre);
            boton.appendChild(puntos);

            var total = eventosDe(i).length;
            var hechos = eventosDe(i).filter(function (ev) { return vistos.indexOf(ev.indice) !== -1; }).length;
            boton.setAttribute('aria-label', (p.periodo || '') + ', ' + (p.rango_fecha || '') +
                '. ' + hechos + ' de ' + total + ' hitos descubiertos.');

            boton.addEventListener('click', function () { irAPeriodo(i); });
            pista.appendChild(boton);
        });
    }

    function eventosDe(indicePeriodo) {
        return eventosPlanos.filter(function (e) { return e.periodo === indicePeriodo; });
    }

    /* ----------------------------------------------------------------------
       Período y lista de eventos
       ---------------------------------------------------------------------- */

    function irAPeriodo(indice, inicial) {
        if (indice < 0 || indice >= periodos.length) { return; }
        periodoActual = indice;

        var escena = $('.mt');
        if (escena) { escena.dataset.periodo = String(indice); }

        $$('#mt-riel-pista .mt-hito').forEach(function (b, i) {
            if (i === indice) { b.setAttribute('aria-current', 'step'); }
            else { b.removeAttribute('aria-current'); }
        });

        pintarEventos();

        if (!inicial) {
            var activo = $('#mt-riel-pista .mt-hito[aria-current="step"]');
            if (activo && activo.scrollIntoView) {
                activo.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        }
    }

    function pintarEventos() {
        var panel = $('#mt-panel');
        if (!panel) { return; }

        var p = periodos[periodoActual];
        if (!p) { return; }

        panel.innerHTML = '';

        var cab = document.createElement('div');
        cab.className = 'mt-periodo-cabecera';
        var h2 = document.createElement('h2');
        h2.className = 'mt-periodo-nombre';
        h2.textContent = (p.periodo || '').trim();
        var rango = document.createElement('p');
        rango.className = 'mt-periodo-rango';
        rango.textContent = p.rango_fecha || '';
        cab.appendChild(h2);
        cab.appendChild(rango);
        panel.appendChild(cab);

        var lista = document.createElement('ul');
        lista.className = 'mt-eventos';

        eventosDe(periodoActual).forEach(function (ev) {
            var li = document.createElement('li');
            var boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'mt-evento';
            boton.dataset.indice = String(ev.indice);
            if (ev.indice === eventoActual) { boton.setAttribute('aria-current', 'true'); }

            // Sin `src` no se crea la etiqueta: un src="" hace que el navegador vuelva a pedir la propia página.
            var img = document.createElement(ev.datos.imagen ? 'img' : 'span');
            img.className = 'mt-evento-miniatura';
            if (ev.datos.imagen) {
                img.src = ev.datos.imagen;
                img.alt = '';       // decorativa: el título ya describe el hecho
                img.loading = 'lazy';
                img.addEventListener('error', function () { img.style.visibility = 'hidden'; });
            }

            var texto = document.createElement('span');
            var fecha = document.createElement('span');
            fecha.className = 'mt-evento-fecha';
            fecha.textContent = ev.datos.fecha || '';
            var titulo = document.createElement('span');
            titulo.className = 'mt-evento-titulo';
            titulo.textContent = (ev.datos.titulo || '').trim();

            if (vistos.indexOf(ev.indice) !== -1) {
                var marca = document.createElement('span');
                marca.className = 'mt-evento-visto';
                marca.textContent = '✓';
                marca.setAttribute('aria-label', '(ya descubierto)');
                titulo.appendChild(marca);
            }

            texto.appendChild(fecha);
            texto.appendChild(titulo);
            boton.appendChild(img);
            boton.appendChild(texto);

            boton.addEventListener('click', function () { abrirFicha(ev.indice, boton); });
            li.appendChild(boton);
            lista.appendChild(li);
        });

        panel.appendChild(lista);

        // Reto de cierre del período.
        if (RETOS[periodoActual]) {
            var intro = document.createElement('div');
            intro.className = 'mt-reto-intro';
            var icono = document.createElement('span');
            icono.setAttribute('aria-hidden', 'true');
            icono.textContent = '🎯';
            var txt = document.createElement('p');
            txt.textContent = 'Pon a prueba lo que descubriste en este período.';
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mt-boton mt-boton--sol';
            btn.textContent = 'Resolver el reto';
            btn.addEventListener('click', function () { abrirReto(periodoActual, btn); });
            intro.appendChild(icono);
            intro.appendChild(txt);
            intro.appendChild(btn);
            panel.appendChild(intro);
        }
    }

    /* ----------------------------------------------------------------------
       Ficha de evento
       ---------------------------------------------------------------------- */

    function abrirFicha(indice, origen) {
        var ev = eventosPlanos[indice];
        if (!ev) { return; }

        eventoActual = indice;
        ultimoFoco = origen || document.activeElement;

        var ficha = $('#mt-ficha');
        var caja = $('#mt-ficha-cuerpo');
        if (!ficha || !caja) { return; }

        caja.innerHTML = '';

        if (ev.datos.imagen) {
            var img = document.createElement('img');
            img.className = 'mt-ficha-imagen';
            img.src = ev.datos.imagen;
            img.alt = '';
            img.addEventListener('error', function () { img.remove(); });
            caja.appendChild(img);
        }

        var cuerpo = document.createElement('div');
        cuerpo.className = 'mt-ficha-cuerpo';

        var fecha = document.createElement('span');
        fecha.className = 'mt-ficha-fecha';
        fecha.textContent = ev.datos.fecha || '';

        var titulo = document.createElement('h2');
        titulo.className = 'mt-ficha-titulo';
        titulo.id = 'mt-ficha-titulo';
        titulo.textContent = (ev.datos.titulo || '').trim();

        var texto = document.createElement('div');
        texto.className = 'mt-ficha-texto';
        // El HTML procede de `eventos.json`, un archivo del propio proyecto.
        texto.innerHTML = ev.datos.descripcion || '';
        enlazarGlosario(texto);

        cuerpo.appendChild(fecha);
        cuerpo.appendChild(titulo);
        cuerpo.appendChild(texto);

        if (ev.datos.fuente) {
            var fuente = document.createElement('p');
            fuente.className = 'mt-ficha-fuente';
            var ic = document.createElement('span');
            ic.setAttribute('aria-hidden', 'true');
            ic.textContent = '📚';
            var ft = document.createElement('span');
            ft.textContent = 'Fuente: ' + ev.datos.fuente;
            fuente.appendChild(ic);
            fuente.appendChild(ft);
            cuerpo.appendChild(fuente);
        }

        // Navegación entre eventos sin cerrar la ficha.
        var pies = document.createElement('div');
        pies.className = 'mt-ficha-pies';

        var anterior = document.createElement('button');
        anterior.type = 'button';
        anterior.className = 'mt-boton';
        anterior.textContent = '← Anterior';
        anterior.disabled = indice === 0;
        anterior.addEventListener('click', function () { abrirFicha(indice - 1, origen); });

        var siguiente = document.createElement('button');
        siguiente.type = 'button';
        siguiente.className = 'mt-boton';
        siguiente.textContent = 'Siguiente →';
        siguiente.disabled = indice === eventosPlanos.length - 1;
        siguiente.addEventListener('click', function () { abrirFicha(indice + 1, origen); });

        pies.appendChild(anterior);
        pies.appendChild(siguiente);
        cuerpo.appendChild(pies);
        caja.appendChild(cuerpo);

        ficha.classList.add('abierta');
        ficha.setAttribute('aria-hidden', 'false');
        ficha.removeAttribute('inert');
        document.body.style.overflow = 'hidden';

        // Si el evento pertenece a otro período, se sincroniza la escena.
        if (ev.periodo !== periodoActual) { irAPeriodo(ev.periodo); }
        resaltarTerritorios(indice);
        marcarVisto(indice);

        var cerrar = $('#mt-ficha-cerrar');
        if (cerrar) { cerrar.focus(); }
    }

    function cerrarFicha() {
        var ficha = $('#mt-ficha');
        if (!ficha) { return; }
        ficha.classList.remove('abierta');
        ficha.setAttribute('aria-hidden', 'true');
        /* Ver nota en ViajaPED/viaje.js: evita que el contenido ya cerrado siga siendo
           alcanzable con el teclado. */
        ficha.setAttribute('inert', '');
        document.body.style.overflow = '';
        if (ultimoFoco && ultimoFoco.focus) { ultimoFoco.focus(); }
    }

    /* ----------------------------------------------------------------------
       Reto de período
       ---------------------------------------------------------------------- */

    function abrirReto(indicePeriodo, origen) {
        var reto = RETOS[indicePeriodo];
        if (!reto) { return; }

        ultimoFoco = origen || document.activeElement;

        var ficha = $('#mt-ficha');
        var caja = $('#mt-ficha-cuerpo');
        if (!ficha || !caja) { return; }

        caja.innerHTML = '';
        var cuerpo = document.createElement('div');
        cuerpo.className = 'mt-ficha-cuerpo';

        var h2 = document.createElement('h2');
        h2.className = 'mt-pregunta';
        h2.id = 'mt-ficha-titulo';
        h2.textContent = reto.pregunta;
        cuerpo.appendChild(h2);

        var lista = document.createElement('ul');
        lista.className = 'mt-opciones';

        var respondido = false;

        reto.opciones.forEach(function (texto, i) {
            var li = document.createElement('li');
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mt-opcion';
            btn.textContent = texto;

            btn.addEventListener('click', function () {
                if (respondido) { return; }
                respondido = true;

                var botones = $$('.mt-opcion', lista);
                botones.forEach(function (b) { b.disabled = true; });

                // El resultado se comunica con icono + texto, no solo con color.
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
                resp.className = 'mt-respuesta';
                resp.setAttribute('role', 'status');
                resp.textContent = (i === reto.correcta ? '¡Correcto! ' : 'La respuesta correcta era la marcada. ') + reto.explicacion;
                cuerpo.appendChild(resp);
            });

            li.appendChild(btn);
            lista.appendChild(li);
        });

        cuerpo.appendChild(lista);
        caja.appendChild(cuerpo);

        ficha.classList.add('abierta');
        ficha.setAttribute('aria-hidden', 'false');
        ficha.removeAttribute('inert');
        document.body.style.overflow = 'hidden';

        var cerrar = $('#mt-ficha-cerrar');
        if (cerrar) { cerrar.focus(); }
    }

    /* ----------------------------------------------------------------------
       Progreso
       ---------------------------------------------------------------------- */

    function pintarProgreso() {
        var total = eventosPlanos.length || 1;
        var hechos = vistos.length;
        var pct = Math.round((hechos / total) * 100);

        var relleno = $('#mt-progreso-relleno');
        var texto = $('#mt-progreso-texto');
        var barra = $('#mt-progreso-barra');

        if (relleno) { relleno.style.width = pct + '%'; }
        if (texto) { texto.textContent = hechos + ' / ' + total; }
        if (barra) {
            barra.setAttribute('aria-valuenow', String(hechos));
            barra.setAttribute('aria-valuemax', String(total));
            barra.setAttribute('aria-valuetext', hechos + ' de ' + total + ' hitos descubiertos');
        }
    }

    /* ----------------------------------------------------------------------
       Glosario emergente
       ---------------------------------------------------------------------- */

    var globo = null;

    function mostrarGlobo(boton) {
        ocultarGlobo();
        var termino = boton.dataset.termino;
        var def = GLOSARIO[termino];
        if (!def) { return; }

        globo = document.createElement('div');
        globo.className = 'mt-globo';
        globo.setAttribute('role', 'tooltip');
        globo.textContent = def;
        document.body.appendChild(globo);

        var r = boton.getBoundingClientRect();
        var alto = globo.offsetHeight;
        var ancho = globo.offsetWidth;
        var top = window.scrollY + r.top - alto - 10;
        if (top < window.scrollY) { top = window.scrollY + r.bottom + 10; }
        var left = window.scrollX + r.left + (r.width / 2) - (ancho / 2);
        left = Math.max(8, Math.min(left, window.innerWidth - ancho - 8));

        globo.style.top = top + 'px';
        globo.style.left = left + 'px';
    }

    function ocultarGlobo() {
        if (globo && globo.parentNode) { globo.parentNode.removeChild(globo); }
        globo = null;
    }

    /* ----------------------------------------------------------------------
       Eventos globales
       ---------------------------------------------------------------------- */

    function conectarEventosGlobales() {
        var cerrar = $('#mt-ficha-cerrar');
        if (cerrar) { cerrar.addEventListener('click', cerrarFicha); }

        var ficha = $('#mt-ficha');
        if (ficha) {
            ficha.addEventListener('click', function (e) {
                if (e.target === ficha) { cerrarFicha(); }
            });
        }

        document.addEventListener('keydown', function (e) {
            var abierta = ficha && ficha.classList.contains('abierta');

            if (e.key === 'Escape') {
                if (globo) { ocultarGlobo(); return; }
                if (abierta) { cerrarFicha(); }
                return;
            }

            // Flechas: recorrer eventos cuando la ficha está abierta.
            if (abierta && eventoActual >= 0) {
                if (e.key === 'ArrowRight' && eventoActual < eventosPlanos.length - 1) {
                    e.preventDefault();
                    abrirFicha(eventoActual + 1, ultimoFoco);
                } else if (e.key === 'ArrowLeft' && eventoActual > 0) {
                    e.preventDefault();
                    abrirFicha(eventoActual - 1, ultimoFoco);
                }
            }
        });

        // Glosario: hover y foco.
        document.addEventListener('mouseover', function (e) {
            if (e.target.classList && e.target.classList.contains('mt-termino')) { mostrarGlobo(e.target); }
        });
        document.addEventListener('mouseout', function (e) {
            if (e.target.classList && e.target.classList.contains('mt-termino')) { ocultarGlobo(); }
        });
        document.addEventListener('focusin', function (e) {
            if (e.target.classList && e.target.classList.contains('mt-termino')) { mostrarGlobo(e.target); }
        });
        document.addEventListener('focusout', function (e) {
            if (e.target.classList && e.target.classList.contains('mt-termino')) { ocultarGlobo(); }
        });
        window.addEventListener('scroll', ocultarGlobo, { passive: true });
    }

    /* ---------------------------------------------------------------------- */

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
