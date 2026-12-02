<?php

namespace Tests\Contract;

use Tests\TestCase;

/**
 * CONTRATO del resumen: lo que `public/js/ev/resumen-departamento.js` lee de GET /api/v1/departamentos/{id}/resumen debe
 * estar siempre en la respuesta, y los datos rápidos deben coincidir con los que la ficha pone en su cabecera.
 */
class ResumenContractTest extends TestCase
{
    /** Cada clave que lee el script del frontend existe en el resumen de los 33 departamentos que lo tienen. */
    public function test_contiene_las_claves_que_lee_el_script(): void
    {
        $js = file_get_contents(base_path('public/js/ev/resumen-departamento.js'));
        // Pares ['Etiqueta', 'clave'] de la lista HECHOS y accesos directos `datos.clave` (el extracto).
        preg_match_all("/\['[^']+', '([a-z]+)', [a-z]+\]/u", $js, $pares);
        preg_match_all('/\bdatos\.([a-z]+)/', $js, $directos);
        $claves = array_values(array_unique([...$pares[1], ...$directos[1]]));
        $this->assertGreaterThanOrEqual(6, count($claves), 'Debe leer los 5 datos rápidos y el extracto');
        $this->assertNotEmpty($claves, 'No se pudo extraer el contrato del script');

        for ($id = 1; $id <= 33; $id++) {
            $r = $this->getJson("/api/v1/departamentos/$id/resumen");
            if ($r->status() === 404) {
                continue;
            }
            foreach ($claves as $clave) {
                $this->assertArrayHasKey($clave, $r->assertOk()->json(), "dep $id: falta «{$clave}»");
            }
        }
    }

    /** Capital, población, clima, temperatura y extensión son los de la ficha (que los pinta con .html(); aquí sin HTML). */
    public function test_los_datos_rapidos_coinciden_con_la_ficha(): void
    {
        foreach ([2, 11, 14] as $id) {
            $ficha = $this->getJson("/api/departamentos/$id/ficha")->assertOk()->json();
            $resumen = $this->getJson("/api/v1/departamentos/$id/resumen")->assertOk()->json();
            $this->assertSame(trim((string) $ficha['nombreDepartamento']['capital']), $resumen['capital'], "capital dep $id");
            $this->assertSame(trim((string) $ficha['nombreDepartamento']['nombre']), $resumen['nombre'], "nombre dep $id");
            foreach (['poblacion', 'clima', 'temperatura', 'extension'] as $k) {
                $this->assertSame(trim(strip_tags((string) $ficha['descripcion'][$k])), (string) $resumen[$k], "$k dep $id");
            }
        }
    }
}
