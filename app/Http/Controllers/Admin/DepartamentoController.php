<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin\Departamento;
use App\Models\Admin\Regiones;
use App\Support\Listado;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Gestión de contenido del panel de administración: departamentos, regiones y sus preguntas, etnias, festividades,
 * sitios, fauna, flora y personajes (portado del proyecto «explorador»).
 *
 * Todas las rutas que llegan aquí están dentro del grupo `rol:panel` + `rol:contenido` de routes/admin.php: ese middleware
 * (App\Http\Middleware\VerificarRol) sustituye a las 35 comprobaciones `Auth::check()` que antes repetía cada método, así
 * que aquí ya NO se comprueba la sesión (y `buscaDetallesRegiones`, que antes quedaba sin protección, ahora también la tiene).
 *
 * El contenido vive en la base propia de Explora, por la conexión con nombre `explora` (config/database.php, variables
 * `EXPLORA_DB_*`). Las tablas se escriben SIN prefijo de base (antes `explora.<tabla>`): la conexión ya apunta a la base, así
 * que renombrarla solo exige cambiar `EXPLORA_DB_DATABASE`, no el código.
 *
 * Nada de aquí toca la conexión `pedigital` (solo lectura).
 */
class DepartamentoController extends Controller
{
    /** Pantalla «Gestionar departamentos» (la lista se carga por AJAX). */
    public function Departamentos()
    {
        $bandera = '';

        // Opciones del filtro «Región» del listado (id → nombre). Sin la tabla (p. ej. en pruebas) el filtro queda sin opciones.
        $regiones = Schema::connection('explora')->hasTable('regiones')
            ? DB::connection('explora')->table('regiones')->orderBy('nombre')->pluck('nombre', 'id')->all()
            : [];

        return view('admin.departamentos.gestionar', compact('bandera', 'regiones'));
    }

    /** Pantalla «Gestionar regiones» (la lista se carga por AJAX). */
    public function Regiones()
    {
        $bandera = '';

        return view('admin.regiones.gestionar', compact('bandera'));
    }

    public function buscaDetallesRegiones(Request $request)
    {
        $idRegion = $request->input('idRegion');

        $region = DB::connection('explora')
            ->table('regiones')
            ->where('id', $idRegion)
            ->first();

        $historia = DB::connection('explora')
            ->table('regiones_historia')
            ->where('region', $idRegion)
            ->first();

        $geografia = DB::connection('explora')
            ->table('regiones_geografia')
            ->where('region', $idRegion)
            ->first();

        $hidrografia = DB::connection('explora')
            ->table('regiones_hidrografia')
            ->where('region', $idRegion)
            ->first();

        $clima = DB::connection('explora')
            ->table('regiones_clima')
            ->where('region', $idRegion)
            ->first();

        $demografia = DB::connection('explora')
            ->table('regiones_demografia')
            ->where('region', $idRegion)
            ->first();

        $etnografia = DB::connection('explora')
            ->table('regiones_etnografia')
            ->where('region', $idRegion)
            ->first();

        $faunaFlora = DB::connection('explora')
            ->table('regiones_fauna_flora')
            ->where('region', $idRegion)
            ->first();

        $economia = DB::connection('explora')
            ->table('regiones_economia')
            ->where('region', $idRegion)
            ->first();

        $cultura = DB::connection('explora')
            ->table('regiones_cultura')
            ->where('region', $idRegion)
            ->first();

        $gastronomia = DB::connection('explora')
            ->table('regiones_gastronomia')
            ->where('region', $idRegion)
            ->first();

        $festividades = DB::connection('explora')
            ->table('regiones_festividades')
            ->where('region', $idRegion)
            ->first();

        $sitiosInteres = DB::connection('explora')
            ->table('regiones_sitios')
            ->where('region', $idRegion)
            ->first();

        return response()->json(
            [
                'region' => $region,
                'historia' => $historia,
                'geografia' => $geografia,
                'hidrografia' => $hidrografia,
                'clima' => $clima,
                'demografia' => $demografia,
                'etnografia' => $etnografia,
                'faunaFlora' => $faunaFlora,
                'economia' => $economia,
                'cultura' => $cultura,
                'gastronomia' => $gastronomia,
                'festividades' => $festividades,
                'sitiosInteres' => $sitiosInteres,
            ]
        );
    }

    public function list()
    {
        $departamentos = Departamento::listDepartamentos();

        return response()->json($departamentos);
    }

    /**
     * Claves de orden del listado de departamentos → columna real. Lista blanca: el cliente solo elige la clave.
     *
     * @var array<string, string>
     */
    private const ORDEN_DEPARTAMENTOS = [
        'nombre' => 'list_departamentos.nombre',
        'capital' => 'list_departamentos.capital',
        'estado' => 'departamento_descripcion.estado_registro',
    ];

