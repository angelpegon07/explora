<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;
use Tests\Concerns\PedigitalEnMemoria;

/**
 * Base de todas las pruebas de Laravel. Añade la guarda de seguridad de {@see self::setUp()}.
 */
abstract class TestCase extends BaseTestCase
{
    use CreatesApplication;
    use PedigitalEnMemoria;

    /**
     * Guarda de seguridad: la conexión `explora` (base propia, lectura y escritura) debe ser de un servidor local, y la conexión `pedigital` se
     * SUSTITUYE por SQLite en memoria ({@see PedigitalEnMemoria}): la base real de pedigital es de solo lectura y no tiene
     * cuentas de prueba, así que ninguna prueba la toca. (Hasta la Fase 15 también exigía que LEGACY_BASE_URL, el arnés del PHP legado,
     * fuera local; el arnés se retiró y ya no hay pruebas que lo usen.)
     * Si no se cumple, aborta con una excepción antes de ejecutar cualquier prueba.
     */
    protected function setUp(): void
    {
        parent::setUp();

        // Decisión del responsable (2026-12-02): `explora` usa la base real local (hay respaldos *_respaldo_20261202).
        // La conexión por defecto es `pedigital`: aquí se sustituye por SQLite (abajo), así que lo único que puede tocar MySQL es `explora`.
        $cfg = config('database.connections.explora');
        if (! in_array($cfg['host'], ['127.0.0.1', 'localhost', '::1'], true)) {
            throw new RuntimeException("Pruebas abortadas: la conexión 'explora' no es local.");
        }

        // `pedigital` jamás es MySQL en las pruebas: SQLite en memoria con las cuentas de prueba (falla si no lo logra).
        $this->prepararPedigitalEnMemoria();
    }
}
