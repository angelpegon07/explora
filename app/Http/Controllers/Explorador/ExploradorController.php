<?php

namespace App\Http\Controllers\Explorador;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Explorador de Colombia para estudiantes.
 *
 * Un recorrido por el país: se elige un departamento, se consulta su
 * contenido (fauna, flora, sitios, personajes, festividades) y se afronta
 * su reto. El avance se guarda en el navegador, porque los estudiantes no
 * tienen cuenta.
 *
 * No escribe en la base de datos. Las consultas evitan deliberadamente la
 * columna "contenido" en los listados, porque guarda las imágenes en base64
 * y pesa decenas de MB; sólo se lee al abrir una ficha concreta.
 */
class ExploradorController extends Controller
{
    /** Preguntas que se plantean en cada intento. */
    private const PREGUNTAS_POR_RETO = 10;

    /** Proporción de acierto necesaria para conquistar el departamento. */
    private const ACIERTOS_PARA_APROBAR = 0.6;

    /** Categorías del contenido: tabla y etiqueta visible. */
    private const CATEGORIAS = [
        'fauna' => ['tabla' => 'departamento_fauna_list',       'etiqueta' => 'Fauna'],
        'flora' => ['tabla' => 'departamento_flora_list',       'etiqueta' => 'Flora'],
        'sitios' => ['tabla' => 'departamento_sitios_list',      'etiqueta' => 'Sitios'],
        'personajes' => ['tabla' => 'departamento_personaje_list',   'etiqueta' => 'Personajes'],
        'festividades' => ['tabla' => 'departamento_festividad_list',  'etiqueta' => 'Festividades'],
    ];

    /**
     * Santander, Tolima y Bogotá no figuran en ninguna región de la tabla
     * "regiones", pese a ser andinos. Hasta que se corrija el dato, se
     * asignan aquí para que no queden fuera del mapa.
     */
    private const REGION_POR_DEFECTO = [
        27 => 'REGIÓN ANDINA',   // Santander
        29 => 'REGIÓN ANDINA',   // Tolima
        33 => 'REGIÓN ANDINA',   // Bogotá
    ];

    /** Color de cada región en el mapa. */
    private const COLORES = [
        'REGIÓN CARIBE' => '#F2B705',
        'REGIÓN ANDINA' => '#5BBF4A',
        'REGIÓN PACÍFICA' => '#1C92D2',
        'REGIÓN ORINOQUIA' => '#E8743B',
        'REGIÓN AMAZÓNICA' => '#7B61C9',
    ];

