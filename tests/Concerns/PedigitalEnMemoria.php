<?php

namespace Tests\Concerns;

use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\PedigitalSqlite;

/**
 * Sustituye, SOLO durante las pruebas, la conexión `pedigital` por una base SQLite en memoria con el esquema mínimo
 * de `pedigital.users` y unas cuentas de prueba.
 *
 * Por qué existe: la base real `pedigital` es de solo lectura (usuario MySQL con únicamente SELECT) y no contiene
 * las cuentas de prueba (`usuario1`, `usuario2`, `usuario3`, contraseña «password») que necesitan las pruebas de
 * inicio de sesión y de perfil. Escribir cuentas de prueba allí está prohibido, así que se simula la base del legado
 * en memoria: desaparece al terminar cada prueba y no puede alcanzar ningún servidor MySQL.
 *
 * Seguridad:
 *  - {@see self::prepararPedigitalEnMemoria()} reemplaza la configuración de la conexión por completo (no conserva
 *    host, usuario ni contraseña de MySQL) y comprueba que el resultado sea `sqlite` en `:memory:`.
 *  - Tras sembrar, la conexión queda en modo solo lectura (`PRAGMA query_only`), igual que en producción: el modelo
 *    `Usuario` y la API no pueden escribir. Las pruebas que necesitan preparar escenarios usan
 *    {@see self::conEscrituraEnPedigital()}, que levanta el modo escritura solo durante el callback.
 */
trait PedigitalEnMemoria
{
    /** Contraseña en claro de todas las cuentas de prueba (definida en {@see PedigitalSqlite}). */
    protected const CLAVE_DE_PRUEBA = PedigitalSqlite::CLAVE_DE_PRUEBA;

    /** Cuentas sembradas (ids 1..3; definidas en {@see PedigitalSqlite}). */
    protected const CUENTAS_DE_PRUEBA = PedigitalSqlite::CUENTAS;

    /**
     * Reconfigura la conexión `pedigital` a SQLite en memoria, crea `users` y siembra las cuentas de prueba.
     *
     * @throws RuntimeException Si, tras reconfigurar, la conexión no es SQLite en memoria (no se debe seguir).
     */
    protected function prepararPedigitalEnMemoria(): void
    {
        // Se descarta cualquier conexión MySQL ya abierta y se sustituye TODA la configuración.
        DB::purge('pedigital');
        config(['database.connections.pedigital' => PedigitalSqlite::configuracion(':memory:')]);

        $cfg = config('database.connections.pedigital');
        if (($cfg['driver'] ?? null) !== 'sqlite' || ($cfg['database'] ?? null) !== ':memory:') {
            throw new RuntimeException("Pruebas abortadas: la conexión 'pedigital' debe ser SQLite en memoria.");
        }

        $db = DB::connection('pedigital');
        // Esquema y cuentas compartidos con las pruebas de navegador (ver PedigitalSqlite).
        PedigitalSqlite::crearYSembrar($db);

        // Como el usuario MySQL real (solo SELECT): a partir de aquí cualquier escritura lanza QueryException.
        $db->statement('PRAGMA query_only = ON');
    }

    /**
     * Ejecuta $fn con la conexión `pedigital` en modo escritura, SOLO para preparar escenarios de prueba (p. ej. dejar
     * una cuenta inactiva). Al terminar, aunque $fn falle, la conexión vuelve a ser de solo lectura.
     *
     * @param  callable(Connection): void  $fn  Recibe la conexión SQLite en memoria.
     */
    protected function conEscrituraEnPedigital(callable $fn): void
    {
        $db = DB::connection('pedigital');
        if ($db->getDriverName() !== 'sqlite') {
            throw new RuntimeException("Pruebas abortadas: nunca se escribe en una conexión 'pedigital' que no sea SQLite.");
        }

        $db->statement('PRAGMA query_only = OFF');
        try {
            $fn($db);
        } finally {
            $db->statement('PRAGMA query_only = ON');
        }
    }
}
