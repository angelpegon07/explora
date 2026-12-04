<?php

namespace App\Support;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Intérprete local del chat: cuando las reglas de {@see ConsultaChat} no hallan ningún lugar, le pide a un Ollama en
 * esta misma máquina (`config('chat.url')`, por defecto `qwen3.5:4b`) un JSON `{lugar, categoria, respuesta}`:
 * o bien CLASIFICA la frase en un lugar y una categoría, o bien, si no nombra ningún lugar de las fichas, contesta con
 * una frase corta a lo que el niño escribió.
 *
 * Garantías:
 *  - Cuando hay un lugar real, el modelo NO redacta: la respuesta sale de la ficha y `respuesta` se ignora (lo decide
 *    {@see ConsultaChat}). De `lugar` se leen ≤ 80 caracteres y `categoria` es una clave conocida o null.
 *  - `respuesta` solo se usa si no hay lugar; se limpia (sin HTML ni caracteres de control, ≤ 400 caracteres).
 *  - Nunca se llama a un servicio de internet: solo a `config('chat.url')`.
 *  - Ollama apagado, lento o con basura → null y se queda la respuesta de reglas. Tras un fallo de conexión, de tiempo
 *    o de HTTP se deja una marca en caché durante {@see self::SEGUNDOS_APAGADO} segundos para no hacer esperar a cada
 *    niño. Un contenido que no es JSON usable solo descarta esa frase: no deja marca.
 */
final class IntencionOllama
{
    /** Clave de caché con la que se recuerda que Ollama falló hace poco. */
    private const CLAVE_APAGADO = 'chat.ollama.apagado';

    /** Segundos que dura la marca de fallo (mientras tanto no se intenta ninguna petición). */
    private const SEGUNDOS_APAGADO = 60;

    /** Máximo de caracteres de la consulta que se envía al modelo. */
    private const MAX_CONSULTA = 300;

    /** Máximo de caracteres del lugar que se acepta del modelo. */
    private const MAX_LUGAR = 80;

    /** Máximo de caracteres de la frase de `respuesta` que se acepta del modelo. */
    private const MAX_RESPUESTA = 400;

    /** Claves de categoría que el modelo puede devolver (las mismas de las fichas del chat). */
    private const CATEGORIAS = [
        'capital', 'clima', 'cultura', 'demografia', 'descripcion', 'economia', 'etnografia', 'fauna', 'flora',
        'festividad', 'gastronomia', 'geografia', 'hidrografia', 'historia', 'personajes', 'sitios',
    ];

    /**
     * Interpreta la frase con el modelo local.
     *
     * @param  string  $consulta  Frase cruda del niño.
     * @param  Collection<int, \App\Models\Explora\Departamento>  $departamentos  Filas con `nombre` y `capital`; sirven
     *                                                                              de lista en el prompt.
     * @return array{lugar: string, categoria: string|null, respuesta: string|null}|null Pista, o null si no hay
     *                                                                                    (apagado, fallo o JSON vacío).
     */
    public static function pista(string $consulta, Collection $departamentos, array $historial = []): ?array
    {
        if (! config('chat.ollama') || Cache::has(self::CLAVE_APAGADO)) {
            return null;
        }

        $cuerpo = [
            'model' => (string) config('chat.modelo'),
            'stream' => false,
            'think' => false,
            'format' => 'json',
            'keep_alive' => '10m',
            'options' => ['temperature' => 0.1, 'num_predict' => 200], // Caben 1 o 2 frases de `respuesta`.
            'messages' => [
                ['role' => 'system', 'content' => self::instrucciones($departamentos)],
                ['role' => 'user', 'content' => self::mensajeUsuario($consulta, $historial)],
            ],
        ];

        try {
            $respuesta = self::enviar($cuerpo);
            if ($respuesta->status() === 400) {
                // Un Ollama viejo no conoce `think` y rechaza la petición: se repite una vez sin ese campo.
                unset($cuerpo['think']);
                $respuesta = self::enviar($cuerpo);
            }
        } catch (\Throwable) {
            // ConnectionException (apagado, rechazado o tiempo agotado) y cualquier otro fallo de transporte.
            return self::fallar();
        }

        if (! $respuesta->successful()) {
            return self::fallar(); // Error HTTP (modelo sin cargar, 5xx): Ollama no está en condiciones de ayudar.
        }

        $json = json_decode((string) $respuesta->body(), true);
        $contenido = is_array($json) ? ($json['message']['content'] ?? null) : null;
        $pista = is_string($contenido) ? json_decode($contenido, true) : null;
        if (! is_array($pista)) {
            // Un modelo pequeño devuelve a veces texto libre o JSON roto: es un fallo de ESA frase. No se marca el
            // servicio como apagado (apagaría la interpretación para todos los niños durante un minuto).
            return null;
        }

        return self::normalizarPista($pista);
    }

