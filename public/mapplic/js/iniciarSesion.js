/**
 * iniciarSesion.js
 * =============================================================================
 * Inicio y cierre de sesión del sitio Explora, común a dos tipos de página:
 *   - Páginas raíz del mapa (index.html, climatico.html...): tienen el menú de
 *     accesibilidad `.opciones-accesibilidad`, donde se pintan los botones de sesión.
 *     La portada (Explora vivo) tiene en su lugar el diálogo de accesibilidad
 *     (partials/dialogo-accesibilidad) con la fila «Tu cuenta» `#pv-a11y-sesion`.
 *   - Barra del portal de juegos (`/juegos`, vista Blade): tiene los botones `#btn-perfil`,
 *     `#btn-cerrar` y `#btn-iniciar`. Desde la Fase 12 el SERVIDOR pinta su estado inicial
 *     según la sesión real (sin parpadeo); este script solo los actualiza después de que
 *     la página confirme la sesión con la API, de iniciar sesión o de cerrarla.
 * El tipo de página se deduce del DOM (ya no se usa localStorage.tipo_modal): los
 * botones de la barra de juegos se manejan si existen y el menú de accesibilidad
 * solo en páginas que lo tienen.
 *
 * La sesión real vive en una cookie HttpOnly del servidor (API Laravel); la clave
 * localStorage.usuario es solo una caché de compatibilidad que mantiene
 * ExploraApi (js/explora-api.js, que debe cargarse ANTES que este archivo).
 * La contraseña nunca se guarda ni se muestra.
 * =============================================================================
 */

/** Avatar elegido en el selector de avatares (lo usa seleccionar_avatar). */
var avatar_seleccionado = 1;

/**
 * Indica si ya se conoce el estado REAL de la sesión (respuesta CONCLUYENTE de GET /api/sesion —200 o 401; un fallo de
 * red o un 5xx no cuentan—, o un inicio/cierre de sesión hecho desde esta página). Mientras es false, verificarSesion() NO toca los botones de la barra de juegos: su estado
 * inicial lo pintó el servidor y `localStorage` (solo una caché) podría contradecirlo y provocar un parpadeo.
 * @type {boolean}
 */
var sesionConfirmada = false;

/**
 * Indica si la página es una página raíz con menú de accesibilidad.
 * @returns {boolean} true si existe el panel heredado `.opciones-accesibilidad` o la fila de sesión del diálogo de la portada.
 */
function esPaginaRaiz() {
    return $('.opciones-accesibilidad').length > 0 || $('#pv-a11y-sesion').length > 0;
}

/**
 * Refresca la interfaz de sesión según el tipo de página: pinta los botones del
 * menú de accesibilidad (raíz) y/o muestra los de la barra de juegos.
 * @returns {void}
 */
function refrescarInterfazSesion() {
    cargar_opciones_accesibilidad();
    verificarSesion();
}

$(document).ready(function () {
    refrescarInterfazSesion();
    // Cuando termina la primera sincronización con el servidor, se vuelve a pintar:
    // así un cierre de sesión en otra pestaña o una sesión caducada se reflejan.
    if (window.ExploraApi && window.ExploraApi.sesionLista) {
        window.ExploraApi.sesionLista.done(function (usuario, comprobada) {
            // Si NO se pudo comprobar (red caída, 5xx...) no se sabe nada nuevo: se deja lo que pintó el servidor y no se marca
            // la sesión como confirmada. Si no, con `localStorage` vacío la barra de /juegos pasaría a «Iniciar sesión» aunque
            // el servidor SÍ tuviera sesión. Solo el 401 (sin sesión) o un 200 (con ella) son respuestas concluyentes.
            if (comprobada === false) {
                return;
            }
            // ExploraApi ya sincronizó localStorage con el servidor: desde ahora la caché es fiable.
            sesionConfirmada = true;
            refrescarInterfazSesion();
        });
    }
});

/**
 * Pinta en el menú de accesibilidad los botones de sesión: «Iniciar sesión» si no
 * hay sesión; «Mi Perfil» y «Cerrar sesión» si la hay. No hace nada si la página
 * no tiene `.opciones-accesibilidad`.
 * @returns {void}
 */
