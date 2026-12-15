{{--
    Juego «descubre» (juegos nuevos): «Descubre el pueblo» (2026-12-15). Deducción por descarte sobre los pueblos indígenas de
    Colombia: en la mesa hay 8, 12 o 16 tarjetas y el juego elige un pueblo en secreto; el jugador hace preguntas de sí o no
    (las tarjetas que no cumplen se tumban solas) y señala el pueblo. 5 misterios; cada uno empieza con 3 vidas y
    todas sus preguntas; más puntos con menos preguntas.
    Cada misterio empieza con una pista escrita sobre el pueblo secreto (5 o más por pueblo; no se repite la de la vez anterior).
    Columnas: respuestas dadas | mesa (pista, tarjetas, «Señalar») | preguntas. Las preguntas se hacen tocando el MAPA (territorio:
    departamentos, paisajes, regiones) o con el CONSTRUCTOR (cultura: comienzo + final); la elegida aparece en #dp-bocadillo con el
    botón «Preguntar». En «De todo un poco», dos pestañas (Mapa / Costumbres). El mapa es descubre/mapa.svg (copia del de Parejas).
    3 categorías por tipo de pregunta (Dónde viven, Cómo viven, De todo un poco) y 3 niveles.
    Datos en public/juegos/juegos/descubre/datos.json; lógica en juego.js; esqueleto de partida en public/juegos/js/ev-partida.js y
    azar en ev-azar.js (los pueblos secretos NO repiten los de la partida anterior).

    URL canónica: /juegos/juegos/descubre/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los juegos nuevos) y piel-juego-descubre.css (marco, mesa, tarjetas y ficha por mundo).
--}}
@extends('layouts.juego')

@section('slug', 'descubre')
@section('mundo', 'aula')
@section('titulo', 'Descubre el pueblo')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/descubre/estilo-pagina.css') }}">
        {{-- Pieles «Explora vivo»: ACOTADAS a main[data-juego="descubre"]; van después de las hojas del juego. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-nuevos.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-descubre.css') }}">
@endpush

@section('juego')
    <div class="np-escena">
        @include('juegos.partials.partida-nueva', [
            'intro' => 'Hay un pueblo indígena secreto en la mesa. La categoría decide qué preguntas puedes hacer.',
            'introNivel' => 'Principiante: 8 pueblos y 6 preguntas. Intermedio: 12 y 6. Experto: 16 y 5. Cuantas menos preguntas uses, más puntos.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="dp-marco">
                {{-- Contexto (nivel · categoría) y vidas suben al encabezado del marco (ev-partida.js). --}}
                <p class="np-contexto" id="np-contexto"></p>
                <p class="dp-vidas" id="np-vidas" role="img" aria-label="Vidas: 3" data-hud="vidas"></p>
                <div class="dp-mesa" id="dp-mesa">
                    <div class="dp-lado dp-lado--respuestas">
                        <h2 class="dp-titulo" id="dp-titulo-respuestas">Tus respuestas</h2>
                        <p class="dp-vacio" id="dp-vacio">Aquí verás cada pregunta que hagas con su respuesta.</p>
                        <ol id="dp-historial" class="dp-historial" aria-labelledby="dp-titulo-respuestas"></ol>
                    </div>
                    <div class="dp-lado dp-lado--mesa">
                        <h2 class="dp-titulo" id="dp-titulo-mesa">¿Cuál es el pueblo secreto?</h2>
                        <p class="dp-pista" id="dp-pista"><span class="dp-pista__etiqueta"><span aria-hidden="true">💡</span> Pista:</span> <span id="dp-pista-texto"></span></p>
                        <div id="dp-tablero" class="dp-tablero" role="group" aria-labelledby="dp-titulo-mesa"></div>
                        <div class="dp-acciones">
                            <button id="dp-senalar" type="button" class="ev-btn dp-senalar" disabled>Elige una tarjeta para señalar</button>
                        </div>
                    </div>
                    <div class="dp-lado dp-lado--preguntas">
                        <div class="dp-preguntas-cabeza">
                            <h2 class="dp-titulo" id="dp-titulo-preguntas">Pregunta</h2>
                            <p class="dp-restantes" id="dp-restantes"></p>
                        </div>
                        {{-- Pestañas: solo en «De todo un poco» (las otras categorías tienen un único panel). --}}
                        <div class="dp-pestanas" id="dp-pestanas" role="group" aria-label="Tipo de pregunta" hidden>
                            <button type="button" class="dp-pestana" data-panel="mapa" aria-pressed="true"><span aria-hidden="true">🗺️</span> Mapa</button>
                            <button type="button" class="dp-pestana" data-panel="costumbres" aria-pressed="false"><span aria-hidden="true">🪶</span> Costumbres</button>
                        </div>
                        {{-- La pregunta elegida, lista para hacerla (arriba, para que «Preguntar» siempre se vea). --}}
                        <div class="dp-bocadillo" id="dp-bocadillo">
                            <p class="dp-bocadillo__lugar" id="dp-bocadillo-lugar"></p>
                            <p class="dp-bocadillo__texto" id="dp-bocadillo-texto"></p>
                            <button type="button" class="ev-btn dp-preguntar" id="dp-preguntar" disabled>Preguntar</button>
                        </div>
                        <div id="dp-preguntas" class="dp-preguntas" aria-labelledby="dp-titulo-preguntas">
                            {{-- Territorio: el mapa (departamentos y paisajes) y, debajo, las regiones y la frontera. --}}
                            <div class="dp-panel" id="dp-panel-mapa" data-panel="mapa" hidden>
                                <div class="dp-mapa" id="dp-mapa" role="group" aria-label="Mapa de Colombia: elige un departamento o un paisaje"></div>
                                <div class="dp-chips" id="dp-chips" role="group" aria-label="Regiones y fronteras"></div>
                            </div>
                            {{-- Cultura: el constructor (comienzo + final de la pregunta). --}}
                            <div class="dp-panel" id="dp-panel-costumbres" data-panel="costumbres" hidden>
                                <p class="dp-paso" id="dp-paso-1">1. Empieza la pregunta</p>
                                <div class="dp-inicios" id="dp-inicios" role="group" aria-labelledby="dp-paso-1"></div>
                                <p class="dp-paso" id="dp-paso-2">2. Complétala</p>
                                <div class="dp-finales" id="dp-finales" role="group" aria-labelledby="dp-paso-2"></div>
                            </div>
                        </div>
                    </div>
                    <section id="dp-ficha" class="dp-ficha" aria-labelledby="dp-ficha-nombre" hidden></section>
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
        <script src="{{ asset_v('juegos/juegos/descubre/juego.js') }}"></script>
@endpush
