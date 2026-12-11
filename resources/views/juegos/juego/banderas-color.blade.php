{{--
    Juego «banderas-color» (Fase 13): migración de public/juegos/juegos/banderas-color/index.html (se eliminó) a Blade.
    Pinta la bandera / Adivina la bandera. Usa SU PROPIO Bootstrap 4.6.2 + jQuery 3.7.1 + SweetAlert 11.17 (carpeta bootstrap/; jQuery, SweetAlert y Popper salen de public/vendor, compartidos con el resto del sitio), NO el Bootstrap 5.3 compartido. El original declaraba <html lang="en">; el layout usa lang="es" (el contenido está en español).

    URL canónica: /juegos/juegos/banderas-color/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Taller temático (2026-12): script.js lleva las dos partidas; js/bnd-tela.js las banderas de tela que ondean y se pintan, y js/bnd-taller.js los
    recipientes, pinceles y sonidos de cada mundo. El fondo es el paisaje SVG vivo de js/ev/paisajes.js con las figuras que reaccionan de lab-fondo.js;
    los materiales de ventanas y letreros salen de lab-arte.js (los dos últimos, del laberinto). El HUD propio nace en las plantillas ocultas
    `#bnd-hud-pinta` / `#bnd-hud-adivina` y script.js mueve sus nodos a `#hud-stats` al elegir el juego. Un único <h1>: el del HUD.
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.
--}}
@extends('layouts.juego')

@section('slug', 'banderas-color')
@section('mundo', 'aula')
@section('titulo', 'La Bandera de Colombia')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/banderas-color/bootstrap/bootstrap.min.css') }}">
        <script src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/banderas-color/bootstrap/bootstrap.bundle.min.js') }}"></script>
        <script src="{{ asset_v('vendor/popper/popper.min.js') }}"></script>
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/banderas-color/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del interior del juego (fase 2): ACOTADA a main[data-juego="banderas-color"]; va después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/paisajes.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-banderas.css') }}">
@endpush

