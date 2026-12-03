{{--
    Juego «completa» (Fase 13): migración de public/juegos/juegos/completa/index.html (se eliminó) a Blade.
    Completa la oración. Datos en completa.json; la fuente TitanOne se carga desde completa/fuente/. El original traía un segundo <title> duplicado: se omite.

    URL canónica: /juegos/juegos/completa/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Fase 2 (piel por dentro): el juego usa el lenguaje de la maqueta docs/mockups/explora-vivo/juego.html: tarjetas `jv-choice` (categoría y nivel; las crea script.js),
    tarjeta de pregunta `jv-q` con hueco `jv-blank`, opciones `jv-opt` y retroalimentación `jv-feedback`. El contador de pregunta, el puntaje y el reloj viven
    en `#cmp-hud-origen` (oculto) y juegos/juegos/completa/piel.js los MUEVE a `#hud-stats` del marco al empezar la partida (los ids originales se conservan,
    así que script.js sigue actualizándolos). Un único <h1> por página: el del HUD; los títulos de sección son <h2>.
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.
--}}
@extends('layouts.juego')

@section('slug', 'completa')
@section('mundo', 'desierto')
@section('titulo', 'Completa la Oración')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/completa/styles.css') }}">
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/completa/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del interior del juego (fase 2): ACOTADA a main[data-juego="completa"]; va después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-completa.css') }}">
@endpush

@section('juego')
    <div class="cmp-escena">
        {{--
            Estadísticas de la partida (contador de pregunta, puntaje, reloj). Nacen aquí, ocultas, y piel.js
            las mueve a #hud-stats del HUD del marco cuando empieza la partida. Mantienen sus ids originales
            (#pregunta-actual-numero, #puntuacion-numero, #puntuacion) porque script.js los actualiza.
        --}}
        <div id="cmp-hud-origen" hidden>
            <p class="pregunta-counter jv-hudtxt">Pregunta <span id="pregunta-actual-numero" class="ev-num">1</span> de 10</p>
            <div class="jv-score" id="puntuacion">
                <svg class="jv-star-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>
                <span class="jv-score__lbl">Puntaje</span>
                <span id="puntuacion-numero" class="ev-num">0</span>
            </div>
            <div class="jv-timer cmp-reloj">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg>
                <span class="jv-timer__txt ev-num" id="cmp-reloj-txt" role="timer" aria-label="Tiempo de juego">0:00</span>
            </div>
        </div>

        <!-- Sección de Categorías -->
        <section id="seccion-categorias" class="seccion jv-prep" aria-labelledby="cmp-titulo-categorias">
            <div class="jv-prep__panel ev-glass ev-glass--strong">
                <header class="jv-prep__head">
                    <p class="ev-eyebrow">Prepárate</p>
                    <h2 id="cmp-titulo-categorias">Selecciona una categoría</h2>
                    <p class="ev-soft">Completa la oración con la respuesta correcta: cada acierto vale 10 puntos.</p>
                </header>
                <div id="categorias-container" class="categorias jv-choices jv-choices--cat" role="group" aria-labelledby="cmp-titulo-categorias">
                    <!-- Las categorías se cargarán dinámicamente aquí -->
                </div>
                <div class="jv-prep__actions">
                    <button id="btn-volver" type="button" onclick="location.href = '/juegos'" class="ev-btn ev-btn--secondary">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver al portal
                    </button>
                </div>
            </div>
        </section>

        <!-- Sección de Niveles -->
        <section id="seccion-niveles" class="seccion jv-prep oculto" aria-labelledby="cmp-titulo-niveles">
            <div class="jv-prep__panel ev-glass ev-glass--strong">
                <header class="jv-prep__head">
                    <p class="ev-eyebrow">Un paso más</p>
                    <h2 id="cmp-titulo-niveles">Selecciona un nivel</h2>
                    <p class="ev-soft">Diez preguntas al azar de la categoría elegida.</p>
                </header>
                <div id="niveles-container" class="niveles jv-choices jv-choices--2" role="group" aria-labelledby="cmp-titulo-niveles">
                    <!-- Los niveles se cargarán dinámicamente aquí -->
                </div>
            </div>
        </section>

        <!-- Sección del Juego -->
        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="jv-q ev-glass ev-glass--strong">
                <div class="jv-q__top">
                    <p class="jv-q__count" id="cmp-contexto"></p>
                    <ol class="jv-pips" id="cmp-pips" aria-hidden="true"></ol>
                </div>
                <div class="pregunta-container">
                    <p id="pregunta-actual" class="jv-q__sentence"></p>
                </div>
                <div id="opciones-container" class="opciones-container jv-opts" role="group" aria-label="Opciones de respuesta"></div>
                <div class="jv-feedback">
                    <p class="jv-feedback__msg" id="cmp-feedback" role="status" aria-live="polite" aria-atomic="true"></p>
                    {{-- Sin uso visible: script.js avanza solo tras responder; se conserva por compatibilidad (id y estado `disabled`). --}}
                    <button id="btn-siguiente" type="button" class="btn-siguiente ev-btn" disabled hidden>Siguiente</button>
                </div>
                <p class="jv-q__hint ev-caption">Arrastra la respuesta al hueco, o elígela con un clic o con las teclas <kbd>1</kbd>–<kbd>4</kbd>.</p>
                {{-- script.js muestra/oculta este bloque con la clase `oculto` al empezar y terminar la partida (también lo usa piel.js). --}}
                <div class="game-header oculto">
                    <button id="btn-actualizar" type="button" class="ev-btn ev-btn--secondary ev-btn--sm">
                        <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Reiniciar
                    </button>
                    <button id="btn-volver-juego" type="button" onclick="location.href = '/juegos'" class="ev-btn ev-btn--ghost ev-btn--sm">
                        <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Salir
                    </button>
                </div>
            </div>
        </section>

        <!-- Sección de Resultados -->
        <section id="seccion-resultados" class="seccion jv-prep oculto" aria-labelledby="cmp-titulo-resultados">
            <div class="jv-prep__panel ev-glass ev-glass--strong cmp-resultados">
                <h2 id="cmp-titulo-resultados">¡Juego terminado!</h2>
                <p id="resultado-final" class="cmp-resultado-texto"></p>
                <div class="jv-prep__actions">
                    <button id="btn-reiniciar" type="button" class="btn-reiniciar ev-btn ev-btn--lg">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Jugar de nuevo
                    </button>
                    <button id="btn-volver-final" type="button" onclick="location.href = '/juegos'" class="btn-reiniciar ev-btn ev-btn--secondary ev-btn--lg">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver
                    </button>
                </div>
            </div>
        </section>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/juegos/completa/script.js') }}"></script>
        {{-- Después de script.js: usa sus funciones globales (soltarOpcion) y sus ids; mueve el HUD y da accesibilidad a las opciones. --}}
        <script src="{{ asset_v('juegos/juegos/completa/piel.js') }}"></script>
@endpush
