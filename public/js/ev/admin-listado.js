/**
 * Listado del panel (departamentos, regiones y usuarios): búsqueda con retardo, filtros, orden por cabecera,
 * paginación, contador y estados vacío / cargando / error. Sin dependencias (JS nativo).
 *
 * Marcado que espera (lo genera resources/views/admin/partials/listado.blade.php):
 *   - Contenedor raíz (por omisión `#listado`) con:
 *       `#busqueda` (input), `select[data-filtro="<parámetro>"]` (filtros), `th[data-clave]` con `button[data-ordenar]`
 *       (cabeceras ordenables), `#listado-contador`, `[data-limpiar]`, `#trRegistros` (tbody) y `#pagination-links`.
 *
 * Contrato con el servidor (App\Support\Listado::respuesta): se envía POST JSON `{page, search, sort, dir, <filtros>}` y se
 * recibe `{<claveFilas>, links, total, desde, hasta, pagina, por_pagina, orden, direccion}`.
 *
 * Uso:
 *   var listado = EvListado.crear({ url: '…', claveFilas: 'departamentos' });
 *   listado.cargar();          // vuelve a pedir la página actual con la búsqueda, filtros y orden vigentes
 *   listado.cargar(1);         // primera página
 *   listado.cargar(1, 'amaz'); // primera página buscando «amaz» (firma heredada de las antiguas cargarLista*())
 */
