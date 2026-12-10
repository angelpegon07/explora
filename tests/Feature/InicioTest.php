<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Pruebas de la portada (`GET /explora`, vista `inicio`; Fase 11): el mapa general de departamentos con su ficha y el test.
 *
 * Comprueban que la ruta responde con el contenido esperado, que los ids de los que dependen verMas.js, quiz.js y el
 * resto del JS siguen en la página, que se usa la Mapplic de la portada (no la genérica de los mapas) y que la URL
 * antigua `/index.html` redirige con 301. La equivalencia con el HTML original la verifica
 * `tests/Equivalencia/comparar-paginas.php`; el comportamiento, las pruebas de navegador (Playwright).
 */
class InicioTest extends TestCase
{
    /**
     * `/` responde 200 con el título del sitio y todos los bloques críticos de la página.
     */
    public function test_la_portada_se_sirve_con_sus_bloques(): void
    {
        $respuesta = $this->get('/explora');
        $respuesta->assertOk();
        $respuesta->assertSee('<title>Explora Colombia y aprende</title>', false);

        $html = $respuesta->getContent();
        // Ids de los que dependen mapplic.js, verMas.js (ficha), quiz.js (test), chat.js y el menú.
        foreach ([
            'id="mapplic"', 'id="opciones_mapa"', 'id="departamento_seleccionado"', 'id="modal_sitios"',
            'id="contenedorTest"', 'id="boton_comenzar"', 'id="quiz"', 'id="loadbar"', 'id="circularMenu"', 'id="chat"',
            'id="myModal"', 'id="modalOpcionesAtlas"', 'id="contenedorVideo"', 'id="contenedorImagenes"',
            'id="contenido_menu_accesibilidad"', 'id="final"', 'class="containerImagenContenido"', 'id="imagenModalContenido"',
        ] as $trozo) {
            $this->assertStringContainsString($trozo, $html, "La portada no contiene $trozo");
        }
        // Una sola vez cada id crítico (los de la ficha tienen duplicados heredados, no estos).
        foreach (['id="departamento_seleccionado"', 'id="contenedorTest"', 'id="boton_comenzar"', 'id="quiz"'] as $trozo) {
            $this->assertSame(1, substr_count($html, $trozo), "$trozo debe aparecer una vez");
        }
        // Variantes propias de la portada: chat completo, y (Explora vivo, tanda 1) el aviso de pantalla completa que
        // conserva id="myModal" pero ya NO es el modal de Bootstrap (sin clase `modal`, con role="region" y aria-live).
        $this->assertStringContainsString('onclick="minimizarChat()"', $html);
        $this->assertSame(1, preg_match('/<section\b[^>]*id="myModal"[^>]*>/s', $html, $aviso), 'El aviso #myModal debe ser una <section>');
        $this->assertStringContainsString('role="region"', $aviso[0]);
        $this->assertStringContainsString('aria-live="polite"', $aviso[0]);
        $this->assertStringContainsString('hidden', $aviso[0]);
        foreach (['id="pv-w-fs"', 'id="pv-w-tour"', 'id="pv-w-later"', 'id="pv-w-never"', 'Explora a pantalla completa', 'No mostrar más'] as $trozo) {
            $this->assertStringContainsString($trozo, $html, "El aviso no contiene $trozo");
        }
        $this->assertStringNotContainsString('Seguir en modo normal', $html, 'La portada ya no lleva el modal de Bootstrap');
        // Barra superior: logo que enlaza a `/explora`, grupo de controles del mapa, accesibilidad (UNA sola vez) y tema.
        foreach (['class="pv-top"', 'id="pv-controles-mapa"', 'data-ev-theme-toggle', 'img/Isotipo.png'] as $trozo) {
            $this->assertStringContainsString($trozo, $html, "La barra superior no contiene $trozo");
        }
        $this->assertSame(1, substr_count($html, 'id="btn_menu_accesibilidad"'), 'El botón de accesibilidad no debe duplicarse');
        $this->assertStringContainsString('js/ev/ui.js', $html);
        $this->assertStringContainsString('js/ev/aviso-inicio.js', $html);
        // Tanda 2: hueco del buscador en la barra y script del panel «Categorías» (antes de inicio.js, que lo inicia).
        $this->assertStringContainsString('id="pv-buscador"', $html);
        $this->assertStringContainsString('js/ev/categorias-portada.js', $html);
        $this->assertLessThan(strpos($html, 'js/inicio.js'), strpos($html, 'js/ev/categorias-portada.js'));
        $this->assertStringContainsString('css/ev/piel-portada.css', $html);
        // Animación «Construyendo el mapa»: marcado accesible (status + aria-live), estilos en el <head> (primer render) y
        // script que la cierra, cargado ANTES del aviso inicial (que espera a que termine) y de inicio.js.
        $this->assertSame(1, preg_match('/<div\b[^>]*id="ev-carga-mapa"[^>]*>/s', $html, $carga), 'Falta el cargador del mapa');
        $this->assertStringContainsString('role="status"', $carga[0]);
        $this->assertStringContainsString('aria-live="polite"', $carga[0]);
        $this->assertStringContainsString('Cargando el mapa', $html);
        $this->assertStringContainsString('Construyendo el mapa', $html);
        $this->assertStringContainsString('css/ev/carga-mapa.css', $html);
        $this->assertLessThan(strpos($html, '</head>'), strpos($html, 'css/ev/carga-mapa.css'), 'carga-mapa.css va en el <head>');
        $this->assertLessThan(strpos($html, 'id="ev-carga-mapa"'), strpos($html, '</head>'));
        $this->assertLessThan(strpos($html, 'js/ev/aviso-inicio.js'), strpos($html, 'js/ev/cargando-mapa.js'));
        $this->assertLessThan(strpos($html, 'js/inicio.js'), strpos($html, 'js/ev/cargando-mapa.js'));
        // El aviso «solo para el mapa general» es de los mapas temáticos, no de la portada.
        $this->assertStringNotContainsString('solo está disponible para el mapa general', $html);
    }

