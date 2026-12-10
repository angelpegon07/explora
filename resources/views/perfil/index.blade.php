{{--
    Página «Mi perfil» (`/perfil`) con el rediseño «Explora vivo» (Fase Perfil). Sustituye a la versión con Bootstrap 4 /
    Font Awesome / SweetAlert (ver DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md, «Fase Perfil»).
    Maqueta de referencia: docs/mockups/explora-vivo/perfil.html. Lo entrega PerfilController.
    SEGURIDAD: los datos salen de la sesión del servidor; no se recibe ningún id.

    Variable `$datos`:
      - array con `nombre`, `usuario` (login), `grado` (texto), `avatar` (1..max) y `avatares` (max)  -> hay sesión activa.
      - null                                                                                          -> sin sesión (o cuenta inactiva).

    Con sesión se pinta la cabecera, las estadísticas, el historial (lo rellena js/ev/perfil.js con GET /api/historial) y los
    diálogos de avatar y de cierre de sesión. Sin sesión se pinta SOLO el hero de invitado y el diálogo de inicio de sesión:
    ni datos, ni historial, ni avatares, y perfil.js no pide `/api/historial` (solo lo hace si existe `#hist-body`).
    Todo valor del usuario se imprime con {{ }} (escapado): el nombre y el login vienen de una base externa y podrían contener HTML.

    Decisiones respecto a la maqueta (que usa datos de ejemplo):
      - El grado es de SOLO LECTURA: viene de una base externa y no hay API para cambiarlo.
      - «Guardar avatar» (en el diálogo) hace el PATCH directamente; ya no existe «Guardar cambios».
      - Se conserva la columna «Hora» del historial. Sin interruptor de demostración ni enlace «Tablero» (→ «Juegos»).
      - Carga una sola vez jQuery porque js/explora-api.js hace sus peticiones con $.ajax; NO hay Bootstrap ni plugins.
    Sin onclick ni estilos en línea (la CSP está en modo informe): todo va por atributos data-*.
--}}
@extends('layouts.base')

@section('titulo', 'Mi Perfil')
@section('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')

@section('atributos_body') class="pf-page"@endsection

@section('cabecera')
        <meta name="description" content="Perfil de Explora: avatar, grado, estadísticas e historial de partidas.">
        <meta name="color-scheme" content="light dark">
        <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/base.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/components.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/radial.css') }}">
        <link rel="stylesheet" href="{{ asset_v('css/ev/perfil.css') }}">
        {{-- Tema claro/oscuro SIN parpadeo (mismo patrón que la portada y el portal de juegos). --}}
        <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
@endsection

