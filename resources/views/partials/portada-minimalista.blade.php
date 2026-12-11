{{--
    Escena «minimalista» de la portada: paisaje colombiano vivo, el mapa flotando sobre el camino y las dos opciones en
    letreros de madera clavados en el prado. La otra escena es `partials/portada-isla`.
--}}
        @include('partials.portada-paisaje')

        <div class="pt-halo" aria-hidden="true"></div>
        <div class="pt-sombra" aria-hidden="true"></div>
        <div class="pt-mapa" aria-hidden="true">
            <div class="pt-mapa__plano">
                <img src="{{ asset('img/portada/mapa.webp') }}" alt="" width="920" height="1200" fetchpriority="high">
            </div>
        </div>

        @foreach ([3, 4, 1, 2] as $n)
            <img class="pt-hojas pt-hojas--{{ $n }}" src="{{ asset("img/portada/hojas-{$n}.svg") }}" alt="">
        @endforeach

        <svg class="pt-destellos" viewBox="0 0 620 260" aria-hidden="true">
            <path d="M92 96L54 78" />
            <path d="M84 138L40 138" />
            <path d="M92 180L56 198" />
            <path d="M528 96L566 78" />
            <path d="M536 138L580 138" />
            <path d="M528 180L564 198" />
        </svg>

        <ul class="pt-cartas" role="list">
            @foreach ([
                ['explora', '/explora', 'Explora', 'Descubre Colombia', 'letrero-explora'],
                ['explorador', '/admin', 'Administrador', 'Gestiona contenidos', 'letrero-administrador'],
            ] as [$id, $ruta, $nombre, $texto, $dibujo])
                <li>
                    <a class="pt-letrero pt-letrero--{{ $id }}" id="tarjeta-{{ $id }}" href="{{ url($ruta) }}">
                        <img class="pt-letrero__madera" src="{{ asset("img/portada/{$dibujo}.svg") }}" alt="" width="440" height="530">
                        <span class="pt-letrero__disco">
                            @if ($id === 'explora')
                                <img class="pt-letrero__icono" src="{{ asset('img/portada/silueta.webp') }}" alt="">
                            @else
                                <svg class="pt-letrero__icono" viewBox="0 0 100 100" aria-hidden="true">
                                    <g fill="#fff">
                                        @foreach ([0, 45, 90, 135] as $giro)
                                            <rect x="41.7" y="8.4" width="16.6" height="83.2" rx="4.5" transform="rotate({{ $giro }} 50 50)" />
                                        @endforeach
                                        <circle cx="50" cy="50" r="32" />
                                    </g>
                                    <circle cx="50" cy="50" r="13.4" fill="var(--c2)" />
                                </svg>
                            @endif
                        </span>
                        <span class="pt-letrero__rotulo">
                            <span class="pt-letrero__nombre">{{ $nombre }}</span>
                            <span class="pt-letrero__texto">{{ $texto }}</span>
                        </span>
                    </a>
                </li>
            @endforeach
        </ul>

        @foreach ([['#FFC21A', '#E88A00'], ['#2F9BFF', '#114E9E']] as [$relleno, $borde])
            <div class="pt-mariposa pt-mariposa--{{ $loop->iteration }}" aria-hidden="true">
                <svg viewBox="0 0 100 80">
                    <path fill="{{ $relleno }}" stroke="{{ $borde }}" stroke-width="3"
                        d="M50 40C40 8 6 2 6 24 6 40 28 46 50 42 28 46 16 60 26 70 38 78 48 60 50 42 52 60 62 78 74 70 84 60 72 46 50 42 72 46 94 40 94 24 94 2 60 8 50 40Z" />
                </svg>
            </div>
        @endforeach
