{{--
    Juego «parejas» (juegos nuevos): memoria. Se voltean tarjetas de dos en dos para emparejar departamento↔capital o ciudad↔departamento.
    Datos en public/juegos/juegos/parejas/datos.json; lógica en juego.js; esqueleto de partida (categoría → nivel → HUD → resultados) en
    public/juegos/js/ev-partida.js y azar en public/juegos/js/ev-azar.js (las parejas de cada partida se sortean y NO repiten las de la anterior).

    URL canónica: /juegos/juegos/parejas/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: el layout envuelve @yield('juego') en <main id="contenido-principal"> y pone el HUD (#hud-stats, que llena ev-partida.js),
    el fondo «mundo» y los diálogos comunes. Un único <h1>: el del HUD. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los tres juegos nuevos) y piel-juego-parejas.css (tablero).
--}}
@extends('layouts.juego')

@section('slug', 'parejas')
@section('mundo', 'pradera')
@section('titulo', 'Parejas')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/parejas/estilo-pagina.css') }}">
        {{-- Pieles «Explora vivo»: ACOTADAS a main[data-juego="parejas"]; van después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-nuevos.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-parejas.css') }}">
@endpush

@section('juego')
    <div class="np-escena">
        @include('juegos.partials.partida-nueva', [
            'intro' => 'Voltea dos tarjetas por turno y encuentra todas las parejas: cada pareja vale 10 puntos y cada fallo resta 2.',
            'introNivel' => 'Principiante tiene 6 parejas; Experto, 10. Las parejas cambian en cada partida.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="jv-q ev-glass ev-glass--strong">
                <p class="np-contexto ev-caption" id="np-contexto"></p>
                <div id="np-tablero" class="pj-tablero" role="group" aria-label="Tarjetas de la partida"></div>
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
                <p class="np-pista ev-caption">Elige dos tarjetas con un clic o con <kbd>Tab</kbd> y <kbd>Enter</kbd>: si son pareja, se quedan abiertas.</p>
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
        <script src="{{ asset_v('juegos/juegos/parejas/juego.js') }}"></script>
@endpush
