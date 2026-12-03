{{--
    Juego «banderas-color» (Fase 13): migración de public/juegos/juegos/banderas-color/index.html (se eliminó) a Blade.
    Pinta la bandera / Adivina la bandera. Usa SU PROPIO Bootstrap 4.6.2 + jQuery 3.7.1 + SweetAlert 11.17 (carpeta bootstrap/; jQuery, SweetAlert y Popper salen de public/vendor, compartidos con el resto del sitio), NO el Bootstrap 5.3 compartido. El original declaraba <html lang="en">; el layout usa lang="es" (el contenido está en español).

    URL canónica: /juegos/juegos/banderas-color/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Fase 2 (piel por dentro): modal de elección con tarjetas `jv-choice`, vidrio `ev-glass` en cada juego, botones `ev-btn`, paleta accesible y banderas
    en tarjetas. El HUD propio de cada juego (contador, reloj, aciertos) nace en las plantillas ocultas `#bnd-hud-pinta` / `#bnd-hud-adivina` y
    banderas-piel.js MUEVE sus nodos a `#hud-stats` al elegir el juego (conservan sus ids: script.js los sigue actualizando). Un único <h1>: el del HUD.
    Se retiraron los ids duplicados (`boton_volver`/`boton_actualizar` aparecían dos veces) y el `style` duplicado de #contenedor_bandera:
    ningún JS ni prueba los usaba (script.js solo usa onclick en línea).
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
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/banderas-color/style.css') }}">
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
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-banderas.css') }}">
@endpush

@section('juego')
    {{--
        Estadísticas de cada juego. Ocultas aquí; banderas-piel.js las mueve a #hud-stats al elegir el juego. Los ids son los originales.
    --}}
    <div id="bnd-hud-pinta" hidden>
        <p class="jv-hudtxt">Pregunta <span id="pregunta" class="ev-num"></span> de 10</p>
        <div class="ev-progress jv-timer__bar" id="bnd-barra-pinta" aria-hidden="true"><span class="ev-progress__bar"></span></div>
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
        <div id="contenedor_juego1" class="bnd-juego bnd-pinta" style="display: none;">
            <div class="bnd-panel ev-glass ev-glass--strong">
                <div class="bnd-panel__top">
                    <h2 class="bnd-titulo">Pinta la bandera de <span class="bnd-resalte" id="departamento"></span></h2>
                    <div class="bnd-herramientas">
                        <button id="boton_actualizar" type="button" onclick="window.location.reload(1)" class="ev-btn ev-btn--secondary ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Reiniciar</button>
                        <button id="boton_volver" type="button" onclick="location.href='/juegos'" class="ev-btn ev-btn--ghost ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Salir</button>
                    </div>
                </div>
                <div class="contenedor" id="contenedor_bandera"></div>
                <div class="botones">
                    <button id="boton_validar" type="button" onclick="verificarBanderas()" class="boton_acciones ev-btn ev-btn--success"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Validar</button>
                    <button id="boton_limpiar" type="button" onclick="limpiarBanderas()" class="boton_acciones ev-btn ev-btn--secondary"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Limpiar</button>
                </div>
                <p class="bnd-ayuda ev-caption">Elige un color de la paleta y luego pulsa (o Enter) sobre cada franja de la bandera.</p>
                <div class="paleta-colores" role="group" aria-label="Paleta de colores">
                </div>
            </div>
        </div>

        <!-- Adivina la bandera -->
        <div id="contenedor_juego2" class="bnd-juego bnd-adivina" style="display: none;">
            <div class="bnd-panel ev-glass ev-glass--strong">
                <div class="bnd-panel__top">
                    <h2 class="bnd-titulo">Selecciona la bandera de <span class="bnd-resalte" id="departamento_adivinar">Prueba</span></h2>
                    <div class="bnd-herramientas">
                        <button id="boton_actualizar_adivina" type="button" onclick="window.location.reload(1)" class="ev-btn ev-btn--secondary ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Reiniciar</button>
                        <button id="boton_volver_adivina" type="button" onclick="location.href='/juegos'" class="ev-btn ev-btn--ghost ev-btn--sm"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Salir</button>
                    </div>
                </div>
                <div class="contenedor_banderas">
                    <div class="row" id="contenedor_banderas_row" role="group" aria-label="Banderas para elegir"></div>
                </div>
            </div>
        </div>
    </div>

    <!-- The Modal: elección del tipo de juego. data-focus="false": Bootstrap no atrapa el foco (el HUD del marco sigue usable); banderas-piel.js enfoca la primera tarjeta -->
    <div class="modal fade" id="myModal" tabindex="-1" role="dialog" aria-labelledby="bnd-modal-titulo" data-backdrop="static" data-keyboard="false" data-focus="false">
        <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content ev-glass ev-glass--strong">
                <div class="modal-header">
                    <p class="ev-eyebrow">Prepárate</p>
                    <h2 class="modal-title" id="bnd-modal-titulo">Selecciona el tipo de juego</h2>
                </div>
                <div class="modal-body">
                    <div class="bnd-modos">
                        <div class="cajon_juego jv-choice" role="button" tabindex="0" aria-label="Jugar «Adivina la bandera»" onclick="iniciarJuego('adivina')">
                            <span class="jv-choice__box">
                                <span class="bnd-modo__img"><img src="{{ asset('juegos/juegos/banderas-color/assets/juego2.png') }}" alt=""></span>
                                <span class="jv-choice__name">Adivina la bandera</span>
                                <span class="jv-choice__desc">Elige la bandera correcta entre cuatro. Tienes 5 minutos.</span>
                            </span>
                        </div>
                        <div class="cajon_juego jv-choice" role="button" tabindex="0" aria-label="Jugar «Pinta la bandera»" onclick="iniciarJuego('pinta')">
                            <span class="jv-choice__box">
                                <span class="bnd-modo__img"><img src="{{ asset('juegos/juegos/banderas-color/assets/juego1.png') }}" alt=""></span>
                                <span class="jv-choice__name">Pinta la bandera</span>
                                <span class="jv-choice__desc">Pinta cada franja con su color y valida.</span>
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/juegos/banderas-color/script.js') }}"></script>
        {{-- Después de script.js: envuelve iniciarJuego() para mover el HUD y da accesibilidad a paleta, franjas y banderas. --}}
        <script src="{{ asset_v('juegos/juegos/banderas-color/banderas-piel.js') }}"></script>
@endpush
