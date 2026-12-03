<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ConsultaChatRequest;
use App\Support\ConsultaChat;
use Illuminate\Http\JsonResponse;

/**
 * Chat de la portada (POST /api/v1/chat): clasifica la pregunta con reglas en PHP y responde con el contenido de la
 * ficha. Toda la lógica vive en {@see ConsultaChat}. Si las reglas no hallan lugar, un Ollama local (opcional,
 * `CHAT_OLLAMA`) interpreta la frase. Con un lugar de las fichas, el texto sale de la ficha; sin lugar, el niño
 * ve la frase corta del modelo. `historial` trae los turnos anteriores para las continuaciones.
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
                $datos['departamento'] ?? null,
                $datos['historial'] ?? []
            ),
            200,
            [],
            JSON_UNESCAPED_UNICODE
        );
    }
}
