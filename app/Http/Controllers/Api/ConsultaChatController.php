<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ConsultaChatRequest;
use App\Support\ConsultaChat;
use Illuminate\Http\JsonResponse;

/**
 * Chat de la portada (POST /api/v1/chat): clasifica la pregunta con reglas en PHP y responde con el contenido de la
 * ficha. Toda la lógica vive en {@see ConsultaChat} (solo reglas en PHP). `historial` se acepta por compatibilidad con
 * el cliente, pero no se usa: las continuaciones se resuelven con `departamento`.
 */
class ConsultaChatController extends Controller
{
    /**
     * @param  ConsultaChatRequest  $request  Cuerpo `{consulta, departamento?, historial?}` ya validado (422 si falta la consulta).
     * @return JsonResponse 200 con `ok: true` (contenido) u `ok: false` (mensaje + ejemplos).
     */
    public function __invoke(ConsultaChatRequest $request): JsonResponse
    {
        $datos = $request->validated();

        return response()->json(
            ConsultaChat::responder(
                (string) $datos['consulta'],
                $datos['departamento'] ?? null
            ),
            200,
            [],
            JSON_UNESCAPED_UNICODE
        );
    }
}
