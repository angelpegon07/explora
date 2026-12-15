<?php

namespace Tests\Feature;

use App\Models\Pedigital\Usuario;
use Illuminate\Database\Connection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Panel de administración (`/admin`) y módulo público `/Explorar`, portados del proyecto «explorador».
 *
 * Cubre: formulario y envío de acceso (con cuentas de pedigital simuladas en SQLite en memoria, ver PedigitalEnMemoria),
 * protección por rol de cada área (sin sesión, Estudiante, Profesor, Administrador, root), consulta de usuarios de solo
 * lectura, respuesta JSON (401/403) de los endpoints AJAX y que `/Explorar` no emite cookies ni crea sesión.
 *
 * Seguridad de las pruebas: la conexión `pedigital` es siempre SQLite en memoria (nunca el MySQL real); los cambios de rol
 * de las cuentas de prueba se hacen con {@see self::conRol()}, que levanta el modo escritura solo ahí. Las pantallas del
 * panel leen (solo SELECT) la base local `explora`, igual que las demás pruebas de páginas.
 */
class AdminPanelTest extends TestCase
{
    /**
     * Deja la cuenta de prueba `$id` con el rol indicado (solo en la SQLite en memoria) y la devuelve.
     *
     * @param  string  $rol  `Estudiante`, `Profesor`, `Administrador` o `root`.
     * @param  int  $id  Cuenta sembrada (1..3).
     */
    private function conRol(string $rol, int $id = 1): Usuario
    {
        $this->conEscrituraEnPedigital(function (Connection $db) use ($rol, $id): void {
            $db->table('users')->where('id', $id)->update(['tipo_usuario' => $rol]);
        });

        return Usuario::findOrFail($id);
    }

    // ------------------------------------------------------------------------------------------------ acceso

    public function test_el_formulario_de_acceso_responde_200_sin_enlaces_externos(): void
    {
        $r = $this->get('/admin/login');

        $r->assertOk();
        $r->assertSee('Volver a la portada');
        $r->assertSee('name="contrasena"', false);
        // Sin los enlaces a las plataformas externas del proyecto de origen.
        $r->assertDontSee('localhost:2000');
        $r->assertDontSee('sistemaSolar');
    }

    public function test_sin_sesion_el_tablero_redirige_al_login(): void
    {
        $this->get('/admin/administracion')->assertRedirect('/admin/login');
        $this->get('/admin/departamentos/gestionar')->assertRedirect('/admin/login');
        $this->get('/admin/usuarios')->assertRedirect('/admin/login');
        $this->get('/admin')->assertRedirect('/admin/administracion');
    }

