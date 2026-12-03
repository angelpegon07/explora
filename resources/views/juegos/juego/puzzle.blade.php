{{--
    Juego «puzzle» (Fase 13): migración de public/juegos/juegos/puzzle/index.html (se eliminó) a Blade.
    Rompecabezas. Usa Bootstrap 5.3 compartido, popper.min.js (public/vendor/popper) y jquery-ui.min.js (local) (en ese orden, tras jQuery).

    URL canónica: /juegos/juegos/puzzle/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.

    Piel «Explora vivo» por dentro (fase 2): css/ev/piel-juego-puzzle.css (la última hoja del juego) y juegos/juegos/puzzle/ev-puzzle.js
    (carga al final). Cambios de marcado respecto a la fase 1 (los ids de la lógica de script.js siguen igual):
      · El panel «Menú» (#tiempo, #btn_ayuda, #btn_reiniciar) pasa a `.pz-hud`: ev-puzzle.js lo MUEVE al hueco #hud-stats del HUD.
        #tiempo es ahora <span> (era <p>); script.js sigue escribiendo en él con .text().
      · #btn_salir (el «volver» propio, duplicado del flecha del HUD) se conserva OCULTO (`hidden`) porque portal.spec.js lo
        usa; su acción es la misma que la del botón del HUD.
      · Los botones pasan de `btn btn-primary rounded-circle` a `.ev-btn` (con icono de Font Awesome y texto).
      · Modales: nivel como tarjetas-botón con estrellas y descripción (jv-choice de la maqueta; mantienen #nivel1..3 y los
        onclick) y categoría con tarjetas-botón generadas por script.js. Se corrigen los atributos de Bootstrap 4
        (`data-backdrop`/`data-keyboard` no hacen nada en Bootstrap 5.3: con ellos el modal se cerraba al pulsar fuera y la
        partida quedaba sin tablero) por `data-bs-backdrop="static"` / `data-bs-keyboard="false"`, y `aria-hidden="false"` por `true`.
--}}
@extends('layouts.juego')

@section('slug', 'puzzle')
@section('mundo', 'desierto')
@section('titulo', 'Rompecabezas Interactivo')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/puzzle/styles.css') }}">
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <script src="{{ asset_v('vendor/popper/popper.min.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/puzzle/jquery-ui.min.js') }}"></script>
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/puzzle/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del puzzle: DESPUÉS de las hojas del juego (gana por orden y por especificidad); piel-juego.css la añade el layout al final. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-puzzle.css') }}">
@endpush

@section('juego')
    <div class="pz-juego">
        <div class="puzzle-container">
            <div class="contenedor_puzzle">
                <div id="puzzle-board"></div>
            </div>
            <div id="pieces-container" role="group" aria-label="Piezas sueltas del rompecabezas"></div>
        </div>
        <div id="message" class="message" role="status" aria-live="polite"></div>
    </div>

    {{--
        HUD propio: ev-puzzle.js lo traslada a #hud-stats (header#hud). Los ids (#tiempo, #btn_ayuda, #btn_reiniciar) son los de script.js.
        #btn_salir queda oculto (lo usa portal.spec.js); el «volver» visible es el del HUD del marco.
    --}}
    <div class="pz-hud" id="pz-hud">
        <div class="jv-timer pz-timer" role="group" aria-label="Tiempo transcurrido">
            <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-clock"/></svg>
            <span id="tiempo" class="jv-timer__txt">00:00</span>
        </div>
        <div class="pz-ctrl">
            <button type="button" id="btn_ayuda" class="ev-btn ev-btn--secondary ev-btn--sm pz-btn" aria-label="Ayuda: ver la imagen completa un momento (máximo 3 veces)">
                <i class="fas fa-eye" aria-hidden="true"></i><span class="pz-btn__txt">Ayuda</span>
            </button>
            <button type="button" id="btn_reiniciar" class="ev-btn ev-btn--secondary ev-btn--sm pz-btn" aria-label="Reiniciar el rompecabezas">
                <i class="fas fa-undo" aria-hidden="true"></i><span class="pz-btn__txt">Reiniciar</span>
            </button>
        </div>
        <button type="button" id="btn_salir" hidden tabindex="-1" onclick="window.location.href = '/juegos'">Volver al portal de juegos</button>
    </div>

    <!-- Modal: nivel (seleccionar_nivel(4|6|8) = piezas por lado) -->
    <div class="modal fade pz-modal" id="myModal" tabindex="-1" aria-labelledby="myModalLabel" aria-hidden="true"
        data-bs-backdrop="static" data-bs-keyboard="false">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
            <div class="modal-content">
                <div class="modal-body">
                    <p class="ev-eyebrow">Paso 2 de 2</p>
                    <h2 class="modal-title" id="myModalLabel">Selecciona el nivel de dificultad</h2>
                    <div class="pz-choices pz-choices--3">
                        <button type="button" class="pz-choice" id="nivel1" onclick="seleccionar_nivel(4)">
                            <span class="pz-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                            <span class="pz-choice__name">Principiante</span>
                            <span class="pz-choice__desc">16 piezas</span>
                        </button>
                        <button type="button" class="pz-choice" id="nivel2" onclick="seleccionar_nivel(6)">
                            <span class="pz-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                            <span class="pz-choice__name">Intermedio</span>
                            <span class="pz-choice__desc">36 piezas</span>
                        </button>
                        <button type="button" class="pz-choice" id="nivel3" onclick="seleccionar_nivel(8)">
                            <span class="pz-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                            <span class="pz-choice__name">Experto</span>
                            <span class="pz-choice__desc">64 piezas</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal: categoría (las tarjetas las genera elegir() de script.js dentro de #categorias) -->
    <div class="modal fade pz-modal" id="myModal2" tabindex="-1" aria-labelledby="myModal2Label" aria-hidden="true"
        data-bs-backdrop="static" data-bs-keyboard="false">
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
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/juegos/puzzle/script.js') }}"></script>
        {{-- Después de script.js: traslada el HUD propio y reescala el tablero si cambia la ventana (usa jQuery y los nodos que crea script.js). --}}
        <script src="{{ asset_v('juegos/juegos/puzzle/ev-puzzle.js') }}"></script>
@endpush