    /**
     * Listado de departamentos (HTML de filas + paginación + contador), por AJAX.
     *
     * Entrada: `page`, `search` (nombre o capital), `sort` (`nombre`|`capital`|`estado`), `dir` (`asc`|`desc`), `estado`
     * (`COMPLETO`|`INCOMPLETO`) y `region` (id de una región: solo sus departamentos). Lo que no esté en la lista blanca se
     * ignora. El orden es siempre determinista (la clave pedida y, como desempate, el id).
     *
     * @return JsonResponse Contrato común de los listados ({@see Listado::respuesta()}) con las filas en `departamentos`.
     */
    public function listaDepartamento(Request $request)
    {
        $porPagina = (int) config('explorador.listado_por_pagina', 10);
        $pagina = Listado::pagina($request->input('page', 1));
        $busqueda = Listado::busqueda($request->input('search'));
        $orden = Listado::orden($request->input('sort'), array_keys(self::ORDEN_DEPARTAMENTOS), 'nombre');
        $direccion = Listado::direccion($request->input('dir'));
        $estado = Listado::filtro($request->input('estado'), ['COMPLETO', 'INCOMPLETO']);
        $region = Listado::entero($request->input('region'));

        $consulta = DB::connection('explora')
            ->table('departamento_descripcion')
            ->leftJoin('list_departamentos', 'list_departamentos.id', 'departamento_descripcion.departamento')
            ->where('departamento_descripcion.estado', 'ACTIVO')
            ->select('list_departamentos.nombre', 'list_departamentos.capital', 'departamento_descripcion.estado_registro', 'departamento_descripcion.id');

        if ($busqueda !== '') {
            $patron = Listado::patronLike($busqueda);
            $consulta->where(function ($q) use ($patron) {
                $q->whereRaw('list_departamentos.nombre LIKE ?'.Listado::ESCAPE_LIKE, [$patron])
                    ->orWhereRaw('list_departamentos.capital LIKE ?'.Listado::ESCAPE_LIKE, [$patron]);
            });
        }

        if ($estado !== null) {
            $consulta->where('departamento_descripcion.estado_registro', $estado);
        }

        if ($region !== null) {
            // `regiones.departamentos` guarda los ids separados por comas (de ahí FIND_IN_SET, propio de MySQL).
            $consulta->whereRaw('FIND_IN_SET(list_departamentos.id, (select departamentos from regiones where id = ?)) > 0', [$region]);
        }

        $consulta->orderBy(self::ORDEN_DEPARTAMENTOS[$orden], $direccion)->orderBy('departamento_descripcion.id');

        $paginador = $consulta->paginate($porPagina, ['*'], 'page', $pagina);

        $filas = '';
        foreach ($paginador as $item) {
            $estadoHtml = $item->estado_registro == 'INCOMPLETO'
                ? '<span class="badge badge-sm badge-danger-light">INCOMPLETO</span>'
                : '<span class="badge badge-sm badge-success-light">COMPLETO</span>';

            $filas .= '<tr>'
                .'<td>'.e($item->nombre).'</td>'
                .'<td class="ev-col-ocultable-movil">'.e($item->capital).'</td>'
                .'<td>'.$estadoHtml.'</td>'
                .Listado::acciones([
                    ['funcion' => 'pregDepartamento', 'etiqueta' => 'Preguntas', 'icono' => 'check-circle'],
                    ['funcion' => 'editarDepartamento', 'etiqueta' => 'Editar', 'icono' => 'edit-2'],
                    ['funcion' => 'eliminarDepartamento', 'etiqueta' => 'Eliminar', 'icono' => 'trash', 'peligro' => true],
                ], (int) $item->id)
                .'</tr>';
        }

        if ($filas === '') {
            $filas = '<tr><td colspan="4" class="text-center text-fade ev-vacio">No hay departamentos que coincidan.</td></tr>';
        }

        return response()->json(Listado::respuesta($paginador, 'departamentos', $filas, $orden, $direccion));
    }

    /**
     * Subconsulta (MySQL) con los nombres de los departamentos ACTIVOS de una región, separados por coma y por orden
     * alfabético. Se usa como columna y, con otro filtro, dentro de `exists` para buscar por nombre de departamento.
     */
    private const DEPARTAMENTOS_ACTIVOS_DE_REGION = 'from list_departamentos ld '
        .'inner join departamento_descripcion dd on dd.departamento = ld.id '
        ."where dd.estado = 'ACTIVO' and FIND_IN_SET(ld.id, regiones.departamentos) > 0";