function cargar_opciones_accesibilidad() {
    if ($('#pv-a11y-sesion').length > 0) {
        cargar_sesion_dialogo_portada();
        return;
    }
    var $contenedor = $('.opciones-accesibilidad');
    if ($contenedor.length === 0) {
        return;
    }
    var usuario = localStorage.getItem('usuario');
    $('#opciones_iniciar_sesion').remove();

    var div = '';
    if (!usuario) {
        div = "<div class='row' id='opciones_iniciar_sesion' style='margin: 0px;'>" +
            "<div class='col-12' style='padding-left: 10px; padding-right: 10px;'>" +
            "<button style='width: 100%; text-align: center; display: block;' onclick='mostrarModalIniciarSesion(1)' id='btn_iniciar_sesion' class='btn-opcion'>" +
            "<i class='fa fa-user'></i> Iniciar sesión" +
            "</button>" +
            "</div>" +
        "</div>";
    } else {
        div = "<div class='row' id='opciones_iniciar_sesion' style='margin: 0px;'>" +
            "<div class='col-6' style='padding-left: 10px; padding-right: 10px;'>" +
            "<button onclick='mostrarPerfil()' id='btn_perfil' class='btn-opcion'>" +
            "<i class='fa fa-user'></i>Mi Perfil" +
            "</button>" +
            "</div>" +
            "<div class='col-6' style='padding-left: 10px; padding-right: 10px;'>" +
            "<button onclick='cerrarSesion()' id='btn_cerrar_sesion' class='btn-opcion'>" +
            "<i class='fa fa-sign-out-alt'></i>Cerrar sesión" +
            "</button>" +
            "</div>" +
        "</div>";
    }

    $contenedor.first().append(div);
}

/**
 * Portada (Explora vivo): pinta en la fila «Tu cuenta» del diálogo de accesibilidad (`#pv-a11y-sesion`) los botones de
 * sesión con el estilo de la piel (`.pv-btn`), con los MISMOS ids que en el panel heredado (#btn_iniciar_sesion;
 * #btn_perfil y #btn_cerrar_sesion), de los que dependen las pruebas.
 * «Cerrar sesión» cierra antes el diálogo, al instante: es modal (capa superior) y taparía la confirmación de SweetAlert.
 * Los botones se crean con el DOM (sin concatenar HTML); sus textos son fijos.
 * @returns {void}
 */
function cargar_sesion_dialogo_portada() {
    var contenedor = document.getElementById('pv-a11y-sesion');
    var hayUsuario = !!localStorage.getItem('usuario');

    /** Crea un botón de la piel con id, texto, variante y acción. */
    function boton(id, texto, variante, accion) {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = id;
        b.className = 'pv-btn pv-btn--' + variante;
        b.textContent = texto;
        b.addEventListener('click', accion);
        return b;
    }

    contenedor.textContent = '';
    if (!hayUsuario) {
        contenedor.appendChild(boton('btn_iniciar_sesion', 'Iniciar sesión', 'secondary', function () { mostrarModalIniciarSesion(1); }));
    } else {
        contenedor.appendChild(boton('btn_perfil', 'Mi perfil', 'secondary', mostrarPerfil));
        contenedor.appendChild(boton('btn_cerrar_sesion', 'Cerrar sesión', 'ghost', function () {
            if (window.ExploraAccesibilidad) window.ExploraAccesibilidad.cerrar(true);
            cerrarSesion();
        }));
    }
}

/**
 * Muestra u oculta el aviso del diálogo de inicio de sesión (`#login-resumen`).
 * @param {string} [texto] Vacío lo oculta.
 * @returns {void}
 */
function mensajeLogin(texto) {
    var resumen = document.getElementById('login-resumen');
    if (!resumen) {
        return;
    }
    resumen.textContent = texto || '';
    resumen.hidden = !texto;
}

