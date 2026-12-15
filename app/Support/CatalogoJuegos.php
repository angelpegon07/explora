<?php

namespace App\Support;

/**
 * Catálogo de los siete juegos del portal (`/juegos`): ÚNICA fuente de los datos que el portal muestra.
 *
 * Qué contiene cada juego
 *  - `slug`          carpeta de `public/juegos/juegos/<slug>/` (la lista cerrada vive en `config/juegos.php`; la prueba
 *                    `CatalogoJuegosTest` comprueba que ambas coinciden).
 *  - `id`            identificador corto para ids del DOM (pestañas del ranking, `data-id` de las tarjetas).
 *  - `corto`         etiqueta breve para la pestaña del ranking (los siete títulos largos no caben en una fila).
 *  - `titulo`        nombre que ve la persona (puede diferir del texto que el juego envía a la API).
 *  - `descripcion`   frase de la tarjeta, ajustada a lo que el juego hace de verdad.
 *  - `fondo`         imagen de fondo de la tarjeta (ruta bajo `public/`). Los trece juegos usan una PORTADA
 *                    animada a tarjeta completa (juegos/images/portadas/<id>.svg, 2026-12-14): el fondo de su mundo
 *                    (img/mundos/) con las piezas del juego encima; CSS dentro del SVG, quieta con prefers-reduced-motion.
 *  - `ilustracion`   ilustración centrada sobre el fondo (ruta bajo `public/`) o null; `ancha` indica que es apaisada.
 *  - `escena`       (opcional) la ilustración es una animación a tarjeta completa con fondo transparente (el astronauta de «Navega y aprende»).
 *  - `alt`           texto alternativo de la ilustración. Es '' a propósito: el título de la tarjeta ya nombra el juego,
 *                    así que fondo e ilustración son DECORATIVAS (un alt descriptivo repetiría el nombre al leerla).
 *  - `niveles`       niveles REALES que ofrece el juego, comprobados en su código (ver abajo). «Normal» es la etiqueta
 *                    que usa la API para los juegos que NO tienen niveles (banderas).
 *  - `ranking`       cómo consultar `GET /api/v1/ranking`, que exige `juego`, `nivel` y `categoria` (no existe un
 *                    ranking «global» por juego): `modos` (valores de `juego` que envía el juego a la API, con su
 *                    etiqueta; banderas tiene dos) y `categorias` (valores exactos de `categoria`).
 *
 * Niveles verificados en el código de cada juego (public/juegos/juegos/<slug>/…):
 *  - laberinto (js/lab-partida.js `NIVELES`): Principiante, Experto.
 *  - puzzle (script.js `seleccionar_nivel`): Principiante, Intermedio, Experto.
 *  - sopa_letras (juego.js `selectNivel`): Principiante, Intermedio, Experto (10, 7 y 5 minutos).
 *  - arrastra (js/ub-partida.js `NIVELES`): Principiante, Experto.
 *  - juego_ahorcado (js/ah-partida.js `NIVELES`): Principiante, Experto.
 *  - completa (js/cm-partida.js NIVELES): Principiante, Experto.
 *  - banderas-color (script.js): sin niveles; guarda siempre «Normal».
 * Por tanto solo «Puzzle», «Sopa de letras», «Parejas» (juego.js `PAREJAS`: 6, 8 y 10 parejas), «Ordena la historia»
 * (juego.js `TARJETAS`: 4, 6 y 8 tarjetas), «Clasifica al vuelo» (juego.js `NIVELES`: 3, 4 y 5 recipientes; los tres
 * 2026-12-14) y «Descubre el pueblo» (juego.js `NIVELES`: 8, 12 y 16 tarjetas; 2026-12-15) tienen «Intermedio»
 * y solo banderas «Normal»; el resto: Principiante y Experto.
 *
 * Las categorías están copiadas de los JSON/JS de cada juego (el valor es el `nombre` que el juego envía a la API);
 * `CatalogoJuegosTest` las compara con esos archivos para detectar desajustes.
 */
class CatalogoJuegos
{
    /** Etiqueta de «sin niveles» (la que guarda la API para los juegos de banderas). */
    public const NIVEL_NORMAL = 'Normal';

