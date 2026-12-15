{{--
    Juego «completa» (Fase 13): migración de public/juegos/juegos/completa/index.html (se eliminó) a Blade.
    «Completa la oración». Datos en completa.json ({ mapa, nombre, nivel1: [{ oracion, respuesta, opciones }], nivel2 }).

    «Atrapa y construye» (2026-12-14), con el patrón de Adivina la palabra, Sopa, Ubica y Rompecabezas:
      · Las opciones ya no son botones A–D: CRUZAN la escena como objetos del mundo (botellas, meteoritos, piedras, globos,
        aviones de papel, plantas rodadoras: js/cm-carril.js) y se atrapan con un clic, arrastrándolas al hueco o con 1–4.
        En Principiante, si se escapan todas vuelven a pasar; en Experto, a la segunda se pierde la oración.
      · Cada acierto pone una pieza de una CONSTRUCCIÓN del mundo (js/cm-obra.js): castillo de arena, cohete, cabaña, molino,
        salón u oasis; un fallo deja el hueco de la pieza. Al final, de 0 a 3 estrellas sobre lo construido.
      · Racha con multiplicador (×2 desde 3 seguidas, ×3 desde 5) y tres comodines por partida: quitar dos, primera letra y
        más tiempo. La oración va en un papel del mundo dentro del tablero con el marco de Ubica.
      · Ventanas de tema y nivel de Bootstrap vestidas con el marco (sin parpadeo: EVJuego.cambiarVentana); sin «Salir» ni
        «Reiniciar» propios: volver está en la barra y al terminar se abre la ventana final común (guardar_resultado, modo
        «Completa la oración», sin cambios en el contrato).
    Reglas sin DOM en js/cm-partida.js; la página en js/cm-juego.js. Ya no se cargan script.js, piel.js ni styles.css (se
    borraron), ni las imágenes de images/. Piel: css/ev/piel-juego-completa.css.

    URL canónica: /juegos/juegos/completa/ (CON barra final). Lo que se carga en ejecución (JSON, sonidos, mapas) es RELATIVO
    a la URL de la página, por eso JuegoController redirige la forma sin barra.
    Marco «Explora vivo»: el layout envuelve @yield('juego') en <main id="contenido-principal"> y añade el HUD, el fondo «mundo» y los
    diálogos comunes (ver layouts/juego.blade.php). El único h1 es el del HUD del marco.
--}}
@extends('layouts.juego')

@section('slug', 'completa')
@section('mundo', 'desierto')
@section('titulo', 'Completa la Oración')
@section('viewport', 'width=device-width, initial-scale=1.0')

@push('cabecera')
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/completa/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del juego por dentro: ACOTADA a main[data-juego="completa"] y a sus ventanas. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-completa.css') }}">
@endpush

