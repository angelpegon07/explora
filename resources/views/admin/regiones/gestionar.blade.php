@extends('admin.plantilla.principal')
@section('title', 'Gestionar departamentos')
@section('Contenido')

    <div class="content-header">
        <div class="d-flex align-items-center">
            <div class="me-auto">
                <h4 class="page-title">Gestionar regiones</h4>
                <div class="d-inline-block align-items-center">
                    <nav>
                        <ol class="breadcrumb">
                            <li class="breadcrumb-item"><a href="#"><i class="mdi mdi-home-outline"></i></a></li>
                            <li class="breadcrumb-item" aria-current="page">Inicio</li>
                            <li class="breadcrumb-item active" aria-current="page">Gestionar regiones</li>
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
                        <h5 class="card-title">Listado de regiones</h5>
                    </div>
                    <div class="card-body">
                        <div class="box-controls pull-right">
                            <div class="box-header-actions">
                                <div class="input-group input-group-merge">
                                    <input type="text" id="busqueda" class="form-control">
                                    <div class="input-group-text" data-password="false">
                                        <span class="fa fa-search"></span>
                                    </div>
                                    <button type="button" onclick="nuevoRegistro();" class="btn btn-xs btn-primary"><i
                                            class="fa fa-plus"></i> Nuevo
                                        registro</button>
                                </div>

                            </div>
                        </div>
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th style="width:20%;">Región</th>
                                    <th style="width:60%;">Departamentos</th>
                                    <th style="width:20%;">Acción</th>
                                </tr>
                            </thead>
                            <tbody id="trRegistros">


                            </tbody>
                        </table>
                        <div id="pagination-links" class="text-center ml-1 mt-2">

                        </div>
                    </div>
                </div>
            </div>
            <div id="listadoPreguntas" class="col-12 col-xl-12" style="display: none;">
                <div class="card">
                    <div class="card-header">
                        <h5 class="card-title">Listado de preguntas por departamento</h5>
                        <div>
                            <a onclick="atrasPregunta();" class="btn btn-info"><i class="fa fa-mail-reply-all me-10"></i>
                                Atras</a>
                            <a onclick="agregarPregunta();" class="btn btn-primary"><i class="fa fa-plus me-10"></i> Agregar
                                Pregunta</a>
                        </div>
                    </div>

                </div>
                <section>
                    <div class="row" id="regPreguntas" style="margin: 15px;">


                    </div>
                    <div id="pagination-linksPreg" class="text-center ml-1 mt-2">

                    </div>
                </section>
            </div>

            <div id="formulario" style="display: none;" class="col-12 col-xl-12">
                <input type="hidden" value="" name="idDepartamento" id="idDepartamento">
                <div class="box">

                    <div class="col-12">
                        <div class="box">
                            <div class="box-body">
                                <div class="d-md-flex d-block align-items-center justify-content-between">
                                    <h4 class="box-title">Registro de regiones </h4>
                                    <a onclick="mostrarListado();" style="cursor: pointer;" class="btn btn-primary"><i
                                            class="fa fa-reply"></i> Volver a listado</a>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- /.box-header -->
                    <div class="box-body wizard-content">
                        <div class="tab-wizard vertical wizard-circle">
                            <!-- Step 1 -->
                            <h6>Descripción</h6>
                            <section>
                                <form id="descripcion">
                                    <input type="hidden" name="idRegion" id="idRegion" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="nombreRegion" class="form-label">Nombre :</label>
                                                <input type="text" class="form-control" id="nombreRegion"
                                                    name="nombreRegion">
                                            </div>
                                        </div>
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="departamentos" class="form-label">Departamentos que pertenecen a
                                                    la
                                                    región :</label>
                                                <select class="form-control select2" multiple="multiple" id="departamentos"
                                                    name="departamentos[]" data-placeholder="Seleccione los departamentos"
                                                    style="width: 100%;">
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenido" class="form-label">Descripción :</label>
                                                <textarea id="contenido" name="contenido" rows="10" cols="80">
                                                
                                                </textarea>
                                            </div>
                                        </div>
                                    </div>

                                </form>
                            </section>
                            <!-- Step 2 -->
                            <h6>Historia</h6>
                            <section>
                                <form id="historia">
                                    <input type="hidden" name="idHistoria" id="idHistoria" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">

                                                <textarea id="contenidoHistoria" name="contenidoHistoria" rows="10" cols="80">
                                                </textarea>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 3 -->
                            <h6>Geografía</h6>
                            <section>
                                <form id="geografia">
                                    <input type="hidden" name="idGeografia" id="idGeografia" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">

                                                <textarea id="contenidoGeografia" name="contenidoGeografia" rows="10" cols="80">
                                            </textarea>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 4 -->
                            <h6>Hidrografía</h6>
                            <section>
                                <form id="hidrografia">
                                    <input type="hidden" name="idHidrografia" id="idHidrografia" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoHidrografia" name="contenidoHidrografia" rows="10" cols="80">
                                                
                                        </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 5 -->
                            <h6>Clima</h6>
                            <section>
                                <form id="clima">
                                    <input type="hidden" name="idClima" id="idClima" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoClima" name="contenidoClima" rows="10" cols="80">
                                            </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 6 -->
                            <h6>Demografía</h6>
                            <section>
                                <form id="demografia">
                                    <input type="hidden" name="idDemografia" id="idDemografia" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <textarea id="contenidoDemografia" name="contenidoDemografia" rows="10" cols="80">
                                                </textarea>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 7 -->
                            <h6>Etnografía</h6>
                            <section>
                                <form id="etnografia">
                                    <input type="hidden" name="idEtnografia" id="idEtnografia" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoEtnoHistoria" class="form-label">Historia :</label>
                                                <textarea id="contenidoEtnoHistoria" name="contenidoEtnoHistoria" rows="10" cols="80">
                                                </textarea>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 8 -->
                            <h6>Fauna y Flora</h6>
                            <section>
                                <form id="faunaflora">
                                    <input type="hidden" name="idFauFlora" id="idFauFlora" value="" />
                                    <div class="tab-content">
                                        <div class="tab-pane show active" id="bordered-justified-tabs-preview">
                                            <ul class="nav nav-tabs nav-justified nav-bordered mb-3">

                                                <li class="nav-item">
                                                    <a href="#Fauna-b2" data-bs-toggle="tab" aria-expanded="false"
                                                        class="nav-link active">
                                                        <span class="d-none d-md-block"><i class="fa fa-paw"></i>
                                                            Fauna</span>
                                                    </a>
                                                </li>
                                                <li class="nav-item">
                                                    <a href="#Flora-b2" data-bs-toggle="tab" aria-expanded="false"
                                                        class="nav-link">
                                                        <span class="d-none d-md-block"><i class="fa fa-leaf"></i>
                                                            Flora</span>
                                                    </a>
                                                </li>
                                            </ul>
                                            <div class="tab-content px-20">
                                                <div class="tab-pane  show active" id="Fauna-b2">
                                                    <label for="contenidoFauna" class="form-label">Fauna :</label>
                                                    <textarea id="contenidoFauna" name="contenidoFauna" rows="10" cols="80">
                                                  </textarea>

                                                </div>
                                                <div class="tab-pane" id="Flora-b2">
                                                    <label for="contenidoFlora" class="form-label">Flora :</label>
                                                    <textarea id="contenidoFlora" name="contenidoFlora" rows="10" cols="80">
                                                    </textarea>

                                                </div>
                                            </div>
                                        </div> <!-- end preview-->

                                        <div class="tab-pane" id="bordered-justified-tabs-code">
                                            <pre class="mb-0">
                                        </pre> <!-- end highlight-->
                                        </div> <!-- end preview code-->
                                    </div>


                                </form>
                            </section>
                            <!-- Step 9 -->
                            <h6>Economía</h6>
                            <section>
                                <form id="economia">
                                    <input type="hidden" name="idEconomia" id="idEconomia" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoEconomia" name="contenidoEconomia" rows="10" cols="80">
                                        </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 10 -->
                            <h6>
                                Cultura
                            </h6>
                            <section>
                                <form id="cultura">
                                    <input type="hidden" name="idCultura" id="idCultura" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoCultura" style="display: none;"
                                                    class="form-label">Descripción :</label>
                                                <textarea id="contenidoCultura" name="contenidoCultura" rows="10" cols="80">
                                            </textarea>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 11 -->
                            <h6>Gastronomía</h6>
                            <section>
                                <form id="gastronomia">
                                    <input type="hidden" name="idGastronomia" id="idGastronomia" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoGastronomia" name="contenidoGastronomia" rows="10" cols="80">
                                                
                                        </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>

                            <!-- Step 12 -->
                            <h6>Festividades</h6>
                            <section>
                                <form id="festividades">
                                    <input type="hidden" name="idFestividad" id="idFestividad" value="" />
                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoFestividades" name="contenidoFestividades" rows="10" cols="80">
                                                
                                        </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 13 -->
                            <h6>Sitios de interes</h6>
                            <section>
                                <form id="sitiosInteres">
                                    <input type="hidden" name="idSitios" id="idSitios" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoSitios" name="contenidoSitios" rows="10" cols="80">
                                                
                                            </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 14 -->
                            <h6>Referencias</h6>
                            <section>
                                <form id="referencia">
                                    <input type="hidden" name="idReferencia" id="idReferencia" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="referencia" class="form-label">Referencia :</label>
                                                <textarea class="textarea" name="contenidoReferencia" id="contenidoReferencia"
                                                    placeholder="Por favor ingresar las referencias"
                                                    style="width: 100%; height: 200px; font-size: 14px; line-height: 18px; border: 1px solid #dddddd; padding: 10px;"></textarea>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                        </div>
                    </div>


                    <!-- /.box-body -->
                </div>
            </div>
        </div>
    </section>

    <!-- MODAL PREGUNTAS -->
    <div class="modal fade" id="modalPreguntas" tabindex="-1" role="dialog" aria-labelledby="myLargeModalLabel"
        aria-hidden="true">
        <div class="modal-dialog modal-xl modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar pregunta</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formPregunta">
                        <input type="hidden" name="accPregunta" id="accPregunta" value="guardar" />
                        <input type="hidden" name="idPregunta" id="idPregunta" value="" />

                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label for="tipoPreg" class="form-label">Tipo de pregunta :</label>
                                    <select class="form-select" onchange="cambioPregunta(this.value);" id="tipoPreg"
                                        name="tipoPreg">
                                        <option value="">Seleccione...</option>
                                        <option value="multiple">Pregunta opción multiple</option>
                                        <option value="verfal">Pregunta verdadero y falso</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div id="multiple" style="display: none;" class="row">
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="pregunta" class="form-label">Pregunta :</label>
                                    <textarea rows="4" id="contPregunta" name="contPregunta" class="form-control"></textarea>
                                </div>
                            </div>
                            <div class="col-12 col-lg-12 col-xl-12">
                                <div class="card">
                                    <div class="card-header" style="padding: 0.5rem;">
                                        <h6 class="card-title">Opciones.</h6>

                                    </div>
                                    <div class="card-body">
                                        <div id="opcionesPreg">

                                        </div>
                                        <div class="d-grid mt-3">
                                            <a href="javascript:addOpcion()" class="btn btn-primary">Agregar opción</a>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div id="verfal" style="display: none;" class="row">
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="preguntaVerfal" class="form-label">Pregunta :</label>
                                    <textarea rows="4" id="preguntaVerfal" name="preguntaVerfal" class="form-control"></textarea>
                                </div>
                            </div>
                            <div class="col-12 col-lg-12 col-xl-12">
                                <div class="card">
                                    <div class="card-header" style="padding: 0.5rem;">
                                        <h6 class="card-title">Respuesta.</h6>
                                    </div>
                                    <div class="card-body">
                                        <div id="opcionesVerFal">
                                            <div class="input-group mb-1">
                                                <span class="input-group-addon">
                                                    <input type="checkbox" name="checkVerFal[]" value="1"
                                                        id="addon_CheckboxVerFal_1" onclick="checkOnlyThisVerFal(this)">
                                                    <label for="addon_CheckboxVerFal_1">Verdadero</label>
                                                </span>
                                            </div>
                                            <div class="input-group mb-1">
                                                <span class="input-group-addon">
                                                    <input type="checkbox" name="checkVerFal[]" value="0"
                                                        id="addon_CheckboxVerFal_0" onclick="checkOnlyThisVerFal(this)">
                                                    <label for="addon_CheckboxVerFal_0">Falso</label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="box-footer text-end">
                            <button type="button" onclick="newPreguntas();" style="display: none;" id="newPregunta"
                                class="btn btn-primary-light me-1">
                                <i class="ti-plus "></i> Nueva
                            </button>
                            <button type="button" id="cancelPregunta" onclick="cancelarPregunta();"
                                class="btn btn-primary-light me-1">
                                <i class="ti-close"></i> Cancelar
                            </button>
                            <button type="button" id="savePregunta" onclick="guardarPregunta();"
                                class="btn btn-primary">
                                <i class="ti-save"></i> Guardar
                            </button>
                        </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->

    <script>
        document.addEventListener("DOMContentLoaded", function() {
            let menuP = document.getElementById("principalRegiones");
            document.getElementById("divBusquedaGen").style.display = 'none';
            menuP.classList.add("active");

            loader = document.getElementById('loader');
            loadNow(1);

            $(".tab-wizard").steps({
                headerTag: "h6",
                bodyTag: "section",
                transitionEffect: "none",
                titleTemplate: '<span class="step">#index#</span> #title#',
                labels: {
                    finish: "Finalizar",
                    next: "Siguiente",
                    previous: "Anterior"
                },

                onStepChanging: function(event, currentIndex, newIndex) {
                    if (newIndex > currentIndex) {
                        // Selecciona el formulario en la sección actual
                        var currentForm = $(".tab-wizard").find("section").eq(currentIndex).find(
                            "form");
                        let result = validarFormulario(currentForm)
                        // Valida el formulario en la sección actual
                        if (currentForm.valid()) {
                            guardarFormulario(currentForm);
                        } else {
                            return false;
                        }
                    }

                    return true; // Permitir el cambio de paso
                },
                onFinished: function(event, currentIndex) {
                    var currentForm = $(".tab-wizard").find("section").eq(currentIndex).find(
                        "form");

                    let result = validarFormulario(currentForm)

                    if (currentForm.valid()) {
                        guardarFormulario(currentForm);
                        swal("¡Buen trabajo!",
                            "La operación fue realizada exitosamente",
                            "success");
                        setTimeout(() => {
                            cargarListaRegiones(1)
                            mostrarListado()
                        }, 1000);
                    }
                },
                onStepChanged: function(event, currentIndex, priorIndex) {
                    var currentForm = $(".tab-wizard").find("section").eq(currentIndex).find(
                        "form");

                    let idFor = currentForm.attr('id');
                    let idDep = document.getElementById("idRegion").value;


                }
            });


            $('.select2').select2();

            const ids = [
                'contenido',
                'contenidoHistoria',
                'contenidoGeografia',
                'contenidoHidrografia',
                'contenidoClima',
                'contenidoDemografia',
                'contenidoEtnoHistoria',
                'contenidoFauna',
                'contenidoFlora',
                'contenidoEconomia',
                'contenidoCultura',
                'contenidoGastronomia',
                'contenidoFestividades',
                'contenidoSitios',
                'contenidoReferencia'
            ];

            $(function() {
                "use strict";
                ids.forEach(id => {
                    CKEDITOR.replace(id, {
                        extraPlugins: 'uploadimage,pastefromword,maximize,image',
                        toolbar: [{
                                name: 'basicstyles',
                                items: ['Bold', 'Italic', 'Underline', 'Strike']
                            }, // Formato de texto
                            {
                                name: 'editing',
                                groups: ['find', 'selection', 'spellchecker', 'editing']
                            },
                            {
                                name: 'paragraph',
                                items: ['NumberedList', 'BulletedList', 'Blockquote']
                            }, // Listas y citas
                            {
                                name: 'styles',
                                items: ['Format', 'Font', 'FontSize']
                            }, // Formato, fuente y tamaño
                            {
                                name: 'colors',
                                items: ['TextColor', 'BGColor']
                            }, // Colores de texto y fondo
                            {
                                name: 'align',
                                items: ['JustifyLeft', 'JustifyCenter', 'JustifyRight',
                                    'JustifyBlock'
                                ]
                            }, // Alineación
                            {
                                name: 'links',
                                items: ['Link', 'Unlink']
                            }, // Enlaces
                            {
                                name: 'insert',
                                items: ['Table', 'HorizontalRule', 'Image']
                            }, // Insertar tablas y líneas horizontales
                            {
                                name: 'undo',
                                items: ['Undo', 'Redo']
                            }, // Deshacer y rehacer
                            {
                                name: 'maximize',
                                items: [
                                    'Maximize'
                                ] // Añadir el botón Maximize a la barra de herramientas
                            }
                        ],
                        removePlugins: 'elementspath,mediaembed,flash', // Eliminar plugins innecesarios
                        language: 'es', // Cambia el idioma a español si lo necesitas
                        resize_enabled: true, // Habilitar la opción de redimensionar el editor
                        image_alignClasses: ['image-align-left', 'image-align-center',
                            'image-align-right'
                        ], // Alineación de la imagen
                        height: 300, // Altura del editor
                        resize_enabled: true, // Deshabilitar la opción de redimensionar el editor
                        image_disableResizer: false
                    });
                });

            });

            cargarListaRegiones(1);
            cargarDepartamentos();

            // Evento click para la paginación
            document.addEventListener('click', function(event) {
                if (event.target.matches('.pagination a')) {
                    event.preventDefault();
                    var href = event.target.getAttribute('href');
                    var page = href.split('page=')[1];

                    // Asegurarse de que 'page' sea un número antes de hacer la solicitud
                    if (!isNaN(page)) {
                        cargarListaRegiones(page);
                    }
                }
            });

            document.addEventListener('click', async function(event) {
                if (event.target.matches('.pag2 a')) {
                    event.preventDefault();
                    var href = event.target.getAttribute('href');
                    var page = href.split('page=')[1];

                    // Asegurarse de que 'page' sea un número antes de hacer la solicitud
                    if (!isNaN(page)) {
                        await cargarPreguntasRegiones(page);
                    }
                }
            });


            // Evento input para el campo de búsqueda
            document.getElementById('busqueda').addEventListener('input', function() {
                var searchTerm = this.value;
                cargarListaRegiones(1,
                    searchTerm); // Cargar la primera página con el término de búsqueda
            });

        });

        function validarFormulario(currentForm) {
            //VALIDAR NOMBRE Y DEPARTAMENTOS DE LA REGION
            if (currentForm.attr('id') == 'descripcion') {
                let nombreRegion = document.getElementById('nombreRegion').value;
                let departamentos = document.getElementById('departamentos').value;
                if (nombreRegion == '') {
                    swal("¡Advertencia!", "El nombre de la región es obligatorio", "warning");
                    return false;
                }
                if (departamentos == '') {
                    swal("¡Advertencia!", "Debe seleccionar al menos un departamento", "warning");
                    return false;
                }
            }
        }

        function cargarListaRegiones(page, searchTerm = '') {
            let url = "{{ route('admin.departametos.listaRegiones') }}"; // Definir la URL

            // Eliminar los campos ocultos anteriores
            var oldPageInput = document.getElementById('page');
            var oldSearchTermInput = document.getElementById('searchTerm');
            if (oldPageInput) oldPageInput.remove();
            if (oldSearchTermInput) oldSearchTermInput.remove();

            var data = {
                page: page,
                search: searchTerm
            };

            // Limpiar la tabla antes de cargar nuevos datos


            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify(data)
                })
                .then(response => response.json())
                .then(responseData => {
                    // Rellenar la tabla con las filas generadas
                    document.getElementById('trRegistros').innerHTML = responseData.regiones;
                    feather.replace();
                    // Colocar los enlaces de paginación
                    document.getElementById('pagination-links').innerHTML = responseData.links;
                    loadNow(0);
                })
                .catch(error => console.error('Error:', error));

        }

        function nuevoRegistro() {

            let listado = document.getElementById("listado");
            let formulario = document.getElementById("formulario");

            listado.style.display = "none";
            formulario.style.display = "block";

            $(".tab-wizard").find(".steps li").not(":first").addClass("disabled");
            limpiarFormularios();

        }

        function cargarDepartamentos() {
            return new Promise((resolve, reject) => {
                let select = document.getElementById("departamentos");
                let url = "{{ route('admin.departamentos.list') }}";

                // let defaultOption = document.createElement("option");
                // defaultOption.value = ""; // Valor en blanco
                // defaultOption.text = "Seleccione..."; // Texto que se mostrará
                // defaultOption.disabled = true; // Deshabilitar para que no pueda ser seleccionada
                // defaultOption.selected = true; // Que aparezca seleccionada por defecto
                // select.appendChild(defaultOption);

                fetch(url)
                    .then(response => response.json())
                    .then(data => {
                        data.forEach(departamento => {
                            let option = document.createElement("option");
                            option.value = departamento.id;
                            option.text = departamento.nombre;
                            select.appendChild(option);
                        });
                        resolve(); // Resuelve la promesa cuando los datos han sido cargados
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        reject(error); // Rechaza la promesa si ocurre un error
                    });
            });
        }


        function limpiarFormularios() {
            //limpiar Descripcion
            const descripcion = document.getElementById('descripcion')
            descripcion.reset()
            document.getElementById("idRegion").value = ''
            //limpiar Etnografia
            document.getElementById("idHistoria").value = ''
            //limpiar geografia
            document.getElementById("idGeografia").value = ''
            //limpiar hidrografia
            document.getElementById("idHidrografia").value = ''
            //limpiar clima
            document.getElementById("idClima").value = ''
            //limpiar demografia
            document.getElementById("idDemografia").value = ''
            //limpiar economia
            document.getElementById("idEconomia").value = ''
            //limpiar cultura
            document.getElementById("idCultura").value = ''
            //limpiar gastronomia
            document.getElementById("idGastronomia").value = ''
            //limpiar festividad 
            document.getElementById("idFestividad").value = ''
            //limpiar festividad 
            document.getElementById("idFestividad").value = ''
            //limpiar sitios de interes 
            document.getElementById("idSitios").value = ''
            //limpiar referencia 
            document.getElementById("idReferencia").value = ''
            // Limpia los editores CKEditor
            for (let instance in CKEDITOR.instances) {
                CKEDITOR.instances[instance].setData(''); // Establece el contenido vacío
            }
        }

        function guardarFormulario(currentForm) {

            for (var instanceName in CKEDITOR.instances) {
                CKEDITOR.instances[instanceName].updateElement();
            }
            // Recolecta los datos del formulario

            let idFormulario = currentForm.attr('id');
            let idRegion = document.getElementById("idRegion");

            var formData = new FormData(currentForm[0]);

            // Opcional: Agrega un identificador único al formulario

            formData.append('form_id', idFormulario);
            formData.append('idRegion', idRegion.value);

            // Define la URL del backend
            let url = "{{ route('admin.form.guardarRegiones') }}";

            // Enviar los datos del formulario al backend usando fetch
            fetch(url, {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'X-CSRF-TOKEN': document.querySelector(
                            'meta[name="csrf-token"]').getAttribute('content')
                    }
                })
                .then(response => response.json())
                .then(data => {
                    console.log("Datos del formulario enviados correctamente:",
                        data);
                    // Maneja la respuesta del backend aquí
                    if (data.success) {
                        if (idFormulario == 'descripcion') {
                            document.getElementById("idRegion").value = data
                                .idRegion;
                        }
                    } else {
                        // Manejar errores si es necesario
                        console.error('Error en el procesamiento:', data.message);
                    }
                })
                .catch(error => {
                    console.error("Error al enviar los datos:", error);
                    // Maneja el error
                });
        }


        function mostrarListado() {
            let listado = document.getElementById("listado");
            let formulario = document.getElementById("formulario");

            listado.style.display = "block";
            formulario.style.display = "none";
        }

        function editarRegiones(idRegion) {
            document.getElementById("idRegion").value = idRegion;
            let listado = document.getElementById("listado");
            let formulario = document.getElementById("formulario");
            listado.style.display = "none";
            formulario.style.display = "block";

            loader.style.display = 'block';
            loadNow(1);

            $(".tab-wizard").find(".steps li").removeClass("disabled");

            try {
                // Espera a que cargarDepartamentos complete su ejecución

                let url = "{{ route('admin.departamentos.buscaRegiones') }}";

                fetch(url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                'content')
                        },
                        body: JSON.stringify({
                            idRegion: idRegion
                        })
                    })
                    .then(response => response.json())
                    .then(data => {
                        document.getElementById("nombreRegion").value = data.descripcion.nombre;
                        document.getElementById("idRegion").value = data.descripcion.id;
                        let valores = data.descripcion.departamentos.split(',');
                        $('#departamentos').val(valores)
                            .trigger('change');

                        CKEDITOR.instances['contenido'].setData(data.descripcion.descripcion);
                        // Cargar historia
                        if (data.historia) {
                            document.getElementById("idHistoria").value = data.historia.id;
                            CKEDITOR.instances['contenidoHistoria'].setData(data.historia.historia);
                        }
                        //carga geografia
                        if (data.geografia) {
                            document.getElementById("idGeografia").value = data.geografia.id;
                            CKEDITOR.instances['contenidoGeografia'].setData(data.geografia.geografia);
                        }
                        //carga hidrografica
                        if (data.hidrografia) {
                            document.getElementById("idHidrografia").value = data.hidrografia.id;
                            CKEDITOR.instances['contenidoHidrografia'].setData(data.hidrografia.hidrografia);
                        }

                        //carga clima
                        if (data.clima) {
                            document.getElementById("idClima").value = data.clima.id;
                            CKEDITOR.instances['contenidoClima'].setData(data.clima.clima);
                        }
                        //carga demografia
                        if (data.demografia) {
                            document.getElementById("idDemografia").value = data.demografia.id;
                            CKEDITOR.instances['contenidoDemografia'].setData(data.demografia.demografia);
                        }
                        //cargar etnografia
                        if (data.etnografia) {
                            document.getElementById("idEtnografia").value = data.etnografia.id;
                            CKEDITOR.instances['contenidoEtnoHistoria'].setData(data.etnografia.etnografia);
                        }

                        //cargar flora y fauna
                        if (data.faunaFlora) {
                            document.getElementById("idFauFlora").value = data.faunaFlora.id;
                            CKEDITOR.instances['contenidoFauna'].setData(data.faunaFlora.fauna);
                            CKEDITOR.instances['contenidoFlora'].setData(data.faunaFlora.flora);
                        }
                        //cargar economia
                        if (data.economia) {
                            document.getElementById("idEconomia").value = data.economia.id;
                            CKEDITOR.instances['contenidoEconomia'].setData(data.economia.economia);
                        }
                        //cargar cultura
                        if (data.cultura) {
                            document.getElementById("idCultura").value = data.cultura.id;
                            CKEDITOR.instances['contenidoCultura'].setData(data.cultura.cultura);
                        }
                        //cargar gastronomia
                        if (data.gastronomia) {
                            document.getElementById("idGastronomia").value = data.gastronomia.id;
                            CKEDITOR.instances['contenidoGastronomia'].setData(data.gastronomia.gastronomia);
                        }

                        //cargar festividades
                        if (data.festividad) {
                            document.getElementById("idFestividad").value = data.festividad.id;
                            CKEDITOR.instances['contenidoFestividades'].setData(data.festividad.festividades);
                        }

                        //cargar sitios de interes
                        if (data.sitios) {
                            document.getElementById("idSitios").value = data.sitios.id;
                            CKEDITOR.instances['contenidoSitios'].setData(data.sitios.sitios);
                        }

                        //cargar referencia
                        if (data.referencia) {
                            document.getElementById("idReferencia").value = data.referencia.id;
                            CKEDITOR.instances['contenidoReferencia'].setData(data.referencia.referencias);
                        }
                        loadNow(0);
                    })
                    .catch(error => console.error('Error:', error));
            } catch (error) {
                console.error('Error al cargar los departamentos:', error);
            }
        }


        function eliminarRegiones(id) {

            swal({
                title: "Esta seguro?",
                text: "No podrás recuperar este registrto!",
                type: "warning",
                showCancelButton: true,
                confirmButtonColor: "#fec801",
                confirmButtonText: "Si, eliminar!",
                cancelButtonText: "No, cancelar!",
                closeOnConfirm: false,
                closeOnCancel: false
            }, function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.departamentos.eliminarRegiones') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idReg: id
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                swal("¡Buen trabajo!",
                                    data.message,
                                    "success");
                                cargarListaRegiones()
                            } else {
                                swal("¡Alerta!",
                                    "La operación fue realizada exitosamente",
                                    data.message,
                                    "success");
                            }
                        })

                } else {
                    swal("Cancelado", "Tu registro esta salvo :)", "error");
                }
            });
        }

        function editPreg(idPreg) {
            var modal = new bootstrap.Modal(document.getElementById("modalPreguntas"), {
                backdrop: 'static',
                keyboard: false
            });

            document.getElementById("idPregunta").value = idPreg
            modal.show();
            document.getElementById("accPregunta").value = "editar"
            document.getElementById('savePregunta').removeAttribute('disabled')
            document.getElementById('newPregunta').style.display = 'none'
            document.getElementById('cancelPregunta').style.display = 'initial'

            let url = "{{ route('admin.preguntas.buscaPregunta') }}";
            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idPreg: idPreg
                    })
                })
                .then(response => response.json())
                .then(data => {
                    document.getElementById("tipoPreg").value = data.tipo_pregunta
                    if (data.tipo_pregunta == 'multiple') {
                        document.getElementById("contPregunta").value = data.pregunta
                        let opciones = document.getElementById("opcionesPreg");
                        opciones.innerHTML = ''
                        let correcta;

                        data.opciones.forEach((pregunta) => {
                            let listItem = document.createElement('div'); // Mover aquí la creación del listItem
                            correcta = pregunta.correcta == 1 ? 'checked' : '';
                            listItem.innerHTML = `<div id="divOpcion-${consOpcion}" class="input-group mb-1">
                                                <span class="input-group-addon" style="width: 100%; text-align: left;">
                                                <input type="checkbox" ${correcta} name="checkOpcionesPreg[]" value="${consOpcion}" id="addon_Checkbox_${consOpcion}" onclick="checkOnlyThis(this)">
                                                <label for="addon_Checkbox_${consOpcion}" style="padding-left: 20px; height: 17px;"></label>
                                                </span>
                                                <input type="text" value="${pregunta.opcion}" name="textOpcionesPreg[]" class="form-control">
                                                <span class="input-group-addon" style="width: 100%; text-align: left;">
                                                <a href="javascript:deleteOpcion(${consOpcion})" class="text-danger" data-bs-toggle="tooltip" data-bs-original-title="Eliminar">
                                                    <i class="ti-trash" aria-hidden="true"></i>
                                                </a>
                                                </span>
                                            </div>`;
                            opciones.appendChild(listItem);
                            consOpcion++;
                        });
                        document.getElementById("multiple").style.display = "block";
                        document.getElementById("verfal").style.display = "none";
                    } else {
                        document.getElementById("preguntaVerfal").value = data.pregunta

                        if (data.verFal == 1) {
                            document.getElementById("addon_CheckboxVerFal_1").checked = true
                            document.getElementById("addon_CheckboxVerFal_0").checked = false
                        } else {
                            document.getElementById("addon_CheckboxVerFal_1").checked = false;
                            document.getElementById("addon_CheckboxVerFal_0").checked = true;
                        }

                        document.getElementById("multiple").style.display = "none";
                        document.getElementById("verfal").style.display = "block";

                    }

                })
                .catch(error => console.error('Error:', error));
        }

        function deletePreg(id) {

            swal({
                title: "Esta seguro?",
                text: "No podrás recuperar este registrto!",
                type: "warning",
                showCancelButton: true,
                confirmButtonColor: "#fec801",
                confirmButtonText: "Si, eliminar!",
                cancelButtonText: "No, cancelar!",
                closeOnConfirm: false,
                closeOnCancel: false
            }, function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.preguntas.eliminarPregunta') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idPreg: id
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                swal("¡Buen trabajo!",
                                    data.message,
                                    "success");
                                cargarPreguntasRegiones();
                            } else {
                                swal("¡Alerta!",
                                    "La operación fue realizada exitosamente",
                                    data.message,
                                    "success");
                            }
                        })

                } else {
                    swal("Cancelado", "Tu registro esta salvo :)", "error");
                }
            });
        }


        async function pregRegiones (idDepartamento) {
            document.getElementById("idRegion").value = idDepartamento;
            let listado = document.getElementById("listado");
            let preguntas = document.getElementById("listadoPreguntas");
            listado.style.display = "none";
            preguntas.style.display = "block";
            await cargarPreguntasRegiones();
        }

        async function cargarPreguntasRegiones(page) {
            let url = "{{ route('admin.departametos.VisualizacionPreguntasDepartamento') }}"; // Definir la URL
            let idRegion = document.getElementById("idRegion").value
            loader = document.getElementById('loader');
            loadNow(1);
            document.getElementById('regPreguntas').innerHTML = ''

            var data = {
                page: page,
                id: idRegion,
                origen: 'regiones'
            };

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                            'content')
                    },
                    body: JSON.stringify(data)
                });

                const responseData = await response.json();

                // Rellenar la tabla con las filas generadas
                document.getElementById('regPreguntas').innerHTML = responseData.preguntas;
                feather.replace();

                // Colocar los enlaces de paginación
                document.getElementById('pagination-linksPreg').innerHTML = responseData.links;
                loadNow(0);
            } catch (error) {
                console.error('Error:', error);
            }

        }
        
        function cancelarPregunta() {
            consOpcion = 0
            document.getElementById("tipoPreg").value = ""
            document.getElementById("contPregunta").value = ""
            document.getElementById("preguntaVerfal").value = ""
            document.getElementById("opcionesPreg").innerHTML = ""
            document.getElementById("multiple").style.display = "none"
            document.getElementById("verfal").style.display = "none"

            const checkboxes = document.getElementsByName('checkVerFal[]');
            checkboxes.forEach(function(item) {
                item.checked = false;
            });

            document.getElementById('savePregunta').removeAttribute('disabled')
            document.getElementById('newPregunta').style.display = 'none'
            document.getElementById('cancelPregunta').style.display = 'initial'
        }

        function agregarPregunta() {
            var modal = new bootstrap.Modal(document.getElementById("modalPreguntas"), {
                backdrop: 'static',
                keyboard: false
            });
            modal.show();
            cancelarPregunta()

            addOpcion();
        }

        function atrasPregunta() {
            let listado = document.getElementById("listado");
            let preguntas = document.getElementById("listadoPreguntas");
            listado.style.display = "block";
            preguntas.style.display = "none";
        }

        function cambioPregunta(value) {
            if (value == "multiple") {
                document.getElementById("multiple").style.display = "block";
                document.getElementById("verfal").style.display = "none";
            } else if (value == "verfal") {
                document.getElementById("multiple").style.display = "none";
                document.getElementById("verfal").style.display = "block";
            } else {
                document.getElementById("multiple").style.display = "none";
                document.getElementById("verfal").style.display = "none";
            }
        }

        let consOpcion = 0;

        function addOpcion() {
            const listItem = document.createElement('div')

            let opciones = document.getElementById("opcionesPreg");

            listItem.innerHTML = `<div id="divOpcion-${consOpcion}" class="input-group mb-1">
                                <span class="input-group-addon">
                                <input type="checkbox" name="checkOpcionesPreg[]" value="${consOpcion}" id="addon_Checkbox_${consOpcion}"  onclick="checkOnlyThis(this)">
                                <label for="addon_Checkbox_${consOpcion}"
                                style="padding-left: 20px;height: 17px;"></label>
                                </span>
                                <input type="text" name="textOpcionesPreg[]" class="form-control">
                                <span class="input-group-addon">
                                <a href="javascript:deleteOpcion(${consOpcion})" class="text-danger"
                                data-bs-toggle="tooltip" data-bs-original-title="Eliminar"><i
                                class="ti-trash" aria-hidden="true"></i></a>
                                </span>
                            </div>`

            opciones.appendChild(listItem);
            consOpcion++;

        }

        function checkOnlyThis(checkbox) {
            const checkboxes = document.getElementsByName('checkOpcionesPreg[]');
            checkboxes.forEach((item) => {
                if (item !== checkbox) item.checked = false;
            });
        }

        function checkOnlyThisVerFal(checkbox) {
            const checkboxes = document.getElementsByName('checkVerFal[]');
            checkboxes.forEach((item) => {
                if (item !== checkbox) item.checked = false;
            });
        }

        function deleteOpcion(id) {
            let opcion = document.getElementById(`divOpcion-${id}`);
            opcion.remove();
        }

        function newPreguntas() {
            consOpcion = 0
            document.getElementById("tipoPreg").value = ""
            document.getElementById("contPregunta").value = ""
            document.getElementById("preguntaVerfal").value = ""
            document.getElementById("opcionesPreg").innerHTML = ""
            addOpcion()
            document.getElementById("multiple").style.display = "none"
            document.getElementById("verfal").style.display = "none"

            const checkboxes = document.getElementsByName('checkVerFal[]');
            checkboxes.forEach(function(item) {
                item.checked = false;
            });

            document.getElementById('savePregunta').removeAttribute('disabled')
            document.getElementById('newPregunta').style.display = 'none'
            document.getElementById('cancelPregunta').style.display = 'initial'
        }

        function guardarPregunta() {

            const tipPreg = document.getElementById("tipoPreg");

            if (tipPreg.value == 'multiple') {
                let pregunta = document.getElementById('contPregunta').value.trim();
                if (!pregunta) {
                    swal("¡Alerta!",
                        "Por favor, ingrese la pregunta.",
                        "warning");

                    return;
                }


                // Validar que se ingresen al menos 2 opciones y que no estén vacías
                let opciones = document.getElementsByName('textOpcionesPreg[]');
                let opcionesValidas = 0;

                opciones.forEach(function(opcion) {
                    if (opcion.value.trim() === '') {
                        opcionesValidas++;
                    }
                });

                if (opcionesValidas > 0) {
                    swal("¡Alerta!",
                        "Debes de ingresar todas las opciones.",
                        "warning");
                    return;
                }

                let checkboxes = document.getElementsByName('checkOpcionesPreg[]');
                let seleccionada = false;


                checkboxes.forEach(function(checkbox) {
                    if (checkbox.checked) {
                        seleccionada = true;
                    }
                });

                if (!seleccionada) {
                    swal("¡Alerta!",
                        "Por favor, seleccione una opción como correcta.",
                        "warning");
                    return;
                }
            } else if (tipPreg.value == 'verfal') {

                let pregunta = document.getElementById('preguntaVerfal').value.trim();
                if (!pregunta) {
                    swal("¡Alerta!",
                        "Por favor, ingrese la pregunta.",
                        "warning");

                    return;
                }

                let checkboxes = document.getElementsByName('checkVerFal[]');
                let seleccionada = false;


                checkboxes.forEach(function(checkbox) {
                    if (checkbox.checked) {
                        seleccionada = true;
                    }
                });

                if (!seleccionada) {
                    swal("¡Alerta!",
                        "Por favor, seleccione si es verdadera o falsa.",
                        "warning");
                    return;
                }

            } else {
                swal("¡Alerta!",
                    "Por favor, seleccione uyn tipo de pregunta.",
                    "warning");
                return;
            }


            const formSitios = document.getElementById('formPregunta');
            const formData = new FormData(formSitios);

            // Agrega un identificador único al formulario
            let idDepartamento = document.getElementById('idRegion').value;
            formData.append('idDepartamento', idDepartamento);
            formData.append('origenPregun','regiones');

            // Define la URL del backend
            const url = "{{ route('admin.form.guardarPregunta') }}";

            // Enviar los datos del formulario al backend usando fetch
            fetch(url, {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    }
                })
                .then(response => response.json())
                .then(data => {

                    if (data.success) {
                        swal("¡Buen trabajo!",
                            "La operación fue realizada exitosamente",
                            "success");
                        document.getElementById('savePregunta').setAttribute('disabled', 'disabled')
                        document.getElementById('newPregunta').style.display = 'initial';
                        document.getElementById('cancelPregunta').style.display = 'none';


                        document.getElementById("accPregunta").value = "guardar"
                        cargarPreguntasRegiones();
                    } else {
                        console.error('Error en el procesamiento:', data.message);
                    }
                })
                .catch(error => {
                    console.error("Error al enviar los datos:", error);
                });


        }
    </script>

@endsection
