{{--
    Tarjeta de listado del panel (departamentos, regiones y usuarios). La activa public/js/ev/admin-listado.js
    (`EvListado.crear(...)`), que rellena el cuerpo de la tabla, el contador y la paginación por AJAX.

    Parámetros:
      $titulo       string   Título de la tarjeta.
      $descripcion  string?  Texto de ayuda bajo el título (opcional).
      $placeholder  string   Texto del buscador (también es su etiqueta accesible).
      $columnas     array    Lista de ['etiqueta' => 'Nombre', 'clave' => 'nombre' (solo si es ordenable), 'clase' => 'ev-col-40'].
      $filtros      array?   Lista de ['param' => 'estado', 'etiqueta' => 'Estado', 'opciones' => ['' => 'Todos', 'A' => 'Texto']].
      $nuevo        array?   ['texto' => 'Nuevo registro', 'onclick' => 'nuevoRegistro();'] (omitir si el listado es solo de consulta).
      $tablaClase   string?  Clases de la tabla (por omisión «table table-striped»).
--}}
@php
    $filtros = $filtros ?? [];
    $nuevo = $nuevo ?? null;
    $tablaClase = $tablaClase ?? 'table table-striped';
@endphp
<div class="card ev-listado">
    <div class="card-header">
        <h5 class="card-title">{{ $titulo }}</h5>
    </div>
    <div class="card-body">
        @if (! empty($descripcion))
            <p class="text-fade">{{ $descripcion }}</p>
        @endif

        <div class="ev-listado__barra">
            {{-- Campo de búsqueda con su etiqueta visible (misma altura y alineación que los filtros).
                 .ev-buscador: estilo de píldora (campo + lupa) de piel-admin.css, sección 16. --}}
            <div class="ev-listado__filtro ev-listado__campo">
                <label class="ev-listado__filtro-etiqueta" for="busqueda">Buscar</label>
                <div class="box-controls ev-buscador ev-listado__busqueda">
                    <div class="box-header-actions">
                        <div class="input-group input-group-merge">
                            <input type="search" id="busqueda" class="form-control" placeholder="{{ $placeholder }}"
                                autocomplete="off">
                            <div class="input-group-text" data-password="false">
                                <span class="fa fa-search" aria-hidden="true"></span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            @foreach ($filtros as $filtro)
                <label class="ev-listado__filtro" for="filtro-{{ $filtro['param'] }}">
                    <span class="ev-listado__filtro-etiqueta">{{ $filtro['etiqueta'] }}</span>
                    <select id="filtro-{{ $filtro['param'] }}" class="form-select" data-filtro="{{ $filtro['param'] }}">
                        @foreach ($filtro['opciones'] as $valor => $texto)
                            <option value="{{ $valor }}">{{ $texto }}</option>
                        @endforeach
                    </select>
                </label>
            @endforeach

            @if ($nuevo)
                <button type="button" onclick="{{ $nuevo['onclick'] }}" class="btn btn-xs btn-primary ev-listado__nuevo">
                    <i class="fa fa-plus" aria-hidden="true"></i> {{ $nuevo['texto'] }}
                </button>
            @endif
        </div>

        <div class="ev-listado__meta">
            <span id="listado-contador" role="status" aria-live="polite">Cargando…</span>
            <button type="button" class="ev-listado__limpiar" data-limpiar hidden>Limpiar filtros</button>
        </div>

        <div class="table-responsive ev-tabla-listado">
        <table class="{{ $tablaClase }}" aria-busy="true">
            <thead>
                <tr>
                    @foreach ($columnas as $columna)
                        @if (! empty($columna['clave']))
                            <th class="{{ $columna['clase'] ?? '' }}" data-clave="{{ $columna['clave'] }}" aria-sort="none">
                                <button type="button" class="ev-ordenar" data-ordenar="{{ $columna['clave'] }}">
                                    {{ $columna['etiqueta'] }}<span class="ev-ordenar__flecha" aria-hidden="true"></span>
                                </button>
                            </th>
                        @else
                            <th class="{{ $columna['clase'] ?? '' }}">{{ $columna['etiqueta'] }}</th>
                        @endif
                    @endforeach
                </tr>
            </thead>
            <tbody id="trRegistros"></tbody>
        </table>
        </div>

        <div id="pagination-links" class="text-center ml-1 mt-2"></div>
    </div>
</div>
