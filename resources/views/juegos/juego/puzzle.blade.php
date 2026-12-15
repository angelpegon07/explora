{{--
    Juego «puzzle» — Rompecabezas «Taller» (2026-12-11), rehecho con Phaser 4. Diseño: docs/superpowers/specs/2026-12-11-rompecabezas-taller-design.md.

    El tablero (marco con el material del mundo, imagen tenue para orientar) y la mesa de madera con las piezas los dibuja
    Phaser dentro de #pz-lienzo (js/pz-escena.js). Las piezas tienen pestañas (js/pz-cortes.js), se pintan con Canvas
    (js/pz-arte.js) y las reglas viven en js/pz-partida.js; js/pz-juego.js lo une con la página y con el fondo vivo de
    la nave (lab-fondo.js). Cada pieza solo encaja en su casilla; las 3 ayudas y el envío del resultado son los de siempre.
    estilo-pagina.css solo conserva los colores de la ventana final; el resto del aspecto está en css/ev/piel-juego-puzzle.css.

    URL canónica: /juegos/juegos/puzzle/ (CON barra final): categorias.json, las imágenes y los sonidos se piden relativos a ella.
    Ids que usan las pruebas y el resto del portal: #tiempo, #btn_ayuda, #btn_reiniciar, #btn_salir (oculto; portal.spec.js),
    #myModal2 (categoría, tarjetas .contenedor_categoria en #categorias), #myModal (nivel, #nivel1..3), #message (texto para
    lector de pantalla con las piezas que faltan). Con ?pz-prueba=1, pz-juego.js expone window.PzDebug.
--}}
@extends('layouts.juego')

@section('slug', 'puzzle')
@section('mundo', 'desierto')
@section('titulo', 'Rompecabezas Interactivo')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        {{-- Categorías: pz-juego.js las pide al final de la carga; así ya están. --}}
        <link rel="preload" as="fetch" href="{{ asset('juegos/juegos/puzzle/categorias.json') }}" crossorigin>
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        {{-- Piel del rompecabezas: antes de piel-juego.css (la añade el layout al final). --}}
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/puzzle/estilo-pagina.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-puzzle.css') }}">
@endpush

{{-- HUD propio: el marco lo imprime ya dentro de #hud-stats (sin esperar a ningún script). --}}
@section('hud_clase', 'pz-hud-stats')
@section('hud')
    <div class="jv-timer pz-timer" role="group" aria-label="Tiempo transcurrido">
        <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-clock"/></svg>
        <span id="tiempo" class="jv-timer__txt">00:00</span>
    </div>
    <div class="pz-ctrl">
        <button type="button" id="btn_ayuda" class="ev-btn ev-btn--secondary ev-btn--sm pz-btn" aria-label="Ayuda: ver la imagen completa (quedan 3)" disabled>
            <i class="fas fa-eye" aria-hidden="true"></i><span class="pz-btn__txt">Ayuda</span>
        </button>
        <button type="button" id="btn_reiniciar" class="ev-btn ev-btn--secondary ev-btn--sm pz-btn" aria-label="Reiniciar el rompecabezas" hidden>
            <i class="fas fa-undo" aria-hidden="true"></i><span class="pz-btn__txt">Reiniciar</span>
        </button>
    </div>
    <button type="button" id="btn_salir" hidden tabindex="-1" onclick="window.location.href = '/juegos'">Volver al portal de juegos</button>
@endsection

@section('juego')
    <div class="pz-juego">
        <div id="pz-lienzo" class="pz-lienzo" tabindex="-1" role="img" aria-label="Rompecabezas: el marco con la imagen y la mesa con las piezas"></div>
        <p id="message" class="ev-sr-only" role="status" aria-live="polite"></p>
    </div>

    <!-- Modal: nivel (piezas por lado: 4, 6 u 8) -->
    <div class="modal fade pz-modal" id="myModal" tabindex="-1" aria-labelledby="myModalLabel" aria-hidden="true" data-bs-backdrop="static" data-bs-keyboard="false">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
            <div class="modal-content">
                <div class="modal-body">
                    <p class="ev-eyebrow">Paso 2 de 2</p>
                    <h2 class="modal-title" id="myModalLabel">Selecciona el nivel de dificultad</h2>
                    <div class="pz-choices pz-choices--3">
                        @foreach ([[1, 4, 'Principiante', 16], [2, 6, 'Intermedio', 36], [3, 8, 'Experto', 64]] as [$k, $n, $nombre, $piezas])
                            <button type="button" class="pz-choice" id="nivel{{ $k }}" data-n="{{ $n }}">
                                <span class="pz-muestra" aria-hidden="true"></span>
                                <span class="pz-rotulo">
                                    <span class="pz-choice__stars" aria-hidden="true">@for ($i = 0; $i < $k; $i++)<svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg>@endfor</span>
                                    <span class="pz-choice__name">{{ $nombre }}</span>
                                    <span class="pz-choice__desc">{{ $piezas }} piezas</span>
                                </span>
                            </button>
                        @endforeach
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal: categoría (las tarjetas las pinta pz-juego.js en #categorias) -->
    <div class="modal fade pz-modal" id="myModal2" tabindex="-1" aria-labelledby="myModal2Label" aria-hidden="true" data-bs-backdrop="static" data-bs-keyboard="false">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-xl">
            <div class="modal-content">
                <div class="modal-body">
                    <p class="ev-eyebrow">Paso 1 de 2</p>
                    <h2 class="modal-title" id="myModal2Label">Selecciona una categoría</h2>
                    <div class="pz-choices pz-choices--cat" id="categorias"></div>
                </div>
            </div>
        </div>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('vendor/phaser/phaser.min.js') }}"></script>
        <script src="{{ asset_v('vendor/howler/howler.min.js') }}"></script>
        {{-- Motor: cortes y reglas (sin DOM), pintor (Canvas), escena (Phaser) y, al final, lo que los une con la página. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/puzzle/js/pz-cortes.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/puzzle/js/pz-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/puzzle/js/pz-arte.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/puzzle/js/pz-escena.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/puzzle/js/pz-juego.js') }}"></script>
@endpush