(function (global) {
    'use strict';

    var TEXTOS_ORDEN = { asc: 'ascending', desc: 'descending' };

    /**
     * Crea y activa un listado.
     *
     * @param {Object} config
     * @param {string} config.url Endpoint POST del listado.
     * @param {string} config.claveFilas Clave del JSON donde llega el HTML de las filas (`departamentos`, `regiones`, `usuarios`).
     * @param {string} [config.idRaiz='listado'] Id del contenedor del listado (los eventos se delegan en él).
     * @param {string} [config.ordenInicial='nombre'] Clave de orden por omisión.
     * @param {string} [config.direccionInicial='asc'] Dirección por omisión.
     * @param {number} [config.retardo=300] Milisegundos de espera tras la última tecla de la búsqueda.
     * @param {function(Object):void} [config.alCargar] Se llama con la respuesta del servidor tras pintar cada página.
     * @returns {{cargar: function(number=, string=): Promise<void>, limpiar: function(): Promise<void>, estado: Object}}
     */
    function crear(config) {
        var cfg = Object.assign({
            idRaiz: 'listado',
            ordenInicial: 'nombre',
            direccionInicial: 'asc',
            retardo: 300,
            alCargar: null
        }, config);

        var raiz = document.getElementById(cfg.idRaiz);
        if (!raiz) {
            throw new Error('EvListado: no existe el contenedor #' + cfg.idRaiz);
        }

        var entrada = raiz.querySelector('#busqueda');
        var cuerpo = raiz.querySelector('#trRegistros');
        var paginacion = raiz.querySelector('#pagination-links');
        var contador = raiz.querySelector('#listado-contador');
        var botonLimpiar = raiz.querySelector('[data-limpiar]');
        var tabla = cuerpo ? cuerpo.closest('table') : null;
        var columnas = tabla ? tabla.querySelectorAll('thead th').length : 1;
        var filtros = Array.prototype.slice.call(raiz.querySelectorAll('select[data-filtro]'));

        var estado = {
            page: 1,
            search: '',
            sort: cfg.ordenInicial,
            dir: cfg.direccionInicial
        };
        var secuencia = 0; // descarta respuestas atrasadas si se lanzan varias peticiones seguidas
        var temporizador = null;

        /** Valores actuales de los filtros que no están en «Todos» (valor vacío). */
        function valoresFiltros() {
            var valores = {};
            filtros.forEach(function (select) {
                if (select.value !== '') {
                    valores[select.getAttribute('data-filtro')] = select.value;
                }
            });
            return valores;
        }

        /** true si hay búsqueda o algún filtro activo (se ofrece «Limpiar filtros» solo en ese caso). */
        function hayFiltros() {
            return estado.search !== '' || Object.keys(valoresFiltros()).length > 0;
        }

        /** Refleja el orden vigente en las cabeceras (`aria-sort`). */
        function pintarOrden() {
            if (!tabla) {
                return;
            }
            tabla.querySelectorAll('th[data-clave]').forEach(function (th) {
                var activa = th.getAttribute('data-clave') === estado.sort;
                th.setAttribute('aria-sort', activa ? TEXTOS_ORDEN[estado.dir] : 'none');
            });
        }

        /** Texto del contador y visibilidad de «Limpiar filtros». */
        function pintarContador(datos) {
            if (contador) {
                contador.textContent = datos.total > 0
                    ? 'Mostrando ' + datos.desde + '–' + datos.hasta + ' de ' + datos.total
                    : 'Sin resultados';
            }
            if (botonLimpiar) {
                botonLimpiar.hidden = !hayFiltros();
            }
        }

        /** Muestra un error visible dentro de la tabla, con botón para reintentar. */
        function pintarError() {
            if (cuerpo) {
                cuerpo.innerHTML = '<tr><td colspan="' + columnas + '" class="text-center ev-error" role="alert">'
                    + 'No se pudo cargar el listado. <button type="button" class="btn btn-xs btn-primary" data-reintentar>Reintentar</button>'
                    + '</td></tr>';
            }
            if (contador) {
                contador.textContent = 'Error al cargar';
            }
        }

        /** Pide al servidor la página descrita por `estado` y la pinta. */
        function pedir() {
            var mia = ++secuencia;
            var cuerpoPeticion = Object.assign({ page: estado.page, search: estado.search, sort: estado.sort, dir: estado.dir }, valoresFiltros());
            var token = document.querySelector('meta[name="csrf-token"]');

            if (tabla) {
                tabla.setAttribute('aria-busy', 'true');
            }

            return fetch(cfg.url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token ? token.getAttribute('content') : ''
                },
                credentials: 'same-origin',
                body: JSON.stringify(cuerpoPeticion)
            }).then(function (respuesta) {
                if (!respuesta.ok) {
                    throw new Error('HTTP ' + respuesta.status);
                }
                return respuesta.json();
            }).then(function (datos) {
                if (mia !== secuencia) {
                    return; // llegó otra petición más reciente
                }
                // Página fuera de rango (p. ej. tras borrar la última fila de la última página): vuelve a la última válida.
                if (datos.total > 0 && datos.desde === 0 && estado.page > 1) {
                    estado.page = Math.max(1, Math.ceil(datos.total / (datos.por_pagina || 10)));
                    return pedir();
                }
                pintar(datos);
            }).catch(function (error) {
                if (mia === secuencia) {
                    console.error('EvListado:', error);
                    pintarError();
                }
            }).then(function () {
                if (mia === secuencia && tabla) {
                    tabla.setAttribute('aria-busy', 'false');
                }
            });
        }

        /** Vuelca la respuesta del servidor en la página. */
        function pintar(datos) {
            estado.page = datos.pagina || estado.page;
            estado.sort = datos.orden || estado.sort;
            estado.dir = datos.direccion || estado.dir;

            cuerpo.innerHTML = datos[cfg.claveFilas] || '';
            if (paginacion) {
                paginacion.innerHTML = datos.links || '';
            }
            pintarOrden();
            pintarContador(datos);

            if (global.feather && typeof global.feather.replace === 'function') {
                global.feather.replace();
            }
            if (typeof global.loadNow === 'function') {
                global.loadNow(0); // oculta el cargador general de la plantilla
            }
            if (typeof cfg.alCargar === 'function') {
                cfg.alCargar(datos);
            }
        }

        /**
         * Carga una página. Sin argumentos recarga la actual conservando búsqueda, filtros y orden.
         *
         * @param {number} [pagina] Página a pedir (si se omite, la actual).
         * @param {string} [termino] Texto de búsqueda (si se omite, el vigente).
         * @returns {Promise<void>}
         */
        function cargar(pagina, termino) {
            if (termino !== undefined && termino !== null) {
                estado.search = String(termino);
                if (entrada && entrada.value !== estado.search) {
                    entrada.value = estado.search;
                }
            }
            if (pagina !== undefined && pagina !== null) {
                var numero = parseInt(pagina, 10);
                estado.page = numero >= 1 ? numero : 1;
            }
            return pedir();
        }

        /** Vacía la búsqueda y los filtros y vuelve a la primera página. */
        function limpiar() {
            estado.search = '';
            estado.page = 1;
            if (entrada) {
                entrada.value = '';
            }
            filtros.forEach(function (select) {
                select.value = '';
            });
            return pedir();
        }

        // Búsqueda: espera `retardo` ms tras la última tecla para no lanzar una consulta por pulsación.
        if (entrada) {
            entrada.addEventListener('input', function () {
                clearTimeout(temporizador);
                var texto = entrada.value;
                temporizador = setTimeout(function () {
                    estado.search = texto.trim();
                    estado.page = 1;
                    pedir();
                }, cfg.retardo);
            });
        }

        // Filtros: aplican al instante y vuelven a la primera página.
        filtros.forEach(function (select) {
            select.addEventListener('change', function () {
                estado.page = 1;
                pedir();
            });
        });

        // Orden, paginación, «Limpiar filtros» y «Reintentar» se delegan en el contenedor (sobreviven al repintado de filas).
        raiz.addEventListener('click', function (evento) {
            var destino = evento.target;
            if (!(destino instanceof Element)) {
                return;
            }

            var ordenar = destino.closest('[data-ordenar]');
            if (ordenar && raiz.contains(ordenar)) {
                var clave = ordenar.getAttribute('data-ordenar');
                estado.dir = (estado.sort === clave && estado.dir === 'asc') ? 'desc' : 'asc';
                estado.sort = clave;
                estado.page = 1;
                pedir();
                return;
            }

            var enlace = destino.closest('#pagination-links a');
            if (enlace && raiz.contains(enlace)) {
                evento.preventDefault();
                var pagina = parseInt(new URL(enlace.href, global.location.href).searchParams.get('page'), 10);
                if (pagina >= 1) {
                    estado.page = pagina;
                    pedir();
                }
                return;
            }

            if (destino.closest('[data-limpiar]')) {
                limpiar();
            } else if (destino.closest('[data-reintentar]')) {
                pedir();
            }
        });

        // Valores iniciales desde la dirección (?q=texto&estado=INCOMPLETO…): los usan los accesos del Inicio.
        // Solo se aceptan opciones que el <select> ya ofrece; cualquier otro valor se ignora.
        try {
            var parametros = new URL(global.location.href).searchParams;
            var inicial = (parametros.get('q') || '').trim().slice(0, 100);
            if (inicial !== '') {
                estado.search = inicial;
                if (entrada) {
                    entrada.value = inicial;
                }
            }
            filtros.forEach(function (select) {
                var valor = parametros.get(select.getAttribute('data-filtro'));
                if (valor && Array.prototype.some.call(select.options, function (o) { return o.value === valor; })) {
                    select.value = valor;
                }
            });
        } catch (error) {
            // Sin soporte de URLSearchParams: se arranca sin valores iniciales.
        }

        pintarOrden();
        pedir();

        return { cargar: cargar, limpiar: limpiar, estado: estado };
    }

    global.EvListado = { crear: crear };
})(window);
