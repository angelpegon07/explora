/**
 * resumen-departamento.js  (Explora vivo, portada)
 * =============================================================================
 * Rellena la tarjeta (tooltip) de Mapplic de la PORTADA con un resumen del departamento: antes solo mostraba el título y
 * una frase de una palabra («Cesar.», la `description` de departamentos.json); ahora sigue la maqueta `portada.html`:
 * insignia de categoría, subtítulo «Capital: X», tres insignias con icono (población, clima, extensión) y dos botones,
 * «Ver ficha» (abre la ficha, igual que el «Ver mas» legado) y «Hacer el test» (abre el quiz del departamento).
 * La temperatura solo se ofrece como `title` de la insignia de clima; el extracto vive en la ficha, no en la tarjeta.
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

  /** Marcador interno de «dato vacío»: las insignias cuyo dato es nulo simplemente se omiten. */
  var SIN_DATO = '\u2014';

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

  /** Espacio de nombres SVG (los iconos se crean con createElementNS; con createElement no se dibujarían). */
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * Icono del sprite de la página (`partials/ev-sprite.blade.php`): <svg class="ev-icon ev-icon--sm"><use href="#id"/></svg>.
   * Decorativo (aria-hidden): el texto de la insignia ya dice lo mismo.
   *
   * @param {string} id Id del símbolo del sprite (p. ej. «i-user»).
   * @returns {SVGElement} El icono.
   */
  function icono(id) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ev-icon ev-icon--sm');
    svg.setAttribute('aria-hidden', 'true');
    var uso = document.createElementNS(SVG_NS, 'use');
    uso.setAttribute('href', '#' + id);
    svg.appendChild(uso);
    return svg;
  }

  /**
   * Esqueleto de carga con la MISMA forma que el resultado (insignia, subtítulo, tres pastillas y dos botones fantasma),
   * para que la tarjeta apenas cambie de alto al llegar los datos. Sin botones reales mientras carga. Se anuncia como
   * ocupado a los lectores de pantalla.
   *
   * @returns {HTMLElement} Bloque `.ev-resumen` en estado de carga.
   */
  function esqueleto() {
    var bloque = el('div', 'ev-resumen ev-resumen--cargando');
    bloque.setAttribute('aria-busy', 'true');
    bloque.setAttribute('aria-live', 'polite');
    bloque.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--cat'));
    bloque.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--linea ev-resumen__sk--corta'));
    var pastillas = el('div', 'ev-resumen__datos');
    for (var i = 0; i < 3; i++) { pastillas.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--pastilla')); }
    bloque.appendChild(pastillas);
    var acciones = el('div', 'ev-resumen__acciones');
    for (var j = 0; j < 2; j++) { acciones.appendChild(el('span', 'ev-resumen__sk ev-resumen__sk--boton')); }
    bloque.appendChild(acciones);
    return bloque;
  }

  /**
   * Una insignia de dato rápido: <li><span class="ev-badge ev-badge--{variante}"><svg/> Etiqueta: valor</span></li>.
   *
   * @param {string} variante Variante de `.ev-badge` («info», «accent» o «primary»).
   * @param {string} idIcono Id del icono del sprite.
   * @param {string} etiqueta Etiqueta («Población»…).
   * @param {string} valor Valor ya formateado.
   * @param {string} [titulo] Texto del atributo title (tooltip nativo), opcional.
   * @returns {HTMLElement} El <li>.
   */
  function insignia(variante, idIcono, etiqueta, valor, titulo) {
    var li = document.createElement('li');
    var span = el('span', 'ev-badge ev-badge--' + variante);
    if (titulo) { span.setAttribute('title', titulo); }
    span.appendChild(icono(idIcono));
    span.appendChild(document.createTextNode(etiqueta + ': ' + valor));
    li.appendChild(span);
    return li;
  }

  /**
   * Crea un <button type="button"> con clases, texto y aria-label.
   *
   * @param {string} clases Clases CSS.
   * @param {string} texto Texto visible.
   * @param {string} etiquetaAria aria-label (incluye el nombre del departamento).
   * @returns {HTMLButtonElement} El botón.
   */
  function boton(clases, texto, etiquetaAria) {
    var b = el('button', clases, texto);
    b.setAttribute('type', 'button');
    b.setAttribute('aria-label', etiquetaAria);
    return b;
  }

  /**
   * Construye la tarjeta con los datos recibidos, en este orden: insignia de categoría, subtítulo «Capital: X»,
   * tres insignias (población, clima, extensión; se omite la que no tenga dato) y los botones «Ver ficha» / «Hacer el test».
   * Todo con DOM y textContent: nunca se interpreta HTML de la API.
   *
   * La insignia de categoría va como PRIMER elemento de `.ev-resumen` (el título lo crea Mapplic fuera de este bloque,
   * en `.mapplic-tooltip-title`, y tocarlo sería frágil), es decir, justo debajo del título.
   *
   * @param {Object} datos Resumen de la API.
   * @param {Object} ctx Contexto: {id, nombre, tarjeta} (tarjeta = `.mapplic-tooltip`, para leer el «Ver mas» legado).
   * @returns {HTMLElement} Bloque `.ev-resumen` listo.
   */
  function construir(datos, ctx) {
    var bloque = el('div', 'ev-resumen');
    var cat = el('span', 'ev-badge ev-resumen__cat', 'Departamentos');
    cat.setAttribute('data-cat', '1');
    bloque.appendChild(cat);

    var capital = texto(datos.capital);
    if (capital !== SIN_DATO) { bloque.appendChild(el('p', 'ev-resumen__sub', 'Capital: ' + capital)); }

    var datosRapidos = el('ul', 'ev-resumen__datos');
    datosRapidos.setAttribute('role', 'list');
    datosRapidos.setAttribute('aria-label', 'Datos rápidos');
    var pob = poblacion(datos.poblacion), cli = clima(datos.clima), ext = texto(datos.extension);
    var temperatura = texto(datos.temperatura);
    if (pob !== SIN_DATO) { datosRapidos.appendChild(insignia('info', 'i-user', 'Población', pob)); }
    if (cli !== SIN_DATO) {
      datosRapidos.appendChild(insignia('accent', 'i-sun', 'Clima', cli,
        temperatura !== SIN_DATO ? 'Temperatura: ' + temperatura : undefined));
    }
    if (ext !== SIN_DATO) { datosRapidos.appendChild(insignia('primary', 'i-map', 'Extensión', ext)); }
    if (datosRapidos.firstChild) { bloque.appendChild(datosRapidos); }

    bloque.appendChild(construirAcciones(datos, ctx));
    return bloque;
  }

  /**
   * Fila de acciones. «Ver ficha» copia los atributos (id-departamento, data-categoria, data-lugar) del «Ver mas» legado
   * de ESTA tarjeta (los escribe Mapplic en set()/show()), porque `verMas(elemento)` los lee del elemento recibido;
   * si no se encontrara, se calculan con los mismos valores. «Hacer el test» escribe el campo oculto que lee `verTest()`.
   *
   * @param {Object} datos Resumen de la API.
   * @param {Object} ctx Contexto de construir().
   * @returns {HTMLElement} `div.ev-resumen__acciones`.
   */
  function construirAcciones(datos, ctx) {
    var nombre = ctx.nombre || texto(datos.nombre);
    var acciones = el('div', 'ev-resumen__acciones');

    var ficha = boton('ev-btn ev-resumen__ficha', 'Ver ficha', 'Ver ficha de ' + nombre);
    var legado = ctx.tarjeta ? ctx.tarjeta.querySelector('.mapplic-tooltip-link[onclick]') : null;
    ficha.setAttribute('id-departamento', (legado && legado.getAttribute('id-departamento')) || String(ctx.id));
    ficha.setAttribute('data-categoria', (legado && legado.getAttribute('data-categoria')) || 'departamentos');
    ficha.setAttribute('data-lugar', (legado && legado.getAttribute('data-lugar')) || nombre);
    ficha.addEventListener('click', function () {
      if (typeof window.verMas === 'function') { window.verMas(ficha); }
    });

    var test = boton('ev-btn ev-btn--secondary ev-resumen__test', 'Hacer el test', 'Hacer el test de ' + nombre);
    test.addEventListener('click', function () {
      // verTest() no recibe argumentos: lee este campo oculto (Mapplic ya lo escribe, se reafirma por seguridad).
      var campo = document.getElementById('departamento_seleccionado');
      if (campo) { campo.value = String(ctx.id); }
      if (typeof window.verTest === 'function') { window.verTest(); }
    });

    acciones.appendChild(ficha);
    acciones.appendChild(test);
    return acciones;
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
      var tarjeta = contenedor.closest ? contenedor.closest('.mapplic-tooltip') : null;
      var titulo = tarjeta && tarjeta.querySelector('.mapplic-tooltip-title');
      var bloque = construir(datos || {}, {
        id: id,
        nombre: (titulo && titulo.textContent.trim()) || (datos && typeof datos.nombre === 'string' ? datos.nombre : ''),
        tarjeta: tarjeta
      });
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
