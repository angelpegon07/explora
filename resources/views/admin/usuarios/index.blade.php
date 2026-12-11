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
                            <li class="breadcrumb-item"><a href="#"><i class="mdi mdi-home-outline"></i></a></li>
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
                <div class="card">
                    <div class="card-header">
                        <h5 class="card-title">Listado de usuarios</h5>
                    </div>
                    <div class="card-body">
                        {{-- Las cuentas viven en la plataforma pedigital, a la que Explora solo tiene acceso de
                             lectura: esta pantalla es únicamente de consulta (sin alta, edición ni borrado). --}}
                        <p class="text-fade">Consulta de las cuentas de la plataforma pedigital. Para crear,
                            modificar o desactivar cuentas use la plataforma de origen: aquí son de solo lectura.</p>
                        <div class="box-controls ev-buscador">
                            <div class="box-header-actions">
                                <div class="input-group input-group-merge">
                                    <input type="search" id="busqueda" class="form-control"
                                        placeholder="Buscar por nombre o usuario" autocomplete="off"
                                        aria-label="Buscar por nombre o usuario">
                                    <div class="input-group-text" data-password="false">
                                        <span class="fa fa-search" aria-hidden="true"></span>
                                    </div>
                                </div>

                            </div>
                        </div>
                        {{-- .table-responsive: en pantallas estrechas la tabla se desplaza en horizontal sin romper el layout. --}}
                        <div class="table-responsive ev-tabla-usuarios">
                        <table class="table table-striped table-hover">
                            <thead>
                                <tr>
                                    <th style="width:50%;">Nombre</th>
                                    <th style="width:25%;">Usuario</th>
                                    <th style="width:25%;">Tipo usuario</th>
                                </tr>
                            </thead>
                            <tbody id="trRegistros">

                            </tbody>
                        </table>
                        </div>
                        <div id="pagination-links" class="text-center ml-1 mt-2">

                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <script>
        document.addEventListener("DOMContentLoaded", function() {
            let menuP = document.getElementById("principalUsuarios");
            let menuS = document.getElementById("principalUsuarioGestionar");
            document.getElementById("divBusquedaGen").style.display = 'none';
            menuP.classList.add("active", "menu-open");
            menuS.classList.add("active");

            loader = document.getElementById('loader');
            cargarListaUsuarios(1);

            // Paginación: los enlaces los genera el servidor (admin/usuarios/paginacion.blade.php) con «?page=N».
            document.addEventListener('click', function(event) {
                if (event.target.matches('.pagination a')) {
                    event.preventDefault();
                    var page = (event.target.getAttribute('href') || '').split('page=')[1];

                    if (page !== undefined && !isNaN(page)) {
                        cargarListaUsuarios(page);
                    }
                }
            });

            // Búsqueda: espera 300 ms tras la última tecla para no lanzar una consulta por cada pulsación.
            let temporizador = null;
            document.getElementById('busqueda').addEventListener('input', function() {
                clearTimeout(temporizador);
                const termino = this.value;
                temporizador = setTimeout(function() {
                    cargarListaUsuarios(1, termino);
                }, 300);
            });
        });

        /**
         * Pide al servidor una página del listado (con el término de búsqueda vigente si no se indica otro) y la pinta.
         */
        function cargarListaUsuarios(page, searchTerm) {
            if (searchTerm === undefined) {
                searchTerm = document.getElementById('busqueda').value;
            }
            let url = "{{ route('admin.usuarios.listaUsuarios') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        page: page,
                        search: searchTerm
                    })
                })
                .then(response => response.json())
                .then(responseData => {
                    document.getElementById('trRegistros').innerHTML = responseData.usuarios;
                    document.getElementById('pagination-links').innerHTML = responseData.links;
                    loadNow(0);
                })
                .catch(error => console.error('Error:', error));
        }
    </script>

@endsection
