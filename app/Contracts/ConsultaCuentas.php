<?php

namespace App\Contracts;

use App\Support\Identidad\PedigitalProveedorIdentidad;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Consulta de LISTADO de cuentas (solo lectura) para la pantalla «Usuarios» del panel de administración (`/admin/usuarios`).
 *
 * Es un contrato aparte de {@see ProveedorIdentidad} a propósito: ese solo sabe buscar UNA cuenta, y ampliarlo obligaría a
 * todo el que lo implemente (incluidas las pruebas) a saber listar. Igual que aquel, lo implementa el adaptador de pedigital
 * ({@see PedigitalProveedorIdentidad}), único lugar que conoce las columnas de la base.
 *
 * Explora no crea ni modifica cuentas: aquí no hay (ni habrá) métodos de escritura.
 */
interface ConsultaCuentas
{
    /**
     * Lista paginada de cuentas ACTIVAS, ordenada por nombre. Solo se leen las columnas necesarias para mostrar (nunca el
     * hash de la contraseña ni el correo).
     *
     * @param  string  $busqueda  Texto a buscar en el nombre y en el usuario (vacío = sin filtro). Los comodines `%` y `_`
     *                            se tratan como texto literal.
     * @param  int  $porPagina  Filas por página.
     * @param  int  $pagina  Número de página (desde 1).
     * @return LengthAwarePaginator<int, IdentidadUsuario>
     */
    public function listarActivas(string $busqueda, int $porPagina, int $pagina): LengthAwarePaginator;
}
