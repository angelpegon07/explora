/**
 * verMas.js
 * =============================================================================
 * Ficha («Ver más») de un departamento: pide la ficha a la API Laravel y la pinta
 * en el modal #modal_sitios.
 *
 * Depende de jQuery, SweetAlert2 y js/explora-api.js (ExploraApi), cargado antes.
 *
 * SEGURIDAD: el contenido de las fichas (descripciones, historia, fauna, flora,
 * festividades, sitios, personajes, etc.) es HTML EDITORIAL administrado por el
 * equipo de contenidos y puede incluir etiquetas de formato, por eso se inserta
 * con .html(). En cambio, los `id` y `href` que se construyen con ids del
 * servidor pasan por idSeguro(), que solo admite enteros positivos, para que un
 * valor inesperado no pueda inyectar atributos.
 * =============================================================================
 */

/**
 * Convierte un id del servidor en un entero positivo seguro para usar en
 * atributos HTML (id/href).
 * @param {*} valor Id recibido de la API.
 * @returns {number} Entero positivo, o 0 si el valor no es válido.
 */
function idSeguro(valor) {
    var n = parseInt(valor, 10);
    return n > 0 ? n : 0;
}

/**
 * Categoría del lugar en los JSON de Mapplic (`category`) -> pestaña de la ficha y, si el elemento tiene
 * sub-pestañas, selector de su lista. La pestaña se localiza por su texto (no por su posición) para no
 * depender del orden del menú. Las categorías ausentes de este mapa (departamentos «hidden», etc.) no
 * cambian la pestaña: queda Descripción.
 */
var PESTANA_POR_CATEGORIA = {
    festividades:        { pestana: 'Festividades', lista: '#navFestividades' },
    sitios_interes:      { pestana: 'Sitios',       lista: '#navSitios' },
    etnias:              { pestana: 'Etnografía',   lista: '#navEtnias' },
    fauna:               { pestana: 'Fauna y flora', lista: '#navFauna' },
    flora:               { pestana: 'Fauna y flora', lista: '#navFlora' },
    personajes_celebres: { pestana: 'Personajes',   lista: '#navPersonajes' },
    gastronomia:         { pestana: 'Gastronomía' },
    economia:            { pestana: 'Economía' },
    'música y danza':    { pestana: 'Cultura' },
    artesanias:          { pestana: 'Cultura' }
};

/**
 * Normaliza un texto para compararlo: minúsculas, sin tildes y con cualquier signo/espacio colapsado.
 * @param {string} texto
 * @returns {string}
 */
