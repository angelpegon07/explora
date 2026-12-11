<?php

namespace App\Support;

use App\Models\Explora\Departamento;
use App\Models\Explora\DepartamentoDescripcion;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Lo que el chat de la portada sabe contestar SIN resolver un lugar concreto: ayuda sobre el propio chat, conversación
 * y emociones de un niño, temas ajenos a Explora (con una redirección amable), datos generales de Colombia, las cinco
 * regiones y una búsqueda de palabras en los textos de las fichas.
 *
 * Todo son reglas en PHP; los datos salen de la base de Explora (regiones, fichas) o son hechos estables de Colombia.
 * {@see ConsultaChat} la llama en dos puntos: {@see self::previa()} antes de buscar un lugar y {@see self::charla()}
 * cuando la frase no nombró ningún lugar ni tema.
 */
final class ChatGeneral
{
    /** Departamentos con costa en el mar Caribe (incluye las islas) y en el océano Pacífico. */
    private const CON_COSTA = [
        'La Guajira', 'Magdalena', 'Atlántico', 'Bolívar', 'Sucre', 'Córdoba', 'Antioquia',
        'San Andrés, Providencia y Santa Catalina', 'Chocó', 'Valle del Cauca', 'Cauca', 'Nariño',
    ];

    /** Palabra de la frase (normalizada) → fragmento del nombre normalizado de la región en `regiones.nombre`. */
    private const REGIONES = [
        'caribe' => 'caribe', 'caribena' => 'caribe', 'caribeno' => 'caribe',
        'amazonia' => 'amazonica', 'amazonica' => 'amazonica', 'amazonico' => 'amazonica',
        'andina' => 'andina', 'andino' => 'andina',
        'pacifica' => 'pacifica', 'pacifico' => 'pacifica',
        'orinoquia' => 'orinoquia', 'llanos' => 'orinoquia', 'llanera' => 'orinoquia',
    ];

    /** Tema → [tabla `regiones_*`, columna]. `fauna` y `flora` comparten tabla. */
    private const TABLAS_REGION = [
        'clima' => ['regiones_clima', 'clima'], 'cultura' => ['regiones_cultura', 'cultura'],
        'demografia' => ['regiones_demografia', 'demografia'], 'economia' => ['regiones_economia', 'economia'],
        'etnografia' => ['regiones_etnografia', 'etnografia'], 'fauna' => ['regiones_fauna_flora', 'fauna'],
        'flora' => ['regiones_fauna_flora', 'flora'], 'festividad' => ['regiones_festividades', 'festividades'],
        'gastronomia' => ['regiones_gastronomia', 'gastronomia'], 'geografia' => ['regiones_geografia', 'geografia'],
        'hidrografia' => ['regiones_hidrografia', 'hidrografia'], 'historia' => ['regiones_historia', 'historia'],
        'sitios' => ['regiones_sitios', 'sitios'],
    ];

    private const TITULOS_TEMA = [
        'clima' => 'Clima', 'cultura' => 'Cultura', 'demografia' => 'Población', 'economia' => 'Economía',
        'etnografia' => 'Etnografía', 'fauna' => 'Fauna', 'flora' => 'Flora', 'festividad' => 'Festividades',
        'gastronomia' => 'Gastronomía', 'geografia' => 'Geografía', 'hidrografia' => 'Hidrografía',
        'historia' => 'Historia', 'sitios' => 'Sitios de interés', 'descripcion' => 'Descripción',
    ];

    /** Sección donde se busca una palabra suelta → [tabla, columnas de texto, «la gastronomía»]. */
    private const SECCIONES_BUSQUEDA = [
        'gastronomia' => ['departamento_gastronomia', ['gastronomia'], 'la gastronomía'],
        'cultura' => ['departamento_cultura', ['descripcion', 'arte', 'danza', 'musica'], 'la cultura'],
        'economia' => ['departamento_economia', ['economia'], 'la economía'],
        'descripcion' => ['departamento_descripcion', ['contenido'], 'la descripción'],
    ];

