<?php

namespace App\Http\Controllers\Admin;

use App\Contracts\IdentidadUsuario;
use App\Contracts\ProveedorIdentidad;
use App\Http\Controllers\Controller;
use App\Http\Middleware\VerificarRol;
use App\Support\VerificadorCredenciales;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

/**
 * Entrada y salida del panel de administración (`/admin/login` y `/admin/logout`).
 *
 * Las cuentas NO son del panel: son las de la plataforma pedigital (conexión de solo lectura) y se autentican con el
 * guard `web` de siempre, así que la sesión es la misma cookie que usa el resto del sitio (/perfil, los juegos). Por
 * eso cerrar sesión aquí también la cierra en el resto de Explora.
 *
 * La verificación de credenciales y el límite de fallos por cuenta salen de {@see VerificadorCredenciales}, copia fiel
 * de la defensa de la API de sesión (SEC-04): mensaje único para cualquier fallo, comparación bcrypt siempre ejecutada y
 * máximo de fallos por cuenta además del límite por usuario+IP de la ruta (limitador `admin-login`).
 */
class AccesoController extends Controller
{
    /** Mensaje único para cualquier fallo de credenciales: no revela si el usuario existe. */
    private const MENSAJE_FALLO = 'Usuario o contraseña incorrectos.';

    /**
     * Muestra el formulario de acceso. Quien ya tiene sesión con acceso al panel pasa directo al tablero.
     *
     * @param  Request  $request  Petición (la sesión la inicia el grupo `web`).
     */
    public function formulario(Request $request): Response|RedirectResponse
    {
        $usuario = Auth::guard('web')->user();

        if ($usuario instanceof IdentidadUsuario && $usuario->esActivo() && VerificarRol::permite($usuario->rol(), 'panel')) {
            return redirect()->route('admin.administracion');
        }

        return response()->view('admin.login');
    }

    /**
     * Inicia sesión. Flujo: valida el formulario; busca la cuenta; comprueba el bloqueo por cuenta ANTES de comparar
     * claves; verifica clave y estado; exige un rol con acceso al panel; abre la sesión y REGENERA su identificador
     * (previene la fijación de sesión).
     *
     * Un Estudiante con credenciales correctas recibe un mensaje claro de «sin acceso» y no se le abre sesión.
     *
     * @param  Request  $request  Formulario con `usuario` y `contrasena`.
     * @param  ProveedorIdentidad  $identidades  Origen de las cuentas (pedigital, solo lectura).
     */
    public function iniciar(Request $request, ProveedorIdentidad $identidades): RedirectResponse
    {
        $datos = $request->validate([
            // Sin caracteres de 4 bytes (emoji): la conexión a `pedigital` es utf8mb3 y provocaría un error de base (SQLSTATE 3988).
            'usuario' => ['required', 'string', 'max:45', 'regex:/^[^\\x{10000}-\\x{10FFFF}]*$/u'],
            'contrasena' => ['required', 'string', 'max:200'],
        ], [
            'usuario.required' => 'Escriba su usuario.',
            'usuario.max' => 'El usuario es demasiado largo.',
            'usuario.regex' => 'El usuario contiene caracteres no permitidos.',
            'contrasena.required' => 'Escriba su contraseña.',
            'contrasena.max' => 'La contraseña es demasiado larga.',
        ]);

        $usuario = $identidades->buscarPorLogin($datos['usuario']);
        $claveCuenta = VerificadorCredenciales::claveCuenta($usuario, $datos['usuario']);

        // Se consulta ANTES de comparar claves: una cuenta bloqueada no permite seguir probando contraseñas.
        if (VerificadorCredenciales::bloqueada($claveCuenta)) {
            return $this->volverConError($request, 'Demasiados intentos. Espere un momento e inténtelo de nuevo.')
                ->header('Retry-After', (string) VerificadorCredenciales::segundosParaLiberar($claveCuenta));
        }

        if (! VerificadorCredenciales::validas($usuario, $datos['contrasena'])) {
            VerificadorCredenciales::registrarFallo($claveCuenta);

            return $this->volverConError($request, self::MENSAJE_FALLO);
        }

        VerificadorCredenciales::limpiar($claveCuenta);

        // Credenciales correctas, pero el rol no entra al panel (p. ej. Estudiante): se dice claramente y NO se abre sesión.
        if (! VerificarRol::permite($usuario->rol(), 'panel')) {
            return $this->volverConError($request, 'Su cuenta no tiene acceso al panel de administración. Es solo para docentes y administradores.');
        }

        Auth::guard('web')->login($usuario);
        $request->session()->regenerate();

        return redirect()->route('admin.administracion');
    }

    /**
     * Cierra la sesión: olvida a la persona, invalida la sesión del servidor y renueva el token CSRF. No escribe en
     * pedigital (el modelo no usa «recordarme»; ver Usuario::getRememberToken()). Acepta GET (enlace del menú) y POST.
     *
     * @param  Request  $request  Petición actual.
     */
    public function cerrar(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('admin.login')->with('success', 'Sesión cerrada correctamente.');
    }

    /**
     * Vuelve al formulario con un mensaje de error y conserva solo el usuario escrito (nunca la contraseña).
     *
     * @param  Request  $request  Petición del formulario.
     * @param  string  $mensaje  Texto para la persona.
     */
    private function volverConError(Request $request, string $mensaje): RedirectResponse
    {
        return redirect()->route('admin.login')
            ->withInput($request->only('usuario'))
            ->with('error', $mensaje);
    }
}
