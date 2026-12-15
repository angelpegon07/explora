{{--
    Juego «arrastra» (Fase 13): migración de public/juegos/juegos/arrastra/index.html (se eliminó) a Blade.
    «Ubica los puntos» (antes «Arrastra y suelta»). No carga pantalla_completa.css (solo el .js), a diferencia de los demás; se conserva.

    «Tableros» (2026-12-12): el juego pasa a una escena de Phaser 4. Datos en data.js (sin cambios); reglas en js/ub-partida.js
    (sin DOM: 8 puntos al azar, acierto si se suelta a menos de 0,1 del punto correcto); tablero, listones y etiquetas pintados
    con Canvas por js/ub-tableros.js (un tablero distinto por mundo); escena en js/ub-escena.js (arrastre con ratón y dedo,
    zoom, efectos) y js/ub-juego.js (ventanas, reloj del HUD, sonido, fondo vivo y la ventana final común). Ya no se cargan
    game.js, hud-ev.js, panzoom.min.js ni styles.css (se borraron). Piel: css/ev/piel-juego-arrastra.css y ub-cursores.css.

    URL canónica: /juegos/juegos/arrastra/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.
    El reloj sale del servidor en @section('hud'). Se conservan los ids #contador, #categoryModal, #nivelModal, #resetGame y
    #checkAnswers y los onclick selectNivel(4|2). El título propio es un h2 oculto (el único h1 es el del HUD del marco).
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
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/arrastra/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del juego por dentro (fase 2). Después de los css del juego; piel-juego.css (marco) la sigue desde el layout. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-arrastra.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/ub-cursores.css') }}">
@endpush

@section('hud_clase', 'ub-hud-stats')
@section('hud')
    <div class="jv-timer" id="ar-timer">
        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg>
        <span class="jv-timer__txt ev-num" id="contador" role="timer" aria-label="Tiempo restante">00:00</span>
        <div class="ev-progress jv-timer__bar" aria-hidden="true"><span class="ev-progress__bar"></span></div>
    </div>
@endsection

@section('juego')
    <!-- Ventana de tema: las tarjetas (<button>) las pinta ub-juego.js dentro de #categoriesGrid. -->
    <div class="modal fade ub-modal" id="categoryModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
        aria-labelledby="categoryModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-body">
                    <p class="ev-eyebrow">Paso 1 de 2</p>
                    <h2 class="modal-title" id="categoryModalLabel">Selecciona un tema</h2>
                    <div class="ub-temas" id="categoriesGrid"></div>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal Bootstrap: nivel. Los onclick conservan selectNivel(4|2) = minutos de la partida (lo define ub-juego.js). -->
    <div class="modal fade ub-modal" id="nivelModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
        aria-labelledby="nivelModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-body">
                    <p class="ev-eyebrow">Paso 2 de 2</p>
                    <h2 class="modal-title" id="nivelModalLabel">Selecciona un nivel</h2>
                    <div class="jv-choices">
                        <button type="button" class="nivel-container jv-choice" aria-label="Nivel Principiante: 4 minutos para ubicar 8 puntos" onclick="selectNivel(4)">
                            <span class="jv-choice__box">
                                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                                <span class="jv-choice__name">Principiante</span>
                                <span class="jv-choice__desc">4 minutos · 8 puntos por ubicar</span>
                            </span>
                        </button>
                        <button type="button" class="nivel-container jv-choice" aria-label="Nivel Experto: 2 minutos para ubicar 8 puntos" onclick="selectNivel(2)">
                            <span class="jv-choice__box">
                                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                                <span class="jv-choice__name">Experto</span>
                                <span class="jv-choice__desc">2 minutos · 8 puntos por ubicar</span>
                            </span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    {{--
        Escenario (2026-12-12, «Tableros»): la escena de Phaser (ub-escena.js) se dibuja en #ub-lienzo con la proporción de
        .ub-escenario (16:9, o 900:1400 en pantallas más altas que anchas). Los botones son de la página, ENCIMA del lienzo:
        ub-juego.js los coloca sobre el marco (zoom y flechas) y bajo las etiquetas (menú). #ub-mensaje anuncia aciertos y fallos.
    --}}
    <div class="ub-juego">
        <h2 id="categoryTitle" class="visually-hidden">Ubica los puntos</h2>
        <div class="ub-escenario" id="ub-escenario">
            <div id="ub-lienzo" role="img" aria-label="Mapa clavado en el tablero y etiquetas por ubicar"></div>
            <div class="ub-herramientas" role="group" aria-label="Acercar y mover el mapa">
                <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="zoomIn" aria-label="Acercar el mapa">
                    <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-zoom-in"/></svg>
                </button>
                <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="zoomOut" aria-label="Alejar el mapa">
                    <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-zoom-out"/></svg>
                </button>
                <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panUp" aria-label="Ver más arriba del mapa">
                    <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 14 6-6 6 6"/></svg>
                </button>
                <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panLeft" aria-label="Ver más a la izquierda del mapa">
                    <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m14 6-6 6 6 6"/></svg>
                </button>
                <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panRight" aria-label="Ver más a la derecha del mapa">
                    <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m10 6 6 6-6 6"/></svg>
                </button>
                <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon" id="panDown" aria-label="Ver más abajo del mapa">
                    <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 10 6 6 6-6"/></svg>
                </button>
            </div>
            <div class="ub-menu" role="group" aria-label="Menú del juego">
                <button type="button" id="resetGame" class="ev-btn ev-btn--accent" hidden>
                    <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg>
                    Reiniciar
                </button>
                <button type="button" onclick="window.location.href='/juegos'" id="checkAnswers" class="ev-btn ev-btn--secondary">
                    <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg>
                    Salir
                </button>
            </div>
        </div>
        <p id="ub-mensaje" class="visually-hidden" aria-live="polite"></p>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('vendor/phaser/phaser.min.js') }}"></script>
        <script src="{{ asset_v('vendor/howler/howler.min.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/data.js') }}"></script>
        {{-- Reglas (sin DOM), pintor de tableros (Canvas), escena (Phaser) y, al final, lo que los une con la página. --}}
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-tableros.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-escena.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-juego.js') }}"></script>
@endpush