    /**
     * Paisajes del marco de los juegos: id => nombre visible, color del chip (`data-cat`), fondo e icono (rutas bajo public/).
     * El fondo es una escena SVG animada con CSS dentro del propio archivo (img/mundos/<id>.svg; se queda quieta con
     * prefers-reduced-motion) y el icono, su miniatura redonda (img/mundos/iconos/<id>.svg) para el botón del selector.
     * Los usan el selector de mundo (juegos/marco/dialogos) y la precarga del fondo (layouts/juego).
     */
    public const MUNDOS = [
        'desierto' => ['nombre' => 'Desierto', 'cat' => 8, 'fondo' => 'img/mundos/desierto.svg', 'icono' => 'img/mundos/iconos/desierto.svg'],
        'playa' => ['nombre' => 'Playa', 'cat' => 3, 'fondo' => 'img/mundos/playa.svg', 'icono' => 'img/mundos/iconos/playa.svg'],
        'espacio' => ['nombre' => 'Espacio', 'cat' => 6, 'fondo' => 'img/mundos/espacio.svg', 'icono' => 'img/mundos/iconos/espacio.svg'],
        'pradera' => ['nombre' => 'Pradera', 'cat' => 9, 'fondo' => 'img/mundos/pradera.svg', 'icono' => 'img/mundos/iconos/pradera.svg'],
        'aula' => ['nombre' => 'Aula', 'cat' => 5, 'fondo' => 'img/mundos/aula.svg', 'icono' => 'img/mundos/iconos/aula.svg'],
        'montana' => ['nombre' => 'Montaña', 'cat' => 11, 'fondo' => 'img/mundos/montana.svg', 'icono' => 'img/mundos/iconos/montana.svg'],
    ];

    /**
     * Categorías compartidas por laberinto, completa, sopa de letras y ahorcado (mismos nombres en sus JSON).
     *
     * @var list<string>
     */
    private const CATEGORIAS_GENERALES = [
        'Mapa Político de Colombia',
        'Evolución de la Bandera de Colombia',
        'Parques Nacionales de Colombia',
        'Hidrografía de Colombia',
        'Etnias de Colombia',
        'Relieve de Colombia',
        'Clima de Colombia',
    ];