@section('contenido')
    @php($haySesion = $datos !== null)
    {{-- slug → título de cada juego (catálogo): perfil.js lo usa para unificar los nombres del historial (ver «NOMBRES DE JUEGO»). --}}
    @php($tituloPorSlug = collect(\App\Support\CatalogoJuegos::todos())->pluck('titulo', 'slug'))

    {{-- ===== Barra superior de vidrio ===== --}}
    <header class="pf-top ev-glass ev-glass--strong">
        <div class="ev-container pf-top__row">
            <a class="pf-brand" href="{{ url('/explora') }}" aria-label="Explora, ir a la portada">
                <img src="{{ asset('img/Isotipo.png') }}" alt="" width="40" height="40">
                <span class="pf-brand__name">Explora</span>
            </a>
            <a class="ev-btn ev-btn--ghost ev-btn--sm" href="{{ url('/juegos') }}">
                <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Juegos
            </a>
            <div class="pf-top__spacer"></div>

            <div class="pf-session">
                @if ($haySesion)
                <a class="pf-me" id="btn-perfil" href="{{ url('/perfil') }}" aria-current="page">
                    <span class="ev-avatar ev-avatar--sm"><img class="js-avatar" src="{{ asset('juegos/images/avatars/'.$datos['avatar'].'.png') }}" alt="" width="32" height="32"></span>
                    <span class="pf-me__label">Mi Perfil</span>
                </a>
                <button type="button" id="btn-cerrar" class="ev-btn ev-btn--ghost ev-btn--sm" data-ev-open-dialog="dlg-salir">Salir</button>
                @else
                <button type="button" id="btn-iniciar" class="ev-btn ev-btn--sm" data-ev-open-dialog="dlg-login">
                    <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-user"/></svg> Iniciar sesión
                </button>
                @endif
            </div>

            <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm" data-ev-theme-toggle aria-pressed="false" aria-label="Cambiar a tema oscuro">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-moon"/></svg>
            </button>
        </div>
    </header>

    <main id="contenido-principal" class="ev-container pf-main" tabindex="-1">
        @if ($haySesion)
        {{-- ======================= CON SESIÓN ======================= --}}
        <div id="vista-sesion">

            <section class="pf-hero" aria-labelledby="pf-name">
                <img class="pf-hero__map" src="{{ asset('juegos/images/colombia.webp') }}" alt="" width="1351" height="585">
                <div class="pf-head ev-glass ev-glass--strong">
                    <div class="pf-head__avatar">
                        <span class="ev-avatar ev-avatar--xl"><img class="js-avatar" id="pf-avatar" src="{{ asset('juegos/images/avatars/'.$datos['avatar'].'.png') }}" alt="Tu avatar actual" width="112" height="112"></span>
                        <button type="button" class="ev-btn ev-btn--secondary ev-btn--sm" id="btn-avatar" data-ev-open-dialog="dlg-avatar">Cambiar avatar</button>
                    </div>
                    <div class="pf-head__info">
                        <p class="ev-eyebrow">Mi perfil</p>
                        <h1 id="pf-name">{{ $datos['nombre'] }}</h1>
                        <p class="pf-head__user">@<span id="pf-user">{{ $datos['usuario'] }}</span></p>
                        <div class="ev-field pf-grade">
                            <label class="ev-label" for="pf-grade">Grado</label>
                            <div class="ev-select">
                                {{-- Solo lectura. «Sin grado» solo se marca si el del usuario no es uno de 1..11. --}}
                                <select id="pf-grade" disabled>
                                    @unless (in_array($datos['grado'], array_map('strval', range(1, 11)), true))
                                    <option value="" selected>Sin grado</option>
                                    @endunless
                                    @foreach (range(1, 11) as $grado)
                                    <option value="{{ $grado }}" @selected($datos['grado'] === (string) $grado)>Grado {{ $grado }}</option>
                                    @endforeach
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="pf-head__actions">
                        <button type="button" class="ev-btn ev-btn--secondary" data-ev-open-dialog="dlg-salir">Cerrar sesión</button>
                    </div>
                </div>
            </section>

            {{-- Estadísticas (js/ev/perfil.js las calcula desde el historial) --}}
            <section class="pf-block" aria-labelledby="t-stats">
                <h2 class="ev-sr-only" id="t-stats">Estadísticas</h2>
                <ul class="pf-stats" role="list">
                    <li class="pf-stat">
                        <span class="pf-stat__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-game"/></svg></span>
                        <span class="pf-stat__num ev-num" id="st-partidas">0</span>
                        <span class="pf-stat__lbl">Partidas jugadas</span>
                    </li>
                    <li class="pf-stat">
                        <span class="pf-stat__ic pf-stat__ic--sol" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-trophy"/></svg></span>
                        <span class="pf-stat__num ev-num" id="st-mejor">0</span>
                        <span class="pf-stat__lbl">Mejor puntaje</span>
                    </li>
                    <li class="pf-stat">
                        <span class="pf-stat__ic pf-stat__ic--mar" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-clock"/></svg></span>
                        <span class="pf-stat__num ev-num" id="st-tiempo">0:00</span>
                        <span class="pf-stat__lbl">Tiempo medio</span>
                    </li>
                    <li class="pf-stat">
                        <span class="pf-stat__ic pf-stat__ic--coral" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-star"/></svg></span>
                        <span class="pf-stat__num pf-stat__num--txt" id="st-fav">—</span>
                        <span class="pf-stat__lbl" id="st-favlbl">Juego favorito</span>
                    </li>
                </ul>
            </section>

            {{-- Historial (la tabla la rellena perfil.js con nodos de texto) --}}
            <section class="pf-block" aria-labelledby="t-hist">
                <div class="pf-block__head">
                    <h2 id="t-hist">Historial de partidas</h2>
                    <p class="ev-small ev-muted" id="hist-count"></p>
                </div>

                <div class="pf-toolbar">
                    <div class="pf-filters">
                        <p class="ev-label" id="lbl-juego">Filtrar por juego</p>
                        <div class="pf-chips" id="hist-chips" role="group" aria-labelledby="lbl-juego"></div>
                    </div>
                    <div class="ev-field pf-sortsel">
                        <label class="ev-label" for="hist-sort">Ordenar por</label>
                        <div class="ev-select"><select id="hist-sort"></select></div>
                    </div>
                </div>

                <p class="ev-sr-only" id="hist-status" role="status" aria-live="polite"></p>

                <div class="pf-tablewrap" id="hist-wrap" tabindex="-1">
                    <table class="pf-table" id="hist-table" data-juegos="{{ $tituloPorSlug->toJson() }}">
                        <caption class="ev-sr-only">Historial de partidas</caption>
                        <thead>
                            <tr>
                                @foreach ([['game', 'Juego', false], ['cat', 'Categoría', false], ['level', 'Nivel', false], ['score', 'Puntaje', true], ['time', 'Tiempo', true], ['date', 'Fecha', true]] as [$clave, $titulo, $numerico])
                                <th scope="col" data-key="{{ $clave }}" aria-sort="{{ $clave === 'date' ? 'descending' : 'none' }}"@if ($numerico) class="pf-num"@endif><button type="button" class="pf-th" data-sort="{{ $clave }}">{{ $titulo }} <span class="pf-sort" aria-hidden="true"></span></button></th>
                                @endforeach
                                <th scope="col" class="pf-num">Hora</th>
                            </tr>
                        </thead>
                        <tbody id="hist-body"></tbody>
                    </table>
                </div>

                {{-- Paginación: se muestran 20 partidas y «Ver más» añade otras 20 (la API entrega hasta `explora.historial_max`). --}}
                <div class="pf-more"><button type="button" class="ev-btn ev-btn--secondary" id="hist-more" hidden></button></div>

                {{-- Estado vacío (sin partidas, un juego sin partidas o error al cargar) --}}
                <div class="pf-nodata" id="hist-empty" hidden>
                    <img src="{{ asset('img/Isotipo.png') }}" alt="" width="96" height="96">
                    <div>
                        <p class="pf-nodata__title" id="hist-empty-title">Aún no hay partidas registradas</p>
                        <p class="ev-soft" id="hist-empty-text">Cuando termines una partida, aparecerá aquí con su puntaje y tiempo.</p>
                    </div>
                    <a class="ev-btn" href="{{ url('/juegos') }}">Ir a jugar</a>
                </div>
            </section>
        </div>
        @else
        {{-- ======================= INVITADO ======================= --}}
        <div id="vista-invitado">
            <section class="pf-hero pf-hero--guest" aria-labelledby="pf-guest-title">
                <img class="pf-hero__map" src="{{ asset('juegos/images/colombia.webp') }}" alt="" width="1351" height="585">
                <div class="pf-guest ev-glass ev-glass--strong">
                    <img class="pf-guest__logo" src="{{ asset('img/Isotipo.png') }}" alt="" width="128" height="128">
                    <p class="ev-eyebrow">Estás jugando como invitado</p>
                    <h1 id="pf-guest-title">Tu perfil te espera</h1>
                    <p class="pf-guest__lead">Inicia sesión y Explora recordará cada aventura: tu avatar, tu grado y todas tus partidas en un solo lugar.</p>
                    <ul class="pf-benefits" role="list">
                        <li><span class="pf-benefits__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-check-circle"/></svg></span>Guarda tu historial de partidas</li>
                        <li><span class="pf-benefits__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-trophy"/></svg></span>Aparece en el Top 5 de cada juego</li>
                        <li><span class="pf-benefits__ic" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-user"/></svg></span>Elige entre {{ (int) config('explora.avatares_max') }} avatares</li>
                    </ul>
                    <div class="ev-cluster pf-guest__cta">
                        <button type="button" class="ev-btn ev-btn--lg" data-ev-open-dialog="dlg-login">Iniciar sesión</button>
                        <a class="ev-btn ev-btn--secondary ev-btn--lg" href="{{ url('/explora') }}"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-map"/></svg> Volver a la portada</a>
                    </div>
                </div>
            </section>
        </div>
        @endif
    </main>

    {{-- Menú radial: Mapa y Chat llevan a la portada (ver el partial). --}}
    @include('partials.menu-radial', ['paginaActual' => 'perfil'])

    @if ($haySesion)
    {{-- ===== Diálogo: cambiar avatar. Radiogroup nativo (flechas), un radio por avatar generado aquí con avatares_max ===== --}}
    <dialog class="ev-dialog pf-avdlg" id="dlg-avatar" aria-labelledby="av-title">
        <div class="ev-dialog__header">
            <h2 class="ev-dialog__title" id="av-title">Elige tu avatar</h2>
            <button type="button" class="ev-btn ev-btn--ghost ev-btn--icon" data-ev-close aria-label="Cerrar sin guardar"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-close"/></svg></button>
        </div>
        <div class="ev-dialog__body pf-avdlg__body">
            <p class="ev-error-text" id="av-error" role="alert" hidden></p>
            <div class="pf-avpreview">
                <span class="ev-avatar ev-avatar--lg"><img id="av-preview-img" src="{{ asset('juegos/images/avatars/'.$datos['avatar'].'.png') }}" alt="" width="72" height="72"></span>
                <p class="pf-avpreview__txt"><span class="ev-muted">Seleccionado</span><strong id="av-preview-name">Avatar {{ $datos['avatar'] }}</strong></p>
                <p class="ev-caption ev-muted pf-avpreview__hint">Usa las flechas del teclado para moverte entre avatares.</p>
            </div>
            <div class="pf-avatars" id="av-grid" role="radiogroup" aria-label="Avatares disponibles">
                @foreach (range(1, $datos['avatares']) as $n)
                <label class="pf-av"><input class="ev-sr-only" type="radio" name="avatar" value="{{ $n }}" @checked($n === $datos['avatar'])>
                    <span class="pf-av__box"><img src="{{ asset('juegos/images/avatars/'.$n.'.png') }}" alt="" width="72" height="72" loading="lazy" decoding="async"><span class="pf-av__check" aria-hidden="true"><svg class="ev-icon" focusable="false"><use href="#i-check"/></svg></span></span>
                    <span class="ev-sr-only">Avatar {{ $n }}</span></label>
                @endforeach
            </div>
        </div>
        <div class="ev-dialog__footer">
            <button type="button" class="ev-btn ev-btn--ghost" data-ev-close>Cancelar</button>
            <button type="button" class="ev-btn" id="av-save"><svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg> Guardar avatar</button>
        </div>
    </dialog>

    {{-- ===== Confirmación de cierre de sesión (sustituye al SweetAlert) ===== --}}
    <dialog class="ev-dialog ev-dialog--center" id="dlg-salir" aria-labelledby="salir-title" aria-describedby="salir-desc">
        <div class="ev-dialog__header"><h2 class="ev-dialog__title" id="salir-title">¿Cerrar sesión?</h2></div>
        <div class="ev-dialog__body"><p id="salir-desc">Tu historial y tu avatar se quedan guardados. Podrás volver a entrar cuando quieras.</p></div>
        <div class="ev-dialog__footer">
            <button type="button" class="ev-btn ev-btn--secondary" data-ev-close autofocus>Cancelar</button>
            <button type="button" class="ev-btn ev-btn--danger" id="salir-ok">Sí, cerrar sesión</button>
        </div>
    </dialog>
    @else
    {{-- ===== Diálogo de inicio de sesión (misma API que el portal: POST /api/v1/sesion). Tras entrar, perfil.js recarga la página. ===== --}}
    <dialog class="ev-dialog" id="dlg-login" aria-labelledby="login-title">
        <form class="pf-login" id="formLogin" novalidate>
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
    @endif
@endsection

@section('scripts_pie')
    <script src="{{ asset_v('vendor/jquery/jquery-3.7.1.min.js') }}"></script>
    {{-- explora-api.js también corre sin sesión: su GET /api/sesion deja limpia la caché de localStorage de una sesión ya caducada. --}}
    <script src="{{ asset_v('js/explora-api.js') }}"></script>
    <script src="{{ asset_v('js/ev/ui.js') }}"></script>
    <script src="{{ asset_v('js/ev/radial.js') }}"></script>
    <script src="{{ asset_v('js/ev/perfil.js') }}"></script>
@endsection
