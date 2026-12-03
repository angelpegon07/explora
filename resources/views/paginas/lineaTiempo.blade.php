{{--
    Línea de tiempo histórica de Colombia (`/lineaTiempo/`) — MAPA-TIEMPO NAVEGABLE.

    Rediseño del módulo: el territorio de Colombia es el lienzo y el tiempo el eje de navegación. Al cambiar de período
    la atmósfera del mapa cambia y se resaltan los departamentos donde ocurren los hechos.

    Sirve `PaginaEstaticaController` (lista cerrada en config/paginas_estaticas.php) sobre `layouts/base`.

    RUTAS RELATIVAS: `mapa-tiempo.js` lee `eventos.json` y las imágenes `img/…` con rutas RELATIVAS a la URL de la
    página, por eso la URL canónica lleva SIEMPRE barra final. El SVG del mapa se toma de `../maps/colombia.svg`, que
    ya existe en el sitio (33 departamentos con `id`), para no duplicar un asset de 116 KB.

    DISEÑO: se apoya en las variables --ev-* de `css/ev/tokens.css`, que el layout base ya carga en todas las páginas y
    cuyos pares de contraste están calculados para WCAG 2.x. El módulo no inventa colores de texto sobre fondo.

    ACCESIBILIDAD: el mapa es decorativo (`aria-hidden` desde el JS) porque toda la información está en texto; la barra
    de progreso es un `role="progressbar"`; la ficha es un diálogo modal con foco gestionado y cierre con Escape.
--}}
@extends('layouts.base')

@section('titulo', 'Línea de Tiempo Histórica de Colombia')
@section('viewport', 'width=device-width, initial-scale=1.0')

{{-- El favicon por defecto del layout (el de los juegos) se anula: esta página declara el suyo. --}}
@section('favicon')
@endsection

@section('cabecera')
        <link rel="stylesheet" href="{{ asset_v('lineaTiempo/mapa-tiempo.css') }}">
        <link rel="icon" type="image/png" href="{{ asset('lineaTiempo/favicon.png') }}">
@endsection

@section('contenido')
    {{-- `contenido-principal` es el destino del enlace «Saltar al contenido» del layout; el JS usa `data-periodo`. --}}
    <div class="mt" id="contenido-principal" data-periodo="0" role="main" tabindex="-1">

        {{-- Cabecera: marca, título y progreso del recorrido --}}
        <header class="mt-cabecera">
            <a class="mt-marca" href="{{ url('/') }}">
                <img src="{{ asset('lineaTiempo/img/explora.png') }}" alt="Explora, ir a la portada">
            </a>

            <div>
                <h1 class="mt-titulo">Línea de Tiempo de Colombia</h1>
                <p class="mt-subtitulo">Doce mil años de historia sobre el mapa</p>
            </div>

            <div class="mt-progreso">
                <div class="mt-progreso-barra"
                     id="mt-progreso-barra"
                     role="progressbar"
                     aria-valuemin="0"
                     aria-valuenow="0"
                     aria-valuemax="19"
                     aria-label="Hitos descubiertos">
                    <span class="mt-progreso-relleno" id="mt-progreso-relleno"></span>
                </div>
                <span class="mt-progreso-texto" id="mt-progreso-texto">0 / 19</span>
            </div>
        </header>

        {{-- Escenario: mapa a la izquierda, contenido del período a la derecha --}}
        <div class="mt-escenario">
            <div class="mt-mapa" id="mt-mapa">
                {{-- `mapa-tiempo.js` inyecta aquí el SVG de Colombia --}}
            </div>

            <section class="mt-panel" id="mt-panel" aria-live="polite">
                <p id="mt-cargando" class="mt-periodo-rango">Cargando la línea de tiempo…</p>
            </section>
        </div>

        {{-- Riel de períodos: el eje del tiempo --}}
        <nav class="mt-riel" aria-label="Períodos históricos">
            <div class="mt-riel-pista" id="mt-riel-pista">
                {{-- `mapa-tiempo.js` genera un botón por período --}}
            </div>
        </nav>
    </div>

    {{-- Ficha ampliada del evento (y de los retos) --}}
    <div class="mt-ficha"
         id="mt-ficha"
         role="dialog"
         aria-modal="true"
         aria-labelledby="mt-ficha-titulo"
         aria-hidden="true"
         inert>
        <div class="mt-ficha-caja">
            <button type="button" class="mt-ficha-cerrar" id="mt-ficha-cerrar" aria-label="Cerrar">✕</button>
            <div id="mt-ficha-cuerpo">
                {{-- Contenido generado por `mapa-tiempo.js` --}}
            </div>
        </div>
    </div>
@endsection

@section('scripts_pie')
        <script src="{{ asset_v('lineaTiempo/mapa-tiempo.js') }}"></script>
@endsection
