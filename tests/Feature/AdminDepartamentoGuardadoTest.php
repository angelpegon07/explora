<?php

namespace Tests\Feature;

use App\Models\Pedigital\Usuario;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * Guardado explícito del asistente de departamentos (Fase 5 del rediseño del panel).
 *
 * Servidor: `DepartamentoController::guardarDepartamento` responde 400 sin `form_id`, 422 sin departamento, 500
 * `{success:false}` si el modelo falla (antes decía `success:true`) y devuelve ids enteros. Vista: trae el botón
 * «Guardar», el indicador global y los avisos.
 *
 * Seguridad de las pruebas: ninguna escribe en la base real `explora`. Las que ejecutan el modelo sustituyen la conexión
 * `explora` por una SQLite en memoria ({@see self::conExploraEnMemoria()}) ANTES de hacer la petición; `pedigital` ya es
 * SQLite en memoria por la guarda de {@see TestCase}.
 */
class AdminDepartamentoGuardadoTest extends TestCase
{
    private const RUTA = '/admin/departamentos/guardarDepartamento';

    /** Inicia sesión como Administrador (solo en la SQLite en memoria de pedigital). */
    private function comoAdministrador(): void
    {
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['tipo_usuario' => 'Administrador']);
        });
        $this->actingAs(Usuario::findOrFail(1), 'web');
    }

    /**
     * Apunta la conexión `explora` a una SQLite en memoria (vacía) para que ninguna escritura llegue a la base real.
     *
     * @param  list<string>  $tablas  Tablas de `departamento_*` a crear con las columnas que usa el modelo.
     */
    private function conExploraEnMemoria(array $tablas = []): void
    {
        config(['database.connections.explora' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => false]]);
        DB::purge('explora');

        $esquemas = [
            'departamento_descripcion' => ['departamento', 'poblacion', 'clima', 'temperatura', 'extension', 'contenido', 'geografia', 'actividad_economica', 'bandera', 'escudo', 'estado', 'estado_registro'],
            'departamento_historia' => ['departamento', 'historia'],
            'departamento_referencia' => ['departamento', 'referencia', 'webgrafia'],
        ];
        foreach ($tablas as $tabla) {
            Schema::connection('explora')->create($tabla, function ($t) use ($esquemas, $tabla): void {
                $t->increments('id');
                foreach ($esquemas[$tabla] as $columna) {
                    $t->text($columna)->nullable();
                }
            });
        }
    }

    /**
     * Campos que el navegador envía siempre desde el formulario de la Descripción (el modelo lee cada clave).
     *
     * @return array<string, mixed>
     */
    private function payloadDescripcion(): array
    {
        return [
            'form_id' => 'descripcion', 'idDescripcion' => '', 'departamento' => 7, 'poblacion' => '100', 'clima' => 'frio',
            'temperatura' => '20', 'extension' => '5', 'contenido' => 'c', 'contenidoGeografia' => '', 'contenidoActividadEconomica' => '',
            'contenidoBandera' => '', 'contenidoEscudo' => '',
        ];
    }

    // ------------------------------------------------------------------------------------------ validación de entrada

    public function test_sin_form_id_responde_400_json(): void
    {
        $this->comoAdministrador();

        $this->postJson(self::RUTA, [])
            ->assertStatus(400)
            ->assertJson(['success' => false])
            ->assertJsonStructure(['error']);
    }

    public function test_un_form_id_desconocido_responde_400_json(): void
    {
        $this->comoAdministrador();

        $this->postJson(self::RUTA, ['form_id' => 'no-existe', 'idDepartamento' => 1])
            ->assertStatus(400)
            ->assertJson(['success' => false]);
    }

    public function test_una_seccion_sin_departamento_responde_422_y_no_toca_la_base(): void
    {
        $this->comoAdministrador();
        // Si llegara a ejecutar el modelo, la conexión en memoria (vacía) lo haría fallar con 500 y no con 422.
        $this->conExploraEnMemoria();

        $this->postJson(self::RUTA, ['form_id' => 'historia', 'idDepartamento' => '', 'idHistoria' => '', 'contenidoHistoria' => 'x'])
            ->assertStatus(422)
            ->assertJson(['success' => false]);
    }

    // ------------------------------------------------------------------------------------------ fallo del modelo

    public function test_si_el_modelo_falla_responde_500_con_success_false(): void
    {
        $this->comoAdministrador();
        // Conexión en memoria SIN tablas: el modelo captura la excepción y devuelve un JsonResponse de error.
        $this->conExploraEnMemoria();

        $this->postJson(self::RUTA, ['form_id' => 'historia', 'idDepartamento' => 5, 'idHistoria' => '', 'contenidoHistoria' => 'x'])
            ->assertStatus(500)
            ->assertJson(['success' => false])
            ->assertJsonStructure(['error']);

        $this->postJson(self::RUTA, ['form_id' => 'descripcion', 'idDescripcion' => '', 'departamento' => 1, 'poblacion' => '10'])
            ->assertStatus(500)
            ->assertJson(['success' => false]);
    }

    public function test_referencia_con_fallo_del_modelo_no_marca_completo_ni_dice_exito(): void
    {
        $this->comoAdministrador();
        $this->conExploraEnMemoria();

        $this->postJson(self::RUTA, ['form_id' => 'referencia', 'idDepartamento' => 5, 'idReferencia' => '', 'contenidoReferencia' => 'r'])
            ->assertStatus(500)
            ->assertJson(['success' => false]);
    }

    // ------------------------------------------------------------------------------------------ éxito (SQLite en memoria)

    public function test_descripcion_devuelve_el_id_como_entero(): void
    {
        $this->comoAdministrador();
        $this->conExploraEnMemoria(['departamento_descripcion']);

        $r = $this->postJson(self::RUTA, $this->payloadDescripcion());

        $r->assertOk()->assertJson(['success' => true, 'idDepartamento' => 1, 'idRegistro' => 1]);
        $this->assertIsInt($r->json('idDepartamento'));
        $this->assertSame(1, DB::connection('explora')->table('departamento_descripcion')->count());
    }

    public function test_una_seccion_devuelve_el_id_de_su_fila_y_el_segundo_guardado_actualiza(): void
    {
        $this->comoAdministrador();
        $this->conExploraEnMemoria(['departamento_historia']);

        $primero = $this->postJson(self::RUTA, ['form_id' => 'historia', 'idDepartamento' => 3, 'idHistoria' => '', 'contenidoHistoria' => 'uno']);
        $primero->assertOk()->assertJson(['success' => true, 'idRegistro' => 1]);

        // El navegador reenvía el id de la fila: debe actualizar, no insertar un duplicado.
        $segundo = $this->postJson(self::RUTA, ['form_id' => 'historia', 'idDepartamento' => 3, 'idHistoria' => 1, 'contenidoHistoria' => 'dos']);
        $segundo->assertOk()->assertJson(['success' => true, 'idRegistro' => 1]);

        $this->assertSame(1, DB::connection('explora')->table('departamento_historia')->count());
        $this->assertSame('dos', DB::connection('explora')->table('departamento_historia')->value('historia'));
    }

    public function test_referencia_marca_el_registro_como_completo(): void
    {
        $this->comoAdministrador();
        $this->conExploraEnMemoria(['departamento_descripcion', 'departamento_referencia']);
        $id = DB::connection('explora')->table('departamento_descripcion')->insertGetId(['departamento' => 1, 'estado_registro' => 'INCOMPLETO']);

        $this->postJson(self::RUTA, ['form_id' => 'referencia', 'idDepartamento' => $id, 'idReferencia' => '', 'contenidoReferencia' => 'r', 'contenidoWebgrafia' => 'w'])
            ->assertOk()
            ->assertJson(['success' => true]);

        $this->assertSame('COMPLETO', DB::connection('explora')->table('departamento_descripcion')->where('id', $id)->value('estado_registro'));
    }

    // ------------------------------------------------------------------------------------------ vista

    public function test_la_vista_trae_los_marcadores_del_guardado_explicito(): void
    {
        $this->comoAdministrador();

        $this->get('/admin/departamentos/gestionar')
            ->assertOk()
            ->assertSee('id="indicadorCambios"', false)
            ->assertSee('aria-live="polite"', false)
            ->assertSee('ev-guardar-seccion', false)
            ->assertSee('ev-aviso-seccion--error', false)
            ->assertSee('Cambios sin guardar')
            ->assertSee('Salir sin guardar')
            ->assertSee('Seguir editando')
            ->assertSee('async function guardarFormulario', false);
    }
}