function normalizarTexto(texto) {
    return String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Alias título del lugar (JSON de Mapplic) -> nombre del elemento en la ficha, para los pocos casos en que el
 * nombre de la ficha trae una errata. Claves y valores YA normalizados con normalizarTexto().
 *
 * PARCHE TEMPORAL: la errata «Mentro de Medellín» está en la BD, tabla `departamento_sitios_list`, columna
 * `nombre` (departamento 2, Antioquia). Cuando se corrija allí, BORRAR esta entrada (y el mapa si queda vacío).
 */
var ALIAS_ELEMENTO_FICHA = {
    'metro de medellin': 'mentro de medellin'
};

/**
 * Deja activa en la ficha la pestaña de la categoría del lugar y, si existe, el elemento concreto.
 *
 * El id del lugar en Mapplic (p. ej. "semana_santa_pamplona") no tiene relación con los ids numéricos de la ficha;
 * la única correspondencia fiable es el TÍTULO (el JSON de Mapplic y la ficha comparten el nombre, que aquí se
 * compara sin tildes ni mayúsculas dentro del departamento ya cargado). Si no hay coincidencia (unos pocos lugares
 * con nombre distinto) se queda en la pestaña de la categoría. Reutiliza el mecanismo de mapa-comun.js: el clic en el
 * `a.list-group-item` correspondiente; las sub-pestañas usan la API de Bootstrap 4 (`.tab('show')`).
 *
 * @param {string} categoria Categoría del lugar (`category` del JSON de Mapplic).
 * @param {string} lugar     Título del lugar.
 * @returns {jQuery|null} Enlace de la sub-pestaña activada, o null si solo se activó la pestaña (o ninguna).
 */
function activarPestanaFicha(categoria, lugar) {
    // Siempre se parte de Descripción: el modal se reutiliza y, si no, recordaría la pestaña de la apertura anterior.
    $('div.bhoechie-tab-menu > div.list-group > a').first().trigger('click');

    var destino = PESTANA_POR_CATEGORIA[categoria];
    if (!destino) return null;   // departamento u otra categoría sin pestaña: se queda en Descripción

    var objetivo = normalizarTexto(destino.pestana);
    var $menu = $('div.bhoechie-tab-menu > div.list-group > a').filter(function () {
        return normalizarTexto($(this).text()) === objetivo;
    }).first();
    if (!$menu.length) return null;
    $menu.trigger('click');   // enlazarControlesMapa() activa el menú y su contenido

    if (!destino.lista || !lugar) return null;
    var buscado = normalizarTexto(lugar);
    var $enlaces = $(destino.lista + ' a.nav-link');
    var porNombre = function (nombre) {
        return $enlaces.filter(function () {
            return normalizarTexto($(this).text()) === nombre;
        }).first();
    };
    var $enlace = porNombre(buscado);
    // Sin coincidencia directa se prueba el alias (ver ALIAS_ELEMENTO_FICHA).
    if (!$enlace.length && ALIAS_ELEMENTO_FICHA[buscado]) $enlace = porNombre(ALIAS_ELEMENTO_FICHA[buscado]);
    if (!$enlace.length) return null;
    $enlace.tab('show');
    return $enlace;
}

/**
 * Abre la ficha del departamento indicado en el atributo `id-departamento`
 * del elemento. Muestra un diálogo de carga que se cierra SIEMPRE (éxito o fallo).
 * @param {HTMLElement} element Elemento con el atributo `id-departamento`.
 * @returns {void}
 */
function verMas(element){
    var id_departamento = $(element).attr("id-departamento");
    // Lugar de origen (solo lo informa la tarjeta de Mapplic; el botón creado a mano no lo lleva y abre Descripción).
    var destino = {
        categoria: $(element).attr("data-categoria") || '',
        lugar: $(element).attr("data-lugar") || ''
    };

    // Solo se aceptan enteros positivos: el id viaja en la ruta de la API.
    if (!/^[1-9][0-9]*$/.test(String(id_departamento))) {
        Swal.fire({
            icon: 'warning',
            title: 'Departamento no válido',
            text: 'No se pudo identificar el departamento seleccionado.'
        });
        return;
    }

    Swal.fire({
        position: "center",
        title: "Consultando información",
        text: "Por favor espere mientras se carga la información del departamento",
        allowOutsideClick: false,
        showConfirmButton: false,
        willOpen: () => {
            Swal.showLoading();
        }
    });

    ExploraApi.peticion('GET', 'departamentos/' + encodeURIComponent(id_departamento) + '/ficha')
        .done(function (data) {
            Swal.close();
            mostrarDescripcion(data);
            var $elemento = activarPestanaFicha(destino.categoria, destino.lugar);
            if ($elemento && $elemento.length) {
                // Con el modal ya visible (antes no hay medidas) se acerca el elemento activo: Fauna/Flora y listas largas desplazan.
                $('#modal_sitios').one('shown.bs.modal', function () {
                    var panel = $($elemento.attr('href'))[0];
                    // 1) Vertical: primero el panel (puede mover el scroll del modal en ambos ejes, por eso inline:'nearest').
                    if (panel && panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    // 2) Horizontal: DESPUÉS se centra la píldora activa en su fila con un cálculo explícito. scrollIntoView
                    //    en la propia píldora no bastaba (con scroll-snap y el modal animado la dejaba bajo el degradado).
                    var fila = $elemento.closest('ul.nav')[0];
                    if (fila) {
                        var rf = fila.getBoundingClientRect();
                        var rp = $elemento[0].getBoundingClientRect();
                        var destinoScroll = fila.scrollLeft + (rp.left + rp.width / 2) - (rf.left + rf.width / 2);
                        // Acotado al recorrido real de la fila; sin animación si el usuario pide menos movimiento.
                        var reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                        fila.scrollTo({
                            left: Math.max(0, Math.min(destinoScroll, fila.scrollWidth - fila.clientWidth)),
                            behavior: reducido ? 'auto' : 'smooth'
                        });
                    }
                });
            }
            $('#modal_sitios').modal('show');
        })
        .fail(function (xhr) {
            // Sin esto el diálogo de carga (allowOutsideClick:false) bloquearía la pantalla.
            Swal.fire({
                icon: 'error',
                title: 'Oops...',
                text: 'No se pudo cargar la información del departamento. ' + ExploraApi.mensajeError(xhr)
            });
        });
}

/**
 * Rellena el modal de la ficha con los datos de la API (HTML editorial: ver
 * nota de seguridad de la cabecera) y deja activa la primera pestaña.
 * @param {Object} data Ficha completa del departamento.
 * @returns {void}
 */
function mostrarDescripcion(data){
    $('#descCapital').html(data.nombreDepartamento.capital);
    $('#contenidoDepartameto').html(data.descripcion.contenido);
    $('#descPoblacion').html(data.descripcion.poblacion);
    $('#descClima').html(data.descripcion.clima);
    $('#descTemperatura').html(data.descripcion.temperatura);
    $('#descExtension').html(data.descripcion.extension);

    $('#bandera').html(data.descripcion.bandera);
    $('#escudo').html(data.descripcion.escudo);

    $('#nombreDepartamento').text('Departamento de ' + data.nombreDepartamento.nombre);

    // Cargar historia
    $('#desHistoria').html(data.historia.historia);

    //carga geografia
    if (data.geografia.ubicacion) {
        $('#desUbicacion').html(data.geografia.ubicacion);
        $('#contUbi').show();
    } else {
        $('#contUbi').hide();
    }

    if (data.geografia.coordenadas) {
        $('#desCoordenadas').html(data.geografia.coordenadas);
        $('#contCoord').show();
    } else {
        $('#contCoord').hide();
    }

    if (data.geografia.limites) {
        $('#desLimites').html(data.geografia.limites);
        $('#contLimi').show();
    } else {
        $('#contLimi').hide();
    }

    if (data.geografia.relieve) {
        $('#desRelieve').html(data.geografia.relieve);
        $('#contReli').show();
    } else {
        $('#contReli').hide();
    }

    //carga hidrografica
    $('#desHidrografia').html(data.hidrografia.hidrografia);

    //carga clima
    $('#desClima').html(data.clima.clima);

    //carga demografia
    if (data.demografia.poblacion) {
        $('#desPoblacion').html(data.demografia.poblacion);
    }

    //cargar etnografia
    $('#desEtnografia').html(data.etnografia.contenido);

    let navEtnias = '';
    let active = 'active show';

    $.each(data.etnografia.lista, function(index, etnia) {
        navEtnias += `<li class="nav-item">
                        <a style="border: 2px solid #62aeff; font-size: 11pt;  height: 100%; display: flex; align-items: center; justify-content: center;" href="#etnia${idSeguro(etnia.id)}" data-toggle="pill" aria-selected="false"
                            class="nav-link rounded-0 ${active}">
                            <span class="d-none d-md-block">${etnia.nombre}</span>
                        </a>
                    </li>`;
        active = '';
    });

    active = 'active show';
    let contNavEtnias = '';

    $.each(data.etnografia.lista, function(index, etnia) {
        contNavEtnias += `<div class="tab-pane fade ${active}" id="etnia${idSeguro(etnia.id)}">
                            ${etnia.contenido}
                        </div>`;
        active = '';
    });

    $('#navEtnias').html(navEtnias);
    $('#contNavEtnias').html(contNavEtnias);

    //cargar fauna
    $('#desFauna').html(data.faunaFlora.fauna);
    
    let navFauna = '';
    let active_fauna = 'active show';
    
    $.each(data.faunaFlora.lista_fauna, function(index, fauna) {
        navFauna += `<li class="nav-item">
                        <a style="border: 2px solid #62aeff; font-size: 11pt;  height: 100%; display: flex; align-items: center; justify-content: center;" href="#fauna${idSeguro(fauna.id)}" data-toggle="tab" aria-expanded="false"
                            class="nav-link ${active_fauna}">
                            <span class="d-none d-md-block">${fauna.nombre}</span>
                        </a>
                    </li>`;
        active_fauna = '';
    });
    
    active_fauna = 'active show';
    let contNavFauna = '';
    
    $.each(data.faunaFlora.lista_fauna, function(index, fauna) {
        contNavFauna += `<div class="tab-pane fade ${active_fauna}" id="fauna${idSeguro(fauna.id)}">
                            ${fauna.contenido}
                        </div>`;
        active_fauna = '';
    });
    
    $('#navFauna').html(navFauna);
    $('#contNavFauna').html(contNavFauna);
    
    //cargar flora
    $('#desFlora').html(data.faunaFlora.flora);
    
    let navFlora = '';
    let active_flora = 'active show';
    
    $.each(data.faunaFlora.lista_flora, function(index, flora) {
        navFlora += `<li class="nav-item">
                        <a style="border: 2px solid #62aeff; font-size: 11pt; height: 100%; display: flex; align-items: center; justify-content: center;" href="#flora${idSeguro(flora.id)}" data-toggle="tab" aria-expanded="false"
                            class="nav-link ${active_flora}">
                            <span class="d-none d-md-block">${flora.nombre}</span>
                        </a>
                    </li>`;
        active_flora = '';
    });
    
    active_flora = 'active show';
    let contNavFlora = '';
    
    $.each(data.faunaFlora.lista_flora, function(index, flora) {
        contNavFlora += `<div class="tab-pane fade ${active_flora}" id="flora${idSeguro(flora.id)}">
                            ${flora.contenido}
                        </div>`;
        active_flora = '';
    });
    
    $('#navFlora').html(navFlora);
    $('#contNavFlora').html(contNavFlora);

    //cargar economia
    $('#desEconomia').html(data.economia.economia);

    //cargar cultura
    if (data.cultura.descripcion) {
        $('#desCultura').html(data.cultura.descripcion);
        $('#contCultura').show();
    } else {
        $('#contCultura').hide();
    }

    if (data.cultura.arte) {
        $('#desArte').html(data.cultura.arte);
        $('#contArte').show();
    } else {
        $('#contArte').hide();
    }

    if (data.cultura.danza) {
        $('#desDanza').html(data.cultura.danza);
        $('#contDanza').show();
    } else {
        $('#contDanza').hide();
    }

    if (data.cultura.musica) {
        $('#desMusica').html(data.cultura.musica);
        $('#contMusica').show();
    } else {
        $('#contMusica').hide();
    }

    //cargar gastronomia
    $('#desGastronomia').html(data.gastronomia.gastronomia);

    // Generación dinámica de pestañas y festividades
    let navFestividades = '';
    let active_festividades = 'active show';
    
    $.each(data.festividades, function(index, festividad) {
        navFestividades += `<li class="nav-item">
                        <a style="border: 2px solid #62aeff; font-size: 11pt; height: 100%; display: flex; align-items: center; justify-content: center;" href="#festividad${idSeguro(festividad.id)}" data-toggle="tab" aria-expanded="false"
                            class="nav-link ${active_festividades}">
                            <span class="d-none d-md-block">${festividad.nombre}</span>
                        </a>
                    </li>`;
        active_festividades = '';
    });
    
    active_festividades = 'active show';
    let contNavFestividades = '';
    
    $.each(data.festividades, function(index, festividad) {
        contNavFestividades += `<div class="tab-pane fade ${active_festividades}" id="festividad${idSeguro(festividad.id)}">
                            ${festividad.contenido}
                        </div>`;
        active_festividades = '';
    });
    
    $('#navFestividades').html(navFestividades);
    $('#contNavFestividades').html(contNavFestividades);

    // Generación dinámica de pestañas sitios de interes
    let navSitios = '';
    let active_sitios = 'active show';
    
    $.each(data.sitios, function(index, sitio) {
        navSitios += `<li class="nav-item">
                        <a style="border: 2px solid #62aeff; font-size: 11pt;  height: 100%; display: flex; align-items: center; justify-content: center;" href="#sitio${idSeguro(sitio.id)}" data-toggle="tab" aria-expanded="false"
                            class="nav-link ${active_sitios}">
                            <span class="d-none d-md-block">${sitio.nombre}</span>
                        </a>
                    </li>`;
        active_sitios = '';
    });
    
    active_sitios = 'active show';
    let contNavSitios = '';
    
    $.each(data.sitios, function(index, sitio) {
        contNavSitios += `<div class="tab-pane fade ${active_sitios}" id="sitio${idSeguro(sitio.id)}">
                            ${sitio.contenido}
                        </div>`;
        active_sitios = '';
    });
    
    $('#navSitios').html(navSitios);
    $('#contNavSitios').html(contNavSitios);

    // Generación dinámica de pestañas personajes
    let navPersonajes = '';
    let active_personajes = 'active show';
    
    $.each(data.personajes, function(index, personaje) {
        navPersonajes += `<li class="nav-item">
                        <a style="border: 2px solid #62aeff; font-size: 11pt;  height: 100%; display: flex; align-items: center; justify-content: center;" href="#persona${idSeguro(personaje.id)}" data-toggle="tab" aria-expanded="false"
                            class="nav-link ${active_personajes}">
                            <span class="d-none d-md-block">${personaje.nombre}</span>
                        </a>
                    </li>`;
        active_personajes = '';
    });
    
    active_personajes = 'active show';
    let contNavPersonajes = '';
    
    $.each(data.personajes, function(index, personaje) {
        contNavPersonajes += `<div class="tab-pane fade ${active_personajes}" id="persona${idSeguro(personaje.id)}">
                            ${personaje.contenido}
                        </div>`;
        active_personajes = '';
    });
    
    $('#navPersonajes').html(navPersonajes);
    $('#contNavPersonajes').html(contNavPersonajes);

    //cargar capital
    $('#desCapital').html(data.capital.capital);

    quitarActive();
    
    // Mostrar el contenido una vez que todo esté mapeado
    $('#modal-content-info').fadeIn();
}

/**
 * Quita la clase `active` de todos los elementos de las listas de pestañas de la ficha (`.list-group-item`),
 * para que al cambiar de sección solo quede marcada la elegida.
 * @returns {void}
 */
function quitarActive(){
    const listItems = document.querySelectorAll('.list-group-item');

    listItems.forEach(item => {
        item.classList.remove('active');
    });

    if (listItems.length > 0) {
        listItems[0].classList.add('active');
    }


    const listItems2 = document.querySelectorAll('.bhoechie-tab-content');

    listItems2.forEach(item => {
        item.classList.remove('active');
    });

    if (listItems2.length > 0) {
        listItems2[0].classList.add('active');
    }
}