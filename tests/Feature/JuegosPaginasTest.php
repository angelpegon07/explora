<?php

namespace Tests\Feature;

use App\Support\CatalogoJuegos;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Fase 13: las 7 páginas de juego (`/juegos/juegos/<slug>/`) son vistas Blade con un layout común (`layouts/juego`).
 *
 * Aquí se prueba con el kernel de Laravel (sin servidor HTTP): contenido de cada página, orden de sus scripts clave,
 * redirecciones 301, 404 de slugs desconocidos, enlaces del portal y coherencia de `public/.htaccess` con `config/juegos.php`.
 * Lo que necesita un servidor real (archivos estáticos con su content-type, carpetas sin listado, que la carpeta llegue a
 * Laravel) está en {@see ServidorDesarrolloTest}; las reglas de Apache se verificaron a mano con httpd (ver REGISTRO_CAMBIOS).
 *
 * Los datos de cada juego viven en `datosJuegos()`: título, ids críticos (los que usa el JS del juego) y el orden esperado de
 * los scripts. Si se retoca una página, esta tabla es lo único que hay que actualizar.
 */
class JuegosPaginasTest extends TestCase
{
    /**
     * GET que CONSERVA la barra final de la URL.
     *
     * `$this->get()` de Laravel recorta la barra final (`trim($uri, '/')`), y aquí la barra es justo lo que se prueba:
     * se arma la petición a mano y se pasa por el kernel HTTP, como hace tests/Equivalencia/comparar-paginas.php.
     *
     * @param  string  $uri  Ruta con su barra final y cadena de consulta si procede.
     */
    private function pedir(string $uri): TestResponse
    {
        return $this->createTestResponse($this->app->make(Kernel::class)->handle($peticion = Request::create('http://localhost'.$uri, 'GET')), $peticion);
    }

