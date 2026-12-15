{{--
    Acceso al panel de administración (/admin/login) · estilo «Explora vivo».

    Vista AUTÓNOMA: no extiende ningún layout ni carga Bootstrap ni el CSS del panel (66 archivos, ~2,6 MB).
    Por eso puede cargar base.css (que NO debe convivir con Bootstrap). Su piel vive en
    public/css/ev/piel-admin-login.css (clase raíz `.ev-acceso`); aquí no hay CSS en línea.

    CONTRATO (lo comprueban tests/Feature/AdminPanelTest.php y el flujo de acceso; no cambiar):
      - POST a route('admin.login.store') con @csrf.
      - Campos `usuario` y `contrasena` (id = name).
      - Bloques de session('error'), session('success') y $errors.
      - Enlace «Volver a la portada» y foco inicial en el campo usuario.

    Iconos: sprite inline (partials.ev-sprite), sin Feather. Fuentes: Fredoka/Nunito locales (css/ev/fuentes.css).
    Tema claro/oscuro: script de <head> (sin parpadeo) + botón [data-ev-theme-toggle] gestionado por js/ev/ui.js.
--}}
<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light dark">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Explora - Acceso al panel</title>

    <link rel="icon" href="{{ asset('app-assets/images/Isotipo.png') }}">

    {{-- Sistema de diseño Explora vivo, en este orden: tokens → fuentes → base → componentes → piel de esta página. --}}
    <link rel="stylesheet" href="{{ asset_v('css/ev/tokens.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/base.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/components.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-admin-login.css') }}">

    {{-- Tema claro/oscuro SIN parpadeo: se aplica el guardado antes de pintar (mismo patrón que el resto del sitio). --}}
    <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
</head>

<body class="ev-acceso">

    {{-- Sprite de iconos inline (la vista es autónoma, no hereda layouts/base). --}}
    @include('partials.ev-sprite')

    {{-- ---------------------- Botón de tema claro/oscuro ---------------------- --}}
    <div class="ev-acceso__utiles">
        <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm" data-ev-theme-toggle
            aria-pressed="false" aria-label="Cambiar a tema oscuro">
            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-moon"/></svg>
        </button>
    </div>

    <main class="ev-acceso__envoltorio" id="contenido-principal">

        {{-- -------------------------- Inicio de sesión -------------------------- --}}
        <div id="formInicioSesion">
            <div class="ev-acceso__tarjeta">
                <img src="{{ asset('app-assets/images/logo/logo-login.png') }}" alt="Explora" class="ev-acceso__logo"
                    id="logo-login">
                <h1 class="ev-acceso__titulo">Acceso al panel</h1>
                <p class="ev-acceso__intro">Panel de administración: acceso para docentes y administradores. Use su cuenta de la plataforma pedigital.</p>

                {{-- Avisos: el error se anuncia de inmediato (role="alert"); el éxito de forma cortés (role="status"). --}}
                @if (session('error'))
                    <div class="ev-acceso__aviso ev-acceso__aviso--error" role="alert">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-x-circle"/></svg>
                        <span>{{ session('error') }}</span>
                    </div>
                @endif

                @if (session('success'))
                    <div class="ev-acceso__aviso ev-acceso__aviso--exito" role="status">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-check-circle"/></svg>
                        <span>{{ session('success') }}</span>
                    </div>
                @endif

                @if ($errors->any())
                    <div class="ev-acceso__aviso ev-acceso__aviso--error" role="alert">
                        <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-x-circle"/></svg>
                        <span>{{ $errors->first() }}</span>
                    </div>
                @endif

                {{-- Formulario: contrato intacto (action, @csrf, usuario/contrasena). --}}
                <form action="{{ route('admin.login.store') }}" method="POST" novalidate class="ev-acceso__form">
                    @csrf

                    <div class="ev-field">
                        <label class="ev-label" for="usuario">Usuario</label>
                        <div class="ev-acceso__control">
                            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-user"/></svg>
                            <input class="ev-input" type="text" id="usuario" name="usuario" value="{{ old('usuario') }}"
                                autocomplete="username" required>
                        </div>
                    </div>

                    <div class="ev-field">
                        <label class="ev-label" for="contrasena">Contraseña</label>
                        <div class="ev-acceso__control">
                            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-lock"/></svg>
                            <input class="ev-input" type="password" id="contrasena" name="contrasena"
                                autocomplete="current-password" required>
                        </div>
                    </div>

                    <button type="submit" class="ev-btn ev-btn--block ev-acceso__enviar">Entrar</button>
                </form>

                <div class="ev-acceso__volver">
                    <a href="{{ url('/') }}" class="ev-btn ev-btn--ghost ev-btn--sm">
                        <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver a la portada
                    </a>
                </div>
            </div>
        </div>

    </main>

    {{-- ui.js: alterna el tema (botón [data-ev-theme-toggle]) y sincroniza su icono y aria-label. --}}
    <script src="{{ asset_v('js/ev/ui.js') }}"></script>

    <script>
        // Foco inicial en el campo usuario, para empezar a escribir sin tocar el ratón.
        document.addEventListener('DOMContentLoaded', function() {
            var campo = document.getElementById('usuario');
            if (campo) campo.focus();
        });
    </script>

</body>

</html>
