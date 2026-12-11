<?php

/**
 * Fixtures de las pruebas de navegador (Playwright) de Explora.
 *
 * Uso (desde la raíz del repositorio):
 *
 *     php tests/Browser/fixtures.php sembrar   # respalda el perfil del usuario 1 e inserta filas E2E
 *     php tests/Browser/fixtures.php limpiar   # borra las filas E2E y restaura el perfil del usuario 1
 *     php tests/Browser/fixtures.php contar    # imprime cuántas filas E2E quedan (solo un número)
 *
 * Bases: `explora` (conexión `explora`, variables EXPLORA_DB_*) es la base real LOCAL (decisión del responsable, 2026-12-02): solo se escriben filas
 * «E2E-» de `resultado_juegos` y el perfil del usuario 1, que `limpiar` borra y restaura. `pedigital` es de solo lectura y no
 * tiene las cuentas de prueba, así que se SUSTITUYE por un SQLite temporal (`storage/framework/testing/pedigital-e2e.sqlite`,
 * ignorado por Git) que `sembrar` crea con las cuentas `usuario1..3` (contraseña `password`) y `limpiar` borra. El servidor de
 * pruebas de Playwright lee ese mismo archivo (variables de entorno de playwright.config.js).
 *
 * Seguridad: el proceso FUERZA el driver `sqlite` de `pedigital` en su entorno antes de arrancar Laravel y ABORTA (código 1)
 * si `pedigital` no resulta ser ese archivo SQLite o si `explora` no es local. Nunca toca el MySQL real de `pedigital`, no ejecuta
 * migraciones y nunca imprime credenciales ni datos personales.
 *
 * Por qué se siembra directamente en la base: la API rechaza HTML en los campos de texto, así que la única forma de
 * probar que el frontend ESCAPA contenido hostil que ya esté guardado (XSS almacenado) es insertarlo por fuera.
 *
 * Ambas acciones son idempotentes.
 */

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Tests\Support\PedigitalSqlite;

$raiz = dirname(__DIR__, 2);
require $raiz.'/vendor/autoload.php';
$rutaSqlite = PedigitalSqlite::rutaE2E($raiz);

// 1. Forzar `pedigital` = SQLite temporal en TODAS las vías por las que Laravel lee el entorno (antes de arrancarlo).
//    (`explora` no se fuerza: es la base real local del .env; `verificarBasesDePrueba()` exige que sea local.)
foreach (['PEDIGITAL_DB_DRIVER' => 'sqlite', 'PEDIGITAL_DB_DATABASE' => $rutaSqlite] as $clave => $valor) {
    putenv("$clave=$valor");
    $_ENV[$clave] = $valor;
    $_SERVER[$clave] = $valor;
}

$app = require $raiz.'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

/** Ruta del respaldo del perfil del usuario 1 (fuera del repositorio). */
const RESPALDO = 'explora_e2e_perfiles_usuario1.json';

/**
 * Termina el proceso con un mensaje (sin datos sensibles) y un código de salida.
 *
 * @param  string  $mensaje  Texto para la salida de error.
 * @param  int  $codigo  Código de salida.
 */
function terminar(string $mensaje, int $codigo = 1): never
{
    fwrite(STDERR, $mensaje.PHP_EOL);
    exit($codigo);
}

/**
 * Aborta si las conexiones no son las esperadas: `explora` debe ser un servidor local y `pedigital` el SQLite temporal de las
 * pruebas (nunca MySQL).
 *
 * @param  string  $rutaSqlite  Ruta esperada del archivo SQLite de `pedigital`.
 */
function verificarBasesDePrueba(string $rutaSqlite): void
{
    $explora = config('database.connections.explora');
    if (! in_array((string) ($explora['host'] ?? ''), ['127.0.0.1', 'localhost', '::1'], true)) {
        terminar("ABORTADO: la conexión 'explora' no es local.");
    }

    $ped = config('database.connections.pedigital');
    if (($ped['driver'] ?? null) !== 'sqlite' || ($ped['database'] ?? null) !== $rutaSqlite) {
        terminar("ABORTADO: la conexión 'pedigital' no es el SQLite temporal de las pruebas.");
    }
}

/**
 * Crea (desde cero) el archivo SQLite de `pedigital` con el esquema y las cuentas de prueba.
 *
 * @param  string  $rutaSqlite  Ruta del archivo (ya verificada).
 */
function crearPedigitalSqlite(string $rutaSqlite): void
{
    if (! is_dir(dirname($rutaSqlite))) {
        mkdir(dirname($rutaSqlite), 0775, true);
    }
    // El conector SQLite de Laravel exige que el archivo exista; se parte siempre de uno vacío (idempotencia).
    file_put_contents($rutaSqlite, '');
    DB::purge('pedigital');
    PedigitalSqlite::crearYSembrar(DB::connection('pedigital'));
    DB::purge('pedigital');
}

verificarBasesDePrueba($rutaSqlite);

$ruta = sys_get_temp_dir().DIRECTORY_SEPARATOR.RESPALDO;