    public function mapa()
    {
        $departamentos = DB::connection('explora')
            ->table('list_departamentos')
            ->select('id', 'nombre', 'capital')
            ->orderBy('nombre')
            ->get()
            ->keyBy('id');

        $regiones = DB::connection('explora')
            ->table('regiones')
            ->select('id', 'nombre', 'departamentos')
            ->where('estado', 'ACTIVO')
            ->orderBy('nombre')
            ->get();

        // Un departamento puede pertenecer a dos regiones (Cauca y Nariño son
        // andinos y pacíficos a la vez). Para pintar el mapa hace falta un
        // único color, así que se queda con la primera región que lo nombra y
        // se recuerdan las demás para mostrarlas en la ficha.
        $regionDe = [];
        $todasLasRegionesDe = [];

        foreach ($regiones as $region) {
            foreach ($this->idsDeRegion($region->departamentos) as $idDep) {
                $todasLasRegionesDe[$idDep][] = $region->nombre;
                if (! isset($regionDe[$idDep])) {
                    $regionDe[$idDep] = $region->nombre;
                }
            }
        }

        foreach (self::REGION_POR_DEFECTO as $idDep => $nombreRegion) {
            if (! isset($regionDe[$idDep])) {
                $regionDe[$idDep] = $nombreRegion;
                $todasLasRegionesDe[$idDep][] = $nombreRegion;
            }
        }

        $conteos = $this->conteosPorDepartamento();
        $preguntas = $this->conteoPreguntas();

        $datos = [];
        foreach ($departamentos as $id => $dep) {
            $region = $regionDe[$id] ?? null;
            $datos[$id] = [
                'id' => $id,
                'nombre' => $dep->nombre,
                'capital' => $dep->capital,
                'region' => $region,
                'regiones' => array_values(array_unique($todasLasRegionesDe[$id] ?? [])),
                'color' => $region ? (self::COLORES[$region] ?? '#64708c') : '#64708c',
                'conteos' => $conteos[$id] ?? [],
                'total' => array_sum($conteos[$id] ?? []),
                'preguntas' => $preguntas[$id] ?? 0,
            ];
        }

        // El recuento va por pertenencia, no por el color asignado: Cauca y
        // Nariño son andinos y pacíficos, y el filtro del mapa resalta ambos,
        // así que la leyenda debe decir lo mismo que resalta.
        $resumenRegiones = [];
        foreach (self::COLORES as $nombre => $color) {
            $deEstaRegion = array_filter($datos, fn ($d) => in_array($nombre, $d['regiones'], true));
            $resumenRegiones[] = [
                'nombre' => $nombre,
                'corto' => trim(str_ireplace('REGIÓN', '', $nombre)),
                'color' => $color,
                'deps' => count($deEstaRegion),
                'fichas' => array_sum(array_column($deEstaRegion, 'total')),
            ];
        }

        return view('explorador.mapa', [
            'departamentos' => $datos,
            'resumenRegiones' => $resumenRegiones,
            'categorias' => self::CATEGORIAS,
            'totalFichas' => array_sum(array_column($datos, 'total')),
            'totalPreguntas' => array_sum(array_column($datos, 'preguntas')),
            'porReto' => self::PREGUNTAS_POR_RETO,
            'paraAprobar' => self::ACIERTOS_PARA_APROBAR,
        ]);
    }

    /**
     * Listado de una categoría para un departamento. Devuelve sólo id y
     * nombre: el contenido con las imágenes se pide ficha a ficha.
     */
    public function listado($departamento, $categoria)
    {
        $idDep = (int) $departamento;

        if (! isset(self::CATEGORIAS[$categoria]) || $idDep <= 0) {
            return response()->json(['error' => 'Categoría o departamento no válido'], 404);
        }

        // El listado recibe el id del departamento, pero las tablas de
        // contenido guardan el de departamento_descripcion.
        $idsDescripcion = DB::connection('explora')
            ->table('departamento_descripcion')
            ->where('departamento', $idDep)
            ->pluck('id');

        if ($idsDescripcion->isEmpty()) {
            return response()->json([
                'categoria' => $categoria,
                'etiqueta' => self::CATEGORIAS[$categoria]['etiqueta'],
                'items' => [],
            ]);
        }

        $filas = DB::connection('explora')
            ->table(self::CATEGORIAS[$categoria]['tabla'])
            ->select('id', 'nombre')
            ->whereIn('departamento', $idsDescripcion)
            ->orderBy('nombre')
            ->get();

        return response()->json([
            'categoria' => $categoria,
            'etiqueta' => self::CATEGORIAS[$categoria]['etiqueta'],
            'items' => $filas,
        ]);
    }

    /** Una ficha concreta, ya con su contenido (texto e imágenes). */
    public function ficha($categoria, $id)
    {
        $idFicha = (int) $id;

        if (! isset(self::CATEGORIAS[$categoria]) || $idFicha <= 0) {
            return response()->json(['error' => 'Ficha no encontrada'], 404);
        }

        $fila = DB::connection('explora')
            ->table(self::CATEGORIAS[$categoria]['tabla'])
            ->select('id', 'nombre', 'contenido')
            ->where('id', $idFicha)
            ->first();

        if (! $fila) {
            return response()->json(['error' => 'Ficha no encontrada'], 404);
        }

        return response()->json([
            'id' => $fila->id,
            'nombre' => $fila->nombre,
            'contenido' => $fila->contenido,
        ]);
    }

