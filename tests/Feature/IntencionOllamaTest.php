<?php

namespace Tests\Feature;

use App\Support\ConsultaChat;
use GuzzleHttp\Promise\PromiseInterface;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Intérprete local del chat (App\Support\IntencionOllama) a través de POST /api/v1/chat.
 *
 * Usa la base MySQL local `explora` (solo lectura), igual que ConsultaChatTest. Ollama NO debe estar en marcha:
 * todas las peticiones salen por `Http::fake` y `Http::preventStrayRequests()` rompe cualquier otra.
 */
class IntencionOllamaTest extends TestCase
{
    /** Todas las frases de respaldo de las reglas (los «huecos» que el intérprete local puede sustituir). */
    private static function respaldos(): array
    {
        return array_merge(
            ConsultaChat::RESPUESTA_GENERAL,
            ConsultaChat::RESPUESTA_PREGUNTA,
            ConsultaChat::RESPUESTA_CHISTE,
            ConsultaChat::RESPUESTA_GUSTO
        );
    }

    /** Frase con errores de ortografía que las reglas no resuelven («cpital», «csar»). */
    private const FRASE_ROTA = 'kual es la cpital del csar';

    protected function setUp(): void
    {
        parent::setUp();
        config(['chat.ollama' => true]);
        Cache::flush();
        Http::preventStrayRequests();
    }

    /** Respuesta de Ollama con `message.content` igual al texto dado. */
    private function ollama(string $contenido): PromiseInterface
    {
        return Http::response(['model' => 'qwen3.5:4b', 'message' => ['role' => 'assistant', 'content' => $contenido], 'done' => true]);
    }

    /** Sin la consulta del niño, el hueco de reglas es el esperado (conversacional, sin departamento). */
    private function assertHueco(array $j): void
    {
        $this->assertTrue($j['ok']);
        $this->assertNull($j['departamento']);
        $this->assertNull($j['categoria']);
        $this->assertContains($j['texto'], self::respaldos());
    }

    /** El modelo devuelve un lugar válido: se contesta con la ficha, no con el texto del modelo. */
    public function test_la_pista_valida_se_responde_con_la_ficha(): void
    {
        Http::fake(['127.0.0.1:11434/*' => $this->ollama('{"lugar":"Cesar","categoria":"capital"}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('Cesar', $j['departamento']);
        $this->assertSame('capital', $j['categoria']);
        $this->assertNotSame('', trim((string) $j['texto']));
        $this->assertSame($j['texto'], strip_tags($j['texto']));
        $this->assertNotContains($j['texto'], self::respaldos());

        // Petición esperada: modelo y bandera del contrato, solo contra el Ollama local.
        Http::assertSent(function (Request $r) {
            return $r->url() === 'http://127.0.0.1:11434/api/chat'
                && $r['model'] === 'qwen3.5:4b'
                && $r['stream'] === false
                && $r['think'] === false
                && $r['format'] === 'json'
                && $r['messages'][1]['content'] === self::FRASE_ROTA;
        });
    }

    /** Un lugar que no existe no cambia nada y el texto del modelo no se muestra. */
    public function test_un_lugar_inventado_deja_la_respuesta_de_reglas(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"Narnia","categoria":"clima"}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertHueco($j);
        $this->assertStringNotContainsString('Narnia', json_encode($j));
    }

    /** Ollama apagado (ConnectionException): sigue 200 con las reglas y no se vuelve a intentar durante un rato. */
    public function test_ollama_apagado_deja_la_respuesta_de_reglas(): void
    {
        $intentos = 0;
        Http::fake(function () use (&$intentos) {
            $intentos++;
            throw new ConnectionException('cURL error 7: Failed to connect');
        });

        $this->assertHueco($this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json());
        $this->assertTrue(Cache::has('chat.ollama.apagado'));

        // Con la marca puesta no hay una segunda petición.
        $this->assertHueco($this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json());
        $this->assertSame(1, $intentos);
    }

    /** Con el intérprete apagado por configuración, ninguna frase toca la red. */
    public function test_con_ollama_desactivado_no_hay_peticiones(): void
    {
        config(['chat.ollama' => false]);
        Http::fake();

        foreach (['hola', 'qué hay en valledupar', self::FRASE_ROTA] as $consulta) {
            $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk();
        }

        Http::assertNothingSent();
    }

    /**
     * Sin tocar `config()`: la configuración real de las pruebas (phpunit.xml fuerza CHAT_OLLAMA=false) apaga el
     * intérprete. Si la cadena «false» se leyera como true, la petición saldría a la red y `preventStrayRequests` fallaría.
     */
    public function test_phpunit_xml_apaga_ollama_sin_config_manual(): void
    {
        // Se rehace la aplicación para descartar el `config(['chat.ollama' => true])` de setUp y releer el entorno.
        $this->refreshApplication();
        Cache::flush();
        Http::preventStrayRequests();

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'xyz'])->assertOk()->json();

        $this->assertHueco($j);
    }

