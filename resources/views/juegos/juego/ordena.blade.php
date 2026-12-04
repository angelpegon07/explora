{{--
    Juego «ordena» (juegos nuevos): secuenciar. Se reordenan tarjetas (hechos de la historia, fundaciones de ciudades, departamentos por tamaño)
    con botones Subir/Bajar, teclado o arrastre, y se pulsa «Comprobar». Datos en public/juegos/juegos/ordena/datos.json; lógica en juego.js;
    esqueleto de partida en public/juegos/js/ev-partida.js y azar en ev-azar.js (los hitos de cada partida se sortean y NO repiten los de la anterior).

    URL canónica: /juegos/juegos/ordena/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los tres juegos nuevos) y piel-juego-ordena.css (lista de tarjetas).
--}}
@extends('layouts.juego')

@section('slug', 'ordena')
@section('mundo', 'aula')
@section('titulo', 'Ordena la historia')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/ordena/estilo-pagina.css') }}">
        {{-- Pieles «Explora vivo»: ACOTADAS a main[data-juego="ordena"]; van después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-nuevos.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-ordena.css') }}">
@endpush

@section('juego')
    <div class="np-escena">
        @include('juegos.partials.partida-nueva', [
            'intro' => 'Ordena las tarjetas como en la realidad. Tienes 3 comprobaciones: cada tarjeta bien puesta vale 10 puntos y cada comprobación fallida resta 5.',
            'introNivel' => 'Principiante tiene 5 tarjetas; Experto, 8. Los hechos cambian en cada partida.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="jv-q ev-glass ev-glass--strong">
                <p class="np-contexto ev-caption" id="np-contexto"></p>
                <h2 class="od-consigna" id="np-consigna"></h2>
                <p class="od-extremo od-extremo--arriba" id="np-extremo-arriba"></p>
                <ol id="np-tablero" class="od-lista" aria-label="Tarjetas por ordenar"></ol>
                <p class="od-extremo od-extremo--abajo" id="np-extremo-abajo"></p>
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
                <p class="np-pista ev-caption">Arrastra cada tarjeta (en el móvil, por el asa <span aria-hidden="true">⋮⋮</span>), o sube y baja con sus botones o las flechas ↑ ↓. Cuando creas que está bien, pulsa «Comprobar».</p>
                <div class="game-header od-acciones">
                    <button id="np-comprobar" type="button" class="ev-btn">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Comprobar
                    </button>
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
        <script src="{{ asset_v('juegos/juegos/ordena/juego.js') }}"></script>
@endpush
