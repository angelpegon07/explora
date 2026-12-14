{{--
    Juego «sopa_letras» (Fase 13): migración de public/juegos/juegos/sopa_letras/index.html (se eliminó) a Blade.
    Sopa de letras. Particularidades: (1) carga pantalla_completa.js ANTES de terminar_juego.js (orden inverso al resto, se conserva); (2) el <script> inline de ~235 líneas se extrajo a juego.js, en el mismo sitio, sin cambiar el código (incluido el muerto `readText`); (3) el original no declaraba viewport ni lang: se conserva sin viewport (sección `sin_viewport`) y el layout añade lang="es".

    URL canónica: /juegos/juegos/sopa_letras/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.
    Piel «Explora vivo» por dentro (fase 2): css/ev/piel-juego-sopa.css + juegos/sopa_letras/hud-ev.js. Marcado reordenado (tres paneles de vidrio,
    botones ev-btn, tarjetas de nivel jv-choice, intro bajo el HUD); se conservan todos los ids y los onclick que usan juego.js y las pruebas.
    Los títulos propios pasaron a h2 (el único h1 es el del HUD del marco).
    Sopa «vestida» (2026-12-12): HUD desde el servidor, diálogos de tema (#categoriaModal) y nivel vestidos con el mundo, fondo vivo
    (laberinto/js/lab-fondo.js), trazos y efectos (sopa_letras/sl-vestido.js) y cursores temáticos (css/ev/sl-cursores.css). Sin #final
    propio (ventana final común), sin «Crear juego» y sin tag-it.js.
--}}
@extends('layouts.juego')

@section('slug', 'sopa_letras')
@section('mundo', 'pradera')
@section('titulo', 'Sopa de letras')
@section('sin_viewport', 'sí')

@push('cabecera')
        {{-- Las palabras: juego.js las pide al terminar el saludo; así ya están. --}}
        <link rel="preload" as="fetch" href="{{ asset('juegos/juegos/sopa_letras/datos.json') }}" crossorigin>
        <link rel="stylesheet" type="text/css" href="{{ asset_v('juegos/juegos/sopa_letras/style.css') }}" media="all">
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <script type="text/javascript" src="{{ asset_v('juegos/juegos/sopa_letras/wordfind.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('juegos/juegos/sopa_letras/wordfindgame.js') }}"></script>
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/sopa_letras/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del juego por dentro (fase 2). Después de los css del juego; piel-juego.css (marco) la sigue desde el layout. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-sopa.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/sl-cursores.css') }}">
@endpush

{{-- HUD propio, ya dentro de #hud-stats desde el servidor (antes hud-ev.js lo movía al final de la carga y se veía un instante
     con los estilos viejos). juego.js actualiza #contador; hud-ev.js refleja el tiempo en la barra. --}}
@section('hud_clase', 'sl-hud-stats')
@section('hud')
    <div class="jv-timer" id="sl-timer">
      <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg>
      <span class="jv-timer__txt ev-num" id="contador" role="timer" aria-label="Tiempo restante">00:00</span>
      <div class="ev-progress jv-timer__bar" aria-hidden="true"><span class="ev-progress__bar"></span></div>
    </div>
@endsection

@section('juego')
  {{-- Intro de Genio. Empieza DEBAJO del HUD (piel-juego-sopa.css): el HUD sigue usable y «Omitir» queda a mano. --}}
  <div style="display: none" class="overlay">
    <div class="nube">
      <p class="borde2" id="bienvenida"></p>
    </div>
    <div class="sl-omitir">
      <button type="button" onclick="cerrar_anuncio()" id="btnomitir" class="ev-btn ev-btn--accent">Omitir
        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg></button>
    </div>
  </div>

  <div style="display: none" id="fondo_blanco"></div>

  <div id="principal" class="sl-juego">
    <div class="sl-grid">
      <aside id="pal" class="sl-palabras ev-glass ev-glass--strong" aria-labelledby="sl-palabras-t">
        <h2 id="sl-palabras-t" class="sl-t">Palabras</h2>
        <div id='Palabras'>

        </div>
      </aside>

      <section class="sl-tablero ev-glass" aria-label="Sopa de letras">
        <div id='juego'></div>
      </section>

      <aside class="sl-opciones ev-glass ev-glass--strong" aria-label="Opciones del juego">
        <button type="button" id='solve' class="ev-btn ev-btn--accent" aria-label="Rendirse y ver las palabras">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Rendirse</button>
        <button type="button" onclick="location.href='/juegos'" class="ev-btn ev-btn--secondary">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver</button>
      </aside>
    </div>
  </div>

  <!-- Modal Bootstrap: categoría (las tarjetas las pinta juego.js en #categorias). -->
  <div class="modal fade sl-modal" id="categoriaModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="categoriaModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-xl">
      <div class="modal-content">
        <div class="modal-body">
          <p class="ev-eyebrow">Paso 1 de 2</p>
          <h2 class="modal-title" id="categoriaModalLabel">Selecciona un tema</h2>
          <div class="sl-cats" id="categorias"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal Bootstrap: nivel. Los onclick conservan selectNivel(10|7|5) = minutos de la partida. -->
  <div class="modal fade sl-modal" id="nivelModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="nivelModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-lg">
      <div class="modal-content">
        <div class="modal-body">
          <p class="ev-eyebrow">Paso 2 de 2</p>
          <h2 class="modal-title" id="nivelModalLabel">Selecciona un nivel</h2>
          <div class="jv-choices">
            <button type="button" class="nivel-container jv-choice" aria-label="Nivel Principiante: 10 minutos para encontrar 10 palabras" onclick="selectNivel(10)">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Principiante</span>
                <span class="jv-choice__desc">10 minutos · 10 palabras</span>
              </span>
            </button>
            <button type="button" class="nivel-container jv-choice" aria-label="Nivel Intermedio: 7 minutos para encontrar 10 palabras" onclick="selectNivel(7)">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Intermedio</span>
                <span class="jv-choice__desc">7 minutos · 10 palabras</span>
              </span>
            </button>
            <button type="button" class="nivel-container jv-choice" aria-label="Nivel Experto: 5 minutos para encontrar 10 palabras" onclick="selectNivel(5)">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Experto</span>
                <span class="jv-choice__desc">5 minutos · 10 palabras</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
@endsection

@push('pie')
        @include('juegos.partials.pantalla-js')
        @include('juegos.partials.terminar-js')
        {{-- Fondo vivo de la nave y lo que se ve alrededor de la lógica (trazo, destellos, material del mundo). --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/sopa_letras/sl-vestido.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/sopa_letras/juego.js') }}"></script>
        {{-- Después de juego.js: mueve #contador al HUD del marco. --}}
        <script src="{{ asset_v('juegos/juegos/sopa_letras/hud-ev.js') }}"></script>
@endpush