    /**
     * Listado de regiones (HTML de filas + paginación + contador), por AJAX.
     *
     * Entrada: `page`, `search` (nombre de la región o de uno de sus departamentos), `sort` (`nombre`) y `dir`.
     * Una región SIEMPRE aparece aunque no tenga departamentos activos, y al buscar por departamento la fila muestra
     * TODOS los departamentos de la región (no solo el que coincide).
     *
     * @return JsonResponse Contrato común de los listados ({@see Listado::respuesta()}) con las filas en `regiones`.
     */
    public function listaRegiones(Request $request)
    {
        $porPagina = (int) config('explorador.listado_por_pagina', 10);
        $pagina = Listado::pagina($request->input('page', 1));
        $busqueda = Listado::busqueda($request->input('search'));
        $orden = Listado::orden($request->input('sort'), ['nombre'], 'nombre');
        $direccion = Listado::direccion($request->input('dir'));

        $consulta = DB::connection('explora')
            ->table('regiones')
            ->select(
                'regiones.id',
                'regiones.nombre',
                DB::raw("(select GROUP_CONCAT(ld.nombre ORDER BY ld.nombre SEPARATOR ', ') ".self::DEPARTAMENTOS_ACTIVOS_DE_REGION.') as ndepartamento')
            );

        if ($busqueda !== '') {
            $patron = Listado::patronLike($busqueda);
            $consulta->where(function ($q) use ($patron) {
                $q->whereRaw('regiones.nombre LIKE ?'.Listado::ESCAPE_LIKE, [$patron])
                    ->orWhereRaw('exists (select 1 '.self::DEPARTAMENTOS_ACTIVOS_DE_REGION.' and ld.nombre like ?'.Listado::ESCAPE_LIKE.')', [$patron]);
            });
        }

        $consulta->orderBy('regiones.nombre', $direccion)->orderBy('regiones.id');

        $paginador = $consulta->paginate($porPagina, ['*'], 'page', $pagina);

        $filas = '';
        foreach ($paginador as $item) {
            $filas .= '<tr>'
                .'<td>'.e($item->nombre).'</td>'
                .'<td>'.e($item->ndepartamento).'</td>'
                .Listado::acciones([
                    ['funcion' => 'pregRegiones', 'etiqueta' => 'Preguntas', 'icono' => 'check-circle'],
                    ['funcion' => 'editarRegiones', 'etiqueta' => 'Editar', 'icono' => 'edit-2'],
                    ['funcion' => 'eliminarRegiones', 'etiqueta' => 'Eliminar', 'icono' => 'trash', 'peligro' => true],
                ], (int) $item->id)
                .'</tr>';
        }

        if ($filas === '') {
            $filas = '<tr><td colspan="3" class="text-center text-fade ev-vacio">No hay regiones que coincidan.</td></tr>';
        }

        return response()->json(Listado::respuesta($paginador, 'regiones', $filas, $orden, $direccion));
    }

    public function visualizacionDepartamento(Request $request)
    {
        $perPage = 10; // Número de posts por página
        $page = request()->get('page', 1);
        $search = request()->get('search');
        if (! is_numeric($page)) {
            $page = 1; // Establecer un valor predeterminado si no es numérico
        }

        $departamento = DB::connection('explora')
            ->table('departamento_descripcion')
            ->leftJoin('list_departamentos', 'list_departamentos.id', 'departamento_descripcion.departamento')
            ->where('departamento_descripcion.estado', 'ACTIVO')
            ->select('list_departamentos.nombre', 'list_departamentos.capital', 'departamento_descripcion.contenido', 'departamento_descripcion.id', 'departamento_descripcion.bandera');

        if ($search) {
            $departamento->where(function ($query) use ($search) {
                $query->where('nombre', 'LIKE', '%'.$search.'%')
                    ->orWhere('capital', 'LIKE', '%'.$search.'%');
            });
        }

        $ListDepartamento = $departamento->paginate($perPage, ['*'], 'page', $page);

        $tdTable = '';
        $x = ($page - 1) * $perPage + 1;

        foreach ($ListDepartamento as $i => $item) {
            if (! is_null($item)) {
                $tdTable .= $this->tarjetaDepartamento($item);
                $x++;
            }
        }

        $pagination = $ListDepartamento->links('admin.partials.paginador')->toHtml();

        $tdTableRegiones = '';
        $regiones = DB::connection('explora')
            ->table('regiones')
            ->leftJoin('list_departamentos', function ($join) {
                $join->on(DB::raw('FIND_IN_SET(list_departamentos.id, regiones.departamentos)'), '>', DB::raw('0'));
            })
            ->leftJoin('departamento_descripcion', 'list_departamentos.id', '=', 'departamento_descripcion.departamento')
            ->where('departamento_descripcion.estado', 'ACTIVO')
            ->select(
                'regiones.id',
                'regiones.nombre',
                DB::raw("GROUP_CONCAT(DISTINCT list_departamentos.nombre ORDER BY list_departamentos.nombre SEPARATOR ', ') AS ndepartamento")
            )
            ->groupBy('regiones.id', 'regiones.nombre')
            ->get();

        foreach ($regiones as $i => $item) {
            $tdTableRegiones .= $this->filaRegion($item);
            $x++;
        }

        return response()->json([
            'departamentos' => $tdTable,
            'regiones' => $tdTableRegiones,
            'links' => $pagination,
        ]);
    }