    public function test_un_profesor_inicia_sesion_y_llega_al_tablero(): void
    {
        $this->conRol('Profesor');

        $this->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'password'])
            ->assertRedirect('/admin/administracion');

        $this->assertAuthenticated('web');
        $this->get('/admin/administracion')->assertOk()->assertSee('Cerrar');
    }

    public function test_un_estudiante_con_credenciales_correctas_no_entra_y_se_le_explica(): void
    {
        // Las cuentas sembradas son Estudiante.
        $this->from('/admin/login')
            ->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'password'])
            ->assertRedirect('/admin/login')
            ->assertSessionHas('error', fn (string $m) => str_contains($m, 'no tiene acceso al panel'));

        $this->assertGuest('web');
    }

    public function test_credenciales_incorrectas_dan_un_mensaje_unico(): void
    {
        $this->conRol('root');

        $this->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'equivocada'])
            ->assertRedirect('/admin/login')
            ->assertSessionHas('error', 'Usuario o contraseña incorrectos.');
        // Un usuario inexistente recibe exactamente el mismo mensaje (no se puede enumerar cuentas).
        $this->post('/admin/login', ['usuario' => 'noexiste', 'contrasena' => 'password'])
            ->assertSessionHas('error', 'Usuario o contraseña incorrectos.');

        $this->assertGuest('web');
    }

    public function test_una_cuenta_inactiva_no_entra(): void
    {
        $this->conRol('root');
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['estado_usuario' => 'INACTIVO']);
        });

        $this->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'password'])
            ->assertSessionHas('error', 'Usuario o contraseña incorrectos.');
        $this->assertGuest('web');
    }

    public function test_el_formulario_exige_usuario_y_contrasena(): void
    {
        $this->post('/admin/login', ['usuario' => '', 'contrasena' => ''])
            ->assertSessionHasErrors(['usuario', 'contrasena']);
    }

    public function test_demasiados_intentos_dan_429_con_la_pagina_de_acceso(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'mal'])->assertRedirect('/admin/login');
        }

        $this->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'mal'])
            ->assertStatus(429)
            ->assertSee('Demasiados intentos');
    }

    public function test_cerrar_sesion_vuelve_al_login(): void
    {
        $this->actingAs($this->conRol('Administrador'), 'web');
        $this->get('/admin/administracion')->assertOk();

        $this->get('/admin/logout')->assertRedirect('/admin/login');
        $this->assertGuest('web');
        $this->get('/admin/administracion')->assertRedirect('/admin/login');
    }

    // ------------------------------------------------------------------------------------------------ roles

    public function test_un_estudiante_con_sesion_es_rechazado_en_el_panel(): void
    {
        $this->actingAs($this->conRol('Estudiante'), 'web');

        $this->get('/admin/administracion')->assertForbidden();
        $this->get('/admin/departamentos/gestionar')->assertForbidden();
        $this->postJson('/admin/departamentos/listaDepartamento')->assertForbidden()->assertJson(['success' => false]);
    }

    public function test_un_profesor_ve_el_contenido_pero_no_los_usuarios(): void
    {
        $this->actingAs($this->conRol('Profesor'), 'web');

        $this->get('/admin/administracion')->assertOk();
        $this->get('/admin/departamentos/gestionar')->assertOk()->assertSee('/admin/departamentos/guardarDepartamento', false);
        $this->get('/admin/regiones/gestionar')->assertOk();
        $this->get('/admin/usuarios')->assertForbidden();
        $this->postJson('/admin/usuarios/lista')->assertForbidden()->assertJson(['success' => false]);
    }

    /**
     * @return array<string, array{string}>
     */
    public static function rolesConUsuarios(): array
    {
        return ['root' => ['root'], 'Administrador' => ['Administrador'], 'minúsculas' => ['administrador']];
    }

    /**
     * @dataProvider rolesConUsuarios
     */
    public function test_root_y_administrador_consultan_usuarios_solo_lectura(string $rol): void
    {
        $this->actingAs($this->conRol($rol), 'web');

        $this->get('/admin/usuarios')->assertOk()->assertDontSee('Nuevo registro');

        $r = $this->postJson('/admin/usuarios/lista', ['page' => 1, 'search' => 'usuario2']);
        $r->assertOk();
        $this->assertStringContainsString('usuario2', $r->json('usuarios'));
        $this->assertStringNotContainsString('usuario3', $r->json('usuarios'));
        // Ni el hash de la contraseña ni el correo salen en la respuesta.
        $this->assertStringNotContainsString('$2y$', $r->getContent());
        $this->assertStringNotContainsString('example.test', $r->getContent());
        $this->assertStringContainsString('<tr>', $r->json('usuarios'));
    }

    public function test_no_existen_rutas_de_escritura_de_usuarios(): void
    {
        $this->actingAs($this->conRol('root'), 'web');

        foreach (['/admin/usuarios/guardar', '/admin/usuarios/eliminar', '/admin/usuarios/busqueda', '/admin/verificar-usuario'] as $ruta) {
            $this->postJson($ruta)->assertNotFound();
        }
    }

    public function test_la_busqueda_de_usuarios_sin_resultados_muestra_un_aviso(): void
    {
        $this->actingAs($this->conRol('root'), 'web');

        $this->postJson('/admin/usuarios/lista', ['search' => 'zzz-no-existe'])
            ->assertOk()
            ->assertJsonPath('usuarios', fn (string $filas) => str_contains($filas, 'No hay usuarios'));
    }

    // ------------------------------------------------------------------------------------------------ AJAX sin sesión

    public function test_los_endpoints_ajax_sin_sesion_responden_401_json(): void
    {
        foreach ([
            '/admin/departamentos/listaDepartamento',
            '/admin/departamentos/guardarDepartamento',
            '/admin/departamento/eliminar',
            '/admin/departamentos/buscaDetallesRegiones',
            '/admin/preguntas/guardar',
            '/admin/usuarios/lista',
        ] as $ruta) {
            $this->postJson($ruta)->assertUnauthorized()->assertJson(['success' => false]);
        }

        // Aunque el fetch no mande `Accept: application/json`, un POST nunca recibe una redirección HTML.
        $this->post('/admin/departamentos/listaDepartamento')->assertUnauthorized();
        $this->getJson('/admin/departamentos/list')->assertUnauthorized();
    }

    public function test_una_cuenta_desactivada_pierde_el_acceso_aunque_tenga_sesion(): void
    {
        $this->actingAs($this->conRol('root'), 'web');
        $this->get('/admin/administracion')->assertOk();

        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['estado_usuario' => 'INACTIVO']);
        });
        $this->app['auth']->forgetGuards();

        $this->get('/admin/administracion')->assertRedirect('/admin/login');
    }

    // ------------------------------------------------------------------------------------------------ estructura

    public function test_las_vistas_del_panel_no_conservan_las_url_antiguas(): void
    {
        $prohibidas = ['/Administracion', '/Logout', '/AdminDepartamento', '/AdminRegion', '/AdminUsuario', '/verificar-usuario', 'foto_usuario', 'cdn.ckeditor.com'];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(resource_path('views/admin'), \FilesystemIterator::SKIP_DOTS));

        foreach ($it as $archivo) {
            $contenido = (string) file_get_contents($archivo->getPathname());
            foreach ($prohibidas as $texto) {
                $this->assertStringNotContainsString($texto, $contenido, basename($archivo->getPathname()).' conserva «'.$texto.'»');
            }
        }
    }

    public function test_el_panel_no_escribe_en_pedigital(): void
    {
        // La guarda de seguridad de las pruebas deja `pedigital` en solo lectura: un intento de escritura lanza excepción.
        $this->expectException(QueryException::class);
        DB::connection('pedigital')->table('users')->where('id', 1)->update(['tipo_usuario' => 'root']);
    }

    // ------------------------------------------------------------------------------------------------ /Explorar

    public function test_explorar_es_publico_y_no_emite_cookies_ni_sesion(): void
    {
        $r = $this->get('/Explorar');

        $r->assertOk();
        $r->assertSee('href="'.url('/').'"', false);
        $this->assertSame([], $r->headers->getCookies(), '/Explorar no debe enviar Set-Cookie');
        $r->assertDontSee('csrf-token', false);
    }

    public function test_los_asset_del_panel_existen(): void
    {
        foreach (['css/vendors_css.css', 'css/style.css', 'css/skin_color.css', 'js/vendors.min.js', 'js/template.js', 'js/demo.js',
            'icons/feather-icons/feather.min.js', 'vendor_components/ckeditor/ckeditor.js', 'images/Isotipo.png', 'images/logo/logo-admin.png'] as $ruta) {
            $this->assertFileExists(public_path('app-assets/'.$ruta));
        }
    }

    /**
     * La sesión del panel comparte cookie con el mapa, pero el mapa es solo para estudiantes: una sesión de docente o
     * administrador NO cuenta como sesión allí (API y páginas) y el panel sigue abierto.
     */
    public function test_la_sesion_del_panel_no_cuenta_como_sesion_en_el_mapa(): void
    {
        foreach (['Profesor', 'Administrador', 'root'] as $rol) {
            $this->conRol($rol);
            $this->post('/admin/login', ['usuario' => 'usuario1', 'contrasena' => 'password'])->assertRedirect('/admin/administracion');

            $this->getJson('/api/sesion')->assertStatus(401)->assertJsonPath('success', false);
            $this->patchJson('/api/perfil/avatar', ['avatar' => 3])->assertStatus(401);
            $this->getJson('/api/historial')->assertStatus(401);

            // Guardar una partida se atiende como invitado (pide los datos del invitado), no con la cuenta del docente.
            $this->postJson('/api/resultados', [])->assertStatus(422);

            // Las páginas del mapa lo ven como visitante, y el panel sigue abierto.
            $this->get('/perfil')->assertOk()->assertViewHas('datos', null);
            $this->get('/admin/administracion')->assertOk();

            $this->post('/admin/logout');
        }
    }
}