@section('juego')
    {{--
        Estadísticas de cada juego. Ocultas aquí; script.js las mueve a #hud-stats al elegir el juego. Los ids son los originales.
    --}}
    <div id="bnd-hud-pinta" hidden>
        <p class="jv-hudtxt">Pregunta <span id="pregunta" class="ev-num"></span> de 10</p>
        <div class="ev-progress jv-timer__bar" id="bnd-barra-pinta" aria-hidden="true"><span class="ev-progress__bar"></span></div>
        <div class="bnd-marcador bnd-marcador--bien"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check-circle"/></svg><span class="ev-sr-only">Bien:</span><span id="correctas_pinta" class="ev-num">0</span></div>
    </div>
    <div id="bnd-hud-adivina" hidden>
        <p class="jv-hudtxt">Bandera <span id="pregunta_adivina" class="ev-num"></span>/10</p>
        <div class="jv-timer" id="bnd-reloj">
            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg>
            <span class="ev-sr-only">Tiempo restante:</span>
            <span class="jv-timer__txt ev-num" id="timer_text_adivina" role="timer">05:00</span>
            <div class="ev-progress jv-timer__bar" id="bnd-barra-adivina" aria-hidden="true"><span class="ev-progress__bar"></span></div>
        </div>
        <div class="bnd-marcador bnd-marcador--bien"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check-circle"/></svg><span class="ev-sr-only">Bien:</span><span id="correctas_adivina" class="ev-num">0</span></div>
        <div class="bnd-marcador bnd-marcador--mal"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-x-circle"/></svg><span class="ev-sr-only">Mal:</span><span id="incorrectas_adivina" class="ev-num">0</span></div>
    </div>

    <div class="bnd-escena">
        <!-- Pinta la bandera -->
        <div id="contenedor_juego1" class="bnd-juego bnd-pinta" hidden>
            <div class="bnd-letrero">
                <h2 class="bnd-titulo">Pinta la bandera de <span class="bnd-resalte" id="departamento"></span></h2>
                <div class="bnd-herramientas">
                    <button type="button" class="bnd-reiniciar ev-btn ev-btn--secondary ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Reiniciar</button>
                    <a href="/juegos" class="ev-btn ev-btn--secondary ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Salir</a>
                </div>
            </div>
            <div class="bnd-vitrina">
                <ol class="bnd-avance" aria-hidden="true"></ol>
                <div class="bnd-patio">
                    <div class="bnd-bandera">
                        <div class="bnd-asta" aria-hidden="true"></div>
                        <div class="contenedor" id="contenedor_bandera"></div>
                    </div>
                    <div class="botones">
                        <button id="boton_validar" type="button" class="ev-btn ev-btn--success"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Validar</button>
                        <button id="boton_limpiar" type="button" class="ev-btn ev-btn--secondary"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Limpiar</button>
                        <button id="boton_siguiente" type="button" class="ev-btn ev-btn--success" hidden>Siguiente <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg></button>
                    </div>
                </div>
                <p class="bnd-mensaje" id="bnd-mensaje-pinta"></p>
            </div>
            <div class="bnd-repisa">
                <div class="paleta-colores" role="group" aria-label="Paleta de colores"></div>
                <p class="bnd-ayuda">Toca un color y después una franja, o arrastra el color hasta la bandera.</p>
            </div>
        </div>

        <!-- Adivina la bandera -->
        <div id="contenedor_juego2" class="bnd-juego bnd-adivina" hidden>
            <div class="bnd-letrero">
                <h2 class="bnd-titulo">¿Cuál es la bandera de <span class="bnd-resalte" id="departamento_adivinar"></span>?</h2>
                <div class="bnd-herramientas">
                    <button type="button" class="bnd-reiniciar ev-btn ev-btn--secondary ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Reiniciar</button>
                    <a href="/juegos" class="ev-btn ev-btn--secondary ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Salir</a>
                </div>
            </div>
            <div class="bnd-vitrina">
                <ol class="bnd-avance" aria-hidden="true"></ol>
                <div id="contenedor_banderas_row" role="group" aria-label="Banderas para elegir"></div>
                <p class="bnd-mensaje" id="bnd-mensaje-adivina"></p>
            </div>
        </div>
    </div>

    {{-- Pincel que sigue al puntero y acompaña el arrastre de un color --}}
    <div id="bnd-pincel" aria-hidden="true"><span class="bnd-pincel"></span></div>

    <!-- The Modal: elección del tipo de juego. data-focus="false": Bootstrap no atrapa el foco (el HUD del marco sigue usable); script.js enfoca la primera tarjeta -->
    <div class="modal fade" id="myModal" tabindex="-1" role="dialog" aria-labelledby="bnd-modal-titulo" data-backdrop="static" data-keyboard="false" data-focus="false">
        <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content">
                <div class="modal-body">
                    <p class="ev-eyebrow">Taller de banderas</p>
                    <h2 class="modal-title" id="bnd-modal-titulo">¿A qué quieres jugar?</h2>
                    <div class="bnd-modos">
                        <button type="button" class="cajon_juego" data-juego="adivina">
                            <span class="bnd-muestra"><canvas class="bnd-tela" data-muestra="adivina" aria-hidden="true"></canvas></span>
                            <span class="bnd-rotulo"><span class="bnd-rotulo__nombre">Adivina la bandera</span><span class="bnd-rotulo__texto">Encuéntrala entre cuatro. Tienes 5 minutos.</span></span>
                        </button>
                        <button type="button" class="cajon_juego" data-juego="pinta">
                            <span class="bnd-muestra"><canvas class="bnd-tela" data-muestra="pinta" aria-hidden="true"></canvas><span class="bnd-pincel" style="--c: #d5202c"></span></span>
                            <span class="bnd-rotulo"><span class="bnd-rotulo__nombre">Pinta la bandera</span><span class="bnd-rotulo__texto">Dale a cada franja su color.</span></span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/js/ev-azar.js') }}"></script>
        <script src="{{ asset_v('js/ev/paisajes.js') }}"></script>
        {{-- Del laberinto: figuras del fondo que reaccionan. Los materiales (lab-arte.js) los carga el layout. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/banderas-color/js/bnd-tela.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/banderas-color/js/bnd-taller.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/banderas-color/script.js') }}"></script>
@endpush
