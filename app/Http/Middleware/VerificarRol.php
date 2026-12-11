<?php

namespace App\Http\Middleware;

use App\Contracts\IdentidadUsuario;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Protege las rutas del panel de administración (`/admin/*`): exige sesión y que el rol de la persona tenga acceso
 * al área indicada.
 *
 * Sustituye a las ~40 comprobaciones `Auth::check()` que el panel original repetía en cada método de sus controladores:
 * ahora basta con colocar la ruta dentro de un grupo con este middleware.
 *
 * Uso en routes/admin.php (alias `rol` en app/Http/Kernel.php):
 *
 *     Route::middleware('rol:panel')->group(...);       // entrar al panel
 *     Route::middleware('rol:contenido')->group(...);   // gestionar departamentos, regiones y preguntas
 *     Route::middleware('rol:usuarios')->group(...);    // consultar la lista de usuarios
 *
 * El rol sale del contrato {@see IdentidadUsuario::rol()} (hoy `pedigital.users.tipo_usuario`), con los valores
 * `root`, `Administrador`, `Profesor` y `Estudiante`. La base pedigital es de SOLO LECTURA: este middleware nunca escribe.
 *
 * Respuestas cuando no se cumple:
 *  - Petición de página (GET navegable): sin sesión, redirección a `/admin/login`; con sesión pero sin permiso, 403.
 *  - Petición AJAX (`fetch`, JSON, o cualquier método distinto de GET): JSON `{success:false, message}` con 401 (sin sesión)
 *    o 403 (sin permiso). Los `fetch` del panel no siempre envían `Accept: application/json`, por eso se trata como AJAX
 *    todo lo que no sea un GET: una redirección HTML rompería su `response.json()`.
 */
class VerificarRol
{
    /**
     * Indica si un rol tiene acceso a un área. Un área desconocida NO da acceso a nadie (un error de escritura en una
     * ruta no debe abrir la puerta). También lo usa el inicio de sesión para rechazar a los roles sin panel.
     *
     * @param  string  $rol  Rol de la persona (p. ej. «Profesor»).
     * @param  string  $area  `panel`, `contenido` o `usuarios`.
     */
    public static function permite(string $rol, string $area): bool
    {
        $rol = trim($rol);

        // Los roles de cada área salen de config/explorador.php (`roles`): panel, contenido (root, Administrador, Profesor) y
        // usuarios (root, Administrador). Profesor entra al panel y gestiona contenido, pero no ve usuarios; Estudiante no entra.
        foreach (config("explorador.roles.$area", []) as $permitido) {
            // Sin distinguir mayúsculas: conviven `root`/`Administrador` con distinta capitalización.
            if (strcasecmp($rol, $permitido) === 0) {
                return true;
            }
        }

        return false;
    }

    /**
     * Deja pasar la petición solo si hay sesión, la cuenta está activa y el rol tiene acceso al área.
     *
     * @param  Request  $request  Petición entrante.
     * @param  Closure(Request): Response  $next  Siguiente capa del pipeline.
     * @param  string  $area  Área a comprobar (por omisión `panel`).
     */
    public function handle(Request $request, Closure $next, string $area = 'panel'): Response
    {
        $usuario = Auth::guard('web')->user();

        // Una cuenta desactivada en pedigital pierde el acceso aunque su sesión siga abierta (se cierra la sesión local;
        // no se escribe nada en pedigital).
        $sesionPerdida = false;
        if ($usuario instanceof IdentidadUsuario && ! $usuario->esActivo()) {
            $sesionPerdida = true;
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $usuario = null;
        }

        if (! $usuario instanceof IdentidadUsuario) {
            return $this->rechazar($request, 401, 'Su sesión ha terminado. Inicie sesión de nuevo.', $sesionPerdida);
        }

        if (! self::permite($usuario->rol(), $area)) {
            return $this->rechazar($request, 403, 'No tiene permisos para acceder a esta sección.');
        }

        return $next($request);
    }

    /**
     * Construye la respuesta de rechazo según el tipo de petición (ver el docblock de la clase).
     *
     * @param  Request  $request  Petición rechazada.
     * @param  int  $estado  401 (sin sesión) o 403 (sin permiso).
     * @param  string  $mensaje  Texto para la persona.
     * @param  bool  $sesionPerdida  true si había una cuenta con sesión y la perdió (desactivada): solo entonces se avisa en el formulario.
     */
    private function rechazar(Request $request, int $estado, string $mensaje, bool $sesionPerdida = false): Response
    {
        if ($request->expectsJson() || $request->ajax() || ! $request->isMethod('GET')) {
            return response()->json(['success' => false, 'message' => $mensaje], $estado, [], JSON_UNESCAPED_UNICODE);
        }

        if ($estado === 401) {
            // Navegación normal sin sesión (p. ej. entrar a /admin por primera vez): basta con mostrar el formulario. El aviso de
            // «sesión terminada» solo se añade si la cuenta tenía sesión y la perdió (ver handle()), no ante un visitante nuevo.
            $redireccion = redirect()->route('admin.login');

            return $sesionPerdida ? $redireccion->with('error', $mensaje) : $redireccion;
        }

        abort($estado, $mensaje);
    }
}
