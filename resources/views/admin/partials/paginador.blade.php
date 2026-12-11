{{--
    Paginador único del panel admin/docente (sustituye a cinco copias casi idénticas).

    Uso: `$paginador->links('admin.partials.paginador')` o, para las preguntas,
         `$paginador->links('admin.partials.paginador', ['clase' => 'pag2'])`.

    Contrato con el JS de las vistas (no romper): lista `ul.pagination`, enlaces `a.page-link` con href «?page=N»
    (las vistas capturan `.pagination a` y leen `page`); en preguntas la clase extra `pag2` distingue su paginador
    del de la lista principal (`.pag2 a`).
    @param string $clase Clase CSS adicional del <ul> (opcional).
--}}
@if ($paginator->hasPages())
    <ul class="pagination {{ $clase ?? '' }}">
        {{-- Anterior --}}
        <li class="paginate_button page-item previous{{ $paginator->onFirstPage() ? ' disabled' : '' }}">
            @if ($paginator->onFirstPage())
                <a href="#" class="page-link" aria-disabled="true">Anterior</a>
            @else
                <a href="{{ $paginator->previousPageUrl() }}" class="page-link" rel="prev">Anterior</a>
            @endif
        </li>

        {{-- Números y separadores --}}
        @foreach ($elements as $element)
            @if (is_string($element))
                <li class="paginate_button page-item disabled"><span class="page-link">{{ $element }}</span></li>
            @endif

            @if (is_array($element))
                @foreach ($element as $page => $url)
                    @if ($page == $paginator->currentPage())
                        <li class="paginate_button page-item active"><a href="#" class="page-link" aria-current="page">{{ $page }}</a></li>
                    @else
                        <li class="paginate_button page-item"><a href="{{ $url }}" class="page-link">{{ $page }}</a></li>
                    @endif
                @endforeach
            @endif
        @endforeach

        {{-- Siguiente --}}
        <li class="paginate_button page-item next{{ $paginator->hasMorePages() ? '' : ' disabled' }}">
            @if ($paginator->hasMorePages())
                <a href="{{ $paginator->nextPageUrl() }}" class="page-link" rel="next">Siguiente</a>
            @else
                <a href="#" class="page-link" aria-disabled="true">Siguiente</a>
            @endif
        </li>
    </ul>
@endif