    /** Palabras que no sirven para buscar en las fichas. */
    private const PALABRAS_SUELTAS = [
        'que', 'cual', 'cuales', 'cuanto', 'cuantos', 'cuanta', 'cuantas', 'como', 'donde', 'quien', 'quienes', 'cuando',
        'porque', 'para', 'sobre', 'algo', 'dime', 'dame', 'cuentame', 'hablame', 'quiero', 'saber', 'conocer', 'tengo',
        'tiene', 'tienen', 'hay', 'son', 'esta', 'estan', 'este', 'estos', 'estas', 'esto', 'eso', 'esos', 'esas', 'tipico',
        'tipica', 'tipicos', 'tipicas', 'pais', 'colombia', 'colombiano', 'colombiana', 'departamento', 'departamentos',
        'ciudad', 'ciudades', 'lugar', 'lugares', 'mucho', 'muchos', 'mucha', 'muchas', 'bien', 'muy', 'pero', 'tambien',
        'puedo', 'puedes', 'favor', 'gracias', 'hola', 'region', 'regiones', 'nombre', 'nombres', 'cosas', 'cosa', 'otro',
        'otra', 'otros', 'otras', 'mismo', 'misma', 'hace', 'hacen', 'quiere', 'quieren', 'dice', 'dicen', 'llama', 'llaman',
    ];

    private const CLAVE_INDICE = 'chat.indice_fichas.v1';

    /** Índice de búsqueda ya cargado en este proceso (evita releer la caché en cada consulta). */
    private static ?array $indice = null;

    private const AYUDA = 'Puedo contarte de los departamentos de Colombia y de sus capitales: el clima, la comida, las fiestas, '
        .'los animales, las plantas, los sitios, los personajes y la historia. Prueba con «qué se come en Boyacá», '
        .'«animales del Amazonas» o «clima de la región Caribe».';

    private const APP = 'En Explora puedes tocar el mapa para conocer cada departamento y entrar al portal de juegos para poner '
        .'a prueba lo que aprendiste. Con tu usuario de estudiante guardas tus partidas y ves tu perfil.';

    /**
     * Respuestas que NO dependen de un lugar y deben ganar a la búsqueda de lugares («tengo hambre» no es la Guajira,
     * «región Pacífica» no es el Cauca).
     *
     * @param  string  $resto  Consulta normalizada, sin el saludo inicial.
     * @param  Collection<int, Departamento>  $departamentos  Filas de `list_departamentos`.
     * @return array<string, mixed>|null Respuesta, o null si no es de este tipo.
     */
    public static function previa(string $resto, Collection $departamentos): ?array
    {
        $enmarcado = ' '.$resto.' ';

        if (preg_match('/\b(tengo|tenemos|me da|siento) (mucha )?hambre\b/', $resto) === 1) {
            return self::resp('Uy, qué hambre. Pregúntame qué se come en algún departamento, por ejemplo «qué se come en Santander».');
        }

        if (preg_match('/\b(ayuda|ayudame|ayudar|que puedes hacer|que sabes|que haces|que puedo preguntar(te)?|que te (puedo )?pregunt\w+|ejemplos?|como funciona|como te uso|en que (me )?(ayudas|puedes ayudar\w*)|para que sirves|no entiendo)\b/', $resto) === 1
            && preg_match('/\b(tarea|matematicas|deberes)\b/', $resto) !== 1) {
            return self::resp(self::AYUDA);
        }

        if (preg_match('/\b(como (juego|jugar)|que juegos|quiero jugar|hay (un )?(juego|quiz|test)|como inicio sesion|como entro|mi perfil|para que sirve (el )?mapa|como uso (el )?mapa)\b/', $resto) === 1) {
            return self::resp(self::APP);
        }

        if (preg_match('/\beje cafetero\b/', $resto) === 1) {
            return self::resp('El Eje Cafetero es la zona del café y reúne sobre todo a Caldas, Quindío y Risaralda. Pregúntame por cualquiera de ellos.');
        }

        if (preg_match('/\bsimon bolivar\b|\bel libertador\b/', $resto) === 1) {
            return self::resp('Simón Bolívar fue el Libertador: lideró la independencia de Colombia y de otros países de América del Sur. El departamento de Bolívar lleva su nombre.');
        }

        // Comparaciones que las fichas no permiten calcular (la de tamaño ya la resuelve ConsultaChat con las cifras reales).
        if (preg_match('/\b(cual|cuales|que)\b.*\bmas (caliente|calido|frio|helado|poblado|habitantes|lluvioso|seco|rico|pobre|antiguo|viejo|bonito|lindo|famoso|visitado|turistico|peligroso)\b|\bcual tiene mas\b/', $resto) === 1) {
            return self::resp('Todavía no sé comparar eso entre departamentos. Pregúntame por el clima o la población de uno en concreto.');
        }

        if (! self::nombraLugar($enmarcado, $departamentos)) {
            foreach (self::datosGenerales() as [$patron, $texto]) {
                if (preg_match($patron, $resto) === 1) {
                    return self::resp($texto);
                }
            }
        }

        return self::regiones($resto, $departamentos) ?? self::costa($enmarcado, $departamentos);
    }

