{{--
    Juego «ordena» (juegos nuevos): secuenciar, «Línea del tiempo viva» (2026-12-14). Las tarjetas (hechos, departamentos, picos, ríos,
    capitales, ciudades) cuelgan con pinzas de una cuerda en el marco del mundo; se reordenan con botones ◀ ▶, flechas o arrastre y se pulsa «Comprobar». Datos en public/juegos/juegos/ordena/datos.json; lógica en juego.js;
    esqueleto de partida en public/juegos/js/ev-partida.js y azar en ev-azar.js (los hitos de cada partida se sortean y NO repiten los de la anterior).

    URL canónica: /juegos/juegos/ordena/ (CON barra final: el JS carga datos.json y los sonidos con rutas relativas a ella).
    Marco «Explora vivo»: un único <h1> (el del HUD); #hud-stats lo llena ev-partida.js. Sin datos del servidor y sin salida sin escapar.
    Hojas: piel-juego-nuevos.css (común a los tres juegos nuevos) y piel-juego-ordena.css (cuerda, tarjetas, marco y efectos).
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
            'intro' => '',
            'introNivel' => 'Principiante tiene 4 tarjetas; Intermedio, 6, y Experto, 8. Las tarjetas cambian en cada partida.',
        ])

        <section id="seccion-juego" class="seccion jv-play oculto" aria-label="Partida">
            <div class="od-marco">
                <div class="od-cabeza">
                    <p class="np-contexto" id="np-contexto"></p>
                    {{-- Corazones = comprobaciones que quedan (juego.js); el nombre accesible lo pone juego.js. --}}
                    <p class="od-corazones" id="od-corazones" role="img" aria-label="Comprobaciones que quedan"></p>
                </div>
                <h2 class="od-consigna" id="np-consigna"></h2>
                {{-- La cuerda: extremos a los lados (arriba/abajo en pantallas estrechas) y las tarjetas colgadas con pinzas. --}}
                <div class="od-via" id="od-via">
                    <p class="od-extremo od-extremo--arriba" id="np-extremo-arriba"></p>
                    <ol id="np-tablero" class="od-lista od-cuerda" aria-label="Tarjetas por ordenar"></ol>
                    <p class="od-extremo od-extremo--abajo" id="np-extremo-abajo"></p>
                </div>
                <p class="np-estado" id="np-estado" role="status" aria-live="polite" aria-atomic="true"></p>
                <div class="od-acciones">
                    <button id="od-pista" type="button" class="ev-btn ev-btn--secondary od-pista">
                        <span aria-hidden="true">💡</span> Pista <span class="od-pista__quedan">1</span><span class="od-sr"> disponible</span> <small>(−5 puntos)</small>
                    </button>
                    <button id="np-comprobar" type="button" class="ev-btn od-comprobar">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Comprobar
                    </button>
                    <button id="np-reiniciar" type="button" class="ev-btn ev-btn--secondary ev-btn--sm">
                        <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Elegir otra categoría
                    </button>
                </div>
                <p class="np-pista ev-caption">Arrastra cada tarjeta (con el dedo, por su pinza) o muévela con sus botones ◀ ▶ o las flechas. Cuando creas que está bien, pulsa «Comprobar».</p>
                <p class="od-fuente ev-caption" id="od-fuente"></p>
            </div>
            {{-- Tren del final (juego.js lo clona): locomotora y dos vagones, el mismo dibujo que la portada. Decorativo. --}}
            <template id="od-tren-tpl"><svg class="od-tren__dibujo" viewBox="-2 -38 120 44" aria-hidden="true" focusable="false"><rect x='0' y='-16' width='30' height='16' rx='3' fill='#4fb8ff' stroke='#3b2410' stroke-width='1.5'/><rect x='5' y='-12' width='8' height='6' rx='1' fill='#fff8e6'/><rect x='17' y='-12' width='8' height='6' rx='1' fill='#fff8e6'/><circle cx='7' cy='1' r='4' fill='#3b2410'/><circle cx='23' cy='1' r='4' fill='#3b2410'/><rect x='34' y='-16' width='30' height='16' rx='3' fill='#ffcf3f' stroke='#3b2410' stroke-width='1.5'/><rect x='39' y='-12' width='8' height='6' rx='1' fill='#fff8e6'/><rect x='51' y='-12' width='8' height='6' rx='1' fill='#fff8e6'/><circle cx='41' cy='1' r='4' fill='#3b2410'/><circle cx='57' cy='1' r='4' fill='#3b2410'/><rect x='30' y='-9' width='4' height='3' fill='#3b2410'/><rect x='64' y='-9' width='4' height='3' fill='#3b2410'/><rect x='68' y='-24' width='18' height='24' rx='3' fill='#e5484d' stroke='#3b2410' stroke-width='1.5'/><rect x='86' y='-15' width='22' height='15' rx='4' fill='#e5484d' stroke='#3b2410' stroke-width='1.5'/><rect x='96' y='-25' width='6' height='11' fill='#3b2410'/><rect x='71' y='-21' width='12' height='8' rx='1' fill='#fff8e6'/><path d='M108 -2l7 2h-7z' fill='#3b2410'/><circle cx='76' cy='1' r='5' fill='#3b2410'/><circle cx='98' cy='1' r='4.5' fill='#3b2410'/><circle class='od-tren__humo' cx='99' cy='-31' r='4' fill='#fff'/><circle class='od-tren__humo' cx='99' cy='-31' r='3' fill='#fff' style='animation-delay:.35s'/></svg></template>
            {{-- Capa de efectos (confeti): decorativa, no recibe el puntero. --}}
            <div class="od-capa" id="od-capa" aria-hidden="true"></div>
        </section>
    </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/js/ev-azar.js') }}"></script>
        <script src="{{ asset_v('juegos/js/ev-partida.js') }}"></script>
        {{-- Fondo vivo y marco de madera del mundo (los mismos que Parejas). --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-tableros.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/ordena/juego.js') }}"></script>
@endpush
