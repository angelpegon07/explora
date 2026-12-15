<?php

use App\Http\Controllers\Admin\AccesoController;
use App\Http\Controllers\Admin\DepartamentoController;
use App\Http\Controllers\Admin\PanelController;
use App\Http\Controllers\Admin\UsuariosController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Panel de administración (/admin)
|--------------------------------------------------------------------------
|
| Portado del proyecto «explorador». Lo carga el RouteServiceProvider con el grupo `web` (sesión y CSRF), el prefijo de URL
| `admin` y el prefijo de nombre `admin.`: aquí las rutas se escriben SIN ninguno de los dos (`/login` es `/admin/login` y se
| llama `admin.login`). Las vistas llaman a los endpoints AJAX con `route('admin.…')`.
|
| Identidad: las cuentas son las de la plataforma pedigital (solo lectura; guard `web`). La autorización la hace el middleware
| `rol:<área>` (App\Http\Middleware\VerificarRol), que sustituye a las comprobaciones `Auth::check()` repetidas en cada método
| de los controladores:
|   - rol:panel     root, Administrador, Profesor   (entrar al panel)
|   - rol:contenido root, Administrador, Profesor   (departamentos, regiones, preguntas…)
|   - rol:usuarios  root, Administrador             (consulta de cuentas, solo lectura)
|
| Estas URL no chocan con las de routes/web.php: allí los patrones `/{slug}`, `/{pagina}` y el 410 son listas cerradas de
| un solo segmento y `/admin/...` tiene como mínimo dos.
*/

// `/admin` a secas lleva al tablero (y este, si no hay sesión, al formulario de acceso).
Route::redirect('/', '/admin/administracion');

/*
| Acceso. No llevan `rol`: son justamente lo que se ve sin sesión. El POST del formulario tiene su propio limitador
| (`admin-login`, definido en el RouteServiceProvider). Cerrar sesión acepta GET (enlace del menú) y POST.
*/
Route::get('/login', [AccesoController::class, 'formulario'])->name('login');
Route::post('/login', [AccesoController::class, 'iniciar'])->middleware('throttle:admin-login')->name('login.store');
Route::match(['get', 'post'], '/logout', [AccesoController::class, 'cerrar'])->name('logout');

