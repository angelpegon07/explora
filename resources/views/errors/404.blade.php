{{-- Página de error 404 · usa la tarjeta común errors/_tarjeta. --}}
@include('errors._tarjeta', [
    'titulo' => 'Página no encontrada',
    'mensaje' => 'No encontramos lo que busca. Puede que el enlace esté mal escrito o que la página ya no exista.',
    'icono' => '#i-search',
])
