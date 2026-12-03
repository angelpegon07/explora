{{--
    «Viaja y explora el tiempo» (`/ViajaPED/`) — VIAJE POR LAS ERAS.

    Rediseño del módulo: cinco eras de la historia UNIVERSAL (Prehistoria → Contemporánea). Es el hermano de
    `/lineaTiempo/`, que recorre la historia DE COLOMBIA: comparten lenguaje visual y mecánica de progreso, pero no el
    mapa, porque la escala es distinta. Aquí el lienzo es la escena ilustrada de cada era.

    Sirve `PaginaEstaticaController` (lista cerrada en config/paginas_estaticas.php) sobre `layouts/base`.

    RUTAS RELATIVAS: `viaje.js` lee `data.json`, las ilustraciones `epocas/…` y las islas `img/…` con rutas RELATIVAS a
    la URL de la página, por eso la URL canónica lleva SIEMPRE barra final.

    CARGA BAJO DEMANDA: `data.json` pesa ~6,5 MB (las descripciones traen imágenes en base64 y marcado de Word), así que
    el JS lo pide una sola vez y en segundo plano; el portal de eras se pinta sin esperarlo.

    DISEÑO: se apoya en las variables --ev-* de `css/ev/tokens.css`, que el layout base carga en todas las páginas y
    cuyos pares de contraste están calculados para WCAG 2.x.

    ACCESIBILIDAD: los hallazgos son <button> (antes eran zonas SVG no enfocables); la lista bajo la escena da la misma
    información sin depender de la imagen y es la vía principal en móvil; la ficha es un diálogo modal con foco
    gestionado; la barra de progreso expone `role="progressbar"`.
--}}
@extends('layouts.base')

@section('titulo', 'Viaja y explora el tiempo')
@section('viewport', 'width=device-width, initial-scale=1.0')

{{-- Sin favicon: el HTML original no lo declaraba y el layout no debe poner el de los juegos. --}}
@section('favicon')
@endsection

@section('cabecera')
        <link rel="stylesheet" href="{{ asset_v('ViajaPED/viaje.css') }}">
@endsection

@section('contenido')
    <div class="vp" id="contenido-principal" data-vista="portal" role="main" tabindex="-1">

        {{-- Cabecera: marca, título, volver y progreso --}}
        <header class="vp-cabecera">
            <a class="vp-marca" href="{{ url('/') }}">
                <img src="{{ asset('juegos/images/Isotipo.png') }}" alt="Explora, ir a la portada">
            </a>

            <div>
                <h1 class="vp-titulo">Viaja y explora el tiempo</h1>
                <p class="vp-subtitulo">Cinco eras de la historia de la humanidad</p>
            </div>

            <button type="button" class="vp-volver" id="vp-volver">
                <span aria-hidden="true">←</span> Volver a las eras
            </button>

            <div class="vp-progreso">
                <div class="vp-progreso-barra"
                     id="vp-progreso-barra"
                     role="progressbar"
                     aria-valuemin="0"
                     aria-valuenow="0"
                     aria-valuemax="26"
                     aria-label="Hallazgos descubiertos">
                    <span class="vp-progreso-relleno" id="vp-progreso-relleno"></span>
                </div>
                <span class="vp-progreso-texto" id="vp-progreso-texto">0 / 26</span>
            </div>
        </header>

        {{-- Portal: elegir era --}}
        <div class="vp-portal" id="vp-portal">
            <div class="vp-portal-intro">
                <h2 class="vp-portal-titulo">¿A qué época quieres viajar?</h2>
                <p class="vp-portal-texto">
                    Cada era guarda hallazgos que cambiaron el rumbo de la humanidad.
                    Elige una y descúbrelos todos.
                </p>
            </div>

            <ul class="vp-islas" id="vp-islas">
                {{-- `viaje.js` genera una isla por era --}}
            </ul>

            {{-- La máquina del tiempo flota sobre el portal; al elegir una era viaja hacia ella. --}}
            <img class="vp-nave"
                 id="vp-nave"
                 src="{{ asset('ViajaPED/img/maquina.png') }}"
                 alt=""
                 aria-hidden="true">
        </div>

        {{-- Escena de la era elegida --}}
        <div class="vp-escena" id="vp-escena">
            <div class="vp-escena-cabecera">
                <h2 class="vp-escena-titulo" id="vp-escena-titulo"></h2>
                <p class="vp-escena-pista" id="vp-escena-pista"></p>
            </div>

            <div class="vp-lienzo" id="vp-lienzo">
                <img id="vp-lienzo-img" src="" alt="">
                {{-- Capa de zonas del SVG: da la posición de cada marcador --}}
                <div class="vp-zonas" id="vp-zonas" aria-hidden="true"></div>
                {{-- `viaje.js` añade aquí un marcador por hallazgo --}}
            </div>

            {{-- Misma información que los marcadores, sin depender de la imagen --}}
            <ul class="vp-hallazgos" id="vp-hallazgos" aria-label="Hallazgos de esta era">
                {{-- `viaje.js` genera un botón por hallazgo --}}
            </ul>

            <div class="vp-reto-intro" id="vp-reto">
                {{-- `viaje.js` genera el reto de la era --}}
            </div>
        </div>
    </div>

    {{-- Ficha del hallazgo (y de los retos) --}}
    <div class="vp-ficha"
         id="vp-ficha"
         role="dialog"
         aria-modal="true"
         aria-labelledby="vp-ficha-titulo"
         aria-hidden="true"
         inert>
        <div class="vp-ficha-caja">
            <button type="button" class="vp-ficha-cerrar" id="vp-ficha-cerrar" aria-label="Cerrar">✕</button>
            <div id="vp-ficha-cuerpo">
                {{-- Contenido generado por `viaje.js` --}}
            </div>
        </div>
    </div>

    {{-- Vórtice del tiempo: cubre la pantalla entre el portal y la era.
         Es decorativo (`aria-hidden`): el cambio de vista se anuncia por el foco y el título. --}}
    <div class="vp-vortice" id="vp-vortice" aria-hidden="true">
        <div class="vp-vortice-tunel" id="vp-vortice-tunel">
            {{-- `viaje.js` genera los anillos --}}
        </div>
        <img class="vp-vortice-nave"
             id="vp-vortice-nave"
             src="{{ asset('ViajaPED/img/maquina.png') }}"
             alt="">
        <p class="vp-vortice-destino" id="vp-vortice-destino"></p>
    </div>

    {{-- Sugerencia discreta de pantalla completa (el módulo anterior usaba un modal que bloqueaba el primer clic) --}}
    <aside class="vp-sugerencia" id="vp-sugerencia" hidden>
        <p>Se ve mejor a pantalla completa.</p>
        <button type="button" id="vp-sugerencia-activar">Activar</button>
        <button type="button" class="vp-sugerencia-cerrar" id="vp-sugerencia-cerrar" aria-label="No mostrar esta sugerencia">✕</button>
    </aside>
@endsection

@section('scripts_pie')
        <script src="{{ asset_v('ViajaPED/viaje.js') }}"></script>
@endsection