{{-- Barra del juego, ya dentro de #hud-stats desde el servidor: progreso, puntos, racha con multiplicador y aviso. --}}
@section('hud_clase', 'cm-hud-stats')
@section('hud')
    <div class="jv-score cm-progreso">
      <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-test"/></svg>
      <span class="ev-num" id="cm-progreso"></span>
    </div>
    <div class="jv-score cm-puntos">
      <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-star"/></svg>
      <span class="ev-sr-only">Puntos:</span>
      <span class="ev-num" id="cm-puntos">0</span>
    </div>
    <div class="cm-racha" id="cm-racha-caja">
      <svg class="ev-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-9.5z"/></svg>
      <span class="ev-sr-only">Racha de aciertos seguidos:</span>
      <span class="ev-num" id="cm-racha">0</span>
      <span class="cm-multi" id="cm-multi"></span>
    </div>
    <span id="cm-aviso" role="status"></span>
@endsection

@section('juego')
  <div id="cm-principal" class="cm-juego" hidden>
    <div class="cm-grid">
      {{-- Construcción del mundo: cm-obra.js pinta aquí el <svg role="img"> y pone una pieza por acierto. --}}
      <section class="cm-escena cm-marco" aria-label="Construcción">
        <div id="cm-obra" class="cm-obra-caja"></div>
        <div class="cm-estrellas" id="cm-estrellas" role="img" hidden>
          <svg class="cm-estrella" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>
          <svg class="cm-estrella" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>
          <svg class="cm-estrella" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>
        </div>
      </section>

      <section class="cm-tablero cm-marco" aria-labelledby="cm-tablero-t">
        <h2 class="cm-cat" id="cm-tablero-t">Tema: <span id="cm-categoria"></span></h2>
        {{-- La oración en el papel del mundo, con su hueco (también es la zona donde se suelta lo arrastrado). --}}
        <div class="cm-papel" id="cm-papel">
          <p class="cm-oracion"><span id="cm-antes"></span><span class="cm-hueco" id="cm-hueco" aria-label="hueco"></span><span id="cm-despues"></span></p>
        </div>
        {{-- Carril: cm-carril.js crea aquí un <button class="cm-obj"> por opción y los hace cruzar. --}}
        <div class="cm-carril" id="cm-carril" role="group" aria-label="Opciones: atrapa la que completa la oración"></div>
        <p class="cm-ayuda">Atrapa la palabra correcta: haz clic, arrástrala al hueco o pulsa <kbd>1</kbd>–<kbd>4</kbd>.</p>
      </section>

      <div class="cm-comodines" role="group" aria-label="Comodines (uno de cada por partida)">
        <button type="button" class="cm-comodin" id="cm-mitad">
          <span class="cm-comodin__ic" aria-hidden="true">½</span> Quitar dos</button>
        <button type="button" class="cm-comodin" id="cm-letra">
          <img class="cm-comodin__genio" src="{{ asset('juegos/juegos/assets/images/pensando.webp') }}" alt=""> Primera letra</button>
        <button type="button" class="cm-comodin" id="cm-tiempo">
          <svg class="ev-icon cm-comodin__ic" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg> Más tiempo</button>
      </div>
    </div>
    {{-- Lo que pasa en cada jugada, para el lector de pantalla --}}
    <p id="cm-mensaje" class="visually-hidden" aria-live="polite"></p>
  </div>

  <!-- Ventana de tema: las tarjetas (<button>) las pinta cm-juego.js dentro de #cm-temas. -->
  <div class="modal fade cm-modal" id="cmTemaModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="cmTemaModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-body">
          <p class="ev-eyebrow">Paso 1 de 2</p>
          <h2 class="modal-title" id="cmTemaModalLabel">Selecciona un tema</h2>
          <div class="cm-temas" id="cm-temas"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Ventana de nivel: data-nivel = la clave del nivel en completa.json (nivel1 = Principiante, nivel2 = Experto). -->
  <div class="modal fade cm-modal" id="cmNivelModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="cmNivelModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-body">
          <p class="ev-eyebrow">Paso 2 de 2</p>
          <h2 class="modal-title" id="cmNivelModalLabel">Selecciona un nivel</h2>
          <div class="jv-choices">
            <button type="button" class="jv-choice" data-nivel="nivel1" aria-label="Nivel Principiante: oraciones más sencillas; si se escapan, vuelven a pasar">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Principiante</span>
                <span class="jv-choice__desc">Más despacio · si se escapan, vuelven</span>
              </span>
            </button>
            <button type="button" class="jv-choice" data-nivel="nivel2" aria-label="Nivel Experto: oraciones más difíciles, más rápido; a la segunda que se escapan se pierde la oración">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Experto</span>
                <span class="jv-choice__desc">Más rápido · dos pasadas</span>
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
        {{-- Fondo vivo (el de la nave), marco del mundo (el de Ubica), reglas, construcción, carril y, al final, lo que los une. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-fondo.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/arrastra/js/ub-tableros.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/completa/js/cm-partida.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/completa/js/cm-obra.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/completa/js/cm-carril.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/completa/js/cm-juego.js') }}"></script>
@endpush