/**
 * Abre el diálogo de inicio de sesión con la piel de Explora vivo (`dialog.pv-dlg`), la misma
 * pieza que el de accesibilidad de la portada y que `#dlg-login` del portal. Conserva los ids
 * del contrato: `#modalLogin`, `#formLogin`, `#usuario`, `#contrasena`, `#btnEnviarLogin`.
 * Enter en los campos envía el formulario. El error se muestra dentro del diálogo, no en SweetAlert.
 * @param {number} [tipo] Se conserva solo por compatibilidad con los onclick
 *   existentes; el tipo de página se deduce del DOM y NO se guarda en localStorage.
 * @returns {void}
 */
function mostrarModalIniciarSesion(tipo) {
    // Solo se reabre el menú de accesibilidad al cerrar si el modal se lanzó DESDE él (no desde el botón de la barra).
    menuAbiertoAlLanzarLogin = !!(window.ExploraAccesibilidad && window.ExploraAccesibilidad.estaAbierto());
    if (window.ExploraAccesibilidad) {
        // Portada: el diálogo de accesibilidad se cierra AL INSTANTE (sin animación): si siguiera en la capa superior durante
        // su animación, este diálogo quedaría inerte y no recibiría el foco ni lo que se escribe.
        window.ExploraAccesibilidad.cerrar(true);
    } else if (esPaginaRaiz()) {
        // El menú de accesibilidad se cierra mientras el diálogo está abierto.
        toggleMenuAccesibilidadSeguro();
    }

    cierreLoginHecho = false;
    var previo = document.getElementById('modalLogin');
    if (previo) {
        previo.remove();
    }

    var dialogo = document.createElement('dialog');
    dialogo.id = 'modalLogin';
    dialogo.className = 'pv-dlg pv-login';
    dialogo.setAttribute('aria-labelledby', 'tituloModalLogin');

    var form = document.createElement('form');
    form.id = 'formLogin';
    form.noValidate = true;

    var header = document.createElement('div');
    header.className = 'pv-dlg__header pv-login__marca';
    var logo = document.createElement('img');
    logo.className = 'pv-login__logo';
    logo.src = window.ExploraApi.raiz('img/logo.png');
    logo.alt = 'Explora, tu conocimiento';
    logo.width = 200;
    var titulo = document.createElement('h2');
    titulo.className = 'pv-dlg__title';
    titulo.id = 'tituloModalLogin';
    titulo.textContent = 'Iniciar sesión';
    var cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'pv-round';
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.innerHTML = '<svg class="pv-ico" aria-hidden="true" focusable="false"><use href="#i-close"/></svg>';
    cerrar.addEventListener('click', function () { cerrarModalIniciarSesion(); });
    header.appendChild(logo);
    header.appendChild(titulo);
    header.appendChild(cerrar);

    var cuerpo = document.createElement('div');
    cuerpo.className = 'pv-dlg__body pv-login__campos';
    var resumen = document.createElement('p');
    resumen.className = 'pv-login__error';
    resumen.id = 'login-resumen';
    resumen.setAttribute('role', 'alert');
    resumen.hidden = true;

    /** Campo de texto de la piel: etiqueta + input, con los ids que ya usan las pruebas. */
    function campo(id, etiqueta, tipo, autocomplete) {
        var wrap = document.createElement('div');
        wrap.className = 'pv-login__field';
        var label = document.createElement('label');
        label.className = 'pv-login__label';
        label.htmlFor = id;
        label.textContent = etiqueta;
        var input = document.createElement('input');
        input.className = 'pv-login__input';
        input.id = id;
        input.name = id;
        input.type = tipo;
        input.required = true;
        input.autocomplete = autocomplete;
        if (tipo === 'text') {
            input.autocapitalize = 'none';
            input.spellcheck = false;
            input.autofocus = true;
        }
        wrap.appendChild(label);
        wrap.appendChild(input);
        return wrap;
    }

    cuerpo.appendChild(resumen);
    cuerpo.appendChild(campo('usuario', 'Usuario', 'text', 'username'));
    cuerpo.appendChild(campo('contrasena', 'Contraseña', 'password', 'current-password'));

    var footer = document.createElement('div');
    footer.className = 'pv-dlg__footer';
    var cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'pv-btn pv-btn--ghost';
    cancelar.textContent = 'Cancelar';
    cancelar.addEventListener('click', function () { cerrarModalIniciarSesion(); });
    var enviar = document.createElement('button');
    enviar.type = 'submit';
    enviar.id = 'btnEnviarLogin';
    enviar.className = 'pv-btn pv-btn--primary';
    enviar.textContent = 'Iniciar sesión';
    footer.appendChild(cancelar);
    footer.appendChild(enviar);

    form.appendChild(header);
    form.appendChild(cuerpo);
    form.appendChild(footer);
    form.addEventListener('submit', function (evento) {
        evento.preventDefault();
        iniciarSesion();
    });
    dialogo.appendChild(form);

    // El diálogo nace después de que ui.js enlaza `dialog.ev-dialog`, así que Escape y el clic en el velo se atan aquí.
    dialogo.addEventListener('cancel', function (evento) {
        evento.preventDefault();
        cerrarModalIniciarSesion();
    });
    dialogo.addEventListener('click', function (evento) {
        if (evento.target === dialogo) {
            cerrarModalIniciarSesion();
        }
    });

    document.body.appendChild(dialogo);
    if (window.EV) {
        window.EV.openDialog(dialogo);
    } else {
        dialogo.showModal();
    }

    // «Atrás» del navegador cierra el modal y deja al usuario en el mapa (en vez de sacarlo de la página).
    if (!(history.state && history.state.evLogin)) {
        history.pushState({ evLogin: true }, '');
    }
    window.addEventListener('popstate', alAtrasCerrarLogin);
}

