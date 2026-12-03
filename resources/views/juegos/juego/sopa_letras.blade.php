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
--}}
@extends('layouts.juego')

@section('slug', 'sopa_letras')
@section('mundo', 'pradera')
@section('titulo', 'Sopa de letras')
@section('sin_viewport', 'sí')

@push('cabecera')
        <link rel="stylesheet" type="text/css" href="{{ asset_v('juegos/juegos/sopa_letras/style.css') }}" media="all">
        <link rel="stylesheet" href="{{ asset_v('juegos/librerias/bootstrap-5.3/css/bootstrap.min.css') }}">
        <script src="{{ asset_v('juegos/librerias/bootstrap-5.3/js/bootstrap.bundle.min.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
        @include('juegos.partials.explora-api')
        <script type="text/javascript" src="{{ asset_v('juegos/juegos/sopa_letras/wordfind.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('juegos/juegos/sopa_letras/wordfindgame.js') }}"></script>
        <script type="text/javascript" src="{{ asset_v('juegos/juegos/sopa_letras/tag-it.js') }}"></script>
        <script src="{{ asset_v('vendor/sweetalert2/sweetalert2.all.min.js') }}"></script>
        <link rel="stylesheet" href="{{ asset_v('vendor/fontawesome/css/all.min.css') }}">
        @include('juegos.partials.pantalla-css')
        @include('juegos.partials.terminar-css')
        <link rel="stylesheet" href="{{ asset_v('juegos/juegos/sopa_letras/estilo-pagina.css') }}">
        {{-- Piel «Explora vivo» del juego por dentro (fase 2). Después de los css del juego; piel-juego.css (marco) la sigue desde el layout. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego-sopa.css') }}">
@endpush

@section('juego')
  {{--
      HUD propio (fase 2): el temporizador nace aquí y public/juegos/juegos/sopa_letras/hud-ev.js lo MUEVE al hueco #hud-stats del
      marco conservando el id #contador (juego.js lo actualiza). El puntaje de esta partida (10) es fijo y no se muestra.
  --}}
  <div data-hud-pieza hidden>
    <div class="jv-timer" id="sl-timer">
      <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-clock"/></svg>
      <span class="jv-timer__txt ev-num" id="contador" role="timer" aria-label="Tiempo restante">00:00</span>
      <div class="ev-progress jv-timer__bar" aria-hidden="true"><span class="ev-progress__bar"></span></div>
    </div>
  </div>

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

  {{-- Pantalla de victoria: juego.js/wordfindgame.js la muestran con display:flex y opacity:1 (por eso esos dos van en línea). --}}
  <div style="display: none; opacity: 0;" id="final" class="final">
    <div class="sl-final ev-glass ev-glass--strong">
      <img src="{{ asset('juegos/juegos/assets/images/victoria.webp') }}" alt="" class="sl-final__img">
      <h2 class="sl-final__t" id="texto_final">Felicitaciones, has encontrado todas las palabras</h2>
      <p class="sl-final__q">¿Quieres jugar nuevamente?</p>
      <div class="sl-final__acc">
        <button type="button" onclick="window.location.reload(1)" class="ev-btn ev-btn--success">Sí, jugar</button>
        <button type="button" onclick="location.href='/juegos'" class="ev-btn ev-btn--secondary">No, salir</button>
      </div>
    </div>
  </div>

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
        <button type="button" onclick="elegir();" class="ev-btn ev-btn--primary">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-play"/></svg> Crear juego</button>
        <button type="button" id='solve' class="ev-btn ev-btn--accent">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Resolver</button>
        <button type="button" onclick="location.href='/juegos'" class="ev-btn ev-btn--secondary">
          <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver</button>
      </aside>
    </div>
  </div>

  <!-- Modal Bootstrap: nivel. Los onclick conservan selectNivel(10|5) = minutos de la partida. -->
  <div class="modal fade" id="nivelModal" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"
    aria-labelledby="nivelModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title" id="nivelModalLabel">Selecciona un nivel</h2>
        </div>
        <div class="modal-body">
          <div class="jv-choices">
            <div class="nivel-container jv-choice" role="button" tabindex="0" aria-label="Nivel Principiante: 10 minutos para encontrar 10 palabras" onclick="selectNivel(10)">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Principiante</span>
                <span class="jv-choice__desc">10 minutos · 10 palabras</span>
              </span>
            </div>
            <div class="nivel-container jv-choice" role="button" tabindex="0" aria-label="Nivel Experto: 5 minutos para encontrar 10 palabras" onclick="selectNivel(5)">
              <span class="jv-choice__box">
                <span class="jv-choice__stars" aria-hidden="true"><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg><svg class="ev-icon ev-icon--sm"><use href="#i-star"/></svg></span>
                <span class="jv-choice__name">Experto</span>
                <span class="jv-choice__desc">5 minutos · 10 palabras</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
@endsection

@push('pie')
        @include('juegos.partials.pantalla-js')
        @include('juegos.partials.terminar-js')
        <script src="{{ asset_v('juegos/juegos/sopa_letras/juego.js') }}"></script>
        {{-- Después de juego.js: mueve #contador al HUD del marco. --}}
        <script src="{{ asset_v('juegos/juegos/sopa_letras/hud-ev.js') }}"></script>
@endpush
