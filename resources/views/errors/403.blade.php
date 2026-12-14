{{-- Página de error 403 · usa la tarjeta común errors/_tarjeta. --}}
@include('errors._tarjeta', [
    'titulo' => 'Acceso denegado',
    'mensaje' => trim((string) ($exception->getMessage() ?? '')) ?: 'No tiene permisos para acceder a esta sección.',
    'icono' => '#i-lock',
])
