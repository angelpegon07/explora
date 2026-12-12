{{-- Página de error 503 · usa la tarjeta común errors/_tarjeta. --}}
@include('errors._tarjeta', [
    'titulo' => 'Volvemos enseguida',
    'mensaje' => 'Explora está en mantenimiento. Inténtelo de nuevo en unos minutos.',
    'icono' => '#i-settings',
])
