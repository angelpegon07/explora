<?php

namespace Tests\Feature;

use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Pruebas de las cinco páginas de mapas temáticos (Fase 10): una vista Blade parametrizada por `config/mapas.php`.
 *
 * Comprueban lo que cambia entre mapas (título, JSON, carpeta de imágenes, tutorial, rasgos propios), la
 * redirección 301 de las URL `.html` antiguas, el 404 de slugs desconocidos y que los datos de la configuración se
 * escapan al imprimirse. La equivalencia con el HTML original la verifica `tests/Equivalencia/comparar-paginas.php`.
 */
class MapasTematicosTest extends TestCase
{
    /**
     * @return array<string, array{0:string,1:string,2:string,3:string,4:string}> slug, título, JSON, carpeta de imágenes, tutorial.
     */
    public static function mapas(): array
    {
        return [
            'climatico' => ['climatico', 'Mapa Climático de Colombia', 'climatico.json', 'multimedia/imagenes', 'climatico'],
            'coordilleras' => ['coordilleras', 'Mapa de Cordilleras de Colombia', 'coordilleras.json', 'multimedia/imagenes', 'sistema montañoso'],
            'etnias' => ['etnias', 'Etnias de Colombia', 'etnias.json', 'maps_parques/imagenes_parques/{carpeta}', 'etnias'],
            'parques_naturales' => ['parques_naturales', 'Parques Naturales de Colombia', 'parques_naturales.json', 'maps_parques/imagenes_parques/{carpeta}', 'parques_naturales'],
            'vertientes' => ['vertientes', 'Hidrografía de Colombia', 'vertientes.json', 'multimedia/imagenes', 'hidrografia'],
        ];
    }

    /**
     * Extrae y decodifica el objeto `window.EXPLORA_MAPA` impreso en la página.
     *
     * @return array<string,mixed>
     */
    private function configuracionJs(string $html): array
    {
        $this->assertSame(1, preg_match('/window\.EXPLORA_MAPA = (\{.*?\});/s', $html, $m), 'Falta window.EXPLORA_MAPA');

        return json_decode($m[1], true, 512, JSON_THROW_ON_ERROR);
    }

    /**
     * Cada ruta responde 200 con su título, el objeto EXPLORA_MAPA correcto y el tutorial de su mapa.
     */
    #[DataProvider('mapas')]
    public function test_cada_mapa_se_sirve_con_sus_datos(string $slug, string $titulo, string $json, string $carpeta, string $tutorial): void
    {
        $respuesta = $this->get('/'.$slug);
        $respuesta->assertOk();
        $respuesta->assertSee('<title>'.$titulo.'</title>', false);

        $html = $respuesta->getContent();
        $cfg = $this->configuracionJs($html);
        $this->assertSame($slug, $cfg['slug']);
        $this->assertSame(url($json), $cfg['json']);
        $this->assertSame(url($carpeta), $cfg['carpetaImagenes']);

        // El tutorial viaja en EXPLORA_MAPA (JSON escapado): lo leen aviso-inicio.js y accesibilidad-portada.js para iniciarTour().
        $this->assertSame($tutorial, $cfg['tutorial']);

        // Toda página lleva los mismos bloques compartidos, incluido #final (coordilleras antes no lo tenía).
        foreach (['id="mapplic"', 'id="opciones_mapa"', 'id="chat"', 'id="myModal"', 'id="modalOpcionesAtlas"', 'id="final"', 'id="contenido_menu_accesibilidad"', 'id="pv-top"'] as $trozo) {
            $this->assertStringContainsString($trozo, $html, "$slug no contiene $trozo");
        }
        $this->assertStringContainsString(asset('js/mapa-comun.js'), $html);
        $this->assertStringContainsString(asset('js/mapa-tematico.js'), $html);
        // La Mapplic de los mapas es la genérica; la portada usa `mapplic.js` (ver InicioTest).
        $this->assertStringContainsString(asset('mapplic/mapplic_generico.js'), $html);
    }

    /**
     * Explora vivo: los mapas temáticos llevan la piel de la portada (`ev-piel` en <body> y sus hojas, al final del <head>).
     */
    #[DataProvider('mapas')]
    public function test_los_mapas_llevan_la_piel_explora_vivo(string $slug): void
    {
        $html = $this->get('/'.$slug)->getContent();

        $this->assertMatchesRegularExpression('/<body[^>]*class="ev-piel"/', $html);
        foreach (['fuentes', 'piel-mapplic', 'piel-ficha'] as $hoja) {
            $this->assertStringContainsString(asset('css/ev/'.$hoja.'.css'), $html, "$slug no carga $hoja.css");
        }
        // La piel debe ir DESPUÉS del <style> propio del mapa para ganar la cascada.
        $this->assertGreaterThan(strpos($html, '.mapplic-sidebar'), strpos($html, 'css/ev/piel-mapplic.css'));
    }

