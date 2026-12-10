<?php

namespace App\Support;

use App\Contracts\IdentidadUsuario;
use App\Http\Controllers\Api\SesionController;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Verificación de credenciales y límite de fallos por cuenta del inicio de sesión del PANEL (`/admin/login`).
 *
 * Reproduce, sin modificarlo, el comportamiento de {@see SesionController} (API de sesión de los juegos), para que
 * ambos accesos se defiendan igual (SEC-04):
 *  - Siempre se ejecuta una comparación bcrypt, con un hash señuelo si la cuenta no existe, para que el tiempo de
 *    respuesta no delate qué usuarios existen (ataque de temporización).
 *  - Los fallos se cuentan POR CUENTA (no solo por IP) en una ventana de 15 minutos. La clave del contador es la MISMA
 *    que usa la API (`login-cuenta:{id}`): los intentos fallidos hechos desde el panel y desde la API se suman, de modo
 *    que no se puede repartir un ataque entre las dos puertas de entrada.
 *
 * Se duplica en vez de extraerse de {@see SesionController} a propósito: así no se toca el código ni las pruebas de la API.
 * Si algún día se unifican, este es el lugar donde debería quedar la lógica compartida.
 */
final class VerificadorCredenciales
{
    /**
     * Hash bcrypt de una cadena aleatoria sin valor secreto (el mismo de SesionController). Se compara contra la
     * clave escrita cuando el usuario NO existe.
     */
    private const HASH_SENUELO = '$2y$10$Sh9zNY3tg/o6cHOGG9LIBu8n.pIhcoeJeSNiebUTPgQQnv2lsOCjm';

    /** Fallos permitidos por cuenta dentro de {@see self::VENTANA_CUENTA} (igual que la API). */
    private const MAX_FALLOS_CUENTA = 20;

    /** Segundos que se recuerdan los fallos de una cuenta (15 minutos). */
    private const VENTANA_CUENTA = 900;

    /**
     * Clave del contador de fallos de una cuenta: su id, o el nombre normalizado si no existe (así tampoco se delata
     * qué cuentas existen por la forma de la clave).
     *
     * @param  IdentidadUsuario|null  $usuario  Cuenta encontrada, o null.
     * @param  string  $login  Usuario tal como lo escribió la persona.
     */
    public static function claveCuenta(?IdentidadUsuario $usuario, string $login): string
    {
        return 'login-cuenta:'.($usuario?->getAuthIdentifier() ?? 'x:'.NormalizaLogin::clave($login));
    }

    /**
     * Indica si la cuenta ya acumuló demasiados fallos y no debe aceptarse ni una prueba más de clave.
     *
     * @param  string  $clave  Resultado de {@see self::claveCuenta()}.
     */
    public static function bloqueada(string $clave): bool
    {
        return RateLimiter::tooManyAttempts($clave, self::MAX_FALLOS_CUENTA);
    }

    /**
     * Segundos que faltan para que se libere una cuenta bloqueada (para la cabecera `Retry-After`).
     *
     * @param  string  $clave  Resultado de {@see self::claveCuenta()}.
     */
    public static function segundosParaLiberar(string $clave): int
    {
        return RateLimiter::availableIn($clave);
    }

    /**
     * Anota un intento fallido contra la cuenta.
     *
     * @param  string  $clave  Resultado de {@see self::claveCuenta()}.
     */
    public static function registrarFallo(string $clave): void
    {
        RateLimiter::hit($clave, self::VENTANA_CUENTA);
    }

    /**
     * Reinicia el contador de la cuenta (tras un inicio de sesión correcto).
     *
     * @param  string  $clave  Resultado de {@see self::claveCuenta()}.
     */
    public static function limpiar(string $clave): void
    {
        RateLimiter::clear($clave);
    }

    /**
     * Comprueba la clave y el estado de la cuenta SIN delatar cuál de las dos cosas falló.
     *
     * Si el hash almacenado no es bcrypt, Laravel lanza una excepción: se trata como fallo de credenciales y no como
     * un error 500. Una cuenta sin hash nunca es utilizable (no se compara contra el señuelo para aceptarla).
     *
     * @param  IdentidadUsuario|null  $usuario  Cuenta encontrada por login, o null si no existe.
     * @param  string  $clave  Contraseña escrita por la persona.
     */
    public static function validas(?IdentidadUsuario $usuario, string $clave): bool
    {
        $hash = $usuario?->getAuthPassword();
        $utilizable = is_string($hash) && $hash !== '';

        try {
            $claveCorrecta = Hash::check($clave, $utilizable ? $hash : self::HASH_SENUELO);
        } catch (\RuntimeException) {
            return false;
        }

        return $utilizable && $claveCorrecta && $usuario->esActivo();
    }
}
