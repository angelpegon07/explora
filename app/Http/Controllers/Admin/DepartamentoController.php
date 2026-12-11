<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin\Departamento;
use App\Models\Admin\Regiones;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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

        return view('admin.departamentos.gestionar', compact('bandera'));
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

    public function listaDepartamento(Request $request)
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
            ->select('list_departamentos.nombre', 'list_departamentos.capital', 'departamento_descripcion.estado_registro', 'departamento_descripcion.id');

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
                $estado = '<span class="badge badge-sm badge-success-light">COMPLETO</span>';
                if ($item->estado_registro == 'INCOMPLETO') {
                    $estado = '<span class="badge badge-sm badge-danger-light">INCOMPLETO</span>';
                }

                $tdTable .= '<tr>
                                <td>'.e($item->nombre).'</td>
                                <td class="ev-col-ocultable-movil">'.e($item->capital).'</td>
                                <td>'.$estado.'</td>
                                <td class="table-action min-w-100">
                                    <a onclick="pregDepartamento('.$item->id.');" title="Preguntas" aria-label="Preguntas" role="button" tabindex="0" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}" class="text-fade hover-primary"><i class="align-middle"
                                            data-feather="check-circle"></i></a>
                                    <a onclick="editarDepartamento('.$item->id.');" title="Editar" aria-label="Editar" role="button" tabindex="0" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}" class="text-fade hover-primary"><i class="align-middle"
                                            data-feather="edit-2"></i></a>
                                    <a onclick="eliminarDepartamento('.$item->id.');" title="Eliminar" aria-label="Eliminar" role="button" tabindex="0" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}" class="text-fade hover-primary"><i class="align-middle"
                                            data-feather="trash"></i></a>
                                </td>
                            </tr>';
                $x++;
            }
        }

        $pagination = $ListDepartamento->links('admin.partials.paginador')->toHtml();

        return response()->json([
            'departamentos' => $tdTable,
            'links' => $pagination,
        ]);
    }

    public function listaRegiones(Request $request)
    {

        $perPage = 10; // Número de posts por página
        $page = request()->get('page', 1);
        $search = request()->get('search');
        if (! is_numeric($page)) {
            $page = 1; // Establecer un valor predeterminado si no es numérico
        }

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
            ->groupBy('regiones.id', 'regiones.nombre');

        if ($search) {
            $regiones->where(function ($query) use ($search) {
                $query->where('regiones.nombre', 'LIKE', '%'.$search.'%')
                    ->orWhere('list_departamentos.nombre', 'LIKE', '%'.$search.'%');
            });
        }

        $ListRegiones = $regiones->paginate($perPage, ['*'], 'page', $page);

        $tdTable = '';
        $x = ($page - 1) * $perPage + 1;

        foreach ($ListRegiones as $i => $item) {
            if (! is_null($item)) {

                $tdTable .= '<tr>
                                <td>'.e($item->nombre).'</td>
                                <td>'.e($item->ndepartamento).'</td>
                                <td class="table-action min-w-100">
                                    <a onclick="pregRegiones('.$item->id.');" title="Preguntas" aria-label="Preguntas" role="button" tabindex="0" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}" class="text-fade hover-primary"><i class="align-middle"
                                            data-feather="check-circle"></i></a>
                                    <a onclick="editarRegiones('.$item->id.');" title="Editar" aria-label="Editar" role="button" tabindex="0" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}" class="text-fade hover-primary"><i class="align-middle"
                                            data-feather="edit-2"></i></a>
                                    <a onclick="eliminarRegiones('.$item->id.');" title="Eliminar" aria-label="Eliminar" role="button" tabindex="0" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}" class="text-fade hover-primary"><i class="align-middle"
                                            data-feather="trash"></i></a>
                                </td>
                            </tr>';
                $x++;
            }
        }

        $pagination = $ListRegiones->links('admin.partials.paginador')->toHtml();

        return response()->json([
            'regiones' => $tdTable,
            'links' => $pagination,
        ]);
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

    public function guardarDepartamento(Request $request)
    {
        $data = $request->all();
        $idFomulario = $data['form_id'];

        switch ($idFomulario) {
            case 'descripcion':

                $departamento = Departamento::GuardaeDescripcionDepart($data);

                return response()->json(
                    [
                        'success' => true,
                        'idDepartamento' => $departamento,
                    ]
                );
            case 'historia':
                $departamento = Departamento::GuardarHistoriaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'geografia':
                $departamento = Departamento::GuardarGeografiaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'hidrografia':
                $departamento = Departamento::GuardarHidrografiaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'clima':
                $departamento = Departamento::GuardarClimaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'demografia':
                $departamento = Departamento::GuardarDemografiaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'etnografia':
                $departamento = Departamento::GuardarEtnografiaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'faunaflora':
                $departamento = Departamento::GuardarFaunafloraDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'economia':
                $departamento = Departamento::GuardarEconomiaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'cultura':
                $departamento = Departamento::GuardarCulturaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'gastronomia':
                $departamento = Departamento::GuardarGastronomiaDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'capital':
                $departamento = Departamento::GuardarCapitalDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );
            case 'referencia':
                $departamento = Departamento::GuardarReferenciaDepart($data);
                $departamento = Departamento::UpdateEstadoDepart($data);

                return response()->json(
                    [
                        'success' => true,
                    ]
                );

            default:
                return response()->json(['error' => 'Formulario no reconocido'], 400);
        }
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