    /**
     * Conversación, emociones y temas ajenos. Solo se llama cuando la frase no nombró lugar ni tema.
     *
     * @param  string  $resto  Consulta normalizada, sin el saludo inicial.
     * @return array<string, mixed>|null
     */
    public static function charla(string $resto): ?array
    {
        foreach (self::charlas() as [$patron, $variantes]) {
            if (preg_match($patron, $resto) === 1) {
                return self::resp($variantes[array_rand($variantes)]);
            }
        }

        return null;
    }

    /**
     * Busca una palabra de la frase en los textos de las fichas (gastronomía, cultura, economía y descripción) y dice en
     * qué departamentos aparece. Solo para frases que no nombraron lugar ni tema («arepa», «bandeja paisa», «café»).
     *
     * @param  string  $resto  Consulta normalizada, sin el saludo inicial.
     * @return array<string, mixed>|null
     */
    public static function buscarEnFichas(string $resto): ?array
    {
        $palabras = array_values(array_filter(
            explode(' ', $resto),
            fn (string $p) => mb_strlen($p) >= 4 && ! in_array($p, self::PALABRAS_SUELTAS, true) && ! ctype_digit($p)
        ));
        if ($palabras === []) {
            return null;
        }
        $palabras = array_slice($palabras, 0, 4);

        // Primero la frase entera («bandeja paisa»); si no aparece, cada palabra por separado.
        $candidatos = count($palabras) > 1 ? array_merge([implode(' ', $palabras)], $palabras) : $palabras;

        $indice = self::indice();
        foreach ($candidatos as $termino) {
            // Departamentos donde aparece, por sección. Si aparece en más de seis en total, la palabra es demasiado común.
            $patron = '/(?<![a-z0-9])'.preg_quote($termino, '/').'(s|es)?(?![a-z0-9])/';
            $porSeccion = [];
            foreach ($indice as $clave => $textos) {
                foreach ($textos as $nombre => $texto) {
                    if (preg_match($patron, $texto) === 1) {
                        $porSeccion[$clave][] = $nombre;
                    }
                }
            }
            if ($porSeccion === []) {
                continue;
            }

            $todos = array_values(array_unique(array_merge(...array_values($porSeccion))));
            if (count($todos) > 6) {
                return self::resp('«'.$termino.'» aparece en muchos departamentos. Pregúntame por uno en concreto y te cuento qué dice de eso.');
            }

            // La sección con más departamentos es la más representativa.
            uasort($porSeccion, fn (array $x, array $y) => count($y) <=> count($x));
            $mejor = array_key_first($porSeccion);

            return self::resp('«'.$termino.'» se menciona en '.self::SECCIONES_BUSQUEDA[$mejor][2].' de '.self::unir($porSeccion[$mejor]).'. Pregúntame por ese departamento y te cuento más.');
        }

        return null;
    }

