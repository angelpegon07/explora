{{--
    Juego «clasifica» (juegos nuevos): «Lluvia del mundo» (2026-12-14). Cae un objeto del mundo elegido (meteorito, coco, hoja, copo,
    avión de papel o cactus) con una tarjeta y se lanza a su recipiente (planeta, cofre, canasta, cabaña, caja o vasija) con clic, con
    las teclas 1–5 o arrastrándolo, antes de que toque el suelo. 6 categorías, 3 niveles (3, 4 o 5 recipientes) y 30 tarjetas o más por
    nivel; racha, escudo, reloj lento y 3 vidas.
    Datos en public/juegos/juegos/clasifica/datos.json; lógica en juego.js; esqueleto de partida en public/juegos/js/ev-partida.js y azar en
    ev-azar.js (recipientes y tarjetas se sortean y las tarjetas NO repiten las de la partida anterior).

    URL canónica: /juegos/juegos/clasifica/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Con prefers-reduced-motion la tarjeta NO cae ni vuela: aparece quieta y espera la respuesta.
    Hojas: piel-juego-nuevos.css (común a los tres juegos nuevos) y piel-juego-clasifica.css (marco, cielo, recipientes por mundo).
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
            'intro' => '',
            'introNivel' => 'Principiante: 3 recipientes y 12 tarjetas, caída lenta. Intermedio: 4 y 16. Experto: 5 y 20, caída rápida. Cada nivel trae sus propias tarjetas.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="cl-marco">
                <div class="cl-cabeza">
                    <p class="np-contexto" id="np-contexto"></p>
                    <div class="cl-insignias">
                        <p class="cl-racha" id="cl-racha" hidden></p>
                        <p class="cl-escudo" id="cl-escudo" hidden><span aria-hidden="true">🛡️</span> Escudo</p>
                        <p class="cl-vidas" id="np-vidas" role="img" aria-label="Vidas: 3"></p>
                    </div>
                </div>
                <p class="cl-consigna" id="np-consigna"></p>
                <div class="cl-escena" id="cl-escena">
                    <div id="np-campo" class="cl-campo" aria-live="polite" aria-atomic="true"></div>
                    <div id="np-regiones" class="cl-cestas" role="group" aria-label="Recipientes: elige a cuál va la tarjeta"></div>
                </div>
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
                <div class="cl-acciones">
                    <button id="cl-lento" type="button" class="ev-btn ev-btn--secondary ev-btn--sm"><span aria-hidden="true">⏳</span> Reloj lento</button>
                    <button id="np-reiniciar" type="button" class="ev-btn ev-btn--secondary ev-btn--sm">
                        <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Elegir otra categoría
                    </button>
                </div>
                <p class="np-pista ev-caption">Pulsa el recipiente o su número (<kbd>1</kbd>–<kbd>5</kbd>), o arrastra la tarjeta hasta él.</p>
            </div>
        </section>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/js/ev-azar.js') }}"></script>
        <script src="{{ asset_v('juegos/js/ev-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-tableros.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/clasifica/juego.js') }}"></script>
@endpush
