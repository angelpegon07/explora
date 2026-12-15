{{--
    Portal de juegos (`/juegos`) con el rediseño «Explora vivo» (Fase Juegos). Sustituye al portal con Bootstrap 5.3 /
    AOS / SweetAlert (ver DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md, «Fase Juegos: portal»).
    Maqueta de referencia: docs/mockups/explora-vivo/juegos.html.

    Lo entrega PortalJuegosController con:
      $haySesion      bool  SESIÓN DE SERVIDOR con cuenta activa (decide qué botones se ven, sin parpadeo).
      $juegos         array los 7 juegos de App\Support\CatalogoJuegos (slug, id, titulo, descripcion, fondo, ilustracion,
                             ancha, alt, niveles, url, ranking{modos, categorias}).
      $niveles        array niveles que existen de verdad (chips del filtro), en orden de dificultad.
      $totalNiveles   int   niveles de dificultad distintos (cifra del hero).
      $totalAvatares  int   avatares con imagen (cifra del hero).

    NO carga Bootstrap, styles.css, clouds.css, AOS ni main.js/clouds.js. Hojas: tokens (base.blade), fuentes, base,
    components, radial y portal-juegos (orden recomendado de la documentación; `base.css` jamás con Bootstrap).
    Scripts: jQuery (lo exige ExploraApi, que hace sus peticiones con $.ajax; NO hay Bootstrap ni plugins), explora-api.js,
    ui.js (tema, diálogos, pestañas), radial.js y portal-juegos.js (sesión, cifras, filtro y ranking).
    Sin onclick ni estilos en línea (la CSP está en modo informe y se quiere poder enforzar): todo va por atributos data-*.
--}}
@extends('layouts.base')

@section('titulo', 'Juegos Educativos Explora')
@section('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')

@section('atributos_body') class="jv-page"@endsection

{{-- El icono va entre las hojas (posición original), con su `type`: se anula el de base y se emite en `cabecera`. --}}
@section('favicon')
@endsection

@section('cabecera')
        <link rel="shortcut icon" href="{{ asset('juegos/images/Isotipo.png') }}" type="image/x-icon">
        <meta name="description" content="Portal de juegos educativos de Explora: siete juegos sobre Colombia, niveles y un Top 5 por juego.">
        <meta name="color-scheme" content="light dark">
        <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/base.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/components.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/radial.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/portal-juegos.css') }}">
        {{--
            Tema claro/oscuro SIN parpadeo (mismo patrón que la portada): se aplica el tema guardado ('ev-theme') antes del
            primer pintado; js/ev/ui.js hace lo mismo y enlaza el botón. try/catch: localStorage puede lanzar en modo privado.
        --}}
        <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
@endsection

