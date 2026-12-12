@extends('admin.plantilla.principal')
@section('title', 'Gestionar departamentos')
@section('Contenido')

    <div class="content-header">
        <div class="d-flex align-items-center">
            <div class="me-auto">
                <h4 class="page-title">Gestionar departamentos</h4>
                <div class="d-inline-block align-items-center">
                    <nav>
                        <ol class="breadcrumb">
                            <li class="breadcrumb-item"><a href="{{ route('admin.administracion') }}" aria-label="Inicio"><i class="mdi mdi-home-outline"></i></a></li>
                            <li class="breadcrumb-item" aria-current="page">Inicio</li>
                            <li class="breadcrumb-item active" aria-current="page">Gestionar departamentos</li>
                        </ol>
                    </nav>
                </div>

            </div>

        </div>
    </div>
    <section class="content">
        <div class="row">

            <div id="listado" class="col-12 col-xl-12">
                @include('admin.partials.listado', [
                    'titulo' => 'Listado de departamentos',
                    'placeholder' => 'Buscar por departamento o capital',
                    'nuevo' => ['texto' => 'Nuevo registro', 'onclick' => 'nuevoRegistro();'],
                    'columnas' => [
                        ['etiqueta' => 'Departamento', 'clave' => 'nombre', 'clase' => 'ev-col-25'],
                        ['etiqueta' => 'Capital', 'clave' => 'capital', 'clase' => 'ev-col-25 ev-col-ocultable-movil'],
                        ['etiqueta' => 'Estado', 'clave' => 'estado', 'clase' => 'ev-col-15'],
                        ['etiqueta' => 'Acción', 'clase' => 'ev-col-35 ev-col-accion'],
                    ],
                    'filtros' => [
                        ['param' => 'estado', 'etiqueta' => 'Estado', 'opciones' => ['' => 'Todos', 'COMPLETO' => 'Completo', 'INCOMPLETO' => 'Incompleto']],
                        ['param' => 'region', 'etiqueta' => 'Región', 'opciones' => ['' => 'Todas'] + ($regiones ?? [])],
                    ],
                ])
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
                    <div class="row" id="regPreguntas">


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
                                    <h4 class="box-title">Registro de departamento</h4>
                                    <div class="ev-cabecera-form">
                                        {{-- Indicador global: se rellena con «Cambios sin guardar» mientras alguna sección esté sucia.
                                             Es una región aria-live="polite" siempre presente (un aviso en una región recién mostrada
                                             no se anuncia de forma fiable); vacía no ocupa espacio (ver piel-admin.css, sección 19b). --}}
                                        <span id="indicadorCambios" class="ev-indicador-cambios" aria-live="polite" aria-atomic="true"></span>
                                        <button type="button" onclick="mostrarListado();" class="btn btn-primary"><i
                                                class="fa fa-reply" aria-hidden="true"></i> Volver a listado</button>
                                    </div>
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
                                    <input type="hidden" name="idDescripcion" id="idDescripcion" value="" />
                                    <div class="row">
                                        <div class="col-md-3">
                                            <div class="form-group">
                                                <label for="departamento" class="form-label">Departamento :</label>
                                                <select id="departamento" onchange="mostrarCapital(this)"
                                                    name="departamento" class="form-control select2" style="width: 100%;">

                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="form-group">
                                                <label for="capital" class="form-label">Capital :</label>
                                                <input type="text" class="form-control" readonly id="capital"
                                                    name="capital">
                                            </div>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="form-group">
                                                <label for="poblacion" class="form-label">Población :</label>
                                                <input type="text" class="form-control" id="poblacion"
                                                    name="poblacion">
                                            </div>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="form-group">
                                                <label for="clima" class="form-label">Clima :</label>
                                                <select class="form-select" id="clima" name="clima">
                                                    <option value="">Seleccione...</option>
                                                    <option value="húmedo">Clima tropical húmedo</option>
                                                    <option value="calido">Clima tropical Calido</option>
                                                    <option value="seco">Clima seco</option>
                                                    <option value="templado">Clima templado</option>
                                                    <option value="montaña">Clima de montaña</option>
                                                    <option value="tropical">Clima tropical</option>
                                                    <option value="calido2">Clima calido</option>
                                                    <option value="frio">Clima frio</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-md-3">
                                            <div class="form-group">
                                                <label for="temperatura" class="form-label">Temperatura :</label>
                                                <input type="text" class="form-control" id="temperatura"
                                                    name="temperatura">
                                            </div>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="form-group">
                                                <label for="extension" class="form-label">Extensión :</label>
                                                <input type="text" class="form-control" name="extension"
                                                    id="extension">
                                            </div>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenido" class="form-label">Contenido :</label>
                                                <textarea id="contenido" name="contenido" rows="10" cols="80">
                                                
                                                </textarea>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-md-12">
                                            <h4 class="header-title">Otra información.</h4>
                                            <div class="tab-content">
                                                <div class="tab-pane show active" id="bordered-justified-tabs-preview">
                                                    <ul class="nav nav-tabs nav-justified nav-bordered mb-3">
                                                        <li class="nav-item" style="display: none;">
                                                            <a href="#Geografia-b2" data-bs-toggle="tab"
                                                                aria-expanded="false" class="nav-link">
                                                                <span class="d-none d-md-block">Geografia</span>
                                                            </a>
                                                        </li>

                                                        <li class="nav-item" style="display: none;">
                                                            <a href="#ActividadEconomica-b2" data-bs-toggle="tab"
                                                                aria-expanded="false" class="nav-link">
                                                                <span class="d-none d-md-block">Actividad Economica</span>
                                                            </a>
                                                        </li>
                                                        <li class="nav-item">
                                                            <a href="#Bandera-b2" data-bs-toggle="tab"
                                                                aria-expanded="false" class="nav-link active">
                                                                <span class="d-none d-md-block">Bandera</span>
                                                            </a>
                                                        </li>
                                                        <li class="nav-item">
                                                            <a href="#Escudo-b2" data-bs-toggle="tab"
                                                                aria-expanded="false" class="nav-link">
                                                                <span class="d-none d-md-block">Escudo</span>
                                                            </a>
                                                        </li>
                                                    </ul>

                                                    <div class="tab-content px-20">
                                                        <div class="tab-pane" id="Geografia-b2">
                                                            <textarea id="contenidoGeografia" name="contenidoGeografia" rows="10" cols="80">
                                                
                                                        </textarea>
                                                        </div>

                                                        <div class="tab-pane" id="ActividadEconomica-b2">
                                                            <textarea id="contenidoActividadEconomica" name="contenidoActividadEconomica" rows="10" cols="80">
                                                
                                                        </textarea>
                                                        </div>
                                                        <div class="tab-pane  show active" id="Bandera-b2">
                                                            <textarea id="contenidoBandera" name="contenidoBandera" rows="10" cols="80">
                                                
                                                        </textarea>
                                                        </div>
                                                        <div class="tab-pane" id="Escudo-b2">
                                                            <textarea id="contenidoEscudo" name="contenidoEscudo" rows="10" cols="80">
                                                
                                                        </textarea>
                                                        </div>
                                                    </div>
                                                </div> <!-- end preview-->

                                                <div class="tab-pane" id="bordered-justified-tabs-code">
                                                    <pre class="mb-0">
                                                  
                                                </pre> <!-- end highlight-->
                                                </div> <!-- end preview code-->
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
                                                <label for="contenidoHistoria" class="form-label">Historia del
                                                    departamento
                                                    :</label>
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
                                                <label style="display: none;" for="contenidoUbicacion"
                                                    class="form-label">Ubicación:</label>
                                                <textarea id="contenidoUbicacion" name="contenidoUbicacion" rows="10" cols="80">
                                            </textarea>
                                            </div>

                                        </div>
                                        <div class="col-md-12" style="display: none;">
                                            <div class="form-group">
                                                <label for="contenidoCoordenadas" class="form-label">Coordenadas :</label>
                                                <textarea id="contenidoCoordenadas" name="contenidoCoordenadas" rows="10" cols="80">
                                                
                                            </textarea>
                                            </div>

                                        </div>
                                        <div class="col-md-12" style="display: none;">
                                            <div class="form-group">
                                                <label for="contenidoLimites" class="form-label">Límites :</label>
                                                <textarea id="contenidoLimites" name="contenidoLimites" rows="10" cols="80">
                                                
                                            </textarea>
                                            </div>

                                        </div>
                                        <div class="col-md-12" style="display: none;">
                                            <div class="form-group">
                                                <label for="contenidoRelieve" class="form-label">Relieve :</label>
                                                <textarea id="contenidoRelieve" name="contenidoRelieve" rows="10" cols="80">
                                                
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
                                                {{-- <label for="contenidoPoblacion" class="form-label">Población :</label> --}}
                                                <textarea id="contenidoPoblacion" name="contenidoPoblacion" rows="10" cols="80">
                                                </textarea>
                                            </div>
                                        </div>
                                        <div style="display: none;" class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoDensidad" class="form-label">Densidad :</label>
                                                <textarea id="contenidoDensidad" name="contenidoDensidad" rows="10" cols="80">
                                                </textarea>
                                            </div>
                                        </div>
                                        <div style="display: none;" class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoSubregiones" class="form-label">Subregiones :</label>
                                                <textarea id="contenidoSubregiones" name="contenidoSubregiones" rows="10" cols="80">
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
                                        <div class="row">
                                            <h4 class="header-title">Listado de etnias.</h4>
                                            <div class="col-md-2 offset-md-10 text-end">
                                                <button type="button" id="openModalEtnias" onclick="openModalEtnia();"
                                                    class="waves-effect waves-light btn btn-primary mb-5"><i
                                                        class="fa fa-plus"></i>
                                                    Agregar</button>
                                            </div>
                                            <div class="col-md-12">
                                                <table id="tableEtnias" class="table table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th class="ev-col-35">Nombre</th>
                                                            <th class="ev-col-35">Nombre alterno</th>
                                                            <th class="ev-col-20">Lengua</th>
                                                            <th class="ev-col-10">Acción</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                    </tbody>
                                                </table>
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
                                                    <div class="row mt-4">
                                                        <h4 class="header-title">Listado de fauna.</h4>
                                                        <div class="col-md-2 offset-md-10 text-end">
                                                            <button type="button" id="openModalEtnias"
                                                                onclick="openModalFauna();"
                                                                class="waves-effect waves-light btn btn-primary mb-5"><i
                                                                    class="fa fa-plus"></i>
                                                                Agregar</button>
                                                        </div>
                                                        <div class="col-md-12">
                                                            <table id="tableFauna" class="table table-striped">
                                                                <thead>
                                                                    <tr>
                                                                        <th class="ev-col-35">Nombre</th>
                                                                        <th class="ev-col-10">Acción</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="tab-pane" id="Flora-b2">
                                                    <label for="contenidoFlora" class="form-label">Flora :</label>
                                                    <textarea id="contenidoFlora" name="contenidoFlora" rows="10" cols="80">
                                                    </textarea>
                                                    <div class="row mt-4">
                                                        <h4 class="header-title">Listado de flora.</h4>
                                                        <div class="col-md-2 offset-md-10 text-end">
                                                            <button type="button" id="openModalEtnias"
                                                                onclick="openModalFlora();"
                                                                class="waves-effect waves-light btn btn-primary mb-5"><i
                                                                    class="fa fa-plus"></i>
                                                                Agregar</button>
                                                        </div>
                                                        <div class="col-md-12">
                                                            <table id="tableFlora" class="table table-striped">
                                                                <thead>
                                                                    <tr>
                                                                        <th class="ev-col-35">Nombre</th>
                                                                        <th class="ev-col-10">Acción</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>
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
                                        <div style="display: none;" class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoArte" class="form-label">Arte :</label>
                                                <textarea id="contenidoArte" name="contenidoArte" rows="10" cols="80">
                                                  
                                              </textarea>
                                            </div>

                                        </div>
                                        <div style="display: none;" class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoDanza" class="form-label">Danza :</label>
                                                <textarea id="contenidoDanza" name="contenidoDanza" rows="10" cols="80">
                                                  
                                              </textarea>
                                            </div>

                                        </div>
                                        <div style="display: none;" class="col-md-12">
                                            <div class="form-group">
                                                <label for="contenidoMusica" class="form-label">Música :</label>
                                                <textarea id="contenidoMusica" name="contenidoMusica" rows="10" cols="80">
                                                  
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
                                    <div class="row">
                                        <div class="row">
                                            <h4 class="header-title">Listado de festividades</h4>
                                            <div class="col-md-2 offset-md-10 text-end">
                                                <button type="button" id="openModalFestividades"
                                                    onclick="openModalFestividad();"
                                                    class="waves-effect waves-light btn btn-primary mb-5"><i
                                                        class="fa fa-plus"></i>
                                                    Agregar</button>
                                            </div>

                                            <div class="col-md-12">
                                                <table id="tableFestividad" class="table table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th class="ev-col-85">Nombre</th>
                                                            <th class="ev-col-15">Acción</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>

                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 13 -->
                            <h6>Sitios de interes</h6>
                            <section>
                                <form id="sitiosInteres">
                                    <div class="row">
                                        <div class="row">
                                            <h4 class="header-title">Listado de sitios de interes.</h4>
                                            <div class="col-md-2 offset-md-10 text-end">
                                                <button type="button" id="openModalSitios" onclick="openModalSitio();"
                                                    class="waves-effect waves-light btn btn-primary mb-5"><i
                                                        class="fa fa-plus"></i>
                                                    Agregar</button>
                                            </div>

                                            <div class="col-md-12">
                                                <table id="tableSitios" class="table table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th class="ev-col-85">Nombre</th>
                                                            <th class="ev-col-15">Acción</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 14 -->
                            <h6>Personajes destacados</h6>
                            <section>
                                <form id="personajesDestacados">
                                    <div class="row">
                                        <div class="row">
                                            <h4 class="header-title">Listado de personajes destacados.</h4>
                                            <div class="col-md-2 offset-md-10 text-end">
                                                <button type="button" id="openModalPersonajes"
                                                    onclick="openModalPersonaje();"
                                                    class="waves-effect waves-light btn btn-primary mb-5"><i
                                                        class="fa fa-plus"></i>
                                                    Agregar</button>
                                            </div>

                                            <div class="col-md-12">
                                                <table id="tablePersonajes" class="table table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th class="ev-col-40">Nombre</th>
                                                            <th class="ev-col-15">Acción</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </section>

                            <!-- Step 15 -->
                            <h6>Capital</h6>
                            <section>
                                <form id="capital">
                                    <input type="hidden" name="idCapital" id="idCapital" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <textarea id="contenidoCapital" name="contenidoCapital" rows="10" cols="80">
                                           </textarea>
                                        </div>
                                    </div>
                                </form>
                            </section>
                            <!-- Step 16 -->
                            <h6>Referencias</h6>
                            <section>
                                <form id="referencia">
                                    <input type="hidden" name="idReferencia" id="idReferencia" value="" />

                                    <div class="row">
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="referencia" class="form-label">Referencia :</label>
                                                <textarea class="textarea ev-textarea-plano" name="contenidoReferencia" id="contenidoReferencia"
                                                    placeholder="Por favor ingresar las referencias"
                                                    ></textarea>
                                            </div>
                                        </div>
                                        <div class="col-md-12">
                                            <div class="form-group">
                                                <label for="webgrafia" class="form-label">Webgrafia :</label>
                                                <textarea class="textarea ev-textarea-plano" name="contenidoWebgrafia" id="contenidoWebgrafia"
                                                    placeholder="Por favor ingresar las webgrafias"
                                                    ></textarea>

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
    <!-- MODAL ETNOGRAFIA -->
    <div class="modal fade" id="modalEtnografia" tabindex="-1" role="dialog" aria-labelledby="myLargeModalLabel"
        aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar etnia</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formEtnias">
                        <input type="hidden" name="accEtnias" id="accEtnias" value="guardar" />
                        <input type="hidden" name="idEtnia" id="idEtnia" value="" />
                        <div class="row">
                            <div class="col-md-4">
                                <div class="form-group">
                                    <label for="nombreEtnia" class="form-label">Nombre :</label>
                                    <input type="text" class="form-control" id="nombreEtnia" name="nombreEtnia">
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="form-group">
                                    <label for="nombreEtniaAlterno" class="form-label">Nombre alterno :</label>
                                    <input type="text" class="form-control" id="nombreEtniaAlterno"
                                        name="nombreEtniaAlterno">
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="form-group">
                                    <label for="etniaLengua" class="form-label">Lengua :</label>
                                    <input type="text" class="form-control" id="etniaLengua" name="etniaLengua">
                                </div>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contenidoEtnoHistoriaEtnia" class="form-label">Historia :</label>
                                    <textarea id="contenidoEtnoHistoriaEtnia" name="contenidoEtnoHistoriaEtnia" rows="10" cols="80">

                            </textarea>
                                </div>
                            </div>
                            <div class="box-footer text-end">
                                <button type="button" onclick="newEtnias();" style="display: none;" id="newEtnia"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-plus "></i> Nuevo
                                </button>
                                <button type="button" id="cancelEtnias" onclick="cancelarEtnias();"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-close"></i> Cancelar
                                </button>
                                <button type="button" id="saveEtnia" onclick="guardarEtnia();" class="btn btn-primary">
                                    <i class="ti-save"></i> Guardar
                                </button>
                            </div>
                            < </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->
    <!-- MODAL FESTIVIDADES -->
    <div class="modal fade" id="modalFestividades" tabindex="-1" role="dialog" aria-labelledby="myLargeModalLabel"
        aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar festividad</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formFestividad">
                        <input type="hidden" name="accFestividad" id="accFestividad" value="guardar" />
                        <input type="hidden" name="idFestividad" id="idFestividad" value="" />
                        <div class="row">
                            <div class="col-md-8">
                                <div class="form-group">
                                    <label for="nombreFestividad" class="form-label">Nombre :</label>
                                    <input type="text" class="form-control" id="nombreFestividad"
                                        name="nombreFestividad">
                                </div>
                            </div>

                            <div class="col-md-4">
                                <label for="festDestacada" class="form-label">Marcar como destacada :</label>
                                <br>
                                <label class="switch switch-border switch-primary">
                                    <input type="checkbox" id="festDestacada" name="festDestacada">
                                    <span class="switch-indicator"></span>
                                    <span class="switch-description"></span>
                                </label>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contenidoFestividad" class="form-label">Contenido :</label>
                                    <textarea id="contenidoFestividad" name="contenidoFestividad" rows="10" cols="80">

                            </textarea>
                                </div>
                            </div>
                            <div class="box-footer text-end">
                                <button type="button" onclick="newFestividadades();" style="display: none;"
                                    id="newFestividad" class="btn btn-primary-light me-1">
                                    <i class="ti-plus "></i> Nuevo
                                </button>
                                <button type="button" id="cancelFestividad" onclick="cancelarFestividad();"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-close"></i> Cancelar
                                </button>
                                <button type="button" id="saveFestividad" onclick="guardarFestividad();"
                                    class="btn btn-primary">
                                    <i class="ti-save"></i> Guardar
                                </button>
                            </div>
                        </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->
    <!-- MODAL SITIOS DE INTERES -->
    <div class="modal fade" id="modalSitiosInteres" tabindex="-1" role="dialog" aria-labelledby="myLargeModalLabel"
        aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar sitios de interes</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formSitios">
                        <input type="hidden" name="accSitios" id="accSitios" value="guardar" />
                        <input type="hidden" name="idSitios" id="idSitios" value="" />
                        <div class="row">
                            <div class="col-md-8">
                                <div class="form-group">
                                    <label for="nombreSitioInteres" class="form-label">Nombre :</label>
                                    <input type="text" class="form-control" id="nombreSitioInteres"
                                        name="nombreSitioInteres">
                                </div>
                            </div>

                            <div class="col-md-4">
                                <label for="sitioDestacado" class="form-label">Marcar como destacado :</label>
                                <br>
                                <label class="switch switch-border switch-primary">
                                    <input type="checkbox" id="sitioDestacado" name="sitioDestacado">
                                    <span class="switch-indicator"></span>
                                    <span class="switch-description"></span>
                                </label>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contenidoSitiosInteres" class="form-label">Contenido :</label>
                                    <textarea id="contenidoSitiosInteres" name="contenidoSitiosInteres" rows="10" cols="80">

                            </textarea>
                                </div>
                            </div>
                            <div class="box-footer text-end">
                                <button type="button" onclick="newSitios();" style="display: none;" id="newSitio"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-plus "></i> Nuevo
                                </button>
                                <button type="button" id="cancelSitio" onclick="cancelarSitios();"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-close"></i> Cancelar
                                </button>
                                <button type="button" id="saveSitio" onclick="guardarSitios();"
                                    class="btn btn-primary">
                                    <i class="ti-save"></i> Guardar
                                </button>
                            </div>
                        </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->
    <!-- MODAL FAUNA -->
    <div class="modal fade" id="modalFauna" tabindex="-1" role="dialog" aria-labelledby="myLargeModalLabel"
        aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar fauna</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formFauna">
                        <input type="hidden" name="accFauna" id="accFauna" value="guardar" />
                        <input type="hidden" name="idFauna" id="idFauna" value="" />
                        <div class="row">
                            <div class="col-md-8">
                                <div class="form-group">
                                    <label for="nombreFauna" class="form-label">Nombre :</label>
                                    <input type="text" class="form-control" id="nombreFauna" name="nombreFauna">
                                </div>
                            </div>

                            <div class="col-md-4">
                                <label for="faunaDestacado" class="form-label">Marcar como destacado :</label>
                                <br>
                                <label class="switch switch-border switch-primary">
                                    <input type="checkbox" id="faunaDestacado" name="faunaDestacado">
                                    <span class="switch-indicator"></span>
                                    <span class="switch-description"></span>
                                </label>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contenidoFaunaList" class="form-label">Contenido :</label>
                                    <textarea id="contenidoFaunaList" name="contenidoFaunaList" rows="10" cols="80">

                            </textarea>
                                </div>
                            </div>
                            <div class="box-footer text-end">
                                <button type="button" onclick="newFaunas();" style="display: none;" id="newFauna"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-plus "></i> Nuevo
                                </button>
                                <button type="button" id="cancelFauna" onclick="cancelarFaunas();"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-close"></i> Cancelar
                                </button>
                                <button type="button" id="saveFauna" onclick="guardarFauna();" class="btn btn-primary">
                                    <i class="ti-save"></i> Guardar
                                </button>
                            </div>
                        </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->
    <!-- MODAL FLORA -->
    <div class="modal fade" id="modalFlora" tabindex="-1" role="dialog" aria-labelledby="myLargeModalLabel"
        aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar flora</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formFlora">
                        <input type="hidden" name="accFlora" id="accFlora" value="guardar" />
                        <input type="hidden" name="idFlora" id="idFlora" value="" />
                        <div class="row">
                            <div class="col-md-8">
                                <div class="form-group">
                                    <label for="nombreFlora" class="form-label">Nombre :</label>
                                    <input type="text" class="form-control" id="nombreFlora" name="nombreFlora">
                                </div>
                            </div>

                            <div class="col-md-4">
                                <label for="floraDestacado" class="form-label">Marcar como destacado :</label>
                                <br>
                                <label class="switch switch-border switch-primary">
                                    <input type="checkbox" id="floraDestacado" name="floraDestacado">
                                    <span class="switch-indicator"></span>
                                    <span class="switch-description"></span>
                                </label>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contenidoFloraList" class="form-label">Contenido :</label>
                                    <textarea id="contenidoFloraList" name="contenidoFloraList" rows="10" cols="80">

                            </textarea>
                                </div>
                            </div>
                            <div class="box-footer text-end">
                                <button type="button" onclick="newFloras();" style="display: none;" id="newFlora"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-plus "></i> Nuevo
                                </button>
                                <button type="button" id="cancelFlora" onclick="cancelarFloras();"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-close"></i> Cancelar
                                </button>
                                <button type="button" id="saveFlora" onclick="guardarFlora();" class="btn btn-primary">
                                    <i class="ti-save"></i> Guardar
                                </button>
                            </div>
                        </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->
    <!-- MODAL PERSONAJES DESTACADOS -->
    <div class="modal fade" id="modalPersonajesDestacados" tabindex="-1" role="dialog"
        aria-labelledby="myLargeModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title" id="myLargeModalLabel">Agregar personaje destacado</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-hidden="true"></button>
                </div>
                <div class="modal-body">
                    <form id="formPersonajes">
                        <input type="hidden" name="accPersonajes" id="accPersonajes" value="guardar" />
                        <input type="hidden" name="idPersonajes" id="idPersonajes" value="" />

                        <div class="row">
                            <div class="col-md-8">
                                <div class="form-group">
                                    <label for="nombrePersonaje" class="form-label">Nombre :</label>
                                    <input type="text" class="form-control" id="nombrePersonaje"
                                        name="nombrePersonaje">
                                </div>
                            </div>

                            <div class="col-md-4">
                                <label for="personajeDestacado" class="form-label">Marcar como destacado :</label>
                                <br>
                                <label class="switch switch-border switch-primary">
                                    <input type="checkbox" id="personajeDestacado" name="personajeDestacado">
                                    <span class="switch-indicator"></span>
                                    <span class="switch-description"></span>
                                </label>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contenidoPersonajeDestacado" class="form-label">Contenido :</label>
                                    <textarea id="contenidoPersonajeDestacado" name="contenidoPersonajeDestacado" rows="10" cols="80">
                                </textarea>
                                </div>
                            </div>
                            <div class="box-footer text-end">
                                <button type="button" onclick="newPersonajes();" style="display: none;"
                                    id="newPersonaje" class="btn btn-primary-light me-1">
                                    <i class="ti-plus "></i> Nuevo
                                </button>
                                <button type="button" id="cancelPersonaje" onclick="cancelarPersonajes();"
                                    class="btn btn-primary-light me-1">
                                    <i class="ti-close"></i> Cancelar
                                </button>
                                <button type="button" id="savePersonaje" onclick="guardarPersonajes();"
                                    class="btn btn-primary">
                                    <i class="ti-save"></i> Guardar
                                </button>
                            </div>
                        </div>
                    </form>
                </div><!-- /.modal-content -->
            </div><!-- /.modal-dialog -->
        </div><!-- /.modal -->
    </div><!-- /.modal -->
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
                                    <div class="card-header">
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
                                    <div class="card-header">
                                        <h6 class="card-title">Respuesta.</h6>
                                    </div>
                                    <div class="card-body">
                                        <div id="opcionesVerFal">
                                            <div class="input-group mb-1">
                                                <span class="input-group-addon" style="width: 100%; text-align: left;">
                                                    <input type="checkbox" name="checkVerFal[]" value="1"
                                                        id="addon_CheckboxVerFal_1" onclick="checkOnlyThisVerFal(this)">
                                                    <label for="addon_CheckboxVerFal_1">Verdadero</label>
                                                </span>
                                            </div>
                                            <div class="input-group mb-1">
                                                <span class="input-group-addon" style="width: 100%; text-align: left;">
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

    <script src="{{ asset_v('js/ev/admin-listado.js') }}"></script>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            let menuP = document.getElementById("principalDepartamento");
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

                /*
                 * Cambiar de paso (adelante o atrás) YA NO guarda nada: cada sección se guarda con su botón «Guardar»
                 * (ver guardarFormulario). Lo único que se vigila aquí es que un registro NUEVO no salga del paso 0
                 * hasta que la Descripción se haya guardado (y con ella exista `#idDepartamento`); en edición se navega libre.
                 */
                onStepChanging: function(event, currentIndex, newIndex) {
                    if (newIndex > currentIndex && newIndex > 0 && !document.getElementById("idDepartamento").value) {
                        const form0 = $(formularioDeSeccion(0));
                        // Marca los campos inválidos de la Descripción para que el usuario vea qué falta.
                        validarFormulario(form0);
                        form0.valid();
                        mostrarAvisoSeccion(0, 'error',
                            'Guarda primero la Descripción: pulsa «Guardar» para poder abrir los demás pasos.');
                        return false;
                    }

                    return true;
                },
                // «Finalizar» (último paso, Referencias): guarda con await y solo sale si el servidor confirma.
                onFinished: function(event, currentIndex) {
                    finalizarAsistente(currentIndex);
                }
            });

            prepararGuardadoExplicito();


            $('.select2').select2();

            const ids = [
                'contenido',
                'contenidoGeografia',
                'contenidoActividadEconomica',
                'contenidoBandera',
                'contenidoEscudo',
                'contenidoHistoria',
                'contenidoUbicacion',
                'contenidoCoordenadas',
                'contenidoLimites',
                'contenidoRelieve',
                'contenidoHidrografia',
                'contenidoClima',
                'contenidoPoblacion',
                'contenidoDensidad',
                'contenidoSubregiones',
                'contenidoEtnoHistoria',
                'contenidoEtnoHistoriaEtnia',
                'contenidoFauna',
                'contenidoFlora',
                'contenidoEconomia',
                'contenidoCultura',
                'contenidoArte',
                'contenidoDanza',
                'contenidoMusica',
                'contenidoGastronomia',
                'contenidoFestividad',
                'contenidoSitiosInteres',
                'contenidoPersonajeDestacado',
                'contenidoCapital',
                'contenidoReferencia',
                'contenidoWebgrafia',
                'contenidoFloraList',
                'contenidoFaunaList'
            ];

            $(function() {
                "use strict";
                ids.forEach(id => {
                    const editor = CKEDITOR.replace(id, {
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
                    // Seguimiento de cambios: el evento `change` del editor marca su sección como «sucia».
                    vigilarEditor(editor);
                });

            });

            //VALIDAR ETNIAS
            $("#formEtnias").validate({
                rules: {
                    nombreEtnia: {
                        required: true
                    }
                },
                messages: {
                    nombreEtnia: {
                        required: "Por favor, ingresa el nombre de la etnia."
                    }
                },
                // Realiza la acción cuando el formulario es válido
                submitHandler: function(form) {
                    guardarEtnia(); // Llama a tu función de guardar
                }
            });

            //VALIDAR FESTIVIDAD
            $("#formFestividad").validate({
                rules: {
                    nombreFestividad: {
                        required: true
                    }
                },
                messages: {
                    nombreFestividad: {
                        required: "Por favor, ingresa el nombre de la festividad."
                    }
                },
                // Realiza la acción cuando el formulario es válido
                submitHandler: function(form) {
                    guardarFestividad(); // Llama a tu función de guardar
                }
            });
            //VALIDAR SITIOS
            $("#formSitios").validate({
                rules: {
                    nombreSitioInteres: {
                        required: true
                    }
                },
                messages: {
                    nombreSitioInteres: {
                        required: "Por favor, ingresa el nombre del sitio de interes."
                    }
                },
                // Realiza la acción cuando el formulario es válido
                submitHandler: function(form) {
                    guardarSitios(); // Llama a tu función de guardar
                }
            });

            //VALIDAR PERSONAJES
            $("#formPersonajes").validate({
                rules: {
                    nombrePersonaje: {
                        required: true
                    }
                },
                messages: {
                    nombrePersonaje: {
                        required: "Por favor, ingresa el nombre del personaje destacado."
                    }
                },
                // Realiza la acción cuando el formulario es válido
                submitHandler: function(form) {
                    guardarPersonajes(); // Llama a tu función de guardar
                }
            });


            // La carga inicial, la búsqueda, los filtros, el orden y la paginación del listado los gestiona EvListado
            // (public/js/ev/admin-listado.js, creado al final de este script); aquí solo queda la paginación de preguntas.
            document.addEventListener('click', async function(event) {
                if (event.target.matches('.pag2 a')) {
                    event.preventDefault();
                    var href = event.target.getAttribute('href');
                    var page = href.split('page=')[1];

                    // Asegurarse de que 'page' sea un número antes de hacer la solicitud
                    if (!isNaN(page)) {
                        await cargarPreguntasDepartamento(page);
                    }
                }
            });

        });


        function validarFormulario(currentForm) {
            currentForm.validate({
                rules: {
                    departamento: {
                        required: true
                    },
                    poblacion: {
                        required: true,
                        digits: true // Asegura que el campo sea numérico
                    },
                    clima: {
                        required: true
                    },
                    contenido: {
                        required: function() {
                            // Valida que el editor CKEditor no esté vacío
                            return CKEDITOR.instances['contenido'].getData().trim() === '';
                        }
                    }
                },
                messages: {
                    departamento: {
                        required: "Por favor, selecciona un departamento."
                    },
                    poblacion: {
                        required: "Por favor, ingresa la población.",
                        digits: "Por favor, ingresa solo números en población."
                    },
                    clima: {
                        required: "Por favor, selecciona un clima."
                    },
                    contenido: {
                        required: "Por favor, ingresa contenido."
                    }
                }
            });

        }

        function openModalEtnia() {
            var modal = new bootstrap.Modal(document.getElementById("modalEtnografia"), {
                backdrop: 'static',
                keyboard: false
            });

            newEtnias();
            modal.show();
        }

        function openModalFauna() {
            var modal = new bootstrap.Modal(document.getElementById("modalFauna"), {
                backdrop: 'static',
                keyboard: false
            });

            newFaunas();
            modal.show();
        }

        function openModalFlora() {
            var modal = new bootstrap.Modal(document.getElementById("modalFlora"), {
                backdrop: 'static',
                keyboard: false
            });

            newFloras();
            modal.show();
        }

        function openModalFestividad() {
            var modal = new bootstrap.Modal(document.getElementById("modalFestividades"), {
                backdrop: 'static',
                keyboard: false
            });

            newFestividadades();
            modal.show();
        }

        function openModalSitio() {
            var modal = new bootstrap.Modal(document.getElementById("modalSitiosInteres"), {
                backdrop: 'static',
                keyboard: false
            });

            newSitios();
            modal.show();
        }

        function openModalPersonaje() {
            var modal = new bootstrap.Modal(document.getElementById("modalPersonajesDestacados"), {
                backdrop: 'static',
                keyboard: false
            });

            newPersonajes();
            modal.show();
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

        /* ==========================================================================================================
         * Guardado EXPLÍCITO del asistente de departamentos
         *
         * Cada paso con formulario propio de contenido (índices 0–10, 14 y 15) tiene un botón «Guardar», un estado
         * («Sin cambios» / «Cambios sin guardar» / «Guardado») y avisos dentro de la página. Los pasos 11–13 (festividades,
         * sitios y personajes) se guardan por sus modales y no entran aquí. Cambiar de paso NO guarda.
         * ========================================================================================================== */

        /**
         * Secciones guardables: índice del paso => formulario, campo oculto con el id de la fila y nombre legible.
         * (El formulario `clima` comparte id con el <select> de la Descripción y `capital` con su <input>, por eso
         * los formularios siempre se buscan por la posición de su <section>, nunca con getElementById.)
         */
        const SECCIONES_GUARDABLES = {
            0: { form: 'descripcion', campoId: 'idDescripcion', nombre: 'Descripción' },
            1: { form: 'historia', campoId: 'idHistoria', nombre: 'Historia' },
            2: { form: 'geografia', campoId: 'idGeografia', nombre: 'Geografía' },
            3: { form: 'hidrografia', campoId: 'idHidrografia', nombre: 'Hidrografía' },
            4: { form: 'clima', campoId: 'idClima', nombre: 'Clima' },
            5: { form: 'demografia', campoId: 'idDemografia', nombre: 'Demografía' },
            6: { form: 'etnografia', campoId: 'idEtnografia', nombre: 'Etnografía' },
            7: { form: 'faunaflora', campoId: 'idFauFlora', nombre: 'Fauna y Flora' },
            8: { form: 'economia', campoId: 'idEconomia', nombre: 'Economía' },
            9: { form: 'cultura', campoId: 'idCultura', nombre: 'Cultura' },
            10: { form: 'gastronomia', campoId: 'idGastronomia', nombre: 'Gastronomía' },
            14: { form: 'capital', campoId: 'idCapital', nombre: 'Capital' },
            15: { form: 'referencia', campoId: 'idReferencia', nombre: 'Referencias' }
        };

        /** Textos del estado de cada sección según su `estado`. */
        const TEXTOS_ESTADO_SECCION = {
            limpio: 'Sin cambios',
            sucio: 'Cambios sin guardar',
            guardando: 'Guardando…',
            guardado: 'Guardado'
        };

        /**
         * Estado por sección: `estado` (limpio | sucio | guardando | guardado), `base` (huella del contenido guardado/cargado,
         * contra la que se compara para saber si hay cambios reales) y `tuvoGuardado`.
         */
        const estadoSecciones = {};

        /** true mientras se carga un registro: los eventos que genera la propia carga (setData de CKEditor, etc.) no cuentan como cambio. */
        let ignorarCambios = true;
        let temporizadorBase = null;
        /** Se incrementa en cada reinicio para descartar el sondeo de «asentamiento» de una carga anterior. */
        let generacionCarga = 0;
        /** Referencias a los elementos de la barra de cada sección. */
        const barrasSeccion = {};
        let temporizadorAvisoOk = {};

        /** Devuelve el elemento <form> de la sección (paso) con ese índice. */
        function formularioDeSeccion(indice) {
            return $(".tab-wizard").find("section").eq(indice).find("form")[0];
        }

        /** Índice del paso al que pertenece un elemento del DOM, o -1 si no está dentro de ninguna sección. */
        function indiceDeSeccionDe(elemento) {
            const seccion = $(elemento).closest(".tab-wizard section");
            return seccion.length ? $(".tab-wizard").find("section").index(seccion) : -1;
        }

        /**
         * Copia el contenido de los CKEditor que están dentro del formulario a sus <textarea> (para FormData y para
         * comparar). CKEditor no lo hace solo hasta que se envía un <form> real.
         */
        function sincronizarEditores(formulario) {
            for (const nombre in CKEDITOR.instances) {
                const editor = CKEDITOR.instances[nombre];
                const textarea = editor.element && editor.element.$;
                if (textarea && formulario.contains(textarea)) {
                    editor.updateElement();
                }
            }
        }

        /**
         * «Huella» del contenido actual de una sección (campos + editores serializados): sirve para detectar cambios reales.
         * Excluye el campo oculto con el id de la fila: lo asigna el servidor al guardar y no es contenido editado por la persona.
         */
        function huellaSeccion(indice) {
            const formulario = formularioDeSeccion(indice);
            sincronizarEditores(formulario);
            const datos = new FormData(formulario);
            datos.delete(SECCIONES_GUARDABLES[indice].campoId);
            return new URLSearchParams(datos).toString();
        }

        /** true si alguna sección tiene cambios sin guardar (o se está guardando todavía). */
        function hayCambiosSinGuardar() {
            return Object.values(estadoSecciones).some(s => s.estado === 'sucio' || s.estado === 'guardando');
        }

        /** Nombres legibles de las secciones con cambios sin guardar. */
        function seccionesSucias() {
            return Object.keys(estadoSecciones)
                .filter(i => estadoSecciones[i].estado === 'sucio' || estadoSecciones[i].estado === 'guardando')
                .map(i => SECCIONES_GUARDABLES[i].nombre);
        }

        /** Pinta en la barra, el paso y el indicador global el estado actual de una sección. */
        function pintarSeccion(indice) {
            const s = estadoSecciones[indice];
            const barra = barrasSeccion[indice];
            if (!s || !barra) {
                return;
            }
            barra.estado.dataset.estado = s.estado;
            barra.estado.textContent = TEXTOS_ESTADO_SECCION[s.estado];
            barra.boton.disabled = s.estado === 'guardando';
            barra.boton.setAttribute('aria-busy', s.estado === 'guardando' ? 'true' : 'false');
            barra.textoBoton.textContent = s.estado === 'guardando' ? 'Guardando…' : 'Guardar';

            // Punto + texto accesible de «pendiente de guardar» en el título del paso (lista de pasos y h6 del contenido).
            const pendiente = s.estado === 'sucio' || s.estado === 'guardando';
            const objetivos = [
                $(".tab-wizard > .steps > ul > li").eq(indice),
                $(".tab-wizard > .content > h6.title").eq(indice)
            ];
            objetivos.forEach(function(objetivo) {
                objetivo.toggleClass('ev-paso-pendiente', pendiente);
                const destino = objetivo.is('li') ? objetivo.children('a') : objetivo;
                destino.children('.ev-sr-solo').remove();
                if (pendiente) {
                    destino.append('<span class="ev-sr-solo"> (pendiente de guardar)</span>');
                }
            });

            actualizarIndicadorGlobal();
        }

        /** Muestra u oculta el indicador «Cambios sin guardar» de la cabecera del formulario. */
        function actualizarIndicadorGlobal() {
            const indicador = document.getElementById('indicadorCambios');
            if (!indicador) {
                return;
            }
            const sucias = seccionesSucias();
            indicador.textContent = sucias.length ? 'Cambios sin guardar' : '';
            indicador.title = sucias.length ? 'Pendiente de guardar: ' + sucias.join(', ') : '';
        }

        /** Oculta los avisos de una sección (el de éxito y el de error). */
        function limpiarAvisosSeccion(indice) {
            const barra = barrasSeccion[indice];
            if (!barra) {
                return;
            }
            clearTimeout(temporizadorAvisoOk[indice]);
            barra.avisoOk.hidden = true;
            barra.avisoOk.textContent = '';
            barra.avisoError.hidden = true;
            barra.avisoError.textContent = '';
        }

        /**
         * Muestra un aviso no bloqueante junto al botón «Guardar» de la sección.
         * El de éxito (role="status") se oculta solo a los 6 s; el de error (role="alert") permanece hasta reintentar.
         *
         * @param {number} indice Paso de la sección.
         * @param {'ok'|'error'} tipo Tipo de aviso.
         * @param {string} texto Mensaje.
         */
        function mostrarAvisoSeccion(indice, tipo, texto) {
            const barra = barrasSeccion[indice];
            if (!barra) {
                return;
            }
            limpiarAvisosSeccion(indice);
            const aviso = tipo === 'ok' ? barra.avisoOk : barra.avisoError;
            aviso.textContent = texto;
            aviso.hidden = false;
            if (tipo === 'ok') {
                temporizadorAvisoOk[indice] = setTimeout(function() {
                    aviso.hidden = true;
                }, 6000);
            }
        }

        /** Recalcula si una sección está sucia comparando su huella con la base (se llama en input/change y en change de CKEditor). */
        function revisarCambiosSeccion(indice) {
            const s = estadoSecciones[indice];
            if (ignorarCambios || !s || s.estado === 'guardando') {
                return;
            }
            const sucia = huellaSeccion(indice) !== s.base;
            const nuevo = sucia ? 'sucio' : (s.tuvoGuardado ? 'guardado' : 'limpio');
            if (nuevo !== s.estado) {
                s.estado = nuevo;
                if (sucia) {
                    // Al editar de nuevo, el «Guardado» anterior ya no aplica.
                    barrasSeccion[indice].avisoOk.hidden = true;
                }
                pintarSeccion(indice);
            }
        }

        /**
         * Suspende el seguimiento de cambios (y marca el formulario como «no listo») mientras se carga un registro, hasta
         * que {@see reiniciarEstadoCambios} termine. Así nada de lo que ocurra durante la carga cuenta como cambio.
         */
        function suspenderSeguimientoCambios() {
            ignorarCambios = true;
            clearTimeout(temporizadorBase);
            generacionCarga++;
            document.getElementById('formulario').dataset.cambiosListo = 'false';
        }

        /** Huella conjunta de todas las secciones guardables (para detectar que el contenido ya dejó de cambiar). */
        function huellaDeTodasLasSecciones() {
            return Object.keys(estadoSecciones).map(huellaSeccion).join('\u0001');
        }

        /**
         * Deja todas las secciones como «Sin cambios» y toma de nuevo la base de comparación, SIN depender de un
         * retardo fijo. CKEditor reescribe (normaliza) el HTML cargado de forma asíncrona, y con contenido enorme
         * (ubicaciones de ~1 MB con imágenes) tarda segundos; una base tomada antes saldría como «cambio» sin que
         * nadie editara. Por eso se sondea cada 300 ms y la base solo se fija cuando TODOS los editores están listos
         * y el contenido de todas las secciones lleva 4 sondeos seguidos sin variar (tope: ~60 s). Mientras tanto los
         * eventos de la propia carga se ignoran y `#formulario[data-cambios-listo]` vale «false».
         */
        function reiniciarEstadoCambios() {
            suspenderSeguimientoCambios();
            const formulario = document.getElementById('formulario');
            Object.keys(estadoSecciones).forEach(function(i) {
                estadoSecciones[i].estado = 'limpio';
                estadoSecciones[i].tuvoGuardado = false;
                limpiarAvisosSeccion(i);
                pintarSeccion(i);
            });

            const generacion = generacionCarga;
            let anterior = null;
            let estables = 0;
            let sondeos = 0;
            const sondear = function() {
                if (generacion !== generacionCarga) {
                    return; // Empezó otra carga: este sondeo ya no vale.
                }
                sondeos++;
                const listos = Object.values(CKEDITOR.instances).every(editor => editor.status === 'ready');
                const actual = listos ? huellaDeTodasLasSecciones() : null;
                estables = (actual !== null && actual === anterior) ? estables + 1 : 0;
                anterior = actual;

                if (estables >= 4 || sondeos >= 200) {
                    // El historial de deshacer arrastra los estados anteriores a la carga (editor vacío, datos del departamento
                    // previo): sin esto, un Ctrl+Z de más vaciaría el editor. Se reinicia con el contenido ya asentado.
                    Object.values(CKEDITOR.instances).forEach(function(editor) {
                        if (editor.status === 'ready') {
                            editor.resetUndo();
                            editor.resetDirty();
                        }
                    });
                    Object.keys(estadoSecciones).forEach(function(i) {
                        estadoSecciones[i].base = huellaSeccion(i);
                    });
                    ignorarCambios = false;
                    formulario.dataset.cambiosListo = 'true';
                    return;
                }
                temporizadorBase = setTimeout(sondear, 300);
            };
            temporizadorBase = setTimeout(sondear, 300);
        }

        /**
         * Habilita o bloquea el salto directo a los pasos 2 en adelante desde la lista de pasos. Se bloquean en un registro
         * nuevo hasta guardar la Descripción; el plugin solo cambia `aria-disabled` al avanzar, así que se mantiene a mano
         * junto con la clase `disabled` (que es la que impide el clic).
         *
         * @param {boolean} habilitar true en edición o tras guardar la Descripción.
         */
        function habilitarPasos(habilitar) {
            $(".tab-wizard > .steps > ul > li").not(":first").each(function() {
                $(this).toggleClass("disabled", !habilitar).attr("aria-disabled", habilitar ? "false" : "true");
            });
        }

        /** Vuelve al paso 0 del asistente (el plugin no implementa setStep): retrocede paso a paso, lo cual nunca se bloquea. */
        function irAlPrimerPaso() {
            const asistente = $(".tab-wizard");
            let guardia = 20;
            while (asistente.steps("getCurrentIndex") > 0 && guardia-- > 0) {
                asistente.steps("previous");
            }
            // Los pasos visitados quedan marcados como «hechos» (✓) y el último con error en rojo: se borran al reiniciar.
            asistente.find("> .steps > ul > li").removeClass("done error");
        }

        /**
         * Construye la barra «Guardar + estado + avisos» de cada sección guardable y engancha el seguimiento de cambios.
         * Se llama una sola vez, justo después de iniciar el asistente.
         */
        function prepararGuardadoExplicito() {
            Object.keys(SECCIONES_GUARDABLES).forEach(function(clave) {
                const indice = Number(clave);
                const seccion = $(".tab-wizard").find("section").get(indice);
                const formulario = formularioDeSeccion(indice);

                const barra = document.createElement('div');
                barra.className = 'ev-barra-guardado';
                barra.innerHTML =
                    '<div class="ev-barra-guardado__fila">' +
                    '<button type="button" class="btn btn-primary ev-guardar-seccion" data-seccion="' + indice + '">' +
                    '<i class="ti-save" aria-hidden="true"></i> <span class="ev-guardar-seccion__texto">Guardar</span></button>' +
                    '<span class="ev-estado-seccion" data-estado="limpio">Sin cambios</span>' +
                    '</div>' +
                    '<div class="ev-aviso-seccion ev-aviso-seccion--ok" role="status" hidden></div>' +
                    '<div class="ev-aviso-seccion ev-aviso-seccion--error" role="alert" hidden></div>';
                seccion.insertBefore(barra, seccion.firstChild);

                barrasSeccion[indice] = {
                    boton: barra.querySelector('.ev-guardar-seccion'),
                    textoBoton: barra.querySelector('.ev-guardar-seccion__texto'),
                    estado: barra.querySelector('.ev-estado-seccion'),
                    avisoOk: barra.querySelector('.ev-aviso-seccion--ok'),
                    avisoError: barra.querySelector('.ev-aviso-seccion--error')
                };
                estadoSecciones[indice] = { estado: 'limpio', base: '', tuvoGuardado: false };

                barrasSeccion[indice].boton.addEventListener('click', function() {
                    guardarFormulario($(formulario));
                });
                // Intro dentro de un campo: guardar la sección en lugar de enviar (y recargar) la página.
                formulario.addEventListener('submit', function(evento) {
                    evento.preventDefault();
                    guardarFormulario($(formulario));
                });
                formulario.addEventListener('input', function() { revisarCambiosSeccion(indice); });
                formulario.addEventListener('change', function() { revisarCambiosSeccion(indice); });
            });

            // Aviso del navegador al cerrar o recargar la pestaña con cambios sin guardar.
            window.addEventListener('beforeunload', function(evento) {
                if (hayCambiosSinGuardar()) {
                    evento.preventDefault();
                    evento.returnValue = '';
                }
            });

            reiniciarEstadoCambios();
        }

        /**
         * Engancha el evento `change` de cada instancia de CKEditor a la sección que la contiene.
         * Los editores de los modales (etnias, fauna…) quedan fuera de las secciones y se ignoran.
         *
         * @param {Object} editor Instancia devuelta por CKEDITOR.replace.
         */
        function vigilarEditor(editor) {
            // Un `change` de CKEditor también salta por su propia normalización del HTML cargado. Solo se acepta si el
            // editor tiene el foco o hubo una interacción reciente (tecla, pegado, arrastre, comando de la barra, diálogo);
            // aun así la sección solo se marca si su contenido difiere de la base (ver revisarCambiosSeccion).
            let ultimaInteraccion = 0;
            const anotar = function() { ultimaInteraccion = Date.now(); };
            ['key', 'paste', 'afterPaste', 'drop', 'afterCommandExec', 'dialogShow', 'dialogHide', 'insertHtml', 'insertText', 'insertElement']
                .forEach(function(evento) { editor.on(evento, anotar); });

            // Además de `change` (el gestor de deshacer de CKEditor lo emite tarde, o no lo emite, con documentos de cientos de KB o
            // cuando el texto entra sin eventos de teclado completos), se escuchan los eventos reales del documento editable. Son de
            // interacción de la persona (CKEditor nunca los genera al hacer setData) y se revisan con un debounce corto.
            let temporizadorRevision = null;
            const revisarPronto = function() {
                anotar();
                clearTimeout(temporizadorRevision);
                temporizadorRevision = setTimeout(function() {
                    const indice = indiceDeSeccionDe(editor.element && editor.element.$);
                    if (indice in SECCIONES_GUARDABLES) {
                        revisarCambiosSeccion(indice);
                    }
                }, 350);
            };
            editor.on('contentDom', function() {
                const editable = editor.editable();
                ['keyup', 'input', 'paste', 'cut', 'drop'].forEach(function(evento) {
                    editable.attachListener(editable, evento, revisarPronto);
                });
                // Red de seguridad: texto que entra sin eventos de teclado/entrada (herramientas de accesibilidad, autocompletado
                // del sistema…). Solo cuenta si el editor tiene el foco, para no confundirlo con una reescritura de CKEditor.
                if (window.MutationObserver && editable.$ && editable.$.nodeType === 1) {
                    new MutationObserver(function() {
                        if (editor.focusManager.hasFocus) {
                            revisarPronto();
                        }
                    }).observe(editable.$, { childList: true, characterData: true, subtree: true });
                }
            });
            editor.on('afterCommandExec', revisarPronto);   // negrita, deshacer/rehacer desde la barra, etc.

            editor.on('change', function() {
                const interactuando = editor.focusManager.hasFocus || (Date.now() - ultimaInteraccion) < 5000;
                if (!interactuando) {
                    return;
                }
                const indice = indiceDeSeccionDe(editor.element && editor.element.$);
                if (indice in SECCIONES_GUARDABLES) {
                    revisarCambiosSeccion(indice);
                }
            });
        }

        /**
         * Guarda UNA sección del asistente en el servidor y muestra el resultado junto al botón.
         *
         * Comprueba `response.ok` y `data.success`; en el paso 0 de un registro nuevo exige además un `idDepartamento`
         * numérico válido y lo conserva (habilitando los demás pasos). Cualquier fallo queda visible (role="alert") y la
         * sección sigue «Cambios sin guardar».
         *
         * @param {jQuery} currentForm Formulario de la sección (dentro de su <section>).
         * @returns {Promise<boolean>} true solo si el servidor confirmó el guardado.
         */
        async function guardarFormulario(currentForm) {
            const formulario = currentForm[0];
            const indice = indiceDeSeccionDe(formulario);
            const config = SECCIONES_GUARDABLES[indice];
            const estado = estadoSecciones[indice];
            if (!config || estado.estado === 'guardando') {
                return false;
            }

            limpiarAvisosSeccion(indice);

            // Validación de campos (solo la Descripción tiene reglas: departamento, población, clima).
            validarFormulario(currentForm);
            if (!currentForm.valid()) {
                mostrarAvisoSeccion(indice, 'error', 'Revisa los campos marcados en rojo antes de guardar.');
                const invalido = formulario.querySelector('.error:not(label)');
                if (invalido) {
                    invalido.focus();
                }
                return false;
            }

            const idDepartamento = document.getElementById("idDepartamento");
            if (indice !== 0 && !idDepartamento.value) {
                mostrarAvisoSeccion(indice, 'error', 'Guarda primero la Descripción del departamento.');
                return false;
            }

            // Todos los editores, como antes (por si algún campo oculto depende de otro); y huella de lo que se envía.
            for (const nombre in CKEDITOR.instances) {
                CKEDITOR.instances[nombre].updateElement();
            }
            const huellaEnviada = huellaSeccion(indice);

            const formData = new FormData(formulario);
            formData.append('form_id', config.form);
            formData.append('idDepartamento', idDepartamento.value);

            estado.estado = 'guardando';
            pintarSeccion(indice);

            try {
                const response = await fetch("{{ route('admin.form.handle') }}", {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    }
                });

                let data = null;
                try {
                    data = await response.json();
                } catch (errorJson) {
                    data = null; // Respuesta no JSON (sesión caducada, error del servidor…).
                }

                if (!response.ok || !data || data.success !== true) {
                    throw new Error((data && (data.error || data.message)) ||
                        'El servidor respondió con el estado ' + response.status + '.');
                }

                if (indice === 0) {
                    // Alta o edición de la Descripción: el servidor debe devolver el id numérico del departamento.
                    const nuevoId = Number(data.idDepartamento);
                    if (!Number.isInteger(nuevoId) || nuevoId <= 0) {
                        throw new Error('El servidor no devolvió un identificador de departamento válido.');
                    }
                    idDepartamento.value = nuevoId;
                    habilitarPasos(true);
                }

                // Guarda el id de la fila creada: así el siguiente «Guardar» actualiza en lugar de insertar otra fila.
                const campoId = formulario.querySelector('input[name="' + config.campoId + '"]');
                const idRegistro = Number(data.idRegistro);
                if (campoId && !campoId.value && Number.isInteger(idRegistro) && idRegistro > 0) {
                    campoId.value = idRegistro;
                }

                // La base pasa a ser lo enviado; si el usuario siguió escribiendo mientras guardaba, sigue sucia.
                estado.base = huellaEnviada;
                estado.tuvoGuardado = true;
                estado.estado = huellaSeccion(indice) === huellaEnviada ? 'guardado' : 'sucio';
                pintarSeccion(indice);
                mostrarAvisoSeccion(indice, 'ok', 'Sección «' + config.nombre + '» guardada correctamente.');
                return true;
            } catch (error) {
                console.error("Error al guardar la sección " + config.form + ":", error);
                estado.estado = 'sucio';
                pintarSeccion(indice);
                // El mensaje viene del servidor: se le asegura el punto final antes de añadir la indicación de reintento.
                const motivo = String(error && error.message ? error.message : 'error de conexión').replace(/[.!?\s]*$/, '');
                mostrarAvisoSeccion(indice, 'error',
                    'No se pudo guardar «' + config.nombre + '»: ' + motivo + '. Tus cambios siguen en pantalla; vuelve a pulsar «Guardar» para reintentar.');
                return false;
            }
        }

        /**
         * «Finalizar» (último paso): avisa si otras secciones tienen cambios sin guardar; si no, guarda Referencias con
         * await y solo si el servidor lo confirma muestra «¡Buen trabajo!», recarga el listado y vuelve a él.
         *
         * @param {number} indiceActual Paso actual (el de Referencias).
         */
        async function finalizarAsistente(indiceActual) {
            const otras = Object.keys(estadoSecciones)
                .filter(i => Number(i) !== indiceActual &&
                    (estadoSecciones[i].estado === 'sucio' || estadoSecciones[i].estado === 'guardando'))
                .map(i => SECCIONES_GUARDABLES[i].nombre);
            if (otras.length) {
                EvAviso.aviso("Hay secciones sin guardar",
                    "Guarda estas secciones antes de finalizar: " + otras.join(', ') + ".",
                    "warning");
                return;
            }

            const guardado = await guardarFormulario($(formularioDeSeccion(indiceActual)));
            if (!guardado) {
                return; // El error queda visible en la sección; no se sale del asistente.
            }

            EvAviso.aviso("¡Buen trabajo!", "La operación fue realizada exitosamente", "success");
            cargarListaDepartamentos(1);
            mostrarListado(true);
        }

        /**
         * Pide confirmación (diálogo propio, EvAviso) para abandonar cambios sin guardar.
         *
         * @param {Function} alConfirmar Se ejecuta solo si el usuario elige «Salir sin guardar».
         */
        function confirmarSalidaConCambios(alConfirmar) {
            EvAviso.confirmar({
                titulo: "Hay cambios sin guardar",
                texto: "Si sales ahora perderás los cambios de: " + seccionesSucias().join(', ') + ".",
                confirmar: "Salir sin guardar",
                cancelar: "Seguir editando"
            }).then(function(isConfirm) {
                if (isConfirm) {
                    alConfirmar();
                }
            });
        }

        /** true si el formulario del asistente está a la vista. */
        function formularioVisible() {
            return document.getElementById("formulario").style.display !== "none";
        }

        function nuevoRegistro() {
            // Si hay un registro abierto con cambios sin guardar, se pregunta antes de reemplazarlo.
            if (formularioVisible() && hayCambiosSinGuardar()) {
                confirmarSalidaConCambios(function() {
                    reiniciarEstadoCambios();
                    nuevoRegistro();
                });
                return;
            }

            let listado = document.getElementById("listado");
            let formulario = document.getElementById("formulario");

            listado.style.display = "none";
            formulario.style.display = "block";

            suspenderSeguimientoCambios();
            habilitarPasos(false);
            irAlPrimerPaso();
            limpiarFormularios();
            cargarDepartamentos();
            reiniciarEstadoCambios();
        }

        /**
         * Vuelve al listado. Con cambios sin guardar pide confirmación («Salir sin guardar» / «Seguir editando»).
         *
         * @param {boolean} [forzar] true para salir sin preguntar (tras finalizar con éxito).
         */
        function mostrarListado(forzar) {
            if (forzar !== true && hayCambiosSinGuardar()) {
                confirmarSalidaConCambios(function() {
                    reiniciarEstadoCambios();
                    mostrarListado(true);
                });
                return;
            }

            let listado = document.getElementById("listado");
            let formulario = document.getElementById("formulario");

            listado.style.display = "block";
            formulario.style.display = "none";
            reiniciarEstadoCambios();
        }

        function cargarDepartamentos() {
            return new Promise((resolve, reject) => {
                let select = document.getElementById("departamento");
                let url = "{{ route('admin.departamentos.list') }}";

                let defaultOption = document.createElement("option");
                defaultOption.value = ""; // Valor en blanco
                defaultOption.text = "Seleccione..."; // Texto que se mostrará
                defaultOption.disabled = true; // Deshabilitar para que no pueda ser seleccionada
                defaultOption.selected = true; // Que aparezca seleccionada por defecto
                select.appendChild(defaultOption);

                fetch(url)
                    .then(response => response.json())
                    .then(data => {
                        data.forEach(departamento => {
                            let option = document.createElement("option");
                            option.value = departamento.id;
                            option.text = departamento.nombre;
                            option.setAttribute('data-capital', departamento.capital);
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


        function mostrarCapital(seletc) {
            let capital = seletc.options[seletc.selectedIndex].getAttribute('data-capital');
            document.getElementById("capital").value = capital;
        }

        function cancelarEtnias() {
            CKEDITOR.instances['contenidoEtnoHistoriaEtnia'].setData('');
            document.getElementById("nombreEtnia").value = ""
            document.getElementById("nombreEtniaAlterno").value = ""
            document.getElementById("etniaLengua").value = ""
        }

        function cancelarFaunas() {
            CKEDITOR.instances['contenidoFaunaList'].setData('')
            document.getElementById('faunaDestacado').checked = false
            document.getElementById("nombreFauna").value = ""
        }

        function cancelarFloras() {
            CKEDITOR.instances['contenidoFloraList'].setData('')
            document.getElementById('floraDestacado').checked = false
            document.getElementById("nombreFlora").value = ""
        }

        function cancelarFestividad() {
            CKEDITOR.instances['contenidoFestividad'].setData('');
            document.getElementById("nombreFestividad").value = ""
            document.getElementById('festDestacada').checked = false;

        }

        function cancelarSitios() {
            CKEDITOR.instances['contenidoSitiosInteres'].setData('');
            document.getElementById("nombreSitioInteres").value = ""
            document.getElementById('sitioDestacado').checked = false;

        }

        function cancelarPersonajes() {
            CKEDITOR.instances['contenidoPersonajeDestacado'].setData('');
            document.getElementById("nombrePersonaje").value = ""
            document.getElementById('personajeDestacado').checked = false;

        }

        function guardarEtnia() {

            if ($("#formEtnias").valid()) {

                for (var instanceName in CKEDITOR.instances) {
                    CKEDITOR.instances[instanceName].updateElement();
                }

                const formEtnias = document.getElementById('formEtnias');
                const formData = new FormData(formEtnias);

                // Agrega un identificador único al formulario
                let idDepartamento = document.getElementById('idDepartamento').value;

                formData.append('idDepartamento', idDepartamento);

                // Define la URL del backend
                const url = "{{ route('admin.form.guardarEtnias') }}";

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
                            EvAviso.aviso("¡Buen trabajo!",
                                "La operación fue realizada exitosamente",
                                "success");
                            document.getElementById('saveEtnia').setAttribute('disabled', 'disabled')
                            document.getElementById('newEtnia').style.display = 'initial';
                            document.getElementById('cancelEtnias').style.display = 'none';

                            buscarLista('etnografia', idDepartamento);
                            document.getElementById("accEtnias").value = "guardar"
                        } else {
                            console.error('Error en el procesamiento:', data.message);
                        }
                    })
                    .catch(error => {
                        console.error("Error al enviar los datos:", error);
                    });
            }
        }

        function guardarFestividad() {
            if ($("#formFestividad").valid()) {
                for (var instanceName in CKEDITOR.instances) {
                    CKEDITOR.instances[instanceName].updateElement();
                }

                const formFestividad = document.getElementById('formFestividad');
                const formData = new FormData(formFestividad);

                // Agrega un identificador único al formulario
                let idDepartamento = document.getElementById('idDepartamento').value;
                formData.append('idDepartamento', idDepartamento);
                document.getElementById('festDestacada').checked ? formData.append('destacada', '1') : formData.append(
                    'destacada', '0');

                // Define la URL del backend
                const url = "{{ route('admin.form.guardarFestividad') }}";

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
                            EvAviso.aviso("¡Buen trabajo!",
                                "La operación fue realizada exitosamente",
                                "success");
                            document.getElementById('saveFestividad').setAttribute('disabled', 'disabled')
                            document.getElementById('newFestividad').style.display = 'initial';
                            document.getElementById('cancelFestividad').style.display = 'none';

                            buscarLista('festividad', idDepartamento);
                            document.getElementById("accFestividad").value = "guardar"
                        } else {
                            console.error('Error en el procesamiento:', data.message);
                        }
                    })
                    .catch(error => {
                        console.error("Error al enviar los datos:", error);
                    });

            }
        }

        function guardarSitios() {
            if ($("#formSitios").valid()) {
                for (var instanceName in CKEDITOR.instances) {
                    CKEDITOR.instances[instanceName].updateElement();
                }

                const formSitios = document.getElementById('formSitios');
                const formData = new FormData(formSitios);

                // Agrega un identificador único al formulario
                let idDepartamento = document.getElementById('idDepartamento').value;
                formData.append('idDepartamento', idDepartamento);
                document.getElementById('sitioDestacado').checked ? formData.append('destacada', '1') : formData.append(
                    'destacada', '0');

                // Define la URL del backend
                const url = "{{ route('admin.form.guardarSitio') }}";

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
                            EvAviso.aviso("¡Buen trabajo!",
                                "La operación fue realizada exitosamente",
                                "success");
                            document.getElementById('saveSitio').setAttribute('disabled', 'disabled')
                            document.getElementById('newSitio').style.display = 'initial';
                            document.getElementById('cancelSitio').style.display = 'none';

                            buscarLista('Sitios', idDepartamento);
                            document.getElementById("accSitios").value = "guardar"
                        } else {
                            console.error('Error en el procesamiento:', data.message);
                        }
                    })
                    .catch(error => {
                        console.error("Error al enviar los datos:", error);
                    });

            }
        }

        function guardarFauna() {
            if ($("#formFauna").valid()) {
                for (var instanceName in CKEDITOR.instances) {
                    CKEDITOR.instances[instanceName].updateElement();
                }

                const formFauna = document.getElementById('formFauna');
                const formData = new FormData(formFauna);

                // Agrega un identificador único al formulario
                let idDepartamento = document.getElementById('idDepartamento').value;
                formData.append('idDepartamento', idDepartamento);
                document.getElementById('faunaDestacado').checked ? formData.append('destacada', '1') : formData.append(
                    'destacada', '0');

                // Define la URL del backend
                const url = "{{ route('admin.form.guardarFauna') }}";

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
                            EvAviso.aviso("¡Buen trabajo!",
                                "La operación fue realizada exitosamente",
                                "success");
                            document.getElementById('saveFauna').setAttribute('disabled', 'disabled')
                            document.getElementById('newFauna').style.display = 'initial';
                            document.getElementById('cancelFauna').style.display = 'none';

                            buscarLista('fauna', idDepartamento);
                            document.getElementById("accFauna").value = "guardar"
                        } else {
                            console.error('Error en el procesamiento:', data.message);
                        }
                    })
                    .catch(error => {
                        console.error("Error al enviar los datos:", error);
                    });

            }
        }

        function guardarFlora() {
            if ($("#formFlora").valid()) {
                for (var instanceName in CKEDITOR.instances) {
                    CKEDITOR.instances[instanceName].updateElement();
                }

                const formFlora = document.getElementById('formFlora');
                const formData = new FormData(formFlora);

                // Agrega un identificador único al formulario
                let idDepartamento = document.getElementById('idDepartamento').value;
                formData.append('idDepartamento', idDepartamento);
                document.getElementById('floraDestacado').checked ? formData.append('destacada', '1') : formData.append(
                    'destacada', '0');

                // Define la URL del backend
                const url = "{{ route('admin.form.guardarFlora') }}";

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
                            EvAviso.aviso("¡Buen trabajo!",
                                "La operación fue realizada exitosamente",
                                "success");
                            document.getElementById('saveFlora').setAttribute('disabled', 'disabled')
                            document.getElementById('newFlora').style.display = 'initial';
                            document.getElementById('cancelFlora').style.display = 'none';

                            buscarLista('flora', idDepartamento);
                            document.getElementById("accFlora").value = "guardar"
                        } else {
                            console.error('Error en el procesamiento:', data.message);
                        }
                    })
                    .catch(error => {
                        console.error("Error al enviar los datos:", error);
                    });

            }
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
                                                <input type="text" value="${evEscapar(pregunta.opcion)}" name="textOpcionesPreg[]" class="form-control">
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

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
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
                                EvAviso.aviso("¡Buen trabajo!",
                                    data.message,
                                    "success");
                                cargarPreguntasDepartamento();
                            } else {
                                EvAviso.aviso("¡Alerta!",
                                    "La operación fue realizada exitosamente",
                                    data.message,
                                    "success");
                            }
                        })
                }
            });
        }

        /**
         * Nombre del registro de la fila cuya acción de «Eliminar» se acaba de activar (clic o teclado). Se usa para pedir
         * que se escriba antes de borrar. Si no se encuentra, la confirmación sigue funcionando sin la escritura.
         */
        function nombreDeLaFilaActiva() {
            var fila = document.activeElement && document.activeElement.closest ? document.activeElement.closest('tr') : null;
            var celda = fila ? fila.querySelector('td') : null;
            return celda ? celda.textContent.trim() : '';
        }

        function eliminarDepartamento(id) {
            const nombre = nombreDeLaFilaActiva();

            EvAviso.confirmar({
                titulo: nombre ? "Eliminar «" + nombre + "»" : "¿Está seguro?",
                texto: "Se eliminará la ficha de este departamento y no se puede deshacer.",
                confirmar: "Sí, eliminar",
                cancelar: "No, cancelar",
                peligro: true,
                escribir: nombre
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.departamento.eliminarDepartamento') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idDepar: id
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("¡Buen trabajo!",
                                    data.message,
                                    "success");
                                cargarListaDepartamentos();
                            } else {
                                EvAviso.aviso("¡Alerta!",
                                    "La operación fue realizada exitosamente",
                                    data.message,
                                    "success");
                            }
                        })
                }
            });
        }

        function guardarPersonajes() {
            if ($("#formPersonajes").valid()) {
                for (var instanceName in CKEDITOR.instances) {
                    CKEDITOR.instances[instanceName].updateElement();
                }

                const formPersonajes = document.getElementById('formPersonajes');
                const formData = new FormData(formPersonajes);

                // Agrega un identificador único al formulario
                let idDepartamento = document.getElementById('idDepartamento').value;
                formData.append('idDepartamento', idDepartamento);
                document.getElementById('personajeDestacado').checked ? formData.append('destacada', '1') : formData.append(
                    'destacada', '0');

                // Define la URL del backend
                const url = "{{ route('admin.form.guardarPersonaje') }}";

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
                            EvAviso.aviso("¡Buen trabajo!",
                                "La operación fue realizada exitosamente",
                                "success");
                            document.getElementById('savePersonaje').setAttribute('disabled', 'disabled')
                            document.getElementById('newPersonaje').style.display = 'initial';
                            document.getElementById('cancelPersonaje').style.display = 'none';

                            buscarLista('personajes', idDepartamento);
                            document.getElementById("accPersonajes").value = "guardar"
                        } else {
                            console.error('Error en el procesamiento:', data.message);
                        }
                    })
                    .catch(error => {
                        console.error("Error al enviar los datos:", error);
                    });
            }
        }

        function newEtnias() {
            cancelarEtnias()

            document.getElementById('saveEtnia').removeAttribute('disabled')
            document.getElementById('newEtnia').style.display = 'none'
            document.getElementById('cancelEtnias').style.display = 'initial'
            document.getElementById("accEtnias").value = "guardar"
        }

        function newFaunas() {
            cancelarFaunas()

            document.getElementById('saveFauna').removeAttribute('disabled')
            document.getElementById('newFauna').style.display = 'none'
            document.getElementById('cancelFauna').style.display = 'initial'
            document.getElementById("accFauna").value = "guardar"
        }

        function newFloras() {
            cancelarFloras()

            document.getElementById('saveFlora').removeAttribute('disabled')
            document.getElementById('newFlora').style.display = 'none'
            document.getElementById('cancelFlora').style.display = 'initial'
            document.getElementById("accFlora").value = "guardar"
        }

        function newFestividadades() {
            cancelarFestividad()

            document.getElementById('saveFestividad').removeAttribute('disabled')
            document.getElementById('newFestividad').style.display = 'none'
            document.getElementById('cancelFestividad').style.display = 'initial'
            document.getElementById("accFestividad").value = "guardar"
        }

        function newSitios() {
            cancelarSitios()

            document.getElementById('saveSitio').removeAttribute('disabled')
            document.getElementById('newSitio').style.display = 'none'
            document.getElementById('cancelSitio').style.display = 'initial'
            document.getElementById("accSitios").value = "guardar"
        }

        function newPersonajes() {
            cancelarPersonajes()

            document.getElementById('savePersonaje').removeAttribute('disabled')
            document.getElementById('newPersonaje').style.display = 'none'
            document.getElementById('cancelPersonaje').style.display = 'initial'
            document.getElementById("accPersonajes").value = "guardar"
        }

        function buscarLista(idform, idDepartamento) {

            let url = "{{ route('admin.registros.list') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idDepartamento: idDepartamento,
                        idform: idform
                    })
                })
                .then(response => response.json())
                .then(data => {

                    if (idform == "etnografia") {
                        let tbody = document.querySelector('#tableEtnias tbody');
                        tbody.innerHTML = ''; // Limpiar la tabla antes de llenarla
                        data.forEach(etnia => {
                            let tr = document.createElement('tr');
                            let tdNombre = document.createElement('td');
                            tdNombre.textContent = etnia.nombre;
                            tr.appendChild(tdNombre);

                            let tdNombreAltero = document.createElement('td');
                            tdNombreAltero.textContent = etnia.nombre_alterno;
                            tr.appendChild(tdNombreAltero);

                            let tdLengua = document.createElement('td');
                            tdLengua.textContent = etnia.lengua;
                            tr.appendChild(tdLengua);

                            let tdAccion = document.createElement('td');
                            tdAccion.classList.add('table-action', 'min-w-100');
                            tdAccion.innerHTML =
                                `<a onclick="editEtnia(${etnia.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="edit-2"></i></a>
                             <a onclick="deleteEtnia(${etnia.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="trash"></i></a>`;
                            tr.appendChild(tdAccion);

                            tbody.appendChild(tr);
                        });
                    } else if (idform == "festividad") {
                        let tbody = document.querySelector('#tableFestividad tbody');
                        tbody.innerHTML = ''; // Limpiar la tabla antes de llenarla
                        data.forEach(festividad => {
                            let tr = document.createElement('tr');
                            let tdNombre = document.createElement('td');
                            tdNombre.textContent = festividad.nombre;
                            tr.appendChild(tdNombre);

                            let tdAccion = document.createElement('td');
                            tdAccion.classList.add('table-action', 'min-w-100');
                            tdAccion.innerHTML =
                                `<a onclick="editFestividad(${festividad.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="edit-2"></i></a>
                             <a onclick="deleteFestividad(${festividad.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="trash"></i></a>`;
                            tr.appendChild(tdAccion);

                            tbody.appendChild(tr);
                        });
                    } else if (idform == "Sitios") {
                        let tbody = document.querySelector('#tableSitios tbody');
                        tbody.innerHTML = ''; // Limpiar la tabla antes de llenarla
                        data.forEach(sitios => {
                            let tr = document.createElement('tr');
                            let tdNombre = document.createElement('td');
                            tdNombre.textContent = sitios.nombre;
                            tr.appendChild(tdNombre);

                            let tdAccion = document.createElement('td');
                            tdAccion.classList.add('table-action', 'min-w-100');
                            tdAccion.innerHTML =
                                `<a onclick="editSitios(${sitios.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="edit-2"></i></a>
                             <a onclick="deleteSitios(${sitios.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="trash"></i></a>`;
                            tr.appendChild(tdAccion);

                            tbody.appendChild(tr);
                        });
                    } else if (idform == "personajes") {
                        let tbody = document.querySelector('#tablePersonajes tbody');
                        tbody.innerHTML = ''; // Limpiar la tabla antes de llenarla
                        data.forEach(personaje => {
                            let tr = document.createElement('tr');
                            let tdNombre = document.createElement('td');
                            tdNombre.textContent = personaje.nombre;
                            tr.appendChild(tdNombre);

                            let tdAccion = document.createElement('td');
                            tdAccion.classList.add('table-action', 'min-w-100');
                            tdAccion.innerHTML =
                                `<a onclick="editPersonaje(${personaje.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="edit-2"></i></a>
                             <a onclick="deletePersonaje(${personaje.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="trash"></i></a>`;
                            tr.appendChild(tdAccion);

                            tbody.appendChild(tr);
                        });
                    } else if (idform == "fauna") {
                        let tbody = document.querySelector('#tableFauna tbody');
                        tbody.innerHTML = ''; // Limpiar la tabla antes de llenarla
                        data.forEach(personaje => {
                            let tr = document.createElement('tr');
                            let tdNombre = document.createElement('td');
                            tdNombre.textContent = personaje.nombre;
                            tr.appendChild(tdNombre);

                            let tdAccion = document.createElement('td');
                            tdAccion.classList.add('table-action', 'min-w-100');
                            tdAccion.innerHTML =
                                `<a onclick="editFauna(${personaje.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="edit-2"></i></a>
                             <a onclick="deleteFauna(${personaje.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="trash"></i></a>`;
                            tr.appendChild(tdAccion);

                            tbody.appendChild(tr);
                        });
                    } else if (idform == "flora") {
                        let tbody = document.querySelector('#tableFlora tbody');
                        tbody.innerHTML = ''; // Limpiar la tabla antes de llenarla
                        data.forEach(personaje => {
                            let tr = document.createElement('tr');
                            let tdNombre = document.createElement('td');
                            tdNombre.textContent = personaje.nombre;
                            tr.appendChild(tdNombre);

                            let tdAccion = document.createElement('td');
                            tdAccion.classList.add('table-action', 'min-w-100');
                            tdAccion.innerHTML =
                                `<a onclick="editFlora(${personaje.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="edit-2"></i></a>
                             <a onclick="deleteFlora(${personaje.id});" style="cursor: pointer;" class="text-fade hover-primary"><i class="align-middle" data-feather="trash"></i></a>`;
                            tr.appendChild(tdAccion);

                            tbody.appendChild(tr);
                        });
                    }
                    // Recargar los íconos de feather
                    feather.replace();
                })
                .catch(error => console.error('Error:', error));

        }

        function editEtnia(idEtnia) {
            document.getElementById("idEtnia").value = idEtnia

            var modal = new bootstrap.Modal(document.getElementById("modalEtnografia"), {
                backdrop: 'static',
                keyboard: false
            });

            modal.show();

            document.getElementById("accEtnias").value = "editar"
            document.getElementById('saveEtnia').removeAttribute('disabled')
            document.getElementById('newEtnia').style.display = 'none'
            document.getElementById('cancelEtnias').style.display = 'initial'

            let url = "{{ route('admin.etnias.buscaEtnia') }}";
            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idEtnia: idEtnia
                    })
                })
                .then(response => response.json())
                .then(data => {
                    CKEDITOR.instances['contenidoEtnoHistoriaEtnia'].setData(data.contenido);
                    document.getElementById("nombreEtnia").value = data.nombre
                    document.getElementById("nombreEtniaAlterno").value = data.nombre_alterno
                    document.getElementById("etniaLengua").value = data.lengua
                })
                .catch(error => console.error('Error:', error));
        }

        function editFestividad(idFesti) {
            document.getElementById("idFestividad").value = idFesti

            var modal = new bootstrap.Modal(document.getElementById("modalFestividades"), {
                backdrop: 'static',
                keyboard: false
            });

            modal.show();

            document.getElementById("accFestividad").value = "editar"
            document.getElementById('saveFestividad').removeAttribute('disabled')
            document.getElementById('newFestividad').style.display = 'none'
            document.getElementById('cancelFestividad').style.display = 'initial'

            let url = "{{ route('admin.festividad.buscaFesti') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idFesti: idFesti
                    })
                })
                .then(response => response.json())
                .then(data => {
                    CKEDITOR.instances['contenidoFestividad'].setData(data.contenido);
                    document.getElementById("nombreFestividad").value = data.nombre
                    if (data.destacada == 1) {
                        document.getElementById('festDestacada').checked = true;
                    } else {
                        document.getElementById('festDestacada').checked = false;
                    }
                })
                .catch(error => console.error('Error:', error));

        }

        function editSitios(idSitio) {
            document.getElementById("idSitios").value = idSitio

            var modal = new bootstrap.Modal(document.getElementById("modalSitiosInteres"), {
                backdrop: 'static',
                keyboard: false
            });

            modal.show();

            document.getElementById("accSitios").value = "editar"
            document.getElementById('saveSitio').removeAttribute('disabled')
            document.getElementById('newSitio').style.display = 'none'
            document.getElementById('cancelSitio').style.display = 'initial'

            let url = "{{ route('admin.sitios.buscaSitios') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idSitio: idSitio
                    })
                })
                .then(response => response.json())
                .then(data => {
                    CKEDITOR.instances['contenidoSitiosInteres'].setData(data.contenido);
                    document.getElementById("nombreSitioInteres").value = data.nombre
                    if (data.destacada == 1) {
                        document.getElementById('sitioDestacado').checked = true;
                    } else {
                        document.getElementById('sitioDestacado').checked = false;
                    }
                })
                .catch(error => console.error('Error:', error));

        }

        function editFauna(idFauna) {
            document.getElementById("idFauna").value = idFauna

            var modal = new bootstrap.Modal(document.getElementById("modalFauna"), {
                backdrop: 'static',
                keyboard: false
            });

            modal.show();

            document.getElementById("accFauna").value = "editar"
            document.getElementById('saveFauna').removeAttribute('disabled')
            document.getElementById('newFauna').style.display = 'none'
            document.getElementById('cancelFauna').style.display = 'initial'

            let url = "{{ route('admin.fauna.buscaFauna') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idFauna: idFauna
                    })
                })
                .then(response => response.json())
                .then(data => {
                    CKEDITOR.instances['contenidoFaunaList'].setData(data.contenido);
                    document.getElementById("nombreFauna").value = data.nombre
                    if (data.destacada == 1) {
                        document.getElementById('faunaDestacado').checked = true;
                    } else {
                        document.getElementById('faunaDestacado').checked = false;
                    }
                })
                .catch(error => console.error('Error:', error));

        }

        function editFlora(idFlora) {
            document.getElementById("idFlora").value = idFlora

            var modal = new bootstrap.Modal(document.getElementById("modalFlora"), {
                backdrop: 'static',
                keyboard: false
            });

            modal.show();

            document.getElementById("accFlora").value = "editar"
            document.getElementById('saveFlora').removeAttribute('disabled')
            document.getElementById('newFlora').style.display = 'none'
            document.getElementById('cancelFlora').style.display = 'initial'

            let url = "{{ route('admin.flora.buscaFlora') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idFlora: idFlora
                    })
                })
                .then(response => response.json())
                .then(data => {
                    CKEDITOR.instances['contenidoFloraList'].setData(data.contenido);
                    document.getElementById("nombreFlora").value = data.nombre
                    if (data.destacada == 1) {
                        document.getElementById('floraDestacado').checked = true;
                    } else {
                        document.getElementById('floraDestacado').checked = false;
                    }
                })
                .catch(error => console.error('Error:', error));

        }

        function editPersonaje(idPersonaje) {
            document.getElementById("idPersonajes").value = idPersonaje

            var modal = new bootstrap.Modal(document.getElementById("modalPersonajesDestacados"), {
                backdrop: 'static',
                keyboard: false
            });

            modal.show();

            document.getElementById("accPersonajes").value = "editar"
            document.getElementById('savePersonaje').removeAttribute('disabled')
            document.getElementById('newPersonaje').style.display = 'none'
            document.getElementById('cancelPersonaje').style.display = 'initial'

            let url = "{{ route('admin.personajes.buscaPersonaje') }}";

            fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute('content')
                    },
                    body: JSON.stringify({
                        idPersonaje: idPersonaje
                    })
                })
                .then(response => response.json())
                .then(data => {
                    CKEDITOR.instances['contenidoPersonajeDestacado'].setData(data.contenido);
                    document.getElementById("nombrePersonaje").value = data.nombre
                    if (data.destacada == 1) {
                        document.getElementById('personajeDestacado').checked = true;
                    } else {
                        document.getElementById('personajeDestacado').checked = false;
                    }
                })
                .catch(error => console.error('Error:', error));

        }

        function deleteEtnia(idEtnia) {
            let idDepartamento = document.getElementById("idDepartamento").value;

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.etnias.eliminarEtnia') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idEtnia: idEtnia
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("Eliminar!", "El registro ha sido eliminado.", "success");
                                buscarLista('etnografia', idDepartamento);
                            }
                        })
                        .catch(error => console.error('Error:', error));
                }
            });
        }

        function deleteFestividad(idFesti) {
            let idDepartamento = document.getElementById("idDepartamento").value;

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.festividad.eliminarFestividad') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idFesti: idFesti
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("Eliminar!", data.message, "success");
                                buscarLista('festividad', idDepartamento);
                            } else {
                                EvAviso.aviso("Error!", data.message, "error");
                            }
                        })
                        .catch(error => console.error('Error:', error));
                }
            });
        }

        function deleteSitios(idSitio) {
            let idDepartamento = document.getElementById("idDepartamento").value;

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.sitio.eliminarSitio') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idSitio: idSitio
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("Eliminar!", "El registro ha sido eliminado.", "success");
                                buscarLista('Sitios', idDepartamento);
                            }
                        })
                        .catch(error => console.error('Error:', error));
                }
            });
        }

        function deleteFauna(idFauna) {
            let idDepartamento = document.getElementById("idDepartamento").value;

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.fauna.eliminarFauna') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idFauna: idFauna
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("Eliminar!", "El registro ha sido eliminado.", "success");
                                buscarLista('fauna', idDepartamento);
                            }
                        })
                        .catch(error => console.error('Error:', error));
                }
            });
        }

        function deleteFlora(idFlora) {
            let idDepartamento = document.getElementById("idDepartamento").value;

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.flora.eliminarFlora') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idFlora: idFlora
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("Eliminar!", "El registro ha sido eliminado.", "success");
                                buscarLista('flora', idDepartamento);
                            }
                        })
                        .catch(error => console.error('Error:', error));
                }
            });
        }

        function deletePersonaje(idPersonaje) {
            let idDepartamento = document.getElementById("idDepartamento").value;

            EvAviso.confirmar({
                titulo: "¿Está seguro?",
                texto: "No podrás recuperar este registro!",
                confirmar: "Si, eliminar!",
                cancelar: "No, cancelar!",
                peligro: true
            }).then(function(isConfirm) {
                if (isConfirm) {
                    let url = "{{ route('admin.personajes.eliminarPersonaje') }}";
                    fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                    'content')
                            },
                            body: JSON.stringify({
                                idPersonaje: idPersonaje
                            })
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                EvAviso.aviso("Eliminar!", "El registro ha sido eliminado.", "success");
                                buscarLista('personajes', idDepartamento);
                            }
                        })
                        .catch(error => console.error('Error:', error));
                }
            });
        }

        /**
         * Listado de departamentos: búsqueda, filtros (estado y región), orden, paginación y contador los gestiona
         * EvListado (public/js/ev/admin-listado.js). Al crearse ya pide la primera página.
         */
        const listadoDepartamentos = EvListado.crear({
            url: "{{ route('admin.departametos.listaDepartamentos') }}",
            claveFilas: 'departamentos'
        });

        /**
         * Recarga el listado de departamentos conservando búsqueda, filtros y orden (sin argumentos) o pidiendo la
         * página / búsqueda indicada. Firma heredada: la usan finalizarAsistente() y eliminarDepartamento().
         */
        function cargarListaDepartamentos(page, searchTerm) {
            return listadoDepartamentos.cargar(page, searchTerm);
        }

        async function editarDepartamento(idDepartamento) {
            // Si ya hay un registro abierto con cambios sin guardar, se pregunta antes de abrir otro.
            if (formularioVisible() && hayCambiosSinGuardar()) {
                confirmarSalidaConCambios(function() {
                    reiniciarEstadoCambios();
                    editarDepartamento(idDepartamento);
                });
                return;
            }

            // Parte siempre de un formulario vacío en el paso 0: si no, las secciones que este departamento aún no tiene
            // conservarían el contenido y los ids ocultos del departamento anterior y «Guardar» los sobrescribiría.
            suspenderSeguimientoCambios();
            irAlPrimerPaso();
            limpiarFormularios();
            document.getElementById("idDepartamento").value = idDepartamento;
            let listado = document.getElementById("listado");
            let formulario = document.getElementById("formulario");
            listado.style.display = "none";
            formulario.style.display = "block";

            loader.style.display = 'block';
            loadNow(1);

            habilitarPasos(true);

            try {
                // Espera a que cargarDepartamentos complete su ejecución
                await cargarDepartamentos();

                let url = "{{ route('admin.departamento.buscaDepartamentos') }}";

                fetch(url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').getAttribute(
                                'content')
                        },
                        body: JSON.stringify({
                            idDepartamento: idDepartamento
                        })
                    })
                    .then(response => response.json())
                    .then(data => {

                        // Carga la descripción
                        console.log(data.descripcion.id);
                        document.getElementById("idDescripcion").value = data.descripcion.id;
                        $('#departamento').val(data.descripcion.departamento)
                            .trigger('change.select2')
                            .trigger('change');
                        document.getElementById("poblacion").value = data.descripcion.poblacion;
                        document.getElementById("temperatura").value = data.descripcion.temperatura;
                        document.getElementById("clima").value = data.descripcion.clima;
                        document.getElementById("extension").value = data.descripcion.extension;
                        CKEDITOR.instances['contenido'].setData(data.descripcion.contenido);
                        CKEDITOR.instances['contenidoGeografia'].setData(data.descripcion.geografia);
                        CKEDITOR.instances['contenidoActividadEconomica'].setData(data.descripcion
                            .actividad_economica);
                        CKEDITOR.instances['contenidoBandera'].setData(data.descripcion.bandera);
                        CKEDITOR.instances['contenidoEscudo'].setData(data.descripcion.escudo);

                        // Cargar historia
                        if (data.historia) {
                            document.getElementById("idHistoria").value = data.historia.id;
                            CKEDITOR.instances['contenidoHistoria'].setData(data.historia.historia);
                        }
                        //carga geografia
                        if (data.geografia) {
                            document.getElementById("idGeografia").value = data.geografia.id;
                            CKEDITOR.instances['contenidoUbicacion'].setData(data.geografia.ubicacion);
                            // Coordenadas, límites y relieve no se ven (campos ocultos) pero SÍ se guardan con la sección:
                            // hay que cargarlos o «Guardar» los sobrescribiría con vacío.
                            CKEDITOR.instances['contenidoCoordenadas'].setData(data.geografia.coordenadas || '');
                            CKEDITOR.instances['contenidoLimites'].setData(data.geografia.limites || '');
                            CKEDITOR.instances['contenidoRelieve'].setData(data.geografia.relieve || '');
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
                            CKEDITOR.instances['contenidoPoblacion'].setData(data.demografia.poblacion);
                            CKEDITOR.instances['contenidoDensidad'].setData(data.demografia.densidad);
                            CKEDITOR.instances['contenidoSubregiones'].setData(data.demografia.subregiones);
                        }
                        //cargar etnografia
                        if (data.etnografia) {
                            document.getElementById("idEtnografia").value = data.etnografia.id;
                            CKEDITOR.instances['contenidoEtnoHistoria'].setData(data.etnografia.contenido);
                        }
                        buscarLista('etnografia', idDepartamento);

                        //cargar flora y fauna
                        if (data.faunaFlora) {
                            document.getElementById("idFauFlora").value = data.faunaFlora.id;
                            CKEDITOR.instances['contenidoFauna'].setData(data.faunaFlora.fauna);
                            CKEDITOR.instances['contenidoFlora'].setData(data.faunaFlora.flora);
                        }
                        buscarLista('fauna', idDepartamento);
                        buscarLista('flora', idDepartamento);
                        //cargar economia
                        if (data.economia) {
                            document.getElementById("idEconomia").value = data.economia.id;
                            CKEDITOR.instances['contenidoEconomia'].setData(data.economia.economia);
                        }
                        //cargar cultura
                        if (data.cultura) {
                            document.getElementById("idCultura").value = data.cultura.id;
                            CKEDITOR.instances['contenidoCultura'].setData(data.cultura.descripcion);
                            CKEDITOR.instances['contenidoArte'].setData(data.cultura.arte);
                            CKEDITOR.instances['contenidoDanza'].setData(data.cultura.danza);
                            CKEDITOR.instances['contenidoMusica'].setData(data.cultura.musica);
                        }
                        //cargar gastronomia
                        if (data.gastronomia) {
                            document.getElementById("idGastronomia").value = data.gastronomia.id;
                            CKEDITOR.instances['contenidoGastronomia'].setData(data.gastronomia.gastronomia);
                        }
                        //cargar festividades
                        buscarLista('festividad', idDepartamento);

                        //cargar Sitios de interes
                        buscarLista('Sitios', idDepartamento);

                        //cargar personajes destacados
                        buscarLista('personajes', idDepartamento);

                        //cargar capital
                        if (data.capital) {
                            document.getElementById("idCapital").value = data.capital.id;
                            CKEDITOR.instances['contenidoCapital'].setData(data.capital.capital);
                        }
                        //cargar referencia
                        if (data.referencia) {
                            document.getElementById("idReferencia").value = data.referencia.id;
                            CKEDITOR.instances['contenidoReferencia'].setData(data.referencia.referencia);
                            CKEDITOR.instances['contenidoWebgrafia'].setData(data.referencia.webgrafia);
                        }
                        loadNow(0);
                        // La carga inicial no cuenta como cambio: todo queda «Sin cambios».
                        reiniciarEstadoCambios();
                    })
                    .catch(error => console.error('Error:', error));
            } catch (error) {
                console.error('Error al cargar los departamentos:', error);
            }
        }

        function limpiarFormularios() {
            // Sin id de departamento no hay registro abierto (nuevo): el asistente no deja pasar del paso 0 hasta guardar.
            document.getElementById("idDepartamento").value = ''
            //limpiar Descripcion
            const descripcion = document.getElementById('descripcion')
            descripcion.reset()
            document.getElementById("idDescripcion").value = ''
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
            //limpiar etnografia
            document.getElementById("idEtnografia").value = ''
            const tEtnias = document.querySelector('#tableEtnias tbody')
            tEtnias.innerHTML = '';
            //limpiar fauna y flora
            document.getElementById("idFauFlora").value = ''
            const tFauna = document.querySelector('#tableFauna tbody')
            tFauna.innerHTML = ''
            const tFlora = document.querySelector('#tableFlora tbody')
            tFlora.innerHTML = ''
            //limpiar economia
            document.getElementById("idEconomia").value = ''
            //limpiar cultura
            document.getElementById("idCultura").value = ''
            //limpiar gastronomia
            document.getElementById("idGastronomia").value = ''
            //limpiar festividades
            const tFestividad = document.querySelector('#tableFestividad tbody')
            tFestividad.innerHTML = ''
            //limpiar sitios de interes
            const tSitios = document.querySelector('#tableSitios tbody')
            tSitios.innerHTML = ''
            //limpiar personajes destacados
            const tPersoanajes = document.querySelector('#tablePersonajes tbody')
            tPersoanajes.innerHTML = ''
            //limpiar capital 
            document.getElementById("idCapital").value = ''
            //limpiar referencia 
            document.getElementById("idReferencia").value = ''

            // Limpia los editores CKEditor
            for (let instance in CKEDITOR.instances) {
                CKEDITOR.instances[instance].setData(''); // Establece el contenido vacío
            }
        }

        async function pregDepartamento(idDepartamento) {
            document.getElementById("idDepartamento").value = idDepartamento;
            let listado = document.getElementById("listado");
            let preguntas = document.getElementById("listadoPreguntas");
            listado.style.display = "none";
            preguntas.style.display = "block";
            await cargarPreguntasDepartamento();
        }

        async function cargarPreguntasDepartamento(page) {
            let url = "{{ route('admin.departametos.VisualizacionPreguntasDepartamento') }}"; // Definir la URL
            let idDepartamento = document.getElementById("idDepartamento").value
            loader = document.getElementById('loader');
            loadNow(1);
            document.getElementById('regPreguntas').innerHTML = ''

            var data = {
                page: page,
                id: idDepartamento,
                origen: 'departamentos'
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

        function guardarPregunta() {

            const tipPreg = document.getElementById("tipoPreg");

            if (tipPreg.value == 'multiple') {
                let pregunta = document.getElementById('contPregunta').value.trim();
                if (!pregunta) {
                    EvAviso.aviso("¡Alerta!",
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
                    EvAviso.aviso("¡Alerta!",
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
                    EvAviso.aviso("¡Alerta!",
                        "Por favor, seleccione una opción como correcta.",
                        "warning");
                    return;
                }
            } else if (tipPreg.value == 'verfal') {

                let pregunta = document.getElementById('preguntaVerfal').value.trim();
                if (!pregunta) {
                    EvAviso.aviso("¡Alerta!",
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
                    EvAviso.aviso("¡Alerta!",
                        "Por favor, seleccione si es verdadera o falsa.",
                        "warning");
                    return;
                }

            } else {
                EvAviso.aviso("¡Alerta!",
                    "Por favor, seleccione uyn tipo de pregunta.",
                    "warning");
                return;
            }


            const formSitios = document.getElementById('formPregunta');
            const formData = new FormData(formSitios);

            // Agrega un identificador único al formulario
            let idDepartamento = document.getElementById('idDepartamento').value;
            formData.append('idDepartamento', idDepartamento);
            formData.append('origenPregun','departamentos');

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
                        EvAviso.aviso("¡Buen trabajo!",
                            "La operación fue realizada exitosamente",
                            "success");
                        document.getElementById('savePregunta').setAttribute('disabled', 'disabled')
                        document.getElementById('newPregunta').style.display = 'initial';
                        document.getElementById('cancelPregunta').style.display = 'none';


                        document.getElementById("accPregunta").value = "guardar"
                        cargarPreguntasDepartamento();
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
