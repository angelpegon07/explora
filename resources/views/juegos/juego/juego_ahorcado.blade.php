{{--
    Juego «juego_ahorcado» (Fase 13): migración de public/juegos/juegos/juego_ahorcado/index.html (se eliminó) a Blade.
    «Adivina la palabra». Sin <meta viewport> en el original: se conserva así (sección `sin_viewport`). Palabras en pistas.json.

    «Rescate» (2026-12-14), siguiendo el patrón de Sopa, Ubica y Rompecabezas:
      · En lugar del ahorcado, una escena de RESCATE distinta en cada mundo (js/ah-rescate.js): cada fallo la empeora un paso.
      · La palabra va en un TABLERO con el marco del mundo (el de Ubica, arrastra/js/ub-tableros.js) y fichas por letra; la pista
        de Genio es una nota clavada; el teclado son fichas del mundo (acierto, fallo, usada) y también se juega con el teclado físico.
      · Varias palabras por partida («Palabra N de M»), racha en la barra y el botón «Descubrir una letra» (cuesta un intento).
      · Ventanas de tema y nivel de Bootstrap vestidas con el marco (sin parpadeo al pasar de una a otra: EVJuego.cambiarVentana).
      · Sin intro de Genio (el búho): tras la pantalla completa se abre directamente la ventana de tema.
      · Al terminar, la ventana final común (guardar_resultado; modo «Ahorcado», sin cambios en el contrato).
    Reglas sin DOM en js/ah-partida.js; la página en js/ah-juego.js. Ya no se cargan ahorcado.js ni hud-ev.js (se borraron),
    ni existen #final, las imágenes ahorcado_0…6.png ni las fichas de imagen. Piel: css/ev/piel-juego-ahorcado.css.

    URL canónica: /juegos/juegos/juego_ahorcado/ (CON barra final). Casi todo lo que carga el juego en ejecución (JSON, sonidos, imágenes
    por JS, url() de CSS) es RELATIVO a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Marco «Explora vivo»: el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los
    diálogos comunes (ver layouts/juego.blade.php). El único h1 es el del HUD del marco.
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
        {{-- Piel «Explora vivo» del juego por dentro. Después de los css del juego; piel-juego.css (marco) la sigue desde el layout. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-ahorcado.css') }}">
@endpush

{{-- Barra del juego, ya dentro de #hud-stats desde el servidor: progreso, intentos, racha y aviso de acierto o fallo. --}}
@section('hud_clase', 'ah-hud-stats')
@section('hud')
    <div class="jv-score ah-progreso">
      <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-star"/></svg>
      <span class="ev-num" id="numero"></span>
    </div>
    <div class="jv-lives ah-intentos">
      <svg class="jv-heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5C5 15.6 3 12.2 3 9a4.6 4.6 0 0 1 9-1.3A4.6 4.6 0 0 1 21 9c0 3.2-2 6.6-9 11.5z"/></svg>
      <span class="ev-sr-only">Intentos restantes:</span>
      <span class="ev-num" id="intentos">6</span>
    </div>
    <div class="ah-racha" id="ah-racha">
      <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-9.5z"/></svg>
      <span class="ev-sr-only">Racha de palabras seguidas:</span>
      <span class="ev-num" id="racha">0</span>
    </div>
    <span id="acierto" role="status"></span>
@endsection

@section('juego')
  <div id="principal" class="ah-juego" hidden>
    <div class="ah-grid">
      {{-- Rescate del mundo: ah-rescate.js pinta aquí el <svg role="img"> y lo cambia con cada fallo. --}}
      <section class="ah-escena ah-marco" aria-label="Rescate">
        <div id="ah-rescate" class="ah-rescate-caja"></div>
      </section>

      <section class="ah-tablero ah-marco" aria-labelledby="ah-tablero-t">
        <h2 class="ah-cat" id="ah-tablero-t">Tema: <span id="categoria"></span></h2>
        {{-- Nota clavada con la pista de Genio --}}
        <div class="ah-nota">
          <img class="ah-nota__genio" src="{{ asset('juegos/juegos/assets/images/pensando.webp') }}" alt="">
          <p id="pista_palabra" class="ah-pista"></p>
        </div>
        {{-- Fichas de la palabra (ah-juego.js); el nombre accesible dice lo que se ve («C, _, S, A»). --}}
        <div class="ah-palabra" id="palabra" role="img"></div>
        <p class="ah-aviso" id="ah-aviso" aria-hidden="true"></p>
      </section>

      <section class="ah-teclado" aria-label="Letras y números">
        <div id="abcdario"></div>
      </section>

      <div class="ah-acciones" role="group" aria-label="Opciones del juego">
        <button type="button" class="ev-btn ev-btn--primary" id="ah-descubrir">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-search"/></svg> Descubrir una letra</button>
        <button type="button" class="ev-btn ev-btn--accent" id="reset">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg> Saltar</button>
      </div>
    </div>
    {{-- Lo que pasa en cada jugada, para el lector de pantalla --}}
    <p id="ah-mensaje" class="visually-hidden" aria-live="polite"></p>
  </div>

  <!-- Ventana de tema: las tarjetas (<button>) las pinta ah-juego.js dentro de #ah-temas. -->
  <div class="modal fade ah-modal" id="ahTemaModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="ahTemaModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-body">
          <p class="ev-eyebrow">Paso 1 de 2</p>
          <h2 class="modal-title" id="ahTemaModalLabel">Selecciona un tema</h2>
          <div class="ah-temas" id="ah-temas"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Ventana de nivel: data-nivel = 1 (Principiante) o 2 (Experto), como en pistas.json (nivel_1 / nivel_2). -->
  <div class="modal fade ah-modal" id="ahNivelModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="ahNivelModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-body">
          <p class="ev-eyebrow">Paso 2 de 2</p>
          <h2 class="modal-title" id="ahNivelModalLabel">Selecciona un nivel</h2>
          <div class="jv-choices">
            <button type="button" class="nivel-container jv-choice" data-nivel="1" aria-label="Nivel Principiante: 10 palabras, 6 intentos por palabra">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Principiante</span>
                <span class="jv-choice__desc">10 palabras · 6 intentos por palabra</span>
              </span>
            </button>
            <button type="button" class="nivel-container jv-choice" data-nivel="2" aria-label="Nivel Experto: palabras y nombres más largos, 6 intentos por palabra">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Experto</span>
                <span class="jv-choice__desc">Palabras más largas · 6 intentos</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
@endsection

@push('pie')
        @include('juegos.partials.terminar-js')
        @include('juegos.partials.pantalla-js')
        {{-- Fondo vivo (el de la nave), marco del mundo (el de Ubica), reglas, rescate y, al final, lo que los une con la página. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-tableros.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/juego_ahorcado/js/ah-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/juego_ahorcado/js/ah-rescate.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/juego_ahorcado/js/ah-juego.js') }}"></script>
@endpush
