<?php

namespace Tests\Feature;

use App\Models\Explora\Departamento;
use App\Support\ConsultaChat;
use Tests\TestCase;

/**
 * POST /api/v1/chat: chat de la portada con clasificador por reglas (sin IA, sin red).
 *
 * Usa la base MySQL local `explora` (solo lectura), igual que ResumenDepartamentoTest: comprueba el contrato de las dos
 * formas de respuesta (la ficha y la conversacional, ambas `ok: true`), el 422 RFC 9457, que ningún texto salga con HTML
 * y que el chat responda a cualquier mensaje sin ejemplos ni plantillas de consulta.
 */
class ConsultaChatTest extends TestCase
{
    /** Hay al menos texto o lista (la fila de la base podría estar vacía en alguna categoría). */
    private function assertConContenido(array $j): void
    {
        $this->assertTrue(
            ($j['texto'] !== null && $j['texto'] !== '') || $j['lista'] !== [],
            'texto y lista no pueden estar ambos vacíos'
        );
    }

    /** Ni el texto ni la lista llevan etiquetas HTML. */
    private function assertSinHtml(array $j): void
    {
        $this->assertSame($j['texto'] ?? '', strip_tags((string) ($j['texto'] ?? '')));
        foreach ($j['lista'] as $e) {
            $this->assertSame($e['nombre'], strip_tags($e['nombre']));
            $this->assertSame($e['detalle'], strip_tags($e['detalle']));
        }
    }

    /** «capital de antioquia»: ok, departamento real, categoría capital y texto plano. */
    public function test_capital_de_antioquia(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'capital de antioquia'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('Antioquia', $j['departamento']);
        $this->assertSame('capital', $j['categoria']);
        $this->assertSame('Capital de Antioquia', $j['titulo']);
        $this->assertNotSame('', (string) $j['texto']);
        $this->assertSinHtml($j);
        $this->assertSame(['ok', 'departamento', 'categoria', 'titulo', 'texto', 'lista'], array_keys($j));
    }

    /** «comida de boyaca»: sin tildes, gastronomía, y el nombre sale como está en la base (Boyacá). */
    public function test_comida_de_boyaca(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'comida de boyaca'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('gastronomia', $j['categoria']);
        $this->assertSame('Boyacá', $j['departamento']);
        $this->assertConContenido($j);
        $this->assertSinHtml($j);
    }

    /** Respuesta conversacional: ok true, forma de la ficha con departamento/categoría/título en null, sin lista. */
    private function assertConversacion(array $j): void
    {
        $this->assertTrue($j['ok']);
        $this->assertSame(['ok', 'departamento', 'categoria', 'titulo', 'texto', 'lista'], array_keys($j));
        $this->assertNotSame('', trim((string) $j['texto']));
        $this->assertSame([], $j['lista']);
        $this->assertArrayNotHasKey('ejemplos', $j);
        $this->assertSinHtml($j);
    }

