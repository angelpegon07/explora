{{--
    Juego «juego_ahorcado» (Fase 13): migración de public/juegos/juegos/juego_ahorcado/index.html (se eliminó) a Blade.
    Ahorcado. Sin <meta viewport> en el original: se conserva así (sección `sin_viewport`). Palabras en pistas.json.

    URL canónica: /juegos/juegos/juego_ahorcado/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Los recursos del HTML pasan por asset() (URL absolutas). El orden de CSS y JS es el del original (cascada y
    dependencias: jQuery antes de explora-api.js y este antes de terminar_juego.js). Sin datos del servidor y sin salida sin escapar.
    El <style> inline se extrajo a estilo-pagina.css, enlazado en la MISMA posición del <head> (misma cascada).
    Marco «Explora vivo» (fase 1): el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los diálogos
    comunes (ver layouts/juego.blade.php). Por eso aquí ya NO van `role="main"` ni `id="contenido-principal"` (los pondría duplicados) ni estilos en <body>:
    el diseño que antes iba en el <body> inline vive ahora en css/ev/piel-juego.css bajo `main.jv-stage[data-juego="<slug>"]`.
    Piel «Explora vivo» por dentro (fase 2): css/ev/piel-juego-ahorcado.css + juegos/juego_ahorcado/hud-ev.js. Marcado reordenado (dibujo, palabra,
    teclado y acciones en paneles de vidrio; intro bajo el HUD); se conservan todos los ids y los onclick que usan ahorcado.js y las pruebas.
    Los títulos propios pasaron a h2/p (el único h1 es el del HUD del marco); se quitó la imagen decorativa del tablero de fichas.
--}}
@extends('layouts.juego')

@section('slug', 'juego_ahorcado')
@section('mundo', 'playa')
@section('titulo', 'Adivina la Palabra')
@section('sin_viewport', 'sí')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/juego_ahorcado/estilo-ahoracado.css') }}">
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/juego_ahorcado/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del juego por dentro (fase 2). Después de los css del juego; piel-juego.css (marco) la sigue desde el layout. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-ahorcado.css') }}">
@endpush

@section('juego')
  {{--
      HUD propio (fase 2): progreso (#numero), intentos (#intentos) y aviso Bien!/Fallo! (#acierto) nacen aquí y
      public/juegos/juegos/juego_ahorcado/hud-ev.js los MUEVE al hueco #hud-stats del marco conservando sus ids (ahorcado.js los
      actualiza). El puntaje se calcula al final y no se muestra en el HUD.
  --}}
  <div data-hud-pieza hidden>
    <div class="jv-score ah-progreso">
      <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-star"/></svg>
      <span class="ev-num" id="numero"></span>
    </div>
    <div class="jv-lives ah-intentos">
      <svg class="jv-heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5C5 15.6 3 12.2 3 9a4.6 4.6 0 0 1 9-1.3A4.6 4.6 0 0 1 21 9c0 3.2-2 6.6-9 11.5z"/></svg>
      <span class="ev-sr-only">Intentos restantes:</span>
      <span class="ev-num" id="intentos">6</span>
    </div>
    <span id="acierto" role="status"></span>
  </div>

  {{-- Intro de Genio. Empieza DEBAJO del HUD (piel-juego-ahorcado.css): el HUD sigue usable y «Omitir» queda a mano. --}}
  <div style="display: none" class="overlay">
    <div class="nube">
      <p class="borde2" id="bienvenida"></p>
    </div>
    <div class="ah-omitir">
      <button type="button" onclick="cerrar_anuncio()" id="btnomitir" class="ev-btn ev-btn--accent">Omitir
        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg></button>
    </div>
  </div>

  <div style="display: none" id="fondo_blanco"></div>

  {{-- Pantalla final: ahorcado.js la muestra con display:flex y opacity:1 (por eso esos dos van en línea). --}}
  <div style="display: none; opacity: 0;" id="final" class="final">
    <div class="ah-final ev-glass ev-glass--strong">
      <img src="{{ asset('juegos/juegos/assets/images/victoria.webp') }}" alt="" id="imagen_final" class="ah-final__img">
      <h2 class="ah-final__t" id="texto_final"></h2>
      <p class="ah-final__q">¿Quieres jugar nuevamente?</p>
      <div class="ah-final__acc">
        <button type="button" onclick="window.location.reload(1)" class="ev-btn ev-btn--success">Sí, jugar</button>
        <button type="button" onclick="location.href='/juegos'" class="ev-btn ev-btn--secondary">No, salir</button>
      </div>
    </div>
  </div>

  <div id="principal" class="main-container ah-juego">
    <div class="ah-grid">
      {{-- Dibujo: se muestra una sola imagen a la vez (ahorcado.js cambia su display en línea según los intentos). --}}
      <section class="ah-dibujo" aria-label="Dibujo del ahorcado">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_6.png') }}" alt="" id="image6" style="display: block">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_5.png') }}" alt="" id="image5" style="display: none">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_4.png') }}" alt="" id="image4" style="display: none">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_3.png') }}" alt="" id="image3" style="display: none">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_2.png') }}" alt="" id="image2" style="display: none">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_1.png') }}" alt="" id="image1" style="display: none">
        <img src="{{ asset('juegos/juegos/juego_ahorcado/img/ahorcado_0.png') }}" alt="" id="image0" style="display: none">
      </section>

      <section class="ah-centro ev-glass ev-glass--strong" aria-label="Palabra por adivinar">
        <h2 class="subtitulo ah-cat">Adivina la palabra «<span id="categoria"></span>»</h2>
        <p id="pista_palabra" class="ah-pista"></p>
        <p class="palabra" id="palabra" aria-live="polite" aria-atomic="true"></p>
      </section>

      <section class="ah-teclado ev-glass" aria-label="Letras y números">
        <div class="flex-row" id="abcdario">
        </div>
      </section>

      <div class="ah-acciones" role="group" aria-label="Opciones del juego">
        <button type="button" class="ev-btn ev-btn--accent" onclick="inicio()" id="reset"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg> Saltar</button>
        <button type="button" class="ev-btn ev-btn--secondary" onclick="location.href='/juegos'" id="pista"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver</button>
      </div>
    </div>
  </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        <script src="{{ asset_v('juegos/juegos/juego_ahorcado/ahorcado.js') }}"></script>
        {{-- Después de ahorcado.js: mueve #numero/#intentos/#acierto al HUD del marco y marca acierto/fallo en las letras. --}}
        <script src="{{ asset_v('juegos/juegos/juego_ahorcado/hud-ev.js') }}"></script>
@endpush
