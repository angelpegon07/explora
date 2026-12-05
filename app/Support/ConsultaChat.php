<?php

namespace App\Support;

use App\Enums\SeccionFicha;
use App\Models\Explora\Departamento;
use App\Models\Explora\DepartamentoDescripcion;
use App\Models\Explora\EtnografiaItem;
use App\Models\Explora\FaunaItem;
use App\Models\Explora\FestividadItem;
use App\Models\Explora\FloraItem;
use App\Models\Explora\PersonajeItem;
use App\Models\Explora\SeccionDepartamento;
use App\Models\Explora\SitioItem;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Chat de la portada: entiende UNA FRASE del niño («qué hay en Valledupar», «tayrona», «clima de Medellín») y la
 * contesta con datos de las fichas cuando hay un lugar. Sin lugar, un Ollama local puede redactar la charla
 * ({@see IntencionOllama}); un lugar de las fichas siempre se responde con la ficha.
 *
 * Sustituye a `public/mapplic/php/chat.php` (que llamaba a Ollama y abría mysqli con credenciales en el archivo). Aquí:
 *  1. La consulta se normaliza (minúsculas UTF-8, sin tildes) y se interpreta con reglas:
 *     - LUGAR: se nombra con el departamento (`list_departamentos.nombre`), con su capital (`capital`) o con el nombre
 *       de algo de la ficha (sitio, festividad, personaje, etnia, animal o planta). Se prueba en ese orden y, si nada
 *       casa, se tolera un error de una letra («valedupar» → Cesar).
 *     - TEMA: por palabra clave («clima», «comida») o por frase («qué hay», «dónde queda», «qué se come»).
 *     - Un saludo delante de la pregunta («hola qué hay en Valledupar») se conserva como «¡Hola! » al inicio.
 *  2. La respuesta se redacta con la ficha, leída con Eloquent del MISMO sitio que la ficha
 *     ({@see DepartamentoDescripcion} y sus relaciones; las secciones hijas cuelgan de `departamento_descripcion.id`,
 *     NO de `list_departamentos.id`). Si el lugar fue la capital, el texto abre con «Valledupar es la capital del
 *     Cesar.»; si fue un ítem de la ficha, se cuenta ese ítem.
 *  3. Todo sale como TEXTO PLANO (sin HTML), reutilizando {@see ResumenDepartamento::texto()} y
 *     {@see ResumenDepartamento::extracto()}.
 *
 * El chat responde a CUALQUIER mensaje y nunca le dice al niño qué debe preguntar (sin ejemplos ni plantillas):
 * saludos y charla breve, un lugar solo (su descripción o su ítem), un tema sin lugar (una pregunta natural) o, si no
 * hay nada que responder, una frase honesta y corta que no se repite siempre igual.
 *
 * El resultado de {@see self::responder()} es un arreglo listo para `response()->json()`, con dos formas:
 *  - `ok: true`  → `departamento` (string|null), `categoria` (string|null), `titulo` (string|null), `texto`
 *                  (string|null) y `lista` (máx. 8 `{nombre, detalle}`). La respuesta conversacional usa la misma
 *                  forma con `departamento`, `categoria` y `titulo` en null y `lista` vacía. Si la ficha no trae ni
 *                  texto ni lista, `texto` = «Todavía no tengo ese dato de {nombre}.» (nunca contenido vacío).
 *  - `ok: false` → `mensaje` (frase corta en español, tuteo): solo cuando el departamento existe pero la base no
 *                  tiene ficha de él.
 */
final class ConsultaChat
{
    /** Máximo de caracteres de `texto`, cortado en un límite de palabra. */
    public const LONGITUD_TEXTO = 1200;

    /** Máximo de elementos de `lista`. */
    public const MAX_LISTA = 8;

    /** Último recurso (ni lugar, ni tema, ni charla, ni pregunta): honesto, corto y sin plantilla de consulta. Varias frases; sale una al azar. */
    public const RESPUESTA_GENERAL = [
        'Te escucho. De eso no tengo datos en Explora.',
        'Te leo. De eso no sé nada todavía.',
        'Cuéntame más. Eso no lo tengo en Explora.',
        'Qué interesante. De eso no tengo datos en Explora.',
    ];

    /** Respuesta cuando el niño pide un chiste. */
    public const RESPUESTA_CHISTE = [
        'Se me da mejor contar de los lugares de Colombia.',
        'Jaja, los chistes no son lo mío. Lo mío es el mapa de Colombia.',
        'Chistes no tengo, pero de Colombia sí sé bastante.',
    ];

    /** Respuesta cuando el niño dice que algo le gusta. */
    public const RESPUESTA_GUSTO = [
        'Qué bueno. De eso no tengo datos en Explora.',
        'Qué chévere que te guste. Yo de eso no sé mucho.',
        'Me alegra. De eso no tengo datos en Explora.',
    ];

    /** Respuesta a una pregunta que no nombró ningún lugar ni tema conocido. */
    public const RESPUESTA_PREGUNTA = [
        'De eso no tengo datos en Explora.',
        'Esa no me la sé. En Explora no tengo ese dato.',
        'Uy, de eso todavía no sé nada.',
        'No tengo ese dato en Explora.',
    ];

    /** Primeras palabras (normalizadas) que delatan una pregunta. «por que» se comprueba aparte. */
    private const INICIOS_PREGUNTA = ['que', 'quien', 'quienes', 'como', 'cuando', 'donde', 'cual', 'cuales'];