    /**
     * Las tablas de contenido no apuntan a list_departamentos, sino a
     * departamento_descripcion: su columna "departamento" guarda el id de
     * esa tabla intermedia. La correspondencia no es aritmética (la ficha
     * 8 es Antioquia, no la 4), así que se traduce con una consulta.
     *
     * @return array<int,int> id de descripción => id del departamento
     */
    private function mapaDescripcionADepartamento(): array
    {
        return DB::connection('explora')
            ->table('departamento_descripcion')
            ->pluck('departamento', 'id')
            ->map(fn ($v) => (int) $v)
            ->all();
    }

    /** Cuántas fichas tiene cada departamento, por categoría. */
    private function conteosPorDepartamento(): array
    {
        $traduccion = $this->mapaDescripcionADepartamento();
        $conteos = [];

        foreach (self::CATEGORIAS as $clave => $cat) {
            $filas = DB::connection('explora')
                ->table($cat['tabla'])
                ->select('departamento', DB::raw('COUNT(*) as n'))
                ->groupBy('departamento')
                ->get();

            foreach ($filas as $fila) {
                $idDep = $traduccion[(int) $fila->departamento] ?? null;
                if ($idDep === null) {
                    continue;
                }
                $conteos[$idDep][$clave] = ($conteos[$idDep][$clave] ?? 0) + (int) $fila->n;
            }
        }

        return $conteos;
    }

    /** "4,5,11" => [4, 5, 11] */
    private function idsDeRegion(?string $lista): array
    {
        return array_values(array_filter(array_map(
            fn ($x) => (int) trim($x),
            explode(',', (string) $lista)
        )));
    }

    /**
     * Reto de un departamento: preguntas con sus opciones, ya barajadas.
     *
     * No devuelve cuál es la correcta. El estudiante responde y el servidor
     * corrige en "comprobar": si la respuesta viajara en este JSON, bastaría
     * abrir las herramientas del navegador para verla.
     */
    public function reto($departamento)
    {
        $idDep = (int) $departamento;

        if ($idDep <= 0) {
            return response()->json(['error' => 'Departamento no válido'], 404);
        }

        $idsDescripcion = DB::connection('explora')
            ->table('departamento_descripcion')
            ->where('departamento', $idDep)
            ->pluck('id');

        if ($idsDescripcion->isEmpty()) {
            return response()->json(['preguntas' => []]);
        }

        $preguntas = DB::connection('explora')
            ->table('preguntas')
            ->select('id', 'pregunta', 'tipo_pregunta')
            ->where('origen_pregunta', 'departamentos')
            ->whereIn('departamento', $idsDescripcion)
            ->get();

        $deMultiple = $preguntas->where('tipo_pregunta', 'multiple')->pluck('id');
        $deVerfal = $preguntas->where('tipo_pregunta', 'verfal')->pluck('id');

        // Dos consultas para todas las opciones, en vez de una por pregunta.
        $opciones = $deMultiple->isEmpty()
            ? collect()
            : DB::connection('explora')
                ->table('opciones_multiple')
                ->select('id', 'pregunta', 'opcion', 'correcta')
                ->whereIn('pregunta', $deMultiple)
                ->get()
                ->groupBy('pregunta');

        $verfal = $deVerfal->isEmpty()
            ? collect()
            : DB::connection('explora')
                ->table('opciones_verfal')
                ->select('pregunta', 'respuesta')
                ->whereIn('pregunta', $deVerfal)
                ->get()
                ->keyBy('pregunta');

        $listas = [];

        foreach ($preguntas as $p) {
            if ($p->tipo_pregunta === 'multiple') {
                $suyas = $opciones[$p->id] ?? collect();
                // Una pregunta sin exactamente una correcta no se puede
                // calificar: se descarta en vez de mostrarla rota.
                if ($suyas->count() < 2 || $suyas->where('correcta', '1')->count() !== 1) {
                    continue;
                }
                // En los datos actuales la correcta cae en 2.ª o 3.ª posición
                // el 78 % de las veces; sin barajar, el patrón se aprende.
                $items = $suyas->shuffle()->map(fn ($o) => [
                    'id' => (int) $o->id,
                    'texto' => $o->opcion,
                ])->values();
            } else {
                if (! isset($verfal[$p->id])) {
                    continue;
                }
                $items = collect([
                    ['id' => 1, 'texto' => 'Verdadero'],
                    ['id' => 0, 'texto' => 'Falso'],
                ]);
            }

            $listas[] = [
                'id' => (int) $p->id,
                'enunciado' => $p->pregunta,
                'tipo' => $p->tipo_pregunta,
                'opciones' => $items,
            ];
        }

        shuffle($listas);

        return response()->json([
            'preguntas' => array_slice($listas, 0, self::PREGUNTAS_POR_RETO),
        ]);
    }