    /** Con el intérprete encendido, lo que las reglas ya resuelven tampoco llama a Ollama. */
    public function test_lo_que_las_reglas_resuelven_no_toca_la_red(): void
    {
        Http::fake();

        $hola = $this->postJson('/api/v1/chat', ['consulta' => 'hola'])->assertOk()->json();
        $this->assertStringContainsString('Hola', $hola['texto']);

        $this->assertSame('Cesar', $this->postJson('/api/v1/chat', ['consulta' => 'qué hay en Valledupar'])->assertOk()->json('departamento'));
        $this->assertSame('Antioquia', $this->postJson('/api/v1/chat', ['consulta' => 'capital de Antioquia'])->assertOk()->json('departamento'));

        Http::assertNothingSent();
    }

    /** Texto libre del modelo sin JSON usable: se ignora por completo y no se muestra. */
    public function test_el_texto_libre_del_modelo_se_descarta(): void
    {
        Http::fake(['*' => $this->ollama('te cuento un secreto')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertHueco($j);
        $this->assertStringNotContainsString('secreto', json_encode($j));
        // Es un fallo de esa frase, no del servicio: no se marca Ollama como apagado.
        $this->assertFalse(Cache::has('chat.ollama.apagado'));
    }

    /** Un error HTTP del servicio (p. ej. 500) sí lo marca como apagado. */
    public function test_un_error_http_marca_ollama_como_apagado(): void
    {
        Http::fake(['*' => Http::response('boom', 500)]);

        $this->assertHueco($this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json());
        $this->assertTrue(Cache::has('chat.ollama.apagado'));
    }

    /** Sin lugar, la frase del modelo es lo que ve el niño: exacta, como conversación y sin el hueco de reglas. */
    public function test_sin_lugar_se_muestra_la_respuesta_del_modelo(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"Sé de los departamentos de Colombia."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'que sabes?'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('Sé de los departamentos de Colombia.', $j['texto']);
        $this->assertNull($j['departamento']);
        $this->assertNull($j['categoria']);
        $this->assertNull($j['titulo']);
        $this->assertSame([], $j['lista']);
        $this->assertStringNotContainsString('De eso no tengo datos', $j['texto']);

        // El prompt pide ahora `respuesta` y deja espacio para dos frases.
        Http::assertSent(fn (Request $r) => $r['options']['num_predict'] === 200
            && str_contains($r['messages'][0]['content'], '"respuesta"'));
    }

    /** «me aburro» cae en el hueco general: con el modelo activo, la frase del modelo es la conversación. */
    public function test_me_aburro_se_responde_con_la_frase_del_modelo(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"Podemos mirar el mapa un rato."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'me aburro'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('Podemos mirar el mapa un rato.', $j['texto']);
        $this->assertNull($j['departamento']);
        Http::assertSentCount(1);
    }

    /** Un tema que no es de Explora: una frase de límite del modelo, sin marcador ni año. */
    public function test_tema_fuera_de_explora_se_corta_con_una_frase_sin_dato(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"Este chat es para conocer los departamentos de Colombia y ese tema no entra aquí."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'quién ganó el mundial'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('Este chat es para conocer los departamentos de Colombia y ese tema no entra aquí.', $j['texto']);
        $this->assertNull($j['departamento']);
        $this->assertDoesNotMatchRegularExpression('/\d/', $j['texto']); // Ni marcador ni año.
    }

    /** «me gusta…» también pasa por el modelo: su frase reemplaza a la fija de gusto. */
    public function test_un_gusto_pasa_por_el_modelo(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"Qué bueno que te guste."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'me gusta el futbol'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('Qué bueno que te guste.', $j['texto']);
        $this->assertStringNotContainsString('De eso no tengo datos', $j['texto']);
        $this->assertNull($j['departamento']);
    }

    /** Un lugar que no está en las fichas («Narnia») pero con respuesta: se muestra la frase y nunca el lugar inventado. */
    public function test_lugar_inventado_con_respuesta_muestra_la_respuesta(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"Narnia","categoria":"","respuesta":"La Casa Blanca no está en Explora."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'Casa blanca'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('La Casa Blanca no está en Explora.', $j['texto']);
        $this->assertNull($j['departamento']);
        $this->assertStringNotContainsString('Narnia', json_encode($j));
    }

    /** La respuesta se limpia: sin HTML ni caracteres de control, y se recorta a 400 en un espacio. */
    public function test_la_respuesta_se_limpia_y_se_recorta(): void
    {
        $larga = str_repeat('palabra ', 80); // 640 caracteres
        Http::fake(['*' => $this->ollama(json_encode(['lugar' => '', 'respuesta' => "<b>Hola</b>\x07 niño. ".$larga]))]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertStringStartsWith('Hola niño. palabra', $j['texto']);
        $this->assertSame($j['texto'], strip_tags($j['texto']));
        $this->assertLessThanOrEqual(400, mb_strlen($j['texto']));
        $this->assertStringEndsWith('palabra', $j['texto']);
    }

    /** Una respuesta que queda vacía tras limpiarla equivale a no tener nada: se queda el hueco de reglas. */
    public function test_respuesta_vacia_deja_la_respuesta_de_reglas(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"<br> "}')]);

        $this->assertHueco($this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json());
    }

    /** Con un lugar real manda la ficha: la `respuesta` del modelo se ignora aunque venga. */
    public function test_con_lugar_real_la_respuesta_del_modelo_se_ignora(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"Cesar","categoria":"","respuesta":"te cuento un secreto"}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertSame('Cesar', $j['departamento']);
        $this->assertStringNotContainsString('secreto', json_encode($j));
    }

    /** JSON válido con texto libre extra: con lugar real solo cuentan `lugar` y `categoria`; una categoría desconocida se ignora. */
    public function test_solo_se_leen_lugar_y_categoria(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"Cesar","categoria":"inventada","respuesta":"te cuento un secreto"}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertSame('Cesar', $j['departamento']);
        $this->assertSame('descripcion', $j['categoria']);
        $this->assertStringNotContainsString('secreto', json_encode($j));
    }