    /**
     * Explora vivo: el <style> propio del mapa no impone Comic Sans ni el blanco fijo del panel (los pone la piel con tokens).
     */
    #[DataProvider('mapas')]
    public function test_el_css_inline_no_pisa_la_piel(string $slug): void
    {
        $html = $this->get('/'.$slug)->getContent();

        $this->assertStringNotContainsString('Comic Sans', $html);
        $this->assertStringNotContainsString('background-color: #ffffff;', $html);
    }

    /**
     * Fase 11: el `.modal-body.quizmodal` de la ventana del test ya no se repite anidado en ningún mapa (antes lo hacían
     * coordilleras, etnias, parques_naturales y vertientes), y el `</div>` sobrante tras #contenedorVideo desapareció
     * (se comprueba que los <div> de la página quedan equilibrados).
     */
    #[DataProvider('mapas')]
    public function test_el_quizmodal_ya_no_esta_anidado_y_los_div_estan_equilibrados(string $slug): void
    {
        $html = $this->get('/'.$slug)->getContent();
        $this->assertSame(1, substr_count($html, 'quizmodal'), "$slug debe tener un solo .quizmodal");

        // Sin comentarios ni <script>, cada <div> abre y cierra: no sobra ningún `</div>`.
        $sinScripts = preg_replace(['/<!--.*?-->/s', '#<script\b.*?</script>#is'], '', $html);
        $this->assertSame(substr_count($sinScripts, '<div'), substr_count($sinScripts, '</div>'), "$slug tiene <div> desequilibrados");
    }

    /**
     * Todas las URL de recursos son absolutas (asset()): nada relativo ni con `../`.
     */
    #[DataProvider('mapas')]
    public function test_las_urls_de_recursos_son_absolutas(string $slug): void
    {
        $html = $this->get('/'.$slug)->getContent();
        preg_match_all('/\s(?:src|href)="([^"]*)"/', $html, $m);
        $this->assertNotEmpty($m[1]);
        foreach ($m[1] as $url) {
            if ($url === '' || $url[0] === '#' || str_starts_with($url, 'javascript:')) {
                continue;
            }
            $this->assertMatchesRegularExpression('#^https?://#', $url, "URL no absoluta en $slug: $url");
        }
        $this->assertStringNotContainsString('../', $html);
    }

    /**
     * La URL antigua `/x.html` redirige con 301 a `/x` (conserva la consulta).
     */
    #[DataProvider('mapas')]
    public function test_la_url_html_antigua_redirige_con_301(string $slug): void
    {
        $this->get('/'.$slug.'.html')->assertStatus(301)->assertRedirect(url('/'.$slug));
        $this->get('/'.$slug.'.html?x=1')->assertStatus(301)->assertRedirect(url('/'.$slug.'?x=1'));
    }

    /**
     * Un slug desconocido (o con otra forma) da 404, también con `.html`.
     */
    public function test_un_slug_desconocido_da_404(): void
    {
        foreach (['/desconocido', '/volcanes', '/desconocido.html', '/climatico2', '/climatico/otra', '/Climatico'] as $ruta) {
            $this->get($ruta)->assertNotFound();
        }
    }

    /**
     * Solo climatico lleva el panel #dato_interes, su CSS y los onclick que lo abren.
     */
    #[DataProvider('mapas')]
    public function test_solo_climatico_lleva_el_dato_de_interes(string $slug): void
    {
        $html = $this->get('/'.$slug)->getContent();
        $esClimatico = $slug === 'climatico';

        foreach (['id="dato_interes"', 'id="pensando_gif"', '.dato_interes {'] as $trozo) {
            $esClimatico
                ? $this->assertStringContainsString($trozo, $html, "climatico debe contener $trozo")
                : $this->assertStringNotContainsString($trozo, $html, "$slug no debe contener $trozo");
        }
        $this->assertSame($esClimatico, $this->configuracionJs($html)['datoInteres']);
    }

