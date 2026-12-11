{{-- Datos del usuario de la sesión (modelo Pedigital\Usuario, solo lectura). El avatar es el de Explora (juegos/images/avatars/N.png), como en /perfil; no hay fotos de usuario propias. --}}
@php
    $__usuario = auth()->user();
    $nombreUsuario = $__usuario?->nombreCompleto() ?? '';
    $rolUsuario = $__usuario?->rol() ?? '';
    $avatarUsuario = asset('juegos/images/avatars/' . ($__usuario ? \App\Models\Explora\PerfilExplora::avatarDe((int) $__usuario->getAuthIdentifier()) : 1) . '.png');
@endphp
<header class="main-header">
    <div class="d-flex align-items-center logo-box justify-content-start">
        <!-- Logo -->
        <a href="{{ route('admin.administracion') }}" class="logo">
            <!-- logo-->
            <div class="logo-mini w-40">
                <span class="light-logo"><img width="50" src="{{ asset('app-assets/images/logo/Isotipo.png') }}"
                        alt="logo"></span>
                <span class="dark-logo"><img width="50" src="{{ asset('app-assets/images/logo/Isotipo.png') }}"
                        alt="logo"></span>
            </div>
            <div class="logo-lg">
                <span class="light-logo"><img width="150" src="{{ asset('app-assets/images/logo/logo-admin.png') }}"
                        alt="logo"></span>
                <span class="dark-logo"><img width="150" src="{{ asset('app-assets/images/logo/logo-admin.png') }}"
                        alt="logo"></span>
            </div>
        </a>
    </div>
    <!-- Header Navbar -->
    <nav class="navbar navbar-static-top">
        <!-- Sidebar toggle button-->
        <div class="app-menu">
            <ul class="header-megamenu nav">
                <li class="btn-group nav-item">
                    <a href="#" class="waves-effect waves-light nav-link push-btn btn-primary-light"
                        data-toggle="push-menu" role="button" aria-label="Mostrar u ocultar el menú lateral">
                        <i data-feather="menu"></i>
                    </a>
                </li>
                <li class="btn-group d-lg-inline-flex d-none">
                    <div class="app-menu" id="divBusquedaGen">

                    </div>
                </li>
            </ul>
        </div>

        <div class="navbar-custom-menu r-side">
            <ul class="nav navbar-nav">
                {{-- Tema claro/oscuro de Explora vivo. Sustituye al interruptor heredado (#toggle_left_sidebar_skin,
                     que solo alternaba la clase light-skin/dark-skin del <body>): ahora lo gestiona js/ev/ui.js, que
                     guarda 'ev-theme' en localStorage y fija data-theme en <html>. ui.js ajusta aria-pressed,
                     aria-label y el icono (#i-moon / #i-sun del sprite). --}}
                <li class="btn-group">
                    <button type="button" class="ev-admin-round" data-ev-theme-toggle aria-pressed="false"
                        aria-label="Cambiar a tema oscuro">
                        <svg class="pv-ico" aria-hidden="true" focusable="false"><use href="#i-moon"/></svg>
                    </button>
                </li>

                <li class="btn-group nav-item d-xl-inline-flex d-none">
                    <a href="#" data-provide="fullscreen"
                        class="waves-effect waves-light nav-link btn-primary-light svg-bt-icon" title="Pantalla completa" aria-label="Pantalla completa">
                        <i data-feather="maximize"></i>
                    </a>
                </li>
                <!-- User Account-->

                <li class="dropdown user user-menu">
                    <a href="#"
                        class="waves-effect waves-light dropdown-toggle w-auto l-h-12 bg-transparent p-0 no-shadow"
                        title="Cuenta de usuario" aria-label="Cuenta de usuario" data-bs-toggle="modal" data-bs-target="#quick_user_toggle">
                        <img src="{{ $avatarUsuario }}"
                            class="avatar rounded bg-primary-light" alt="" />
                    </a>
                </li>

            </ul>
        </div>
    </nav>
</header>

<div class="modal modal-right fade" id="quick_user_toggle" tabindex="-1">
    <div class="modal-dialog">
        <div class="modal-content slim-scroll3">
            <div class="modal-body p-30 bg-white">
                <div class="d-flex align-items-center justify-content-between pb-30">
                    <h4 class="m-0">{{ $nombreUsuario }}
                    </h4>
                    <a href="#" class="btn btn-icon btn-primary-light btn-sm no-shadow" data-bs-dismiss="modal" aria-label="Cerrar el panel de cuenta" role="button">
                        <span class="fa fa-close" aria-hidden="true"></span>
                    </a>
                </div>
                <div>
                    <div class="d-flex flex-row">
                        <div class=""><img
                                src="{{ $avatarUsuario }}"
                                alt="user" class="rounded bg-primary-light w-150" width="100"></div>
                        <div class="ps-20">
                            <h5 class="mb-0">{{ $nombreUsuario }}</h5>
                            <p class="my-5 text-fade">Usuario de pedigital</p>
                            <span class="text-fade">{{ $rolUsuario }}</span>
                        </div>
                    </div>
                </div>
                <div class="dropdown-divider my-30"></div>
                <div>
                    {{-- "Mi perfil" apuntaba a extra_profile.html, una plantilla demo del tema que no
                         existe en este proyecto y devolvia 404. Se oculta hasta que exista una pantalla
                         de perfil real; entonces basta con reemplazar el href por su ruta. --}}
                    {{--
                    <div class="d-flex align-items-center mb-30">
                        <div class="me-15 bg-primary-light h-50 w-50 l-h-60 rounded text-center">
                            <span class="icon-Library fs-24"><span class="path1"></span><span
                                    class="path2"></span></span>
                        </div>
                        <div class="d-flex flex-column fw-500">
                            <a href="extra_profile.html" class="text-dark hover-primary mb-1 fs-16">Mi perfil</a>
                            <span class="text-fade">Configuración de cuenta</span>
                        </div>
                    </div>
                    --}}
                    <div class="d-flex align-items-center mb-30">
                        {{-- Icono de salida del sprite (#i-exit). El de la fuente `icon-Sign-out` (dos <span> path1/path2)
                             se pintaba como una «C» rota porque la fuente de iconos no trae ese glifo. --}}
                        <div class="me-15 bg-primary-light h-50 w-50 rounded d-flex align-items-center justify-content-center ev-icono-salir">
                            <svg class="pv-ico" aria-hidden="true" focusable="false"><use href="#i-exit"/></svg>
                        </div>
                        <div class="d-flex flex-column fw-500">
                            <a href="{{ route('admin.logout') }}" class="text-dark hover-primary mb-1 fs-16">Cerrar
                                sesión</a>
                            <span class="text-fade">Salir del panel</span>
                        </div>
                    </div>


                </div>
                <div class="dropdown-divider my-30"></div>

            </div>
        </div>
    </div>
</div>
