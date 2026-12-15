{{--
    Marco de los juegos, parte superior: fondo «mundo», región de anuncios y HUD de vidrio.
    Lo incluye layouts/juego.blade.php. Maqueta: docs/mockups/explora-vivo/juego.html (cabecera, sin los controles de demostración).

    Recibe `$juego`: los datos del juego (App\Support\CatalogoJuegos::porSlug) o null si el slug no existe (no debería pasar).

    Contrato con js/ev/marco-juego.js (no renombrar sin cambiarlo allí):
      #mundo-fondo   capa donde el JS crea una <img> por mundo (rutas de data-img de los botones de #dlg-mundo).
      #sr-live       región role=status para anunciar cambios (mundo, pantalla completa); la usa también terminar_juego.js.
      #hud-sub       subtítulo del HUD («Mundo X»); los juegos pueden cambiarlo con window.EVJuego.subtitulo(texto).
      #hud-stats     HUD propio de cada juego: lo rellena la vista con @section('hud') o, si no, el script del juego.
      #btn-fs        pantalla completa: nace oculto y el JS lo muestra solo si existe la Fullscreen API.
      #btn-mundo     abre #dlg-mundo.
      .jv-hud__ctx   nivel y categoría de la partida, bajo el título (EVJuego.contexto(texto)); mientras tiene texto
                     sustituye al subtítulo «Mundo X». Los juegos con EvPartida ponen aquí su #np-contexto.
      #btn-reiniciar «Reiniciar», igual en todos los juegos: hace lo que el juego registre con EVJuego.alReiniciar(fn) o,
                     si no registró nada, recarga la página (volver a empezar desde la elección de tema).
--}}
<div class="jv-world" id="mundo-fondo" aria-hidden="true"></div>

{{-- Anuncios para lector de pantalla (cambio de mundo, pantalla completa). Texto estático + aria-live solo en eventos. --}}
<p class="ev-sr-only" id="sr-live" role="status" aria-live="polite"></p>

<header class="jv-hud ev-glass ev-glass--strong" id="hud">
    <div class="jv-hud__main">
        <a class="ev-btn ev-btn--secondary ev-btn--icon jv-hud__back" href="{{ url('/juegos') }}" aria-label="Volver al portal de juegos">
            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg>
        </a>
        <div class="jv-hud__title">
            <h1>{{ $juego['titulo'] ?? 'Juego' }}</h1>
            <p class="jv-hud__sub" id="hud-sub">Mundo {{ \App\Support\CatalogoJuegos::MUNDOS[$__env->yieldContent('mundo', 'desierto')]['nombre'] }}</p>
            <p class="jv-hud__ctx" id="hud-ctx"></p>
        </div>

        <div class="jv-hud__tools">
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--sm jv-hud__reiniciar" id="btn-reiniciar" aria-label="Reiniciar la partida">
                <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg>
                <span class="jv-hud__reiniciar-txt" aria-hidden="true">Reiniciar</span>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--sm jv-hud__mundo" id="btn-mundo" aria-haspopup="dialog" data-ev-open-dialog="dlg-mundo">
                <svg class="ev-icon ev-icon--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m3 19 5.5-9 4 6.2 2.5-3.7L21 19zM17 5.5a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z"/></svg>
                <span class="jv-hud__mundo-txt">Mundo</span>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm" id="btn-fs" aria-pressed="false" aria-label="Activar pantalla completa" hidden>
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-fullscreen"/></svg>
            </button>
            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm" data-ev-theme-toggle aria-pressed="false" aria-label="Cambiar a tema oscuro">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-moon"/></svg>
            </button>
        </div>

        {{-- HUD propio de cada juego (temporizador, puntaje, vidas, pausa). Con @section('hud') sale ya colocado desde el servidor;
             sin ella queda vacío y oculto, y lo llena el script del juego. --}}
        @hasSection('hud')
        <div class="jv-hud__stats @yield('hud_clase')" id="hud-stats">
@yield('hud')
        </div>
        @else
        <div class="jv-hud__stats" id="hud-stats" hidden></div>
        @endif
    </div>
</header>
