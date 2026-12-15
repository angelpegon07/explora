{{--
    Destellos del logo y las dos opciones de la portada, como letreros con el tema de la escena. En la minimalista son de
    madera (`img/portada/letrero-*.svg`, 440x530); en las escenas regionales cada una tiene los suyos en `img/portada/<escena>/`,
    dibujados en un lienzo más amplio (600x830) para que la copa del árbol o el cardón asomen por encima del círculo.
--}}
@php($regional = in_array($escena, ['desierto', 'llanos', 'amazonia'], true))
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
                        @if ($regional)
                            <img class="pt-letrero__madera pt-letrero__madera--amplia" src="{{ asset("img/portada/{$escena}/{$dibujo}.svg") }}" alt="" width="600" height="830">
                        @else
                            <img class="pt-letrero__madera" src="{{ asset("img/portada/{$dibujo}.svg") }}" alt="" width="440" height="530">
                        @endif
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
