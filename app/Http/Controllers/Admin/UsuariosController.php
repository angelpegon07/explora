<?php

namespace App\Http\Controllers\Admin;

use App\Contracts\ConsultaCuentas;
use App\Contracts\IdentidadUsuario;
use App\Contracts\ProveedorIdentidad;
use App\Http\Controllers\Controller;
use App\Support\Listado;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pantalla «Usuarios» del panel: SOLO CONSULTA.
 *
 * Las cuentas pertenecen a la plataforma pedigital, a la que Explora solo accede en lectura. El panel original permitía
 * crear, editar y eliminar usuarios; esas operaciones NO se portaron (y la verificación de nombre de usuario libre,
 * que solo servía al alta). Aquí únicamente se lista, con búsqueda y paginación.
 *
 * Acceso: middleware `rol:usuarios` (root y Administrador). Las filas se arman con las columnas mínimas (nunca el hash
 * de la contraseña ni el correo) y todo texto se escapa con `e()`.
 */
class UsuariosController extends Controller
{
    /**
     * Muestra la pantalla con la tabla vacía; la tabla se llena por AJAX con {@see self::lista()}.
     */
    public function index(): View
    {
        return view('admin.usuarios.index');
    }

    /** Roles que se pueden pedir en el filtro «Tipo de usuario» (en minúsculas; se compara sin distinguir mayúsculas). */
    public const ROLES_FILTRO = ['root', 'administrador', 'profesor', 'estudiante'];

    /** Claves de orden aceptadas: nombre, usuario (login) y tipo de usuario. */
    public const ORDENES = ['nombre', 'usuario', 'tipo'];

    /**
     * Devuelve una página del listado de cuentas activas en forma de HTML de filas y de enlaces de paginación.
     *
     * Entrada (JSON o formulario): `page` (entero, por omisión 1), `search` (texto opcional que se busca en el nombre y en
     * el usuario), `sort` (`nombre`, `usuario` o `tipo`), `dir` (`asc`/`desc`) y `rol` (uno de {@see self::ROLES_FILTRO}).
     * Lo que no esté en la lista blanca se ignora (orden por nombre, sin filtro).
     *
     * @param  Request  $request  Petición AJAX del panel.
     * @param  ProveedorIdentidad  $identidades  Origen de las cuentas (pedigital, solo lectura); debe saber listar ({@see ConsultaCuentas}).
     * @return JsonResponse Contrato común de los listados ({@see Listado::respuesta()}): `{usuarios: '<tr>…', links, total, desde, hasta, …}`.
     */
    public function lista(Request $request, ProveedorIdentidad $identidades): JsonResponse
    {
        $pagina = Listado::pagina($request->input('page', 1));
        $busqueda = Listado::busqueda($request->input('search'));
        $orden = Listado::orden($request->input('sort'), self::ORDENES, 'nombre');
        $direccion = Listado::direccion($request->input('dir'));
        $rol = Listado::filtro(is_string($request->input('rol')) ? mb_strtolower($request->input('rol')) : null, self::ROLES_FILTRO);

        // El contrato ProveedorIdentidad solo busca UNA cuenta; el listado es un contrato aparte (ConsultaCuentas).
        abort_unless($identidades instanceof ConsultaCuentas, 501, 'El proveedor de identidad no permite listar cuentas.');

        $cuentas = $identidades->listarActivas($busqueda, (int) config('explorador.usuarios_por_pagina', 10), $pagina, $orden, $direccion, $rol);

        $filas = '';
        /** @var IdentidadUsuario $cuenta */
        foreach ($cuentas as $cuenta) {
            // El rol va en una insignia (.ev-rol) cuyo matiz sale de la clase ev-rol--{rol}; el texto es el mismo de siempre.
            // El sufijo se limita a letras minúsculas para que un rol inesperado nunca inyecte atributos.
            $rol = $cuenta->rol();
            $sufijoRol = preg_replace('/[^a-z]/', '', strtolower($rol));
            $filas .= '<tr>'
                .'<td>'.e($cuenta->nombreCompleto()).'</td>'
                .'<td>'.e($cuenta->login()).'</td>'
                .'<td><span class="ev-rol ev-rol--'.$sufijoRol.'">'.e($rol).'</span></td>'
                .'</tr>';
        }

        if ($filas === '') {
            // Estado vacío: lo estiliza .ev-vacio en piel-admin.css (el texto es el que esperan las pruebas).
            $filas = '<tr><td colspan="3" class="text-center text-fade ev-vacio">No hay usuarios que coincidan.</td></tr>';
        }

        return response()->json(Listado::respuesta($cuentas, 'usuarios', $filas, $orden, $direccion));
    }
}
