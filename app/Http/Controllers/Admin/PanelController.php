<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Contracts\View\View;

/**
 * Tablero inicial del panel de administración (`/admin/administracion`).
 *
 * El acceso lo controla el middleware `rol:panel` de la ruta; aquí no hace falta comprobar la sesión.
 */
class PanelController extends Controller
{
    /**
     * Muestra el tablero (resumen por departamentos y regiones; sus datos los pide la propia vista por AJAX).
     */
    public function administracion(): View
    {
        return view('admin.dashboard');
    }
}
