<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Revalida en CADA petición que la cuenta de la sesión siga activa (`estado_usuario` = ACTIVO).
 *
 * Por qué: el estado solo se comprobaba al iniciar sesión. Una cuenta que se deshabilita en pednia/ambientes
 * conservaría su sesión abierta hasta que caducara (120 min, y se renueva con la actividad), así que DAT-01
 * quedaba cerrado únicamente en el login. El usuario se vuelve a leer de `pedigital` en cada petición, por lo que
 * este middleware ve siempre el estado vigente.
 *
 * Si no hay sesión, no hace nada (de eso se encarga `auth`).
 */
class CuentaActiva
{
    /**
     * Cierra la sesión y responde 401 si la cuenta ya no está activa; en otro caso continúa.
     *
     * @param  Request  $request  Petición entrante.
     * @param  Closure  $next  Siguiente capa del pipeline.
     * @param  string  $modo  `sesion` (por defecto) o `invitado`: qué hacer con una sesión de rol de panel (401, o atender como invitado).
     * @return Response 401 JSON si la cuenta está inactiva; si no, la respuesta de la capa siguiente.
     */
    public function handle(Request $request, Closure $next, string $modo = 'sesion'): Response
    {
        $usuario = $request->user('web');

        // El mapa y sus API son solo para estudiantes: una sesión de docente o administrador (abierta en /admin/login, que
        // comparte cookie) NO cuenta como sesión aquí. No se cierra: el panel debe seguir abierto.
        if ($usuario && VerificarRol::permite($usuario->rol(), 'panel')) {
            if ($modo === 'invitado') {
                // Ruta que admite invitados (guardar partida): se atiende como invitado.
                $request->setUserResolver(static fn () => null);

                return $next($request);
            }

            return response()->json(
                ['success' => false, 'mensaje' => 'No hay una sesión iniciada.'],
                401,
                [],
                JSON_UNESCAPED_UNICODE
            );
        }

        if ($usuario && ! $usuario->esActivo()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();

            return response()->json(
                ['success' => false, 'mensaje' => 'La cuenta no está activa.'],
                401,
                [],
                JSON_UNESCAPED_UNICODE
            );
        }

        return $next($request);
    }
}