    /**
     * Arma el HTML de la tarjeta pública de un departamento (primera imagen + «nombre - capital» + 2 párrafos).
     *
     * Escapado: `nombre`, `capital`, la URL de la imagen y el extracto se imprimen con `e()`. El extracto sale del HTML
     * de CKEditor de `contenido`, pero se reduce a texto plano (strip_tags + decodificar entidades + recortar) y se
     * vuelve a escapar, así que NUNCA se emite HTML crudo de la base. Es `public` solo para poder probarlo aislado.
     *
     * @param  object  $item  Fila con `id`, `nombre`, `capital`, `contenido`, `bandera`.
     */
    public function tarjetaDepartamento(object $item): string
    {
        $regexImg = '/<img.*?src=["\'](.*?)["\'].*?>/i';
        preg_match($regexImg, $item->contenido, $coincidencias);

        if (! isset($coincidencias[0])) {
            preg_match($regexImg, $item->bandera, $coincidencias);
        }

        $urlPrimeraImagen = $coincidencias[1] ?? null;

        // Eliminar la primera etiqueta <img> solo si existe en el contenido
        if (isset($coincidencias[0])) {
            $contenido = str_replace($coincidencias[0], '', $item->contenido);
        } else {
            $contenido = $item->contenido;
        }

        // Extraer todos los párrafos
        $regexP = '/<p\b[^>]*>(.*?)<\/p>/i';
        preg_match_all($regexP, $contenido, $parrafos);

        $parrafosHTML = ''; // Variable para acumular los párrafos procesados
        $contador = 0; // Contador para limitar a 2 párrafos

        if (! empty($parrafos[1]) && is_array($parrafos[1])) { // Verificamos que haya contenido
            foreach ($parrafos[1] as $p) {
                // Limpiar el contenido y verificar que no esté vacío
                // Se decodifican las entidades (&nbsp;, &aacute;…) para recortar texto real y luego se
                // escapa con e() al imprimir: el extracto es texto plano, nunca HTML.
                $textoSinEtiquetas = html_entity_decode(strip_tags($p), ENT_QUOTES | ENT_HTML5, 'UTF-8');
                $textoLimpio = trim(preg_replace('/\s+/', ' ', $textoSinEtiquetas)); // Quitar espacios extras

                if (! empty($textoLimpio)) { // Verificar que el párrafo no esté vacío
                    $textoRecortado = mb_substr($textoLimpio, 0, 200); // Recortar a 200 caracteres (sin partir tildes)
                    $parrafosHTML .= '<p>'.e($textoRecortado).'...</p>'; // Añadir al resultado con puntos suspensivos
                    $contador++;
                }

                // Detener el bucle después de procesar 2 párrafos
                if ($contador >= 2) {
                    break;
                }
            }
        }

        // Si no hay contenido válido, mostrar un mensaje predeterminado
        if (empty($parrafosHTML)) {
            $parrafosHTML = '<p>No hay descripción disponible.</p>';
        }

        return '<div class="col-lg-6" onclick="mostrarInformacionDepartamento('.$item->id.')">
            <div class="card animated bounce">
                <div class="row g-0 align-items-center">
                    <div class="col-md-4 ev-card-media">
                        <img src="'.e($urlPrimeraImagen).'" class="card-img" alt="...">
                    </div>
                    <div class="col-md-8">
                        <div class="card-body">
                            <h5 class="card-title fw-600">'.e($item->nombre).' - '.e($item->capital).'</h5>
                            <div class="ev-justificado">'.$parrafosHTML.'</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>';
    }

    /**
     * Arma el HTML de una fila de región del panel lateral (nombre y departamentos que la componen), con `e()`.
     *
     * @param  object  $item  Fila con `id`, `nombre`, `ndepartamento`.
     */
    public function filaRegion(object $item): string
    {
        return '<div onclick="mostrarInformacionRegiones('.$item->id.')" class="d-flex pb-15 mb-15 bb-1 bb-dashed border-primary ev-region-fila">
                        <div class="ev-region-icono">
                            <i class="cc QTUM"></i>
                        </div>
                        <div class="text-overflow ev-region-texto">
                            <a href="#">
                                <p class="mb-0 fw-600 text-overflow ev-region-nombre">'.e($item->nombre).'</p>
                                <p class="mb-0 fw-500 text-light ev-region-deptos">'.e($item->ndepartamento).'</p>
                            </a>
                        </div>
                    </div>';
    }

