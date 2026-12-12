<?php

namespace Tests\Feature;

use App\Models\Pedigital\Usuario;
use App\Support\ResumenContenido;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * Fase 7: Inicio orientado a tareas, menú lateral por rol y cabecera compacta.
 *
 * Seguridad: nunca se escribe en la base real. `explora` se sustituye por SQLite en memoria dentro de cada prueba y
 * `pedigital` ya es SQLite en memoria de solo lectura.
 */
class AdminInicioTest extends TestCase
{
    /** `explora` vacía en memoria con la única tabla que necesita la cabecera (el avatar); sin las del resumen. */
    private function exploraSinContenido(): Connection
    {
        config(['database.connections.explora' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => false]]);
        DB::purge('explora');
        Schema::connection('explora')->create('perfiles_explora', function ($t) {
            $t->integer('usuario_id');
            $t->integer('avatar')->nullable();
        });

        return DB::connection('explora');
    }

    private function exploraEnMemoria(): Connection
    {
        $this->exploraSinContenido();
        $s = Schema::connection('explora');
        $s->create('list_departamentos', function ($t) {
            $t->integer('id')->primary();
            $t->string('nombre');
            $t->string('capital')->default('');
        });
        $s->create('departamento_descripcion', function ($t) {
            $t->integer('id')->primary();
            $t->integer('departamento');
            $t->string('estado')->default('ACTIVO');
            $t->string('estado_registro')->default('COMPLETO');
            $t->text('contenido')->nullable();
        });
        $s->create('preguntas', function ($t) {
            $t->integer('id')->primary();
            $t->string('origen_pregunta');
            $t->integer('departamento');
        });
        $s->create('regiones', function ($t) {
            $t->integer('id')->primary();
            $t->string('nombre');
            $t->string('estado')->default('ACTIVO');
        });

        return DB::connection('explora');
    }

    /** 3 departamentos: A completo con preguntas, B incompleto sin preguntas, C completo sin descripción ni preguntas. 2 regiones (una con preguntas). */
    private function sembrar(Connection $db): void
    {
        foreach ([[1, 'Amazonas', 'COMPLETO', '<p>Texto</p>'], [2, 'Boyacá', 'INCOMPLETO', '<p>Texto</p>'], [3, 'Caldas', 'COMPLETO', '<p> </p>']] as [$id, $n, $e, $c]) {
            $db->table('list_departamentos')->insert(['id' => $id, 'nombre' => $n]);
            $db->table('departamento_descripcion')->insert(['id' => 100 + $id, 'departamento' => $id, 'estado_registro' => $e, 'contenido' => $c]);
        }
        $db->table('departamento_descripcion')->insert(['id' => 9, 'departamento' => 9, 'estado' => 'INACTIVO']);
        $db->table('list_departamentos')->insert(['id' => 9, 'nombre' => 'Inactivo']);
        // Las preguntas cuelgan de departamento_descripcion.id (101 = Amazonas), no del id del listado.
        $db->table('preguntas')->insert(['id' => 1, 'origen_pregunta' => 'departamentos', 'departamento' => 101]);
        $db->table('preguntas')->insert(['id' => 2, 'origen_pregunta' => 'regiones', 'departamento' => 10]);
        $db->table('regiones')->insert(['id' => 10, 'nombre' => 'Andina']);
        $db->table('regiones')->insert(['id' => 11, 'nombre' => 'Caribe']);
        $db->table('regiones')->insert(['id' => 12, 'nombre' => 'Vieja', 'estado' => 'INACTIVO']);
    }

    private function comoRol(string $rol): void
    {
        $this->conEscrituraEnPedigital(fn (Connection $db) => $db->table('users')->where('id', 1)->update(['tipo_usuario' => $rol]));
        $this->actingAs(Usuario::findOrFail(1), 'web');
    }

    public function test_el_resumen_cuenta_pendientes_solo_de_registros_activos(): void
    {
        $this->sembrar($this->exploraEnMemoria());

        $r = ResumenContenido::calcular();

        $this->assertSame(3, $r['departamentos']);
        $this->assertSame(1, $r['incompletos']);
        $this->assertSame(1, $r['sin_descripcion']);
        $this->assertSame(2, $r['sin_preguntas']);
        $this->assertSame(2, $r['regiones']);
        $this->assertSame(1, $r['regiones_sin_preguntas']);
        $this->assertSame(2, $r['preguntas']);
        $this->assertSame(['Boyacá', 'Caldas'], array_column($r['pendientes'], 'nombre'));
        $this->assertSame(['Registro incompleto', 'Sin preguntas'], $r['pendientes'][0]['motivos']);
    }

    public function test_el_resumen_devuelve_null_si_no_se_puede_consultar(): void
    {
        config(['database.connections.explora' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']]);
        DB::purge('explora');

        $this->assertNull(ResumenContenido::calcular());
    }

    public function test_el_administrador_ve_resumen_completo_accesos_y_usuarios(): void
    {
        $this->sembrar($this->exploraEnMemoria());
        $this->comoRol('Administrador');

        $r = $this->get('/admin/administracion')->assertOk();
        $r->assertSee('Qué necesita atención');
        $r->assertSee('departamentos con registro incompleto');
        $r->assertSee('departamentos sin descripción');
        $r->assertSee('Departamentos por revisar');
        $r->assertSee('Boyacá');
        $r->assertSee(route('admin.departamentos.gestionar', ['q' => 'Boyacá']), false);
        $r->assertSee(route('admin.departamentos.gestionar', ['estado' => 'INCOMPLETO']), false);
        $r->assertSee('class="ev-acceso" href="'.route('admin.usuarios.index').'"', false);
        $r->assertSee('id="vistaPublica" hidden', false);
    }

    public function test_el_profesor_ve_la_vista_docente_sin_usuarios_ni_datos_de_registro(): void
    {
        $this->sembrar($this->exploraEnMemoria());
        $this->comoRol('Profesor');

        $r = $this->get('/admin/administracion')->assertOk();
        $r->assertSee('Tu trabajo con las preguntas');
        $r->assertSee('sin preguntas');
        $r->assertDontSee('departamentos con registro incompleto');
        $r->assertDontSee('departamentos sin descripción');
        $r->assertDontSee(route('admin.usuarios.index'), false);
        $r->assertDontSee('Ver incompletos');
    }

    public function test_sin_resumen_el_inicio_avisa_y_conserva_los_accesos(): void
    {
        $this->exploraSinContenido();
        $this->comoRol('Administrador');

        $this->get('/admin/administracion')->assertOk()
            ->assertSee('No se pudo calcular el resumen')
            ->assertSee('Accesos rápidos');
    }

    public function test_el_menu_marca_la_pagina_activa_y_oculta_usuarios_al_profesor(): void
    {
        $this->exploraEnMemoria();
        $this->comoRol('Profesor');

        $r = $this->get('/admin/departamentos/gestionar')->assertOk();
        $r->assertSee('aria-label="Menú del panel"', false);
        $r->assertSee('<li id="principalDepartamento" class="active">', false);
        $r->assertSee('aria-current="page"', false);
        $r->assertDontSee('id="principalUsuarios"', false);
        $r->assertSee('Contenido');
        $r->assertDontSee('Cuentas');
    }

    public function test_el_administrador_ve_usuarios_como_enlace_directo_y_activo(): void
    {
        $this->comoRol('Administrador');

        $r = $this->get('/admin/usuarios')->assertOk();
        $r->assertSee('<li id="principalUsuarios" class="active">', false);
        $r->assertSee('Cuentas');
        $r->assertDontSee('id="principalUsuarioGestionar"', false);
        $r->assertDontSee('treeview-menu', false);
    }

    public function test_la_cabecera_usa_marca_compacta_sin_logo_grande(): void
    {
        $this->comoRol('Administrador');

        $r = $this->get('/admin/usuarios')->assertOk();
        $r->assertSee('class="logo ev-marca"', false);
        $r->assertDontSee('logo-admin.png', false);
        $r->assertDontSee('logo-lg', false);
    }
}
