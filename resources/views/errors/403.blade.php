{{--
    Página de error 403 (acceso denegado) · estilo «Explora vivo».

    Laravel la usa para TODO el sitio (cualquier abort(403)), no solo para el panel; por eso es una vista AUTÓNOMA:
    no extiende layouts, no usa sesión ni @csrf y solo depende de los CSS del sistema de diseño y de su piel
    (public/css/ev/piel-admin-login.css, la misma tarjeta de vidrio del acceso al panel).

    Enlaces: «Volver a la portada» siempre; «Volver al panel» solo si la ruta pedida es del panel (/admin...),
    porque fuera de él ese enlace no tendría sentido (y llevaría a quien no tiene permiso a otro 403 o al login).
    El mensaje es el de la excepción (p. ej. el de VerificarRol), escapado por Blade.
--}}
@php
    $esPanel = request()->is('admin', 'admin/*');
    $mensaje = trim((string) ($exception->getMessage() ?? '')) ?: 'No tiene permisos para acceder a esta sección.';
@endphp
<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light dark">
    <meta name="robots" content="noindex">
    <title>Explora - Acceso denegado</title>

    <link rel="icon" href="{{ asset('app-assets/images/Isotipo.png') }}">

    {{-- Sistema de diseño Explora vivo, en este orden: tokens → fuentes → base → componentes → piel de la tarjeta. --}}
    <link rel="stylesheet" href="{{ asset_v('css/ev/tokens.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/base.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/components.css') }}">
    <link rel="stylesheet" href="{{ asset_v('css/ev/piel-admin-login.css') }}">

    {{-- Tema claro/oscuro SIN parpadeo: se aplica el guardado antes de pintar (mismo script que el login). --}}
    <script>try{var t=localStorage.getItem('ev-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
</head>

<body class="ev-acceso">

    @include('partials.ev-sprite')

    <div class="ev-acceso__utiles">
        <button type="button" class="ev-btn ev-btn--secondary ev-btn--icon ev-btn--sm" data-ev-theme-toggle
            aria-pressed="false" aria-label="Cambiar a tema oscuro">
            <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-moon"/></svg>
        </button>
    </div>

    <main class="ev-acceso__envoltorio" id="contenido-principal">
        <div class="ev-acceso__tarjeta">
            <img src="{{ asset('app-assets/images/logo/logo-login.png') }}" alt="Explora" class="ev-acceso__logo">
            <h1 class="ev-acceso__titulo">Acceso denegado</h1>

            <div class="ev-acceso__aviso ev-acceso__aviso--error" role="alert">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-lock"/></svg>
                <span>{{ $mensaje }}</span>
            </div>

            <div class="ev-acceso__acciones">
                @if ($esPanel)
                    <a href="{{ route('admin.administracion') }}" class="ev-btn ev-btn--block">Volver al panel</a>
                @endif
                <a href="{{ url('/') }}" class="ev-btn ev-btn--block {{ $esPanel ? 'ev-btn--ghost' : '' }}">
                    <svg class="ev-icon ev-icon--sm" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver a la portada
                </a>
            </div>
        </div>
    </main>

    {{-- ui.js: alterna el tema (botón [data-ev-theme-toggle]) y sincroniza su icono y aria-label. --}}
    <script src="{{ asset_v('js/ev/ui.js') }}"></script>
</body>

</html>