    /**
     * Los siete juegos en el orden de las tarjetas.
     *
     * @return list<array{slug:string,id:string,corto:string,titulo:string,descripcion:string,fondo:string,ilustracion:?string,ancha:bool,alt:string,niveles:list<string>,url:string,ranking:array{modos:list<array{juego:string,etiqueta:string}>,categorias:list<string>}}>
     */
    public static function todos(): array
    {
        $dosNiveles = ['Principiante', 'Experto'];

        $juegos = [
            [
                'slug' => 'laberinto', 'id' => 'navega', 'corto' => 'Navega', 'titulo' => 'Navega y aprende',
                'descripcion' => 'Guía tu nave por el laberinto espacial y responde las preguntas para llegar a cada estación.',
                'fondo' => 'juegos/images/portadas/navega.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => $dosNiveles,
                'ranking' => ['modos' => [['juego' => 'laberinto', 'etiqueta' => 'Navega y aprende']], 'categorias' => self::CATEGORIAS_GENERALES],
            ],
            [
                'slug' => 'banderas-color', 'id' => 'banderas', 'corto' => 'Banderas', 'titulo' => 'Conoce las banderas',
                'descripcion' => 'Pinta las banderas de los departamentos de Colombia o adivina a cuál pertenece cada una.',
                'fondo' => 'juegos/images/portadas/banderas.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => [self::NIVEL_NORMAL],
                'ranking' => [
                    'modos' => [
                        ['juego' => 'Pinta la bandera', 'etiqueta' => 'Pinta la bandera'],
                        ['juego' => 'Adivina la bandera', 'etiqueta' => 'Adivina la bandera'],
                    ],
                    'categorias' => ['Categoría Única'],
                ],
            ],
            [
                'slug' => 'puzzle', 'id' => 'puzzle', 'corto' => 'Rompecabezas', 'titulo' => 'Rompecabezas',
                'descripcion' => 'Elige una categoría y arma el rompecabezas pieza por pieza.',
                'fondo' => 'juegos/images/portadas/puzzle.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => [
                    'modos' => [['juego' => 'Rompecabezas', 'etiqueta' => 'Rompecabezas']],
                    'categorias' => ['Mapa de Colombia', 'Etnias de Colombia', 'Geografía de Colombia', 'Fauna y Flora de Colombia'],
                ],
            ],
            [
                'slug' => 'sopa_letras', 'id' => 'sopa', 'corto' => 'Sopa', 'titulo' => 'Sopa de letras',
                'descripcion' => 'Encuentra en la sopa de letras las palabras de cada categoría antes de que se acabe el tiempo.',
                'fondo' => 'juegos/images/portadas/sopa.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Sopa de letras', 'etiqueta' => 'Sopa de letras']], 'categorias' => self::CATEGORIAS_GENERALES],
            ],
            [
                'slug' => 'arrastra', 'id' => 'ubica', 'corto' => 'Ubica', 'titulo' => 'Ubica los puntos',
                'descripcion' => 'Arrastra cada lugar hasta su sitio exacto en el mapa de Colombia.',
                'fondo' => 'juegos/images/portadas/ubica.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => $dosNiveles,
                'ranking' => [
                    'modos' => [['juego' => 'Arrastra y suelta', 'etiqueta' => 'Ubica los puntos']],
                    'categorias' => ['Etnias de Colombia', 'Capitales de Colombia', 'Parques Naturales de Colombia', 'Sitios Turísticos de Colombia'],
                ],
            ],
            [
                'slug' => 'juego_ahorcado', 'id' => 'ahorcado', 'corto' => 'Palabra', 'titulo' => 'Adivina la palabra',
                'descripcion' => 'Sigue las pistas y descubre la palabra letra a letra antes de agotar tus intentos.',
                'fondo' => 'juegos/images/portadas/ahorcado.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => $dosNiveles,
                'ranking' => ['modos' => [['juego' => 'Ahorcado', 'etiqueta' => 'Adivina la palabra']], 'categorias' => self::CATEGORIAS_GENERALES],
            ],
            [
                'slug' => 'completa', 'id' => 'completa', 'corto' => 'Completa', 'titulo' => 'Completa la oración',
                'descripcion' => 'Completa cada oración sobre Colombia con la palabra correcta.',
                'fondo' => 'juegos/images/portadas/completa.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => $dosNiveles,
                'ranking' => ['modos' => [['juego' => 'Completa la oración', 'etiqueta' => 'Completa la oración']], 'categorias' => self::CATEGORIAS_GENERALES],
            ],
            [
                'slug' => 'parejas', 'id' => 'parejas', 'corto' => 'Parejas', 'titulo' => 'Parejas',
                'descripcion' => 'Voltea las tarjetas y encuentra cada departamento con su capital o cada ciudad con su departamento.',
                'fondo' => 'juegos/images/portadas/parejas.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Parejas', 'etiqueta' => 'Parejas']], 'categorias' => ['Departamentos y capitales', 'Ciudades y departamentos', 'Departamentos y su croquis', 'Capitales y su croquis']],
            ],
            [
                'slug' => 'ordena', 'id' => 'ordena', 'corto' => 'Ordena', 'titulo' => 'Ordena la historia',
                'descripcion' => 'Cuelga las tarjetas en la cuerda en su orden: hechos de la historia, departamentos, picos, ríos, capitales y ciudades.',
                'fondo' => 'juegos/images/portadas/ordena.svg', 'ilustracion' => null, 'ancha' => false,
                // juego.js `TARJETAS`: 4, 6 y 8 tarjetas (2026-12-14).
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Ordena la historia', 'etiqueta' => 'Ordena la historia']], 'categorias' => ['Historia de Colombia', 'Creación de departamentos', 'Departamentos por tamaño', 'Picos y volcanes por altura', 'Ríos por longitud', 'Capitales por altitud', 'Ciudades por población', 'Departamentos por población']],
            ],
            [
                'slug' => 'clasifica', 'id' => 'clasifica', 'corto' => 'Clasifica', 'titulo' => 'Clasifica al vuelo',
                'descripcion' => 'Lanza cada tarjeta que cae a su recipiente antes de que toque el suelo: regiones, comidas, fiestas, animales y pisos térmicos.',
                'fondo' => 'juegos/images/portadas/clasifica.svg', 'ilustracion' => null, 'ancha' => false,
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Clasifica al vuelo', 'etiqueta' => 'Clasifica al vuelo']], 'categorias' => ['Fauna y flora', 'Cultura y lugares', 'Comidas y frutas', 'Fiestas y ritmos', 'Animales por grupo', 'Pisos térmicos']],
            ],
            [
                'slug' => 'descubre', 'id' => 'descubre', 'corto' => 'Descubre', 'titulo' => 'Descubre el pueblo',
                'descripcion' => 'Haz preguntas de sí o no, descarta tarjetas y descubre cuál es el pueblo indígena secreto.',
                'fondo' => 'juegos/images/portadas/descubre.svg', 'ilustracion' => null, 'ancha' => false,
                // juego.js `NIVELES`: 8, 12 y 16 tarjetas (2026-12-15); categorías = claves de datos.json `categorias`.
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Descubre el pueblo', 'etiqueta' => 'Descubre el pueblo']], 'categorias' => ['Dónde viven', 'Cómo viven', 'De todo un poco']],
            ],
            [
                'slug' => 'agua', 'id' => 'agua', 'corto' => 'Agua', 'titulo' => 'Haz llegar el agua',
                'descripcion' => 'Gira los tramos del río y lleva el agua desde la montaña hasta su vertiente.',
                'fondo' => 'juegos/images/portadas/agua.svg', 'ilustracion' => null, 'ancha' => false,
                // juego.js `NIVELES`: tableros de 4×4, 5×5 y 6×6 (2026-12-15); categorías = claves de datos.json `categorias`.
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Haz llegar el agua', 'etiqueta' => 'Haz llegar el agua']], 'categorias' => ['Grandes ríos', 'Ríos de las regiones', 'Todos los ríos']],
            ],
            [
                'slug' => 'ruta', 'id' => 'ruta', 'corto' => 'Ruta', 'titulo' => 'Ruta por Colombia',
                'descripcion' => 'Viaja de un departamento a otro pasando solo por vecinos que comparten límite.',
                'fondo' => 'juegos/images/portadas/ruta.svg', 'ilustracion' => null, 'ancha' => false,
                // juego.js `NIVELES`: viajes de 2–3, 4–5 y 5–7 pasos (2026-12-15); categorías = claves de datos.json `categorias`.
                'niveles' => ['Principiante', 'Intermedio', 'Experto'],
                'ranking' => ['modos' => [['juego' => 'Ruta por Colombia', 'etiqueta' => 'Ruta por Colombia']], 'categorias' => ['Por el mapa', 'Por su nombre', 'Por su capital']],
            ],
        ];

        return array_map(static function (array $j): array {
            $j['alt'] = '';
            $j['url'] = asset('juegos/juegos/'.$j['slug']).'/'; // barra final: el juego carga sus archivos con rutas relativas a ella

            return $j;
        }, $juegos);
    }

    /**
     * Datos de UN juego por su slug (lo usa el marco común de las páginas de juego para rotular el HUD con el nombre real).
     *
     * @param  string  $slug  Carpeta del juego (`config/juegos.php`).
     * @return array<string, mixed>|null La misma forma que {@see todos()}, o null si el slug no existe.
     */
    public static function porSlug(string $slug): ?array
    {
        foreach (self::todos() as $juego) {
            if ($juego['slug'] === $slug) {
                return $juego;
            }
        }

        return null;
    }

    /**
     * Niveles distintos que aparecen en el catálogo, en el orden de dificultad (para los chips del filtro).
     *
     * @return list<string>
     */
    public static function nivelesDisponibles(): array
    {
        $presentes = array_unique(array_merge(...array_column(self::todos(), 'niveles')));
        $orden = ['Principiante', 'Intermedio', 'Experto', self::NIVEL_NORMAL];

        return array_values(array_intersect($orden, $presentes));
    }

    /**
     * Cantidad de niveles de DIFICULTAD distintos (la etiqueta «Normal» significa «sin niveles» y no cuenta).
     *
     * @return int Con los datos actuales, 3 (Principiante, Intermedio, Experto).
     */
    public static function totalNiveles(): int
    {
        return count(array_filter(self::nivelesDisponibles(), static fn (string $n): bool => $n !== self::NIVEL_NORMAL));
    }

    /**
     * Cantidad de avatares disponibles: los archivos `N.png` de 1 a `explora.avatares_max` que existen en
     * `public/juegos/images/avatars/` (misma fuente que usa el perfil y la API; `lugar1.png`… no cuentan).
     *
     * @return int Número de avatares con imagen.
     */
    public static function totalAvatares(): int
    {
        $maximo = (int) config('explora.avatares_max', 35);
        $total = 0;
        for ($i = 1; $i <= $maximo; $i++) {
            if (is_file(public_path("juegos/images/avatars/$i.png"))) {
                $total++;
            }
        }

        return $total;
    }
}