    /**
     * Hace el POST a `{url}/api/chat` con los tiempos de la configuración.
     *
     * @param  array<string, mixed>  $cuerpo  Cuerpo JSON de Ollama.
     */
    private static function enviar(array $cuerpo): Response
    {
        // `connectTimeout()` exige un entero: un 0.4 pasaría a 0, que en cURL NO limita la conexión. Por eso mínimo 1 s.
        return Http::connectTimeout((int) max(1, ceil((float) config('chat.conexion'))))
            ->timeout((float) config('chat.tiempo'))
            ->acceptJson()
            ->post(rtrim((string) config('chat.url'), '/').'/api/chat', $cuerpo);
    }

    /**
     * Deja la marca de fallo y un aviso fijo en el log. Nunca se registra la consulta del niño ni la respuesta.
     */
    private static function fallar(): ?array
    {
        Cache::put(self::CLAVE_APAGADO, true, self::SEGUNDOS_APAGADO);
        Log::warning('Ollama no respondió');

        return null;
    }

    /**
     * Reduce lo que dijo el modelo a la pista permitida: `lugar` corto, `categoria` conocida (o null) y `respuesta`
     * limpia (o null).
     *
     * @param  array<mixed>  $pista  JSON ya decodificado del contenido del modelo.
     * @return array{lugar: string, categoria: string|null, respuesta: string|null}|null null si no quedó ni lugar ni
     *                                                                                    respuesta.
     */
    private static function normalizarPista(array $pista): ?array
    {
        $lugar = is_string($pista['lugar'] ?? null) ? self::sinControl($pista['lugar']) : '';
        $lugar = trim(mb_substr($lugar, 0, self::MAX_LUGAR));
        $respuesta = is_string($pista['respuesta'] ?? null) ? self::limpiarRespuesta($pista['respuesta']) : null;
        if ($lugar === '' && $respuesta === null) {
            return null;
        }

        $categoria = is_string($pista['categoria'] ?? null) ? mb_strtolower(trim($pista['categoria']), 'UTF-8') : '';

        return [
            'lugar' => $lugar,
            'categoria' => in_array($categoria, self::CATEGORIAS, true) ? $categoria : null,
            'respuesta' => $respuesta,
        ];
    }

    /**
     * Limpia la frase libre del modelo: sin HTML ni caracteres de control, espacios colapsados y, si pasa de
     * {@see self::MAX_RESPUESTA}, cortada en el último espacio (para no partir una palabra).
     *
     * @return string|null La frase, o null si quedó vacía.
     */
    private static function limpiarRespuesta(string $texto): ?string
    {
        // strip_tags quita las etiquetas; los `<` o `>` sueltos que queden también se eliminan por seguridad.
        $limpio = self::sinControl(str_replace(['<', '>'], ' ', strip_tags($texto)));
        if (mb_strlen($limpio) > self::MAX_RESPUESTA) {
            $corte = mb_substr($limpio, 0, self::MAX_RESPUESTA);
            $espacio = mb_strrpos($corte, ' ');
            $limpio = $espacio !== false ? mb_substr($corte, 0, $espacio) : $corte;
        }
        $limpio = trim($limpio);
        // Si el modelo cierra preguntándole al niño qué debe preguntar, se queda solo la frase que sí responde.
        $frases = preg_split('/(?<=[.!?])\s+/u', $limpio) ?: [];
        $afirmaciones = array_values(array_filter(
            $frases,
            fn ($f) => ! str_contains($f, '?') && ! str_contains($f, '¿')
        ));
        if ($afirmaciones !== []) {
            $limpio = trim(implode(' ', $afirmaciones));
        }

        return $limpio === '' ? null : $limpio;
    }