    /**
     * Califica las respuestas. Devuelve, por cada pregunta, si se acertó y
     * cuál era la correcta, para poder explicar el fallo.
     */
    public function comprobar(Request $peticion)
    {
        $respuestas = $peticion->input('respuestas');

        if (! is_array($respuestas) || ! $respuestas) {
            return response()->json(['error' => 'Sin respuestas'], 422);
        }

        // Un reto son 10 preguntas; más que eso no es un envío legítimo.
        $respuestas = array_slice($respuestas, 0, self::PREGUNTAS_POR_RETO, true);

        $ids = array_values(array_filter(array_map('intval', array_keys($respuestas))));
        if (! $ids) {
            return response()->json(['error' => 'Sin respuestas'], 422);
        }

        $tipos = DB::connection('explora')
            ->table('preguntas')
            ->select('id', 'tipo_pregunta')
            ->whereIn('id', $ids)
            ->get()
            ->keyBy('id');

        $correctasMultiple = DB::connection('explora')
            ->table('opciones_multiple')
            ->select('id', 'pregunta', 'opcion')
            ->whereIn('pregunta', $ids)
            ->where('correcta', '1')
            ->get()
            ->keyBy('pregunta');

        $correctasVerfal = DB::connection('explora')
            ->table('opciones_verfal')
            ->select('pregunta', 'respuesta')
            ->whereIn('pregunta', $ids)
            ->get()
            ->keyBy('pregunta');

        $detalle = [];
        $aciertos = 0;

        foreach ($respuestas as $idPregunta => $elegida) {
            $idPregunta = (int) $idPregunta;
            if (! isset($tipos[$idPregunta])) {
                continue;
            }

            if ($tipos[$idPregunta]->tipo_pregunta === 'multiple') {
                if (! isset($correctasMultiple[$idPregunta])) {
                    continue;
                }
                $correcta = $correctasMultiple[$idPregunta];
                $acerto = (int) $elegida === (int) $correcta->id;
                $texto = $correcta->opcion;
            } else {
                if (! isset($correctasVerfal[$idPregunta])) {
                    continue;
                }
                $valor = (int) $correctasVerfal[$idPregunta]->respuesta;
                $acerto = (int) $elegida === $valor;
                $texto = $valor === 1 ? 'Verdadero' : 'Falso';
            }

            if ($acerto) {
                $aciertos++;
            }

            $detalle[$idPregunta] = [
                'acerto' => $acerto,
                'correcta' => $texto,
            ];
        }

        $total = count($detalle);

        return response()->json([
            'aciertos' => $aciertos,
            'total' => $total,
            'aprobado' => $total > 0 && $aciertos / $total >= self::ACIERTOS_PARA_APROBAR,
            'detalle' => $detalle,
        ]);
    }

    /** Cuántas preguntas tiene cada departamento, para anunciar el reto. */
    private function conteoPreguntas(): array
    {
        $traduccion = $this->mapaDescripcionADepartamento();

        $filas = DB::connection('explora')
            ->table('preguntas')
            ->select('departamento', DB::raw('COUNT(*) as n'))
            ->where('origen_pregunta', 'departamentos')
            ->groupBy('departamento')
            ->get();

        $conteos = [];
        foreach ($filas as $fila) {
            $idDep = $traduccion[(int) $fila->departamento] ?? null;
            if ($idDep === null) {
                continue;
            }
            $conteos[$idDep] = ($conteos[$idDep] ?? 0) + (int) $fila->n;
        }

        return $conteos;
    }
}