    /**
     * @return array<int, array{0: string, 1: string}> [patrón sobre la consulta normalizada, respuesta].
     */
    private static function datosGenerales(): array
    {
        return [
            ['/\b(ave|pajaro) (nacional|de colombia)\b|\bsimbolo.*\bave\b/', 'El ave nacional de Colombia es el cóndor de los Andes, una de las aves voladoras más grandes del mundo.'],
            ['/\bflor (nacional|de colombia)\b/', 'La flor nacional de Colombia es la orquídea Cattleya trianae, también llamada flor de mayo.'],
            ['/\barbol (nacional|de colombia)\b/', 'El árbol nacional de Colombia es la palma de cera del Quindío, la palma más alta del mundo.'],
            ['/\bbandera\b/', 'La bandera de Colombia tiene tres colores: amarillo, azul y rojo.'],
            ['/\b(idioma|lengua) (oficial|de colombia|se habla|hablan)|\bque (idioma|lengua)\b|\bque hablan en colombia\b/', 'En Colombia se habla español, y además hay muchas lenguas indígenas y criollas.'],
            ['/\bmoneda\b|\bpeso colombiano\b/', 'La moneda de Colombia es el peso colombiano.'],
            ['/\bindependencia\b/', 'Colombia celebra su independencia el 20 de julio, por el Grito de Independencia de 1810. La Batalla de Boyacá, el 7 de agosto de 1819, aseguró la libertad.'],
            ['/\brio (mas )?(largo|importante|principal|grande)\b/', 'El río más importante de Colombia es el Magdalena, de unos 1.500 kilómetros. Por el sur del país también pasa el Amazonas, el más caudaloso del mundo.'],
            ['/\b(punto|pico|montana|cerro|nevado) (mas )?alt[oa]\b|\bmas alt[oa] de colombia\b/', 'El punto más alto de Colombia es el pico Cristóbal Colón, en la Sierra Nevada de Santa Marta, con cerca de 5.700 metros.'],
        ];
    }

    /**
     * @return array<int, array{0: string, 1: array<int, string>}> [patrón, respuestas posibles].
     */
    private static function charlas(): array
    {
        $fuera = 'Eso no es para este chat. Mejor pregúntame algo de los departamentos de Colombia.';

        return [
            ['/\b(groseria|groserias|grosero|maldicion|maldiciones|bomba|bombas|matar|asesinar|arma|armas|pistola|droga|drogas|sexo|desnud[oa]|porno)\b/', [$fuera]],
            ['/\b(me siento|estoy|ando) (muy |un poco )?(triste|mal|solo|sola|enojad[oa]|bravo|brava|asustad[oa])\b|\btengo miedo\b|\bestoy llorando\b|\btriste\b/', ['Ay, lamento que te sientas así. Aquí estoy contigo. Si quieres, te cuento algo bonito de un departamento de Colombia.']],
            ['/\bestoy (muy )?(feliz|contento|contenta|alegre|emocionad[oa])\b/', ['¡Qué alegría! Eso se merece un paseo por Colombia: elige un departamento y lo exploramos.']],
            ['/\b(me aburro|estoy aburrid[oa]|aburrid[oa]|aburrimiento)\b/', ['Entonces exploremos. Dime un departamento y te cuento qué comen, qué animales viven allí o cuáles son sus fiestas.']],
            ['/\b(tengo sueno|estoy cansad[oa]|me duermo)\b/', ['Descansar es importante. Cuando despiertes, te espero para seguir conociendo Colombia.']],
            ['/\bte (quiero|amo|adoro)\b|\beres (muy )?(lind[oa]|genial|buen[oa]|amig[oa]|divertid[oa]|inteligente|el mejor)\b|\bme caes bien\b/', ['Qué lindo, gracias. A mí también me gusta charlar contigo sobre Colombia.']],
            ['/\beres (un |una )?(robot|maquina|computadora|programa|persona|humano|humana|real)\b|\bhablo con (un|una) (robot|persona)\b/', ['Soy el chat de Explora, un programa que conoce los departamentos de Colombia. No soy una persona, pero me encanta contarte cosas.']],
            ['/\bquien te (creo|hizo|programo|invento|construyo)\b/', ['Me hicieron para Explora, para que aprendas de Colombia mientras juegas.']],
            ['/\bcuantos anos tienes\b|\bque edad tienes\b/', ['No tengo edad como las personas. Soy un programa y siempre estoy listo para charlar de Colombia.']],
            ['/\bdonde (vives|estas)\b/', ['Vivo aquí, dentro de Explora, junto al mapa de Colombia.']],
            ['/\b(tarea|deberes|matematicas|ingles|ciencias|ortografia)\b|\bcuanto es\b|\b\d+ (mas|menos|por|entre|x) \d+\b/', ['De tareas y cuentas no sé. Lo mío son los departamentos de Colombia.']],
            ['/\b(futbol|mundial|messi|james|ronaldo|gol|goles|partido|champions|baloncesto|tenis|nba)\b/', ['De deportes no sé. Lo mío es la geografía, la cultura y la naturaleza de Colombia.']],
            ['/\b(presidente|presidenta|elecciones|gobierno|politica|politico|congreso|senador)\b/', ['De política no sé. Aquí conocemos los departamentos de Colombia, su gente y su naturaleza.']],
        ];
    }

