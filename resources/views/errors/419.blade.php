{{-- Página de error 419 · usa la tarjeta común errors/_tarjeta. --}}
@include('errors._tarjeta', [
    'titulo' => 'La sesión caducó',
    'mensaje' => 'Por seguridad, la página caducó. Vuelva a la página anterior, recárguela e inténtelo de nuevo.',
    'icono' => '#i-clock',
    'volverAtras' => url()->previous(),
])
