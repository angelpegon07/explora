{{--
    Menú radial «girasol» de Explora vivo (sustituye a partials/menu-circular, retirado).

    Contenedor: conserva id="circularMenu" porque public/mapplic/js/chat.js (intocable desde aquí: el menú no lo modifica) hace
    `document.getElementById('circularMenu').classList.toggle('active')` al abrir el chat; la clase `active` no
    tiene ningún efecto en public/css/ev/radial.css (el estado abierto es `.is-open`), así que solo evita un error.

    Requisitos de la página: sprite inline (`partials.ev-sprite`, ya lo emite layouts/base), public/css/ev/radial.css
    y public/js/ev/radial.js (+ menu-acciones.js para Chat). radial.js inserta en cada ítem el disco con el
    icono `<use href="#i-…">` según `data-icon`; por eso no hay <img> ni se descarga ninguna PNG.

    Ítems (se CONSERVAN los ids y destinos del menú anterior):
      - Mapa: abre el modal Bootstrap #modalOpcionesAtlas (data-toggle/data-target); radial.js cierra el menú y deja a Bootstrap abrirlo.
      - Juegos / Línea de tiempo / Viaja y explora: enlaces a otra sección en pestaña nueva (rel="noopener").
        Las carpetas `/lineaTiempo/` y `/ViajaPED/` se enlazan SIEMPRE con la barra final (sus rutas relativas la necesitan):
        asset() y url() la recortan, por eso se añade a mano.
      - Chat: sin onclick; lleva data-ev-accion y public/js/ev/menu-acciones.js registra mostrarChat().
        El href="#" es solo de reserva si ese script no cargó.
      - Test: YA NO está en el menú (2026-12-02). «Hacer el test» vive en la tarjeta del departamento y en la ficha;
        verTest() y el quiz se conservan (menu-acciones.js sigue registrando la acción `test` por si otra vista la usa).
        radial.js reparte el arco según el número de ítems, así que quitar uno no exige tocar la geometría.
    El nombre accesible de cada ítem es su etiqueta visible (.ev-radial__label).

    VARIANTE «portal de juegos» (`@include('partials.menu-radial', ['paginaActual' => 'juegos'])`, Fase Juegos): en
    `/juegos` no existen el modal del atlas (Bootstrap) ni `mostrarChat()` (viven solo en la portada), así que
    en esa variante Mapa y Chat son enlaces simples al mapa `/explora` (que es donde esas funciones existen) y
    «Juegos» queda marcado como página actual con `aria-current="page"` y sin abrir pestaña nueva. Sin la variable el
    marcado es EXACTAMENTE el de siempre (lo vigilan PerfilPortalTest e InicioTest).

    VARIANTE «perfil» (`['paginaActual' => 'perfil']`): igual que la de juegos (Mapa y Chat → `/explora`, Juegos → `/juegos` sin
    pestaña nueva) pero NINGÚN ítem lleva `aria-current`: el perfil no es una entrada del menú.
--}}
@php($enJuegos = ($paginaActual ?? null) === 'juegos')
@php($enSubpagina = in_array($paginaActual ?? null, ['juegos', 'perfil'], true))
<div class="ev-radial" data-ev-radial id="circularMenu">
    <div class="ev-radial__scrim" aria-hidden="true"></div>
    <div class="ev-radial__anchor">
        <div class="ev-radial__halo ev-radial__halo--outer" aria-hidden="true"></div>
        <div class="ev-radial__halo ev-radial__halo--inner" aria-hidden="true"></div>
        <button type="button" id="btn_menu_circular" class="ev-radial__fab" aria-expanded="false" aria-controls="ev-radial-nav" aria-label="Abrir menú de opciones">
            <span class="ev-radial__face"><svg class="ev-radial__plus" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 5v18M5 14h18"/></svg></span>
        </button>
        <nav class="ev-radial__nav" id="ev-radial-nav" aria-label="Menú de opciones" inert aria-hidden="true">
            <ul class="ev-radial__list">
                @if ($enSubpagina)
                <li class="ev-radial__li"><a id="btn_menu_opciones_atlas" class="ev-radial__item" data-icon="map" href="{{ url('/explora') }}"><span class="ev-radial__label">Mapa</span></a></li>
                <li class="ev-radial__li"><a id="btn_menu_juegos" class="ev-radial__item" data-icon="game" href="{{ url('/juegos') }}"@if ($enJuegos) aria-current="page"@endif><span class="ev-radial__label">Juegos</span></a></li>
                <li class="ev-radial__li"><a id="btn_menu_chat" class="ev-radial__item" data-icon="chat" href="{{ url('/explora') }}"><span class="ev-radial__label">Chat</span></a></li>
                @else
                <li class="ev-radial__li"><a id="btn_menu_opciones_atlas" class="ev-radial__item" data-icon="map" href="#" data-toggle="modal" data-target="#modalOpcionesAtlas"><span class="ev-radial__label">Mapa</span></a></li>
                <li class="ev-radial__li"><a id="btn_menu_juegos" class="ev-radial__item" data-icon="game" href="{{ url('/juegos') }}" target="_blank" rel="noopener"><span class="ev-radial__label">Juegos</span></a></li>
                <li class="ev-radial__li"><a id="btn_menu_chat" class="ev-radial__item" data-icon="chat" href="#" data-ev-accion="chat"><span class="ev-radial__label">Chat</span></a></li>
                @endif
                <li class="ev-radial__li"><a id="btn_menu_linea_tiempo" class="ev-radial__item" data-icon="timeline" href="{{ asset('lineaTiempo') }}/" target="_blank" rel="noopener"><span class="ev-radial__label">Línea de tiempo</span></a></li>
                <li class="ev-radial__li"><a id="btn_menu_viaja_ped" class="ev-radial__item" data-icon="trip" href="{{ asset('ViajaPED') }}/" target="_blank" rel="noopener"><span class="ev-radial__label">Viaja y explora</span></a></li>
            </ul>
        </nav>
    </div>
</div>
