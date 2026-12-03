<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ResumenDepartamento;
use Illuminate\Http\JsonResponse;

/**
 * Resumen ligero de un departamento para la tarjeta del mapa de la portada (GET /api/v1/departamentos/{id}/resumen).
 *
 * A diferencia de la ficha, no carga las 16 secciones: solo capital, población, clima, temperatura, extensión y un
 * extracto de texto plano (ver {@see ResumenDepartamento}). Caché de servidor con TTL `explora.resumen_cache_ttl`.
 * El 404 usa la misma forma `{error}` que la ficha; en `/api/v1` el middleware ErroresProblemJson lo convierte a RFC 9457.
 */
class ResumenDepartamentoController extends Controller
{
    /**
     * @param  int  $id  Id del departamento (list_departamentos.id); la ruta solo admite números de hasta 9 dígitos.
     * @return JsonResponse 200 con el resumen; 404 si el departamento no existe.
     */
    public function __invoke(int $id): JsonResponse
    {
        $resumen = ResumenDepartamento::obtener($id);

        if ($resumen === null) {
            return response()->json(
                ['error' => "No se encontraron registros para el departamento con ID: $id"],
                404,
                [],
                JSON_UNESCAPED_UNICODE
            );
        }

        return response()->json($resumen, 200, [], JSON_UNESCAPED_UNICODE);
    }
}
