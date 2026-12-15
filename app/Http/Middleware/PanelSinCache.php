<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Evita que las pantallas del panel (`/admin/*`) se guarden en cachés del navegador o de un proxy.
 *
 * Por qué: muestran datos de la persona con sesión (nombre, rol, listas de cuentas). Sin esta cabecera, el botón «atrás»
 * tras cerrar sesión podría enseñar la página anterior desde la caché del navegador.
 */
class PanelSinCache
{
    /**
     * Añade `Cache-Control: no-store, private` a la respuesta (sin pisar uno ya puesto por el controlador).
     *
     * @param  Request  $request  Petición entrante.
     * @param  Closure(Request): Response  $next  Siguiente capa del pipeline.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $respuesta = $next($request);

        if (! $respuesta->headers->has('Cache-Control') || $respuesta->headers->get('Cache-Control') === 'no-cache, private') {
            // `set` en vez de `add`: Laravel pone «no-cache, private» por omisión a las respuestas con sesión.
            $respuesta->headers->set('Cache-Control', 'no-store, private');
        }

        return $respuesta;
    }
}
