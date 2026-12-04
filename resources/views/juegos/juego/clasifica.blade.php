{{--
    Juego «clasifica» (juegos nuevos): reflejos. Cae una tarjeta (un animal, una planta, un plato, un lugar…) y se envía a su región natural
    (Andina, Caribe, Pacífica, Orinoquía o Amazonía) con los botones de región o las teclas 1–5, antes de que llegue al fondo. Tres vidas.
    Datos en public/juegos/juegos/clasifica/datos.json; lógica en juego.js; esqueleto de partida en public/juegos/js/ev-partida.js y azar en
    ev-azar.js (las tarjetas de cada partida se sortean y NO repiten las de la anterior; en Principiante además se sortean las 3 regiones).

    URL canónica: /juegos/juegos/clasifica/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Con prefers-reduced-motion la tarjeta NO cae: aparece quieta y espera la respuesta.
    Hojas: piel-juego-nuevos.css (común a los tres juegos nuevos) y piel-juego-clasifica.css (campo y regiones).
--}}
@extends('layouts.juego')

@section('slug', 'clasifica')
@section('mundo', 'espacio')
@section('titulo', 'Clasifica al vuelo')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/clasifica/estilo-pagina.css') }}">
        {{-- Pieles «Explora vivo»: ACOTADAS a main[data-juego="clasifica"]; van después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-nuevos.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-clasifica.css') }}">
@endpush

@section('juego')
    <div class="np-escena">
        @include('juegos.partials.partida-nueva', [
            'intro' => 'Envía cada tarjeta a su región natural antes de que llegue al fondo: cada acierto vale 10 puntos y tienes 3 vidas.',
            'introNivel' => 'Principiante: 3 regiones y 12 tarjetas, más lento. Experto: 5 regiones y 20 tarjetas, más rápido. Todo cambia en cada partida.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="jv-q ev-glass ev-glass--strong">
                <div class="cl-cabecera">
                    <p class="np-contexto ev-caption" id="np-contexto"></p>
                    <p class="cl-vidas" id="np-vidas" role="img" aria-label="Vidas: 3"></p>
                </div>
                <div id="np-campo" class="cl-campo" aria-live="polite" aria-atomic="true"></div>
                <div id="np-regiones" class="cl-regiones" role="group" aria-label="Regiones: elige a cuál pertenece la tarjeta"></div>
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
                <p class="np-pista ev-caption">Pulsa el botón de la región o su número en el teclado (<kbd>1</kbd>–<kbd>5</kbd>).</p>
                <div class="game-header">
                    <button id="np-reiniciar" type="button" class="ev-btn ev-btn--secondary ev-btn--sm">
                        <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Elegir otra categoría
                    </button>
                </div>
            </div>
        </section>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/js/ev-azar.js') }}"></script>
        <script src="{{ asset_v('juegos/js/ev-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/clasifica/juego.js') }}"></script>
@endpush
