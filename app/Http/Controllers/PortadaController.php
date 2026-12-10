<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

/**
 * Portada del sitio unificado (`GET /`): dos tarjetas, «Explora» (mapa en `/explora`) y «Explorador» (panel en `/admin`).
 *
 * No necesita datos ni sesión: la vista `portada` es estática. El mapa general que antes vivía en `/` lo sirve ahora
 * `InicioController` en `/explora` (ver `routes/web.php`).
 */
class PortadaController extends Controller
{
    /**
     * Muestra la portada con las dos tarjetas.
     *
     * @return View La vista `portada`.
     */
    public function __invoke(): View
    {
        return view('portada');
    }
}
