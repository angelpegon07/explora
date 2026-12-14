{{-- Menú lateral. La página activa se marca en el servidor (clase `active` + aria-current="page"), sin depender del JS de cada vista.
     Los ids `principal*` los conservan las vistas y las pruebas. Cada rol ve solo lo que puede usar: Usuarios, solo root y
     Administrador (el middleware 'rol:usuarios' lo protege igualmente en el servidor). --}}
@php
    $__rolMenu = strtolower(trim(auth()->user()?->rol() ?? ''));
    $__verUsuarios = in_array($__rolMenu, ['root', 'administrador'], true);
    $__activo = fn (string $patron): array => request()->routeIs($patron) ? ['class' => ' active', 'aria' => ' aria-current="page"'] : ['class' => '', 'aria' => ''];
    $__inicio = $__activo('admin.administracion');
    $__deptos = $__activo('admin.departamentos.*');
    $__regiones = $__activo('admin.regiones.*');
    $__usuarios = $__activo('admin.usuarios.*');
@endphp
<aside class="main-sidebar">
    <section class="sidebar position-relative">
        <div class="multinav">
            <div class="multinav-scroll" style="height: 97%;">
                <nav aria-label="Menú del panel">
                    <ul class="sidebar-menu" data-widget="tree">
                        <li id="principal" class="{{ trim($__inicio['class']) }}">
                            <a href="{{ route('admin.administracion') }}"{!! $__inicio['aria'] !!}>
                                <i data-feather="home" aria-hidden="true"></i>
                                <span>Inicio</span>
                            </a>
                        </li>
                        <li class="ev-menu-grupo" aria-hidden="true">Contenido</li>
                        <li id="principalDepartamento" class="{{ trim($__deptos['class']) }}">
                            <a href="{{ route('admin.departamentos.gestionar') }}"{!! $__deptos['aria'] !!}>
                                <i data-feather="map-pin" aria-hidden="true"></i>
                                <span>Departamentos</span>
                            </a>
                        </li>
                        <li id="principalRegiones" class="{{ trim($__regiones['class']) }}">
                            <a href="{{ route('admin.regiones.gestionar') }}"{!! $__regiones['aria'] !!}>
                                <i data-feather="map" aria-hidden="true"></i>
                                <span>Regiones</span>
                            </a>
                        </li>
                        @if ($__verUsuarios)
                            <li class="ev-menu-grupo" aria-hidden="true">Cuentas</li>
                            <li id="principalUsuarios" class="{{ trim($__usuarios['class']) }}">
                                <a href="{{ route('admin.usuarios.index') }}"{!! $__usuarios['aria'] !!}>
                                    <i data-feather="users" aria-hidden="true"></i>
                                    <span>Usuarios</span>
                                </a>
                            </li>
                        @endif
                    </ul>
                </nav>
            </div>
        </div>
    </section>
</aside>
