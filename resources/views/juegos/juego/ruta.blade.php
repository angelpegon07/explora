{{--
    Juego «ruta» (juegos nuevos): «Ruta por Colombia» (2026-12-15). Mapa político con una mecánica de planear un recorrido:
    «Viaja de Nariño a La Guajira» eligiendo un departamento vecino tras otro. Elegir uno que no limita quita una vida.
    5 viajes; cada uno empieza con 3 vidas. Principiante 2–3 pasos con nombres; Intermedio 4–5 pasos con los nombres de lo
    visitado; Experto 5–7 pasos con una parada obligatoria y sin nombres.
    3 categorías por la forma de elegir: Por el mapa, Por su nombre, Por su capital.
    Datos en public/juegos/juegos/ruta/datos.json (límites, capitales y regiones) y mapa.svg; lógica en juego.js.

    URL canónica: /juegos/juegos/ruta/ (CON barra final: el JS carga datos.json, mapa.svg y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los juegos nuevos) y piel-juego-ruta.css («diario de viaje»: cuaderno abierto con el
    mapa en papel en una página y el pasaporte con sellos en la otra).
--}}
@extends('layouts.juego')

@section('slug', 'ruta')
@section('mundo', 'pradera')
@section('titulo', 'Ruta por Colombia')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/ruta/estilo-pagina.css') }}">
        {{-- Pieles «Explora vivo»: ACOTADAS a main[data-juego="ruta"]; van después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-nuevos.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-ruta.css') }}">
@endpush

@section('juego')
    <div class="np-escena">
        @include('juegos.partials.partida-nueva', [
            'intro' => 'Viaja por Colombia pasando solo por departamentos vecinos, los que comparten límite. La categoría decide cómo eliges el siguiente.',
            'introNivel' => 'Principiante: viajes cortos con los nombres en el mapa. Intermedio: viajes medianos. Experto: viajes largos con una parada obligatoria y sin nombres. Con menos pasos, más puntos.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="rt-diario" id="rt-diario">
                {{-- Contexto (nivel · categoría) y vidas suben al encabezado del marco (ev-partida.js). --}}
                <p class="np-contexto" id="np-contexto"></p>
                <p class="rt-vidas" id="np-vidas" role="img" aria-label="Vidas: 3" data-hud="vidas"></p>
                <div class="rt-paginas">
                    <div class="rt-pagina rt-pagina--mapa">
                        <p class="rt-billete" id="rt-billete"></p>
                        <h2 class="rt-titulo" id="rt-titulo-mapa">Mapa del viaje</h2>
                        <div id="rt-mapa" class="rt-mapa"></div>
                        <p class="rt-ayuda" id="rt-ayuda"></p>
                    </div>
                    <div class="rt-pagina rt-pagina--pasaporte">
                        {{-- Modos «nombre» y «capital»: las etiquetas cuelgan aquí, junto al pasaporte, para que el mapa conserve su tamaño. --}}
                        <div id="rt-opciones" class="rt-opciones" role="group" aria-labelledby="rt-ayuda" hidden></div>
                        <h2 class="rt-titulo" id="rt-titulo-pasaporte">Pasaporte</h2>
                        <p class="rt-pasos-caja"><span aria-hidden="true">👣</span> <span id="rt-pasos" class="rt-pasos"></span></p>
                        <ol id="rt-sellos" class="rt-sellos" aria-labelledby="rt-titulo-pasaporte"></ol>
                        <p class="rt-nota">Solo valen los departamentos que comparten límite. San Andrés no tiene límites terrestres: no entra en las rutas.</p>
                    </div>
                    <section id="rt-ficha" class="rt-ficha" aria-labelledby="rt-ficha-titulo" hidden></section>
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
        <script src="{{ asset_v('juegos/juegos/ruta/juego.js') }}"></script>
@endpush