    /**
     * Las cinco regiones de Explora: lista, o la ficha de una región (descripción o un tema).
     *
     * @return array<string, mixed>|null
     */
    private static function regiones(string $resto, Collection $departamentos): ?array
    {
        $enmarcado = ' '.$resto.' ';
        $palabras = explode(' ', $resto);

        if (preg_match('/\b(regiones|cuantas regiones|cuales son las regiones)\b/', $resto) === 1 && ! str_contains($enmarcado, ' region ')) {
            $filas = DB::connection('explora')->table('regiones')->where('estado', 'ACTIVO')->orderBy('id')->get(['id', 'nombre', 'departamentos']);
            if ($filas->isEmpty()) {
                return null;
            }
            $nombres = $filas->map(fn ($f) => self::nombreRegion((string) $f->nombre))->all();

            return self::resp('En Explora hay '.count($nombres).' regiones: '.self::unir($nombres).'. Pregúntame por una, por ejemplo «hablame de la región Andina».');
        }

        $clave = null;
        foreach ($palabras as $p) {
            if (isset(self::REGIONES[$p])) {
                $clave = self::REGIONES[$p];
                break;
            }
        }
        if ($clave === null) {
            return null;
        }
        $conRegion = str_contains($enmarcado, ' region ') || str_contains($enmarcado, ' regiones ');
        $fuerte = in_array($clave, ['amazonica', 'orinoquia'], true) && ! in_array('amazonas', $palabras, true);
        if (! $conRegion && ! ($fuerte && count($palabras) <= 6) && ! (count($palabras) <= 4 && ! str_contains($enmarcado, ' mar '))) {
            return null;
        }

        $fila = DB::connection('explora')->table('regiones')->where('estado', 'ACTIVO')->orderBy('id')->get()
            ->first(fn ($f) => str_contains(ConsultaChat::normalizar((string) $f->nombre), $clave));
        if ($fila === null) {
            return null;
        }

        $nombre = self::nombreRegion((string) $fila->nombre);
        $tema = ConsultaChat::detectarTema($resto);
        $ids = array_filter(array_map('intval', explode(',', (string) $fila->departamentos)));
        $lista = $departamentos->whereIn('id', $ids)->values()->map(fn ($d) => [
            'nombre' => trim((string) $d->nombre),
            'detalle' => trim((string) $d->capital) !== '' ? 'Capital: '.trim((string) $d->capital) : '',
        ])->all();

        if (isset(self::TABLAS_REGION[$tema ?? ''])) {
            [$tabla, $columna] = self::TABLAS_REGION[$tema];
            $valor = DB::connection('explora')->table($tabla)->where('region', $fila->id)->orderBy('id')->value($columna);
            $texto = ConsultaChat::cortar($valor);
            if ($texto !== null && $texto !== '') {
                return self::resp($texto, self::TITULOS_TEMA[$tema].' de la '.$nombre, $tema);
            }

            return self::resp('Todavía no tengo ese dato de la '.$nombre.'.', null, $tema);
        }

        $texto = ConsultaChat::cortar($fila->descripcion) ?? 'La '.$nombre.' reúne varios departamentos.';

        return self::resp($texto, 'Descripción de la '.$nombre, 'descripcion', $lista);
    }

    /**
     * Preguntas sobre el mar: qué departamentos tienen costa o si uno concreto la tiene.
     *
     * @return array<string, mixed>|null
     */
    private static function costa(string $enmarcado, Collection $departamentos): ?array
    {
        if (! preg_match('/ (mar|costa|costas|playa|playas|oceano|oceanos) /', $enmarcado)
            || ! preg_match('/ (tienen?|hay|con|sin|no|salida|banan?) /', $enmarcado)) {
            return null;
        }

        $normalizadas = array_map([ConsultaChat::class, 'normalizar'], self::CON_COSTA);
        foreach ($departamentos as $d) {
            $nombre = ConsultaChat::normalizar(trim((string) $d->nombre));
            if ($nombre !== '' && $nombre !== 'meta' && str_contains($enmarcado, ' '.$nombre.' ')) {
                $nombreReal = trim((string) $d->nombre);

                return in_array($nombre, $normalizadas, true)
                    ? self::resp($nombreReal.' sí tiene costa.')
                    : self::resp($nombreReal.' no tiene costa: no está junto al mar.');
            }
        }

        if (preg_match('/ (no tienen|sin) /', $enmarcado)) {
            $sin = $departamentos->map(fn ($d) => trim((string) $d->nombre))
                ->reject(fn ($n) => in_array(ConsultaChat::normalizar($n), $normalizadas, true))->values()->all();

            return self::resp('No tienen mar: '.self::unir($sin).'.');
        }

        return self::resp('Tienen costa en el mar Caribe: La Guajira, Magdalena, Atlántico, Bolívar, Sucre, Córdoba, Antioquia y San Andrés, Providencia y Santa Catalina. '
            .'En el océano Pacífico: Chocó, Valle del Cauca, Cauca y Nariño.');
    }

