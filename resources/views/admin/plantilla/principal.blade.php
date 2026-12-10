<!DOCTYPE html>
<html lang="es">

@include('admin.plantilla.head')

<body class="layout-top-nav light-skin theme-primary fixed">

    <div class="wrapper">
        <div id="loader"></div>
        @include('admin.plantilla.cabecera')
        @include('admin.plantilla.menu')

        <!-- Content Wrapper. Contains page content -->
        <div class="content-wrapper">
            <div class="container-full">
                <!-- Main content -->
                @yield('Contenido')
                </section>
                <!-- /.content -->
            </div>
        </div>

        @include('admin.plantilla.footer')
        @yield('scripts')
    </div>
</body>
</html>
