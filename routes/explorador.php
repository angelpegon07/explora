<?php

use App\Http\Controllers\Explorador\ExploradorController;
use App\Http\Middleware\EncryptCookies;
use App\Http\Middleware\VerifyCsrfToken;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

/*
|--------------------------------------------------------------------------
| Explorador de Colombia para estudiantes (/Explorar) — público
|--------------------------------------------------------------------------
|
| Portado del proyecto «explorador». Lo usan los estudiantes SIN cuenta: son consultas de solo lectura sobre el contenido
| ya publicado (la base `explora`), por lo que van fuera del panel y SIN sesión de usuario.
|
| Igual que las páginas públicas de routes/web.php, se quitan del grupo `web` la sesión, las cookies y el CSRF
| (`withoutMiddleware`): cada visita anónima no crea un archivo de sesión ni emite `Set-Cookie` (ningún proxy/CDN quedaría
| impedido de cachear) y `POST /Explorar/comprobar` —que solo califica respuestas y no guarda nada— no necesita token CSRF.
| Esta lista es la MISMA de `$sinSesion` de routes/web.php (y del grupo `web` de app/Http/Kernel.php); se repite aquí
| porque esa variable es local de aquel archivo. El avance del estudiante se guarda en su navegador (localStorage).
|
| Las URL `/Explorar…` no chocan con los patrones de routes/web.php (listas cerradas de un solo segmento en minúsculas).
*/
$sinSesion = [
    EncryptCookies::class,
    AddQueuedCookiesToResponse::class,
    StartSession::class,
    ShareErrorsFromSession::class,
    VerifyCsrfToken::class,
];

Route::withoutMiddleware($sinSesion)->group(static function (): void {
    Route::get('/Explorar', [ExploradorController::class, 'mapa'])->name('explorador.mapa');
    Route::get('/Explorar/{departamento}/{categoria}', [ExploradorController::class, 'listado'])
        ->whereNumber('departamento')
        ->whereAlpha('categoria')
        ->name('explorador.listado');
    Route::get('/Explorar/ficha/{categoria}/{id}', [ExploradorController::class, 'ficha'])
        ->whereAlpha('categoria')
        ->whereNumber('id')
        ->name('explorador.ficha');

    // El reto: las preguntas salen sin la respuesta y el servidor califica.
    Route::get('/Explorar/reto/{departamento}', [ExploradorController::class, 'reto'])
        ->whereNumber('departamento')
        ->name('explorador.reto');
    Route::post('/Explorar/comprobar', [ExploradorController::class, 'comprobar'])
        ->name('explorador.comprobar');
});