/** Condición SQL común que identifica las filas sembradas por estas pruebas. */
$esE2E = fn ($q) => $q->where('jugador', 'like', 'E2E-%')
    ->orWhere('categoria', 'like', 'E2E-%')
    ->orWhere('nombre_juego', 'like', 'E2E-%');

/**
 * Borra las filas E2E de resultado_juegos.
 */
$borrarE2E = function () use ($esE2E): void {
    DB::connection('explora')->table('resultado_juegos')->where($esE2E)->delete();
};

$accion = $argv[1] ?? '';

switch ($accion) {
    case 'sembrar':
        // Respaldo del perfil del usuario 1 (solo si no hay ya uno: así repetir `sembrar` no pisa el original).
        if (! is_file($ruta)) {
            $filas = DB::connection('explora')->table('perfiles_explora')->where('usuario_id', 1)->get()
                ->map(fn ($f) => (array) $f)->all();
            file_put_contents($ruta, json_encode($filas));
        }

        // `pedigital` de las pruebas: SQLite temporal con usuario1..3 (el servidor de Playwright lo lee).
        crearPedigitalSqlite($rutaSqlite);

        // Idempotencia: se parte siempre de cero antes de insertar.
        $borrarE2E();
        DB::connection('explora')->table('resultado_juegos')->insert([
            // (a) Ranking con XSS en el nombre del jugador (invitado: id_usuario 0).
            [
                'nombre_juego' => 'Ahorcado', 'nivel' => 'Principiante', 'categoria' => 'E2E-XSS',
                'jugador' => 'E2E-<img src=x onerror="window.__xss=1">', 'avatar' => '3.png', 'grado' => '5',
                'puntaje' => 999, 'tiempo' => 1, 'id_usuario' => 0, 'fecha' => '01-01-2026 10:00:00',
            ],
            // (b) Historial del usuario 1 con XSS en el nombre del juego.
            [
                'nombre_juego' => 'E2E-<img src=x onerror="window.__xss=2">', 'nivel' => 'Principiante',
                'categoria' => 'E2E-XSS-HIST', 'jugador' => 'E2E-Usuario', 'avatar' => '1.png', 'grado' => '6',
                'puntaje' => 1, 'tiempo' => 1, 'id_usuario' => 1, 'fecha' => '01-01-2026 10:00:00',
            ],
            // (c) Ranking del PORTAL de juegos (tests/Browser/portal-juegos.spec.js): una combinación REAL que la interfaz sí
            // ofrece (Completa la oración · Principiante · Mapa Político de Colombia). Los puntajes (9999 y 9998) quedan
            // por encima de cualquier partida real, así que siempre salen en el Top 5; la segunda fila lleva HTML hostil
            // en el nombre para comprobar que el portal lo muestra como texto.
            [
                'nombre_juego' => 'Completa la oración', 'nivel' => 'Principiante', 'categoria' => 'Mapa Político de Colombia',
                'jugador' => 'E2E-Portal Ana', 'avatar' => '5.png', 'grado' => '7',
                'puntaje' => 9999, 'tiempo' => 75, 'id_usuario' => 0, 'fecha' => '01-01-2026 10:00:00',
            ],
            [
                'nombre_juego' => 'Completa la oración', 'nivel' => 'Principiante', 'categoria' => 'Mapa Político de Colombia',
                'jugador' => 'E2E-<img src=x onerror="window.__xss=3">', 'avatar' => '8.png', 'grado' => '4',
                'puntaje' => 9998, 'tiempo' => 90, 'id_usuario' => 0, 'fecha' => '01-01-2026 10:00:00',
            ],
        ]);
        echo 'Fixtures E2E sembrados.'.PHP_EOL;
        break;

    case 'limpiar':
        $borrarE2E();

        // Restaura el perfil del usuario 1 solo si existe un respaldo (borra lo que haya y reinserta lo respaldado).
        if (is_file($ruta)) {
            $filas = json_decode((string) file_get_contents($ruta), true);
            if (! is_array($filas)) {
                terminar('ABORTADO: el respaldo del perfil está dañado.');
            }
            DB::connection('explora')->transaction(function () use ($filas): void {
                DB::connection('explora')->table('perfiles_explora')->where('usuario_id', 1)->delete();
                foreach ($filas as $fila) {
                    DB::connection('explora')->table('perfiles_explora')->insert($fila);
                }
            });
            unlink($ruta);
        }
        // El SQLite temporal solo contiene cuentas de prueba: se elimina (el servidor ya no debe poder iniciar sesión).
        if (is_file($rutaSqlite)) {
            DB::purge('pedigital');
            unlink($rutaSqlite);
        }
        echo 'Fixtures E2E limpiados.'.PHP_EOL;
        break;

    case 'contar':
        echo DB::connection('explora')->table('resultado_juegos')->where($esE2E)->count().PHP_EOL;
        break;

    default:
        terminar('Uso: php tests/Browser/fixtures.php sembrar|limpiar|contar', 2);
}