    public function VisualizacionPreguntas(Request $request)
    {
        $perPage = 4; // Número de posts por página
        $page = request()->get('page', 1);
        $dep = request()->get('id');
        $origen = request()->get('origen');
        if (! is_numeric($page)) {
            $page = 1; // Establecer un valor predeterminado si no es numérico
        }

        $departamento = DB::connection('explora')
            ->table('preguntas')
            ->where('origen_pregunta', $origen)
            ->where('departamento', $dep);

        $ListDepartamento = $departamento->paginate($perPage, ['*'], 'page', $page);

        $tdTable = '';
        $x = ($page - 1) * $perPage + 1;

        foreach ($ListDepartamento as $i => $item) {
            if (! is_null($item)) {
                if ($item->tipo_pregunta == 'multiple') {
                    $tdTable .= ' <div id="preg'.$item->id.'" class="col-xl-6 col-12">
                        <div class="box">
                            <div class="box-body">
                                <h5 class="box-title  mt-20 d-block mb-10">Pregunta.</h5>
                                <p class="text-gray-600">'.e($item->pregunta).'</p>
                            </div>
                            <div id="opcionesResp" style="margin: 15px;">';
                    $opciones = DB::connection('explora')
                        ->table('opciones_multiple')
                        ->where('pregunta', $item->id)
                        ->get();

                    foreach ($opciones as $opcion) {
                        $checcked = $opcion->correcta == 1 ? 'checked' : '';
                        $tdTable .= '<div class="input-group mb-1">
                            <span class="input-group-addon" style="width: 100%;text-align: left;">
                                <input type="checkbox" '.$checcked.' disabled id="addon_CheckboxOpcionesVis_'.($x - 1).'" >
                                <label for="addon_CheckboxVerFal_'.($x - 1).'">'.e($opcion->opcion).'</label>
                            </span>
                        </div>';
                    }
                    $tdTable .= '</div>
                            <div class="box-footer flexbox">
                                <div class="text-end flex-grow">
                                    <button onclick="deletePreg('.$item->id.')" class="btn btn-sm btn-warning"><i class="fa fa-trash-o"></i> Eliminar</button>
                                    <button onclick="editPreg('.$item->id.')" class="btn btn-sm btn-info"><i class="fa fa-pencil"></i> Editar</button>
                                </div>
                            </div>
                        </div>
                    </div>';
                } else {
                    $opciones = DB::connection('explora')
                        ->table('opciones_verfal')
                        ->where('pregunta', $item->id)
                        ->first();

                    $checkVed = '';
                    $checkFal = '';

                    if ($opciones->respuesta == 1) {
                        $checkVed = 'checked';
                        $checkFal = '';
                    } else {
                        $checkVed = '';
                        $checkFal = 'checked';
                    }

                    $tdTable .= ' <div id="preg'.$item->id.'" class="col-xl-6 col-12">
                        <div class="box">
                            
                            <div class="box-body">
                                <h5 class="box-title  mt-20 d-block mb-10">Pregunta</h5>
                                <p class="text-gray-600">'.e($item->pregunta).'</p>
                            </div>
                            <div id="opcionesRespVerFal" style="margin: 15px;">
                            <div class="input-group mb-1">
                                <span class="input-group-addon" style="width: 100%;text-align: left;">
                                    <input type="checkbox" '.$checkVed.' disabled id="addon_CheckboxOpcionesVis_0" >
                                    <label for="addon_CheckboxVerFal_0">Verdadero</label>
                                </span>
                            </div>

                            <div class="input-group mb-1">
                                <span class="input-group-addon" style="width: 100%;text-align: left;">
                                    <input type="checkbox" '.$checkFal.' disabled
                                        id="addon_CheckboxOpcionesVis_1" >
                                    <label for="addon_CheckboxOpcionesVis_1">Falso</label>
                                </span>
                            </div>
                            </div>
                           
                            <div class="box-footer flexbox">
                                 <div class="text-end flex-grow">
                                    <button onclick="deletePreg('.$item->id.')" class="btn btn-sm btn-warning"><i class="fa fa-trash-o"></i> Eliminar</button>
                                    <button onclick="editPreg('.$item->id.')" class="btn btn-sm btn-info"><i class="fa fa-pencil"></i> Editar</button>
                                </div>
                            </div>
                        </div>
                    </div>';
                }

                $x++;
            }
        }
        if ($origen == 'departamento') {
            $pagination = $ListDepartamento->links('admin.partials.paginador', ['clase' => 'pag2'])->toHtml();
        } else {
            $pagination = $ListDepartamento->links('admin.partials.paginador', ['clase' => 'pag2'])->toHtml();
        }

        return response()->json([
            'preguntas' => $tdTable,
            'links' => $pagination,
        ]);
    }

    public function listadoRegistros(Request $request)
    {
        $data = $request->all();
        $lista = Departamento::listDepartamentosRegistros($data);

        return response()->json($lista);
    }

    public function busquedaEtnias(Request $request)
    {
        $idEtnia = $request->input('idEtnia');
        $etnias = Departamento::busquedaEtnias($idEtnia);

        return response()->json($etnias);
    }

    public function busquedaPregunta(Request $request)
    {
        $idPreg = $request->input('idPreg');
        $pregunta = Departamento::busquedaPreguntas($idPreg);

        if ($pregunta->tipo_pregunta == 'multiple') {
            $opciones = Departamento::busquedaOpcionesPregunta($idPreg);
            $pregunta->opciones = $opciones;
        } else {
            $verlFal = Departamento::busquedaOpcionVerFal($idPreg);
            $pregunta->verFal = $verlFal->respuesta;
        }

        return response()->json($pregunta);
    }

    public function busquedaFestividad(Request $request)
    {
        $idFesti = $request->input('idFesti');
        $Festi = Departamento::busquedaFestividad($idFesti);

        return response()->json($Festi);
    }

    public function busquedaSitio(Request $request)
    {
        $idSitio = $request->input('idSitio');
        $sitio = Departamento::busquedaSitio($idSitio);

        return response()->json($sitio);
    }

    public function busquedaFauna(Request $request)
    {
        $idFauna = $request->input('idFauna');
        $fauna = Departamento::busquedaFauna($idFauna);

        return response()->json($fauna);
    }

    public function busquedaFlora(Request $request)
    {
        $idFlora = $request->input('idFlora');
        $flora = Departamento::busquedaFlora($idFlora);

        return response()->json($flora);
    }

    public function busquedaPersonaje(Request $request)
    {
        $idPersonaje = $request->input('idPersonaje');
        $personaje = Departamento::busquedaPersonaje($idPersonaje);

        return response()->json($personaje);
    }

