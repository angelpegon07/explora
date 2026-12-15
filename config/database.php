<?php

use Illuminate\Support\Str;

return [

    /*
    |--------------------------------------------------------------------------
    | Default Database Connection Name
    |--------------------------------------------------------------------------
    |
    | Conexión por defecto: `pedigital` (base principal de la plataforma, SOLO LECTURA). Lo propio de Explora usa
    | la conexión con nombre `explora` (lectura y escritura). Ver el bloque `connections` más abajo.
    |
    */

    'default' => env('DB_CONNECTION', 'pedigital'),

    /*
    |--------------------------------------------------------------------------
    | Database Connections
    |--------------------------------------------------------------------------
    |
    | Here are each of the database connections setup for your application.
    | Of course, examples of configuring each database platform that is
    | supported by Laravel is shown below to make development simple.
    |
    |
    | All database work in Laravel is done through the PHP PDO facilities
    | so make sure you have the driver for your particular database of
    | choice installed on your machine before you begin development.
    |
    */

    'connections' => [

        'sqlite' => [
            'driver' => 'sqlite',
            'url' => env('DATABASE_URL'),
            'database' => env('DB_DATABASE', database_path('database.sqlite')),
            'prefix' => '',
            'foreign_key_constraints' => env('DB_FOREIGN_KEYS', true),
        ],

        // BASE PRINCIPAL y conexión POR DEFECTO (`DB_CONNECTION=pedigital`): plataforma pednia/ambientes (BD `pedigital`),
        // identidad de los usuarios. SOLO LECTURA: el usuario de BD debe tener únicamente privilegio SELECT y la aplicación
        // nunca escribe aquí (los modelos usan SoloLectura; nada de migraciones, sesiones, caché ni colas en esta conexión).
        // Hoy solo se usa la tabla `users`; `alumnos` y `profesores` existen en la base pero NO se usan por ahora.
        // `PEDIGITAL_DB_DRIVER` solo lo define el arranque de las pruebas de navegador (playwright.config.js y
        // tests/Browser/fixtures.php), que la sustituyen por un SQLite temporal con cuentas de prueba (ver
        // tests/Support/PedigitalSqlite.php). Sin la variable el driver es SIEMPRE mysql: no cambia nada en dev ni en producción.
        'pedigital' => [
            'driver' => env('PEDIGITAL_DB_DRIVER', 'mysql'),
            'host' => env('PEDIGITAL_DB_HOST', '127.0.0.1'),
            'port' => env('PEDIGITAL_DB_PORT', '3306'),
            'database' => env('PEDIGITAL_DB_DATABASE', 'pedigital'),
            'username' => env('PEDIGITAL_DB_USERNAME', 'forge'),
            'password' => env('PEDIGITAL_DB_PASSWORD', ''),
            'unix_socket' => env('DB_SOCKET', ''),
            'charset' => 'utf8mb4',
            'collation' => 'utf8mb4_unicode_ci',
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => true,
            'engine' => null,
        ],

        // Base PROPIA de Explora (BD `explora`, lectura y escritura): contenido de departamentos y regiones, preguntas del
        // quiz, resultados de juegos, `perfiles_explora` y demás tablas de Explora. Es la conexión de los modelos
        // App\Models\Explora\* (trait UsaConexionExplora), del panel de administración y de las migraciones
        // (`php artisan migrate --database=explora`; el registro `migrations` vive aquí, nunca en pedigital).
        // Antes se llamaba `mysql` y era la conexión por defecto; esa conexión ya no existe (nada de infraestructura la requiere:
        // sesiones y caché usan `file`, la cola `sync`, y los lotes/fallos de cola apuntan a esta conexión, ver config/queue.php).
        // Variables EXPLORA_DB_*; si faltan, se usan los DB_* de siempre para no romper un .env anterior a este cambio.
        // Sin `url`: DATABASE_URL (si existiera) describiría la conexión por defecto, no esta.
        'explora' => [
            'driver' => 'mysql',
            'host' => env('EXPLORA_DB_HOST', env('DB_HOST', '127.0.0.1')),
            'port' => env('EXPLORA_DB_PORT', env('DB_PORT', '3306')),
            'database' => env('EXPLORA_DB_DATABASE', env('DB_DATABASE', 'explora')),
            'username' => env('EXPLORA_DB_USERNAME', env('DB_USERNAME', 'forge')),
            'password' => env('EXPLORA_DB_PASSWORD', env('DB_PASSWORD', '')),
            'unix_socket' => env('DB_SOCKET', ''),
            'charset' => 'utf8mb4',
            'collation' => 'utf8mb4_unicode_ci',
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => true,
            'engine' => null,
            'options' => extension_loaded('pdo_mysql') ? array_filter([
                PDO::MYSQL_ATTR_SSL_CA => env('MYSQL_ATTR_SSL_CA'),
            ]) : [],
        ],

        'pgsql' => [
            'driver' => 'pgsql',
            'url' => env('DATABASE_URL'),
            'host' => env('DB_HOST', '127.0.0.1'),
            'port' => env('DB_PORT', '5432'),
            'database' => env('DB_DATABASE', 'forge'),
            'username' => env('DB_USERNAME', 'forge'),
            'password' => env('DB_PASSWORD', ''),
            'charset' => 'utf8',
            'prefix' => '',
            'prefix_indexes' => true,
            'search_path' => 'public',
            'sslmode' => 'prefer',
        ],

        'sqlsrv' => [
            'driver' => 'sqlsrv',
            'url' => env('DATABASE_URL'),
            'host' => env('DB_HOST', 'localhost'),
            'port' => env('DB_PORT', '1433'),
            'database' => env('DB_DATABASE', 'forge'),
            'username' => env('DB_USERNAME', 'forge'),
            'password' => env('DB_PASSWORD', ''),
            'charset' => 'utf8',
            'prefix' => '',
            'prefix_indexes' => true,
            // 'encrypt' => env('DB_ENCRYPT', 'yes'),
            // 'trust_server_certificate' => env('DB_TRUST_SERVER_CERTIFICATE', 'false'),
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Migration Repository Table
    |--------------------------------------------------------------------------
    |
    | This table keeps track of all the migrations that have already run for
    | your application. Using this information, we can determine which of
    | the migrations on disk haven't actually been run in the database.
    |
    | OJO: esta tabla se crea en la conexión que use `migrate`. Como la conexión por defecto (`pedigital`) es de solo
    | lectura, `migrate` debe correr SIEMPRE con `--database=explora` (AppServiceProvider lo fuerza si se olvida).
    |
    */

    'migrations' => 'migrations',

    /*
    |--------------------------------------------------------------------------
    | Redis Databases
    |--------------------------------------------------------------------------
    |
    | Redis is an open source, fast, and advanced key-value store that also
    | provides a richer body of commands than a typical key-value system
    | such as APC or Memcached. Laravel makes it easy to dig right in.
    |
    */

    'redis' => [

        'client' => env('REDIS_CLIENT', 'phpredis'),

        'options' => [
            'cluster' => env('REDIS_CLUSTER', 'redis'),
            'prefix' => env('REDIS_PREFIX', Str::slug(env('APP_NAME', 'laravel'), '_').'_database_'),
        ],

        'default' => [
            'url' => env('REDIS_URL'),
            'host' => env('REDIS_HOST', '127.0.0.1'),
            'username' => env('REDIS_USERNAME'),
            'password' => env('REDIS_PASSWORD'),
            'port' => env('REDIS_PORT', '6379'),
            'database' => env('REDIS_DB', '0'),
        ],

        'cache' => [
            'url' => env('REDIS_URL'),
            'host' => env('REDIS_HOST', '127.0.0.1'),
            'username' => env('REDIS_USERNAME'),
            'password' => env('REDIS_PASSWORD'),
            'port' => env('REDIS_PORT', '6379'),
            'database' => env('REDIS_CACHE_DB', '1'),
        ],

    ],

];
