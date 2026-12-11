<!DOCTYPE html>
<html lang="es">

@include('admin.plantilla.head')

{{-- `ev-admin` es la clase raíz de la «piel» Explora vivo (public/css/ev/piel-admin.css). Las clases de la plantilla
     heredada (layout-top-nav, light-skin, theme-primary, fixed) se conservan: template.js y demo.js las leen y las
     conmutan. El aspecto claro/oscuro NO depende de `light-skin`/`dark-skin`, sino de data-theme en <html>. --}}
<body class="layout-top-nav light-skin theme-primary fixed ev-admin">

    {{-- Sprite SVG inline de Explora vivo (iconos #i-moon / #i-sun del botón de tema). --}}
    @include('partials.ev-sprite')

    <div class="wrapper">
        <div id="loader"></div>
        @include('admin.plantilla.cabecera')
        @include('admin.plantilla.menu')

        <!-- Content Wrapper. Contains page content -->
        <div class="content-wrapper">
            <div class="container-full">
                <!-- Main content: cada vista abre y cierra su propio <section class="content"> -->
                @yield('Contenido')
                <!-- /.content -->
            </div>
        </div>

        @include('admin.plantilla.footer')
        @yield('scripts')
    </div>
</body>
</html>
