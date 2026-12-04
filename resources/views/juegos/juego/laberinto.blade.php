{{--
    Juego «laberinto» (Fase 13): migración de public/juegos/juegos/laberinto/index.html (se eliminó) a Blade.
    Laberinto Espacial (nombre enviado a /api/resultados: «laberinto»). Datos en js/preguntas.json (fetch relativo). Estilo propio en estilo-pagina.css (antes <style> inline). El original traía un segundo <title> duplicado: se omite (el layout ya emite uno).

    URL canónica: /juegos/juegos/laberinto/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.

    Piel «Explora vivo» por dentro (fase 2): css/ev/piel-juego-laberinto.css (cargada la ÚLTIMA entre las hojas del juego) y
    juegos/juegos/laberinto/js/ev-laberinto.js (carga al final). Cambios de marcado respecto a la fase 1 (ids de la lógica intactos):
      · El bloque `.lab-hud` (temporizador #timer_text + aciertos #marcador1 + fallos #marcador2 + #play_pause + .replay) lo MUEVE
        ev-laberinto.js al hueco #hud-stats del HUD; la lógica de js2.js sigue escribiendo en los mismos nodos.
      · Un solo <h1> en la página (el del HUD): #timer_text pasó de <h1> a <span> y #pregunta_text de <h1> a <h2>.
      · Pausa/jugar, reiniciar y las flechas pasan de <div role="button"> con imagen de fondo a <button> con estilo .ev-btn
        (teclado nativo: antes un <div> no respondía a Enter/Espacio). Se quitó el estorbo `#timer` (cartel con imagen) y la bandera decorativa.
      · Modales: sin estilos en línea (los `!important` en línea no se pueden vencer desde una hoja), tarjetas de nivel como botones
        con estrellas y descripción (jv-choice de la maqueta) e id de etiqueta único por modal (antes ambos usaban `miModalLabel`).
--}}
@extends('layouts.juego')

@section('slug', 'laberinto')
@section('mundo', 'espacio')
@section('titulo', 'Laberinto Espacial')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/laberinto/css/css2.css') }}">
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/laberinto/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del laberinto: DESPUÉS de las hojas del juego (gana por orden y por especificidad) y antes de piel-juego.css (la añade el layout). --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-laberinto.css') }}">
@endpush

@section('juego')
<div id="contenedor_general" class="contenedor_general">
    <div class="game-container" id="game-container">
        <table id="mapa"></table>
        <img id="player" class="player" alt="Personaje del jugador" style="transform: rotate(45deg);" src="{{ asset('juegos/juegos/laberinto/css/mario.gif') }}">
    </div>

    <div class="lab-panel">
        {{-- Cruceta táctil: llama a mover_nave() de js2.js (las flechas del teclado siguen funcionando igual). --}}
        <div class="lab-dpad" role="group" aria-label="Mover la nave">
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--up" aria-label="Mover hacia arriba" onclick="mover_nave('ArrowUp')">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--left" aria-label="Mover a la izquierda" onclick="mover_nave('ArrowLeft')">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--right" aria-label="Mover a la derecha" onclick="mover_nave('ArrowRight')">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--down" aria-label="Mover hacia abajo" onclick="mover_nave('ArrowDown')">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
        </div>
        <p class="lab-hint ev-caption ev-soft">Flechas, cruceta o desliza el dedo.<span class="lab-hint__start"> Pulsa «Jugar» para empezar.</span> <span id="lab-destino" aria-live="polite"></span></p>
    </div>
</div>

{{--
    HUD propio: ev-laberinto.js lo traslada a #hud-stats (header#hud). Mientras no se mueva (sin JS) queda aquí, visible, y sigue siendo usable.
    Los ids (#timer_text, #marcador1, #marcador2, #play_pause) y la clase .replay son los que usa js2.js: no renombrar.
--}}
<div class="lab-hud" id="lab-hud">
    <div class="jv-timer lab-timer" role="group" aria-label="Tiempo restante">
        <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-clock"/></svg>
        <span id="timer_text" class="jv-timer__txt">5:00</span>
        <div class="ev-progress jv-timer__bar" aria-hidden="true"><span class="ev-progress__bar"></span></div>
    </div>
    <div class="lab-score lab-score--ok" role="group" aria-label="Aciertos">
        <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-check-circle"/></svg>
        <div id="marcador1">0</div>
    </div>
    <div class="lab-score lab-score--bad" role="group" aria-label="Fallos">
        <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-x-circle"/></svg>
        <div id="marcador2">0</div>
    </div>
    <div class="lab-score lab-score--lives" id="lab-vidas" role="group" aria-label="Vidas: 3">
        <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z" fill="currentColor" stroke="none"/></svg>
        <div id="marcador_vidas">3</div>
    </div>
    <div class="lab-ctrl">
        {{-- Las clases .play / .pausa las alterna playPause() de js2.js: el icono y el texto cambian por CSS según la clase. --}}
        <button type="button" class="ev-btn ev-btn--sm lab-play play" id="play_pause" onclick="playPause()" aria-label="Jugar">
            <svg class="ev-icon lab-play__ic lab-play__ic--play" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-play"/></svg>
            <svg class="ev-icon lab-play__ic lab-play__ic--pause" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M9 6v12M15 6v12" stroke-width="3"/></svg>
            <span class="lab-play__txt lab-play__txt--play">Jugar</span>
            <span class="lab-play__txt lab-play__txt--pause">Pausa</span>
        </button>
        <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm replay" onclick="replay()" aria-label="Reiniciar: volver al menú principal">
            <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-refresh"/></svg>
        </button>
    </div>
</div>


{{-- Pregunta de la nave: js2.js la desliza (left) sobre el mapa. Mismos ids que antes; #pregunta_text ahora es <h2>. --}}
<div class="pregunta" id="pregunta">
    <div class="contenedor_pregunta">
        <img class="lab-nave" src="{{ asset('juegos/juegos/laberinto/css/nave2.webp') }}" alt="">
        <div class="contenedor_respuesta lab-q ev-glass ev-glass--strong">
            <img src="{{ asset('juegos/juegos/laberinto/css/perdio.png') }}" id="perdio_gano" alt="">
            <h2 id="pregunta_text">Pregunta</h2>
            <div id="opciones_container" class="lab-opts"></div>
        </div>
    </div>
</div>

<!-- Modal: nivel -->
<div class="modal fade lab-modal" id="miModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-labelledby="miModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
            <div class="modal-body">
                <p class="ev-eyebrow">Paso 2 de 2</p>
                <h2 class="modal-title" id="miModalLabel">Selecciona un nivel</h2>
                <div class="lab-choices lab-choices--2">
                    <button type="button" class="card_nivel lab-choice" onclick="seleccionar_nivel(1)">
                        <span class="lab-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                        <span class="lab-choice__name">Principiante</span>
                        <span class="lab-choice__desc">4 naves lentas · 3 vidas</span>
                    </button>
                    <button type="button" class="card_nivel lab-choice" onclick="seleccionar_nivel(2)">
                        <span class="lab-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                        <span class="lab-choice__name">Experto</span>
                        <span class="lab-choice__desc">5 naves rápidas · 3 vidas</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>


<!-- Modal: categoría (las tarjetas las genera cargarCategorias() de js2.js dentro de #categorias_container) -->
<div class="modal fade lab-modal" id="miModal2" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-labelledby="miModal2Label" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-xl">
        <div class="modal-content">
            <div class="modal-body">
                <p class="ev-eyebrow">Paso 1 de 2</p>
                <h2 class="modal-title" id="miModal2Label">Selecciona una categoría</h2>
                <div class="lab-choices lab-choices--cat" id="categorias_container"></div>
            </div>
        </div>
    </div>
</div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/js/ev-azar.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/js2.js') }}"></script>
        {{-- Después de js2.js: traslada el HUD propio y ajusta el tamaño de celda (necesita las funciones y variables de js2.js). --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/ev-laberinto.js') }}"></script>
@endpush