    /** Saludos que pueden ir DELANTE de una pregunta («hola qué hay en Valledupar»); deben ser claves de CONVERSACION. */
    private const SALUDOS = ['hola', 'holis', 'hey', 'hi', 'hello', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches'];

    /**
     * Frases normalizadas que, aunque ninguna palabra suelta sea clave, indican un tema. Una palabra clave de
     * {@see self::PALABRAS_CLAVE} gana a estas frases (es más específica: «qué hay de comida» es gastronomía).
     *
     * @var array<string, array<int, string>>
     */
    private const FRASES_TEMA = [
        // «Dónde queda…» es descripción y no geografía: para un niño, las coordenadas no son una respuesta.
        // La geografía solo sale con sus palabras clave («geografia», «relieve», «limites», «ubicacion»).
        'descripcion' => [
            'que hay', 'que tiene', 'como es', 'cuentame', 'hablame', 'describeme', 'que puedo ver',
            'donde queda', 'donde esta', 'en donde',
        ],
        'gastronomia' => ['que se come', 'que comen'],
        'capital' => ['ciudad principal'],
    ];

    /** Palabras que, con departamento recordado y sin otro tema, equivalen a «cuéntame de ese lugar». */
    private const DEMOSTRATIVOS = ['alla', 'alli', 'ahi', 'ese', 'esa'];

    /**
     * Palabras demasiado genéricas para identificar un ítem de la ficha por sí solas (pasada C y la errata).
     * Los adjetivos de tamaño, color o rango entran aquí: «grande» no es El Mirlo Grande.
     */
    private const PALABRAS_GENERICAS = [
        'parque', 'nacional', 'natural', 'reserva', 'festival', 'fiesta', 'internacional', 'departamento', 'ciudad',
        'municipio', 'region', 'comunidad', 'colombia', 'santuario',
        'grande', 'grandes', 'pequeno', 'pequena', 'pequenos', 'pequenas', 'chico', 'chica', 'chicos', 'chicas',
        'chiquito', 'chiquita', 'gigante', 'gigantes', 'enorme', 'enormes', 'extenso', 'extensa', 'amplio', 'amplia',
        'blanco', 'blanca', 'negro', 'negra', 'negros', 'negras', 'dorado', 'dorada', 'plateado', 'plateada',
        'amarillo', 'amarilla', 'morado', 'morada', 'rosado', 'rosada', 'antiguo', 'antigua', 'moderno', 'moderna',
        'principal', 'general', 'central', 'oriental', 'occidental', 'famoso', 'famosa', 'bonito', 'bonita',
        'hermoso', 'hermosa', 'primero', 'primera', 'segundo', 'segunda', 'tercero', 'tercera', 'superior', 'inferior',
        'tradicional', 'tipico', 'tipica', 'popular', 'poblado', 'poblada', 'habitado', 'habitada',
        'colombiano', 'colombiana',
    ];

    /** Palabras que piden comparar el tamaño de los departamentos, no nombrar un lugar. */
    private const MEDIDA_TAMANO = [
        'grande', 'grandes', 'pequeno', 'pequena', 'pequenos', 'pequenas', 'chico', 'chica', 'chicos', 'chicas',
        'chiquito', 'chiquita', 'gigante', 'gigantes', 'enorme', 'enormes', 'extenso', 'extensa', 'extensos', 'extensas',
        'amplio', 'amplia', 'amplios', 'amplias', 'extension', 'superficie', 'territorio', 'area', 'tamano',
    ];

    /** Orden de una comparación («más», «menos», «mayor», «menor»). */
    private const ORDEN_TAMANO = ['mas', 'menos', 'mayor', 'mayores', 'menor', 'menores'];

    /**
     * Listas de la ficha donde se busca un lugar por el nombre de un ítem (pasada C), en el orden con el que se
     * desempata: categoría de la respuesta => modelo Eloquent. Todas tienen `nombre`; etnografía, además `nombre_alterno`.
     *
     * @var array<string, class-string<Model>>
     */
    private const LISTAS = [
        'sitios' => SitioItem::class,
        'festividad' => FestividadItem::class,
        'personajes' => PersonajeItem::class,
        'etnografia' => EtnografiaItem::class,
        'fauna' => FaunaItem::class,
        'flora' => FloraItem::class,
    ];

    /**
     * Conversación breve: frase COMPLETA ya normalizada (sin tildes ni signos) → respuesta. Ninguna respuesta le dice
     * al niño qué preguntar ni nombra departamentos.
     *
     * @var array<string, list<string>>
     */
    public const CONVERSACION = [
        // Saludos (todos empiezan por «¡Saludo!», que es lo que se antepone a una pregunta).
        'hola' => ['¡Hola! Qué bueno verte por aquí.', '¡Hola! Qué alegría saludarte.', '¡Hola! Aquí estoy para charlar contigo.'],
        'holis' => ['¡Hola! Qué bueno verte por aquí.', '¡Hola! Qué alegría saludarte.'],
        'hey' => ['¡Hola! Qué bueno verte por aquí.', '¡Hola! Qué alegría saludarte.'],
        'hi' => ['¡Hola! Qué bueno verte por aquí.', '¡Hola! Qué alegría saludarte.'],
        'hello' => ['¡Hola! Qué bueno verte por aquí.', '¡Hola! Qué alegría saludarte.'],
        'buenas' => ['¡Buenas! Qué gusto saludarte.', '¡Buenas! Qué alegría verte.'],
        'buenos dias' => ['¡Buenos días! Qué gusto saludarte.', '¡Buenos días! Que tengas un lindo día.'],
        'buenas tardes' => ['¡Buenas tardes! Qué gusto saludarte.', '¡Buenas tardes! Qué alegría verte.'],
        'buenas noches' => ['¡Buenas noches! Qué gusto saludarte.', '¡Buenas noches! Qué alegría verte por aquí.'],
        'que tal' => ['¡Hola! Todo bien por aquí.', '¡Hola! Muy bien, ¿y tú?', '¡Hola! Por aquí todo tranquilo.'],
        'que mas' => ['¡Hola! Todo bien por aquí.', '¡Hola! Aquí, muy contento de charlar.'],
        'que hubo' => ['¡Hola! Todo bien por aquí.', '¡Hola! Aquí, charlando contigo.'],
        'que onda' => ['¡Hola! Todo bien por aquí.', '¡Hola! Aquí, charlando contigo.'],
        // Cómo está el chat.
        'como estas' => ['¡Hola! Muy bien, gracias por preguntar.', '¡Hola! Estoy muy bien, gracias. ¿Y tú?', '¡Hola! Feliz de charlar contigo.'],
        'como esta' => ['¡Hola! Muy bien, gracias por preguntar.', '¡Hola! Estoy muy bien, gracias. ¿Y tú?'],
        'como vas' => ['Muy bien, gracias por preguntar. ¿Y tú?', 'Voy muy bien, con ganas de charlar.', 'Todo en orden por aquí. ¿Y tú cómo vas?'],
        'como te va' => ['Muy bien, gracias por preguntar. ¿Y a ti?', 'Me va muy bien, gracias.', 'Todo en orden por aquí. ¿Y a ti cómo te va?'],
        'como andas' => ['Muy bien, gracias por preguntar. ¿Y tú?', 'Aquí ando, contento de charlar contigo.'],
        'como sigues' => ['Muy bien, gracias por preguntar. ¿Y tú?', 'Sigo bien y con ánimo.'],
        'como te sientes' => ['Me siento muy bien, gracias por preguntar.', 'Contento de charlar contigo.'],
        'como amaneciste' => ['Muy bien, gracias por preguntar. ¿Y tú?', 'Con mucho ánimo hoy.'],
        'como va todo' => ['Todo va muy bien por aquí. ¿Y por allá?', 'Muy bien, gracias por preguntar.'],
        'todo bien' => ['Todo bien por aquí. ¿Y por allá?', 'Sí, todo muy bien. Gracias por preguntar.'],
        'estas bien' => ['Sí, estoy muy bien. Gracias por preguntar.', 'Muy bien, gracias. ¿Y tú?'],
        // Qué hace el chat.
        'que haces' => ['Aquí estoy, charlando contigo.', 'Charlando contigo, que es lo que más me gusta.', 'Pensando en mapas y en lo que me quieras contar.'],
        'que estas haciendo' => ['Aquí estoy, charlando contigo.', 'Charlando contigo, que es lo que más me gusta.'],
        'que cuentas' => ['Aquí, contento de charlar contigo. ¿Y tú qué cuentas?', 'Pocas novedades por aquí. ¿Y tú?'],
        'que hay de nuevo' => ['Aquí todo tranquilo. ¿Y tú qué cuentas?', 'Pocas novedades por aquí. ¿Y por allá?'],
        // Agradecimientos y despedidas.
        'gracias' => ['Con gusto.', 'De nada.', 'Para eso estoy.'],
        'muchas gracias' => ['Con gusto.', 'De nada, qué amable.', 'Para eso estoy.'],
        'de nada' => ['Qué amable.', 'Gracias a ti.'],
        'adios' => ['Hasta luego.', 'Adiós, que te vaya muy bien.', 'Hasta pronto.'],
        'chao' => ['Hasta luego.', 'Chao, que te vaya muy bien.', 'Hasta pronto.'],
        'chau' => ['Hasta luego.', 'Chau, que te vaya muy bien.'],
        'hasta luego' => ['Hasta luego.', 'Hasta luego, que estés muy bien.', 'Hasta pronto.'],
        'nos vemos' => ['Hasta luego.', 'Nos vemos, que te vaya muy bien.', 'Hasta pronto.'],
        // Quién es el chat.
        'quien eres' => ['Soy el chat de Explora. Habla conmigo de lo que quieras.', 'Soy el chat de Explora, tu compañero de charla.'],
        'como te llamas' => ['Soy el chat de Explora. Habla conmigo de lo que quieras.', 'Me llamo Chat de Explora. ¿Y tú?'],
        'que eres' => ['Soy el chat de Explora. Habla conmigo de lo que quieras.', 'Soy un chat que acompaña tu paseo por Explora.'],
        'que puedes hacer' => ['Soy el chat de Explora. Habla conmigo de lo que quieras.', 'Puedo charlar contigo y contarte lo que hay en las fichas de Explora.'],
        // Respuestas cortas que siguen la conversación.
        'bien' => ['Me alegra. Aquí sigo contigo.', 'Qué bueno saberlo.', 'Me alegra mucho.'],
        'muy bien' => ['Me alegra mucho. Aquí sigo contigo.', 'Qué bueno saberlo.'],
        'genial' => ['Qué bueno. Aquí sigo contigo.', 'Me alegra mucho.'],
        'chevere' => ['Qué bueno. Aquí sigo contigo.', 'Me alegra mucho.'],
        'mal' => ['Qué pena. Aquí estoy para escucharte.', 'Ánimo, aquí estoy contigo.'],
        'si' => ['Entiendo. Aquí sigo contigo.', 'Claro.', 'Muy bien.'],
        'no' => ['Está bien. Aquí sigo contigo.', 'Vale, sin problema.', 'Entiendo.'],
        'jaja' => ['Qué bueno que te diviertas.', 'Jaja, me alegra verte contento.'],
        'jeje' => ['Qué bueno que te diviertas.', 'Jeje, me alegra verte contento.'],
        'ok' => ['Perfecto. Aquí sigo contigo.', 'Listo.', 'Muy bien.'],
        'vale' => ['Perfecto. Aquí sigo contigo.', 'Listo.', 'Muy bien.'],
        'listo' => ['Perfecto. Aquí sigo contigo.', 'Muy bien.', 'Genial.'],
    ];

    /** Cómo se nombra cada tema en la pregunta «¿De qué departamento quieres saber …?». */
    private const TEMAS = [
        'capital' => 'la capital',
        'clima' => 'el clima',
        'cultura' => 'la cultura',
        'demografia' => 'la población',
        'descripcion' => 'la descripción',
        'economia' => 'la economía',
        'etnografia' => 'la etnografía',
        'fauna' => 'la fauna',
        'flora' => 'la flora',
        'festividad' => 'las festividades',
        'gastronomia' => 'la gastronomía',
        'geografia' => 'la geografía',
        'hidrografia' => 'la hidrografía',
        'historia' => 'la historia',
        'personajes' => 'los personajes',
        'sitios' => 'los sitios de interés',
    ];

    /**
     * Palabras clave por categoría (ya normalizadas, sin tildes). Gana la palabra clave más larga que aparezca; una
     * palabra también casa en plural simple («fiestas», «ríos», «festividades»).
     *
     * @var array<string, array<int, string>>
     */
    private const PALABRAS_CLAVE = [
        'capital' => ['capital', 'cabecera'],
        'clima' => ['clima', 'temperatura'],
        'cultura' => ['cultura', 'danza', 'musica', 'baile', 'arte'],
        'demografia' => ['poblacion', 'habitantes', 'demografia'],
        'descripcion' => ['descripcion', 'resumen'],
        'economia' => ['economia', 'productos'],
        'etnografia' => ['etnografia', 'etnia', 'indigena', 'comunidades'],
        'fauna' => ['fauna', 'animales'],
        'flora' => ['flora', 'plantas'],
        'festividad' => ['festividad', 'fiesta', 'feria', 'carnaval'],
        'gastronomia' => ['gastronomia', 'comida', 'plato', 'tipica'],
        'geografia' => ['geografia', 'relieve', 'limites', 'ubicacion'],
        'hidrografia' => ['hidrografia', 'rios', 'rio', 'laguna'],
        'historia' => ['historia'],
        'personajes' => ['personaje', 'personajes', 'celebre'],
        'sitios' => ['sitios', 'sitio', 'turismo', 'turistico'],
    ];

    /** Encabezado del título («Capital de Antioquia») por categoría. */
    private const TITULOS = [
        'capital' => 'Capital',
        'clima' => 'Clima',
        'cultura' => 'Cultura',
        'demografia' => 'Población',
        'descripcion' => 'Descripción',
        'economia' => 'Economía',
        'etnografia' => 'Etnografía',
        'fauna' => 'Fauna',
        'flora' => 'Flora',
        'festividad' => 'Festividades',
        'gastronomia' => 'Gastronomía',
        'geografia' => 'Geografía',
        'hidrografia' => 'Hidrografía',
        'historia' => 'Historia',
        'personajes' => 'Personajes',
        'sitios' => 'Sitios de interés',
    ];

    /** Palabras que no pueden abrir ni cerrar una frase parcial al buscar un departamento por fragmentos. */
    private const PALABRAS_VACIAS = ['de', 'del', 'la', 'el', 'los', 'las', 'y', 'en', 'a'];

    /**
     * Departamentos (nombre normalizado) que en español llevan artículo «el» («la capital del Cesar»). Solo sirve para
     * redactar la frase de la capital; no interviene en el reconocimiento.
     */
    private const DEPARTAMENTOS_CON_EL = [
        'amazonas', 'atlantico', 'caqueta', 'casanare', 'cauca', 'cesar', 'choco', 'guainia', 'guaviare', 'huila',
        'magdalena', 'meta', 'putumayo', 'quindio', 'tolima', 'valle del cauca', 'vaupes', 'vichada',
    ];

    /**
     * Responde a un mensaje del chat. Orden de decisión:
     *  1. Si la consulta COMPLETA es una frase de conversación («hola», «gracias», «ok»…) → texto breve.
     *  2. Si no, se quita un saludo inicial y se interpreta la frase: LUGAR (departamento, capital, nombre de la
     *     ficha o error de una letra) y TEMA (palabra clave o frase como «qué hay»).
     *  3. Con lugar: un departamento (o su capital) → la ficha del tema (descripción si no hay tema); un ítem de la
     *     ficha → se cuenta ese ítem, salvo que el tema sea otro: entonces, la ficha de ese tema de su departamento.
     *  4. Sin lugar: charla compuesta («hola cómo estás»), o el tema sobre el departamento recordado, o una pregunta
     *     natural pidiendo el departamento.
     *  5. Cualquier otra cosa → una frase honesta y corta (según sea chiste, gusto, pregunta u otra cosa).
     *
     * @param  string  $consulta  Texto libre del niño (ya validado como no vacío).
     * @param  string|null  $departamentoRecordado  Departamento que el cliente recuerda de la conversación; solo se usa si
     *                                              la consulta nueva no nombra ningún lugar Y trae un tema.
     * @return array<string, mixed> Cuerpo JSON (ver la descripción de la clase).
     */
    public static function responder(string $consulta, ?string $departamentoRecordado = null, array $historial = []): array
    {
        $normal = self::normalizar($consulta);
        if (isset(self::CONVERSACION[$normal])) {
            return self::conversacion(self::CONVERSACION[$normal]);
        }

        [$saludo, $resto] = self::separarSaludo($normal);
        $departamentos = Departamento::query()->orderBy('id')->get(['id', 'nombre', 'capital']);

        // «el más grande», «mas grande», «el departamento más pequeño»: se compara la extensión de la ficha.
        // Va antes de buscar ítems, porque «grande» también aparece en nombres (El Mirlo Grande).
        $comparacion = self::compararTamano($resto);
        if ($comparacion !== null) {
            return self::conSaludo($comparacion, $saludo);
        }

        $indice = null; // Se construye solo si el departamento y la capital no bastaron (consulta pesada).
        $lugar = self::resolverLugar($resto, $departamentos, $indice);

        // Si el lugar es un ítem, su propio nombre no cuenta como tema («ferias de las flores» no pide festividades).
        $paraTema = $lugar !== null && $lugar['variante'] !== null ? self::quitarFrase($resto, $lugar['variante']) : $resto;
        $tema = self::detectarTema($paraTema);
        if ($lugar !== null && $lugar['item'] !== null && $tema === $lugar['item']['categoria']) {
            $tema = null;
        }

        if ($lugar === null && $tema === null) {
            // Solo charla («hola cómo estás»): se usa la frase de conversación más larga que contenga.
            $charla = self::charlaMasLarga($normal);
            if ($charla !== null) {
                return self::conversacion($charla);
            }
        }

        $respuesta = $lugar !== null
            ? self::responderLugar($lugar, $tema)
            : self::responderSinLugar($resto, $tema, $departamentoRecordado, $departamentos);

        $respuesta = self::interpretarConOllama($respuesta, $consulta, $departamentos, $indice, $historial);

        return self::conSaludo($respuesta, $saludo);
    }

    /**
     * Segunda opinión local: SOLO si las reglas acabaron en una frase de respaldo (las dos de «no tengo datos», la del
     * chiste o la del gusto), se le pide a
     * {@see IntencionOllama} una pista de lugar, categoría y respuesta. Si el lugar se resuelve, la respuesta pasa a ser
     * la ficha (misma lógica que las reglas) y la `respuesta` del modelo se IGNORA. Si no hay lugar pero el modelo
     * trae `respuesta`, esa frase es la conversación. Si falla o no trae nada, queda `$respuesta` (reglas).
     *
     * @param  array<string, mixed>  $respuesta  Respuesta ya armada por las reglas.
     * @param  string  $consulta  Frase cruda del niño.
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @param  array<string, mixed>|null  $indice  Índice de ítems (se reutiliza o se construye si hace falta).
     * @return array<string, mixed>
     */
    private static function interpretarConOllama(array $respuesta, string $consulta, Collection $departamentos, ?array &$indice, array $historial = []): array
    {
        // Entran las dos frases de hueco y también las fijas de chiste y gusto: lo cotidiano lo redacta el modelo.
        $frasesDeRespaldo = array_merge(self::RESPUESTA_GENERAL, self::RESPUESTA_PREGUNTA, self::RESPUESTA_CHISTE, self::RESPUESTA_GUSTO);
        if (! config('chat.ollama') || ! in_array($respuesta['texto'] ?? null, $frasesDeRespaldo, true)) {
            return $respuesta;
        }

        $pista = IntencionOllama::pista($consulta, $departamentos, $historial);
        $lugar = $pista === null || $pista['lugar'] === '' ? null : self::resolverLugar(self::normalizar($pista['lugar']), $departamentos, $indice);
        if ($lugar === null) {
            // Sin lugar en las fichas: si el modelo contestó con una frase, esa es la conversación (sin datos de ficha).
            if ($pista === null || ($pista['respuesta'] ?? null) === null) {
                return $respuesta;
            }
            $frase = self::fraseCoherente($consulta, $historial, $pista['respuesta'], $departamentos);

            return self::conversacion($frase);
        }

        $tema = isset(self::TEMAS[$pista['categoria'] ?? '']) ? $pista['categoria'] : null;
        if ($lugar['item'] !== null && $tema === $lugar['item']['categoria']) {
            $tema = null; // Igual que en las reglas: el tema del propio ítem equivale a contar el ítem.
        }

        return self::responderLugar($lugar, $tema);
    }

    /**
     * Respuesta cuando la frase nombró un lugar.
     *
     * @param  array{dep: Departamento, via: string, item: array<string, mixed>|null, variante: string|null}  $lugar
     * @param  string|null  $tema  Tema ya detectado (sin el nombre del ítem), o null.
     * @return array<string, mixed>
     */
    private static function responderLugar(array $lugar, ?string $tema): array
    {
        if ($lugar['item'] !== null) {
            // Un ítem sin tema (o con «descripción») se cuenta a sí mismo; con otro tema, manda la ficha del departamento.
            return $tema === null || $tema === 'descripcion'
                ? self::fichaItem($lugar['dep'], $lugar['item'])
                : self::ficha($lugar['dep'], $tema);
        }

        // La frase de la capital solo aparece si se halló por la capital y el tema efectivo es la descripción.
        return self::ficha($lugar['dep'], $tema ?? 'descripcion', $lugar['via'] === 'capital');
    }

    /**
     * Respuesta cuando la frase NO nombró ningún lugar.
     *
     * @param  string  $resto  Consulta normalizada sin el saludo inicial.
     * @param  string|null  $tema  Tema detectado, o null.
     * @param  string|null  $recordado  Departamento recordado por el cliente.
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @return array<string, mixed>
     */
    private static function responderSinLugar(string $resto, ?string $tema, ?string $recordado, Collection $departamentos): array
    {
        $enmarcado = ' '.$resto.' ';

        // Un chiste o un gusto NO es una pregunta sobre el departamento recordado, aunque traiga un verbo como «cuéntame».
        if (str_contains($enmarcado, ' chiste ') || str_contains($enmarcado, ' chistes ')) {
            return self::conversacion(self::RESPUESTA_CHISTE);
        }
        foreach (['me gusta', 'me gustan', 'me encanta', 'me encantan'] as $gusto) {
            if (str_contains($enmarcado, ' '.$gusto.' ')) {
                return self::conversacion(self::RESPUESTA_GUSTO);
            }
        }

        $recordadoValido = $recordado !== null && trim($recordado) !== ''
            ? self::detectarDepartamento($recordado, $departamentos)
            : null; // También cubre un departamento recordado que ya no existe en la base.

        // «allá», «ahí», «ese»… con un departamento recordado y sin otro tema equivalen a «cuéntame de ese lugar».
        if ($tema === null && $recordadoValido !== null && array_intersect(explode(' ', $resto), self::DEMOSTRATIVOS) !== []) {
            $tema = 'descripcion';
        }

        if ($tema !== null) {
            if ($recordadoValido !== null) {
                // Salió de lo recordado: nunca se antepone la frase de la capital.
                return self::ficha($recordadoValido, $tema);
            }
            // «capital» a secas sí pregunta el departamento. «háblame de Francia» nombra otra cosa: lo ve el modelo.
            if (self::traeOtraCosa($resto, $tema)) {
                return self::conversacion(self::RESPUESTA_PREGUNTA);
            }
            $respuesta = self::conversacion('¿De qué departamento quieres saber '.self::TEMAS[$tema].'?');
            $respuesta['categoria'] = $tema;

            return $respuesta;
        }

        $primera = explode(' ', $resto)[0];
        if (in_array($primera, self::INICIOS_PREGUNTA, true) || str_starts_with($resto, 'por que ')) {
            return self::conversacion(self::RESPUESTA_PREGUNTA);
        }

        return self::conversacion(self::RESPUESTA_GENERAL);
    }

    /**
     * La frase nombra algo además del tema («háblame de Francia», «capital de París»). «capital» a secas no.
     */
    private static function traeOtraCosa(string $resto, string $tema): bool
    {
        $conocidas = array_merge(self::PALABRAS_VACIAS, self::DEMOSTRATIVOS);
        foreach (self::PALABRAS_CLAVE[$tema] ?? [] as $clave) {
            array_push($conocidas, $clave, $clave.'s', $clave.'es');
        }
        foreach (self::FRASES_TEMA[$tema] ?? [] as $frase) {
            foreach (explode(' ', $frase) as $palabra) {
                $conocidas[] = $palabra;
            }
        }

        foreach (explode(' ', $resto) as $palabra) {
            if ($palabra !== '' && ! in_array($palabra, $conocidas, true)) {
                return true;
            }
        }

        return false;
    }

    /**
     * El modelo a veces contesta solo «hola» a un tema que no es un saludo. Eso no es una respuesta.
     */
    private static function esSaludoSuelto(string $texto): bool
    {
        return in_array(self::normalizar($texto), [
            'hola', 'holis', 'hey', 'hi', 'hello', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches',
        ], true);
    }

    /**
     * Si el modelo rechaza o saluda una charla que sí es de Explora (departamentos, capitales, ciudades, el mapa,
     * o una continuación de esa charla), se cambia por una frase que sí responde. Un tema ajeno se deja como llegó.
     *
     * @param  array<int, mixed>  $historial  Turnos anteriores `{rol, texto}`.
     * @param  Collection<int, Departamento>  $departamentos  Lista real, para detectar un lugar que el niño no escribió.
     */
    private static function fraseCoherente(string $consulta, array $historial, string $frase, Collection $departamentos): string
    {
        $deExplora = self::hablaDeExplora($consulta, $historial);
        $rechazo = str_contains(self::normalizar($frase), 'ese tema no entra');
        $saludo = self::esSaludoSuelto($frase) && ! isset(self::CONVERSACION[self::normalizar($consulta)]);
        if ($deExplora && ($rechazo || $saludo)) {
            return 'En el mapa puedes mirar cualquier departamento. Cada uno tiene su capital y algo distinto.';
        }
        if ($saludo || (! $deExplora && self::meteUnLugar($frase, $consulta, $departamentos))) {
            return 'Este chat es para conocer los departamentos de Colombia y ese tema no entra aquí.';
        }

        return $frase;
    }

    /**
     * La frase nombra un departamento o una capital que no está en lo que escribió el niño.
     * Así un tema ajeno no se disfraza con un dato inventado. «meta» se omite: también es una palabra común.
     *
     * @param  Collection<int, Departamento>  $departamentos  Lista real.
     */
    private static function meteUnLugar(string $frase, string $consulta, Collection $departamentos): bool
    {
        $enFrase = ' '.self::normalizar($frase).' ';
        $enConsulta = ' '.self::normalizar($consulta).' ';
        foreach ($departamentos as $departamento) {
            foreach ([$departamento->nombre, $departamento->capital] as $nombre) {
                $normal = self::normalizar((string) $nombre);
                if ($normal === '' || $normal === 'meta' || mb_strlen($normal) < 4) {
                    continue;
                }
                if (str_contains($enFrase, ' '.$normal.' ') && ! str_contains($enConsulta, ' '.$normal.' ')) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * La charla va de Explora: el mensaje o un turno anterior del niño nombra departamento, capital, ciudad o mapa,
     * o este mensaje es una continuación corta de un turno anterior que sí lo nombraba.
     *
     * @param  array<int, mixed>  $historial  Turnos anteriores `{rol, texto}`.
     */
    private static function hablaDeExplora(string $consulta, array $historial): bool
    {
        if (self::tienePalabraDeExplora(self::normalizar($consulta))) {
            return true;
        }
        if (! self::esContinuacion(self::normalizar($consulta))) {
            return false;
        }
        foreach ($historial as $turno) {
            if (is_array($turno) && ($turno['rol'] ?? '') === 'yo'
                && self::tienePalabraDeExplora(self::normalizar((string) ($turno['texto'] ?? '')))) {
                return true;
            }
        }

        return false;
    }

    /** @param  string  $normal  Texto ya normalizado. */
    private static function tienePalabraDeExplora(string $normal): bool
    {
        $enmarcado = ' '.$normal.' ';
        foreach (['departamento', 'departamentos', 'capital', 'capitales', 'ciudad', 'ciudades', 'mapa', 'mapas'] as $palabra) {
            if (str_contains($enmarcado, ' '.$palabra.' ')) {
                return true;
            }
        }

        return false;
    }

    /**
     * Mensaje corto que solo enlaza con lo anterior («y ese», «también», «el otro»).
     *
     * @param  string  $normal  Texto ya normalizado.
     */
    private static function esContinuacion(string $normal): bool
    {
        $palabras = $normal === '' ? [] : explode(' ', $normal);
        if ($palabras === [] || count($palabras) > 5) {
            return false;
        }
        $enlace = ['y', 'e', 'tambien', 'ese', 'esa', 'eso', 'otro', 'otra', 'otros', 'otras', 'mismo', 'misma',
            'alli', 'alla', 'ahi', 'la', 'el', 'los', 'las', 'de', 'del', 'su', 'sus', 'que', 'cual', 'mas', 'ahora', 'entonces'];

        return array_diff($palabras, $enlace) === [];
    }

    /**
     * Antepone el saludo inicial («¡Hola!») al texto de una respuesta con contenido. No toca el caso `ok: false`.
     *
     * @param  array<string, mixed>  $respuesta  Respuesta ya armada.
     * @param  string|null  $saludo  Saludo extraído del mensaje («¡Hola!»), o null.
     * @return array<string, mixed>
     */
    private static function conSaludo(array $respuesta, ?string $saludo): array
    {
        if ($saludo !== null && ($respuesta['ok'] ?? false) === true && ($respuesta['texto'] ?? '') !== '') {
            $respuesta['texto'] = $saludo.' '.$respuesta['texto'];
        }

        return $respuesta;
    }

    /**
     * Separa un saludo inicial de la pregunta que lo sigue («hola que hay en valledupar»). Solo saludos de
     * {@see self::SALUDOS}; se pueden encadenar («hola buenas…»). Si no queda nada tras el saludo, no se separa.
     *
     * @param  string  $normal  Consulta normalizada.
     * @return array{0: string|null, 1: string} [saludo listo para anteponer («¡Hola!»), consulta sin el saludo].
     */
    private static function separarSaludo(string $normal): array
    {
        $saludos = self::SALUDOS;
        usort($saludos, fn ($a, $b) => strlen($b) <=> strlen($a));

        $saludo = null;
        $resto = $normal;
        do {
            $quitado = false;
            foreach ($saludos as $candidato) {
                if (str_starts_with($resto, $candidato.' ')) {
                    // «¡Hola! Qué bueno…» → «¡Hola!»: la primera exclamación de la respuesta de conversación.
                    if ($saludo === null && preg_match('/^¡[^!]*!/u', (string) self::CONVERSACION[$candidato][0], $m) === 1) {
                        $saludo = $m[0];
                    }
                    $resto = trim(substr($resto, strlen($candidato)));
                    $quitado = true;
                    break;
                }
            }
        } while ($quitado && $resto !== '');

        return $resto === '' ? [null, $normal] : [$saludo, $resto];
    }

    /**
     * Si TODO el mensaje está hecho de frases de {@see self::CONVERSACION} («hola como estas»), devuelve la
     * respuesta de la frase más larga que contiene; si queda alguna palabra suelta, null.
     *
     * @param  string  $normal  Consulta normalizada.
     * @return string|null Respuesta de conversación, o null si el mensaje no es solo charla.
     */
    private static function charlaMasLarga(string $normal): ?string
    {
        $palabras = $normal === '' ? [] : explode(' ', $normal);
        $n = count($palabras);
        $mejor = null;
        $i = 0;
        while ($i < $n) {
            $hallada = false;
            for ($tam = min(3, $n - $i); $tam >= 1; $tam--) {
                $frase = implode(' ', array_slice($palabras, $i, $tam));
                if (isset(self::CONVERSACION[$frase])) {
                    if ($mejor === null || strlen($frase) > strlen($mejor)) {
                        $mejor = $frase;
                    }
                    $i += $tam;
                    $hallada = true;
                    break;
                }
            }
            if (! $hallada) {
                return null;
            }
        }

        return $mejor === null ? null : self::elegir(self::CONVERSACION[$mejor]);
    }

    /**
     * Tema de la frase: la palabra clave más larga de {@see self::PALABRAS_CLAVE} y, si no hay ninguna, la frase de
     * {@see self::FRASES_TEMA} más larga («qué hay», «dónde queda», «qué se come»).
     *
     * @param  string  $texto  Consulta (se normaliza por seguridad).
     * @return string|null Clave de categoría, o null.
     */
    private static function detectarTema(string $texto): ?string
    {
        $porClave = self::detectarCategoria($texto);
        if ($porClave !== null) {
            return $porClave;
        }

        $enmarcado = ' '.self::normalizar($texto).' ';
        $mejor = null;
        $largo = 0;
        foreach (self::FRASES_TEMA as $categoria => $frases) {
            foreach ($frases as $frase) {
                if (strlen($frase) > $largo && str_contains($enmarcado, ' '.$frase.' ')) {
                    $mejor = $categoria;
                    $largo = strlen($frase);
                }
            }
        }

        return $mejor;
    }

    /**
     * Quita una frase (entre espacios) de un texto normalizado.
     *
     * @param  string  $texto  Texto normalizado.
     * @param  string  $frase  Frase normalizada a quitar.
     * @return string Texto sin la frase (espacios colapsados).
     */
    private static function quitarFrase(string $texto, string $frase): string
    {
        return trim(preg_replace('/\s+/', ' ', str_replace(' '.$frase.' ', ' ', ' '.$texto.' ')) ?? $texto);
    }

    /**
     * Decide a qué LUGAR se refiere la frase, probando en orden: (A) nombre de departamento, (B) capital, (C) nombre de
     * un ítem de la ficha y (D) un error de una letra. Cada pasada solo corre si las anteriores no hallaron nada.
     *
     * @param  string  $texto  Consulta normalizada (sin el saludo).
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @param  array<string, mixed>|null  $indice  Índice de ítems (se construye aquí la primera vez que hace falta).
     * @return array{dep: Departamento, via: string, item: array<string, mixed>|null, variante: string|null}|null
     *                                                                                                            `via` es `nombre`, `capital` o `item`; `variante` es la frase del ítem que casó (null si no aplica).
     */
    private static function resolverLugar(string $texto, Collection $departamentos, ?array &$indice): ?array
    {
        if ($texto === '') {
            return null;
        }

        [$dep, $porCapital] = self::resolverDepartamento($texto, $departamentos);
        if ($dep !== null) {
            return ['dep' => $dep, 'via' => $porCapital ? 'capital' : 'nombre', 'item' => null, 'variante' => null];
        }

        $indice ??= self::construirIndice($departamentos);

        return self::buscarItem($texto, $indice, $departamentos)
            ?? self::buscarConErrata($texto, $indice, $departamentos);
    }

    /**
     * Construye el índice de nombres de las seis listas de la ficha (pasada C). Por rendimiento y peso SOLO se leen
     * `id`, `nombre`, el departamento (y `nombre_alterno` en etnografía): NUNCA `contenido`, que en sitios guarda
     * imágenes en base64.
     *
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`: las palabras de sus nombres y
     *                                                        capitales no se indexan como palabra suelta de un ítem
     *                                                        («puerto», de «Puerto Carreño», no elige a Vichada).
     * @return array{entradas: array<int, array<string, mixed>>, deptosPorPalabra: array<string, array<int, bool>>, entradasPorPalabra: array<string, array<int, array<string, mixed>>>}
     *                                                                                                                                                                                   Cada entrada: `categoria`, `id`, `nombre`, `dep` (id en list_departamentos), `completas` y `palabras`.
     */
    private static function construirIndice(Collection $departamentos): array
    {
        $lugares = self::palabrasDeLugares($departamentos);
        $entradas = [];
        $deptosPorPalabra = [];
        $entradasPorPalabra = [];

        foreach (self::LISTAS as $categoria => $clase) {
            $tabla = (new $clase)->getTable();
            $columnas = ["$tabla.id", "$tabla.nombre", 'd.departamento as dep_id'];
            if ($categoria === 'etnografia') {
                $columnas[] = "$tabla.nombre_alterno";
            }

            // La FK `departamento` apunta a departamento_descripcion.id; de ahí se llega a list_departamentos.id.
            $filas = $clase::query()
                ->join('departamento_descripcion as d', 'd.id', '=', "$tabla.departamento")
                ->orderBy("$tabla.id")
                ->get($columnas);

            foreach ($filas as $fila) {
                $completas = [];
                $palabras = [];
                foreach ([$fila->nombre, $categoria === 'etnografia' ? $fila->nombre_alterno : null] as $nombre) {
                    if ($nombre === null || trim((string) $nombre) === '') {
                        continue;
                    }
                    [$c, $p] = self::variantesDeItem((string) $nombre, $lugares);
                    $completas = array_merge($completas, $c);
                    $palabras = array_merge($palabras, $p);
                }
                $completas = array_values(array_unique($completas));
                $palabras = array_values(array_unique($palabras));
                if (($completas === [] && $palabras === []) || $fila->dep_id === null) {
                    continue;
                }

                $entrada = [
                    'categoria' => $categoria,
                    'id' => (int) $fila->id,
                    'nombre' => (string) $fila->nombre,
                    'dep' => (int) $fila->dep_id,
                    'completas' => $completas,
                    'palabras' => $palabras,
                ];
                $entradas[] = $entrada;
                foreach ($palabras as $palabra) {
                    $deptosPorPalabra[$palabra][$entrada['dep']] = true;
                    $entradasPorPalabra[$palabra][] = $entrada;
                }
            }
        }

        return ['entradas' => $entradas, 'deptosPorPalabra' => $deptosPorPalabra, 'entradasPorPalabra' => $entradasPorPalabra];
    }

    /**
     * Palabras (normalizadas) que forman los nombres y las capitales de los departamentos («puerto», «santa»,
     * «indias», «valle»…). Una palabra así es genérica: no identifica a un ítem y tampoco es una errata de nada.
     *
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @return array<string, bool> Palabra => true.
     */
    private static function palabrasDeLugares(Collection $departamentos): array
    {
        $lugares = [];
        foreach ($departamentos as $d) {
            foreach (explode(' ', self::normalizar($d->nombre.' '.$d->capital)) as $palabra) {
                $lugares[$palabra] = true;
            }
        }

        return $lugares;
    }

    /**
     * Formas (normalizadas) de las palabras clave de tema, con plural simple. Sirven para que una palabra como
     * «clima» o «ferias» nunca se tome por el nombre de un ítem.
     *
     * @return array<int, string>
     */
    private static function formasClave(): array
    {
        static $formas = null;
        if ($formas === null) {
            $formas = [];
            foreach (self::PALABRAS_CLAVE as $claves) {
                foreach ($claves as $clave) {
                    array_push($formas, $clave, $clave.'s', $clave.'es');
                }
            }
        }

        return $formas;
    }

    /**
     * Variantes con las que se puede nombrar un ítem de la ficha. Se descarta desde el primer «(»; si hay «:», se
     * conservan el nombre completo, lo anterior a los dos puntos y lo posterior. Además, cada palabra suelta de 6 o más
     * letras que no sea vacía, genérica ni una palabra clave de tema.
     *
     * @param  string  $nombre  Nombre crudo de la lista (puede traer HTML o entidades).
     * @param  array<string, bool>  $lugares  Palabras de nombres y capitales de departamentos (no valen como palabra suelta).
     * @return array{0: array<int, string>, 1: array<int, string>} [variantes completas (4+ letras), palabras sueltas].
     */
    private static function variantesDeItem(string $nombre, array $lugares = []): array
    {
        $limpio = (string) ResumenDepartamento::texto($nombre);
        $sinParentesis = explode('(', $limpio)[0];
        $partes = explode(':', $sinParentesis, 2);

        $candidatas = [self::normalizar($sinParentesis), self::normalizar($partes[0])];
        if (isset($partes[1])) {
            $candidatas[] = self::normalizar($partes[1]);
        }
        $clave = self::formasClave();
        $completas = array_values(array_unique(array_filter(
            $candidatas,
            fn ($v) => strlen($v) >= 4 && ! isset(self::CONVERSACION[$v]) && ! in_array($v, $clave, true)
                && ! in_array($v, self::PALABRAS_GENERICAS, true)
        )));

        $palabras = [];
        foreach (explode(' ', self::normalizar($sinParentesis)) as $palabra) {
            if (strlen($palabra) >= 6
                && ! in_array($palabra, self::PALABRAS_VACIAS, true)
                && ! in_array($palabra, self::PALABRAS_GENERICAS, true)
                && ! in_array($palabra, $clave, true)
                && ! isset($lugares[$palabra])) {
                $palabras[] = $palabra;
            }
        }

        return [$completas, array_values(array_unique($palabras))];
    }

    /**
     * Pasada C: busca el nombre de un ítem de la ficha dentro de la frase. Gana la variante más larga; en empate, el
     * orden de {@see self::LISTAS} y luego el id. Una palabra suelta que apunte a más de un departamento no se usa.
     *
     * @param  string  $texto  Consulta normalizada.
     * @param  array<string, mixed>  $indice  Índice de {@see self::construirIndice()}.
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @return array{dep: Departamento, via: string, item: array<string, mixed>|null, variante: string|null}|null
     */
    private static function buscarItem(string $texto, array $indice, Collection $departamentos): ?array
    {
        $enmarcado = ' '.$texto.' ';
        $palabrasConsulta = explode(' ', $texto);
        $canonicasConsulta = array_map(fn ($p) => self::sinPlural($p), $palabrasConsulta);
        $mejor = null;
        $variante = null;
        $largo = 0;

        foreach ($indice['entradas'] as $entrada) {
            foreach ($entrada['completas'] as $v) {
                if (strlen($v) <= $largo) {
                    continue;
                }
                // Una variante COMPLETA casa también en singular/plural («feria de las flores» ↔ «Ferias de las Flores»).
                // `$aparece` es lo que el niño escribió realmente, para poder quitarlo luego al buscar el tema.
                $aparece = self::buscarFraseSinPlural($palabrasConsulta, $canonicasConsulta, $v);
                if ($aparece !== null) {
                    [$mejor, $variante, $largo] = [$entrada, $aparece, strlen($v)];
                }
            }
            foreach ($entrada['palabras'] as $v) {
                if (strlen($v) > $largo && count($indice['deptosPorPalabra'][$v]) === 1 && str_contains($enmarcado, ' '.$v.' ')) {
                    [$mejor, $variante, $largo] = [$entrada, $v, strlen($v)];
                }
            }
        }

        $dep = $mejor === null ? null : $departamentos->firstWhere('id', $mejor['dep']);

        return $dep === null ? null : ['dep' => $dep, 'via' => 'item', 'item' => $mejor, 'variante' => $variante];
    }

    /**
     * Forma sin plural simple de una palabra: si mide más de 4 letras y acaba en «s», se le quita. Así «ferias» y
     * «feria», «flores» y «flore» comparten forma; las palabras cortas («las», «dias») no se tocan.
     *
     * @param  string  $palabra  Palabra normalizada.
     * @return string Palabra sin la «s» final (o igual si no aplica).
     */
    private static function sinPlural(string $palabra): string
    {
        return strlen($palabra) > 4 && str_ends_with($palabra, 's') ? substr($palabra, 0, -1) : $palabra;
    }

    /**
     * Busca una variante completa dentro de la consulta ignorando la «s» final de las palabras de más de 4 letras
     * (singular y plural valen igual). Solo se usa con variantes COMPLETAS de un ítem, nunca con palabras sueltas.
     *
     * @param  array<int, string>  $palabras  Palabras de la consulta, tal como se escribieron.
     * @param  array<int, string>  $canonicas  Las mismas palabras ya sin plural ({@see self::sinPlural()}).
     * @param  string  $variante  Variante completa normalizada del ítem.
     * @return string|null Las palabras de la consulta que casaron (para quitarlas luego), o null si no aparece.
     */
    private static function buscarFraseSinPlural(array $palabras, array $canonicas, string $variante): ?string
    {
        $objetivo = array_map(fn ($p) => self::sinPlural($p), explode(' ', $variante));
        $tam = count($objetivo);
        for ($i = 0; $i + $tam <= count($canonicas); $i++) {
            if (array_slice($canonicas, $i, $tam) === $objetivo) {
                return implode(' ', array_slice($palabras, $i, $tam));
            }
        }

        return null;
    }

    /**
     * Pasada D: tolera UN error de letra. Un token de 6 o más letras a distancia de Levenshtein 1 de una capital de
     * una palabra, un nombre de departamento de una palabra o una palabra del índice de ítems. Debe haber un único
     * departamento candidato; si varios ítems del mismo departamento compiten, se responde con el departamento.
     *
     * @param  string  $texto  Consulta normalizada.
     * @param  array<string, mixed>  $indice  Índice de {@see self::construirIndice()}.
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @return array{dep: Departamento, via: string, item: array<string, mixed>|null, variante: string|null}|null
     */
    private static function buscarConErrata(string $texto, array $indice, Collection $departamentos): ?array
    {
        $clave = self::formasClave();
        $lugares = self::palabrasDeLugares($departamentos);
        // Una palabra que ya es parte de un nombre o capital («puerto», «valle») no es una errata: se deja pasar.
        $tokens = array_values(array_unique(array_filter(
            explode(' ', $texto),
            fn ($t) => strlen($t) >= 6 && ! in_array($t, $clave, true) && ! isset($lugares[$t])
                && ! in_array($t, self::PALABRAS_GENERICAS, true)
        )));
        if ($tokens === []) {
            return null;
        }

        // palabra objetivo → lista de [departamento id, vía, entrada de ítem|null].
        $objetivos = [];
        foreach ($departamentos as $d) {
            foreach (self::variantesDeNombre((string) $d->nombre) as $v) {
                if (strlen($v) >= 6 && ! str_contains($v, ' ')) {
                    $objetivos[$v][] = [$d->id, 'nombre', null];
                }
            }
            foreach (self::variantesDeCapital((string) $d->capital) as $v) {
                if (strlen($v) >= 6 && ! str_contains($v, ' ')) {
                    $objetivos[$v][] = [$d->id, 'capital', null];
                }
            }
        }
        foreach ($indice['entradasPorPalabra'] as $palabra => $entradas) {
            if (count($indice['deptosPorPalabra'][$palabra]) === 1) {
                foreach ($entradas as $e) {
                    $objetivos[(string) $palabra][] = [$e['dep'], 'item', $e];
                }
            }
        }

        $candidatos = [];
        foreach ($tokens as $token) {
            foreach ($objetivos as $palabra => $destinos) {
                if (levenshtein($token, (string) $palabra) === 1) {
                    array_push($candidatos, ...$destinos);
                }
            }
        }
        if ($candidatos === []) {
            return null;
        }

        $ids = array_values(array_unique(array_column($candidatos, 0)));
        if (count($ids) !== 1) {
            return null; // Ambiguo: más de un departamento posible.
        }
        $dep = $departamentos->firstWhere('id', $ids[0]);
        if ($dep === null) {
            return null;
        }

        $vias = array_column($candidatos, 1);
        if (in_array('nombre', $vias, true)) {
            return ['dep' => $dep, 'via' => 'nombre', 'item' => null, 'variante' => null];
        }
        if (in_array('capital', $vias, true)) {
            return ['dep' => $dep, 'via' => 'capital', 'item' => null, 'variante' => null];
        }

        $items = [];
        foreach ($candidatos as [, , $e]) {
            $items[$e['categoria'].':'.$e['id']] = $e;
        }

        // Un solo ítem → se cuenta; varios del mismo departamento → su descripción.
        return count($items) === 1
            ? ['dep' => $dep, 'via' => 'item', 'item' => reset($items), 'variante' => null]
            : ['dep' => $dep, 'via' => 'nombre', 'item' => null, 'variante' => null];
    }

    /**
     * Cuenta UN ítem de la ficha (sitio, festividad, personaje, etnia, animal o planta): su nombre y su texto plano.
     * La fila se carga por id (con `contenido`) solo aquí, una vez ya elegido el ítem.
     *
     * @param  Departamento  $departamento  Departamento del ítem.
     * @param  array<string, mixed>  $item  Entrada del índice (`categoria`, `id`, `nombre`).
     * @return array<string, mixed> `ok: true`; `titulo` es el nombre del ítem y `categoria` la de su lista.
     */
    private static function fichaItem(Departamento $departamento, array $item): array
    {
        $clase = self::LISTAS[$item['categoria']];
        $fila = $clase::query()->find($item['id']);
        $nombre = trim((string) (ResumenDepartamento::texto($fila->nombre ?? $item['nombre']) ?? $item['nombre']));
        $detalle = $fila === null ? null : self::cortar($fila->contenido);

        return [
            'ok' => true,
            'departamento' => self::nombreDe($departamento),
            'categoria' => $item['categoria'],
            'titulo' => $nombre,
            'texto' => $detalle !== null && $detalle !== ''
                ? rtrim($nombre, ' .').'. '.$detalle
                : 'Todavía no tengo ese dato de '.$nombre.'.',
            'lista' => [],
        ];
    }

    /**
     * Respuesta de ficha: contenido de una categoría para un departamento, leído con las mismas relaciones que la ficha.
     *
     * @param  Departamento  $departamento  Departamento ya resuelto.
     * @param  string  $categoria  Clave de categoría.
     * @param  bool  $porCapital  true si el departamento se halló por su capital (no por su nombre). Solo entonces, y
     *                            solo con la categoría `descripcion`, el texto abre con «{Capital} es la capital de…».
     * @return array<string, mixed> `ok: true` con contenido, o `ok: false` si el departamento no tiene ficha.
     */
    private static function ficha(Departamento $departamento, string $categoria, bool $porCapital = false): array
    {
        $descripcion = DepartamentoDescripcion::where('departamento', $departamento->id)->orderBy('id')->first();
        if ($descripcion === null) {
            return self::noEntendi('Todavía no tengo información de '.self::nombreDe($departamento).'.');
        }

        [$texto, $lista] = self::contenido($categoria, $descripcion);
        $nombre = self::nombreDe($departamento);

        $capital = trim((string) $departamento->capital);
        if ($porCapital && $categoria === 'descripcion' && $capital !== '') {
            // Explica por qué se respondió con un departamento cuando el niño solo nombró su capital.
            $frase = $capital.' es la capital '.self::deDepartamento($nombre).'.';
            $texto = $texto !== null && $texto !== '' ? $frase.' '.$texto : $frase;
        }

        if (($texto === null || $texto === '') && $lista === []) {
            // Con ok true, la interfaz pinta la burbuja; un contenido vacío se confundiría con un fallo de red.
            $texto = 'Todavía no tengo ese dato de '.$nombre.'.';
        }

        return [
            'ok' => true,
            'departamento' => $nombre,
            'categoria' => $categoria,
            'titulo' => self::TITULOS[$categoria].' de '.$nombre,
            'texto' => $texto,
            'lista' => $lista,
        ];
    }

    /**
     * Si la frase solo compara el tamaño (sin otro nombre), responde con el departamento de mayor o menor extensión.
     * El número sale de `departamento_descripcion.extension`. Null si la frase no es una comparación o no hay cifras.
     *
     * @param  string  $normal  Consulta ya normalizada, sin el saludo inicial.
     * @return array<string, mixed>|null
     */
    private static function compararTamano(string $normal): ?array
    {
        if (! self::pideTamano($normal)) {
            return null;
        }

        $filas = DepartamentoDescripcion::query()->with('listaDepartamento')->get(['id', 'departamento', 'extension']);
        $mejor = null;
        $mejorKm = null;
        $minimo = self::pideElMenor($normal);
        foreach ($filas as $fila) {
            $km = self::kilometros((string) $fila->extension);
            $departamento = $fila->listaDepartamento;
            if ($km === null || $departamento === null) {
                continue;
            }
            if ($mejorKm === null || ($minimo ? $km < $mejorKm : $km > $mejorKm)) {
                $mejor = $fila;
                $mejorKm = $km;
            }
        }
        if ($mejor === null || $mejor->listaDepartamento === null) {
            return null;
        }

        $nombre = self::nombreDe($mejor->listaDepartamento);
        $cifra = trim(preg_replace('/\s+/', ' ', (string) $mejor->extension) ?? (string) $mejor->extension);
        $texto = $minimo
            ? 'El departamento más pequeño es '.$nombre.': '.$cifra.'.'
            : 'El departamento más grande es '.$nombre.': '.$cifra.'.';

        return [
            'ok' => true,
            'departamento' => $nombre,
            'categoria' => null,
            'titulo' => null,
            'texto' => $texto,
            'lista' => [],
        ];
    }

    /**
     * La frase, quitando artículos, la palabra «departamento» y el orden («más», «menos»), solo habla de tamaño.
     * «el mirlo grande» no entra: sobra «mirlo».
     */
    private static function pideTamano(string $normal): bool
    {
        $ignorar = array_merge(self::PALABRAS_VACIAS, self::ORDEN_TAMANO, [
            'que', 'cual', 'cuales', 'quien', 'como', 'donde', 'es', 'son', 'un', 'una', 'unos', 'unas',
            'al', 'por', 'para', 'se', 'me', 'te', 'lo', 'su', 'sus', 'con', 'hay',
            'este', 'esta', 'esto', 'ese', 'esa', 'eso', 'ellos', 'ellas', 'otro', 'otra',
            'departamento', 'departamentos', 'capital', 'capitales', 'ciudad', 'ciudades', 'mapa', 'mapas',
            'colombia', 'pais', 'todo', 'toda', 'todos', 'todas',
        ]);
        $resto = array_values(array_filter(
            $normal === '' ? [] : explode(' ', $normal),
            fn ($p) => ! in_array($p, $ignorar, true)
        ));

        return $resto !== [] && array_diff($resto, self::MEDIDA_TAMANO) === [];
    }

    /** «más pequeño», «menor», «menos grande»: el extremo chico. «más grande» se queda en el grande. */
    private static function pideElMenor(string $normal): bool
    {
        $palabras = $normal === '' ? [] : explode(' ', $normal);
        $tiene = fn (array $buscadas): bool => array_intersect($palabras, $buscadas) !== [];
        $chico = $tiene(['pequeno', 'pequena', 'pequenos', 'pequenas', 'chico', 'chica', 'chicos', 'chicas', 'chiquito', 'chiquita']);
        $grande = $tiene(['grande', 'grandes', 'gigante', 'gigantes', 'enorme', 'enormes', 'extenso', 'extensa', 'extensos', 'extensas', 'amplio', 'amplia', 'amplios', 'amplias', 'extension', 'superficie', 'territorio', 'area', 'tamano']);
        if ($chico && ! $grande) {
            return true;
        }

        return $tiene(['menos', 'menor', 'menores']) && ! $tiene(['mas', 'mayor', 'mayores']);
    }

    /**
     * Kilómetros de un texto de extensión. El punto y la coma son separadores de miles («109.652», «3,387»), no decimales.
     */
    private static function kilometros(string $texto): ?int
    {
        $sinUnidad = preg_replace('/km\s*(?:²|2)/iu', ' ', $texto) ?? $texto;
        $cifra = preg_replace('/[^0-9.,]/', '', $sinUnidad) ?? '';
        if (preg_match('/^\d{1,3}([.,]\d{3})+$/', $cifra) === 1) {
            return (int) str_replace([',', '.'], '', $cifra);
        }
        if (preg_match('/^\d+$/', $cifra) === 1) {
            return (int) $cifra;
        }

        return null;
    }

    /**
     * Una frase al azar entre las variantes (o la propia frase si solo hay una), para que el chat no repita siempre lo mismo.
     *
     * @param  string|array<int, string>  $variantes
     */
    private static function elegir(string|array $variantes): string
    {
        return is_array($variantes) ? $variantes[array_rand($variantes)] : $variantes;
    }

    /**
     * Respuesta conversacional: misma forma que la ficha, sin departamento, categoría ni título y sin lista.
     *
     * @param  string  $texto  Frase en español (tuteo), sin HTML.
     * @return array{ok: true, departamento: null, categoria: null, titulo: null, texto: string, lista: array{}}
     */
    private static function conversacion(string|array $texto): array
    {
        $texto = self::elegir($texto);

        return ['ok' => true, 'departamento' => null, 'categoria' => null, 'titulo' => null, 'texto' => $texto, 'lista' => []];
    }

    /**
     * Normaliza un texto para comparar: minúsculas UTF-8, sin tildes (á é í ó ú ü → a e i o u u; ñ → n), cualquier
     * carácter que no sea letra o dígito pasa a espacio y los espacios se colapsan.
     *
     * @param  string  $texto  Texto crudo.
     * @return string Texto normalizado («San Andrés, Providencia» → «san andres providencia»).
     */
    public static function normalizar(string $texto): string
    {
        $minusculas = mb_strtolower($texto, 'UTF-8');
        $sinTildes = strtr($minusculas, [
            'á' => 'a', 'à' => 'a', 'ä' => 'a', 'â' => 'a',
            'é' => 'e', 'è' => 'e', 'ë' => 'e', 'ê' => 'e',
            'í' => 'i', 'ì' => 'i', 'ï' => 'i', 'î' => 'i',
            'ó' => 'o', 'ò' => 'o', 'ö' => 'o', 'ô' => 'o',
            'ú' => 'u', 'ù' => 'u', 'ü' => 'u', 'û' => 'u',
            'ñ' => 'n',
        ]);
        $soloAlfanumerico = preg_replace('/[^a-z0-9]+/', ' ', $sinTildes) ?? $sinTildes;

        return trim($soloAlfanumerico);
    }

    /**
     * Busca la categoría de la consulta: la de la palabra clave MÁS LARGA que aparezca como palabra completa
     * (admite plural simple: «fiestas», «ríos»). En empate gana la primera de la lista.
     *
     * @param  string  $consulta  Consulta cruda.
     * @return string|null Clave de categoría (`capital`, `gastronomia`...) o null si ninguna palabra clave aparece.
     */
    public static function detectarCategoria(string $consulta): ?string
    {
        $palabras = explode(' ', self::normalizar($consulta));
        $mejor = null;
        $largo = 0;

        foreach (self::PALABRAS_CLAVE as $categoria => $claves) {
            foreach ($claves as $clave) {
                if (strlen($clave) <= $largo) {
                    continue;
                }
                foreach ($palabras as $palabra) {
                    if ($palabra === $clave || $palabra === $clave.'s' || $palabra === $clave.'es') {
                        $mejor = $categoria;
                        $largo = strlen($clave);
                        break;
                    }
                }
            }
        }

        return $mejor;
    }

    /**
     * Busca el departamento nombrado en el texto, primero por su NOMBRE y, si no hay coincidencia, por su CAPITAL.
     * El nombre del departamento siempre gana: si la pasada por nombre encuentra algo, la capital ni se mira (así
     * «capital de bogota» sigue siendo Bogotá y no Cundinamarca, cuya capital también es Bogotá).
     *
     * @param  string  $texto  Consulta (o nombre recordado por el cliente).
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos` (con `id`, `nombre` y `capital`).
     * @return Departamento|null El departamento, o null si el texto no nombra ninguno ni su capital.
     *
     * @see self::detectarPorNombre() y self::detectarPorCapital() para las reglas de cada pasada.
     */
    public static function detectarDepartamento(string $texto, Collection $departamentos): ?Departamento
    {
        return self::resolverDepartamento($texto, $departamentos)[0];
    }

    /**
     * Igual que {@see self::detectarDepartamento()}, pero además dice por cuál vía se halló (necesario para saber si
     * hay que explicar «X es la capital de…»).
     *
     * @param  string  $texto  Consulta o nombre recordado.
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @return array{0: Departamento|null, 1: bool} [departamento, true si se halló por la capital].
     */
    private static function resolverDepartamento(string $texto, Collection $departamentos): array
    {
        $porNombre = self::detectarPorNombre($texto, $departamentos);
        if ($porNombre !== null) {
            return [$porNombre, false];
        }

        $porCapital = self::detectarPorCapital($texto, $departamentos);

        return [$porCapital, $porCapital !== null];
    }

    /**
     * Pasada por NOMBRE: gana el nombre normalizado MÁS LARGO que aparezca como frase.
     *
     * Cada departamento se prueba con su nombre completo y con variantes cortas derivadas del propio nombre (la parte
     * antes de una coma —«san andres» para «San Andrés, Providencia y Santa Catalina»— y sin el artículo inicial
     * —«guajira» para «La Guajira»—). Si nada casa, se admiten fragmentos de dos o más palabras de la consulta contenidos
     * en el nombre del departamento (p. ej. «san andres providencia»).
     *
     * @param  string  $texto  Consulta (o nombre recordado por el cliente).
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos` (con `id` y `nombre`).
     * @return Departamento|null El departamento, o null si el texto no nombra ninguno.
     */
    private static function detectarPorNombre(string $texto, Collection $departamentos): ?Departamento
    {
        $normal = self::normalizar($texto);
        if ($normal === '') {
            return null;
        }
        $enmarcado = ' '.$normal.' ';

        $mejor = null;
        $largo = 0;
        foreach ($departamentos as $departamento) {
            foreach (self::variantesDeNombre((string) $departamento->nombre) as $variante) {
                if (strlen($variante) > $largo && str_contains($enmarcado, ' '.$variante.' ')) {
                    $mejor = $departamento;
                    $largo = strlen($variante);
                }
            }
        }
        if ($mejor !== null) {
            return $mejor;
        }

        // Segunda pasada: un fragmento de la consulta (2+ palabras, sin vacías en los extremos) dentro del nombre.
        $palabras = explode(' ', $normal);
        $n = count($palabras);
        for ($tam = $n; $tam >= 2; $tam--) {
            for ($i = 0; $i + $tam <= $n; $i++) {
                $trozo = array_slice($palabras, $i, $tam);
                if (in_array($trozo[0], self::PALABRAS_VACIAS, true) || in_array($trozo[$tam - 1], self::PALABRAS_VACIAS, true)) {
                    continue;
                }
                $frase = implode(' ', $trozo);
                foreach ($departamentos as $departamento) {
                    if (str_contains(' '.self::normalizar((string) $departamento->nombre).' ', ' '.$frase.' ')) {
                        return $departamento;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Pasada por CAPITAL (solo si el nombre del departamento no apareció): la fuente es `list_departamentos.capital`,
     * sin listas de ciudades escritas a mano. Cada capital aporta variantes ({@see self::variantesDeCapital()}) que deben
     * aparecer como frase completa; gana la más larga. Una variante que identifique a DOS departamentos distintos se
     * descarta (p. ej. «bogota», capital de Bogotá y de Cundinamarca).
     *
     * @param  string  $texto  Consulta (o nombre recordado por el cliente).
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos` (con `id` y `capital`).
     * @return Departamento|null El departamento dueño de la capital nombrada, o null.
     */
    private static function detectarPorCapital(string $texto, Collection $departamentos): ?Departamento
    {
        $normal = self::normalizar($texto);
        if ($normal === '') {
            return null;
        }
        $enmarcado = ' '.$normal.' ';

        // variante → departamentos (por id) que la usan; así se detectan las ambiguas.
        $duenos = [];
        foreach ($departamentos as $departamento) {
            foreach (self::variantesDeCapital((string) $departamento->capital) as $variante) {
                $duenos[$variante][$departamento->id] = $departamento;
            }
        }

        $mejor = null;
        $largo = 0;
        foreach ($duenos as $variante => $deptos) {
            $variante = (string) $variante;
            if (count($deptos) === 1 && strlen($variante) > $largo && str_contains($enmarcado, ' '.$variante.' ')) {
                $mejor = reset($deptos);
                $largo = strlen($variante);
            }
        }

        return $mejor;
    }

    /**
     * Variantes normalizadas con las que se puede nombrar una capital (mínimo 4 caracteres cada una):
     *  1. La capital completa («cartagena de indias»).
     *  2. La parte antes de la primera coma («Bogotá, D.C.» → «bogota»).
     *  3. Con 3 o más palabras, las dos primeras, salvo que empiecen o terminen en palabra vacía
     *     («San José del Guaviare» → «san jose»).
     *  4. Con 3 o más palabras, la primera sola si mide 6 o más caracteres («Cartagena de Indias» → «cartagena»).
     *     Una capital de dos palabras («Puerto Carreño», «Santa Marta») no aporta su primera palabra: la frase completa
     *     ya la cubre y «puerto» o «santa» serían demasiado genéricas.
     *
     * @param  string  $capital  Valor crudo de `list_departamentos.capital` (puede venir vacío o null).
     * @return array<int, string> Variantes sin repetidos.
     */
    private static function variantesDeCapital(string $capital): array
    {
        $variantes = [self::normalizar($capital)];

        $antesDeComa = self::normalizar(explode(',', $capital)[0]);
        $variantes[] = $antesDeComa;

        $palabras = $antesDeComa === '' ? [] : explode(' ', $antesDeComa);
        if (count($palabras) >= 3) {
            $dos = array_slice($palabras, 0, 2);
            if (! in_array($dos[0], self::PALABRAS_VACIAS, true) && ! in_array($dos[1], self::PALABRAS_VACIAS, true)) {
                $variantes[] = implode(' ', $dos);
            }
            if (strlen($palabras[0]) >= 6) {
                $variantes[] = $palabras[0];
            }
        }

        return array_values(array_unique(array_filter($variantes, fn ($v) => strlen($v) >= 4)));
    }

    /**
     * Complemento «de …» para nombrar un departamento en la frase de la capital: «de Antioquia», «del Cesar».
     * Los departamentos que en español llevan artículo masculino (no consta en la base) están en
     * {@see self::DEPARTAMENTOS_CON_EL}; el resto («La Guajira», «Bogotá») va con «de».
     *
     * @param  string  $nombre  Nombre del departamento tal como está en la base.
     * @return string «de Antioquia», «del Cesar»…
     */
    private static function deDepartamento(string $nombre): string
    {
        return in_array(self::normalizar($nombre), self::DEPARTAMENTOS_CON_EL, true) ? 'del '.$nombre : 'de '.$nombre;
    }

    /**
     * Variantes normalizadas con las que se puede nombrar un departamento.
     *
     * @param  string  $nombre  Nombre tal como está en `list_departamentos.nombre`.
     * @return array<int, string> Nombre completo, parte antes de la primera coma y sin artículo inicial (sin repetidos ni vacíos).
     */
    private static function variantesDeNombre(string $nombre): array
    {
        $variantes = [self::normalizar($nombre)];
        $antesDeComa = self::normalizar(explode(',', $nombre)[0]);
        $variantes[] = $antesDeComa;
        foreach ($variantes as $v) {
            if (preg_match('/^(la|el|los|las) (.+)$/', $v, $m)) {
                $variantes[] = $m[2];
            }
        }

        return array_values(array_unique(array_filter($variantes, fn ($v) => $v !== '')));
    }

    /**
     * Texto y lista de una categoría, leídos con las mismas relaciones que la ficha ({@see SeccionFicha}).
     *
     * @param  string  $categoria  Clave de categoría.
     * @param  DepartamentoDescripcion  $d  Fila de `departamento_descripcion` (su `id` es la clave de las secciones hijas).
     * @return array{0: string|null, 1: array<int, array{nombre: string, detalle: string}>} [texto, lista].
     */
    private static function contenido(string $categoria, DepartamentoDescripcion $d): array
    {
        $unaFila = fn (string $relacion): mixed => $d->load($relacion)->getRelation($relacion);

        switch ($categoria) {
            case 'capital':
                $capital = $unaFila('capital')?->capital;
                $d->load('listaDepartamento');

                return [self::cortar($capital) ?? self::cortar($d->listaDepartamento?->capital), []];

            case 'clima':
                $clima = self::cortar($unaFila('climaDetalle')?->clima);
                if ($clima === null) {
                    // La ficha también muestra estos dos datos en su cabecera.
                    $clima = self::cortar(trim(($d->clima ?? '').'. '.($d->temperatura ?? ''), ' .'));
                }

                return [$clima, []];

            case 'cultura':
                $f = $unaFila('cultura');

                return [
                    self::cortar($f?->descripcion),
                    self::aLista(['Arte' => $f?->arte, 'Danza' => $f?->danza, 'Música' => $f?->musica]),
                ];

            case 'demografia':
                $f = $unaFila('demografia');

                return [
                    self::cortar($f?->poblacion) ?? self::cortar($d->poblacion),
                    self::aLista(['Densidad' => $f?->densidad, 'Subregiones' => $f?->subregiones]),
                ];

            case 'descripcion':
                return [self::cortar($d->contenido), []];

            case 'economia':
                return [self::cortar($unaFila('economia')?->economia) ?? self::cortar($d->actividad_economica), []];

            case 'etnografia':
                $d->load(['etnografia', 'etnias' => fn ($q) => $q->orderBy('id')]);
                $lista = $d->etnias->take(self::MAX_LISTA)->map(function ($e) {
                    $detalle = ResumenDepartamento::extracto((string) $e->contenido);
                    $lengua = ResumenDepartamento::texto($e->lengua);

                    return ['nombre' => (string) ResumenDepartamento::texto($e->nombre), 'detalle' => $detalle !== '' || $lengua === null ? $detalle : 'Lengua: '.$lengua];
                });

                return [self::cortar($d->etnografia?->contenido), self::filtrarLista($lista)];

            case 'fauna':
            case 'flora':
                $d->load(['faunaFlora', $categoria => fn ($q) => $q->orderBy('id')]);

                return [self::cortar($d->faunaFlora?->{$categoria}), self::itemsALista($d->{$categoria})];

            case 'festividad':
                $d->load(['festividades' => fn ($q) => $q->orderBy('id')]);

                return [null, self::itemsALista($d->festividades)];

            case 'gastronomia':
                return [self::cortar($unaFila('gastronomia')?->gastronomia), []];

            case 'geografia':
                $f = $unaFila('geografiaDetalle');

                return [
                    self::cortar($f?->ubicacion) ?? self::cortar($d->geografia),
                    self::aLista(['Límites' => $f?->limites, 'Relieve' => $f?->relieve]),
                ];

            case 'hidrografia':
                return [self::cortar($unaFila('hidrografia')?->hidrografia), []];

            case 'historia':
                return [self::cortar($unaFila('historia')?->historia), []];

            case 'personajes':
                $d->load(['personajes' => fn ($q) => $q->orderBy('id')]);

                return [null, self::itemsALista($d->personajes)];

            default: // sitios
                $d->load(['sitios' => fn ($q) => $q->orderBy('id')]);

                return [null, self::itemsALista($d->sitios)];
        }
    }

    /**
     * Convierte filas de una lista 1:N de la ficha (columnas `nombre` y `contenido`) en elementos `{nombre, detalle}`.
     *
     * @param  Collection<int, covariant SeccionDepartamento>  $items  Filas ordenadas por id.
     * @return array<int, array{nombre: string, detalle: string}> Hasta {@see self::MAX_LISTA} elementos con nombre.
     */
    private static function itemsALista(Collection $items): array
    {
        return self::filtrarLista($items->take(self::MAX_LISTA)->map(fn ($i) => [
            'nombre' => (string) ResumenDepartamento::texto($i->nombre),
            'detalle' => ResumenDepartamento::extracto((string) $i->contenido),
        ]));
    }

    /**
     * Arma una lista a partir de varios campos de una sola fila (p. ej. arte, danza y música de la cultura).
     *
     * @param  array<string, mixed>  $campos  Etiqueta => valor crudo (HTML o texto); los vacíos se omiten.
     * @return array<int, array{nombre: string, detalle: string}>
     */
    private static function aLista(array $campos): array
    {
        $lista = [];
        foreach ($campos as $nombre => $valor) {
            $detalle = ResumenDepartamento::extracto((string) $valor);
            if ($detalle !== '') {
                $lista[] = ['nombre' => $nombre, 'detalle' => $detalle];
            }
        }

        return array_slice($lista, 0, self::MAX_LISTA);
    }

    /**
     * Quita de una lista los elementos sin nombre y la reindexa.
     *
     * @param  Collection<int, array{nombre: string, detalle: string}>  $lista  Elementos ya convertidos.
     * @return array<int, array{nombre: string, detalle: string}>
     */
    private static function filtrarLista(Collection $lista): array
    {
        return $lista->filter(fn ($e) => $e['nombre'] !== '')->values()->all();
    }

    /**
     * HTML de la base → texto plano de hasta {@see self::LONGITUD_TEXTO} caracteres, cortado en un límite de palabra
     * (con «…» solo si hubo recorte).
     *
     * @param  mixed  $html  Valor crudo del campo (puede ser null).
     * @return string|null Texto plano, o null si el campo está vacío.
     */
    private static function cortar(mixed $html): ?string
    {
        $texto = ResumenDepartamento::texto($html);
        if ($texto === null || mb_strlen($texto) <= self::LONGITUD_TEXTO) {
            return $texto;
        }

        $corte = mb_substr($texto, 0, self::LONGITUD_TEXTO);
        // Si el carácter siguiente no es un espacio, el corte cayó dentro de una palabra: se retrocede al último espacio.
        if (mb_substr($texto, self::LONGITUD_TEXTO, 1) !== ' ' && ($pos = mb_strrpos($corte, ' ')) !== false && $pos > 0) {
            $corte = mb_substr($corte, 0, $pos);
        }

        return rtrim($corte, " \t,;:.-–—").'…';
    }

    /**
     * Nombre del departamento tal como está en la base (sin espacios sobrantes; algunas filas traen uno al final).
     *
     * @param  Departamento  $departamento  Fila de `list_departamentos`.
     * @return string Nombre real.
     */
    private static function nombreDe(Departamento $departamento): string
    {
        return trim((string) $departamento->nombre);
    }

    /**
     * Respuesta «no pude responder»: solo una frase corta, sin ejemplos ni plantillas de consulta.
     *
     * @param  string  $mensaje  Frase en español (tuteo), sin HTML.
     * @return array{ok: false, mensaje: string}
     */
    private static function noEntendi(string $mensaje): array
    {
        return ['ok' => false, 'mensaje' => $mensaje];
    }
}
