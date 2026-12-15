<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\ResumenContenido;
use Illuminate\Contracts\View\View;

/**
 * Inicio del panel de administración (`/admin/administracion`).
 *
 * El acceso lo controla el middleware `rol:panel` de la ruta; aquí no hace falta comprobar la sesión.
 */
class PanelController extends Controller
{
    /**
     * Muestra el Inicio: resumen de tareas pendientes, accesos rápidos según el rol y, como vista secundaria,
     * las tarjetas públicas de departamentos y regiones (sus datos los pide la propia vista por AJAX).
     */
    public function administracion(): View
    {
        $rol = strtolower(trim((string) (auth()->user()?->rol() ?? '')));

        return view('admin.dashboard', [
            'resumen' => ResumenContenido::calcular(),
            'puedeGestionarUsuarios' => in_array($rol, ['root', 'administrador'], true),
            'esDocente' => $rol === 'profesor',
        ]);
    }
}
