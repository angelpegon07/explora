<?php

namespace Tests\Feature;

use App\Models\Pedigital\Usuario;
use Illuminate\Database\Connection;
use Tests\TestCase;

/**
 * Protege el rediseño «Explora vivo» del panel de administración/docente (piel `.ev-admin`) y del login (`.ev-acceso`).
 *
 * Son aserciones sobre el HTML y los archivos (nada de navegador): si alguien quita la piel, el botón de tema, el script
 * anti-parpadeo o mete un CDN, fallan aquí. Solo leen la base `explora`; el rol se cambia en la SQLite en memoria.
 */
class AdminPielTest extends TestCase
{
    /** Rutas del panel que comparten la plantilla `principal.blade.php`. */
    private const PAGINAS = ['/admin/administracion', '/admin/departamentos/gestionar', '/admin/regiones/gestionar', '/admin/usuarios'];

    private function comoAdministrador(): void
    {
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['tipo_usuario' => 'Administrador']);
        });
        $this->actingAs(Usuario::findOrFail(1), 'web');
    }

    public function test_el_login_usa_la_piel_de_acceso_y_el_sprite(): void
    {
        $r = $this->get('/admin/login');

        $r->assertOk();
        $r->assertSee('css/ev/piel-admin-login.css', false);
        $r->assertSee('ev-acceso', false);
        $r->assertSee('data-ev-theme-toggle', false);
        $r->assertSee('localStorage.getItem(\'ev-theme\')', false);
        foreach (['i-moon', 'i-user', 'i-lock'] as $icono) {
            $r->assertSee('href="#'.$icono.'"', false);
            $r->assertSee('id="'.$icono.'"', false);
        }
    }

    public function test_las_vistas_del_panel_cargan_la_piel_el_tema_y_el_sprite(): void
    {
        $this->comoAdministrador();

        foreach (self::PAGINAS as $ruta) {
            $r = $this->get($ruta);
            $r->assertOk();
            foreach (['css/ev/piel-admin.css', 'css/ev/tokens.css', 'css/ev/fuentes.css'] as $css) {
                $r->assertSee($css, false);
            }
            $this->assertMatchesRegularExpression('/<body[^>]*class="[^"]*\bev-admin\b[^"]*"/', $r->getContent(), "$ruta sin body.ev-admin");
            $r->assertSee('data-ev-theme-toggle', false);
            $r->assertSee('localStorage.getItem(\'ev-theme\')', false);
            $r->assertSee('id="i-moon"', false);
            $r->assertSee('<html lang="es">', false);
            $r->assertSee('<title>', false);
        }
    }

    public function test_el_panel_tiene_enlace_de_salto_y_landmark_principal(): void
    {
        $this->comoAdministrador();

        $r = $this->get('/admin/administracion');

        $r->assertSee('href="#contenido-principal"', false);
        $r->assertSee('id="contenido-principal" role="main"', false);
        $r->assertSee('aria-label="Mostrar u ocultar el menú lateral"', false);
    }

    /**
     * Regresión: demo.js cancelaba todo clic que burbujeara hasta un elemento con `data-theme`; como la piel pone `data-theme`
     * en <html>, ningún enlace del panel (menú, «Cerrar sesión») navegaba. El panel ya no carga demo.js ni necesita parches:
     * arranca con public/js/ev/admin-base.js. La prueba de navegador (panel-navegacion.spec.js) comprueba los clics reales.
     */
    public function test_el_panel_no_carga_demo_js_y_arranca_con_admin_base(): void
    {
        $this->comoAdministrador();

        $r = $this->get('/admin/administracion');

        $this->assertStringNotContainsString('app-assets/js/demo.js', $r->getContent());
        $this->assertStringNotContainsString("off('click')", $r->getContent());
        $r->assertSee('js/ev/admin-base.js', false);
        $this->assertFileExists(public_path('js/ev/admin-base.js'));
    }

    public function test_cada_pagina_del_panel_tiene_su_propio_titulo(): void
    {
        $this->comoAdministrador();

        $titulos = [];
        foreach (self::PAGINAS as $ruta) {
            preg_match('/<title>(.*?)<\/title>/s', $this->get($ruta)->getContent(), $m);
            $titulos[] = $m[1] ?? '';
        }

        $this->assertSame($titulos, array_values(array_unique($titulos)), 'Hay títulos repetidos: '.implode(' | ', $titulos));
    }

    public function test_los_css_de_la_piel_existen_y_son_los_referenciados(): void
    {
        foreach (['piel-admin.css', 'piel-admin-login.css', 'tokens.css', 'fuentes.css'] as $css) {
            $this->assertFileExists(public_path('css/ev/'.$css));
            $this->assertGreaterThan(500, filesize(public_path('css/ev/'.$css)), "$css parece vacío");
        }
    }

    public function test_las_vistas_del_panel_no_usan_cdn_ni_dominios_externos(): void
    {
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(resource_path('views/admin'), \FilesystemIterator::SKIP_DOTS));

        foreach ($it as $archivo) {
            $contenido = (string) file_get_contents($archivo->getPathname());
            $this->assertDoesNotMatchRegularExpression('/\bcdn\./i', $contenido, basename($archivo->getPathname()).' usa un CDN');
            // Solo se admiten URL externas que no se cargan: el espacio de nombres de SVG.
            $sinSvg = str_replace('http://www.w3.org/2000/svg', '', $contenido);
            $this->assertDoesNotMatchRegularExpression('#(src|href)\s*=\s*["\']https?://#i', $sinSvg, basename($archivo->getPathname()).' carga un recurso externo');
        }
    }

    public function test_el_403_de_usuarios_para_un_profesor_usa_la_vista_con_piel(): void
    {
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['tipo_usuario' => 'Profesor']);
        });
        $this->actingAs(Usuario::findOrFail(1), 'web');

        $r = $this->get('/admin/usuarios');

        $r->assertForbidden();
        $r->assertSee('ev-acceso', false);
        $r->assertSee('Volver al panel');
        $r->assertSee('Volver a la portada');
        $r->assertSee('No tiene permisos para acceder a esta sección.');
    }

    public function test_el_403_fuera_del_panel_solo_ofrece_volver_a_la_portada(): void
    {
        $this->app['router']->get('/_prueba-403', fn () => abort(403, 'Mensaje <b>propio</b>'));

        $r = $this->get('/_prueba-403');

        $r->assertForbidden();
        $r->assertSee('Volver a la portada');
        $r->assertDontSee('Volver al panel');
        $r->assertSee('Mensaje &lt;b&gt;propio&lt;/b&gt;', false);   // el mensaje de la excepción va escapado
    }

    public function test_el_paginador_viejo_ya_no_existe_y_el_unico_esta(): void
    {
        $this->assertFileExists(resource_path('views/admin/partials/paginador.blade.php'));
        foreach (glob(resource_path('views/admin/*/paginacion*.blade.php')) ?: [] as $viejo) {
            $this->fail('Paginador duplicado sin retirar: '.$viejo);
        }
        $this->addToAssertionCount(1);
    }
}
