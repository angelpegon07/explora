<?php

/**
 * Ajustes del chat de la portada (POST /api/v1/chat).
 *
 * El chat contesta con las fichas (reglas en PHP + Eloquent). Un Ollama LOCAL puede ayudar solo a INTERPRETAR la frase
 * cuando las reglas no hallaron ningún lugar (ver App\Support\IntencionOllama): nunca redacta lo que ve el niño y, si
 * está apagado o falla, se queda la respuesta de reglas.
 */
return [

    // Activa el intérprete local. Las pruebas lo fuerzan a false en phpunit.xml. Se usa filter_var porque el entorno
    // puede entregar la CADENA «false» y `(bool) "false"` sería true; así valen true, false, 1 y 0 (y el default true).
    'ollama' => filter_var(env('CHAT_OLLAMA', true), FILTER_VALIDATE_BOOLEAN),

    // Dirección del Ollama local, sin barra final. No se usa ningún servicio de internet.
    'url' => rtrim((string) env('OLLAMA_URL', 'http://127.0.0.1:11434'), '/'),

    // Modelo que clasifica la frase.
    'modelo' => (string) env('OLLAMA_MODELO', 'qwen3.5:4b'),

    // Segundos máximos de la respuesta completa.
    'tiempo' => (float) env('OLLAMA_TIEMPO', 8),

    // Segundos máximos para conectar: ENTERO (0 no limita nada; IntencionOllama usa al menos 1).
    'conexion' => (int) env('OLLAMA_CONEXION', 1),

];
