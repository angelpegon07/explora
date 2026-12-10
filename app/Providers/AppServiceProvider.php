<?php

namespace App\Providers;

use App\Contracts\ProveedorIdentidad;
use App\Support\Identidad\PedigitalProveedorIdentidad;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Comandos de artisan que ESCRIBEN en la base (esquema, registro de migraciones o datos de siembra) y que, por tanto,
     * jamás deben correr contra la conexión por defecto (`pedigital`, solo lectura).
     */
    private const COMANDOS_DE_ESCRITURA = ['db:seed', 'db:wipe', 'schema:dump'];

    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Origen de las identidades: hoy pedigital (solo lectura). Para cambiarlo, enlazar aquí otro adaptador.
        $this->app->singleton(ProveedorIdentidad::class, PedigitalProveedorIdentidad::class);

        // Sanctum (no se usan tokens de API) carga por su cuenta la migración `personal_access_tokens`: un `migrate`
        // la crearía en la conexión por defecto, es decir, en pedigital (solo lectura). Se desactiva esa carga automática;
        // si algún día se usan tokens, publicar la migración y fijarle `$connection = 'explora'`.
        Sanctum::ignoreMigrations();
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->protegerPedigitalDeComandosDeEscritura();
    }

    /**
     * Si se ejecuta `migrate*` (o `db:seed`, `db:wipe`, `schema:dump`) SIN `--database`, usa `explora` como conexión por
     * defecto SOLO en ese proceso de consola.
     *
     * Por qué: la conexión por defecto es `pedigital` (solo lectura) y el registro de migraciones (tabla `migrations`) se
     * guarda en la conexión que reciba `migrate`. Sin esta salvaguarda, un `php artisan migrate` olvidadizo intentaría
     * crear `migrations` en pedigital. El comando correcto sigue siendo `php artisan migrate --database=explora`
     * (explícito, y es el que usan README y deploy/desplegar.sh); esto solo evita el accidente. No afecta a las peticiones
     * web ni a las pruebas (no llevan estos comandos en `argv`).
     */
    private function protegerPedigitalDeComandosDeEscritura(): void
    {
        if (! $this->app->runningInConsole()) {
            return;
        }

        $argumentos = $_SERVER['argv'] ?? [];
        $comando = (string) ($argumentos[1] ?? '');
        $escribe = $comando === 'migrate' || str_starts_with($comando, 'migrate:') || in_array($comando, self::COMANDOS_DE_ESCRITURA, true);
        if (! $escribe) {
            return;
        }

        foreach ($argumentos as $argumento) {
            if ($argumento === '--database' || str_starts_with((string) $argumento, '--database=')) {
                return; // El responsable eligió la conexión explícitamente.
            }
        }

        $this->app['config']->set('database.default', 'explora');
    }
}