    /**
     * La portada carga `mapplic.js` (no `mapplic_generico.js`) y su JS, en el orden original, con la configuración
     * `window.EXPLORA_MAPA` impresa como JSON.
     */
    public function test_la_portada_carga_los_scripts_en_orden(): void
    {
        $html = $this->get('/explora')->getContent();

        $this->assertStringContainsString(asset('mapplic/mapplic.js').'?v=', $html);
        $this->assertStringNotContainsString('mapplic_generico.js', $html);
        $this->assertStringNotContainsString('mapa-tematico.js', $html);

        $orden = ['vendor/jquery/jquery-3.7.1.min.js', 'js/explora-api.js', 'js/hammer.min.js', 'js/jquery.easing.js', 'js/jquery.mousewheel.js',
            'mapplic/mapplic.js', 'bootstrap/bootstrap.min.js', 'mapplic/verMas.js', 'mapplic/js/quiz.js', 'mapplic/js/general.js',
            'mapplic/js/chat.js', 'js/ev/resumen-departamento.js', 'js/mapa-comun.js', 'js/inicio.js', 'driver/tutorial.js', 'mapplic/js/iniciarSesion.js'];
        $posicion = -1;
        foreach ($orden as $script) {
            $actual = strpos($html, 'src="'.asset($script).'?v=');
            $this->assertNotFalse($actual, "Falta el script $script");
            $this->assertGreaterThan($posicion, $actual, "$script está fuera de orden");
            $posicion = $actual;
        }

        // Configuración para el JS, sin «<» ni «>» crudos (JSON_HEX_TAG).
        $this->assertSame(1, preg_match('/window\.EXPLORA_MAPA = (\{.*?\});/s', $html, $m));
        $this->assertStringNotContainsString('<', $m[1]);
        $cfg = json_decode($m[1], true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(asset('departamentos.json'), $cfg['json']);
        $this->assertSame(asset('multimedia/imagenes'), $cfg['carpetaImagenes']);
        $this->assertTrue($cfg['ocultarNiveles']);
    }

    /**
     * El orden de las hojas de estilo es el original de la portada: general.css, icono y utilidad.css (al revés que en los
     * mapas temáticos). La cascada depende de él.
     */
    public function test_el_orden_de_las_hojas_es_el_de_la_portada(): void
    {
        $html = $this->get('/explora')->getContent();
        $general = strpos($html, asset('css/general.css'));
        $utilidad = strpos($html, asset('css/utilidad.css'));
        $this->assertNotFalse($general);
        $this->assertLessThan($utilidad, $general);

        $mapa = $this->get('/climatico')->getContent();
        $this->assertLessThan(strpos($mapa, asset('css/general.css')), strpos($mapa, asset('css/utilidad.css')));
    }

    /**
     * El tutorial de la portada es `inicio` (lo lanza «Empezar tour» del diálogo de accesibilidad desde
     * js/ev/accesibilidad-portada.js, ya no un onclick del panel heredado); no arrastra el texto suelto «iv>» ni usa rutas relativas.
     */
    public function test_el_tutorial_y_las_urls_de_la_portada(): void
    {
        $html = $this->get('/explora')->getContent();
        $this->assertStringContainsString('id="pv-a11y-tour"', $html);
        $this->assertStringContainsString("iniciarTour('inicio')", file_get_contents(public_path('js/ev/accesibilidad-portada.js')));
        $this->assertDoesNotMatchRegularExpression('/(^|[^<\/dnl])iv>/', $html);
        $this->assertStringNotContainsString('../', $html);

        preg_match_all('/\s(?:src|href)="([^"]*)"/', $html, $m);
        foreach ($m[1] as $url) {
            if ($url === '' || $url[0] === '#' || str_starts_with($url, 'javascript:')) {
                continue;
            }
            $this->assertMatchesRegularExpression('#^https?://#', $url, "URL no absoluta en la portada: $url");
        }
        // El bloque condicional de Internet Explorer (código muerto) ya no se envía.
        $this->assertStringNotContainsString('html5shiv', $html);
        $this->assertStringNotContainsString('mapplic-ie.css', $html);
    }

    /**
     * Los <div> de la página están equilibrados (sin `</div>` sobrantes como los del HTML original).
     */
    public function test_los_div_de_la_portada_estan_equilibrados(): void
    {
        $html = preg_replace(['/<!--.*?-->/s', '#<script\b.*?</script>#is'], '', $this->get('/explora')->getContent());
        $this->assertSame(substr_count($html, '<div'), substr_count($html, '</div>'));
    }

    /**
     * `/index.html` (marcadores antiguos) redirige con 301 a `/explora` y conserva la consulta.
     */
    public function test_index_html_redirige_con_301_a_la_raiz(): void
    {
        $this->get('/index.html')->assertStatus(301)->assertRedirect(url('/explora'));
        $this->get('/index.html?x=1')->assertStatus(301)->assertRedirect(url('/explora?x=1'));
    }

    /**
     * Las URL del menú de tipo de mapa y de la portada no apuntan ya a `*.html` de los mapas migrados.
     */
    public function test_general_js_usa_urls_sin_html(): void
    {
        $js = file_get_contents(public_path('mapplic/js/general.js'));
        foreach (['/explora', '/vertientes', '/coordilleras', '/climatico', '/parques_naturales', '/etnias'] as $ruta) {
            $this->assertStringContainsString("window.location.href = '$ruta';", $js);
        }
        // Ninguna asignación apunta ya a un `*.html` (el comentario de documentación sí lo menciona).
        $this->assertDoesNotMatchRegularExpression('/location\.href\s*=\s*[^;]*\.html/', $js);
    }

    /**
     * Explora vivo: la portada usa el diálogo de accesibilidad de la maqueta (partials/dialogo-accesibilidad) y ya no el
     * panel heredado #menuAccesibilidad (que conservan los mapas temáticos). Se comprueban el <dialog> con el id que nombra
     * aria-controls, sus controles (tamaño, dislexia, contraste, tour, sesión, restablecer), los ids heredados de los que
     * dependen las pruebas, el script que lo gobierna y el script del <head> que aplica las preferencias sin parpadeo.
     */
    public function test_la_portada_usa_el_dialogo_de_accesibilidad(): void
    {
        $html = $this->get('/explora')->getContent();

        $this->assertSame(1, preg_match('/<dialog\b[^>]*id="contenido_menu_accesibilidad"[^>]*>/', $html, $dialogo));
        $this->assertStringContainsString('aria-labelledby="pv-a11y-titulo"', $dialogo[0]);
        $this->assertStringNotContainsString('id="menuAccesibilidad"', $html);
        $this->assertStringNotContainsString('class="opciones-accesibilidad"', $html);
        foreach (['id="btn_disminuir_fuente"', 'id="btn_aumentar_fuente"', 'id="pv-size-out"', 'id="pv-dys"', 'id="pv-con"',
            'id="pv-a11y-tour"', 'id="pv-a11y-sesion"', 'id="pv-a11y-reset"'] as $trozo) {
            $this->assertSame(1, substr_count($html, $trozo), "$trozo debe aparecer una vez");
        }
        $this->assertSame(1, preg_match('/<button\b[^>]*id="btn_menu_accesibilidad"[^>]*>/s', $html, $boton));
        $this->assertStringContainsString('aria-haspopup="dialog"', $boton[0]);
        $this->assertMatchesRegularExpression('#<script src="[^"]*/js/ev/accesibilidad-portada\.js[^"]*"></script>#', $html);
        $this->assertStringContainsString("localStorage.getItem('ev-a11y')", $html);
    }

    /**
     * Marcado de la ficha como panel lateral NO modal con barra horizontal de secciones (2026-12-02): botón ampliar,
     * flechas, pie con «Hacer el test», 15 pestañas `role="tab"` y 15 paneles `role="tabpanel"`, sin velo
     * (`data-backdrop="false"`), y sin la clase corrupta `bhoechie-tab-contentNone` que dejó un generador defectuoso.
     */
    public function test_la_ficha_es_un_panel_con_barra_de_secciones(): void
    {
        $html = $this->get('/explora')->getContent();

        foreach (['id="ev_ficha_ampliar"', 'id="ev_ficha_flecha_izq"', 'id="ev_ficha_flecha_der"', 'id="ev_ficha_test"',
            'data-backdrop="false"', 'data-focus="false"', 'id="nombreDepartamento"'] as $trozo) {
            $this->assertSame(1, substr_count($html, $trozo), "La ficha debe contener una vez $trozo");
        }
        $this->assertSame(15, substr_count($html, 'role="tab"'), 'La barra debe tener 15 pestañas');
        $this->assertSame(15, substr_count($html, 'role="tabpanel"'), 'La ficha debe tener 15 paneles');
        $this->assertSame(15, preg_match_all('/class="bhoechie-tab-content( active)?"/', $html), 'Los 15 paneles llevan la clase exacta');
        $this->assertStringNotContainsString('bhoechie-tab-contentNone', $html);
    }
}