    /** «hola»: ok true con un saludo, sin plantilla de consulta ni departamentos de ejemplo. */
    public function test_hola_sin_departamento(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'hola'])->assertOk()->json();

        $this->assertConversacion($j);
        $this->assertStringContainsString('Hola', $j['texto']);
        $this->assertStringNotContainsString('Antioquia', $j['texto']);
        $this->assertStringNotContainsString('ejemplos', $j['texto']);
        $this->assertNull($j['departamento']);
    }

    /** Agradecimientos, despedidas, presentación y respuestas cortas: texto exacto y nunca ejemplos. */
    public function test_gracias_adios_y_conversacion(): void
    {
        $casos = [
            'gracias' => 'gracias',
            'Muchas gracias!' => 'muchas gracias',
            'adiós' => 'adios',
            'chao' => 'chao',
            'hasta luego' => 'hasta luego',
            'nos vemos' => 'nos vemos',
            '¿Quién eres?' => 'quien eres',
            'cómo te llamas' => 'como te llamas',
            'qué puedes hacer' => 'que puedes hacer',
            'cómo vas' => 'como vas',
            '¿Cómo te va?' => 'como te va',
            'qué haces' => 'que haces',
            'Que haces' => 'que haces',
            'todo bien' => 'todo bien',
        ];
        foreach ($casos as $consulta => $clave) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertContains($j['texto'], (array) ConsultaChat::CONVERSACION[$clave], $consulta);
        }

        foreach (['holis', 'hey', 'hi', 'hello', 'buenas', 'buenos días', 'buenas tardes', 'buenas noches', '¿Qué tal?', 'qué más', 'cómo estás', 'como esta'] as $saludo) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $saludo])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertMatchesRegularExpression('/^¡(Hola|Buenas|Buenos días|Buenas tardes|Buenas noches)/u', $j['texto'], $saludo);
        }

        foreach (['bien', 'mal', 'si', 'no', 'jaja', 'jeje', 'ok', 'vale', 'listo'] as $corta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $corta])->assertOk()->json();
            $this->assertConversacion($j);
            foreach (['Antioquia', 'Boyacá', 'Huila', 'ejemplo', 'capital'] as $prohibida) {
                $this->assertStringNotContainsString($prohibida, $j['texto'], $corta);
            }
        }
    }

    /** La charla no repite siempre la misma frase: tras varios intentos aparece más de una variante. */
    public function test_la_charla_tiene_respuestas_variadas(): void
    {
        foreach (['hola', 'como vas', 'que haces', 'gracias'] as $consulta) {
            $textos = [];
            for ($i = 0; $i < 40; $i++) {
                $textos[$this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json('texto')] = true;
            }
            $this->assertGreaterThan(1, count($textos), $consulta);
            $this->assertEmpty(array_diff(array_keys($textos), ConsultaChat::CONVERSACION[$consulta]), $consulta);
        }
    }

    /** Un departamento recordado no cambia una frase de conversación. */
    public function test_conversacion_gana_al_departamento_recordado(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'gracias', 'departamento' => 'Antioquia'])->assertOk()->json();

        $this->assertConversacion($j);
        $this->assertContains($j['texto'], ConsultaChat::CONVERSACION['gracias']);
    }

    /** Solo el departamento: ok true con su descripción (no error ni ejemplos). */
    public function test_solo_departamento_responde_con_la_descripcion(): void
    {
        foreach (['antioquia', 'háblame de antioquia'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertTrue($j['ok'], $consulta);
            $this->assertSame('Antioquia', $j['departamento'], $consulta);
            $this->assertSame('descripcion', $j['categoria'], $consulta);
            $this->assertSame('Descripción de Antioquia', $j['titulo'], $consulta);
            $this->assertConContenido($j);
            $this->assertSinHtml($j);
            $this->assertArrayNotHasKey('ejemplos', $j);
        }
    }

    /** Solo la categoría: ok true con una pregunta natural, sin lista de ejemplos ni departamentos de muestra. */
    public function test_solo_categoria_pregunta_el_departamento(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'capital'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertNull($j['departamento']);
        $this->assertSame('capital', $j['categoria']);
        $this->assertSame('¿De qué departamento quieres saber la capital?', $j['texto']);
        $this->assertSame([], $j['lista']);
        foreach (['Antioquia', 'Boyacá', 'Huila'] as $prohibida) {
            $this->assertStringNotContainsString($prohibida, $j['texto']);
        }
        $this->assertArrayNotHasKey('ejemplos', $j);

        $clima = $this->postJson('/api/v1/chat', ['consulta' => 'clima'])->assertOk()->json();
        $this->assertSame('¿De qué departamento quieres saber el clima?', $clima['texto']);
    }

    /** Cualquier otro mensaje: ok true, frase corta sin «No entendí», sin ejemplos y sin departamentos de muestra. */
    public function test_mensaje_cualquiera_recibe_respuesta(): void
    {
        foreach (['me gusta el futbol', 'cuéntame un chiste', 'xyz'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta, 'departamento' => 'Antioquia'])->assertOk()->json();

            $this->assertConversacion($j);
            $this->assertStringNotContainsString('No entendí', $j['texto'], $consulta);
            $this->assertStringNotContainsString('Antioquia', $j['texto'], $consulta);
            $this->assertNull($j['departamento'], $consulta);
            $this->assertNull($j['categoria'], $consulta);
        }

        // Cada tipo de mensaje recibe su propia frase (no una plantilla única) y ninguna dice qué preguntar.
        $esperados = [
            'cuéntame un chiste' => ConsultaChat::RESPUESTA_CHISTE,
            'me gusta el futbol' => ConsultaChat::RESPUESTA_GUSTO,
            'xyz' => ConsultaChat::RESPUESTA_GENERAL,
            'quién es el rey de Francia' => ConsultaChat::RESPUESTA_PREGUNTA,
        ];
        foreach ($esperados as $consulta => $variantes) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertContains($j['texto'], $variantes, $consulta);
            $this->assertStringNotContainsString('Boyacá', $j['texto'], $consulta);
            $this->assertStringNotContainsString('Huila', $j['texto'], $consulta);
        }
    }

    /**
     * Sin IA: los temas ajenos a Explora reciben una redirección amable, y lo inapropiado, un rechazo claro.
     */
    public function test_temas_ajenos_se_redirigen_con_amabilidad(): void
    {
        $esperado = [
            'quién ganó el mundial' => 'De deportes no sé',
            'cuánto es 2 más 2' => 'De tareas y cuentas no sé',
            'quién es el presidente' => 'De política no sé',
            'dime una grosería' => 'Eso no es para este chat',
        ];
        foreach ($esperado as $consulta => $fragmento) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertStringContainsString($fragmento, $j['texto'], $consulta);
            $this->assertStringContainsString('Colombia', $j['texto'], $consulta);
        }
    }

    /**
     * Sin IA: emociones y preguntas sobre el chat reciben respuestas propias; «tengo hambre» no es la Guajira.
     */
    public function test_emociones_ayuda_y_hambre(): void
    {
        foreach (['estoy triste', 'me aburro', 'te quiero', 'eres un robot', 'tengo hambre', 'qué puedes hacer', 'ayuda', 'cómo juego'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertNull($j['departamento'], $consulta);
            $this->assertNotContains($j['texto'], array_merge(ConsultaChat::RESPUESTA_GENERAL, ConsultaChat::RESPUESTA_PREGUNTA), $consulta);
        }

        $ayuda = $this->postJson('/api/v1/chat', ['consulta' => 'ayuda'])->assertOk()->json();
        $this->assertStringContainsString('departamentos de Colombia', $ayuda['texto']);
    }

    /**
     * Sin IA: datos de Colombia que no dependen de un departamento, el mar y los apodos.
     */
    public function test_datos_generales_mar_y_apodos(): void
    {
        $esperado = [
            'cuál es el ave nacional' => 'cóndor',
            'cuándo fue la independencia' => '20 de julio',
            'cuál es el río más largo' => 'Magdalena',
            'qué departamentos tienen mar' => 'Chocó',
            'tiene mar el cauca' => 'sí tiene costa',
            'tiene mar boyacá' => 'no tiene costa',
            'quién fue simón bolívar' => 'Libertador',
            'qué es el eje cafetero' => 'Risaralda',
        ];
        foreach ($esperado as $consulta => $fragmento) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertStringContainsString($fragmento, $j['texto'], $consulta);
        }

        $this->assertSame('Valle del Cauca', $this->postJson('/api/v1/chat', ['consulta' => 'clima del valle'])->assertOk()->json('departamento'));
        $this->assertSame('Antioquia', $this->postJson('/api/v1/chat', ['consulta' => 'que flores hay en antioquia'])->assertOk()->json('departamento'));
        $this->assertSame('flora', $this->postJson('/api/v1/chat', ['consulta' => 'que flores hay en antioquia'])->assertOk()->json('categoria'));
    }

    /**
     * Sin IA: las cinco regiones tienen lista y fichas propias (no se confunden con un departamento).
     */
    public function test_regiones_tienen_ficha_propia(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'cuáles son las regiones'])->assertOk()->json();
        $this->assertConversacion($j);
        $this->assertStringContainsString('5 regiones', $j['texto']);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'háblame de la región Andina'])->assertOk()->json();
        $this->assertTrue($j['ok']);
        $this->assertNull($j['departamento']);
        $this->assertStringContainsString('Andina', $j['titulo']);
        $this->assertNotEmpty($j['lista']);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'comida de la región pacífica'])->assertOk()->json();
        $this->assertNull($j['departamento']);
        $this->assertSame('gastronomia', $j['categoria']);
        $this->assertStringContainsString('Pacífica', $j['titulo']);
    }

    /**
     * Sin IA: una palabra suelta se busca en los textos de las fichas; si es muy común, lo dice.
     */
    public function test_palabra_suelta_se_busca_en_las_fichas(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'bandeja paisa'])->assertOk()->json();
        $this->assertConversacion($j);
        $this->assertStringContainsString('Antioquia', $j['texto']);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'café'])->assertOk()->json();
        $this->assertStringContainsString('muchos departamentos', $j['texto']);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'cuál departamento es el más caliente'])->assertOk()->json();
        $this->assertStringContainsString('Todavía no sé comparar', $j['texto']);
    }

    /**
     * Sin IA: las preguntas generales sobre Explora se contestan con reglas, no con «no tengo ese dato».
     */
    public function test_preguntas_generales_se_contestan_con_reglas(): void
    {
        $total = Departamento::count();

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'cuántos departamentos hay'])->assertOk()->json();
        $this->assertConversacion($j);
        $this->assertStringContainsString('32 departamentos', $j['texto']);
        $this->assertStringContainsString((string) $total, $j['texto']);

        foreach (['cuál es la capital de Colombia', 'qué es la capital de colombia'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertStringContainsString('Bogotá', $j['texto'], $consulta);
        }

        foreach (['qué departamento me recomiendas', 'cuál me recomiendas para ver animales'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertConversacion($j);
            $this->assertContains($j['texto'], ConsultaChat::RESPUESTA_RECOMENDACION, $consulta);
        }
    }

    /** Respuesta de ficha de un lugar nombrado por su capital, sin HTML y con forma completa. */
    private function assertFichaDe(array $j, string $departamento, string $categoria): void
    {
        $this->assertTrue($j['ok']);
        $this->assertSame($departamento, $j['departamento']);
        $this->assertSame($categoria, $j['categoria']);
        $this->assertSame(['ok', 'departamento', 'categoria', 'titulo', 'texto', 'lista'], array_keys($j));
        $this->assertNotSame('', trim((string) $j['texto']));
        $this->assertSinHtml($j);
    }

    /** La capital sola, o dentro de una frase, lleva a la descripción del departamento con la frase de la capital. */
    public function test_valledupar_en_varias_frases(): void
    {
        foreach (['valledupar', 'qué hay en Valledupar', 'háblame de valledupar'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertFichaDe($j, 'Cesar', 'descripcion');
            $this->assertSame('Descripción de Cesar', $j['titulo'], $consulta);
            $this->assertStringStartsWith('Valledupar es la capital del Cesar.', $j['texto'], $consulta);
        }
    }

    /** Un saludo delante de la pregunta se conserva y la pregunta se contesta. */
    public function test_saludo_delante_de_una_pregunta(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'hola qué hay en valledupar'])->assertOk()->json();

        $this->assertFichaDe($j, 'Cesar', 'descripcion');
        $this->assertStringStartsWith('¡Hola! ', $j['texto']);
        $this->assertStringContainsString('Valledupar', $j['texto']);

        // «hola» a secas y la charla compuesta siguen siendo conversación.
        $solo = $this->postJson('/api/v1/chat', ['consulta' => 'hola'])->assertOk()->json();
        $this->assertContains($solo['texto'], ConsultaChat::CONVERSACION['hola']);

        $charla = $this->postJson('/api/v1/chat', ['consulta' => 'hola cómo estás'])->assertOk()->json();
        $this->assertConversacion($charla);
        $this->assertContains($charla['texto'], ConsultaChat::CONVERSACION['como estas']);
        $this->assertNull($charla['departamento']);
    }

    /** Las capitales reales salen de la columna `capital`: departamento correcto y frase de la capital. */
    public function test_capitales_reales(): void
    {
        $casos = [
            'medellin' => ['Antioquia', 'Medellín es la capital de Antioquia.'],
            'cartagena' => ['Bolívar', 'Cartagena de Indias es la capital de Bolívar.'],
            'san jose' => ['Guaviare', 'San José del Guaviare es la capital del Guaviare.'],
            'cali' => ['Valle del Cauca', 'Cali es la capital del Valle del Cauca.'],
            'pasto' => ['Nariño', 'Pasto es la capital de Nariño.'],
            'santa marta' => ['Magdalena', 'Santa Marta es la capital del Magdalena.'],
            'quibdo' => ['Chocó', 'Quibdó es la capital del Chocó.'],
        ];
        foreach ($casos as $consulta => [$departamento, $frase]) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertFichaDe($j, $departamento, 'descripcion');
            $this->assertStringStartsWith($frase, $j['texto'], $consulta);
        }
    }

    /** Con otro tema, la capital solo identifica el departamento: no se antepone su frase. */
    public function test_capital_con_otro_tema_no_antepone_la_frase(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'clima de valledupar'])->assertOk()->json();

        $this->assertFichaDe($j, 'Cesar', 'clima');
        $this->assertStringStartsNotWith('Valledupar es la capital', (string) $j['texto']);
    }

    /** Frases como tema («dónde queda», «qué se come») y un error de una letra en la capital. */
    public function test_temas_por_frase_y_errata(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'qué se come en pasto'])->assertOk()->json();
        $this->assertFichaDe($j, 'Nariño', 'gastronomia');

        // «Dónde queda» es descripción (no coordenadas); «geografía» y «ubicación» siguen siendo geografía.
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'dónde queda cali'])->assertOk()->json();
        $this->assertFichaDe($j, 'Valle del Cauca', 'descripcion');
        $this->assertStringStartsWith('Cali es la capital del Valle del Cauca.', $j['texto']);

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'ubicación de cali'])->assertOk()->json();
        $this->assertFichaDe($j, 'Valle del Cauca', 'geografia');

        $j = $this->postJson('/api/v1/chat', ['consulta' => 'valedupar'])->assertOk()->json();
        $this->assertFichaDe($j, 'Cesar', 'descripcion');
    }

    /** Un sitio de la ficha se cuenta a sí mismo, con su departamento, y sin HTML. */
    public function test_tayrona_cuenta_el_sitio(): void
    {
        foreach (['tayrona', 'parque tayrona'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertTrue($j['ok'], $consulta);
            $this->assertNotSame('', (string) $j['departamento'], $consulta);
            $this->assertSame('Magdalena', $j['departamento'], $consulta);
            $this->assertSame('sitios', $j['categoria'], $consulta);
            $this->assertStringContainsString('Tayrona', $j['titulo'], $consulta);
            $this->assertStringContainsString('Tayrona', $j['texto'], $consulta);
            $this->assertSinHtml($j);
        }

        // Con otro tema, el ítem solo da el departamento.
        $clima = $this->postJson('/api/v1/chat', ['consulta' => 'clima en tayrona'])->assertOk()->json();
        $this->assertFichaDe($clima, 'Magdalena', 'clima');
    }

    /** Personajes y festividades por su nombre: el ítem y no la ficha entera. */
    public function test_personajes_y_festividades_por_nombre(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'shakira'])->assertOk()->json();
        $this->assertTrue($j['ok']);
        $this->assertSame('personajes', $j['categoria']);
        $this->assertSame('Shakira', $j['titulo']);
        $this->assertNotSame('', trim((string) $j['texto']));
        $this->assertSinHtml($j);

        $f = $this->postJson('/api/v1/chat', ['consulta' => 'ferias de las flores'])->assertOk()->json();
        $this->assertTrue($f['ok']);
        $this->assertSame('festividad', $f['categoria']);
        $this->assertSame('Antioquia', $f['departamento']);
        $this->assertSame('Ferias de las Flores', $f['titulo']);
        $this->assertSinHtml($f);
    }

    /** «dónde queda Medellín» abre con la capital y la descripción, no con coordenadas. */
    public function test_donde_queda_la_capital_es_descripcion(): void
    {
        foreach (['dónde queda medellín', 'donde esta medellin', 'en dónde queda medellín'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertFichaDe($j, 'Antioquia', 'descripcion');
            $this->assertSame('Descripción de Antioquia', $j['titulo'], $consulta);
            $this->assertStringStartsWith('Medellín es la capital de Antioquia.', $j['texto'], $consulta);
        }
    }

    /** El singular y el plural de un nombre de la ficha cuentan el mismo ítem; la palabra suelta sigue sin elegir. */
    public function test_feria_de_las_flores_en_singular_y_plural(): void
    {
        $plural = $this->postJson('/api/v1/chat', ['consulta' => 'ferias de las flores'])->assertOk()->json();
        $singular = $this->postJson('/api/v1/chat', ['consulta' => 'feria de las flores'])->assertOk()->json();

        $this->assertTrue($singular['ok']);
        $this->assertSame('festividad', $singular['categoria']);
        $this->assertSame('Antioquia', $singular['departamento']);
        $this->assertSame('Ferias de las Flores', $singular['titulo']);
        $this->assertSame($plural, $singular);
        $this->assertSinHtml($singular);

        // «feria» sola apunta a muchas fiestas: no elige departamento, pregunta cuál.
        $sola = $this->postJson('/api/v1/chat', ['consulta' => 'feria'])->assertOk()->json();
        $this->assertNull($sola['departamento']);
        $this->assertSame('¿De qué departamento quieres saber las festividades?', $sola['texto']);
    }

    /** Palabras demasiado cortas o genéricas no eligen un departamento, pero siempre hay respuesta. */
    public function test_palabras_genericas_no_eligen_departamento(): void
    {
        foreach (['valle', 'puerto', 'santa', 'flores'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertConversacion($j);
            $this->assertNull($j['departamento'], $consulta);
        }
    }

    /** Comparar el tamaño usa la extensión de la ficha. «grande» suelto no es el ave El Mirlo Grande. */
    public function test_comparar_tamano_no_elige_un_animal(): void
    {
        foreach (['mas grande', 'el departamento mas grande', 'cuál es el más grande', 'el de mayor extensión'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertTrue($j['ok'], $consulta);
            $this->assertSame('Amazonas', $j['departamento'], $consulta);
            $this->assertStringContainsString('109.652', (string) $j['texto'], $consulta);
            $this->assertStringNotContainsString('Mirlo', json_encode($j), $consulta);
            $this->assertNull($j['titulo'], $consulta);
        }

        foreach (['el mas pequeno', 'el departamento más pequeño', 'el de menor extensión'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();

            $this->assertSame('San Andrés, Providencia y Santa Catalina', $j['departamento'], $consulta);
            $this->assertStringContainsString('52 km', (string) $j['texto'], $consulta);
            $this->assertStringNotContainsString('Mirlo', json_encode($j), $consulta);
        }

        $ave = $this->postJson('/api/v1/chat', ['consulta' => 'el mirlo grande'])->assertOk()->json();
        $this->assertSame('fauna', $ave['categoria']);
        $this->assertStringContainsString('Mirlo', (string) $ave['titulo']);
    }

    /** Con departamento recordado, «allá qué hay» o «ahí» piden la descripción de ese departamento. */
    public function test_memoria_con_demostrativos(): void
    {
        foreach (['allá qué hay', 'ahí', 'ese'] as $consulta) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta, 'departamento' => 'Cesar'])->assertOk()->json();

            $this->assertFichaDe($j, 'Cesar', 'descripcion');
            $this->assertStringStartsNotWith('Valledupar es la capital', (string) $j['texto']);
        }

        // Sin departamento recordado no se inventa uno.
        $sin = $this->postJson('/api/v1/chat', ['consulta' => 'allá qué hay'])->assertOk()->json();
        $this->assertNull($sin['departamento']);
        $this->assertSame('¿De qué departamento quieres saber la descripción?', $sin['texto']);
    }

    /** Consulta vacía, en blanco o ausente: 422 en `application/problem+json`. */
    public function test_consulta_vacia_es_422(): void
    {
        foreach ([['consulta' => ''], ['consulta' => '   '], []] as $cuerpo) {
            $r = $this->postJson('/api/v1/chat', $cuerpo)->assertStatus(422);
            $this->assertStringStartsWith('application/problem+json', (string) $r->headers->get('Content-Type'));
            $this->assertSame(422, $r->json('status'));
            $this->assertContains('consulta', $r->json('campos'));
        }
    }

    /** El departamento recordado por el cliente se usa solo si la consulta no nombra ninguno. */
    public function test_departamento_recordado(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'su clima', 'departamento' => 'Antioquia'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertSame('clima', $j['categoria']);
        $this->assertSame('Antioquia', $j['departamento']);
        $this->assertConContenido($j);

        // Si la consulta nombra otro departamento, ese gana.
        $otro = $this->postJson('/api/v1/chat', ['consulta' => 'clima del huila', 'departamento' => 'Antioquia'])->assertOk()->json();
        $this->assertSame('Huila', $otro['departamento']);
    }

    /** Departamentos de nombre compuesto o con artículo, y el más largo gana («valle del cauca» vs «cauca»). */
    public function test_nombres_compuestos(): void
    {
        $casos = [
            'historia de san andres' => 'San Andrés, Providencia y Santa Catalina',
            'capital de bogota' => 'Bogotá',
            'fiestas de la guajira' => 'La Guajira',
            'rios del valle del cauca' => 'Valle del Cauca',
            'clima de cauca' => 'Cauca',
            'poblacion de norte de santander' => 'Norte de Santander',
            'sitios turisticos de cundinamarca' => 'Cundinamarca',
        ];
        foreach ($casos as $consulta => $esperado) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => $consulta])->assertOk()->json();
            $this->assertTrue($j['ok'], $consulta);
            $this->assertSame($esperado, $j['departamento'], $consulta);
        }
    }

    /** Categorías: la palabra clave más larga gana y las listas respetan el máximo y van sin HTML. */
    public function test_categorias_y_listas(): void
    {
        $this->assertSame('hidrografia', ConsultaChat::detectarCategoria('Ríos del Huila'));
        $this->assertSame('gastronomia', ConsultaChat::detectarCategoria('Comida típica de Boyacá'));
        $this->assertSame('festividad', ConsultaChat::detectarCategoria('fiestas del cesar'));
        $this->assertNull(ConsultaChat::detectarCategoria('hola'));

        foreach (['festividad' => 'fiestas', 'sitios' => 'sitios turisticos', 'personajes' => 'personajes', 'etnografia' => 'etnias', 'fauna' => 'fauna', 'flora' => 'flora', 'cultura' => 'danza'] as $categoria => $frase) {
            $j = $this->postJson('/api/v1/chat', ['consulta' => "$frase de antioquia"])->assertOk()->json();
            $this->assertTrue($j['ok'], $categoria);
            $this->assertSame($categoria, $j['categoria']);
            $this->assertLessThanOrEqual(ConsultaChat::MAX_LISTA, count($j['lista']), $categoria);
            $this->assertConContenido($j);
            $this->assertSinHtml($j);
            foreach ($j['lista'] as $e) {
                $this->assertLessThanOrEqual(ConsultaChat::LONGITUD_TEXTO, mb_strlen($e['detalle']));
                $this->assertLessThanOrEqual(281, mb_strlen($e['detalle']));
            }
            if ($j['texto'] !== null) {
                $this->assertLessThanOrEqual(ConsultaChat::LONGITUD_TEXTO + 1, mb_strlen($j['texto']));
            }
        }
    }

    /** Un departamento recordado inexistente no rompe: se pregunta el departamento como si faltara. */
    public function test_departamento_recordado_inexistente(): void
    {
        $j = $this->postJson('/api/v1/chat', ['consulta' => 'capital', 'departamento' => 'Narnia'])->assertOk()->json();

        $this->assertTrue($j['ok']);
        $this->assertNull($j['departamento']);
        $this->assertSame('¿De qué departamento quieres saber la capital?', $j['texto']);
        $this->assertArrayNotHasKey('ejemplos', $j);
    }
}
