{{--
    Juego «parejas» (juegos nuevos): memoria. Se voltean tarjetas de dos en dos para emparejar departamento↔capital o ciudad↔departamento.
    Datos en public/juegos/juegos/parejas/datos.json (cada pareja lleva `depto`, el departamento que ilumina; en las categorías de
    croquis, `croquis: "b"` dibuja ese lado como la silueta del departamento); lógica en juego.js;
    esqueleto de partida (categoría → nivel → HUD → resultados) en public/juegos/js/ev-partida.js y azar en public/juegos/js/ev-azar.js
    (las parejas de cada partida se sortean y NO repiten las de la anterior).

    «Mesa con mapa vivo» (2026-12-14): el tablero va en el marco de madera del mundo (UbTableros.marco) con cartas cuyo dorso es
    del mundo; las cartas se reparten, giran en 3D, sueltan chispas al acertar y se sacuden al fallar, y hay racha. Al lado, el
    mapa de Colombia por departamentos (parejas/mapa.svg): cada pareja hallada vuela hasta él e ilumina su departamento; al
    completar la partida el mapa celebra. El fondo vivo (LabFondo) reacciona a aciertos, fallos y al final.

    URL canónica: /juegos/juegos/parejas/ (CON barra final: el JS carga datos.json, mapa.svg y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: el layout envuelve @yield('juego') en <main id="contenido-principal"> y pone el HUD (#hud-stats, que llena ev-partida.js),
    el fondo «mundo» y los diálogos comunes. Un único <h1>: el del HUD. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los tres juegos nuevos) y piel-juego-parejas.css (mesa, cartas y mapa).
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
            'intro' => 'Voltea dos tarjetas por turno y encuentra todas las parejas: cada pareja vale 10 puntos, cada fallo resta 2 y cada acierto ilumina su departamento en el mapa.',
            'introNivel' => 'Principiante tiene 6 parejas; Intermedio, 8, y Experto, 10. Las parejas cambian en cada partida.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="pj-mesa">
                <div class="pj-marco pj-zona">
                    <div class="pj-cabeza">
                        <p class="np-contexto" id="np-contexto"></p>
                        <p class="pj-racha" id="pj-racha" aria-hidden="true"></p>
                        {{-- Cuenta atrás de la fase de memorizar (juego.js); el aviso accesible va en #np-estado. --}}
                        <p class="pj-memoriza" id="pj-memoriza" aria-hidden="true" hidden>Memoriza <span class="pj-memoriza__num">5</span></p>
                    </div>
                    <div id="np-tablero" class="pj-tablero" role="group" aria-label="Tarjetas de la partida"></div>
                </div>
                <aside class="pj-marco pj-mapa-zona" id="pj-mapa-zona" aria-labelledby="pj-mapa-titulo">
                    <div class="pj-mapa-cabeza">
                        <h2 class="pj-mapa-titulo" id="pj-mapa-titulo">Mapa de Colombia</h2>
                        <p class="pj-cuenta" id="pj-cuenta"></p>
                    </div>
                    {{-- Lo dibuja juego.js con parejas/mapa.svg; el nombre accesible dice qué departamentos están iluminados. --}}
                    <div class="pj-mapa" id="pj-mapa" role="img" aria-label="Mapa de Colombia"></div>
                    <p class="pj-completo" id="pj-completo" aria-hidden="true">¡Mapa completo!</p>
                </aside>
            </div>
            <div class="pj-pie">
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
                <p class="np-pista ev-caption">Elige dos tarjetas con un clic o con <kbd>Tab</kbd> y <kbd>Enter</kbd>.</p>
                <button id="np-reiniciar" type="button" class="ev-btn ev-btn--secondary ev-btn--sm">
                    <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Elegir otra categoría
                </button>
            </div>
            {{-- Capa de efectos (chispas y la ficha que vuela al mapa): decorativa, no recibe el puntero. --}}
            <div class="pj-capa" id="pj-capa" aria-hidden="true"></div>
        </section>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/js/ev-azar.js') }}"></script>
        <script src="{{ asset_v('juegos/js/ev-partida.js') }}"></script>
        {{-- Fondo vivo (el de la nave) y marco del mundo (el de Ubica), como en Completa la oración y Adivina la palabra. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-tableros.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/parejas/juego.js') }}"></script>
@endpush
