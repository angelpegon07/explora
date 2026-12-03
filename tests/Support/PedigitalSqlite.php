<?php

namespace Tests\Support;

use Illuminate\Database\ConnectionInterface;
use Illuminate\Support\Facades\Hash;
use InvalidArgumentException;
use Tests\Concerns\PedigitalEnMemoria;

/**
 * Esquema y cuentas de prueba de la conexión `pedigital` simulada en SQLite.
 *
 * La base real `pedigital` es de solo lectura (usuario MySQL con únicamente SELECT) y no contiene las cuentas de prueba
 * (`usuario1..3`, contraseña «password»). Por eso, en las pruebas, la conexión `pedigital` se sustituye por SQLite:
 *  - PHPUnit: base `:memory:` ({@see PedigitalEnMemoria}).
 *  - Playwright y `comparar-paginas.php`: un archivo temporal ({@see self::RUTA_E2E_RELATIVA}), porque el servidor de pruebas
 *    es otro proceso PHP y no puede compartir memoria con quien siembra.
 *
 * Esta clase concentra el esquema y las cuentas para que ambas vías sean idénticas. Nunca abre MySQL.
 */
final class PedigitalSqlite
{
    /** Contraseña en claro de todas las cuentas de prueba. */
    public const CLAVE_DE_PRUEBA = 'password';

    /**
     * Ruta (relativa a la raíz del repositorio) del archivo SQLite de las pruebas de navegador. Vive en
     * `storage/framework/testing/`, carpeta cuyo `.gitignore` ignora todo salvo a sí mismo. El router de desarrollo exige
     * este nombre de archivo en modo E2E (ver `servidor-desarrollo.php`).
     */
    public const RUTA_E2E_RELATIVA = 'storage/framework/testing/pedigital-e2e.sqlite';

    /**
     * Cuentas sembradas. Los ids 1..3 coinciden con `RespaldaPerfiles::USUARIOS_DE_PRUEBA`.
     * El usuario 1 tiene grado 6 y avatar 1; el 2 y el 3 son otros estudiantes (el 3 con el avatar 3).
     *
     * @var array<int, array<string, mixed>>
     */
    public const CUENTAS = [
        ['id' => 1, 'nombre_usuario' => 'Usuario 1', 'login_usuario' => 'usuario1', 'grado_usuario' => '6', 'avatar_explora' => 1],
        ['id' => 2, 'nombre_usuario' => 'Usuario 2', 'login_usuario' => 'usuario2', 'grado_usuario' => '7', 'avatar_explora' => 2],
        ['id' => 3, 'nombre_usuario' => 'Usuario 3', 'login_usuario' => 'usuario3', 'grado_usuario' => '8', 'avatar_explora' => 3],
    ];

    /**
     * Ruta absoluta del archivo SQLite E2E para una raíz de repositorio dada.
     *
     * @param  string  $raiz  Raíz del repositorio.
     */
    public static function rutaE2E(string $raiz): string
    {
        return rtrim($raiz, '/\\').DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, self::RUTA_E2E_RELATIVA);
    }

    /**
     * Configuración Laravel de una conexión `pedigital` SQLite. Reemplaza POR COMPLETO la de MySQL (sin host ni credenciales).
     *
     * @param  string  $base  `:memory:` o la ruta de un archivo.
     * @return array<string, mixed>
     */
    public static function configuracion(string $base): array
    {
        return [
            'driver' => 'sqlite',
            'database' => $base,
            'prefix' => '',
            'foreign_key_constraints' => false,
        ];
    }

    /**
     * Crea la tabla `users` (solo las columnas que lee Explora, con las erratas del legado como `pasword_usuario`) y
     * siembra las cuentas de prueba. `login_usuario` ignora mayúsculas (NOCASE) como la colación utf8mb4_unicode_ci de MySQL.
     *
     * @param  ConnectionInterface  $db  Conexión SQLite (se comprueba que no sea otra cosa).
     *
     * @throws InvalidArgumentException Si la conexión no es SQLite.
     */
    public static function crearYSembrar(ConnectionInterface $db): void
    {
        if ($db->getDriverName() !== 'sqlite') {
            throw new InvalidArgumentException("Solo se siembra una conexión SQLite; nunca la base real 'pedigital'.");
        }

        $db->statement('CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre_usuario TEXT NOT NULL,
            login_usuario TEXT NOT NULL COLLATE NOCASE,
            pasword_usuario TEXT NOT NULL DEFAULT \'\',
            tipo_usuario TEXT NOT NULL DEFAULT \'Estudiante\',
            email_usuario TEXT NULL,
            remember_token TEXT NULL,
            estado_usuario TEXT NOT NULL DEFAULT \'ACTIVO\',
            grado_usuario TEXT NULL,
            avatar_explora INTEGER NULL
        )');

        $hash = Hash::make(self::CLAVE_DE_PRUEBA);
        foreach (self::CUENTAS as $cuenta) {
            $db->table('users')->insert($cuenta + [
                'pasword_usuario' => $hash,
                'tipo_usuario' => 'Estudiante',
                'email_usuario' => $cuenta['login_usuario'].'@example.test',
                'estado_usuario' => 'ACTIVO',
            ]);
        }
    }
}