    /** Un Ollama viejo rechaza `think` con 400: se reintenta una vez sin ese campo. */
    public function test_reintenta_sin_think_si_ollama_responde_400(): void
    {
        Http::fake(['*' => Http::sequence()
            ->push(['error' => 'think no soportado'], 400)
            ->push(['message' => ['content' => '{"lugar":"Cesar","categoria":""}']]),
        ]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => self::FRASE_ROTA])->assertOk()->json();

        $this->assertSame('Cesar', $j['departamento']);
        Http::assertSentCount(2);
        Http::assertSent(fn (Request $r) => ! array_key_exists('think', $r->data()));
    }

    /** Una pregunta sobre departamentos no puede recibir el rechazo de «ese tema no entra», aunque el modelo lo diga. */
    public function test_pregunta_sobre_departamentos_no_se_rechaza(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"Este chat es para conocer los departamentos de Colombia y ese tema no entra aquí."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'Qué departamento busco?'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertNull($j['departamento']);
        $this->assertStringNotContainsString('no entra', $j['texto']);
        $this->assertStringContainsString('departamento', $j['texto']);
    }

    /** Una continuación corta se entiende con el turno anterior, y ese turno viaja en la petición al modelo. */
    public function test_continuacion_usa_el_historial(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"La capital es la ciudad principal de ese departamento."}')]);

        $j = $this->postJson('/api/v1/chat', [
            'consulta' => 'y la ciudad?',
            'historial' => [
                ['rol' => 'yo', 'texto' => 'Cuál es el departamento más lindo?'],
                ['rol' => 'chat', 'texto' => 'Cada departamento tiene su propia belleza.'],
            ],
        ])->assertOk()->json();

        $this->assertSame('La capital es la ciudad principal de ese departamento.', $j['texto']);
        Http::assertSent(fn (Request $r) => str_contains((string) $r['messages'][1]['content'], 'departamento más lindo')
            && str_contains((string) $r['messages'][1]['content'], 'y la ciudad?'));
    }

    /** Un tema ajeno no puede colar un departamento o una capital que el niño no escribió. */
    public function test_tema_ajeno_no_cuela_un_lugar(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"En Cali hay edificios blancos famosos."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'Casa blanca'])->assertOk()->json();

        $this->assertStringContainsString('no entra', $j['texto']);
        $this->assertStringNotContainsString('Cali', $j['texto']);
    }

    /** Si la charla sí es de departamentos, nombrar uno en la frase del modelo se conserva. */
    public function test_charla_de_departamentos_puede_nombrar_uno(): void
    {
        Http::fake(['*' => $this->ollama('{"lugar":"","categoria":"","respuesta":"A mucha gente le gusta Antioquia."}')]);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'Cuál es el departamento más lindo?'])->assertOk()->json();

        $this->assertSame('A mucha gente le gusta Antioquia.', $j['texto']);
    }
}
