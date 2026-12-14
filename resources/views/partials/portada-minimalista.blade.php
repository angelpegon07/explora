{{--
    Escena «minimalista» de la portada: paisaje colombiano vivo, el mapa flotando sobre el camino y las dos opciones en
    letreros de madera clavados en el prado. Las demás escenas: `partials/portada-isla` y
    `partials/portada-region` (desierto, llanos y Amazonía).
--}}
        @include('partials.portada-paisaje')

        @include('partials.portada-mapa')

        @foreach ([3, 4, 1, 2] as $n)
            <img class="pt-hojas pt-hojas--{{ $n }}" src="{{ asset("img/portada/hojas-{$n}.svg") }}" alt="">
        @endforeach

        @include('partials.portada-letreros')

        @foreach ([['#FFC21A', '#E88A00'], ['#2F9BFF', '#114E9E']] as [$relleno, $borde])
            <div class="pt-mariposa pt-mariposa--{{ $loop->iteration }}" aria-hidden="true">
                <svg viewBox="0 0 100 80">
                    <path fill="{{ $relleno }}" stroke="{{ $borde }}" stroke-width="3"
                        d="M50 40C40 8 6 2 6 24 6 40 28 46 50 42 28 46 16 60 26 70 38 78 48 60 50 42 52 60 62 78 74 70 84 60 72 46 50 42 72 46 94 40 94 24 94 2 60 8 50 40Z" />
                </svg>
            </div>
        @endforeach