/**
 * «Atrás» con el modal de sesión abierto: lo cierra (la entrada de historial ya se consumió).
 * @returns {void}
 */
function alAtrasCerrarLogin() {
    window.removeEventListener('popstate', alAtrasCerrarLogin);
    cerrarModalIniciarSesion();
}

/**
 * Alterna el menú de accesibilidad si la página define toggleMenuAccesibilidad.
 * @returns {void}
 */
function toggleMenuAccesibilidadSeguro() {
    if (typeof toggleMenuAccesibilidad === 'function') {
        toggleMenuAccesibilidad();
    }
}

/**
 * Marca como activo el avatar elegido en el selector de avatares.
 * @param {number} id Número del avatar.
 * @returns {void}
 */
function seleccionar_avatar(id) {
    var avatar_seleccionado_container = document.querySelector('.avatar_container.active');
    if (avatar_seleccionado_container) {
        avatar_seleccionado_container.classList.remove('active');
    }

    var avatar_seleccionado_html = document.getElementById('avatar_' + id);
    if (avatar_seleccionado_html) {
        avatar_seleccionado_html.classList.add('active');
    }

    avatar_seleccionado = id;
}

/** Evita abrir y cerrar el menú de accesibilidad dos veces si el cierre se dispara otra vez durante la animación. */
var cierreLoginHecho = false;
/** true si el diálogo de accesibilidad estaba abierto cuando se lanzó el modal de sesión. */
var menuAbiertoAlLanzarLogin = false;

/**
 * Quita el diálogo de inicio de sesión y, en páginas raíz, vuelve a abrir el menú
 * de accesibilidad que se cerró al abrirlo.
 * @returns {void}
 */
function finalizarCierreLogin() {
    if (cierreLoginHecho) {
        return;
    }
    cierreLoginHecho = true;
    window.removeEventListener('popstate', alAtrasCerrarLogin);
    if (history.state && history.state.evLogin) {
        history.back(); // cierre por botón/Escape/éxito: retira la entrada de historial que añadió el modal
    }
    var elemento = document.getElementById('modalLogin');
    if (elemento) {
        if (elemento.open && typeof elemento.close === 'function') {
            elemento.close();
        }
        elemento.remove();
    }
    $('.modal-backdrop').remove();
    $('body').removeClass('modal-open').css({ overflow: '', 'padding-right': '' });
    if (esPaginaRaiz() && menuAbiertoAlLanzarLogin) {
        toggleMenuAccesibilidadSeguro();
    }
    menuAbiertoAlLanzarLogin = false;
}

/**
 * Cierra el diálogo de inicio de sesión (con la animación de la piel, si `EV` está).
 * @returns {void}
 */