    /**
     * Formularios del asistente de departamentos que guarda `guardarDepartamento`: `form_id` => [método del modelo,
     * campo oculto con el id de la fila de la sección].
     *
     * El campo oculto sirve para saber si el modelo hizo INSERT (el campo llega vacío) o UPDATE: en el primer caso el
     * modelo devuelve el id de la fila nueva, y se le devuelve al navegador para que un segundo «Guardar» de la misma
     * sección actualice en vez de insertar un duplicado.
     *
     * @var array<string, array{0: string, 1: string}>
     */
    private const FORMULARIOS_DEPARTAMENTO = [
        'historia' => ['GuardarHistoriaDepart', 'idHistoria'],
        'geografia' => ['GuardarGeografiaDepart', 'idGeografia'],
        'hidrografia' => ['GuardarHidrografiaDepart', 'idHidrografia'],
        'clima' => ['GuardarClimaDepart', 'idClima'],
        'demografia' => ['GuardarDemografiaDepart', 'idDemografia'],
        'etnografia' => ['GuardarEtnografiaDepart', 'idEtnografia'],
        'faunaflora' => ['GuardarFaunafloraDepart', 'idFauFlora'],
        'economia' => ['GuardarEconomiaDepart', 'idEconomia'],
        'cultura' => ['GuardarCulturaDepart', 'idCultura'],
        'gastronomia' => ['GuardarGastronomiaDepart', 'idGastronomia'],
        'capital' => ['GuardarCapitalDepart', 'idCapital'],
        'referencia' => ['GuardarReferenciaDepart', 'idReferencia'],
    ];

    /**
     * Guarda UNA sección del asistente de departamentos (la que indica `form_id`).
     *
     * Respuestas:
     *  - 200 `{success:true, ...}` solo si el modelo guardó; `descripcion` añade `idDepartamento` (entero) e `idRegistro`;
     *    las demás secciones añaden `idRegistro` (id de la fila de la sección, para reutilizarlo en el siguiente guardado).
     *  - 400 `{success:false, error}` si falta `form_id` o no se reconoce.
     *  - 422 `{success:false, error}` si una sección distinta de `descripcion` llega sin `idDepartamento`.
     *  - 500 `{success:false, error}` si el modelo falló. Los modelos capturan sus excepciones y devuelven un JsonResponse
     *    de error en lugar de lanzarlas; antes este método lo ignoraba y respondía `success:true`.
     */
    public function guardarDepartamento(Request $request)
    {
        $data = $request->all();
        $idFormulario = $data['form_id'] ?? null;

        if (! is_string($idFormulario) || $idFormulario === '') {
            return response()->json(['success' => false, 'error' => 'Falta el identificador del formulario (form_id).'], 400);
        }

        if ($idFormulario === 'descripcion') {
            $resultado = Departamento::GuardaeDescripcionDepart($data);

            // En alta devuelve el id de la nueva fila; en edición, el idDepartamento recibido. Un id no numérico (o 0)
            // es un fallo aunque el modelo no lanzara nada.
            $falla = $this->falloDeModelo($resultado, true);
            if ($falla !== null) {
                return $falla;
            }

            $idDepartamento = (int) $resultado;

            return response()->json([
                'success' => true,
                'idDepartamento' => $idDepartamento,
                // La fila de descripción ES el departamento: sirve para que el siguiente guardado actualice.
                'idRegistro' => $idDepartamento,
            ]);
        }

        if (! isset(self::FORMULARIOS_DEPARTAMENTO[$idFormulario])) {
            return response()->json(['success' => false, 'error' => 'Formulario no reconocido'], 400);
        }

        // Sin departamento el modelo insertaría una fila huérfana (departamento = NULL).
        if (! is_numeric($data['idDepartamento'] ?? null)) {
            return response()->json(['success' => false, 'error' => 'Guarda primero la Descripción del departamento.'], 422);
        }

        [$metodo, $campoId] = self::FORMULARIOS_DEPARTAMENTO[$idFormulario];
        $eraAlta = ! isset($data[$campoId]) || $data[$campoId] === '';
        $resultado = Departamento::$metodo($data);

        $falla = $this->falloDeModelo($resultado, true);
        if ($falla !== null) {
            return $falla;
        }

        if ($idFormulario === 'referencia') {
            // Flujo original: al guardar la referencia el registro pasa a COMPLETO. Este modelo devuelve `$request['idEtnia']`
            // (normalmente null), por eso aquí solo se vigila el JsonResponse de error y no un resultado «falsy».
            $falla = $this->falloDeModelo(Departamento::UpdateEstadoDepart($data), false);
            if ($falla !== null) {
                return $falla;
            }
        }

        return response()->json([
            'success' => true,
            // En alta el modelo devuelve el id de la fila nueva; en edición devuelve el idDepartamento (no es id de fila).
            'idRegistro' => $eraAlta ? (int) $resultado : (int) $data[$campoId],
        ]);
    }

    /**
     * Traduce el resultado de un método de guardado del modelo a una respuesta de error, o devuelve null si todo fue bien.
     *
     * Los métodos `Guardar*Depart` devuelven el id (insertGetId) o el `idDepartamento` si guardaron, o un JsonResponse
     * `{success:false, message}` HTTP 500 si capturaron una excepción.
     *
     * @param  mixed  $resultado  Lo que devolvió el modelo.
     * @param  bool  $exigirValor  true: un valor «falsy» o no numérico (null, false, '', 0) también es fallo. false: solo cuenta
     *                             el JsonResponse (para `UpdateEstadoDepart`, que devuelve un valor sin significado).
     */
    private function falloDeModelo(mixed $resultado, bool $exigirValor): ?JsonResponse
    {
        if ($resultado instanceof JsonResponse) {
            $datos = $resultado->getData(true);
            $mensaje = (string) ($datos['message'] ?? $datos['error'] ?? 'No se pudo guardar.');

            return response()->json(['success' => false, 'error' => $mensaje, 'message' => $mensaje], 500);
        }

        if ($exigirValor && (! $resultado || ! is_numeric($resultado))) {
            return response()->json(['success' => false, 'error' => 'No se pudo guardar la sección.'], 500);
        }

        return null;
    }

