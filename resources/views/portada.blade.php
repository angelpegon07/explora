{{--
    Portada del sitio unificado (`/`): el logo de Explora, el mapa en el centro y dos enlaces que llevan a las dos mitades de
    la aplicación, sobre una de cinco escenas vivas que `PortadaController` elige al azar en cada carga (`$escena`):
      - `minimalista`  paisaje colombiano con letreros de madera (`partials/portada-minimalista`).
      - `isla`         el mapa como isla en el mar y las opciones como islitas con faro (`partials/portada-isla`).
      - `desierto`, `llanos`, `amazonia`  regiones de Colombia con letreros de su tema (`partials/portada-region`).
    Los dos enlaces son los mismos en todas:
      - «Explora»       → `/explora`  el mapa interactivo de Colombia (antes vivía en `/`).
      - «Administrador» → `/admin`    el panel de administración de contenidos.
    Es una página estática y sin sesión (ver `PortadaController` y `routes/web.php`). Usa el layout `base` (sin Bootstrap ni
    librerías) y su propia hoja `css/portada.css`, que se apoya en los tokens de `css/ev/tokens.css` e incluye modo oscuro.
    Cada opción ES un enlace real (`<a>`), así que funciona con teclado, lector de pantalla y sin JavaScript;
    `js/ev/portada.js` solo añade movimiento. Salvo el logo (que es el <h1>), las imágenes son decorativas (alt vacío).
    En línea solo van el script de tema que usan las demás páginas y el telón de entrada (`partials/portada-telon`).
--}}
@extends('layouts.base')

@section('titulo', 'Explora · Portada')

@section('atributos_body') class="pt-page"@endsection

{{-- Las hojas comunes del layout pasan al <body> (ver `partials/portada-telon`). --}}
@section('estilos_base')
    {{-- Tema claro/oscuro SIN parpadeo (mismo patrón que el resto de páginas «Explora vivo»). --}}
    <script>
        try {
            var t = localStorage.getItem('ev-theme');
            if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
        } catch (e) {}
    </script>
    @include('partials.portada-telon')
@endsection

@section('cabecera')
    <meta name="description"
        content="Portada de Explora: elige entre el mapa interactivo de Colombia y la administración de contenidos.">
    <meta name="color-scheme" content="light dark">
    <link rel="preload" href="{{ asset('fonts/ev/fredoka-latin-wght-normal.woff2') }}" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="{{ asset('fonts/ev/nunito-latin-wght-normal.woff2') }}" as="font" type="font/woff2" crossorigin>
@endsection

@section('contenido')
    <link rel="stylesheet" href="{{ asset_v('css/ev/tokens.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/accesibilidad.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/portada.css') }}">
    @if ($escena === 'isla')
        <link rel="stylesheet" href="{{ asset_v('css/portada-isla.css') }}">
    @endif

    <main class="pt-main pt-main--{{ $escena }}" role="main" id="contenido-principal" tabindex="-1">
        @include('partials.portada-marca')

        @include("partials.portada-{$escena}")
    </main>
@endsection

@section('scripts_pie')
    <script src="{{ asset_v('js/ev/portada.js') }}" defer></script>
    @if ($escena === 'isla')
        <script src="{{ asset_v('js/ev/portada-mar.js') }}" defer></script>
    @endif
@endsection