    /**
     * Índice de búsqueda: por sección y departamento, el texto plano y normalizado de las fichas.
     *
     * Las tablas de fichas guardan decenas de MB de HTML (con imágenes incrustadas), así que buscar con `LIKE` en cada
     * consulta cuesta más de un segundo. Se construye una vez, sin etiquetas ni imágenes (queda en unos cientos de KB),
     * y se guarda en caché un día. Si se edita una ficha, `php artisan cache:clear` lo reconstruye al instante.
     *
     * @return array<string, array<string, string>> sección → nombre del departamento → texto normalizado.
     */
    private static function indice(): array
    {
        return self::$indice ??= Cache::remember(self::CLAVE_INDICE, now()->addDay(), fn () => self::construirIndice());
    }

    /** @return array<string, array<string, string>> */
    private static function construirIndice(): array
    {
        $nombres = DepartamentoDescripcion::query()->with('listaDepartamento')->get(['id', 'departamento'])
            ->mapWithKeys(fn ($d) => [(int) $d->id => trim((string) $d->listaDepartamento?->nombre)])->all();

        $indice = [];
        foreach (self::SECCIONES_BUSQUEDA as $clave => [$tabla, $columnas]) {
            $pk = $tabla === 'departamento_descripcion' ? 'id' : 'departamento';
            $tablaBd = DB::connection('explora')->table($tabla);
            // De pocas filas en pocas filas: cada una puede pesar varios MB.
            foreach (array_chunk($tablaBd->pluck('id')->all(), 4) as $ids) {
                foreach (DB::connection('explora')->table($tabla)->whereIn('id', $ids)->get(array_merge([$pk], $columnas)) as $fila) {
                    $nombre = $nombres[(int) $fila->{$pk}] ?? '';
                    if ($nombre === '') {
                        continue;
                    }
                    $texto = '';
                    foreach ($columnas as $columna) {
                        $texto .= ' '.(ResumenDepartamento::texto($fila->{$columna}) ?? '');
                    }
                    $indice[$clave][$nombre] = ($indice[$clave][$nombre] ?? '').' '.ConsultaChat::normalizar($texto);
                }
            }
        }

        return $indice;
    }

    /** La frase nombra un departamento o una capital (con más de tres letras; «meta» también es palabra común). */
    private static function nombraLugar(string $enmarcado, Collection $departamentos): bool
    {
        foreach ($departamentos as $d) {
            foreach ([$d->nombre, $d->capital] as $nombre) {
                $normal = ConsultaChat::normalizar(trim((string) $nombre));
                if (mb_strlen($normal) > 3 && $normal !== 'meta' && str_contains($enmarcado, ' '.$normal.' ')) {
                    return true;
                }
            }
        }

        return false;
    }

    private static function nombreRegion(string $nombre): string
    {
        return mb_convert_case(mb_strtolower(trim($nombre), 'UTF-8'), MB_CASE_TITLE, 'UTF-8');
    }

    /** @param  array<int, string>  $nombres */
    private static function unir(array $nombres): string
    {
        if (count($nombres) <= 1) {
            return $nombres[0] ?? '';
        }

        return implode(', ', array_slice($nombres, 0, -1)).' y '.end($nombres);
    }

    /**
     * @param  array<int, array{nombre: string, detalle: string}>  $lista
     * @return array<string, mixed>
     */
    private static function resp(string $texto, ?string $titulo = null, ?string $categoria = null, array $lista = []): array
    {
        return ['ok' => true, 'departamento' => null, 'categoria' => $categoria, 'titulo' => $titulo, 'texto' => $texto, 'lista' => $lista];
    }
}