    /**
     * Esperado por juego: título, ids críticos, script de jQuery y si `pantalla_completa.js` va ANTES de `terminar_juego.js`
     * (solo sopa_letras; el resto lo carga después).
     *
     * @return array<string, array{0:string,1:string,2:list<string>,3:string,4:bool}>
     */
    public static function datosJuegos(): array
    {
        return [
            'laberinto' => ['laberinto', 'Laberinto Espacial', ['lab-juego', 'btn-disparar', 'timer_text', 'pregunta_text', 'opciones_container', 'categorias_container', 'miModal', 'miModal2'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'banderas-color' => ['banderas-color', 'La Bandera de Colombia', ['contenedor_juego1', 'contenedor_juego2', 'contenedor_bandera', 'boton_validar', 'pregunta_adivina'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'puzzle' => ['puzzle', 'Rompecabezas Interactivo', ['pz-lienzo', 'message', 'tiempo', 'btn_ayuda', 'btn_reiniciar', 'myModal', 'myModal2', 'categorias'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'sopa_letras' => ['sopa_letras', 'Sopa de letras', ['principal', 'pal', 'contador', 'categoriaModal', 'nivelModal'], 'vendor/jquery/jquery-3.7.1.min.js', true],
            'juego_ahorcado' => ['juego_ahorcado', 'Adivina la Palabra', ['principal', 'categoria', 'numero', 'intentos', 'racha', 'ah-rescate', 'palabra', 'abcdario', 'ah-descubrir', 'ahTemaModal', 'ahNivelModal'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'arrastra' => ['arrastra', 'Arrastra y Suelta', ['categoryModal', 'categoriesGrid', 'nivelModal', 'ub-lienzo', 'ub-mensaje', 'contador', 'resetGame', 'checkAnswers'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'completa' => ['completa', 'Completa la Oración', ['cm-principal', 'cm-progreso', 'cm-puntos', 'cm-racha', 'cm-obra', 'cm-hueco', 'cm-carril', 'cm-mitad', 'cm-letra', 'cm-tiempo', 'cmTemaModal', 'cmNivelModal'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'parejas' => ['parejas', 'Parejas', ['seccion-categorias', 'categorias-container', 'niveles-container', 'seccion-juego', 'np-tablero', 'np-resultado-texto'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'ordena' => ['ordena', 'Ordena la historia', ['seccion-categorias', 'categorias-container', 'niveles-container', 'seccion-juego', 'np-tablero', 'np-comprobar', 'np-resultado-texto'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'clasifica' => ['clasifica', 'Clasifica al vuelo', ['seccion-categorias', 'categorias-container', 'niveles-container', 'seccion-juego', 'np-campo', 'np-regiones', 'np-resultado-texto'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'descubre' => ['descubre', 'Descubre el pueblo', ['seccion-categorias', 'categorias-container', 'niveles-container', 'seccion-juego', 'dp-tablero', 'dp-preguntas', 'dp-senalar', 'dp-ficha', 'np-resultado-texto'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'agua' => ['agua', 'Haz llegar el agua', ['seccion-categorias', 'categorias-container', 'niveles-container', 'seccion-juego', 'ag-tablero', 'ag-rios', 'ag-giros', 'ag-ficha', 'np-resultado-texto'], 'vendor/jquery/jquery-3.7.1.min.js', false],
            'ruta' => ['ruta', 'Ruta por Colombia', ['seccion-categorias', 'categorias-container', 'niveles-container', 'seccion-juego', 'rt-mapa', 'rt-opciones', 'rt-sellos', 'rt-billete', 'rt-ficha', 'np-resultado-texto'], 'vendor/jquery/jquery-3.7.1.min.js', false],
        ];
    }

    /**
     * Cada juego responde 200 con barra final, con su `<title>`, sus ids críticos y recursos con URL absolutas.
     *
     * @param  list<string>  $ids
     */
    #[DataProvider('juegosProvider')]
    public function test_cada_juego_se_sirve_con_barra_final(string $slug, string $titulo, array $ids): void
    {
        $respuesta = $this->pedir("/juegos/juegos/$slug/");
        $respuesta->assertOk();
        $html = $respuesta->getContent();

        $this->assertStringContainsString('<title>'.e($titulo).'</title>', $html);
        $this->assertSame(1, substr_count($html, '<title>'), 'el layout emite un solo <title>');
        foreach ($ids as $id) {
            $this->assertStringContainsString('id="'.$id.'"', $html, "falta #$id en $slug");
        }
        // Ningún recurso relativo (src/href sin esquema ni «/»): el original dependía de la URL de la página.
        preg_match_all('/\s(?:src|href)="([^"]*)"/i', $html, $urls);
        foreach ($urls[1] as $url) {
            $this->assertMatchesRegularExpression('#^(https?://|\#|data:|javascript:|/(?!/))|^$#i', $url, "URL relativa en $slug: $url");
        }
        // El estilo propio está enlazado (ya no hay <style> inline) y el HTML no trae datos del servidor.
        $this->assertStringContainsString("/juegos/juegos/$slug/estilo-pagina.css", $html);
        $this->assertStringNotContainsString('<style', $html);
    }

    /**
     * Orden de carga de los scripts clave: jQuery < explora-api < terminar_juego (dependencias) y, en sopa_letras,
     * pantalla_completa ANTES de terminar_juego (orden inverso al resto, que se conserva).
     */
    #[DataProvider('juegosProvider')]
    public function test_orden_de_los_scripts_clave(string $slug, string $titulo, array $ids, string $jquery, bool $pantallaAntes): void
    {
        $html = $this->pedir("/juegos/juegos/$slug/")->getContent();

        $posJquery = strpos($html, $jquery);
        $posApi = strpos($html, '/js/explora-api.js');
        $posTerminar = strpos($html, '/juegos/js/terminar_juego.js');
        $posPantalla = strpos($html, '/juegos/js/pantalla_completa.js');

        foreach (['jquery' => $posJquery, 'explora-api' => $posApi, 'terminar_juego' => $posTerminar, 'pantalla_completa' => $posPantalla] as $nombre => $pos) {
            $this->assertNotFalse($pos, "$slug no carga $nombre");
        }
        $this->assertLessThan($posApi, $posJquery, "$slug: jQuery debe ir antes que explora-api.js");
        $this->assertLessThan($posTerminar, $posApi, "$slug: explora-api.js debe ir antes que terminar_juego.js");
        $pantallaAntes
            ? $this->assertLessThan($posTerminar, $posPantalla, "$slug: pantalla_completa.js va ANTES de terminar_juego.js")
            : $this->assertGreaterThan($posTerminar, $posPantalla, "$slug: pantalla_completa.js va DESPUÉS de terminar_juego.js");
    }

    /**
     * Particularidades de librerías que NO deben unificarse en esta fase: banderas-color usa su Bootstrap 4; arrastra no
     * carga pantalla_completa.css; sopa_letras y ahorcado no declaran `<meta viewport>`; sopa carga su JS extraído.
     */
    public function test_conservan_sus_particularidades(): void
    {
        $banderas = $this->pedir('/juegos/juegos/banderas-color/')->getContent();
        $this->assertStringContainsString('/juegos/juegos/banderas-color/bootstrap/bootstrap.min.css', $banderas);
        $this->assertStringNotContainsString('bootstrap-5.3', $banderas);

        $this->assertStringNotContainsString('pantalla_completa.css', $this->pedir('/juegos/juegos/arrastra/')->getContent());
        $this->assertStringContainsString('pantalla_completa.css', $this->pedir('/juegos/juegos/completa/')->getContent());

        foreach (['sopa_letras', 'juego_ahorcado'] as $slug) {
            $this->assertStringNotContainsString('name="viewport"', $this->pedir("/juegos/juegos/$slug/")->getContent(), $slug);
        }
        foreach (['laberinto', 'puzzle', 'completa'] as $slug) {
            $this->assertStringContainsString('name="viewport"', $this->pedir("/juegos/juegos/$slug/")->getContent(), $slug);
        }
        $sopa = $this->pedir('/juegos/juegos/sopa_letras/')->getContent();
        $this->assertStringContainsString('/juegos/juegos/sopa_letras/juego.js', $sopa);
        $this->assertFileExists(dirname(__DIR__, 2).'/public/juegos/juegos/sopa_letras/juego.js');
    }

    /**
     * La forma sin barra y la antigua `/index.html` redirigen (301) a la URL canónica CON barra, conservando la consulta.
     */
    #[DataProvider('juegosProvider')]
    public function test_sin_barra_e_index_html_redirigen_a_la_forma_canonica(string $slug): void
    {
        // Se compara la cabecera Location EXACTA: assertRedirect(url(...)) recortaría la barra final de ambos lados y
        // no detectaría un bucle (forma sin barra <-> canónica).
        $raiz = 'http://localhost';
        $casos = [
            "/juegos/juegos/$slug" => "/juegos/juegos/$slug/",
            "/juegos/juegos/$slug?x=1" => "/juegos/juegos/$slug/?x=1",
            "/juegos/juegos/$slug/index.html" => "/juegos/juegos/$slug/",
            "/juegos/juegos/$slug/index.html?x=1" => "/juegos/juegos/$slug/?x=1",
        ];
        foreach ($casos as $pedida => $destino) {
            $respuesta = $this->pedir($pedida);
            $respuesta->assertStatus(301);
            $this->assertSame($raiz.$destino, $respuesta->headers->get('Location'), $pedida);
        }
    }

    /**
     * Un slug fuera de la lista cerrada (o con otra capitalización) da el 404 normal de Laravel.
     */
    public function test_un_slug_desconocido_da_404(): void
    {
        foreach (['nope', 'Puzzle', 'assets', 'sounds', 'mapas', 'puzzle%2F..', 'laberinto-2'] as $slug) {
            $this->pedir("/juegos/juegos/$slug/")->assertNotFound();
            $this->pedir("/juegos/juegos/$slug")->assertNotFound();
            $this->pedir("/juegos/juegos/$slug/index.html")->assertNotFound();
        }
    }

    /**
     * El portal enlaza a la URL canónica de cada juego (con barra), ya no a `index.html`.
     */
    public function test_el_portal_enlaza_a_las_urls_canonicas(): void
    {
        $html = $this->pedir('/juegos')->getContent();
        $this->assertStringNotContainsString('/index.html', str_replace('juegos/index.html', '', $html));
        foreach (config('juegos') as $slug) {
            $this->assertStringContainsString(url("/juegos/juegos/$slug/"), $html, $slug);
            $this->assertStringNotContainsString("/juegos/juegos/$slug/index.html", $html, $slug);
        }
        // Siete tarjetas, una por juego, cada una un enlace directo (ya no hay modal con «location.href» para dos de ellos).
        $this->assertSame(count(config('juegos')), preg_match_all('#<a class="ev-card [^"]*" href="[^"]*/juegos/juegos/[a-z_-]+/"#', $html));
        $this->assertStringNotContainsString('location.href', $html);
    }

    /**
     * `public/.htaccess` tiene que listar EXACTAMENTE los slugs de `config/juegos.php`: Apache no puede leer el archivo
     * de configuración, así que su regla se copia a mano y esta prueba vigila que no se desincronice.
     */
    public function test_el_htaccess_coincide_con_config_juegos(): void
    {
        $htaccess = (string) file_get_contents(dirname(__DIR__, 2).'/public/.htaccess');
        $this->assertSame(1, preg_match('#^\s*RewriteRule \^juegos/juegos/\(([^)]*)\)/\?\$ index\.php \[L\]$#m', $htaccess, $m), 'no se encontró la regla de los juegos en .htaccess');

        $enHtaccess = explode('|', $m[1]);
        $enConfig = config('juegos');
        sort($enHtaccess);
        sort($enConfig);
        $this->assertSame($enConfig, $enHtaccess);
        $this->assertCount(count(config('juegos')), $enConfig);
    }

    /**
     * Seguridad de las vistas: nada de salida sin escapar (`{!! !!}`) ni de PHP crudo en el layout, los parciales y las
     * 7 vistas; y cada juego tiene su vista y su `estilo-pagina.css`.
     */
    public function test_las_vistas_no_usan_salida_sin_escapar(): void
    {
        $vistas = dirname(__DIR__, 2).'/resources/views';
        $archivos = array_merge(glob("$vistas/juegos/juego/*.blade.php"), glob("$vistas/juegos/partials/*.blade.php"), ["$vistas/layouts/juego.blade.php"]);
        $this->assertCount(count(config('juegos')) + 6 + 1, $archivos);
        foreach ($archivos as $archivo) {
            $sinComentarios = preg_replace('/\{\{--.*?--\}\}/s', '', (string) file_get_contents($archivo));
            $this->assertStringNotContainsString('{!!', $sinComentarios, basename($archivo));
            $this->assertStringNotContainsString('<?php', $sinComentarios, basename($archivo));
            $this->assertStringNotContainsString('@php', $sinComentarios, basename($archivo));
        }
        foreach (config('juegos') as $slug) {
            $this->assertFileExists("$vistas/juegos/juego/$slug.blade.php");
            $this->assertFileExists(dirname(__DIR__, 2)."/public/juegos/juegos/$slug/estilo-pagina.css");
            $this->assertFileDoesNotExist(dirname(__DIR__, 2)."/public/juegos/juegos/$slug/index.html");
        }
    }

    /**
     * El nombre del juego que se envía a `/api/resultados` sigue escrito en el JS de cada juego (no se mueve al servidor).
     */
    public function test_los_nombres_de_juego_siguen_en_cada_js(): void
    {
        $publico = dirname(__DIR__, 2).'/public/juegos/juegos';
        $esperados = [
            'laberinto/js/lab-juego.js' => ['laberinto'],
            'banderas-color/script.js' => ['Pinta la bandera', 'Adivina la bandera'],
            'puzzle/js/pz-juego.js' => ['Rompecabezas'],
            'sopa_letras/juego.js' => ['Sopa de letras'],
            'juego_ahorcado/js/ah-juego.js' => ['Ahorcado'],
            'arrastra/js/ub-juego.js' => ['Arrastra y suelta'],
            'completa/js/cm-juego.js' => ['Completa la oración'],
        ];
        foreach ($esperados as $archivo => $nombres) {
            $js = (string) file_get_contents("$publico/$archivo");
            foreach ($nombres as $nombre) {
                $this->assertMatchesRegularExpression('/["\']'.preg_quote($nombre, '/').'["\']/', $js, "$archivo debe enviar nombre_juego «{$nombre}»");
            }
        }
    }

    /**
     * Marco «Explora vivo» (fase 1): los 7 juegos llevan el HUD con su nombre real, el botón de volver, la capa de mundo,
     * los diálogos comunes y UN solo `<main id="contenido-principal">` (sin `role="main"` ni ids repetidos).
     */
    #[DataProvider('juegosProvider')]
    public function test_cada_juego_lleva_el_marco_comun(string $slug): void
    {
        $html = $this->pedir("/juegos/juegos/$slug/")->getContent();
        $catalogo = CatalogoJuegos::porSlug($slug);
        $this->assertNotNull($catalogo, "$slug debe existir en el catálogo");

        // HUD: nombre real del juego en el h1 y botón de volver al portal.
        $this->assertMatchesRegularExpression('#<header class="jv-hud ev-glass ev-glass--strong" id="hud">#', $html);
        $this->assertStringContainsString('<h1>'.e($catalogo['titulo']).'</h1>', $html, "$slug: el h1 del HUD debe llevar el nombre del catálogo");
        $this->assertMatchesRegularExpression('#<a [^>]*href="[^"]*/juegos"[^>]*aria-label="Volver al portal de juegos"#', $html);
        foreach (['id="btn-fs"', 'data-ev-theme-toggle', 'id="btn-mundo"', 'id="mundo-fondo"', 'id="hud-sub"', 'id="hud-ctx"', 'id="btn-reiniciar"'] as $trozo) {
            $this->assertStringContainsString($trozo, $html, "$slug: falta $trozo");
        }
        // #sr-live: región role=status.
        $this->assertMatchesRegularExpression('#<p [^>]*id="sr-live"[^>]*role="status"#', $html);

        // Destino de «Saltar al contenido»: un único <main> y ningún role="main" ni id duplicado.
        $this->assertSame(1, substr_count($html, '<main'), "$slug: un solo <main>");
        $this->assertSame(1, substr_count($html, 'id="contenido-principal"'), "$slug: id=\"contenido-principal\" una sola vez");
        $this->assertMatchesRegularExpression('#<main id="contenido-principal" class="jv-stage" tabindex="-1" data-juego="'.preg_quote($slug, '#').'">#', $html);
        $this->assertStringNotContainsString('role="main"', $html, "$slug: sin role=main duplicado");

        // Diálogo de mundos (6, con su fondo real vía asset()) y de pantalla completa, ambos descritos.
        $this->assertSame(6, substr_count($html, 'data-world="') - 1, "$slug: seis mundos en #dlg-mundo (el otro data-world es el de <body>)");
        $this->assertMatchesRegularExpression('#<dialog [^>]*id="dlg-mundo"[^>]*aria-describedby="mundo-desc"#', $html);
        $this->assertMatchesRegularExpression('#<dialog [^>]*id="dlg-fs"[^>]*aria-describedby="fs-desc"#', $html);
        $this->assertStringContainsString('No volver a preguntar', $html);

        // <body>: clase del marco y mundo inicial válido.
        $this->assertMatchesRegularExpression('#<body\s+class="jv-game" data-world="(desierto|playa|espacio|pradera|aula|montana)" data-slug="'.preg_quote($slug, '#').'"#', $html);
    }

    /**
     * Cascada y scripts del marco: fuentes y components ANTES de las hojas del juego, piel-juego.css la ÚLTIMA; NO se carga
     * base.css (reset global incompatible con Bootstrap); ui.js y marco-juego.js ANTES de los scripts del juego.
     */
    #[DataProvider('juegosProvider')]
    public function test_el_marco_carga_sus_recursos_en_orden(string $slug): void
    {
        $html = $this->pedir("/juegos/juegos/$slug/")->getContent();

        $this->assertStringNotContainsString('css/ev/base.css', $html, "$slug: base.css no debe convivir con Bootstrap");
        $pos = [];
        foreach (['css/ev/fuentes.css', 'css/ev/components.css', "/juegos/juegos/$slug/estilo-pagina.css", 'css/ev/piel-juego.css', 'js/ev/ui.js', 'js/ev/marco-juego.js', '/juegos/js/pantalla_completa.js'] as $recurso) {
            $this->assertNotFalse($p = strpos($html, $recurso), "$slug no carga $recurso");
            $pos[$recurso] = $p;
        }
        $this->assertLessThan($pos["/juegos/juegos/$slug/estilo-pagina.css"], $pos['css/ev/components.css'], 'components.css va antes de la hoja del juego');
        $this->assertGreaterThan($pos["/juegos/juegos/$slug/estilo-pagina.css"], $pos['css/ev/piel-juego.css'], 'piel-juego.css es la última hoja');
        $this->assertLessThan($pos['js/ev/marco-juego.js'], $pos['js/ev/ui.js']);
        $this->assertLessThan($pos['/juegos/js/pantalla_completa.js'], $pos['js/ev/marco-juego.js'], 'el marco se carga antes de que el juego pida pantalla_completa()');
        // Tema sin parpadeo: el script en línea lee 'ev-theme' (y 'ev-juego-mundo' para el mundo) antes del primer pintado.
        $this->assertStringContainsString("localStorage.getItem('ev-theme')", $html);
        $this->assertStringContainsString("localStorage.getItem('ev-juego-mundo')", $html);
        // Sin controles de la maqueta (demostración) en el producto.
        foreach (['sim-error', 'error=guardar', 'Tablero', '?fs=1'] as $demo) {
            $this->assertStringNotContainsString($demo, $html, "$slug: resto de demostración {$demo}");
        }
    }

    /**
     * Los mundos del diálogo apuntan a fondos que EXISTEN (los que ya usaban los juegos); si falta uno, el degradado de
     * respaldo sería el único fondo y habría que avisarlo.
     */
    public function test_los_fondos_de_los_mundos_existen(): void
    {
        $html = $this->pedir('/juegos/juegos/completa/')->getContent();
        preg_match_all('#data-world="[a-z]+" data-cat="\d+" data-img="([^"]+)"#', $html, $m);
        $this->assertCount(6, $m[1]);
        foreach ($m[1] as $url) {
            $this->assertFileExists(public_path(ltrim(parse_url($url, PHP_URL_PATH), '/')), "falta el fondo de mundo $url");
        }
    }

    /**
     * El diálogo final lo crea terminar_juego.js: se comprueban los ids del contrato y que ya no dependa de Bootstrap.
     */
    public function test_terminar_juego_conserva_el_contrato_y_usa_dialog(): void
    {
        $js = (string) file_get_contents(public_path('juegos/js/terminar_juego.js'));
        foreach (['modal_guardar_resultado', 'nombre_jugador', 'grado_jugador', 'div_avatar', 'avatar_container', 'btnGuardar', 'aviso_guardar', 'ranking_container', 'ranking_item', 'window.location.reload', 'href="/juegos"', 'aria-current', 'role="radio"', 'radiogroup'] as $clave) {
            $this->assertStringContainsString($clave, $js, "terminar_juego.js: falta $clave");
        }
        foreach (['function guardar_resultado(', 'function guardar_resultado_base_datos(', 'function cerrar_modal_guardar_resultado(', 'function seleccionar_avatar(', 'function consultar_ranking(', 'function validar_guardar_resultado('] as $funcion) {
            $this->assertStringContainsString($funcion, $js);
        }
        $this->assertStringNotContainsString('bootstrap.Modal', $js, 'el diálogo final ya no usa el modal de Bootstrap');
        $this->assertStringContainsString("ExploraApi.peticion('POST', 'resultados'", $js);
        $this->assertStringContainsString("ExploraApi.peticion('GET', 'ranking'", $js);
        // El aviso de pantalla completa ya no es un SweetAlert.
        $fs = (string) file_get_contents(public_path('juegos/js/pantalla_completa.js'));
        $this->assertStringContainsString('dlg-fs', $fs);
        $this->assertStringNotContainsString('Swal.fire', $fs);
        $this->assertStringContainsString('function pantalla_completa(', $fs);
    }

    /**
     * Proveedor: una fila por juego (slug, título, ids, jQuery esperado, pantalla_completa antes de terminar_juego).
     *
     * @return array<string, array{0:string,1:string,2:list<string>,3:string,4:bool}>
     */
    public static function juegosProvider(): array
    {
        return self::datosJuegos();
    }
}
