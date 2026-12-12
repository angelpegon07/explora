<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Resumen de trabajo pendiente que muestra el Inicio del panel: qué departamentos y regiones necesitan atención.
 *
 * Las preguntas de un departamento cuelgan de `departamento_descripcion.id` (no del id de `list_departamentos`).
 * Solo lee la base `explora` (SELECT). Si no se puede consultar (tablas ausentes, base caída) devuelve null y la vista
 * muestra un aviso en lugar de romper el Inicio.
 */
final class ResumenContenido
{
    /** Cuántos departamentos pendientes se nombran en la lista (el resto se alcanza desde el listado filtrado). */
    public const MAXIMO_LISTADOS = 6;

    /**
     * @return array{
     *   departamentos: int, incompletos: int, sin_descripcion: int, sin_preguntas: int,
     *   regiones: int, regiones_sin_preguntas: int, preguntas: int,
     *   pendientes: list<array{id: int, nombre: string, motivos: list<string>}>
     * }|null
     */
    public static function calcular(): ?array
    {
        try {
            $db = DB::connection('explora');

            $activos = $db->table('departamento_descripcion as dd')
                ->join('list_departamentos as ld', 'ld.id', '=', 'dd.departamento')
                ->where('dd.estado', 'ACTIVO');

            $conPreguntas = $db->table('preguntas')->where('origen_pregunta', 'departamentos')->distinct()->pluck('departamento')->map(fn ($v) => (int) $v)->all();

            $filas = (clone $activos)->select('dd.id', 'ld.nombre', 'dd.estado_registro', 'dd.contenido')->orderBy('ld.nombre')->get();

            $incompletos = 0;
            $sinDescripcion = 0;
            $sinPreguntas = 0;
            $pendientes = [];
            foreach ($filas as $fila) {
                $motivos = [];
                if (strtoupper((string) $fila->estado_registro) !== 'COMPLETO') {
                    $incompletos++;
                    $motivos[] = 'Registro incompleto';
                }
                if (trim(strip_tags((string) $fila->contenido)) === '') {
                    $sinDescripcion++;
                    $motivos[] = 'Sin descripción';
                }
                if (! in_array((int) $fila->id, $conPreguntas, true)) {
                    $sinPreguntas++;
                    $motivos[] = 'Sin preguntas';
                }
                if ($motivos !== [] && count($pendientes) < self::MAXIMO_LISTADOS) {
                    $pendientes[] = ['id' => (int) $fila->id, 'nombre' => (string) $fila->nombre, 'motivos' => $motivos];
                }
            }

            $regionesConPreguntas = $db->table('preguntas')->where('origen_pregunta', 'regiones')->distinct()->pluck('departamento')->map(fn ($v) => (int) $v)->all();
            $idsRegiones = $db->table('regiones')->where('estado', 'ACTIVO')->pluck('id')->map(fn ($v) => (int) $v)->all();

            return [
                'departamentos' => $filas->count(),
                'incompletos' => $incompletos,
                'sin_descripcion' => $sinDescripcion,
                'sin_preguntas' => $sinPreguntas,
                'regiones' => count($idsRegiones),
                'regiones_sin_preguntas' => count(array_diff($idsRegiones, $regionesConPreguntas)),
                'preguntas' => (int) $db->table('preguntas')->count(),
                'pendientes' => $pendientes,
            ];
        } catch (Throwable) {
            return null;
        }
    }
}
