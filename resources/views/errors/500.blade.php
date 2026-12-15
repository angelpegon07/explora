{{-- Página de error 500 · usa la tarjeta común errors/_tarjeta. --}}
@include('errors._tarjeta', [
    'titulo' => 'Algo salió mal',
    'mensaje' => 'Ocurrió un error en el servidor. No se perdió nada de lo que ya estaba guardado; inténtelo de nuevo en unos minutos.',
    'icono' => '#i-x-circle',
])