/*
| Todo lo demás exige sesión y rol con acceso al panel. `panel.sin-cache` evita que el navegador guarde estas páginas
| (datos de la persona con sesión). Toda ruta nueva añadida aquí queda protegida por omisión.
*/
Route::middleware(['rol:panel', 'panel.sin-cache'])->group(function () {
    Route::get('/administracion', [PanelController::class, 'administracion'])->name('administracion');

    // ---------------------------------------------------------------- Contenido (departamentos, regiones, preguntas)
    Route::middleware('rol:contenido')->group(function () {
        // Departamentos
        Route::get('/departamentos/gestionar', [DepartamentoController::class, 'Departamentos'])->name('departamentos.gestionar');
        Route::get('/departamentos/list', [DepartamentoController::class, 'list'])->name('departamentos.list');
        Route::post('/departamentos/listaDepartamento', [DepartamentoController::class, 'listaDepartamento'])->name('departametos.listaDepartamentos');
        Route::post('/departamentos/VisualizacionDepartamentos', [DepartamentoController::class, 'visualizacionDepartamento'])->name('departametos.VisualizacionDepartamentos');
        Route::post('/departamentos/guardarDepartamento', [DepartamentoController::class, 'guardarDepartamento'])->name('form.handle');
        Route::post('/departamentos/buscaDepartamento', [DepartamentoController::class, 'busquedaDepartamento'])->name('departamento.buscaDepartamentos');
        Route::post('/departamento/eliminar', [DepartamentoController::class, 'eliminarDepartamento'])->name('departamento.eliminarDepartamento');
        Route::post('/registros', [DepartamentoController::class, 'listadoRegistros'])->name('registros.list');

        // Etnias, festividades, sitios, fauna, flora y personajes de un departamento
        Route::post('/etnias/guardar', [DepartamentoController::class, 'guardarEtnias'])->name('form.guardarEtnias');
        Route::post('/etnias/busq', [DepartamentoController::class, 'busquedaEtnias'])->name('etnias.buscaEtnia');
        Route::post('/etnias/eliminar', [DepartamentoController::class, 'eliminarEtnias'])->name('etnias.eliminarEtnia');
        Route::post('/festividad/guardar', [DepartamentoController::class, 'guardarFestividad'])->name('form.guardarFestividad');
        Route::post('/festividad/buscaFesti', [DepartamentoController::class, 'busquedaFestividad'])->name('festividad.buscaFesti');
        Route::post('/festividad/eliminar', [DepartamentoController::class, 'eliminarFestividad'])->name('festividad.eliminarFestividad');
        Route::post('/sitios/guardar', [DepartamentoController::class, 'guardarSitios'])->name('form.guardarSitio');
        Route::post('/sitios/buscaSitios', [DepartamentoController::class, 'busquedaSitio'])->name('sitios.buscaSitios');
        Route::post('/sitios/eliminar', [DepartamentoController::class, 'eliminarSitio'])->name('sitio.eliminarSitio');
        Route::post('/fauna/guardar', [DepartamentoController::class, 'guardarFauna'])->name('form.guardarFauna');
        Route::post('/fauna/buscaFauna', [DepartamentoController::class, 'busquedaFauna'])->name('fauna.buscaFauna');
        Route::post('/fauna/eliminar', [DepartamentoController::class, 'eliminarFauna'])->name('fauna.eliminarFauna');
        Route::post('/flora/guardar', [DepartamentoController::class, 'guardarFlora'])->name('form.guardarFlora');
        Route::post('/flora/buscaFlora', [DepartamentoController::class, 'busquedaFlora'])->name('flora.buscaFlora');
        Route::post('/flora/eliminar', [DepartamentoController::class, 'eliminarFlora'])->name('flora.eliminarFlora');
        Route::post('/personajes/guardar', [DepartamentoController::class, 'guardarPersonaje'])->name('form.guardarPersonaje');
        Route::post('/personajes/buscaPersonajes', [DepartamentoController::class, 'busquedaPersonaje'])->name('personajes.buscaPersonaje');
        Route::post('/personajes/eliminar', [DepartamentoController::class, 'eliminarPersonaje'])->name('personajes.eliminarPersonaje');

        // Regiones
        Route::get('/regiones/gestionar', [DepartamentoController::class, 'Regiones'])->name('regiones.gestionar');
        Route::post('/departamentos/listaRegiones', [DepartamentoController::class, 'listaRegiones'])->name('departametos.listaRegiones');
        Route::post('/departamentos/guardarRegiones', [DepartamentoController::class, 'guardarRegiones'])->name('form.guardarRegiones');
        Route::post('/departamentos/buscaRegiones', [DepartamentoController::class, 'buscaRegiones'])->name('departamentos.buscaRegiones');
        Route::post('/departamentos/eliminarRegiones', [DepartamentoController::class, 'eliminarRegiones'])->name('departamentos.eliminarRegiones');
        Route::post('/departamentos/buscaDetallesRegiones', [DepartamentoController::class, 'buscaDetallesRegiones'])->name('departamento.buscaDetallesRegiones');

        // Preguntas (de departamentos y de regiones)
        Route::post('/preguntas/guardar', [DepartamentoController::class, 'guardarPreguntas'])->name('form.guardarPregunta');
        Route::post('/preguntas/busq', [DepartamentoController::class, 'busquedaPregunta'])->name('preguntas.buscaPregunta');
        Route::post('/preguntas/eliminar', [DepartamentoController::class, 'eliminarPreguntas'])->name('preguntas.eliminarPregunta');
        Route::post('/departamentos/VisualizacionPreguntasDepartamento', [DepartamentoController::class, 'VisualizacionPreguntas'])->name('departametos.VisualizacionPreguntasDepartamento');
    });

    // ---------------------------------------------------------------- Usuarios (SOLO CONSULTA)
    // Las cuentas viven en pedigital (solo lectura): no hay rutas de alta, edición, borrado ni verificación de usuario.
    Route::middleware('rol:usuarios')->group(function () {
        Route::get('/usuarios', [UsuariosController::class, 'index'])->name('usuarios.index');
        Route::post('/usuarios/lista', [UsuariosController::class, 'lista'])->name('usuarios.listaUsuarios');
    });
});
