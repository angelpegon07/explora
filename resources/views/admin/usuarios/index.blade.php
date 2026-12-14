@extends('admin.plantilla.principal')
@section('title', 'Usuarios')
@section('Contenido')

    <div class="content-header">
        <div class="d-flex align-items-center">
            <div class="me-auto">
                <h4 class="page-title">Usuarios</h4>
                <div class="d-inline-block align-items-center">
                    <nav>
                        <ol class="breadcrumb">
                            <li class="breadcrumb-item"><a href="{{ route('admin.administracion') }}" aria-label="Inicio"><i class="mdi mdi-home-outline"></i></a></li>
                            <li class="breadcrumb-item" aria-current="page">Inicio</li>
                            <li class="breadcrumb-item active" aria-current="page">Usuarios</li>
                        </ol>
                    </nav>
                </div>

            </div>

        </div>
    </div>
    <section class="content">
        <div class="row">
            <div id="listado" class="col-12 col-xl-12">
                {{-- Las cuentas viven en la plataforma pedigital, a la que Explora solo tiene acceso de lectura:
                     esta pantalla es únicamente de consulta (sin alta, edición ni borrado, y por eso sin «Nuevo registro»). --}}
                @include('admin.partials.listado', [
                    'titulo' => 'Listado de usuarios',
                    'descripcion' => 'Consulta de las cuentas de la plataforma pedigital. Para crear, modificar o desactivar cuentas use la plataforma de origen: aquí son de solo lectura.',
                    'placeholder' => 'Buscar por nombre o usuario',
                    'tablaClase' => 'table table-striped table-hover',
                    'columnas' => [
                        ['etiqueta' => 'Nombre', 'clave' => 'nombre', 'clase' => 'ev-col-50'],
                        ['etiqueta' => 'Usuario', 'clave' => 'usuario', 'clase' => 'ev-col-25'],
                        ['etiqueta' => 'Tipo usuario', 'clave' => 'tipo', 'clase' => 'ev-col-25'],
                    ],
                    'filtros' => [
                        ['param' => 'rol', 'etiqueta' => 'Tipo de usuario', 'opciones' => [
                            '' => 'Todos',
                            'administrador' => 'Administrador',
                            'profesor' => 'Profesor',
                            'estudiante' => 'Estudiante',
                            'root' => 'root',
                        ]],
                    ],
                ])
            </div>
        </div>
    </section>

    <script src="{{ asset_v('js/ev/admin-listado.js') }}"></script>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            document.getElementById("divBusquedaGen").style.display = 'none';

            loader = document.getElementById('loader');
        });

        // Búsqueda, filtro por tipo, orden, paginación y contador los gestiona EvListado (public/js/ev/admin-listado.js).
        const listadoUsuarios = EvListado.crear({
            url: "{{ route('admin.usuarios.listaUsuarios') }}",
            claveFilas: 'usuarios'
        });

        /** Recarga el listado (conserva búsqueda, filtros y orden). Firma heredada de la versión anterior. */
        function cargarListaUsuarios(page, searchTerm) {
            return listadoUsuarios.cargar(page, searchTerm);
        }
    </script>

@endsection