    /**
     * Solo vertientes lleva la variante de Mapplic y el ocultado de niveles; el resto no.
     */
    #[DataProvider('mapas')]
    public function test_solo_vertientes_lleva_la_variante(string $slug): void
    {
        $cfg = $this->configuracionJs($this->get('/'.$slug)->getContent());
        $this->assertSame($slug === 'vertientes' ? 'vertientes' : null, $cfg['variante']);
        $this->assertSame($slug === 'vertientes', $cfg['ocultarNiveles']);
    }

    /**
     * Ninguna página arrastra el texto suelto «iv>» de vertientes.html (cierre de volcanes mal escrito).
     */
    #[DataProvider('mapas')]
    public function test_no_hay_texto_suelto_iv(string $slug): void
    {
        $html = $this->get('/'.$slug)->getContent();
        $this->assertDoesNotMatchRegularExpression('/(^|[^<\/dnl])iv>/', $html);
        $this->assertStringNotContainsString('-->iv>', $html);
        $this->assertStringNotContainsString('volcanes', str_replace("seleccionarTipoMapa('volcanes')", '', $html), 'El bloque de volcanes debe quedar fuera del HTML');
        $this->assertStringNotContainsString("seleccionarTipoMapa('volcanes')", $html);
    }

    /**
     * Los datos de la configuración se escapan: un título con `<` o comillas no puede inyectar marcado, y los datos de
     * `EXPLORA_MAPA` no pueden cerrar el <script> ni salirse de la cadena JS.
     */
    public function test_el_escapado_de_la_configuracion_funciona(): void
    {
        $malicioso = '</title><script>alert(1)</script>"\'&';
        config([
            'mapas.climatico.titulo' => $malicioso,
            'mapas.climatico.json' => 'a"</script><img src=x onerror=alert(1)>.json',
            'mapas.climatico.tutorial' => "x');alert(1);//\"<b>",
        ]);

        $html = $this->get('/climatico')->getContent();

        // Título: aparece escapado y no como etiquetas reales.
        $this->assertStringContainsString('<title>&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#039;&amp;</title>', $html);
        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);

        // El JSON de EXPLORA_MAPA no contiene «<» ni «>» sin escapar (HEX_TAG): no puede cerrar el <script>.
        preg_match('/window\.EXPLORA_MAPA = (\{.*?\});\s*<\/script>/s', $html, $m);
        $this->assertNotEmpty($m, 'No se pudo aislar window.EXPLORA_MAPA');
        $this->assertStringNotContainsString('<', $m[1]);
        $this->assertStringNotContainsString('>', $m[1]);
        // El valor sobrevive íntegro al ida y vuelta (escapado, no alterado).
        $this->assertSame(asset(config('mapas.climatico.json')), json_decode($m[1], true)['json']);

        // El tutorial viaja dentro de EXPLORA_MAPA (JSON con HEX_*): sobrevive íntegro y no puede cerrar el <script>.
        $this->assertSame("x');alert(1);//\"<b>", json_decode($m[1], true)['tutorial']);
        $this->assertStringNotContainsString('<b>', $html);
        $this->assertStringNotContainsString("');alert(1)", $html);
    }

    /**
     * Las claves de config/mapas.php son exactamente las rutas disponibles (alta de un mapa = una entrada).
     */
    public function test_la_configuracion_define_los_cinco_mapas(): void
    {
        $this->assertSame(
            ['climatico', 'coordilleras', 'etnias', 'parques_naturales', 'vertientes'],
            array_keys(config('mapas'))
        );
    }

    /** Al entrar a un mapa temático el tour no se abre ni se cierra solo. */
    public function test_el_tutorial_no_arranca_solo(): void
    {
        $js = file_get_contents(public_path('driver/tutorial.js'));

        $this->assertIsString($js);
        $this->assertStringNotContainsString('tutorial_carga', $js);
        $this->assertStringContainsString('function iniciarTour', $js);
    }

    /** El tour usa los pasos del diseño Explora vivo y ya no los del panel heredado; el texto del diálogo vale para los mapas. */
    public function test_el_tutorial_usa_los_pasos_de_explora_vivo(): void
    {
        $js = file_get_contents(public_path('driver/tutorial.js'));

        $this->assertIsString($js);
        $this->assertStringContainsString('#pv-controles-mapa', $js);
        $this->assertStringContainsString('#pv-cats-toggle', $js);
        $this->assertStringNotContainsString('btn_modo_dislexia', $js);
        $this->assertStringNotContainsString('menuAccesibilidad', $js);

        $html = $this->get('/etnias')->assertOk()->getContent();
        $this->assertStringContainsString('Un recorrido por esta página.', $html);
        $this->assertStringNotContainsString('por la portada', $html);
    }
}
