/**
 * resumen-departamento.js  (Explora vivo, portada)
 * =============================================================================
 * Rellena la tarjeta (tooltip) de Mapplic de la PORTADA con un resumen del departamento: antes solo mostraba el título y
 * una frase de una palabra («Cesar.», la `description` de departamentos.json); ahora muestra capital, población, clima,
 * temperatura, extensión y un extracto de la descripción. El botón «Ver mas» sigue abriendo la ficha completa.
 *
 * POR QUÉ ES UN ARCHIVO APARTE (y no más código dentro de mapplic.js)
 *   mapplic.js es un plugin de terceros ya muy modificado; aquí solo se añade UNA llamada en Tooltip (set/show). Toda la
 *   lógica nueva (petición, caché, DOM, protección contra respuestas tardías) queda en un módulo pequeño, probable y
 *   sin acoplarse a las variables internas del plugin. Se carga DESPUÉS de mapplic.js (inicio.blade.php) y solo en la
 *   portada: los mapas temáticos usan mapplic_generico.js, que no lo llama.
 *
 * CONTRATO CON LA API  GET /api/v1/departamentos/{id}/resumen  (ver docs/openapi.yaml)
 *   { id, nombre, capital, poblacion, clima, temperatura, extension, extracto }, todo TEXTO PLANO.
 *   Aun así el DOM se construye SIEMPRE con createElement/textContent (nunca innerHTML con datos de la API).
 *
 * CONDICIÓN «ES UN DEPARTAMENTO»  (esDepartamento)
 *   departamentos.json (mapa general): las 33 ubicaciones son category:'departamentos', con id_departamento y una
 *   `description` de una palabra («Cesar.»). colombia.json (los 33 departamentos que Mapplic añade a cada subnivel
 *   jsons/<departamento>.json): category:'hidden', también con id_departamento. En cambio, las ubicaciones propias de un
 *   subnivel (sitios_interes, etnias, economia, festividades...) llevan SU categoría y su descripción real, y NO se tocan.
 *   Por eso: (category === 'departamentos' || category === 'hidden') && id_departamento válido.
 *
 * USO (desde mapplic.js, Tooltip):
 *   ExploraResumenDepartamento.aplicar({ contenedor: <Element>, ubicacion: location,
 *                                        alPintar: function () { reposicionar }, alFallar: function () { restaurar } });
 * =============================================================================
 */