    public function guardarRegiones(Request $request)
    {
        $data = $request->all();
        $idFomulario = $data['form_id'];

        switch ($idFomulario) {
            case 'descripcion':

                $region = Regiones::GuardaeDescripcion($data);

                return response()->json(
                    [
                        'success' => true,
                        'idRegion' => $region,
                    ]
                );
            case 'historia':
                $region = Regiones::GuardarHistoria($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'geografia':
                $region = Regiones::GuardarGeografia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'hidrografia':
                $region = Regiones::GuardarHidrografia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'clima':
                $region = Regiones::GuardarClima($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'demografia':
                $region = Regiones::GuardarDemografia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'etnografia':
                $region = Regiones::GuardarEtnografia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'faunaflora':
                $region = Regiones::GuardarFaunaflora($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'economia':
                $region = Regiones::GuardarEconomia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'cultura':
                $region = Regiones::GuardarCultura($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'gastronomia':
                $region = Regiones::GuardarGastronomia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'festividades':
                $region = Regiones::GuardarFestividades($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'sitiosInteres':
                $region = Regiones::GuardarSitios($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'referencia':
                $region = Regiones::GuardarReferencia($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );

            default:
                return response()->json(['error' => 'Formulario no reconocido'], 400);
        }
    }

    public function guardarPreguntas(Request $request)
    {
        $data = $request->all();
        $pregunta = Departamento::GuardarPregunta($data);

        if ($pregunta) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function guardarEtnias(Request $request)
    {
        $data = $request->all();
        $etnia = Departamento::GuardarEtnias($data);
        if ($etnia) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function guardarFestividad(Request $request)
    {
        $data = $request->all();
        $festividad = Departamento::GuardarFestividad($data);
        if ($festividad) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function guardarSitios(Request $request)
    {
        $data = $request->all();
        $sitio = Departamento::GuardarSitio($data);
        if ($sitio) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function guardarFauna(Request $request)
    {
        $data = $request->all();
        $sitio = Departamento::GuardarFauna($data);
        if ($sitio) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function guardarFlora(Request $request)
    {
        $data = $request->all();
        $sitio = Departamento::GuardarFlora($data);
        if ($sitio) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function guardarPersonaje(Request $request)
    {
        $data = $request->all();
        $personaje = Departamento::GuardarPersonaje($data);
        if ($personaje) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function eliminarEtnias()
    {
        $idEtnia = request()->input('idEtnia');
        $festividad = Departamento::eliminarEtnias($idEtnia);
        if ($festividad) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function eliminarPreguntas()
    {
        try {
            $idPreg = request()->input('idPreg');

            // Verificar que $idPreg no sea nulo o vacío
            if (! $idPreg) {
                return response()->json(
                    [
                        'success' => false,
                        'message' => 'ID de pregunta no proporcionado',
                    ],
                    400
                );
            }

            // Intentar eliminar la pregunta
            $pregunta = DB::connection('explora')
                ->table('preguntas')
                ->where('id', $idPreg)
                ->delete();

            if ($pregunta) {
                return response()->json(
                    [
                        'success' => true,
                        'message' => 'Pregunta eliminada correctamente',
                    ]
                );
            } else {
                return response()->json(
                    [
                        'success' => false,
                        'message' => 'No se encontró la pregunta o no se pudo eliminar',
                    ],
                    404
                );
            }
        } catch (\Exception $e) {
            // Manejar cualquier error o excepción
            return response()->json(
                [
                    'success' => false,
                    'message' => 'Ocurrió un error al intentar eliminar la pregunta',
                    'error' => $e->getMessage(),
                ],
                500
            );
        }
    }

    public function eliminarDepartamento()
    {
        try {
            $idDepar = request()->input('idDepar');

            if (! $idDepar) {
                return response()->json(
                    [
                        'success' => false,
                        'message' => 'ID de departamento no proporcionado',
                    ],
                    400
                );
            }

            $pregunta = DB::connection('explora')
                ->table('departamento_descripcion')
                ->where('id', $idDepar)
                ->delete();

            if ($pregunta) {
                return response()->json(
                    [
                        'success' => true,
                        'message' => 'Departamento eliminado correctamente',
                    ]
                );
            } else {
                return response()->json(
                    [
                        'success' => false,
                        'message' => 'No se encontró el departamento o no se pudo eliminar',
                    ],
                    404
                );
            }
        } catch (\Exception $e) {
            // Manejar cualquier error o excepción
            return response()->json(
                [
                    'success' => false,
                    'message' => 'Ocurrió un error al intentar eliminar el departamento',
                    'error' => $e->getMessage(),
                ],
                500
            );
        }
    }

    public function eliminarRegiones()
    {
        try {
            $idReg = request()->input('idReg');

            if (! $idReg) {
                return response()->json(
                    [
                        'success' => false,
                        'message' => 'ID de la región no proporcionado',
                    ],
                    400
                );
            }

            $pregunta = DB::connection('explora')
                ->table('regiones')
                ->where('id', $idReg)
                ->delete();

            if ($pregunta) {
                return response()->json(
                    [
                        'success' => true,
                        'message' => 'Región eliminada correctamente',
                    ]
                );
            } else {
                return response()->json(
                    [
                        'success' => false,
                        'message' => 'No se encontró la región o no se pudo eliminar',
                    ],
                    404
                );
            }
        } catch (\Exception $e) {
            // Manejar cualquier error o excepción
            return response()->json(
                [
                    'success' => false,
                    'message' => 'Ocurrió un error al intentar eliminar la región',
                    'error' => $e->getMessage(),
                ],
                500
            );
        }
    }

    public function eliminarFestividad()
    {
        $idFesti = request()->input('idFesti');

        try {
            // Intenta eliminar la festividad
            $festividad = Departamento::eliminarFestividad($idFesti);

            // Verifica si la eliminación fue exitosa
            if ($festividad) {
                return response()->json([
                    'success' => true,
                    'message' => 'Festividad eliminada correctamente.',
                ]);
            }

            // Si no se eliminó correctamente
            return response()->json([
                'success' => false,
                'message' => 'No se pudo eliminar la festividad. Verifique el ID.',
            ], 400);
        } catch (\Exception $e) {
            // Maneja cualquier error inesperado
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al eliminar la festividad.',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    public function eliminarSitio()
    {
        $idSitio = request()->input('idSitio');
        $festividad = Departamento::eliminarSitio($idSitio);
        if ($festividad) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function eliminarFauna()
    {
        $idFauna = request()->input('idFauna');
        $festividad = Departamento::eliminarFauna($idFauna);
        if ($festividad) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function eliminarFlora()
    {
        $idFlora = request()->input('idFlora');
        $festividad = Departamento::eliminarFlora($idFlora);
        if ($festividad) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function eliminarPersonaje()
    {
        $idPersonaje = request()->input('idPersonaje');
        $personaje = Departamento::eliminarPersonaje($idPersonaje);
        if ($personaje) {
            return response()->json(
                [
                    'success' => true,
                ]
            );
        }
    }

    public function busquedaDepartamento()
    {

        $idDepartamento = request()->input('idDepartamento');

        $descripcion = Departamento::busquedaDescripcion($idDepartamento);

        $nombreDepartamento = Departamento::busDetDescripcion($descripcion->departamento);

        $historia = Departamento::busquedaHistoria($idDepartamento);
        $geografia = Departamento::busquedaGeografia($idDepartamento);
        $hidrografia = Departamento::busquedaHidrografia($idDepartamento);
        $clima = Departamento::busquedaClima($idDepartamento);
        $demografia = Departamento::busquedaDemografia($idDepartamento);
        $etnografia = Departamento::busquedaEtnografia($idDepartamento);
        $faunaFlora = Departamento::busquedaFaunaFlora($idDepartamento);
        $economia = Departamento::busquedaEconomia($idDepartamento);
        $cultura = Departamento::busquedaCultura($idDepartamento);
        $gastronomia = Departamento::busquedaGastronomia($idDepartamento);
        $capital = Departamento::busquedaCapital($idDepartamento);
        $referencia = Departamento::busquedaReferencia($idDepartamento);

        return response()->json(
            [
                'descripcion' => $descripcion,
                'nombreDepartamento' => $nombreDepartamento,
                'historia' => $historia,
                'geografia' => $geografia,
                'hidrografia' => $hidrografia,
                'clima' => $clima,
                'demografia' => $demografia,
                'etnografia' => $etnografia,
                'faunaFlora' => $faunaFlora,
                'economia' => $economia,
                'cultura' => $cultura,
                'gastronomia' => $gastronomia,
                'capital' => $capital,
                'referencia' => $referencia,
            ]
        );
    }

    public function buscaRegiones()
    {

        $idRegion = request()->input('idRegion');

        $descripcion = Regiones::busquedaDescripcion($idRegion);
        $historia = Regiones::busquedaHistoria($idRegion);
        $geografia = Regiones::busquedaGeografia($idRegion);
        $hidrografia = Regiones::busquedaHidrografia($idRegion);
        $clima = Regiones::busquedaClima($idRegion);
        $demografia = Regiones::busquedaDemografia($idRegion);
        $etnografia = Regiones::busquedaEtnografia($idRegion);
        $faunaFlora = Regiones::busquedaFaunaFlora($idRegion);
        $economia = Regiones::busquedaEconomia($idRegion);
        $cultura = Regiones::busquedaCultura($idRegion);
        $gastronomia = Regiones::busquedaGastronomia($idRegion);
        $festividad = Regiones::busquedaFestividad($idRegion);
        $sitios = Regiones::busquedaSitios($idRegion);
        $referencia = Regiones::busquedaReferencia($idRegion);

        return response()->json(
            [
                'descripcion' => $descripcion,
                'historia' => $historia,
                'geografia' => $geografia,
                'hidrografia' => $hidrografia,
                'clima' => $clima,
                'demografia' => $demografia,
                'etnografia' => $etnografia,
                'faunaFlora' => $faunaFlora,
                'economia' => $economia,
                'cultura' => $cultura,
                'gastronomia' => $gastronomia,
                'festividad' => $festividad,
                'sitios' => $sitios,
                'referencia' => $referencia,
            ]
        );
    }
}
