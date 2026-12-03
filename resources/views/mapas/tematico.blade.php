{{--
    Vista ÚNICA de los cinco mapas temáticos (climatico, coordilleras, etnias, parques_naturales, vertientes).

    La entrega MapaTematicoController con:
      $slug  clave del mapa en config/mapas.php.
      $mapa  arreglo de ese mapa (título, JSON, carpeta de imágenes, tutorial, variante, rasgos propios y CSS).

    Todo dato dinámico se imprime con {{ }} (escapado). La configuración que necesita el JS viaja en
    `window.EXPLORA_MAPA` mediante @json con las banderas HEX_*: nunca se concatenan datos en cadenas de JS.
    El JS está en public/js/mapa-comun.js (común con la portada) y public/js/mapa-tematico.js (init de Mapplic temática).
--}}
@extends('layouts.sitio')

@section('titulo', $mapa['titulo'])

{{-- Explora vivo: misma piel que la portada (css/ev/piel-mapplic.css cuelga de `.ev-piel`). Se conserva el `style` de layouts/sitio. --}}
@section('atributos_body') class="ev-piel" style="overflow: hidden; max-height: 100vh;"@endsection

@push('estilos')
    @include('mapas.estilos', ['css' => $mapa['css'], 'datoInteres' => $mapa['dato_interes']])
    {{-- La piel va DESPUÉS del <style> propio del mapa (y de todas las hojas del <head>) para ganar la cascada; ver inicio.blade.php. --}}
    <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-mapplic.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-ficha.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-portada.css') }}">
    {{-- Tema claro/oscuro y preferencias de accesibilidad sin parpadeo (mismos scripts que la portada). --}}
    <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
    <script>try{var a=JSON.parse(localStorage.getItem('ev-a11y')||'{}'),r=document.documentElement;if([87.5,112.5,125,150].indexOf(a.size)>=0)r.style.fontSize=a.size+'%';if(a.dys===true)r.setAttribute('data-ev-dislexia','1');if(a.con===true)r.setAttribute('data-ev-contraste','1');}catch(e){}</script>
@endpush

@section('contenido')
    {{-- Fase 17F-C: encabezado de nivel 1 solo para lectores de pantalla (la página no muestra un título visible). --}}
    <h1 class="sr-only">{{ $mapa['titulo'] }}</h1>

    @if ($mapa['dato_interes'])
        @include('mapas.dato-interes')
    @endif

    {{-- Explora vivo: barra superior y aviso de pantalla completa de la portada (el aviso sustituye al modal de Bootstrap; conserva id="myModal"). --}}
    @include('partials.barra-superior')
    @include('partials.aviso-pantalla-completa')

    @include('partials.mapa-contenedor')
    @include('partials.panel-contenido')
    @include('partials.chat')
    @include('partials.modal-tipo-mapa')
    @include('partials.multimedia')
    @include('partials.test-aviso')
    @include('partials.menu-radial')
    {{-- Explora vivo: diálogo de accesibilidad de la maqueta (sustituye al panel heredado partials/menu-accesibilidad). --}}
    @include('partials.dialogo-accesibilidad')
    @include('partials.final')
@endsection

@push('scripts')
    {{--
        Configuración del mapa para public/js/mapa-comun.js y mapa-tematico.js. Las URL ya son absolutas (asset()), de modo que el JS
        no depende de la ruta desde la que se sirve la página.
          json             URL del archivo de datos de Mapplic.
          carpetaImagenes  URL base de las imágenes del carrusel; «{carpeta}» se sustituye en el navegador por el
                           atributo `carpeta` del lugar (etnias y parques).
          variante         opción `variante` de Mapplic (null = no se envía).
          datoInteres      true = existe el panel #dato_interes.
          ocultarNiveles   true = ocultar .mapplic-levels a los 800 ms (vertientes).
    --}}
    @php
        $configuracionJs = [
            'slug' => $slug,
            'json' => asset($mapa['json']),
            'carpetaImagenes' => asset($mapa['carpeta_imagenes']),
            'variante' => $mapa['variante'],
            'datoInteres' => $mapa['dato_interes'],
            'tutorial' => $mapa['tutorial'],
            'ocultarNiveles' => $mapa['ocultar_niveles'],
        ];
    @endphp
    <script>
        window.EXPLORA_MAPA = @json($configuracionJs, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    </script>
    <script src="{{ asset_v('js/mapa-comun.js') }}"></script>
    {{-- Explora vivo (mismo orden que la portada): categorías/buscador, tema, diálogo de accesibilidad y aviso. ANTES de mapa-tematico.js, que los inicia. --}}
    <script src="{{ asset_v('js/ev/categorias-portada.js') }}"></script>
    <script src="{{ asset_v('js/ev/ui.js') }}"></script>
    <script src="{{ asset_v('js/ev/accesibilidad-portada.js') }}"></script>
    <script src="{{ asset_v('js/ev/aviso-inicio.js') }}"></script>
    <script src="{{ asset_v('js/mapa-tematico.js') }}"></script>
@endpush