(function (window, document) {
  'use strict';

  /** Valor que se muestra cuando un dato viene vacío o nulo (la celda NO se oculta, para que la rejilla no cambie de forma). */
  var SIN_DATO = '\u2014';

  /** Datos de la rejilla 2x2, en orden de lectura: [etiqueta, clave del resumen, función de formato]. */
  var HECHOS = [
    ['Capital', 'capital', texto],
    ['Población', 'poblacion', poblacion],
    ['Extensión', 'extension', texto],
    ['Clima', 'clima', clima]
  ];

  /**
   * Valores DISTINTOS de `departamento_descripcion.clima` en los 33 departamentos (revisados con la API de resumen):
   * calido, calido2, frio, humedo (con tilde en la BD), seco, templado, tropical. Mapa explícito, no una heurística:
   * corrige tildes y mayúscula; «calido2» es un residuo de captura de la BD y se muestra igual que «calido».
   * Un valor que no esté aquí se muestra tal cual, con la primera letra en mayúscula.
   */
  var CLIMAS = {
    calido: 'Cálido',
    calido2: 'Cálido',
    frio: 'Frío',
    humedo: 'Húmedo',
    'húmedo': 'Húmedo',
    seco: 'Seco',
    templado: 'Templado',
    tropical: 'Tropical'
  };

  /** Formateador de miles de Colombia (3.100.000). Si el navegador no lo soporta, se usa el valor sin formato. */
  var formatoMiles = (window.Intl && Intl.NumberFormat) ? new Intl.NumberFormat('es-CO') : null;

  /**
   * Texto tal cual, o «—» si está vacío.
   * @param {*} valor Valor de la API.
   * @returns {string} Texto a mostrar.
   */
  function texto(valor) {
    return (typeof valor === 'string' && valor.trim() !== '') ? valor.trim() : SIN_DATO;
  }

  /**
   * Población: si es un número entero (p. ej. «3100000») se muestra con separador de miles y « hab.» («3.100.000 hab.»);
   * si no es numérica se deja tal cual.
   * @param {*} valor Valor de la API.
   * @returns {string} Texto a mostrar.
   */
  function poblacion(valor) {
    var t = texto(valor);
    if (t === SIN_DATO || !/^\d+$/.test(t)) { return t; }
    return (formatoMiles ? formatoMiles.format(parseInt(t, 10)) : t) + ' hab.';
  }

  /**
   * Clima: corrige con el mapa CLIMAS (mayúscula y tildes); lo desconocido, tal cual con la primera letra en mayúscula.
   * @param {*} valor Valor de la API.
   * @returns {string} Texto a mostrar.
   */
  function clima(valor) {
    var t = texto(valor);
    if (t === SIN_DATO) { return t; }
    var clave = t.toLowerCase();
    return Object.prototype.hasOwnProperty.call(CLIMAS, clave) ? CLIMAS[clave] : t.charAt(0).toUpperCase() + t.slice(1);
  }

  /** Resúmenes ya recibidos, por id de departamento (caché en memoria: no se repite la petición al reabrir la tarjeta). */
  var cache = {};

  /** Peticiones en curso, por id (si se pulsa dos veces seguidas el mismo departamento no se pide dos veces). */
  var enCurso = {};

  /**
   * Indica si una ubicación de Mapplic es un departamento (y no un sitio, etnia, etc. de un subnivel).
   * Ver «CONDICIÓN ES UN DEPARTAMENTO» arriba.
   *
   * @param {Object|null} ubicacion Objeto `location` de Mapplic.
   * @returns {boolean} true si hay que mostrar el resumen.
   */
  function esDepartamento(ubicacion) {
    if (!ubicacion) { return false; }
    var categoria = ubicacion.category;
    var id = parseInt(ubicacion.id_departamento, 10);
    return (categoria === 'departamentos' || categoria === 'hidden') && id > 0;
  }

  /**
   * Pide el resumen (o lo toma de la caché en memoria).
   *
   * @param {number} id Id del departamento.
   * @returns {{done: Function, fail: Function}|null} Objeto con done/fail estilo jQuery 1.x; null si no hay ExploraApi.
   */
  function pedir(id) {
    if (cache[id]) {
      return { done: function (f) { f(cache[id]); return this; }, fail: function () { return this; } };
    }
    if (!window.ExploraApi || !window.ExploraApi.peticion) { return null; }
    if (!enCurso[id]) {
      enCurso[id] = window.ExploraApi.peticion('GET', 'departamentos/' + id + '/resumen')
        .done(function (datos) { cache[id] = datos; })
        .always(function () { delete enCurso[id]; });
    }
    return enCurso[id];
  }

  /**
   * Crea un elemento con una clase y, opcionalmente, un texto (siempre como texto, nunca como HTML).
   *
   * @param {string} etiqueta Nombre de la etiqueta.
   * @param {string} clase Clase CSS.
   * @param {string} [texto] Contenido de texto.
   * @returns {HTMLElement} El elemento.
   */
  function el(etiqueta, clase, texto) {
    var nodo = document.createElement(etiqueta);
    nodo.className = clase;
    if (texto !== undefined) { nodo.textContent = texto; }
    return nodo;
  }

  /**
   * Esqueleto de carga con la MISMA forma que el resultado (extracto, rejilla 2x2 y línea de temperatura), para que
   * la tarjeta apenas cambie de alto al llegar los datos. Se anuncia como ocupado a los lectores de pantalla.
   *
   * @returns {HTMLElement} Bloque `.ev-resumen` en estado de carga.
   */
  function esqueleto() {
    var bloque = el('div', 'ev-resumen ev-resumen--cargando');
    bloque.setAttribute('aria-busy', 'true');
    bloque.setAttribute('aria-live', 'polite');
    bloque.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--linea'));
    bloque.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--linea ev-resumen__sk--corta'));
    var rejilla = el('div', 'ev-resumen__hechos');
    for (var i = 0; i < 4; i++) { rejilla.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--hecho')); }
    bloque.appendChild(rejilla);
    return bloque;
  }

  /**
   * Construye el bloque con los datos recibidos, en este orden: extracto (máx. 3 líneas), rejilla 2x2 (Capital, Población,
   * Extensión, Clima) y Temperatura en una línea a todo el ancho (el texto completo va también en `title`).
   * Los datos vacíos se muestran como «—»; solo el extracto se omite si no hay texto.
   *
   * @param {Object} datos Resumen de la API.
   * @returns {HTMLElement} Bloque `.ev-resumen` listo.
   */
  function construir(datos) {
    var bloque = el('div', 'ev-resumen');
    if (typeof datos.extracto === 'string' && datos.extracto !== '') {
      bloque.appendChild(el('p', 'ev-resumen__extracto', datos.extracto));
    }
    var rejilla = el('dl', 'ev-resumen__hechos');
    HECHOS.forEach(function (h) {
      var hecho = el('div', 'ev-resumen__hecho');
      hecho.appendChild(el('dt', 'ev-resumen__etiqueta', h[0]));
      hecho.appendChild(el('dd', 'ev-resumen__valor', h[2](datos[h[1]])));
      rejilla.appendChild(hecho);
    });
    var temperatura = texto(datos.temperatura);
    var fila = el('div', 'ev-resumen__hecho ev-resumen__hecho--ancho');
    fila.setAttribute('title', temperatura);
    fila.appendChild(el('dt', 'ev-resumen__etiqueta', 'Temperatura'));
    fila.appendChild(el('dd', 'ev-resumen__valor ev-resumen__valor--lineas', temperatura));
    rejilla.appendChild(fila);
    bloque.appendChild(rejilla);
    return bloque;
  }

  /**
   * Sustituye el contenido de la tarjeta por el resumen del departamento.
   *
   * 1) Pone el esqueleto y reposiciona. 2) Al llegar los datos, SOLO si la tarjeta sigue mostrando ese mismo departamento
   * (el usuario pudo pulsar otro mientras tanto: la marca `data-resumen-id` del contenedor lo dice), pinta el bloque y
   * vuelve a reposicionar. 3) Si la petición falla, llama a `alFallar` (mapplic.js restaura el texto original) y la tarjeta
   * sigue funcionando.
   *
   * @param {{contenedor: Element, ubicacion: Object, alPintar: Function, alFallar: Function}} opciones Ver cabecera del archivo.
   * @returns {boolean} true si se inició el resumen; false si la ubicación no es un departamento (no se tocó nada).
   */
  function aplicar(opciones) {
    var contenedor = opciones && opciones.contenedor;
    var ubicacion = opciones && opciones.ubicacion;
    if (!contenedor) { return false; }
    if (!esDepartamento(ubicacion)) {
      // Ubicación de otro tipo: se invalida cualquier respuesta pendiente de un departamento anterior.
      contenedor.removeAttribute('data-resumen-id');
      return false;
    }

    var id = parseInt(ubicacion.id_departamento, 10);
    var peticion = pedir(id);
    if (!peticion) { return false; }   // sin cliente de API: se queda el texto original

    contenedor.setAttribute('data-resumen-id', String(id));
    var enCache = !!cache[id];
    if (!enCache) {
      while (contenedor.firstChild) { contenedor.removeChild(contenedor.firstChild); }
      contenedor.appendChild(esqueleto());
      if (opciones.alPintar) { opciones.alPintar(); }
    }

    // Respuesta tardía: si ya se muestra otro departamento (o se limpió la marca), se descarta.
    var vigente = function () { return contenedor.getAttribute('data-resumen-id') === String(id); };

    peticion.done(function (datos) {
      if (!vigente()) { return; }
      var bloque = construir(datos || {});
      while (contenedor.firstChild) { contenedor.removeChild(contenedor.firstChild); }
      contenedor.appendChild(bloque);
      // La altura cambió (esqueleto -> datos): se recalcula la posición y el max-height de la tarjeta.
      if (opciones.alPintar) { opciones.alPintar(); }
    }).fail(function () {
      if (vigente() && opciones.alFallar) { opciones.alFallar(); }
    });
    return true;
  }

  window.ExploraResumenDepartamento = { aplicar: aplicar, esDepartamento: esDepartamento };
})(window, document);
