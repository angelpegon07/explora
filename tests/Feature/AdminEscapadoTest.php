<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\DepartamentoController;
use App\Models\Pedigital\Usuario;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * Escapado de las listas y tarjetas que el panel arma como HTML en el servidor (DepartamentoController).
 *
 * Seguridad de las pruebas: NUNCA escriben en la base real. Los métodos que arman HTML a partir de una fila se prueban
 * aislados con objetos en memoria; los endpoints que consultan se prueban sustituyendo la conexión `explora` por una
 * SQLite en memoria (se hace DESPUÉS del guard de {@see TestCase::setUp()}, y solo dentro de cada prueba).
 */
class AdminEscapadoTest extends TestCase
{
    /** Carga maliciosa usada como nombre/pregunta en todas las pruebas. */
    private const XSS = '<script>alert(1)</script>';

    /** Lo que debe verse tras `e()`. */
    private const XSS_ESCAPADO = '&lt;script&gt;alert(1)&lt;/script&gt;';

    /** Cambia la conexión `explora` por SQLite en memoria con las tablas mínimas que leen los endpoints probados. */
    private function exploraEnMemoria(): Connection
    {
        config(['database.connections.explora' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => false]]);
        DB::purge('explora');
        $db = DB::connection('explora');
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
            $t->text('contenido')->nullable();
            $t->text('bandera')->nullable();
        });
        $s->create('preguntas', function ($t) {
            $t->integer('id')->primary();
            $t->string('origen_pregunta');
            $t->integer('departamento');
            $t->string('tipo_pregunta');
            $t->text('pregunta');
        });
        $s->create('opciones_multiple', function ($t) {
            $t->integer('id')->primary();
            $t->integer('pregunta');
            $t->text('opcion');
            $t->integer('correcta')->default(0);
        });
        $s->create('opciones_verfal', function ($t) {
            $t->integer('id')->primary();
            $t->integer('pregunta');
            $t->integer('respuesta')->default(1);
        });

        return $db;
    }

    /** Inicia sesión como administrador (el rol se cambia solo en la SQLite en memoria de pedigital). */
    private function comoAdministrador(): void
    {
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['tipo_usuario' => 'Administrador']);
        });
        $this->actingAs(Usuario::findOrFail(1), 'web');
    }

    public function test_la_tarjeta_publica_de_departamento_escapa_nombre_capital_imagen_y_extracto(): void
    {
        $fila = (object) [
            'id' => 7,
            'nombre' => self::XSS,
            'capital' => '<img src=x onerror=alert(2)>',
            'bandera' => null,
            // Contenido de CKEditor: la imagen se extrae; los párrafos se reducen a texto plano.
            'contenido' => '<p><img src="a&quot;onerror=&quot;alert(3)"></p><p>Hola &lt;b&gt;x&lt;/b&gt; <script>alert(4)</script></p>',
        ];

        $html = (new DepartamentoController)->tarjetaDepartamento($fila);

        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringNotContainsString('<img src=x', $html);
        $this->assertStringNotContainsString('<b>', $html);
        $this->assertStringContainsString(self::XSS_ESCAPADO.' - &lt;img src=x onerror=alert(2)&gt;', $html);
        // Las comillas de la URL de la imagen no pueden cerrar el atributo.
        $this->assertStringNotContainsString('onerror="alert(3)"', $html);
    }

    public function test_la_fila_de_region_escapa_nombre_y_departamentos(): void
    {
        $html = (new DepartamentoController)->filaRegion((object) ['id' => 1, 'nombre' => self::XSS, 'ndepartamento' => '<i>Meta</i>, Caquetá']);

        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringNotContainsString('<i>Meta', $html);
        $this->assertStringContainsString(self::XSS_ESCAPADO, $html);
        $this->assertStringContainsString('Caquetá', $html);
    }

    public function test_la_lista_de_departamentos_escapa_nombre_y_capital(): void
    {
        $db = $this->exploraEnMemoria();
        $db->table('list_departamentos')->insert(['id' => 1, 'nombre' => self::XSS, 'capital' => '"><b>x</b>']);
        $db->table('departamento_descripcion')->insert(['id' => 1, 'departamento' => 1]);
        $this->comoAdministrador();

        $r = $this->postJson('/admin/departamentos/listaDepartamento', ['page' => 1]);

        $r->assertOk();
        $filas = $r->json('departamentos');
        $this->assertStringNotContainsString('<script>', $filas);
        $this->assertStringNotContainsString('<b>x</b>', $filas);
        $this->assertStringContainsString(self::XSS_ESCAPADO, $filas);
    }

    public function test_las_tarjetas_de_preguntas_escapan_enunciado_y_opciones(): void
    {
        $db = $this->exploraEnMemoria();
        $db->table('preguntas')->insert([
            ['id' => 1, 'origen_pregunta' => 'departamento', 'departamento' => 5, 'tipo_pregunta' => 'multiple', 'pregunta' => self::XSS],
            ['id' => 2, 'origen_pregunta' => 'departamento', 'departamento' => 5, 'tipo_pregunta' => 'verfal', 'pregunta' => '<img src=x onerror=alert(5)>'],
        ]);
        $db->table('opciones_multiple')->insert(['id' => 1, 'pregunta' => 1, 'opcion' => '<svg onload=alert(6)>', 'correcta' => 1]);
        $db->table('opciones_verfal')->insert(['id' => 1, 'pregunta' => 2, 'respuesta' => 1]);
        $this->comoAdministrador();

        $r = $this->postJson('/admin/departamentos/VisualizacionPreguntasDepartamento', ['id' => 5, 'origen' => 'departamento']);

        $r->assertOk();
        $html = $r->json('preguntas');
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringNotContainsString('<img src=x', $html);
        $this->assertStringNotContainsString('<svg', $html);
        $this->assertStringContainsString(self::XSS_ESCAPADO, $html);
        $this->assertStringContainsString('&lt;svg onload=alert(6)&gt;', $html);
    }

    public function test_el_paginador_unico_conserva_el_contrato_con_el_js(): void
    {
        $db = $this->exploraEnMemoria();
        for ($i = 1; $i <= 6; $i++) {
            $db->table('preguntas')->insert(['id' => $i, 'origen_pregunta' => 'departamento', 'departamento' => 5, 'tipo_pregunta' => 'verfal', 'pregunta' => "P$i"]);
            $db->table('opciones_verfal')->insert(['id' => $i, 'pregunta' => $i, 'respuesta' => 1]);
        }
        $this->comoAdministrador();

        // Preguntas (4 por página): lleva la clase extra `pag2` que el JS usa para distinguirlo.
        $links = $this->postJson('/admin/departamentos/VisualizacionPreguntasDepartamento', ['id' => 5, 'origen' => 'departamento'])->json('links');

        $this->assertStringContainsString('class="pagination pag2"', $links);
        $this->assertStringContainsString('page-link', $links);
        $this->assertStringContainsString('page=2', $links);
        $this->assertStringNotContainsString('example1', $links);
    }
}