function cerrarModalIniciarSesion() {
    var elemento = document.getElementById('modalLogin');
    if (!elemento) {
        return;
    }
    if (elemento.open && window.EV && !elemento.classList.contains('is-closing')) {
        elemento.addEventListener('close', finalizarCierreLogin, { once: true });
        window.EV.closeDialog(elemento);
        return;
    }
    finalizarCierreLogin();
}

/**
 * Valida el formulario y envía POST /api/sesion. Durante el envío el botón queda
 * deshabilitado. Si va bien guarda la caché local, avisa y refresca la interfaz.
 * La contraseña solo viaja en la petición; no se guarda ni se muestra.
 * @returns {void}
 */
function iniciarSesion() {
    var campoUsuario = document.getElementById('usuario');
    var campoClave = document.getElementById('contrasena');
    var usuario = campoUsuario ? campoUsuario.value.trim() : '';
    var contrasena = campoClave ? campoClave.value : '';

    mensajeLogin('');

    if (usuario === '' || contrasena === '') {
        mensajeLogin('Por favor, ingrese su usuario y contraseña.');
        (usuario === '' ? campoUsuario : campoClave).focus();
        return;
    }

    var $boton = $('#btnEnviarLogin');
    $boton.prop('disabled', true);

    ExploraApi.peticion('POST', 'sesion', { usuario: usuario, contrasena: contrasena })
        .done(function (respuesta) {
            ExploraApi.guardarSesionLocal(respuesta.usuario_objeto);
            sesionConfirmada = true;
            refrescarInterfazSesion();
            cerrarModalIniciarSesion();
        })
        .fail(function (xhr) {
            mensajeLogin(ExploraApi.mensajeError(xhr, 'Error al iniciar sesión, por favor intente nuevamente.'));
            $boton.prop('disabled', false);
            if (campoClave) {
                campoClave.focus();
            }
        });
}

/**
 * Muestra u oculta los botones de la barra de juegos (#btn-perfil, #btn-cerrar,
 * #btn-iniciar) según la sesión. Tolera que alguno no exista (páginas raíz).
 * Hasta que {@link sesionConfirmada} sea true no hace nada: el estado inicial lo decide el servidor.
 * @returns {void}
 */
function verificarSesion() {
    if (!sesionConfirmada) {
        return;
    }
    var hayUsuario = !!localStorage.getItem('usuario');
    var botonBarra = document.getElementById('pv-btn-login-barra');
    if (botonBarra) {
        var etiqueta = hayUsuario ? 'Cerrar sesión' : 'Iniciar sesión';
        botonBarra.setAttribute('aria-label', etiqueta);
        botonBarra.title = etiqueta;
        botonBarra.classList.toggle('is-sesion', hayUsuario); // con sesión: botón «Salir»
        var uso = botonBarra.querySelector('use');
        if (uso) {
            uso.setAttribute('href', hayUsuario ? '#i-exit' : '#i-user');
        }
    }
    var visibilidad = {
        'btn-perfil': hayUsuario,
        'btn-cerrar': hayUsuario,
        'btn-iniciar': !hayUsuario
    };
    Object.keys(visibilidad).forEach(function (id) {
        var elemento = document.getElementById(id);
        if (elemento) {
            elemento.style.display = visibilidad[id] ? 'block' : 'none';
        }
    });
}

/**
 * Pide confirmación y cierra la sesión: DELETE /api/sesion y, pase lo que pase
 * (incluso si la petición falla), limpia la caché local y refresca la interfaz.
 * @returns {void}
 */
function cerrarSesion() {
    Swal.fire({
        icon: 'warning',
        title: '¿Estás seguro que quieres cerrar sesión?',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Si, salir',
        cancelButtonText: 'No, cancelar',
        allowOutsideClick: false,
    }).then(function (result) {
        if (result.isConfirmed) {
            ExploraApi.peticion('DELETE', 'sesion').always(function () {
                ExploraApi.limpiarSesionLocal();
                sesionConfirmada = true;
                refrescarInterfazSesion();
            });
        }
    });
}

/**
 * Lleva a la página «Mi perfil» (`/perfil`, ruta calculada desde la raíz del sitio).
 * @returns {void}
 */
function mostrarPerfil() {
    window.location.href = ExploraApi.raiz('perfil');
}
