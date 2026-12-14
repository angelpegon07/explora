@extends('admin.plantilla.principal')
@section('title', 'Tablero Inicial')
@section('Contenido')
    {{-- Los estilos de la cabecera de seccion, el esqueleto de carga y el aviso de seccion vacia (.seccion-icono,
         .seccion-cabecera, .esqueleto-tarjeta, .seccion-vacia) viven ahora en public/css/ev/piel-admin.css (seccion 9). --}}

    <div class="content-header">
        <div class="d-flex align-items-center">
            <div class="me-auto">
                <h4 class="page-title">Inicio</h4>
                <div class="d-inline-block align-items-center">
                    <nav aria-label="Ruta de navegación">
                        <ol class="breadcrumb">
                            <li class="breadcrumb-item"><a href="{{ route('admin.administracion') }}" aria-label="Inicio"><i class="mdi mdi-home-outline"></i></a></li>
                            <li class="breadcrumb-item active" aria-current="page">Inicio</li>
                        </ol>
                    </nav>
                </div>
            </div>
        </div>
    </div>
    <section class="content">
        {{-- ============ Inicio orientado a tareas (Fase 7) ============ --}}
        <div class="ev-inicio-pagina">
        <div class="ev-inicio" id="inicioTareas">
            <h2 class="ev-inicio__titulo">{{ $esDocente ? 'Tu trabajo con las preguntas' : 'Qué necesita atención' }}</h2>
            @if ($resumen === null)
                <p class="ev-inicio__aviso" role="status">No se pudo calcular el resumen en este momento. Los accesos de abajo siguen funcionando.</p>
            @else
                <ul class="ev-resumen" aria-label="Resumen del contenido">
                    <li class="ev-resumen__dato {{ $resumen['sin_preguntas'] > 0 ? 'ev-resumen__dato--aviso' : 'ev-resumen__dato--ok' }}">
                        <svg class="ev-resumen__icono" aria-hidden="true" focusable="false"><use href="{{ $resumen['sin_preguntas'] > 0 ? '#i-info' : '#i-check-circle' }}"/></svg>
                        <span class="ev-resumen__cifra">{{ $resumen['sin_preguntas'] }}</span>
                        <span class="ev-resumen__texto">de {{ $resumen['departamentos'] }} departamentos sin preguntas</span>
                    </li>
                    <li class="ev-resumen__dato {{ $resumen['regiones_sin_preguntas'] > 0 ? 'ev-resumen__dato--aviso' : 'ev-resumen__dato--ok' }}">
                        <svg class="ev-resumen__icono" aria-hidden="true" focusable="false"><use href="{{ $resumen['regiones_sin_preguntas'] > 0 ? '#i-info' : '#i-check-circle' }}"/></svg>
                        <span class="ev-resumen__cifra">{{ $resumen['regiones_sin_preguntas'] }}</span>
                        <span class="ev-resumen__texto">de {{ $resumen['regiones'] }} regiones sin preguntas</span>
                    </li>
                    @unless ($esDocente)
                        <li class="ev-resumen__dato {{ $resumen['incompletos'] > 0 ? 'ev-resumen__dato--aviso' : 'ev-resumen__dato--ok' }}">
                        <svg class="ev-resumen__icono" aria-hidden="true" focusable="false"><use href="{{ $resumen['incompletos'] > 0 ? '#i-info' : '#i-check-circle' }}"/></svg>
                        <span class="ev-resumen__cifra">{{ $resumen['incompletos'] }}</span>
                        <span class="ev-resumen__texto">departamentos con registro incompleto</span>
                    </li>
                        <li class="ev-resumen__dato {{ $resumen['sin_descripcion'] > 0 ? 'ev-resumen__dato--aviso' : 'ev-resumen__dato--ok' }}">
                        <svg class="ev-resumen__icono" aria-hidden="true" focusable="false"><use href="{{ $resumen['sin_descripcion'] > 0 ? '#i-info' : '#i-check-circle' }}"/></svg>
                        <span class="ev-resumen__cifra">{{ $resumen['sin_descripcion'] }}</span>
                        <span class="ev-resumen__texto">departamentos sin descripción</span>
                    </li>
                    @endunless
                    <li class="ev-resumen__dato">
                        <span class="ev-resumen__cifra">{{ $resumen['preguntas'] }}</span>
                        <span class="ev-resumen__texto">preguntas en total</span>
                    </li>
                </ul>

                @if ($resumen['pendientes'] === [])
                    <p class="ev-inicio__aviso ev-inicio__aviso--ok" role="status">No hay departamentos pendientes: todo está completo.</p>
                @else
                    <h3 class="ev-inicio__subtitulo">Departamentos por revisar</h3>
                    <ul class="ev-pendientes">
                        @foreach ($resumen['pendientes'] as $p)
                            <li class="ev-pendientes__fila">
                                <a class="ev-pendientes__nombre" href="{{ route('admin.departamentos.gestionar', ['q' => $p['nombre']]) }}">{{ $p['nombre'] }}</a>
                                <span class="ev-pendientes__motivos">{{ implode(' · ', $p['motivos']) }}</span>
                            </li>
                        @endforeach
                    </ul>
                @endif
            @endif

            <h3 class="ev-inicio__subtitulo">Accesos rápidos</h3>
            <ul class="ev-accesos">
                <li><a class="ev-acceso" href="{{ route('admin.departamentos.gestionar') }}"><i data-feather="map-pin" aria-hidden="true"></i><span class="ev-acceso__texto"><strong>Departamentos</strong><small>Contenido, preguntas y estado de cada uno</small></span></a></li>
                <li><a class="ev-acceso" href="{{ route('admin.regiones.gestionar') }}"><i data-feather="map" aria-hidden="true"></i><span class="ev-acceso__texto"><strong>Regiones</strong><small>Agrupa departamentos y sus preguntas</small></span></a></li>
                @if ($puedeGestionarUsuarios)
                <li><a class="ev-acceso" href="{{ route('admin.usuarios.index') }}"><i data-feather="users" aria-hidden="true"></i><span class="ev-acceso__texto"><strong>Usuarios</strong><small>Consulta de cuentas de pedigital</small></span></a></li>
                @endif
                @if ($resumen !== null && $resumen['incompletos'] > 0 && ! $esDocente)
                <li><a class="ev-acceso" href="{{ route('admin.departamentos.gestionar', ['estado' => 'INCOMPLETO']) }}"><i data-feather="alert-circle" aria-hidden="true"></i><span class="ev-acceso__texto"><strong>Ver incompletos</strong><small>Departamentos con registro por terminar</small></span></a></li>
                @endif
                <li><a class="ev-acceso" href="{{ url('/explora') }}"><i data-feather="external-link" aria-hidden="true"></i><span class="ev-acceso__texto"><strong>Ver la portada</strong><small>Cómo lo ve el estudiante</small></span></a></li>
            </ul>
        </div>

        {{-- Las tarjetas públicas pasan a una vista secundaria, plegada por omisión. --}}
        <button type="button" class="ev-plegable" id="botonVistaPublica" aria-expanded="false" aria-controls="vistaPublica">
            <i data-feather="eye" aria-hidden="true"></i>
            <span>Vista previa pública de departamentos y regiones</span>
        </button>
        </div>
        <div id="vistaPublica" hidden>
        <div class="row" id="listDepartamentos">
            <div class="col-xl-9 col-12">
                <div class="card bg-primary-light seccion-cabecera">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap">
                        <div class="d-flex align-items-center">
                            <span class="seccion-icono bg-primary-light text-primary me-15">
                                <i data-feather="map" class="fs-20"></i>
                            </span>
                            <div>
                                <h4 class="card-title mb-0">Departamentos</h4>
                                <small class="text-fade" id="subtituloDepartamentos">Explora la información de cada departamento</small>
                            </div>
                        </div>
                        <span class="badge badge-primary-light fs-14" id="contadorDepartamentos" aria-live="polite">—</span>
                    </div>
                </div>
                <div class="row" style="margin: 15px;" id="regDepartamentos">

                </div>
                <div id="pagination-links" class="text-center ml-1 mt-2">

                </div>
            </div>
            <div class="col-xl-3 col-12">
                <div class="card bg-primary-light seccion-cabecera">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap">
                        <div class="d-flex align-items-center">
                            <span class="seccion-icono bg-primary-light text-primary me-15">
                                <i data-feather="compass" class="fs-20"></i>
                            </span>
                            <h4 class="card-title mb-0">Regiones</h4>
                        </div>
                        <span class="badge badge-primary-light fs-14" id="contadorRegiones" aria-live="polite">—</span>
                    </div>
                </div>
                <div class="box">
                    <div class="box-body" id="regRegiones">

                    </div>
                </div>
            </div>
        </div>
        <div class="row" style="display: none;" id="mostrarInformacion">
            <div class="card bg-primary-light">
                <div class="card-header">
                    <h4 class="card-title" id="nombreDepartamento">Departamento de Casanares</h4>
                    <a onclick="mostarDepartamentos();" class="btn btn-primary"><i class="fa fa-mail-reply-all me-10"></i>
                        Atras</a>
                </div>
            </div>
            <div class="row" id="detDepartamento">
                <div class="col-xl-3 col-lg-4 col-12">
                    <div class="box">
                        <div class="box-body">
                            <ul class="nav nav-pills file-nav d-block">
                                <li class="nav-item">
                                    <a class="nav-link active rounded nav-linkMenu" style="cursor: pointer;"
                                        id="liDescripcion" onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-fw fa-list-alt"></i>
                                        <span class="fs-18 mt-2">Descripción</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liHistoria"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa fa-hourglass-start"></i>
                                        <span class="fs-18 mt-2">Historia</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liGeografia"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-globe"></i>
                                        <span class="fs-18 mt-2">Geografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liHidrografia"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-tint"></i>
                                        <span class="fs-18 mt-2">Hidrografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liClima"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-thermometer-half"></i>
                                        <span class="fs-18 mt-2">Clima</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liDemografia"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-group"></i>
                                        <span class="fs-18 mt-2">Demografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liEtnografia"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-gg"></i>
                                        <span class="fs-18 mt-2">Etnografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liFaunaFlora"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-leaf"></i>
                                        <span class="fs-18 mt-2">Fauna y flora</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liEconomia"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-dollar"></i>
                                        <span class="fs-18 mt-2">Economía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liCultura"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-pied-piper-alt"></i>
                                        <span class="fs-18 mt-2">Cultura</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liGastronomia"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-cutlery"></i>
                                        <span class="fs-18 mt-2">Gastronomia</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liFestividades"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-music"></i>
                                        <span class="fs-18 mt-2">Festividades</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;"
                                        id="liSitiosInteres" onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-thumb-tack"></i>
                                        <span class="fs-18 mt-2">Sitios de interés</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liPersonajes"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-user-circle-o"></i>
                                        <span class="fs-18 mt-2">Personajes</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenu" style="cursor: pointer;" id="liCapital"
                                        onclick="habilitarVista(this);">
                                        <i class="fs-18 me-10 fa fa-map-signs"></i>
                                        <span class="fs-18 mt-2">Capital</span>
                                    </a>
                                </li>
                            </ul>

                        </div>
                    </div>
                </div>
                <div class="col-xl-9 col-lg-8 col-12">

                    <div class="card vista" id="Descripcion">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Descripción</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div class="text-start mt-3">
                                <div id="contenidoDepartameto"></div>
                                <p class="text-muted mb-2 "><strong class="text-dark">Capital :</strong> <span
                                        class="ms-2" id="descCapital"></span></p>
                                <p class="text-muted mb-2 "><strong class="text-dark">Población :</strong><span
                                        class="ms-2" id="descPoblacion"></span></p>
                                <p class="text-muted mb-2 "><strong class="text-dark">Clima :</strong> <span
                                        class="ms-2 " id="descClima"></span></p>
                                <p class="text-muted mb-1 "><strong class="text-dark">Temperatura :</strong> <span
                                        class="ms-2" id="descTemperatura"></span></p>
                                <p class="text-muted mb-1 "><strong class="text-dark">Extensión :</strong> <span
                                        class="ms-2" id="descExtension"></span></p>
                            </div>
                            <div class="tab-content">
                                <ul class="nav nav-pills bg-nav-pills nav-justified mt-3 mb-3">
                                    <li class="nav-item">
                                        <a href="#divBadera" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 active" id="aBadera">

                                            <span class="d-none d-md-block">Bandera</span>
                                        </a>
                                    </li>
                                    <li class="nav-item">
                                        <a href="#divEscudo" data-bs-toggle="tab" aria-expanded="true"
                                            class="nav-link rounded-0" id="aEscudo">

                                            <span class="d-none d-md-block">Escudo</span>
                                        </a>
                                    </li>

                                </ul>

                                <div class="tab-content px-20">
                                    <div class="tab-pane  show active" id="divBadera">
                                        <div id="bandera"></div>
                                    </div>
                                    <div class="tab-pane" id="divEscudo">
                                        <div id="escudo"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card vista" id="Historia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Historia</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desHistoria">

                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="Geografia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Geografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="contUbi">
                                {{-- <h5 class="card-title fw-600">.</h5> --}}
                                <div id="desUbicacion"></div>
                            </div>
                            <div style="display: none;" id="contCoord">
                                <h5 class="card-title fw-600">Coordenadas.</h5>
                                <div id="desCoordenadas"></div>
                            </div>
                            <div style="display: none;" id="contLimi">
                                <h5 class="card-title fw-600">Limites.</h5>
                                <div id="desLimites"></div>
                            </div>
                            <div style="display: none;" id="contReli">
                                <h5 class="card-title fw-600">Relieve.</h5>
                                <div id="desRelieve"></div>
                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="Hidrografia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Hidrografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desHidrografia"></div>
                        </div>
                    </div>
                    <div class="card vista" id="Clima">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Clima</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desClima"></div>
                        </div>
                    </div>
                    <div class="card vista" id="Demografia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Demografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desPoblacion"></div>
                        </div>
                    </div>
                    <div class="card vista" id="Etnografia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Etnografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desEtnografia"></div>
                            <div class="tab-pane show active" id="justified-tabs-preview">
                                <ul class="nav nav-pills bg-nav-pills nav-justified mb-3" id="navEtnias">


                                </ul>

                                <div class="tab-content px-20" id="contNavEtnias">

                                </div>
                            </div>
                        </div>

                    </div>
                    <div class="card vista" id="FaunaFlora">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Fauna y Flora</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <h5 class="card-title fw-600">Fauna.</h5>
                            <div id="desFauna">

                            </div>
                            <div id="tabFauna">
                                <div class="tab-pane show active" id="justified-tabs-preview">
                                    <ul class="nav nav-pills bg-nav-pills nav-justified mb-3" id="navFauna">

                                    </ul>
                                    <div class="tab-content px-20" id="contNavFauna">

                                    </div>
                                </div>
                            </div>
                            <hr class="m-4">
                            <h5 class="card-title fw-600">Flora.</h5>
                            <div id="desFlora">
                            </div>
                            <div id="tabFlora">
                                <div class="tab-pane show active" id="justified-tabs-preview">
                                    <ul class="nav nav-pills bg-nav-pills nav-justified mb-3" id="navFlora">

                                    </ul>
                                    <div class="tab-content px-20" id="contNavFlora">

                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="Economia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Economía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desEconomia"></div>
                        </div>
                    </div>
                    <div class="card vista" id="Cultura">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Cultura</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="contCultura">
                                <h5 class="card-title fw-600">Descripción.</h5>
                                <div id="desCultura"></div>
                            </div>
                            <div id="contArte" style="display: none;">
                                <h5 class="card-title fw-600">Arte.</h5>
                                <div id="desArte"></div>
                            </div>
                            <div id="contDanza" style="display: none;">
                                <h5 class="card-title fw-600">Danza.</h5>
                                <div id="desDanza"></div>
                            </div>
                            <div id="contMusica" style="display: none;">
                                <h5 class="card-title fw-600">Música.</h5>
                                <div id="desMusica"></div>
                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="Gastronomia">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Gastronomia</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desGastronomia"></div>
                        </div>
                    </div>
                    <div class="card vista" id="Festividades">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Festividades</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div class="tab-pane show active" id="justified-tabs-preview">
                                <ul class="nav nav-pills bg-nav-pills nav-justified mb-3" id="navFestividad">


                                </ul>

                                <div class="tab-content px-20" id="contNavFestividad">

                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="SitiosInteres">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Sitios de interés</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div class="tab-pane show active" id="justified-tabs-preview">
                                <ul class="nav nav-pills bg-nav-pills nav-justified mb-3" id="navSitios">
                                </ul>
                                <div class="tab-content px-20" id="contNavSitios">
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="Personajes">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Personajes</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div class="tab-pane show active" id="justified-tabs-preview">
                                <ul class="nav nav-pills bg-nav-pills nav-justified mb-3" id="navPersonajes">
                                </ul>
                                <div class="tab-content px-20" id="contNavPersonajes">
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="card vista" id="Capital">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Capital</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desCapital"></div>
                        </div>
                    </div>

                </div>
            </div>
            <!--regiones-->
            <div class="row" id="detRegiones" style="display: none;">
                <div class="col-xl-3 col-lg-4 col-12">
                    <div class="box">
                        <div class="box-body">
                            <ul class="nav nav-pills file-nav d-block">
                                <li class="nav-item">
                                    <a class="nav-link active rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liDescripcionRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-fw fa-list-alt"></i>
                                        <span class="fs-18 mt-2">Descripción</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liHistoriaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa fa-hourglass-start"></i>
                                        <span class="fs-18 mt-2">Historia</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liGeografiaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-globe"></i>
                                        <span class="fs-18 mt-2">Geografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liHidrografiaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-tint"></i>
                                        <span class="fs-18 mt-2">Hidrografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liClimaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-thermometer-half"></i>
                                        <span class="fs-18 mt-2">Clima</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liDemografiaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-group"></i>
                                        <span class="fs-18 mt-2">Demografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liEtnografiaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-gg"></i>
                                        <span class="fs-18 mt-2">Etnografía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liFaunaFloraRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-leaf"></i>
                                        <span class="fs-18 mt-2">Fauna y flora</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liEconomiaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-dollar"></i>
                                        <span class="fs-18 mt-2">Economía</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liCulturaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-pied-piper-alt"></i>
                                        <span class="fs-18 mt-2">Cultura</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liGastronomiaRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-cutlery"></i>
                                        <span class="fs-18 mt-2">Gastronomia</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liFestividadesRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-music"></i>
                                        <span class="fs-18 mt-2">Festividades</span>
                                    </a>
                                </li>
                                <li class="nav-item">
                                    <a class="nav-link rounded nav-linkMenuR" style="cursor: pointer;"
                                        id="liSitiosInteresRegiones" onclick="habilitarVistaRegiones(this);">
                                        <i class="fs-18 me-10 fa fa-thumb-tack"></i>
                                        <span class="fs-18 mt-2">Sitios de interés</span>
                                    </a>
                                </li>


                            </ul>

                        </div>
                    </div>
                </div>
                <div class="col-xl-9 col-lg-8 col-12">

                    <div class="card vistaR" id="DescripcionRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Descripción</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desDescripcionRegiones"></div>
                        </div>
                    </div>

                    <div class="card vistaR" id="HistoriaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Historia</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desHistoriaRegiones">

                            </div>
                        </div>
                    </div>
                    <div class="card vistaR" id="GeografiaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Geografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desReografiaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="HidrografiaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Hidrografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desHidrografiaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="ClimaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Clima</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desClimaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="DemografiaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Demografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desDemografiaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="EtnografiaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Etnografía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desEtnografiaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="FaunaFloraRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Fauna y Flora</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <h5 class="card-title fw-600">Fauna.</h5>
                            <div id="desFaunaRegiones">

                            </div>
                            <hr class="m-4">
                            <h5 class="card-title fw-600">Flora.</h5>
                            <div id="desFloraRegiones">
                            </div>
                        </div>
                    </div>
                    <div class="card vistaR" id="EconomiaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Economía</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desEconomiaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="CulturaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Cultura</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desCulturaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="GastronomiaRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Gastronomia</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desGastronomiaRegiones"></div>
                        </div>
                    </div>
                    <div class="card vistaR" id="FestividadesRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Festividades</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desFestividadesRegiones"></div>
                        </div>

                    </div>
                    <div class="card vistaR" id="SitiosInteresRegiones">
                        <div class="card bg-primary-light">
                            <div class="card-header">
                                <h4 class="card-title">Sitios de interés</h4>
                            </div>
                        </div>
                        <div class="card-body">
                            <div id="desSitiosInteresRegiones"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        </div>
    </section>


    <script>
        (function () {
            var boton = document.getElementById('botonVistaPublica');
            var zona = document.getElementById('vistaPublica');
            if (!boton || !zona) { return; }
            boton.addEventListener('click', function () {
                var abrir = zona.hidden;
                zona.hidden = !abrir;
                boton.setAttribute('aria-expanded', abrir ? 'true' : 'false');
                if (window.feather) { window.feather.replace(); }
            });
        })();
    </script>
    <script>
        document.addEventListener("DOMContentLoaded", async function() {

            let menuP = document.getElementById("principal");
            menuP.classList.add("active");

            await cargarListaDepartamentos(1);

            // Evento click para la paginación
            document.addEventListener('click', async function(event) {
                if (event.target.matches('.pagination a')) {
                    event.preventDefault();
                    var href = event.target.getAttribute('href');
                    var page = href.split('page=')[1];

                    // Asegurarse de que 'page' sea un número antes de hacer la solicitud
                    if (!isNaN(page)) {
                        await cargarListaDepartamentos(page);
                    }
                }
            });

            agregarClase();
        });

        function agregarClase() {
            const divs = document.querySelectorAll('.bounce');

            divs.forEach(div => {
                div.addEventListener('mouseover', () => {
                    div.classList.add('box-outline-primary');
                });

                div.addEventListener('mouseout', () => {
                    div.classList.remove('box-outline-primary');
                });
            });
        }

        async function cargarListaDepartamentos(page, searchTerm = '') {
            let url = "{{ route('admin.departametos.VisualizacionDepartamentos') }}"; // Definir la URL

            loader = document.getElementById('loader');
            loadNow(1);
            mostrarEsqueleto();

            // Eliminar los campos ocultos anteriores
            var oldPageInput = document.getElementById('page');
            var oldSearchTermInput = document.getElementById('searchTerm');
            if (oldPageInput) oldPageInput.remove();
            if (oldSearchTermInput) oldSearchTermInput.remove();

            var data = {
                page: page,
                search: searchTerm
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
                document.getElementById('regDepartamentos').innerHTML = responseData.departamentos;

                // Colocar los enlaces de paginación
                document.getElementById('pagination-links').innerHTML = responseData.links;
                document.getElementById('regRegiones').innerHTML = responseData.regiones;

                actualizarContadores();
                mostrarVacioSiCorresponde(searchTerm);
                feather.replace();
                loadNow(0);
            } catch (error) {
                console.error('Error:', error);
                mostrarErrorCarga();
                loadNow(0);
            }
        }

        /**
         * Dibuja siluetas en el lugar que ocuparán las tarjetas mientras
         * llega la respuesta, para que el contenido no salte al aparecer.
         */
        function mostrarEsqueleto() {
            const zonaDep = document.getElementById('regDepartamentos');
            const zonaReg = document.getElementById('regRegiones');

            if (zonaDep) {
                let html = '';
                for (let i = 0; i < 4; i++) {
                    html += '<div class="col-lg-6 col-12 mb-15">' +
                        '<div class="esqueleto-tarjeta" style="height: 150px;"></div>' +
                        '</div>';
                }
                zonaDep.innerHTML = html;
            }

            if (zonaReg) {
                let html = '';
                for (let i = 0; i < 5; i++) {
                    html += '<div class="esqueleto-tarjeta mb-15" style="height: 38px;"></div>';
                }
                zonaReg.innerHTML = html;
            }

            document.getElementById('contadorDepartamentos').textContent = '—';
            document.getElementById('contadorRegiones').textContent = '—';
        }

        /**
         * Cuenta los elementos ya pintados y lo refleja en la cabecera.
         * El total de departamentos sale de la paginación cuando existe,
         * porque la página solo trae una parte.
         */
        function actualizarContadores() {
            const zonaDep = document.getElementById('regDepartamentos');
            const zonaReg = document.getElementById('regRegiones');
            const enPagina = zonaDep ? zonaDep.querySelectorAll('[onclick^="mostrarInformacionDepartamento"]').length : 0;
            const regiones = zonaReg ? zonaReg.querySelectorAll('[onclick^="mostrarInformacionRegiones"]').length : 0;

            const etiqueta = document.getElementById('contadorDepartamentos');
            if (etiqueta) {
                const total = leerTotalPaginacion();
                etiqueta.textContent = total !== null ?
                    enPagina + ' de ' + total :
                    enPagina + (enPagina === 1 ? ' departamento' : ' departamentos');
            }

            const etiquetaReg = document.getElementById('contadorRegiones');
            if (etiquetaReg) {
                etiquetaReg.textContent = regiones;
            }
        }

        /**
         * Lee el total de registros del bloque de paginación, si lo indica.
         * Devuelve null cuando no hay un total fiable que mostrar.
         */
        function leerTotalPaginacion() {
            const zona = document.getElementById('pagination-links');
            if (!zona) return null;
            const encontrado = zona.textContent.match(/de\s+(\d+)/i);
            return encontrado ? encontrado[1] : null;
        }

        /** Mensaje claro cuando una sección se queda sin resultados. */
        function mostrarVacioSiCorresponde(searchTerm) {
            const zonaDep = document.getElementById('regDepartamentos');
            if (zonaDep && zonaDep.querySelectorAll('[onclick^="mostrarInformacionDepartamento"]').length === 0) {
                const texto = searchTerm ?
                    'No encontramos departamentos para «' + searchTerm + '».' :
                    'Todavía no hay departamentos registrados.';
                zonaDep.innerHTML = '<div class="col-12"><div class="seccion-vacia">' +
                    '<i data-feather="search" class="fs-24"></i>' + texto + '</div></div>';
            }

            const zonaReg = document.getElementById('regRegiones');
            if (zonaReg && zonaReg.querySelectorAll('[onclick^="mostrarInformacionRegiones"]').length === 0) {
                zonaReg.innerHTML = '<div class="seccion-vacia">' +
                    '<i data-feather="compass" class="fs-24"></i>Sin regiones registradas.</div>';
            }
        }

        /** Si la petición falla, se dice y se ofrece reintentar. */
        function mostrarErrorCarga() {
            const zonaDep = document.getElementById('regDepartamentos');
            if (zonaDep) {
                zonaDep.innerHTML = '<div class="col-12"><div class="seccion-vacia">' +
                    '<i data-feather="alert-circle" class="fs-24"></i>' +
                    'No pudimos cargar la información. ' +
                    '<a href="javascript:void(0)" onclick="cargarListaDepartamentos(1)" class="text-primary">Reintentar</a>' +
                    '</div></div>';
            }
            const zonaReg = document.getElementById('regRegiones');
            if (zonaReg) zonaReg.innerHTML = '';
            document.getElementById('contadorDepartamentos').textContent = '—';
            document.getElementById('contadorRegiones').textContent = '—';
            if (typeof feather !== 'undefined') feather.replace();
        }



        function habilitarVista(element) {
            const navLinks = document.querySelectorAll('.nav-linkMenu');
            navLinks.forEach(nav => nav.classList.remove('active', 'rounded'));
            element.classList.add('active', 'rounded');

            const idElement = element.getAttribute('id');
            const vistas = document.querySelectorAll('.vista');
            vistas.forEach(vista => {
                vista.style.display = 'none';
            });

            document.getElementById(idElement.slice(2)).style.display = 'block';

        }
        
        function habilitarVistaRegiones(element){
            const navLinks = document.querySelectorAll('.nav-linkMenuR');
            navLinks.forEach(nav => nav.classList.remove('active', 'rounded'));
            element.classList.add('active', 'rounded');

            const idElement = element.getAttribute('id');
            const vistas = document.querySelectorAll('.vistaR');
            vistas.forEach(vista => {
                vista.style.display = 'none';
            });

            document.getElementById(idElement.slice(2)).style.display = 'block';
        }


        function mostarDepartamentos() {
            document.getElementById("listDepartamentos").style.display = '';
            document.getElementById("detDepartamento").style.display = 'none';
            document.getElementById("detRegiones").style.display = 'none';
            document.getElementById("mostrarInformacion").style.display = 'none';
        }

        function mostrarInformacionDepartamento(idDepartamento) {

            document.getElementById("listDepartamentos").style.display = 'none';
            document.getElementById("mostrarInformacion").style.display = 'initial';
            document.getElementById("detRegiones").style.display = 'none';
            document.getElementById("detDepartamento").style.display = '';

            const vistas = document.querySelectorAll('.vista');
            vistas.forEach(vista => {
                vista.style.display = 'none';
            });

            document.getElementById("Descripcion").style.display = 'block';
            loader.style.display = 'block';
            loadNow(1);

            try {
                // Espera a que cargarDepartamentos complete su ejecución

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

                        document.getElementById('nombreDepartamento').innerHTML =
                            `Departamento de ${evEscapar(data.nombreDepartamento.nombre)}`
                        document.getElementById('descCapital').innerHTML = evEscapar(data.nombreDepartamento.capital)
                        document.getElementById('contenidoDepartameto').innerHTML = data.descripcion.contenido
                        document.getElementById('descPoblacion').innerHTML = evEscapar(data.descripcion.poblacion)
                        document.getElementById('descClima').innerHTML = evEscapar(data.descripcion.clima)
                        document.getElementById('descTemperatura').innerHTML = evEscapar(data.descripcion.temperatura)
                        document.getElementById('descExtension').innerHTML = evEscapar(data.descripcion.extension)

                        document.getElementById('bandera').innerHTML = data.descripcion.bandera
                        document.getElementById('escudo').innerHTML = data.descripcion.escudo

                        // Cargar historia
                        document.getElementById('desHistoria').innerHTML = data.historia.historia

                        //carga geografia
                        if (data.geografia.ubicacion) {
                            document.getElementById('desUbicacion').innerHTML = data.geografia.ubicacion
                            document.getElementById('contUbi').style.display = 'block'
                        } else {
                            document.getElementById('contUbi').style.display = 'none'
                        }

                        if (data.geografia.coordenadas) {
                            document.getElementById('desCoordenadas').innerHTML = data.geografia.coordenadas
                            document.getElementById('contCoord').style.display = 'block'
                        } else {
                            document.getElementById('contCoord').style.display = 'none'
                        }
                        if (data.geografia.limites) {
                            document.getElementById('desLimites').innerHTML = data.geografia.limites
                            document.getElementById('contLimi').style.display = 'block'
                        } else {
                            document.getElementById('contLimi').style.display = 'none'
                        }

                        if (data.geografia.relieve) {
                            document.getElementById('desRelieve').innerHTML = data.geografia.relieve
                            document.getElementById('contReli').style.display = 'block'
                        } else {
                            document.getElementById('contReli').style.display = 'none'
                        }

                        //carga hidrografica
                        document.getElementById('desHidrografia').innerHTML = data.hidrografia.hidrografia


                        //carga clima
                        document.getElementById('desClima').innerHTML = data.clima.clima

                        //carga demografia
                        console.log(data.demografia.poblacion)
                        if (data.demografia.poblacion) {
                            document.getElementById('desPoblacion').innerHTML = data.demografia.poblacion
                        }


                        //cargar etnografia
                        document.getElementById('desEtnografia').innerHTML = data.etnografia.contenido

                        buscarLista('etnografia', idDepartamento);

                        //cargar flora y fauna
                        document.getElementById('desFauna').innerHTML = data.faunaFlora.fauna
                        buscarLista('flora', idDepartamento);

                        document.getElementById('desFlora').innerHTML = data.faunaFlora.flora
                        buscarLista('fauna', idDepartamento);
                        //cargar economia
                        document.getElementById('desEconomia').innerHTML = data.economia.economia

                        //cargar cultura

                        if (data.cultura.descripcion) {
                            document.getElementById('desCultura').innerHTML = data.cultura.descripcion
                            document.getElementById('contCultura').style.display = 'block'
                        } else {
                            document.getElementById('contCultura').style.display = 'none'
                        }

                        if (data.cultura.arte) {
                            document.getElementById('desArte').innerHTML = data.cultura.arte
                            document.getElementById('contArte').style.display = 'block'
                        } else {
                            document.getElementById('contArte').style.display = 'none'
                        }

                        if (data.cultura.danza) {
                            document.getElementById('desDanza').innerHTML = data.cultura.danza
                            document.getElementById('contDanza').style.display = 'block'
                        } else {
                            document.getElementById('contDanza').style.display = 'none'
                        }

                        if (data.cultura.musica) {
                            document.getElementById('desMusica').innerHTML = data.cultura.musica
                            document.getElementById('contMusica').style.display = 'block'
                        } else {
                            document.getElementById('contMusica').style.display = 'none'
                        }

                        //cargar gastronomia
                        document.getElementById('desGastronomia').innerHTML = data.gastronomia.gastronomia

                        //cargar festividades
                        buscarLista('festividad', idDepartamento);

                        //cargar Sitios de interes
                        buscarLista('Sitios', idDepartamento);

                        //cargar personajes destacados
                        buscarLista('personajes', idDepartamento);

                        //cargar capital
                        document.getElementById('desCapital').innerHTML = data.capital.capital

                        // //cargar referencia
                        // document.getElementById("idReferencia").value = data.referencia.id;
                        // CKEDITOR.instances['contenidoReferencia'].setData(data.referencia.referencia);
                        // CKEDITOR.instances['contenidoWebgrafia'].setData(data.referencia.webgrafia);
                        loadNow(0);

                    })
                    .catch(error => console.error('Error:', error));
            } catch (error) {
                console.error('Error al cargar los departamentos:', error);
            }

        }

        function mostrarInformacionRegiones(idRegion) {
            document.getElementById("listDepartamentos").style.display = 'none';
            document.getElementById("mostrarInformacion").style.display = 'initial';
            document.getElementById("detRegiones").style.display = '';
            document.getElementById("detDepartamento").style.display = 'none';

            const vistas = document.querySelectorAll('.vistaR');
            vistas.forEach(vista => {
                vista.style.display = 'none';
            });

            document.getElementById("DescripcionRegiones").style.display = 'block';
            loader.style.display = 'block';
            loadNow(1);

            try {

                let url = "{{ route('admin.departamento.buscaDetallesRegiones') }}";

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

                        document.getElementById('nombreDepartamento').innerHTML =
                            `Región  ${evEscapar(data.region.nombre)}`

                        document.getElementById('desDescripcionRegiones').innerHTML = data.region.descripcion

                        // Cargar historia
                        document.getElementById('desHistoriaRegiones').innerHTML = data.historia.historia

                        //carga geografia
                        document.getElementById('desReografiaRegiones').innerHTML = data.geografia.geografia

                        //carga hidrografica
                        document.getElementById('desHidrografiaRegiones').innerHTML = data.hidrografia.hidrografia

                        //carga clima
                        document.getElementById('desClimaRegiones').innerHTML = data.clima.clima

                        //carga demografia                       
                        document.getElementById('desDemografiaRegiones').innerHTML = data.demografia.poblacion

                        //cargar etnografia
                        document.getElementById('desEtnografiaRegiones').innerHTML = data.etnografia.demografia

                        //cargar flora y fauna
                        document.getElementById('desFaunaRegiones').innerHTML = data.faunaFlora.fauna
                        document.getElementById('desFloraRegiones').innerHTML = data.faunaFlora.flora

                        //cargar economia
                        document.getElementById('desEconomiaRegiones').innerHTML = data.economia.economia

                        //cargar cultura
                        document.getElementById('desCulturaRegiones').innerHTML = data.cultura.cultura

                        //cargar gastronomia
                        document.getElementById('desGastronomiaRegiones').innerHTML = data.gastronomia.gastronomia

                        //cargar festividades
                        document.getElementById('desFestividadesRegiones').innerHTML = data.festividades.festividades

                        //cargar Sitios de interes
                        document.getElementById('desSitiosInteresRegiones').innerHTML = data.sitiosInteres.sitios

                        loadNow(0);

                    })
                    .catch(error => console.error('Error:', error));
            } catch (error) {
                console.error('Error al cargar los departamentos:', error);
            }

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
                        let navEtnias = '';
                        let active = "active";
                        data.forEach(etnia => {
                            navEtnias += `<li class="nav-item">
                                        <a href="#etnia${etnia.id}" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 ${active}">
                                            <span class="d-none d-md-block">${evEscapar(etnia.nombre)}</span>
                                        </a>
                                    </li>`;
                            active = "";
                        });

                        active = "active";
                        let contNavEtnias = '';
                        data.forEach(etnia => {
                            contNavEtnias += `<div class="tab-pane ${active}" id="etnia${etnia.id}">
                                     ${etnia.contenido}
                                    </div>`;
                            active = "";
                        });

                        document.getElementById('navEtnias').innerHTML = navEtnias;
                        document.getElementById('contNavEtnias').innerHTML = contNavEtnias;


                    } else if (idform == "festividad") {

                        let navFestividad = '';
                        let active = "active";
                        data.forEach(festi => {
                            navFestividad += `<li class="nav-item">
                                        <a href="#festi${festi.id}" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 ${active}">
                                            <span class="d-none d-md-block">${evEscapar(festi.nombre)}</span>
                                        </a>
                                    </li>`;
                            active = "";
                        });

                        active = "active";
                        let contNavFestividad = '';
                        data.forEach(festi => {
                            contNavFestividad += `<div class="tab-pane ${active}" id="festi${festi.id}">
                                     ${festi.contenido}
                                    </div>`;
                            active = "";
                        });

                        document.getElementById('navFestividad').innerHTML = navFestividad;
                        document.getElementById('contNavFestividad').innerHTML = contNavFestividad;

                    } else if (idform == "Sitios") {
                        let navSitios = '';
                        let active = "active";
                        data.forEach(sitios => {
                            navSitios += `<li class="nav-item">
                                        <a href="#sitios${sitios.id}" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 ${active}">
                                            <span class="d-none d-md-block">${evEscapar(sitios.nombre)}</span>
                                        </a>
                                    </li>`;
                            active = "";
                        });

                        active = "active";
                        let contNavSitios = '';
                        data.forEach(sitios => {
                            contNavSitios += `<div class="tab-pane ${active}" id="sitios${sitios.id}">
                                     ${sitios.contenido}
                                    </div>`;
                            active = "";
                        });

                        document.getElementById('navSitios').innerHTML = navSitios;
                        document.getElementById('contNavSitios').innerHTML = contNavSitios;


                    } else if (idform == "personajes") {
                        let navPersonajes = '';
                        let active = "active";
                        data.forEach(perso => {
                            navPersonajes += `<li class="nav-item">
                                        <a href="#perso${perso.id}" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 ${active}">
                                            <span class="d-none d-md-block">${evEscapar(perso.nombre)}</span>
                                        </a>
                                    </li>`;
                            active = "";
                        });

                        active = "active";
                        let contNavPersonajes = '';
                        data.forEach(perso => {
                            contNavPersonajes += `<div class="tab-pane ${active}" id="perso${perso.id}">
                                     ${perso.contenido}
                                    </div>`;
                            active = "";
                        });

                        document.getElementById('navPersonajes').innerHTML = navPersonajes;
                        document.getElementById('contNavPersonajes').innerHTML = contNavPersonajes;

                    } else if (idform == "fauna") {
                        let navFauna = '';
                        let active = "active";
                        data.forEach(fauna => {
                            navFauna += `<li class="nav-item">
                                        <a href="#fauna${fauna.id}" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 ${active}">
                                            <span class="d-none d-md-block">${evEscapar(fauna.nombre)}</span>
                                        </a>
                                    </li>`;
                            active = "";
                        });

                        active = "active";
                        let contNavFauna = '';
                        data.forEach(fauna => {
                            contNavFauna += `<div class="tab-pane ${active}" id="fauna${fauna.id}">
                                     ${fauna.contenido}
                                    </div>`;
                            active = "";
                        });

                        document.getElementById('navFauna').innerHTML = navFauna;
                        document.getElementById('contNavFauna').innerHTML = contNavFauna;
                    } else if (idform == "flora") {
                        let navFlora = '';
                        let active = "active";
                        data.forEach(flora => {
                            navFlora += `<li class="nav-item">
                                        <a href="#flora${flora.id}" data-bs-toggle="tab" aria-expanded="false"
                                            class="nav-link rounded-0 ${active}">
                                            <span class="d-none d-md-block">${evEscapar(flora.nombre)}</span>
                                        </a>
                                    </li>`;
                            active = "";
                        });

                        active = "active";
                        let contNavFlora = '';
                        data.forEach(flora => {
                            contNavFlora += `<div class="tab-pane ${active}" id="flora${flora.id}">
                                     ${flora.contenido}
                                    </div>`;
                            active = "";
                        });

                        document.getElementById('navFlora').innerHTML = navFlora;
                        document.getElementById('contNavFlora').innerHTML = contNavFlora;

                    }
                    // Recargar los íconos de feather
                    feather.replace();
                })
                .catch(error => console.error('Error:', error));

        }
    </script>

@endsection
