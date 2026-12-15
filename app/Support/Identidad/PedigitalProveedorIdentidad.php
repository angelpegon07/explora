<?php

namespace App\Support\Identidad;

use App\Contracts\ConsultaCuentas;
use App\Contracts\IdentidadUsuario;
use App\Contracts\ProveedorIdentidad;
use App\Models\Pedigital\Usuario;
use App\Support\Listado;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Proveedor de identidad respaldado por la plataforma pednia/ambientes (`pedigital.users`, conexión de solo lectura).
 * Es el ÚNICO lugar fuera del propio modelo que conoce las tablas y columnas de `pedigital`.
 */
final class PedigitalProveedorIdentidad implements ConsultaCuentas, ProveedorIdentidad
{
    /** {@inheritDoc} */
    public function buscarPorLogin(string $login): ?IdentidadUsuario
    {
        return Usuario::where('login_usuario', $login)->first();
    }

    /** {@inheritDoc} */
    public function avatarHeredado(int $id): ?int
    {
        $valor = Usuario::whereKey($id)->value('avatar_explora');

        return $valor === null ? null : (int) $valor;
    }

    /** {@inheritDoc} Solo SELECT sobre `pedigital.users` (estado ACTIVO), sin la columna del hash. */
    public function listarActivas(string $busqueda, int $porPagina, int $pagina, string $orden = 'nombre', string $direccion = 'asc', ?string $rol = null): LengthAwarePaginator
    {
        $consulta = Usuario::query()->where('estado_usuario', 'ACTIVO');

        if ($busqueda !== '') {
            // Los comodines del texto escrito (% y _) se escapan para que se busquen literalmente (ESCAPE '!', portable).
            $patron = Listado::patronLike($busqueda);
            $consulta->where(function ($q) use ($patron) {
                $q->whereRaw('nombre_usuario LIKE ?'.Listado::ESCAPE_LIKE, [$patron])
                    ->orWhereRaw('login_usuario LIKE ?'.Listado::ESCAPE_LIKE, [$patron]);
            });
        }

        if ($rol !== null && $rol !== '') {
            // `root` y `Administrador` conviven con distinta capitalización según la fuente: se compara sin distinguirla.
            $consulta->whereRaw('LOWER(tipo_usuario) = ?', [mb_strtolower($rol)]);
        }

        // Lista blanca: el nombre de columna nunca sale del cliente.
        $columna = ['nombre' => 'nombre_usuario', 'usuario' => 'login_usuario', 'tipo' => 'tipo_usuario'][$orden] ?? 'nombre_usuario';
        $sentido = strtolower($direccion) === 'desc' ? 'desc' : 'asc';

        return $consulta
            ->orderBy($columna, $sentido)
            ->orderBy('id')
            ->paginate($porPagina, ['id', 'nombre_usuario', 'login_usuario', 'tipo_usuario', 'estado_usuario'], 'page', $pagina);
    }
}
