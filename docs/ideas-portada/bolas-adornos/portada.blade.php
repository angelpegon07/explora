{{--
    Portada del sitio unificado (`/`): dos botones redondos que entran rodando desde los costados y llevan a las dos mitades de la aplicación.
      - «Explora»    → `/explora`  el mapa interactivo de Colombia (antes vivía en `/`).
      - «Explorador» → `/admin`    el panel de administración de contenidos.
    Es una página estática y sin sesión (ver `PortadaController` y `routes/web.php`). Usa el layout `base` (sin Bootstrap ni
    librerías) y su propia hoja `css/portada.css`, que se apoya en los tokens de `css/ev/tokens.css` (colores, tipografía,
    radios y sombras del sitio; ya incluye modo oscuro). Cada tarjeta ES un enlace real (`<a>`), así que funciona con teclado,
    lector de pantalla y sin JavaScript; las imágenes son decorativas (alt vacío) porque el título ya nombra el destino.
    Sin estilos ni scripts en línea (la CSP está en modo informe), salvo el mismo script de tema que usan las demás páginas.
--}}
@extends('layouts.base')

@section('titulo', 'Explora · Portada')

@section('atributos_body') class="pt-page"@endsection

@section('cabecera')
    <meta name="description"
        content="Portada de Explora: elige entre el mapa interactivo de Colombia y la administración de contenidos.">
    <meta name="color-scheme" content="light dark">
    <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/portada.css') }}">
    {{-- Tema claro/oscuro SIN parpadeo (mismo patrón que el resto de páginas «Explora vivo»). --}}
    <script>
        try {
            var t = localStorage.getItem('ev-theme');
            if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
        } catch (e) {}
    </script>
@endsection

@section('contenido')
    <main class="pt-main" role="main" id="contenido-principal" tabindex="-1">
        {{-- Capa decorativa (aria-hidden, sin interacción): pines sobre el mapa, secciones de Explora flotando, búho y destellos. --}}
        <div class="pt-adorno" aria-hidden="true">
            <div class="pt-brillos"></div>
            <div class="pt-pines">
                <span class="pt-pin pt-pin--guajira"><i>La Guajira</i></span>
                <span class="pt-pin pt-pin--atlantico"><i>Atlántico</i></span>
                <span class="pt-pin pt-pin--san-andres"><i>San Andrés</i></span>
                <span class="pt-pin pt-pin--choco"><i>Chocó</i></span>
                <span class="pt-pin pt-pin--valle"><i>Valle del Cauca</i></span>
                <span class="pt-pin pt-pin--narino"><i>Nariño</i></span>
                <span class="pt-pin pt-pin--amazonas"><i>Amazonas</i></span>
            </div>
            <img class="pt-sat pt-sat--1" src="{{ asset('img/juegos.png') }}" alt="" width="96" height="96">
            <img class="pt-sat pt-sat--2" src="{{ asset('img/linea.png') }}" alt="" width="96" height="96">
            <img class="pt-sat pt-sat--3" src="{{ asset('img/chat.png') }}" alt="" width="96" height="96">
            <img class="pt-sat pt-sat--4" src="{{ asset('img/maquina.png') }}" alt="" width="96" height="96">
            <img class="pt-buho" src="{{ asset('img/pensando.png') }}" alt="" width="150" height="150">
        </div>

        <header class="pt-cabecera">
            <img class="pt-logo" src="{{ asset('img/Isotipo.png') }}" alt="" width="140" height="140">
            <h1 class="pt-titulo">Explora</h1>
            <p class="pt-lema">Elige por dónde quieres empezar.</p>
        </header>

        <ul class="pt-bolas" role="list">
            <li>
                <a class="pt-bola pt-bola--explora" id="tarjeta-explora" href="{{ url('/explora') }}">
                    <span class="pt-bola__disco">
                        <span class="pt-bola__orbita" aria-hidden="true"></span>
                        <img class="pt-bola__img" src="{{ asset('img/general.png') }}" alt="" width="220"
                            height="220">
                    </span>
                    <span class="pt-bola__nombre">Explora</span>
                    <span class="pt-bola__texto">Mapa interactivo de Colombia</span>
                </a>
            </li>
            <li>
                <a class="pt-bola pt-bola--explorador" id="tarjeta-explorador" href="{{ url('/admin') }}">
                    <span class="pt-bola__disco">
                        <span class="pt-bola__orbita" aria-hidden="true"></span>
                        <img class="pt-bola__img" src="{{ asset('img/test.png') }}" alt="" width="220"
                            height="220">
                    </span>
                    <span class="pt-bola__nombre">Administrador</span>
                    <span class="pt-bola__texto">Administración de contenidos</span>
                </a>
            </li>
        </ul>
    </main>
@endsection
