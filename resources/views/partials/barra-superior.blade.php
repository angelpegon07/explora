{{--
    Barra superior de píldoras de la portada (Explora vivo, portada tanda 1; maqueta docs/mockups/explora-vivo/portada.html).

    Arriba a la IZQUIERDA: píldora de vidrio con el logo completo (isotipo en ventanas estrechas, como la maqueta) que enlaza a `/`.
    Arriba a la DERECHA: una píldora de vidrio con dos grupos separados por una línea sutil:
      1. `#pv-controles-mapa` (controles del mapa): nace VACÍO. Mapplic crea acercar/alejar, reencuadrar y pantalla completa
         dentro de su contenedor y public/js/mapa-comun.js (`moverControlesAlaBarra`) los mueve aquí conservando sus clases
         (.mapplic-zoom-buttons, .mapplic-clear-button, .mapplic-fullscreen-button: las usan tutorial.js y las pruebas).
      2. Preferencias: el botón de accesibilidad y el de tema claro/oscuro.
    El botón de accesibilidad conserva el id #btn_menu_accesibilidad y el onclick de siempre (lo usan tutorial.js y las
    pruebas); abre el diálogo partials/dialogo-accesibilidad (toggleMenuAccesibilidad() → js/ev/accesibilidad-portada.js),
    cuyo id sigue siendo #contenido_menu_accesibilidad.
    El de tema lo gobierna public/js/ev/ui.js ([data-ev-theme-toggle]: alterna data-theme en <html>, guarda 'ev-theme' y
    actualiza aria-pressed, aria-label e icono).
    Entre ambas, `#pv-buscador` (tanda 2): hueco al que public/js/ev/categorias-portada.js MUEVE el formulario de búsqueda de
    Mapplic (.mapplic-search-form con su input .mapplic-search-input, lógica intacta). Nace vacío: Mapplic lo crea al cargar.
    El panel «Categorías» (la antigua barra lateral de Mapplic) NO está aquí: flota bajo el logo (ver css/ev/piel-portada.css §5).

--}}
<header class="pv-top" id="pv-top">
    <div class="pv-pill pv-brand">
        <a class="pv-logo" href="{{ url('/explora') }}" aria-label="Explora, tu conocimiento. Ir a la portada">
            {{-- Como la maqueta: logo completo; el isotipo solo se muestra en ventanas estrechas (≤ 720 px, ver piel-portada.css). --}}
            <img class="pv-logo__full" src="{{ asset('img/logo.png') }}" alt="" width="36" height="36">
            <img class="pv-logo__iso" src="{{ asset('img/Isotipo.png') }}" alt="" width="32" height="32">
        </a>
    </div>

    <div class="pv-search" id="pv-buscador" role="search" aria-label="Buscar un lugar"></div>

    <div class="pv-pill pv-actions">
        <div class="pv-actions__map" id="pv-controles-mapa" role="group" aria-label="Controles del mapa"></div>
        <span class="pv-sep" aria-hidden="true"></span>
        <div class="pv-actions__prefs" role="group" aria-label="Preferencias">
            <button type="button" class="btn-accesibilidad pv-round" id="btn_menu_accesibilidad" onclick="toggleMenuAccesibilidad()"
                aria-label="Menú de accesibilidad" aria-haspopup="dialog" aria-expanded="false" aria-controls="contenido_menu_accesibilidad">
                <svg class="pv-ico" aria-hidden="true"><use href="#i-accessibility"/></svg>
            </button>
            <button type="button" class="pv-round" data-ev-theme-toggle aria-pressed="false" aria-label="Cambiar a tema oscuro">
                <svg class="pv-ico" aria-hidden="true"><use href="#i-moon"/></svg>
            </button>
            {{-- Botón distintivo de acceso: abre el mismo modal de sesión del menú de accesibilidad (iniciarSesion.js). Con sesión
                 abierta pasa a «Salir» (icono de salida; cerrarSesion() pide confirmación; verificarSesion() actualiza icono y etiqueta). --}}
            <button type="button" class="pv-round pv-login-btn" id="pv-btn-login-barra" aria-label="Iniciar sesión" title="Iniciar sesión"
                onclick="localStorage.getItem('usuario') ? cerrarSesion() : mostrarModalIniciarSesion(1)">
                <svg class="pv-ico" aria-hidden="true"><use href="#i-user"/></svg>
            </button>
        </div>
    </div>
</header>