    /**
     * Consulta que se envía al modelo: sin caracteres de control, espacios colapsados y recortada.
     */
    private static function limpiarConsulta(string $consulta): string
    {
        return trim(mb_substr(self::sinControl($consulta), 0, self::MAX_CONSULTA));
    }

    /**
     * El mensaje de usuario: la frase nueva y, si hay, los turnos anteriores, para que una continuación se entienda.
     *
     * @param  array<int, array<string, mixed>>  $historial  Turnos `{rol: yo|chat, texto}` ya acotados.
     */
    private static function mensajeUsuario(string $consulta, array $historial): string
    {
        $consulta = self::limpiarConsulta($consulta);
        $lineas = [];
        foreach (array_slice($historial, -6) as $turno) {
            if (! is_array($turno)) {
                continue;
            }
            $texto = self::limpiarConsulta((string) ($turno['texto'] ?? ''));
            if ($texto === '') {
                continue;
            }
            $lineas[] = (($turno['rol'] ?? '') === 'chat' ? 'Chat' : 'Niño').': '.$texto;
        }
        if ($lineas === []) {
            return $consulta;
        }

        return "Conversación reciente:\n".implode("\n", $lineas)."\n\nMensaje nuevo: ".$consulta;
    }

    /**
     * Cambia los caracteres de control por espacios y colapsa los espacios.
     */
    private static function sinControl(string $texto): string
    {
        $limpio = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $texto) ?? '';

        return trim(preg_replace('/\s+/u', ' ', $limpio) ?? '');
    }

    /**
     * Mensaje de sistema: con un lugar de la lista el modelo solo clasifica (el PHP redacta con la ficha); en la
     * charla cotidiana redacta él 1 o 2 frases; si el tema no es de Explora o está fuera de lugar, corta con una
     * frase amable sin dar el dato.
     *
     * @param  Collection<int, \App\Models\Explora\Departamento>  $departamentos  Filas con `nombre` y `capital`.
     */
    private static function instrucciones(Collection $departamentos): string
    {
        $lugares = $departamentos
            ->map(fn ($d) => trim((string) $d->nombre).(trim((string) $d->capital) !== '' ? ' (capital: '.trim((string) $d->capital).')' : ''))
            ->filter()
            ->implode('; ');

        // Tres casos: ficha (el modelo solo clasifica), charla cotidiana (el modelo redacta) y límite (una frase, sin dato).
        return 'Eres el chat de Explora, para niños, sobre los departamentos de Colombia. Hablas en español y tuteas. '
            .'Devuelve solo JSON: {"lugar":"","categoria":"","respuesta":""}.'."\n\n"
            .'Lee el mensaje nuevo junto con la conversación reciente. Si continúa lo anterior '
            .'(aunque sea corto: «y la ciudad», «y ese», «también», «el otro», «y su capital»), '
            .'contesta esa continuación. No la trates como un tema nuevo.'."\n\n"
            ."Elige un solo caso:\n"
            .'- Nombra un departamento, una capital, un sitio, una fiesta, un personaje, un animal o una planta de la lista: '
            .'llena "lugar" (Valledupar es un lugar; no hace falta escribir Cesar) y "categoria" con una de: '
            .implode(', ', self::CATEGORIAS).', o vacía. Deja "respuesta" vacía. No inventes datos.'."\n"
            .'- Habla de los departamentos, las capitales, las ciudades, el mapa, cuál mirar, cuál prefiere, '
            .'comparar, seguir la charla, o es conversación cotidiana (ánimo, gracias, chiste inocente, qué sabes): '
            .'deja lugar y categoría vacíos y escribe en "respuesta" 1 o 2 frases que contesten eso. '
            .'Puedes decir que cada departamento del mapa tiene su capital y algo distinto. '
            .'Nunca digas que ese tema no entra. No inventes datos de un departamento.'."\n"
            .'- Solo si el tema es ajeno a Explora (otros países, tareas, noticias, deportes, resultados, datos que no están '
            .'en la lista) o está fuera de lugar (groserías, violencia, temas de adultos): deja lugar y categoría vacíos '
            .'y escribe en "respuesta" UNA frase: este chat es para conocer los departamentos de Colombia y ese tema no entra aquí. '
            .'No des el dato. No expliques el tema. No nombres un departamento ni una capital.'."\n\n"
            .'No cierres con una pregunta. No le digas cómo debe preguntar.'."\n\n"
            .'Departamentos y capitales: '.$lugares.'.';
    }
}