@section('contenido')

    {{-- ===== Barra superior de vidrio ===== --}}
    <header class="jv-top ev-glass ev-glass--strong">
        <div class="ev-container jv-top__row">
            <a class="jv-brand" href="{{ url('/explora') }}" aria-label="Explora, ir a la portada">
                <img src="{{ asset('img/Isotipo.png') }}" alt="" width="40" height="40">
                <span class="jv-brand__name">Explora</span>
            </a>
            <div class="jv-top__spacer"></div>

            {{-- Sesión: el SERVIDOR decide qué se ve ($haySesion); portal-juegos.js lo actualiza tras iniciar o cerrar sesión. --}}
            <div class="jv-session">
                <button type="button" id="btn-iniciar" class="ev-btn ev-btn--sm" data-ev-open-dialog="dlg-login" @if ($haySesion) hidden @endif>
                    <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-user"/></svg> Iniciar sesión
                </button>
                <a id="btn-perfil" class="jv-me" href="{{ url('/perfil') }}" @unless ($haySesion) hidden @endunless>
                    {{-- Hasta conocer el avatar (lo escribe el JS desde la sesión) se muestra un icono neutro. --}}
                    <span class="ev-avatar ev-avatar--sm" id="jv-avatar"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-user"/></svg></span>
                    <span class="jv-me__label">Mi Perfil</span>
                </a>
                <button type="button" id="btn-cerrar" class="ev-btn ev-btn--ghost ev-btn--sm" data-ev-open-dialog="dlg-salir" @unless ($haySesion) hidden @endunless>Salir</button>
            </div>

            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm" data-ev-theme-toggle aria-pressed="false" aria-label="Cambiar a tema oscuro">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-moon"/></svg>
            </button>
        </div>
    </header>

    <main id="contenido-principal" tabindex="-1">

        {{-- ===== Hero: mapa atenuado, nubes decorativas y cifras ===== --}}
        <section class="jv-hero" aria-labelledby="t-hero">
            <div class="jv-hero__scene" aria-hidden="true">
                <img class="jv-hero__map" src="{{ asset('juegos/images/colombia.webp') }}" alt="" width="1351" height="585" fetchpriority="high">
                @foreach ([1, 2, 3] as $n)
                    <svg class="jv-cloud jv-cloud--{{ $n }}" viewBox="0 0 200 80" focusable="false"><path fill="currentColor" d="M40 72a26 26 0 0 1 3-52 34 34 0 0 1 64-8 30 30 0 0 1 46 22 24 24 0 0 1 4 38z"/></svg>
                @endforeach
            </div>
            <div class="ev-container jv-hero__inner">
                <div class="jv-hero__copy">
                    <p class="ev-eyebrow">Juegos educativos Explora</p>
                    <h1 class="ev-display" id="t-hero">¡Juega y aprende Colombia!</h1>
                    <p class="jv-hero__lead">{{ count($juegos) }} juegos para recorrer el país, descubrir su cultura y competir con tus compañeros. Elige tu nivel y sube al Top 5.</p>
                    <div class="ev-cluster jv-hero__cta">
                        <a class="ev-btn ev-btn--lg" href="#juegos">Jugar ahora <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg></a>
                        <a class="ev-btn ev-btn--secondary ev-btn--lg" href="#ranking"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-trophy"/></svg> Ver ranking</a>
                    </div>
                </div>
                {{-- Cifras calculadas de los datos reales (catálogo y archivos de avatares); ver CatalogoJuegos. --}}
                <ul class="jv-stats" role="list">
                    @foreach ([[count($juegos), 'juegos'], [$totalNiveles, 'niveles'], [$totalAvatares, 'avatares']] as [$cifra, $etiqueta])
                        <li class="jv-stat ev-glass ev-glass--strong">
                            <span class="jv-stat__num ev-num" data-count="{{ $cifra }}" aria-hidden="true">{{ $cifra }}</span>
                            <span class="jv-stat__label"><span class="ev-sr-only">{{ $cifra }} </span>{{ $etiqueta }}</span>
                        </li>
                    @endforeach
                </ul>
            </div>
        </section>

        <div class="ev-container">

            {{-- ===== Aviso de invitado: solo sin sesión (el JS lo oculta/muestra al iniciar o cerrar sesión) ===== --}}
            <aside class="jv-banner" id="banner-invitado" aria-label="Aviso para invitados" @if ($haySesion) hidden @endif>
                <span class="jv-banner__icon" aria-hidden="true"><svg class="ev-icon ev-icon--lg" focusable="false"><use href="#i-star"/></svg></span>
                <div class="jv-banner__text">
                    <p class="jv-banner__title">Inicia sesión para guardar tu progreso</p>
                    <p class="ev-small ev-soft">Con tu cuenta, tu nombre, grado y avatar se toman de tu perfil y tus partidas quedan en tu historial.</p>
                </div>
                <button type="button" class="ev-btn ev-btn--accent" data-ev-open-dialog="dlg-login">Iniciar sesión</button>
            </aside>

            {{-- ===== Juegos ===== --}}
            <section class="jv-section" id="juegos" aria-labelledby="t-juegos">
                <header class="jv-section__head">
                    <div>
                        <p class="ev-eyebrow">{{ count($juegos) }} juegos</p>
                        <h2 id="t-juegos">Elige tu aventura</h2>
                    </div>
                    <div class="jv-filters">
                        <p class="ev-label" id="lbl-nivel">Filtrar por nivel</p>
                        <div class="ev-chips jv-chips" role="group" aria-labelledby="lbl-nivel" id="filtro-nivel" data-ev-single>
                            <button type="button" class="ev-chip" aria-pressed="true" data-nivel="todos">Todos</button>
                            @foreach ($niveles as $nivel)
                                <button type="button" class="ev-chip" aria-pressed="false" data-nivel="{{ mb_strtolower($nivel) }}">{{ $nivel }}</button>
                            @endforeach
                        </div>
                    </div>
                </header>
                <p class="ev-sr-only" id="filtro-estado" role="status" aria-live="polite"></p>

                @php
                    // Color de la insignia de cada nivel (el texto siempre dice el nivel: el color es solo refuerzo).
                    $colorNivel = ['Principiante' => 'success', 'Intermedio' => 'accent', 'Experto' => 'danger', 'Normal' => 'primary'];
                @endphp
                <ul class="jv-grid" role="list" id="rejilla">
                    @foreach ($juegos as $juego)
                        <li class="jv-grid__item" data-id="{{ $juego['id'] }}" data-niveles="{{ mb_strtolower(implode(' ', $juego['niveles'])) }}">
                            <a class="ev-card ev-card--interactive ev-card--juego jv-card" href="{{ $juego['url'] }}" data-juego="{{ $juego['slug'] }}" aria-labelledby="jv-t-{{ $juego['id'] }}" aria-describedby="jv-d-{{ $juego['id'] }}">
                                <span class="ev-card__media jv-media">
                                    {{-- Fondo e ilustración decorativos (alt vacío): el título de la tarjeta ya nombra el juego. --}}
                                    <img class="jv-media__bg" src="{{ asset($juego['fondo']) }}" alt="{{ $juego['alt'] }}" width="480" height="300" loading="lazy">
                                    @if ($juego['ilustracion'])
                                        <img class="jv-media__icon{{ $juego['ancha'] ? ' jv-media__icon--wide' : '' }}{{ ! empty($juego['escena']) ? ' jv-media__icon--escena' : '' }}" src="{{ asset($juego['ilustracion']) }}" alt="{{ $juego['alt'] }}" width="{{ $juego['ancha'] ? 300 : 200 }}" height="{{ $juego['ancha'] ? 160 : 200 }}" loading="lazy">
                                    @endif
                                    <span class="ev-card__play" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-play"/></svg></span>
                                </span>
                                <span class="ev-card__body">
                                    <span class="ev-card__title" id="jv-t-{{ $juego['id'] }}">{{ $juego['titulo'] }}</span>
                                    <span class="ev-card__text" id="jv-d-{{ $juego['id'] }}">{{ $juego['descripcion'] }}</span>
                                    <span class="ev-card__meta">
                                        @foreach ($juego['niveles'] as $nivel)
                                            <span class="ev-badge ev-badge--{{ $colorNivel[$nivel] ?? 'primary' }}">{{ $nivel }}</span>
                                        @endforeach
                                    </span>
                                </span>
                                <span class="ev-card__footer"><span class="ev-btn ev-btn--sm jv-card__go" aria-hidden="true">Jugar</span></span>
                            </a>
                        </li>
                    @endforeach
                </ul>
            </section>

            {{-- ===== Ranking Top 5 por juego (datos reales: GET /api/v1/ranking) ===== --}}
            <section class="jv-section" id="ranking" aria-labelledby="t-ranking">
                <header class="jv-section__head">
                    <div>
                        <p class="ev-eyebrow">Los mejores de cada juego</p>
                        <h2 id="t-ranking">Top 5</h2>
                    </div>
                </header>
                <div class="jv-rank">
                    <div class="jv-rank__panel ev-glass ev-glass--strong">
                        <div class="jv-rank__tabs">
                            <div class="ev-tabs" role="tablist" aria-label="Ranking por juego" id="tabs-ranking">
                                @foreach ($juegos as $juego)
                                    <button type="button" class="ev-tab" role="tab" id="tab-{{ $juego['id'] }}" aria-controls="panel-{{ $juego['id'] }}" aria-selected="{{ $loop->first ? 'true' : 'false' }}" @unless ($loop->first) tabindex="-1" @endunless>{{ $juego['corto'] }}</button>
                                @endforeach
                            </div>
                        </div>

                        @foreach ($juegos as $juego)
                            @php($rk = $juego['ranking'])
                            {{--
                                Un panel por juego. El ranking de la API se consulta por juego + nivel + categoría (los tres son
                                obligatorios: no hay un Top 5 «global» por juego), por eso cada panel lleva sus selectores; los
                                que solo tienen una opción se muestran como texto. Se cargan al activar la pestaña (portal-juegos.js).
                            --}}
                            <div class="ev-tabpanel" role="tabpanel" id="panel-{{ $juego['id'] }}" aria-labelledby="tab-{{ $juego['id'] }}" tabindex="0" data-jv-panel @unless ($loop->first) hidden @endunless>
                                <div class="jv-rank__game"><h3>{{ $juego['titulo'] }}</h3></div>
                                <form class="jv-rank__filters" data-jv-filtros>
                                    @if (count($rk['modos']) > 1)
                                        <div class="ev-field">
                                            <label class="ev-label" for="modo-{{ $juego['id'] }}">Modo</label>
                                            <div class="ev-select"><select id="modo-{{ $juego['id'] }}" name="juego" data-jv-campo>
                                                @foreach ($rk['modos'] as $modo)<option value="{{ $modo['juego'] }}">{{ $modo['etiqueta'] }}</option>@endforeach
                                            </select></div>
                                        </div>
                                    @else
                                        <input type="hidden" name="juego" value="{{ $rk['modos'][0]['juego'] }}" data-jv-campo>
                                    @endif
                                    @if (count($juego['niveles']) > 1)
                                        <div class="ev-field">
                                            <label class="ev-label" for="nivel-{{ $juego['id'] }}">Nivel</label>
                                            <div class="ev-select"><select id="nivel-{{ $juego['id'] }}" name="nivel" data-jv-campo>
                                                @foreach ($juego['niveles'] as $nivel)<option value="{{ $nivel }}">{{ $nivel }}</option>@endforeach
                                            </select></div>
                                        </div>
                                    @else
                                        <input type="hidden" name="nivel" value="{{ $juego['niveles'][0] }}" data-jv-campo>
                                    @endif
                                    @if (count($rk['categorias']) > 1)
                                        <div class="ev-field jv-field--wide">
                                            <label class="ev-label" for="categoria-{{ $juego['id'] }}">Categoría</label>
                                            <div class="ev-select"><select id="categoria-{{ $juego['id'] }}" name="categoria" data-jv-campo>
                                                @foreach ($rk['categorias'] as $categoria)<option value="{{ $categoria }}">{{ $categoria }}</option>@endforeach
                                            </select></div>
                                        </div>
                                    @else
                                        <input type="hidden" name="categoria" value="{{ $rk['categorias'][0] }}" data-jv-campo>
                                    @endif
                                </form>
                                {{-- Aquí portal-juegos.js dibuja esqueleto, tabla, estado vacío o error (siempre con textContent). --}}
                                <div class="jv-rank__result" data-jv-resultado aria-live="polite" aria-busy="false"></div>
                            </div>
                        @endforeach
                    </div>

                    <aside class="jv-rank__aside ev-glass ev-glass--strong" aria-labelledby="t-puntos">
                        <h3 class="ev-h4" id="t-puntos">¿Cómo se ganan puntos?</h3>
                        <ul class="jv-tips" role="list">
                            <li><span class="jv-tips__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-check-circle"/></svg></span><span><strong>Acierta</strong>: tu puntaje cuenta las respuestas correctas de la partida.</span></li>
                            <li><span class="jv-tips__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-clock"/></svg></span><span><strong>Sé rápido</strong>: con el mismo puntaje queda primero quien tardó menos.</span></li>
                            <li><span class="jv-tips__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-star"/></svg></span><span><strong>Guarda tu resultado</strong> al terminar: cada juego, nivel y categoría tiene su propio Top 5.</span></li>
                        </ul>
                    </aside>
                </div>
            </section>
        </div>
    </main>

    <footer class="jv-footer">
        <div class="ev-container jv-footer__row">
            <p class="ev-small ev-muted">&copy; <span id="year">{{ date('Y') }}</span> Explora · Juegos educativos de Colombia. Todos los derechos reservados.</p>
            <a class="ev-btn ev-btn--ghost ev-btn--sm" href="{{ url('/explora') }}"><svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver al mapa</a>
        </div>
    </footer>

    {{-- Menú radial de navegación: «Juegos» es la página actual; Mapa, Test y Chat llevan a la portada (ver el partial). --}}
    @include('partials.menu-radial', ['paginaActual' => 'juegos'])

    {{-- ===== Diálogo de inicio de sesión (misma API que el resto del sitio: POST /api/v1/sesion) ===== --}}
    <dialog class="ev-dialog" id="dlg-login" aria-labelledby="login-title">
        <form class="jv-login" id="formLogin" novalidate>
            <div class="ev-dialog__header">
                <h2 class="ev-dialog__title" id="login-title">Iniciar sesión</h2>
                <button type="button" class="ev-btn ev-btn--ghost ev-btn--icon" data-ev-close aria-label="Cerrar"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-close"/></svg></button>
            </div>
            <div class="ev-dialog__body ev-stack">
                <p class="ev-error-text" id="login-resumen" role="alert" hidden></p>
                <div class="ev-field">
                    <label class="ev-label" for="usuario">Usuario</label>
                    <input class="ev-input" id="usuario" name="usuario" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" autofocus required>
                </div>
                <div class="ev-field">
                    <label class="ev-label" for="contrasena">Contraseña</label>
                    <input class="ev-input" id="contrasena" name="contrasena" type="password" autocomplete="current-password" required>
                </div>
            </div>
            <div class="ev-dialog__footer">
                <button type="button" class="ev-btn ev-btn--ghost" data-ev-close>Cancelar</button>
                <button type="submit" class="ev-btn" id="btnEnviarLogin">Iniciar sesión</button>
            </div>
        </form>
    </dialog>

    {{-- ===== Confirmación de cierre de sesión (sustituye al SweetAlert «¿Estás seguro…?») ===== --}}
    <dialog class="ev-dialog ev-dialog--center" id="dlg-salir" aria-labelledby="salir-title">
        <div class="ev-dialog__header">
            <h2 class="ev-dialog__title" id="salir-title">¿Quieres cerrar sesión?</h2>
        </div>
        <div class="ev-dialog__body">
            <p>Tus resultados guardados se conservan; para guardar nuevas partidas con tu cuenta tendrás que volver a entrar.</p>
        </div>
        <div class="ev-dialog__footer">
            <button type="button" class="ev-btn ev-btn--ghost" data-ev-close>No, cancelar</button>
            <button type="button" class="ev-btn ev-btn--danger" id="btnConfirmarSalir">Sí, salir</button>
        </div>
    </dialog>
@endsection

@section('scripts_pie')
    <script src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
    <script src="{{ asset_v('js/explora-api.js') }}"></script>
    <script src="{{ asset_v('js/ev/ui.js') }}"></script>
    <script src="{{ asset_v('js/ev/radial.js') }}"></script>
    <script src="{{ asset_v('js/ev/portal-juegos.js') }}"></script>
@endsection
