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
      · El HUD propio (temporizador #timer_text, aciertos #marcador1, fallos #marcador2, vidas, #play_pause y .replay) va en
        @section('hud'): el marco lo imprime dentro de #hud-stats y lab-juego.js escribe en esos nodos.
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
        {{-- Temas y preguntas: lab-juego.js los pide al final de la carga; así ya están. --}}
        <link rel="preload" as="fetch" href="{{ asset('juegos/juegos/laberinto/js/preguntas.json') }}" crossorigin>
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

{{--
    HUD propio: el marco lo pone en #hud-stats ya desde el servidor. Antes lo movía ev-laberinto.js al final de la carga y, mientras
    bajaba Phaser, se veía fuera de sitio. Ids (#timer_text, #marcador1, #marcador2, #play_pause) y .replay: los usa lab-juego.js, no renombrar.
--}}
@section('hud_clase', 'lab-hud-stats')
@section('hud')
    <div class="jv-timer lab-timer" role="group" aria-label="Tiempo restante">
        <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-clock"/></svg>
        <span id="timer_text" class="jv-timer__txt">05:00</span>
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
        {{-- Las clases .play / .pausa las alterna lab-juego.js según el estado de la partida: el icono y el texto cambian por CSS según la clase. --}}
        <button type="button" class="ev-btn ev-btn--sm lab-play play" id="play_pause" onclick="playPause()" aria-label="Jugar">
            <svg class="ev-icon lab-play__ic lab-play__ic--play" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-play"/></svg>
            <svg class="ev-icon lab-play__ic lab-play__ic--pause" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M9 6v12M15 6v12" stroke-width="3"/></svg>
            <span class="lab-play__txt lab-play__txt--play">Jugar</span>
            <span class="lab-play__txt lab-play__txt--pause">Pausa</span>
        </button>
        <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm replay" onclick="replay()" aria-label="Reiniciar: volver al menú principal" hidden>
            <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-refresh"/></svg>
        </button>
    </div>
@endsection

@section('juego')
<div id="contenedor_general" class="contenedor_general">
    <div class="game-container" id="game-container">
        {{-- Tablero: lo dibuja Phaser (lab-escena.js). Lo que hay que saber para jugar está también en texto: #lab-destino, vidas, disparos. --}}
        <div id="lab-juego" class="lab-juego" tabindex="-1" role="img" aria-label="Laberinto con tu nave, los ovnis y el portal de destino"></div>
    </div>

    <div class="lab-panel">
        {{-- Cruceta: lab-juego.js lee data-dir (mantener pulsado = seguir avanzando). --}}
        <div class="lab-dpad" role="group" aria-label="Mover la nave">
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--up" aria-label="Mover hacia arriba" data-dir="arriba">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--left" aria-label="Mover a la izquierda" data-dir="izquierda">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--right" aria-label="Mover a la derecha" data-dir="derecha">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-dir lab-dir--down" aria-label="Mover hacia abajo" data-dir="abajo">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
            </button>
        </div>
        <div class="lab-armas">
            <button type="button" class="lab-fuego" id="btn-disparar" aria-label="Disparar láser. Disparos: 3">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 8-12h-6z"/></svg>
                <span aria-hidden="true">Láser <b id="lab-municion">3</b></span>
                <span class="lab-carga" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon lab-sonido" id="btn-sonido" aria-label="Silenciar el sonido" aria-pressed="false">
                <svg class="ev-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="lab-sonido__on" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/><path class="lab-sonido__off" d="m17 9 5 6m0-6-5 6"/></svg>
            </button>
        </div>
        <p class="lab-hint ev-caption ev-soft"><span class="lab-hint__start">Muévete con las flechas, la cruceta o el dedo; dispara con Espacio. Pulsa «Jugar» para empezar. </span><span id="lab-destino" aria-live="polite"></span> <span id="lab-aviso" role="status"></span></p>
    </div>
</div>

{{-- Pregunta de la nave: entra por la izquierda (`is-abierta`) y sale por la derecha (`is-saliendo`); lo maneja lab-juego.js. También muestra el final de la partida. --}}
<div class="pregunta" id="pregunta" aria-hidden="true">
    <div class="contenedor_pregunta">
        <span class="lab-nave" aria-hidden="true"><canvas width="256" height="256"></canvas></span>
        <div class="contenedor_respuesta lab-q ev-glass ev-glass--strong">
            <img src="{{ asset('juegos/juegos/laberinto/css/perdio.png') }}" id="perdio_gano" alt="" fetchpriority="low">
            <h2 id="pregunta_text" tabindex="-1">Pregunta</h2>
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
                <h2 class="modal-title" id="miModalLabel">Elige tu nave</h2>
                <div class="lab-choices lab-choices--2">
                    <button type="button" class="card_nivel lab-choice lab-choice--1" data-nivel="1">
                        <canvas class="lab-hangar" data-nivel="1" width="256" height="256" aria-hidden="true"></canvas>
                        <span class="lab-rotulo">
                            <span class="lab-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                            <span class="lab-choice__name">Principiante</span>
                            <span class="lab-choice__desc">4 ovnis lentos · 3 vidas</span>
                        </span>
                    </button>
                    <button type="button" class="card_nivel lab-choice lab-choice--2" data-nivel="2">
                        <canvas class="lab-hangar" data-nivel="2" width="256" height="256" aria-hidden="true"></canvas>
                        <span class="lab-rotulo">
                            <span class="lab-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                            <span class="lab-choice__name">Experto</span>
                            <span class="lab-choice__desc">5 ovnis rápidos · 3 vidas</span>
                        </span>
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>


<!-- Modal: tema (las tarjetas las genera lab-juego.js dentro de #categorias_container) -->
<div class="modal fade lab-modal" id="miModal2" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-labelledby="miModal2Label" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-xl">
        <div class="modal-content">
            <div class="modal-body">
                <p class="ev-eyebrow">Paso 1 de 2</p>
                <h2 class="modal-title" id="miModal2Label">Elige un tema</h2>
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
        <script src="{{ asset_v('vendor/phaser/phaser.min.js') }}"></script>
        <script src="{{ asset_v('vendor/howler/howler.min.js') }}"></script>
        {{-- Motor: mapas y reglas (sin DOM), arte y escena (Phaser), sonido (Howler) y, al final, lo que los une con la página. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-escena.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-naves.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-sonido.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-juego.js') }}"></script>
        {{-- Mantiene al día la barra de tiempo del HUD y el botón jugar/pausa. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/ev-laberinto.js') }}"></script>
@endpush
