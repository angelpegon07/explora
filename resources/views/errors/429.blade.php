{{-- Página de error 429 · usa la tarjeta común errors/_tarjeta. --}}
@include('errors._tarjeta', [
    'titulo' => 'Demasiados intentos',
    'mensaje' => 'Hizo muchas solicitudes seguidas. Espere un momento e inténtelo de nuevo.',
    'icono' => '#i-clock',
])
