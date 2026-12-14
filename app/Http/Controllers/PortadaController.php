<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;

/**
 * Portada del sitio unificado (`GET /`): dos opciones, «Explora» (mapa en `/explora`) y «Administrador» (panel en `/admin`).
 *
 * Tiene cinco escenas con los mismos enlaces y en cada carga se muestra una al azar. `/?escena=<nombre>` (por ejemplo
 * `/?escena=isla`) fija una para pruebas y demostraciones; cualquier otro valor se ignora.
 *
 * No necesita datos ni sesión. El mapa general que antes vivía en `/` lo sirve ahora `InicioController` en `/explora`
 * (ver `routes/web.php`).
 */
class PortadaController extends Controller
{
    /**
     * Escenas disponibles; cada una es el parcial `partials/portada-<escena>`.
     */
    public const ESCENAS = ['minimalista', 'isla', 'desierto', 'llanos', 'amazonia'];

    /**
     * Muestra la portada con una de las escenas.
     *
     * @return View La vista `portada`.
     */
    public function __invoke(Request $request): View
    {
        $escena = $request->query('escena');
        if (! in_array($escena, self::ESCENAS, true)) {
            $escena = self::ESCENAS[array_rand(self::ESCENAS)];
        }

        return view('portada', ['escena' => $escena]);
    }
}
