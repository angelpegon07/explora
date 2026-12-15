<?php

namespace Tests\Feature;

use App\Support\CatalogoJuegos;
use Tests\TestCase;

/**
 * Vigila que el catálogo del portal de juegos (App\Support\CatalogoJuegos) diga la verdad: mismos juegos que
 * `config/juegos.php`, imágenes que existen, categorías iguales a las de los datos de cada juego, niveles que el código
 * del juego de verdad ofrece y valores que la API de ranking aceptaría (listas blancas de `config/explora.php`).
 * No escribe en la base de datos.
 */
class CatalogoJuegosTest extends TestCase
{
    /** Los slugs del catálogo son EXACTAMENTE los de la lista cerrada `config/juegos.php`, en cualquier orden. */
    public function test_los_slugs_coinciden_con_config_juegos(): void
    {
        $slugs = array_column(CatalogoJuegos::todos(), 'slug');
        $this->assertCount(count(config('juegos')), $slugs);
        $this->assertEqualsCanonicalizing(config('juegos'), $slugs);
        $this->assertCount(count(config('juegos')), array_unique(array_column(CatalogoJuegos::todos(), 'id')), 'ids únicos');
    }

    /** Fondos e ilustraciones existen en `public/` y los enlaces llevan barra final. */
    public function test_imagenes_existen_y_enlaces_tienen_barra_final(): void
    {
        foreach (CatalogoJuegos::todos() as $j) {
            $this->assertFileExists(public_path($j['fondo']), $j['slug'].' fondo');
            if ($j['ilustracion'] !== null) {
                $this->assertFileExists(public_path($j['ilustracion']), $j['slug'].' ilustración');
            }
            $this->assertSame('', $j['alt'], 'las imágenes son decorativas');
            $this->assertSame(asset('juegos/juegos/'.$j['slug']).'/', $j['url']);
            $this->assertNotSame('', trim($j['descripcion']));
        }
    }

    /**
     * Los niveles y categorías del catálogo son valores que la API acepta (lo contrario daría 422 en el ranking) y los
     * `juego` que se consultan están en la lista blanca de juegos.
     */
    public function test_valores_aceptados_por_la_api_de_ranking(): void
    {
        foreach (CatalogoJuegos::todos() as $j) {
            foreach ($j['niveles'] as $nivel) {
                $this->assertContains($nivel, config('explora.niveles'), $j['slug']);
            }
            foreach ($j['ranking']['modos'] as $modo) {
                $this->assertContains($modo['juego'], config('explora.juegos'), $j['slug']);
            }
            foreach ($j['ranking']['categorias'] as $categoria) {
                $this->assertMatchesRegularExpression('/^[\p{L}\p{N}][\p{L}\p{N} .,:;()\/¿?¡!_-]{0,99}$/u', $categoria);
            }
        }
    }

    /**
     * Las categorías del catálogo son las `nombre` de los datos de cada juego (JSON o `data.js`): si alguien renombra una
     * categoría en el juego sin tocar el catálogo, el ranking del portal consultaría una categoría inexistente.
     */
    public function test_las_categorias_coinciden_con_los_datos_de_cada_juego(): void
    {
        $base = public_path('juegos/juegos');
        $fuentes = [
            'laberinto' => ['json', "$base/laberinto/js/preguntas.json"],
            'puzzle' => ['json', "$base/puzzle/categorias.json"],
            'sopa_letras' => ['json', "$base/sopa_letras/datos.json"],
            'juego_ahorcado' => ['json', "$base/juego_ahorcado/pistas.json"],
            'completa' => ['json', "$base/completa/completa.json"],
            'arrastra' => ['js', "$base/arrastra/data.js"],
        ];
        $catalogo = array_column(CatalogoJuegos::todos(), null, 'slug');

        foreach ($fuentes as $slug => [$tipo, $archivo]) {
            if ($tipo === 'json') {
                $datos = json_decode((string) file_get_contents($archivo), true, 512, JSON_THROW_ON_ERROR);
                $reales = array_values(array_map(fn ($c) => $c['nombre'] ?? $c['categoria'], $datos));
            } else {
                // data.js: `categories: [ { id, name: "…", … } ]`; las ubicaciones también llevan `name`, pero a mayor sangría.
                preg_match_all('/^ {12}name: "([^"]+)"/m', (string) file_get_contents($archivo), $m);
                $reales = $m[1];
            }
            $this->assertEqualsCanonicalizing($reales, $catalogo[$slug]['ranking']['categorias'], "Categorías de $slug");
        }
        // Banderas: una sola categoría fija y nivel «Normal».
        $this->assertSame(['Categoría Única'], $catalogo['banderas-color']['ranking']['categorias']);
        $this->assertSame(['Normal'], $catalogo['banderas-color']['niveles']);
    }

    /**
     * Los niveles del catálogo existen en el código de cada juego (las cadenas que el juego envía a la API) y el juego
     * no ofrece ninguno de los que NO están en el catálogo.
     */
    public function test_los_niveles_existen_en_el_codigo_de_cada_juego(): void
    {
        $base = public_path('juegos/juegos');
        $codigo = [
            'laberinto' => "$base/laberinto/js/lab-partida.js",
            'puzzle' => "$base/puzzle/js/pz-partida.js",
            'sopa_letras' => "$base/sopa_letras/juego.js",
            'juego_ahorcado' => "$base/juego_ahorcado/js/ah-partida.js",
            'completa' => "$base/completa/js/cm-partida.js",
            'arrastra' => "$base/arrastra/js/ub-partida.js",
            'banderas-color' => "$base/banderas-color/script.js",
        ];
        $catalogo = array_column(CatalogoJuegos::todos(), null, 'slug');

        foreach ($codigo as $slug => $archivo) {
            $fuente = (string) file_get_contents($archivo);
            foreach (['Principiante', 'Intermedio', 'Experto', 'Normal'] as $nivel) {
                $en = str_contains($fuente, '"'.$nivel.'"') || str_contains($fuente, "'".$nivel."'");
                $this->assertSame($en, in_array($nivel, $catalogo[$slug]['niveles'], true), "$slug / $nivel");
            }
        }
    }

    /** Las cifras del hero salen de los datos: 7 juegos, 3 niveles de dificultad y tantos avatares como archivos. */
    public function test_las_cifras_se_calculan_de_los_datos(): void
    {
        $this->assertSame(['Principiante', 'Intermedio', 'Experto', 'Normal'], CatalogoJuegos::nivelesDisponibles());
        $this->assertSame(3, CatalogoJuegos::totalNiveles());
        $archivos = glob(public_path('juegos/images/avatars/*.png')) ?: [];
        $numerados = array_filter($archivos, fn ($f) => preg_match('/\/\d+\.png$/', $f) === 1);
        $this->assertSame(count($numerados), CatalogoJuegos::totalAvatares());
        $this->assertSame((int) config('explora.avatares_max'), CatalogoJuegos::totalAvatares());
    }

    /** `porSlug()` (lo usa el HUD del marco de los juegos) devuelve el juego pedido y null si el slug no existe. */
    public function test_por_slug_devuelve_el_juego_o_null(): void
    {
        foreach (config('juegos') as $slug) {
            $this->assertSame($slug, CatalogoJuegos::porSlug($slug)['slug'] ?? null, $slug);
        }
        $this->assertSame('Completa la oración', CatalogoJuegos::porSlug('completa')['titulo']);
        $this->assertNull(CatalogoJuegos::porSlug('no-existe'));
    }
}
