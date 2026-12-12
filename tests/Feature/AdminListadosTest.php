<?php

namespace Tests\Feature;

use App\Models\Pedigital\Usuario;
use App\Support\Listado;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * Listados unificados del panel (departamentos, regiones y usuarios): contrato JSON común, orden con lista blanca,
 * filtros, búsqueda con comodines literales, escapado y componente Blade.
 *
 * Seguridad de las pruebas: NUNCA escriben en la base real. `explora` se sustituye por SQLite en memoria (dentro de cada
 * prueba, tras el guard de {@see TestCase::setUp()}) y `pedigital` ya es SQLite en memoria de solo lectura.
 *
 * Limitación conocida: `listaRegiones` usa FIND_IN_SET y GROUP_CONCAT … SEPARATOR (propios de MySQL), que SQLite no
 * ejecuta; sus filas no se pueden probar aquí. Se cubren su vista (componente), el contrato de la clase auxiliar y la
 * verificación en navegador contra MySQL.
 */
class AdminListadosTest extends TestCase
{
    private const CAMPOS_CONTRATO = ['links', 'total', 'desde', 'hasta', 'pagina', 'por_pagina', 'orden', 'direccion'];

    /** Conexión `explora` en SQLite en memoria con las tablas que lee el listado de departamentos. */
    private function exploraEnMemoria(): Connection
    {
        config(['database.connections.explora' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => false]]);
        DB::purge('explora');
        $s = Schema::connection('explora');
        $s->create('list_departamentos', function ($t) {
            $t->integer('id')->primary();
            $t->string('nombre');
            $t->string('capital');
        });
        $s->create('departamento_descripcion', function ($t) {
            $t->integer('id')->primary();
            $t->integer('departamento');
            $t->string('estado')->default('ACTIVO');
            $t->string('estado_registro')->default('COMPLETO');
        });

