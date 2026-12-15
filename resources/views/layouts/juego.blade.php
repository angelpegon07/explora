{{--
    Layout COMÚN de las páginas de juego (Fase 13) con el MARCO «Explora vivo» (Fase Juegos, marco fase 1): extiende
    `layouts/base` y se usa en los 7 juegos (`resources/views/juegos/juego/<slug>.blade.php`).
    Maqueta de referencia: docs/mockups/explora-vivo/juego.html (+ juego.css, juego.js, README.md).

    QUÉ APORTA EL MARCO (igual en los 7 juegos; NO toca la lógica de ninguno)
      · Capa de fondo «mundo» (#mundo-fondo) con el paisaje elegido, y HUD de vidrio sticky (header#hud) con: volver al
        portal, nombre real del juego (h1, de App\Support\CatalogoJuegos), pantalla completa (#btn-fs), botón «Mundo» y
        alternador de tema. Ver juegos/marco/cabecera.blade.php.
      · <main id="contenido-principal" tabindex="-1"> que envuelve el contenido de cada juego: es el destino de «Saltar al
        contenido» (antes laberinto y banderas-color no lo tenían).
      · Diálogos nativos <dialog> del marco: elegir mundo (#dlg-mundo) y aviso de pantalla completa (#dlg-fs); ver
        juegos/marco/dialogos.blade.php. El diálogo final de guardado lo crea public/juegos/js/terminar_juego.js.
      · Hojas: fuentes y components del sistema (ANTES de las del juego, para que la cascada del juego siga mandando
        donde ya mandaba). NO se carga base.css: es un reset global que no debe convivir con Bootstrap (ver la cabecera de
        piel-juego.css, que trae solo el mínimo que el marco necesita de él) y `css/ev/piel-juego.css` (DESPUÉS: gana a Bootstrap solo en el marco). Scripts: js/ev/ui.js
        (window.EV: tema y diálogos) y js/ev/marco-juego.js, ANTES de los scripts de cada juego (los juegos llaman a
        `pantalla_completa()` al cargar).

    Lo que rellena cada vista:
      @section('slug', '…')            OBLIGATORIO: carpeta del juego (`config/juegos.php`); rotula el HUD.
      @section('mundo', '…')           mundo inicial si la persona aún no eligió uno (desierto|playa|espacio|pradera|aula|montana).
      @section('titulo', '…')          <title> (escapado por Blade).
      @section('viewport', '…')        contenido del <meta viewport>; o bien @section('sin_viewport', 'sí') para NO emitirlo
                                       (sopa_letras y juego_ahorcado no lo tenían; se conserva el comportamiento).
      @section('atributos_body')       (opcional) atributos EXTRA de <body>: empezar con `@parent` para conservar la clase del marco.
      @section('atributos_main')       (opcional) atributos extra de <main> (p. ej. una clase de modificador).
      @push('cabecera')                hojas de estilo y scripts del <head>, EN SU ORDEN (CSS y JS en la misma pila para
                                       respetar el orden relativo del original). El <style> inline original va como
                                       <link> a `estilo-pagina.css` en su posición.
      @section('hud')                  (opcional) HUD propio del juego, ya dentro de #hud-stats; `hud_clase` añade clases a ese hueco.
      @section('juego')                el cuerpo de la página (sin los scripts finales); el marco lo envuelve en <main>.
      @push('pie')                     scripts del final del <body>, en su orden (jQuery < explora-api < terminar_juego).
    Bloques comunes: parciales en `juegos/partials/` (terminar-css/js, explora-api, pantalla-css/js).

    IMPORTANTE: la URL canónica de cada juego termina en «/» (`/juegos/juegos/<slug>/`) porque el JS y el CSS del juego
    resuelven sus archivos relativos (`datos.json`, `../sounds/…`) contra ella. No se usa <base>. Sin estilos ni scripts
    en línea salvo el pequeño script anti-parpadeo del tema (idéntico al del portal) y el del mundo.
--}}
@extends('layouts.base')

{{-- Sin favicon: los HTML originales de los juegos no lo declaraban. --}}
@section('favicon')
@endsection

{{-- Clase del marco, mundo inicial y fase en <body>. La vista puede añadir atributos propios con `@parent` (ver arriba). --}}
@section('atributos_body') class="jv-game" data-world="@yield('mundo', 'desierto')" data-slug="@yield('slug')"@endsection

@section('cabecera')
        <meta name="color-scheme" content="light dark">
        {{--
            Tema claro/oscuro SIN parpadeo (mismo patrón que el portal y la portada): se aplica el tema guardado ('ev-theme')
            antes del primer pintado; js/ev/ui.js hace lo mismo y enlaza el botón. try/catch: localStorage puede lanzar.
        --}}
        <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
        {{-- Fondo del mundo elegido y fuentes: se piden ya, sin esperar a que los scripts creen las imágenes o a que el CSS las descubra. --}}
        <script>
            window.EV_MUNDOS = @json(array_map(fn (array $m): array => ['nombre' => $m['nombre'], 'img' => asset($m['fondo'])], \App\Support\CatalogoJuegos::MUNDOS));
            (function () {
                var id = null, l = document.createElement('link');
                try { id = localStorage.getItem('ev-juego-mundo'); } catch (e) { /* bloqueado: mundo del juego */ }
                window.EV_MUNDO = Object.prototype.hasOwnProperty.call(EV_MUNDOS, id) ? id : '@yield('mundo', 'desierto')';
                l.rel = 'preload'; l.as = 'image'; l.href = EV_MUNDOS[EV_MUNDO].img;
                document.head.appendChild(l);
            })();
        </script>
        <link rel="preload" as="font" type="font/woff2" href="{{ asset('fonts/ev/fredoka-latin-wght-normal.woff2') }}" crossorigin>
        <link rel="preload" as="font" type="font/woff2" href="{{ asset('fonts/ev/nunito-latin-wght-normal.woff2') }}" crossorigin>
        <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/components.css') }}">
        @stack('cabecera')
        {{-- Última hoja de la cascada: el marco gana a Bootstrap y a la hoja del juego SOLO en lo que le toca. --}}
        <link rel="stylesheet" href="{{ asset_v('css/ev/piel-juego.css') }}">
@endsection

@section('contenido')
{{-- Mundo elegido en una visita anterior (clave `ev-juego-mundo`): se aplica ya, antes del primer pintado, para que el acento no parpadee. --}}
<script>document.body.setAttribute('data-world', EV_MUNDO);</script>
@include('juegos.marco.cabecera', ['juego' => \App\Support\CatalogoJuegos::porSlug($__env->yieldContent('slug'))])
{{-- El paisaje y su nombre se ven desde el primer pintado; marco-juego.js pone después sus capas encima (mismo fondo). --}}
<script>
    document.getElementById('mundo-fondo').style.backgroundImage = 'url("' + EV_MUNDOS[EV_MUNDO].img + '")';
    document.getElementById('hud-sub').textContent = 'Mundo ' + EV_MUNDOS[EV_MUNDO].nombre;
</script>

<main id="contenido-principal" class="jv-stage" tabindex="-1" data-juego="@yield('slug')"@yield('atributos_main')>
@yield('juego')
</main>

@include('juegos.marco.dialogos')
@endsection

@section('scripts_pie')
        {{-- ui.js (window.EV) y marco-juego.js SIN jQuery: van antes de los scripts de cada juego, que llaman a pantalla_completa() al cargar. --}}
        <script src="{{ asset_v('js/ev/ui.js') }}"></script>
        <script src="{{ asset_v('js/ev/marco-juego.js') }}"></script>
        {{-- Materiales de cada mundo (LabArte; necesita LabMapas): el borde del diálogo final en todos los juegos, y todo el laberinto y banderas-color. --}}
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-mapas.js') }}"></script>
        <script src="{{ asset_v('juegos/juegos/laberinto/js/lab-arte.js') }}"></script>
        @stack('pie')
@endsection
