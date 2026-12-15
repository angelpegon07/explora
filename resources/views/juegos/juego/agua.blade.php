{{--
    Juego «agua» (juegos nuevos): «Haz llegar el agua» (2026-12-15). Hidrografía con una mecánica de girar piezas: el agua nace
    en la montaña (borde oeste del tablero) y hay que girar los tramos del río para llevarla a SU vertiente (Caribe, Pacífico,
    Orinoco, Amazonas o Catatumbo), que espera en el borde junto a otras. Llegar a una vertiente equivocada quita una vida.
    5 tableros; cada uno empieza con 3 vidas. Principiante 4×4 y 2 vertientes; Intermedio 5×5 y 3; Experto 6×6, dos ríos y 4.
    3 categorías: Grandes ríos, Ríos de las regiones, Todos los ríos.
    Datos en public/juegos/juegos/agua/datos.json; lógica (generador, agua, puntos) en juego.js; esqueleto de partida en
    public/juegos/js/ev-partida.js y azar en ev-azar.js.

    URL canónica: /juegos/juegos/agua/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los juegos nuevos) y piel-juego-agua.css («paisaje vivo»: el tablero es un terreno visto
    desde arriba, sin marco de madera; cada vertiente es su paisaje y el río va en una tarjeta flotante).
--}}
@extends('layouts.juego')

@section('slug', 'agua')
@section('mundo', 'montana')
@section('titulo', 'Haz llegar el agua')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/agua/estilo-pagina.css') }}">
        {{-- Pieles «Explora vivo»: ACOTADAS a main[data-juego="agua"]; van después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-nuevos.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-agua.css') }}">
@endpush

@section('juego')
    <div class="np-escena">
        @include('juegos.partials.partida-nueva', [
            'intro' => 'El agua nace en la montaña. Gira los tramos del río para llevarla hasta su vertiente. La categoría decide qué ríos salen.',
            'introNivel' => 'Principiante: 4×4 y 2 vertientes. Intermedio: 5×5 y 3. Experto: 6×6, dos ríos a la vez y 4 vertientes. Con menos giros, más puntos.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="ag-marco">
                {{-- Contexto (nivel · categoría) y vidas suben al encabezado del marco (ev-partida.js). --}}
                <p class="np-contexto" id="np-contexto"></p>
                <p class="ag-vidas" id="np-vidas" role="img" aria-label="Vidas: 3" data-hud="vidas"></p>
                <div class="ag-mesa" id="ag-mesa">
                    <div class="ag-lado ag-lado--tablero">
                        <h2 class="ag-titulo" id="ag-titulo-tablero">Lleva el agua hasta su vertiente</h2>
                        <div id="ag-tablero" class="ag-tablero" role="group" aria-labelledby="ag-titulo-tablero"></div>
                    </div>
                    <div class="ag-lado ag-lado--rios">
                        <h2 class="ag-titulo" id="ag-titulo-rios">El río</h2>
                        <ol id="ag-rios" class="ag-rios" aria-labelledby="ag-titulo-rios"></ol>
                        <p class="ag-giros-caja"><span aria-hidden="true">🔄</span> <span id="ag-giros" class="ag-giros"></span></p>
                        <p class="ag-ayuda">Toca un tramo para girarlo. Con el teclado: flechas para moverte, <kbd>Intro</kbd> o <kbd>Espacio</kbd> para girar.</p>
                        <p class="ag-nota">El tablero es un esquema: no es el trazado real del río.</p>
                    </div>
                    <section id="ag-ficha" class="ag-ficha" aria-labelledby="ag-ficha-nombre" hidden></section>
                </div>
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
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
        <script src="{{ asset_v('juegos/juegos/agua/juego.js') }}"></script>
@endpush
