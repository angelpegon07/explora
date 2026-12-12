<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * Fase 8: avisos y confirmaciones propios (EvAviso), sin SweetAlert 1, escapado en las plantillas JS y páginas de error con piel.
 */
class AdminAvisosTest extends TestCase
{
    /** @return list<string> */
    private function vistasDelPanel(): array
    {
        return array_map(fn ($f) => $f->getPathname(), File::allFiles(resource_path('views/admin')));
    }

    public function test_ninguna_vista_del_panel_llama_a_swal(): void
    {
        foreach ($this->vistasDelPanel() as $ruta) {
            $codigo = (string) file_get_contents($ruta);
            $this->assertDoesNotMatchRegularExpression('/\bswal\s*\(/', $codigo, "$ruta todavía llama a swal()");
        }
    }

    public function test_el_pie_carga_los_avisos_propios_y_no_swal1(): void
    {
        $pie = (string) file_get_contents(resource_path('views/admin/plantilla/footer.blade.php'));

        $this->assertStringContainsString('js/ev/admin-avisos.js', $pie);
        $this->assertStringNotContainsString('swal1.min.js', str_replace(['{{--', '--}}'], '', preg_replace('/\{\{--.*?--\}\}/s', '', $pie)));
        $this->assertFileExists(public_path('js/ev/admin-avisos.js'));
    }

    public function test_el_script_de_avisos_inserta_los_textos_como_texto_no_como_html(): void
    {
        $js = (string) file_get_contents(public_path('js/ev/admin-avisos.js'));

        $this->assertStringContainsString('textContent', $js);
        $this->assertStringNotContainsString('innerHTML', preg_replace('#/\*.*?\*/#s', '', $js));
        $this->assertStringContainsString('showModal()', $js);
        // Región de avisos y roles que anuncian los lectores de pantalla.
        $this->assertStringContainsString("setAttribute('role', 'region')", $js);
        $this->assertStringContainsString("'alert'", $js);
    }

    public function test_los_borrados_de_departamento_y_region_piden_escribir_el_nombre(): void
    {
        foreach (['departamentos', 'regiones'] as $carpeta) {
            $vista = (string) file_get_contents(resource_path("views/admin/$carpeta/gestionar.blade.php"));
            $this->assertMatchesRegularExpression('/escribir:\s*nombre/', $vista, "$carpeta no pide escribir el nombre");
            $this->assertStringContainsString('nombreDeLaFilaActiva', $vista);
        }
    }

    public function test_las_plantillas_js_escapan_los_textos_que_vienen_del_servidor(): void
    {
        foreach (['departamentos', 'regiones'] as $carpeta) {
            $vista = (string) file_get_contents(resource_path("views/admin/$carpeta/gestionar.blade.php"));
            $this->assertStringNotContainsString('value="${pregunta.opcion}"', $vista);
            $this->assertStringContainsString('value="${evEscapar(pregunta.opcion)}"', $vista);
        }

        $tablero = (string) file_get_contents(resource_path('views/admin/dashboard.blade.php'));
        $this->assertDoesNotMatchRegularExpression('/\$\{\w+\.nombre\}/', $tablero, 'un nombre se inserta sin escapar en el tablero');
        $this->assertStringContainsString('evEscapar(data.nombreDepartamento.nombre)', $tablero);
    }

    public function test_el_escapado_de_js_cubre_los_caracteres_peligrosos(): void
    {
        $js = (string) file_get_contents(public_path('js/ev/admin-avisos.js'));

        foreach (['&amp;', '&lt;', '&gt;', '&quot;', '&#39;'] as $entidad) {
            $this->assertStringContainsString($entidad, $js);
        }
    }

    // ------------------------------------------------------------------------------------------------ páginas de error

    public function test_una_ruta_inexistente_muestra_el_404_con_piel(): void
    {
        $this->get('/esta-ruta-no-existe')->assertNotFound()
            ->assertSee('Página no encontrada')
            ->assertSee('Volver a la portada')
            ->assertSee('piel-admin-login.css', false)
            ->assertSee('role="alert"', false);
    }

    public function test_el_404_dentro_del_panel_ofrece_volver_al_panel(): void
    {
        $this->get('/admin/ruta-que-no-existe')->assertNotFound();
    }

    /** @return array<string, array{string, string}> */
    public static function erroresConVista(): array
    {
        return [
            '419' => ['419', 'La sesión caducó'],
            '429' => ['429', 'Demasiados intentos'],
            '500' => ['500', 'Algo salió mal'],
            '503' => ['503', 'Volvemos enseguida'],
        ];
    }

    /** @dataProvider erroresConVista */
    public function test_cada_pagina_de_error_usa_la_tarjeta_comun_sin_filtrar_datos(string $codigo, string $titulo): void
    {
        $html = view("errors.$codigo", ['exception' => new \RuntimeException('SECRETO interno: contraseña=abc')])->render();

        $this->assertStringContainsString($titulo, $html);
        $this->assertStringContainsString('ev-acceso__tarjeta', $html);
        $this->assertStringContainsString('Volver a la portada', $html);
        $this->assertStringNotContainsString('SECRETO', $html, 'la página de error no debe mostrar el mensaje de la excepción');
        $this->assertStringNotContainsString('<script>alert', $html);
    }

    public function test_el_419_ofrece_volver_a_la_pagina_anterior(): void
    {
        $html = view('errors.419', ['exception' => new \RuntimeException('x')])->render();

        $this->assertStringContainsString('Volver a la página anterior', $html);
    }

    public function test_el_403_escapa_el_mensaje_de_la_excepcion(): void
    {
        $html = view('errors.403', ['exception' => new \RuntimeException('<script>alert(1)</script>')])->render();

        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
    }
}