        return DB::connection('explora');
    }

    /** Siembra N departamentos con nombre «Depto NN» (capital «Cap NN»); los pares son COMPLETO y los impares INCOMPLETO. */
    private function sembrarDepartamentos(Connection $db, int $cuantos): void
    {
        for ($i = 1; $i <= $cuantos; $i++) {
            $n = str_pad((string) $i, 2, '0', STR_PAD_LEFT);
            $db->table('list_departamentos')->insert(['id' => $i, 'nombre' => "Depto $n", 'capital' => 'Cap '.str_pad((string) ($cuantos - $i + 1), 2, '0', STR_PAD_LEFT)]);
            $db->table('departamento_descripcion')->insert(['id' => $i, 'departamento' => $i, 'estado_registro' => $i % 2 === 0 ? 'COMPLETO' : 'INCOMPLETO']);
        }
    }

    private function comoRol(string $rol, int $id = 1): void
    {
        $this->conEscrituraEnPedigital(function (Connection $db) use ($rol, $id): void {
            $db->table('users')->where('id', $id)->update(['tipo_usuario' => $rol]);
        });
        $this->actingAs(Usuario::findOrFail($id), 'web');
    }

    // ------------------------------------------------------------------------------------------------ helper Listado

    public function test_el_helper_valida_pagina_orden_direccion_y_filtros(): void
    {
        $this->assertSame(1, Listado::pagina('abc'));
        $this->assertSame(1, Listado::pagina(-4));
        $this->assertSame(3, Listado::pagina('3'));

        $this->assertSame('nombre', Listado::orden('nombre; DROP TABLE x', ['nombre', 'capital'], 'nombre'));
        $this->assertSame('capital', Listado::orden('capital', ['nombre', 'capital'], 'nombre'));
        $this->assertSame('nombre', Listado::orden(['capital'], ['nombre', 'capital'], 'nombre'));

        $this->assertSame('desc', Listado::direccion('DESC'));
        $this->assertSame('asc', Listado::direccion('descendente'));
        $this->assertSame('asc', Listado::direccion(null));

        $this->assertSame('COMPLETO', Listado::filtro('COMPLETO', ['COMPLETO', 'INCOMPLETO']));
        $this->assertNull(Listado::filtro('otro', ['COMPLETO', 'INCOMPLETO']));
        $this->assertSame(7, Listado::entero('7'));
        $this->assertNull(Listado::entero('0'));
        $this->assertNull(Listado::entero('7 OR 1=1'));

        $this->assertSame('%50!%!_x!!%', Listado::patronLike('50%_x!'));
        $this->assertSame(100, mb_strlen(Listado::busqueda(str_repeat('a', 300))));
    }

    public function test_las_acciones_de_fila_llevan_texto_visible_y_acceso_por_teclado(): void
    {
        $html = Listado::acciones([
            ['funcion' => 'editarDepartamento', 'etiqueta' => 'Editar', 'icono' => 'edit-2'],
            ['funcion' => 'eliminarDepartamento', 'etiqueta' => 'Eliminar', 'icono' => 'trash', 'peligro' => true],
        ], 7);

        $this->assertStringContainsString('onclick="editarDepartamento(7);"', $html);
        $this->assertStringContainsString('<span class="ev-accion__texto">Eliminar</span>', $html);
        $this->assertStringContainsString('ev-accion--peligro', $html);
        $this->assertSame(2, substr_count($html, 'role="button" tabindex="0"'));
        $this->assertStringContainsString('aria-label="Editar"', $html);
    }

    // ------------------------------------------------------------------------------------------------ departamentos

    public function test_departamentos_devuelve_el_contrato_comun_y_conserva_la_clave_historica(): void
    {
        $db = $this->exploraEnMemoria();
        $this->sembrarDepartamentos($db, 12);
        $this->comoRol('Administrador');

        $r = $this->postJson('/admin/departamentos/listaDepartamento', ['page' => 1])->assertOk();

        $r->assertJsonStructure(['departamentos', ...self::CAMPOS_CONTRATO]);
        $r->assertJsonPath('total', 12)->assertJsonPath('desde', 1)->assertJsonPath('hasta', 10)
            ->assertJsonPath('pagina', 1)->assertJsonPath('por_pagina', 10)
            ->assertJsonPath('orden', 'nombre')->assertJsonPath('direccion', 'asc');
        $this->assertSame(10, substr_count($r->json('departamentos'), 'ev-accion--peligro'));

        $r2 = $this->postJson('/admin/departamentos/listaDepartamento', ['page' => 2])->assertOk();
        $r2->assertJsonPath('desde', 11)->assertJsonPath('hasta', 12)->assertJsonPath('pagina', 2);
    }

    public function test_departamentos_ordena_por_la_clave_pedida_y_ignora_valores_no_permitidos(): void
    {
        $db = $this->exploraEnMemoria();
        $this->sembrarDepartamentos($db, 3);   // capitales invertidas: Depto 01 → Cap 03, Depto 03 → Cap 01
        $this->comoRol('Administrador');

        $porCapital = $this->postJson('/admin/departamentos/listaDepartamento', ['sort' => 'capital', 'dir' => 'asc'])->assertOk();
        $porCapital->assertJsonPath('orden', 'capital');
        $this->assertLessThan(strpos($porCapital->json('departamentos'), 'Depto 02'), strpos($porCapital->json('departamentos'), 'Depto 03'));

        $desc = $this->postJson('/admin/departamentos/listaDepartamento', ['sort' => 'nombre', 'dir' => 'desc'])->assertOk();
        $this->assertLessThan(strpos($desc->json('departamentos'), 'Depto 01'), strpos($desc->json('departamentos'), 'Depto 03'));

        // Un orden malicioso o desconocido cae al valor por defecto; no hay error ni SQL inyectado.
        $malo = $this->postJson('/admin/departamentos/listaDepartamento', ['sort' => 'nombre; DROP TABLE list_departamentos', 'dir' => 'sideways'])->assertOk();
        $malo->assertJsonPath('orden', 'nombre')->assertJsonPath('direccion', 'asc');
        $this->assertSame(3, DB::connection('explora')->table('list_departamentos')->count());
    }

    public function test_departamentos_filtra_por_estado_y_ignora_estados_invalidos(): void
    {
        $db = $this->exploraEnMemoria();
        $this->sembrarDepartamentos($db, 6);   // 3 COMPLETO (pares) y 3 INCOMPLETO (impares)
        $this->comoRol('Administrador');

        $this->postJson('/admin/departamentos/listaDepartamento', ['estado' => 'COMPLETO'])->assertOk()->assertJsonPath('total', 3);
        $this->postJson('/admin/departamentos/listaDepartamento', ['estado' => 'INCOMPLETO'])->assertOk()->assertJsonPath('total', 3);
        $this->postJson('/admin/departamentos/listaDepartamento', ['estado' => "' OR 1=1 --"])->assertOk()->assertJsonPath('total', 6);
    }

    public function test_departamentos_busca_con_comodines_literales_y_muestra_estado_vacio(): void
    {
        $db = $this->exploraEnMemoria();
        $this->sembrarDepartamentos($db, 3);
        $db->table('list_departamentos')->where('id', 1)->update(['nombre' => 'Cien%Real']);
        $this->comoRol('Administrador');

        // «%» solo encuentra el nombre que lo contiene, no todo (si fuera comodín devolvería los 3).
        $this->postJson('/admin/departamentos/listaDepartamento', ['search' => '%'])->assertOk()->assertJsonPath('total', 1);

        $vacio = $this->postJson('/admin/departamentos/listaDepartamento', ['search' => 'zzz-no-existe'])->assertOk();
        $vacio->assertJsonPath('total', 0)->assertJsonPath('desde', 0)->assertJsonPath('hasta', 0);
        $this->assertStringContainsString('No hay departamentos que coincidan', $vacio->json('departamentos'));
    }

    public function test_departamentos_escapa_nombre_y_capital_en_las_filas(): void
    {
        $db = $this->exploraEnMemoria();
        $db->table('list_departamentos')->insert(['id' => 1, 'nombre' => '<script>alert(1)</script>', 'capital' => '"><b>x</b>']);
        $db->table('departamento_descripcion')->insert(['id' => 1, 'departamento' => 1]);
        $this->comoRol('Profesor');

        $filas = $this->postJson('/admin/departamentos/listaDepartamento', [])->assertOk()->json('departamentos');

        $this->assertStringNotContainsString('<script>', $filas);
        $this->assertStringNotContainsString('<b>x</b>', $filas);
        $this->assertStringContainsString('&lt;script&gt;', $filas);
    }

    // ------------------------------------------------------------------------------------------------ usuarios

    public function test_usuarios_devuelve_el_contrato_comun(): void
    {
        $this->comoRol('Administrador');

        $r = $this->postJson('/admin/usuarios/lista', ['page' => 1])->assertOk();

        $r->assertJsonStructure(['usuarios', ...self::CAMPOS_CONTRATO]);
        $r->assertJsonPath('total', 3)->assertJsonPath('desde', 1)->assertJsonPath('hasta', 3)->assertJsonPath('orden', 'nombre');
    }

    public function test_usuarios_filtra_por_rol_con_lista_blanca(): void
    {
        $this->comoRol('Administrador', 1);
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 2)->update(['tipo_usuario' => 'Profesor']);
            $db->table('users')->where('id', 3)->update(['tipo_usuario' => 'Estudiante']);
        });

        $this->postJson('/admin/usuarios/lista', ['rol' => 'profesor'])->assertOk()->assertJsonPath('total', 1);
        $this->postJson('/admin/usuarios/lista', ['rol' => 'PROFESOR'])->assertOk()->assertJsonPath('total', 1);
        $this->postJson('/admin/usuarios/lista', ['rol' => 'estudiante'])->assertOk()->assertJsonPath('total', 1);
        $this->postJson('/admin/usuarios/lista', ['rol' => 'administrador'])->assertOk()->assertJsonPath('total', 1);
        // Un rol desconocido o con SQL se ignora (sin filtro).
        $this->postJson('/admin/usuarios/lista', ['rol' => "x' OR '1'='1"])->assertOk()->assertJsonPath('total', 3);
        $this->postJson('/admin/usuarios/lista', ['rol' => 'superusuario'])->assertOk()->assertJsonPath('total', 3);
    }

    public function test_usuarios_ordena_por_tipo_y_por_usuario_en_ambos_sentidos(): void
    {
        $this->comoRol('Administrador', 1);
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 2)->update(['tipo_usuario' => 'Profesor']);
            $db->table('users')->where('id', 3)->update(['tipo_usuario' => 'Estudiante']);
        });

        $porTipo = $this->postJson('/admin/usuarios/lista', ['sort' => 'tipo', 'dir' => 'asc'])->assertOk();
        $porTipo->assertJsonPath('orden', 'tipo');
        $f = $porTipo->json('usuarios');
        $this->assertLessThan(strpos($f, 'Estudiante'), strpos($f, 'Administrador'));
        $this->assertLessThan(strpos($f, 'Profesor'), strpos($f, 'Estudiante'));

        $porLoginDesc = $this->postJson('/admin/usuarios/lista', ['sort' => 'usuario', 'dir' => 'desc'])->assertOk();
        $f = $porLoginDesc->json('usuarios');
        $this->assertLessThan(strpos($f, 'usuario1'), strpos($f, 'usuario3'));

        // Un orden fuera de la lista blanca cae al nombre.
        $this->postJson('/admin/usuarios/lista', ['sort' => 'pasword_usuario'])->assertOk()->assertJsonPath('orden', 'nombre');
    }

    public function test_usuarios_busca_con_comodines_literales_y_no_expone_datos_sensibles(): void
    {
        $this->comoRol('Administrador');

        $this->postJson('/admin/usuarios/lista', ['search' => '%'])->assertOk()->assertJsonPath('total', 0);
        $this->postJson('/admin/usuarios/lista', ['search' => '_'])->assertOk()->assertJsonPath('total', 0);

        $r = $this->postJson('/admin/usuarios/lista', ['rol' => 'estudiante', 'sort' => 'tipo'])->assertOk();
        $this->assertStringNotContainsString('$2y$', $r->getContent());
        $this->assertStringNotContainsString('example.test', $r->getContent());
        $this->assertStringNotContainsString('Nuevo registro', $r->getContent());
    }

    // ------------------------------------------------------------------------------------------------ vistas y permisos

    public function test_las_tres_pantallas_usan_el_componente_y_el_script_compartido(): void
    {
        $this->comoRol('Administrador');

        foreach (['/admin/departamentos/gestionar', '/admin/regiones/gestionar', '/admin/usuarios'] as $ruta) {
            $r = $this->get($ruta)->assertOk();
            $r->assertSee('class="card ev-listado"', false);
            $r->assertSee('id="busqueda"', false);
            $r->assertSee('id="trRegistros"', false);
            $r->assertSee('id="pagination-links"', false);
            $r->assertSee('id="listado-contador"', false);
            $r->assertSee('data-ordenar="nombre"', false);
            $r->assertSee('js/ev/admin-listado.js', false);
            $r->assertSee('EvListado.crear', false);
        }
    }

    public function test_los_filtros_y_el_boton_nuevo_solo_aparecen_donde_corresponde(): void
    {
        $this->comoRol('Administrador');

        $usuarios = $this->get('/admin/usuarios')->assertOk();
        $usuarios->assertSee('data-filtro="rol"', false)->assertDontSee('Nuevo registro');

        $deptos = $this->get('/admin/departamentos/gestionar')->assertOk();
        $deptos->assertSee('data-filtro="estado"', false)->assertSee('data-filtro="region"', false)->assertSee('Nuevo registro');

        $this->get('/admin/regiones/gestionar')->assertOk()->assertSee('Nuevo registro');
    }

    public function test_los_listados_sin_sesion_responden_401_y_el_estudiante_403(): void
    {
        foreach (['/admin/departamentos/listaDepartamento', '/admin/departamentos/listaRegiones', '/admin/usuarios/lista'] as $ruta) {
            $this->postJson($ruta, [])->assertStatus(401);
        }

        $this->comoRol('Estudiante');
        $this->postJson('/admin/usuarios/lista', [])->assertForbidden();
        $this->postJson('/admin/departamentos/listaDepartamento', [])->assertForbidden();
    }

    public function test_el_profesor_lista_departamentos_pero_no_usuarios(): void
    {
        $db = $this->exploraEnMemoria();
        $this->sembrarDepartamentos($db, 2);
        $this->comoRol('Profesor');

        $this->postJson('/admin/departamentos/listaDepartamento', [])->assertOk()->assertJsonPath('total', 2);
        $this->postJson('/admin/usuarios/lista', [])->assertForbidden();
    }
}
