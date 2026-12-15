<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

/**
 * Validación de POST /api/v1/chat: `{consulta: string, departamento?: string|null}`.
 *
 * `consulta` es obligatoria (el middleware TrimStrings y ConvertEmptyStringsToNull convierten «   » en null, así que una
 * consulta en blanco también falla). `departamento` es el que el cliente recuerda de la conversación y es opcional.
 */
class ConsultaChatRequest extends FormRequest
{
    /**
     * El chat es público.
     *
     * @return bool Siempre true.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'consulta' => ['required', 'string', 'max:300'],
            'departamento' => ['nullable', 'string', 'max:100'],
            'historial' => ['nullable', 'array', 'max:6'],
            'historial.*.rol' => ['required', 'string', 'in:yo,chat'],
            'historial.*.texto' => ['required', 'string', 'max:200'],
        ];
    }

    /**
     * Responde 422 con `{status:'error', mensaje, campos}`; en `/api/v1` ErroresProblemJson lo convierte a RFC 9457.
     *
     * @throws HttpResponseException
     */
    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(response()->json([
            'status' => 'error',
            'mensaje' => 'Escribe tu pregunta para poder ayudarte.',
            'campos' => array_keys($validator->errors()->toArray()),
        ], 422, [], JSON_UNESCAPED_UNICODE));
    }
}
