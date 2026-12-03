{{--
    Juego «arrastra» (Fase 13): migración de public/juegos/juegos/arrastra/index.html (se eliminó) a Blade.
    Arrastra y suelta. No carga pantalla_completa.css (solo el .js), a diferencia de los demás; se conserva. Datos en data.js, lógica en game.js, panzoom.min.js local.

    URL canónica: /juegos/juegos/arrastra/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.
    Piel «Explora vivo» por dentro (fase 2): css/ev/piel-juego-arrastra.css + juegos/arrastra/hud-ev.js. Marcado reordenado (panel lateral de
    vidrio, controles como <button>, tarjetas de nivel jv-choice); se conservan todos los ids y los onclick que usan game.js y las pruebas.
    El título propio pasó a h2 (el único h1 es el del HUD del marco); se quitaron las imágenes decorativas del cartel/título.
--}}
@extends('layouts.juego')

@section('slug', 'arrastra')
@section('mundo', 'montana')
@section('titulo', 'Arrastra y Suelta')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        @include('juegos.partials.terminar-css')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/arrastra/styles.css') }}">
        <script src="{{ asset_v('juegos/juegos/arrastra/panzoom.min.js') }}"></script>
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/arrastra/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del juego por dentro (fase 2). Después de los css del juego; piel-juego.css (marco) la sigue desde el layout. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-arrastra.css') }}">
@endpush

@section('juego')
    {{--
        HUD propio (fase 2): el temporizador nace aquí y public/juegos/juegos/arrastra/hud-ev.js lo MUEVE al hueco #hud-stats del
        marco conservando el id #contador (game.js lo actualiza). El puntaje de esta partida (8) es fijo y no se muestra.
    --}}
    <div data-hud-pieza hidden>
        <div class="jv-timer" id="ar-timer">
            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg>
            <span class="jv-timer__txt ev-num" id="contador" role="timer" aria-label="Tiempo restante">00:00</span>
            <div class="ev-progress jv-timer__bar" aria-hidden="true"><span class="ev-progress__bar"></span></div>
        </div>
    </div>

    <!-- Modal Bootstrap: categoría (las tarjetas las genera game.js dentro de #categoriesGrid) -->
    <div class="modal fade" id="categoryModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
        aria-labelledby="categoryModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title" id="categoryModalLabel">Selecciona una categoría</h2>
                </div>
                <div class="modal-body">
                    <div class="row row-cols-1 row-cols-md-2 g-3" id="categoriesGrid">
                        <!-- Las categorías se generarán dinámicamente -->
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal Bootstrap: nivel. Los onclick conservan selectNivel(4|2) = minutos de la partida. -->
    <div class="modal fade" id="nivelModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
        aria-labelledby="nivelModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title" id="nivelModalLabel">Selecciona un nivel</h2>
                </div>
                <div class="modal-body">
                    <div class="jv-choices">
                        <div class="nivel-container jv-choice" role="button" tabindex="0" aria-label="Nivel Principiante: 4 minutos para ubicar 8 puntos" onclick="selectNivel(4)">
                            <span class="jv-choice__box">
                                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                                <span class="jv-choice__name">Principiante</span>
                                <span class="jv-choice__desc">4 minutos · 8 puntos por ubicar</span>
                            </span>
                        </div>
                        <div class="nivel-container jv-choice" role="button" tabindex="0" aria-label="Nivel Experto: 2 minutos para ubicar 8 puntos" onclick="selectNivel(2)">
                            <span class="jv-choice__box">
                                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                                <span class="jv-choice__name">Experto</span>
                                <span class="jv-choice__desc">2 minutos · 8 puntos por ubicar</span>
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    {{-- Capa de las nubes decorativas que crea game.js (fija y recortada: no ensanchan la página). --}}
    <div id="nubes" class="ar-nubes" aria-hidden="true"></div>

    <div class="game-container ar-juego">
        <div class="game-content ar-grid">
            {{-- Mapa: #contenedorGameArea es el visor de Panzoom; #gameArea es el lienzo que se mueve y se amplía. --}}
            <section class="ar-mapa-col" aria-label="Mapa del juego">
                <div id="contenedorGameArea" class="ar-mapa">
                    <div class="game-area" id="gameArea">

                    </div>
                </div>
            </section>

            <aside class="ar-lateral ev-glass ev-glass--strong" aria-label="Piezas y controles">
                <h2 id="categoryTitle" class="ar-titulo">Arrastra y Suelta</h2>
                <p class="ar-ayuda">Arrastra cada nombre hasta su punto en el mapa.</p>

                <div class="options-container text-center">
                    <div class="row" id="optionsContainer">

                    </div>
                </div>

                {{-- Zoom y desplazamiento: eran <div> con imagen; ahora son <button> (mismos ids, game.js les pone el click). --}}
                <div class="ar-herramientas" role="group" aria-label="Acercar y mover el mapa">
                    <div class="zoomControls">
                        <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="zoomOut" aria-label="Alejar el mapa">
                            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-zoom-out"/></svg>
                        </button>
                        <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="zoomIn" aria-label="Acercar el mapa">
                            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-zoom-in"/></svg>
                        </button>
                    </div>
                    <div class="panControls">
                        <div class="panControlsContainer">
                            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panLeft" aria-label="Mover el mapa a la izquierda">
                                <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m14 6-6 6 6 6"/></svg>
                            </button>
                            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panUp" aria-label="Mover el mapa hacia arriba">
                                <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 14 6-6 6 6"/></svg>
                            </button>
                            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panDown" aria-label="Mover el mapa hacia abajo">
                                <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 10 6 6 6-6"/></svg>
                            </button>
                            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panRight" aria-label="Mover el mapa a la derecha">
                                <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m10 6 6 6-6 6"/></svg>
                            </button>
                        </div>
                    </div>
                </div>

                <div class="menu" role="group" aria-label="Menú del juego">
                    <button type="button" onclick="resetGame()" id="resetGame" class="ev-btn ev-btn--accent">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg>
                        Reiniciar
                    </button>
                    <button type="button" onclick="window.location.href='/juegos'" id="checkAnswers" class="ev-btn ev-btn--secondary">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg>
                        Salir
                    </button>
                </div>
            </aside>
        </div>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/juegos/arrastra/data.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/game.js') }}"></script>
        {{-- Después de game.js: mueve #contador al HUD del marco y da teclado a las tarjetas de categoría/nivel. --}}
        <script src="{{ asset_v('juegos/juegos/arrastra/hud-ev.js') }}"></script>
@endpush
