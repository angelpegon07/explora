{{--
    Portada del sitio (`/`): mapa general de departamentos + ficha del departamento + test (quiz). Fase 11: migración de
    `public/index.html` (se eliminó) a Blade, reutilizando el layout y los parciales de los mapas temáticos (Fase 10).

    La entrega InicioController; no recibe datos: no hay nada dinámico en el HTML (la ficha y el quiz se piden a la API
    desde el navegador: verMas.js y quiz.js, contrato de ids intacto).

    Diferencias frente a los mapas temáticos (por eso se parametrizan los parciales):
      - Orden de CSS propio (general.css ANTES que utilidad.css): la cascada depende de él.
      - Usa `mapplic/mapplic.js` (los mapas temáticos usan mapplic_generico.js).
      - Chat completo, aviso de pantalla completa (#myModal ya NO es el modal de Bootstrap: ver partials/aviso-pantalla-completa),
        barra superior de píldoras, ficha del departamento, test real (`test-quiz`), visor ampliado.
--}}
@extends('layouts.sitio')

@section('titulo', 'Explora Colombia y aprende')

{{-- Orden original del <head> de la portada: general.css, icono y, al final, utilidad.css. --}}
@section('hojas_orden')
        <link rel="stylesheet" href="{{ asset_v('css/general.css') }}">
        <link rel="shortcut icon" href="{{ asset('juegos/images/Isotipo.png') }}">
        <link rel="stylesheet" href="{{ asset_v('css/utilidad.css') }}">
@endsection

@section('script_mapplic', asset_v('mapplic/mapplic.js'))

{{--
    Explora vivo, fase Portada: «piel» sobre Mapplic (solo CSS, sin cambiar marcado ni JS).
    `ev-piel` acota TODAS las reglas de css/ev/piel-mapplic.css a esta página (los mapas temáticos no la llevan).
    Se redefine `atributos_body` entera (sin @parent) y se conserva el `style` que ponía layouts/sitio.
--}}
@section('atributos_body') class="ev-piel" style="overflow: hidden; max-height: 100vh;"@endsection

@push('estilos')
    {{--
        Explora vivo: fuentes (Fredoka/Nunito) y piel de Mapplic. Van AQUÍ (final del <head>, tras utilidad.css, general.css,
        mapplic.css, style.css y map.css) para que la piel gane la cascada sin recurrir a !important; no se añaden a
        `hojas_orden`, cuyo orden relativo vigila InicioTest.
        Fase Ficha: piel-ficha.css (ficha del departamento, test, pantalla final, visores multimedia, lightbox y avisos de
        SweetAlert2; esta última sustituye al <style> inline que había aquí) va justo DESPUÉS de piel-mapplic.css.
    --}}
    <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-mapplic.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-ficha.css') }}">
    {{-- Portada tanda 1: barra superior de píldoras y aviso inicial (reglas nuevas; no toca Mapplic). --}}
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-portada.css') }}">
    {{-- Animación «Construyendo el mapa»: en el <head> para pintarse en el primer render (partials/cargando-mapa). --}}
    <link rel="stylesheet" href="{{ asset_v('css/ev/carga-mapa.css') }}">
    {{--
        Tema claro/oscuro SIN parpadeo: se aplica el tema guardado ('ev-theme') antes del primer pintado. js/ev/ui.js
        (al final del body) hace lo mismo y además enlaza el botón [data-ev-theme-toggle]. try/catch: localStorage puede
        lanzar en modo privado.
    --}}
    <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
    {{--
        Preferencias de accesibilidad SIN parpadeo (localStorage 'ev-a11y' = {size, dys, con}; las escribe
        js/ev/accesibilidad-portada.js, que valida y vuelve a aplicar todo al cargar): tamaño del texto (% del <html>, solo
        los escalones válidos), modo dislexia y contraste alto (atributos que usa css/ev/piel-portada.css §7).
    --}}
    <script>try{var a=JSON.parse(localStorage.getItem('ev-a11y')||'{}'),r=document.documentElement;if([87.5,112.5,125,150].indexOf(a.size)>=0)r.style.fontSize=a.size+'%';if(a.dys===true)r.setAttribute('data-ev-dislexia','1');if(a.con===true)r.setAttribute('data-ev-contraste','1');}catch(e){}</script>
@endpush

@section('contenido')
    {{-- Fase 17F-C: encabezado de nivel 1 solo para lectores de pantalla (la página no muestra un título visible). --}}
    <h1 class="sr-only">Explora Colombia: mapa interactivo de los departamentos</h1>

    @include('partials.barra-superior')
    @include('partials.aviso-pantalla-completa')
    {{-- Cargador del mapa (fijo, bajo la barra, el panel y el aviso). Lo cierra js/ev/cargando-mapa.js. --}}
    @include('partials.cargando-mapa')
    @include('partials.mapa-contenedor', ['cargandoMapa' => true])
    @include('partials.panel-contenido')
    @include('partials.chat', ['chatCompleto' => true])
    @include('partials.modal-tipo-mapa')
    @include('partials.ficha-departamento')
    @include('partials.multimedia')

    {{-- Departamento elegido: lo escribe mapplic.js al abrir una ficha y lo lee quiz.js para pedir sus preguntas. --}}
    <input type="hidden" id="departamento_seleccionado">

    @include('partials.test-quiz')
    @include('partials.menu-radial')
    {{-- Explora vivo: diálogo de accesibilidad de la maqueta (sustituye en la portada al panel heredado partials/menu-accesibilidad). --}}
    @include('partials.dialogo-accesibilidad')
    @include('partials.final')
    @include('partials.lightbox-imagen')
@endsection

@push('scripts')
    {{--
        Configuración para public/js/mapa-comun.js e inicio.js (misma forma que `window.EXPLORA_MAPA` de los mapas):
          json             URL absoluta del archivo de datos de Mapplic.
          carpetaImagenes  URL base del carrusel de imágenes (`verImagenes`).
          ocultarNiveles   true: a los 800 ms se oculta el selector de niveles de Mapplic (siempre, en la portada).
        @json con las banderas HEX_*: los datos nunca se concatenan en cadenas de JS.
    --}}
    @php
        $configuracionJs = [
            'slug' => 'inicio',
            'json' => asset('departamentos.json'),
            'carpetaImagenes' => asset('multimedia/imagenes'),
            'variante' => null,
            'datoInteres' => false,
            'ocultarNiveles' => true,
        ];
    @endphp
    <script>
        window.EXPLORA_MAPA = @json($configuracionJs, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    </script>
    {{--
        Explora vivo: resumen del departamento en la tarjeta de Mapplic (capital, población, clima... vía
        GET /api/v1/departamentos/{id}/resumen). Debe ir DESPUÉS de mapplic.js (lo carga el layout) porque mapplic.js lo
        invoca al abrir la tarjeta; solo la portada lo carga (los mapas temáticos no).
    --}}
    <script src="{{ asset_v('js/ev/resumen-departamento.js') }}"></script>
    <script src="{{ asset_v('js/mapa-comun.js') }}"></script>
    {{-- Tanda 2: panel «Categorías» y buscador en la barra superior; ANTES de inicio.js, que lo inicia tras crear Mapplic. --}}
    <script src="{{ asset_v('js/ev/categorias-portada.js') }}"></script>
    {{-- Explora vivo: utilidades (tema claro/oscuro con el botón de la barra superior) y aviso inicial. Tras mapa-comun.js (pantallaCompleta). --}}
    <script src="{{ asset_v('js/ev/ui.js') }}"></script>
    {{-- Diálogo de accesibilidad (partials/dialogo-accesibilidad). Tras ui.js (EV.openDialog/closeDialog). --}}
    <script src="{{ asset_v('js/ev/accesibilidad-portada.js') }}"></script>
    {{-- Cierra la animación de carga con `explora:mapa-listo` (mapplic.js). ANTES de aviso-inicio.js, que espera su fin. --}}
    <script src="{{ asset_v('js/ev/cargando-mapa.js') }}"></script>
    <script src="{{ asset_v('js/ev/aviso-inicio.js') }}"></script>
    <script src="{{ asset_v('js/inicio.js') }}"></script>
@endpush
