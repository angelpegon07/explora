{{--
    Escenas regionales de la portada: `desierto` (La Guajira), `llanos` (Llanos Orientales) y `amazonia`. Se arman igual que la
    minimalista: capas SVG de lejos a cerca en `img/portada/<escena>/` (cielo, lejos, medio, cerca, frente) con el desenfoque
    dentro de cada archivo, el sol y las nubes compartidos, y las dos opciones con letreros del tema de la escena (cardón con
    yotojoro, tranquera de hato o árbol con tabla colgada). Los dibujos salen de `docs/ideas-portada/escenarios/`.
--}}
@php
    $carpeta = "img/portada/{$escena}";
    $nube = $escena === 'llanos' ? "{$carpeta}/nube.svg" : 'img/portada/nube.svg';
    $colorAves = ['desierto' => '#8A5A3A', 'llanos' => '#5A3A52', 'amazonia' => '#2B5E78'][$escena];
@endphp
        <div class="pt-paisaje" aria-hidden="true">
            <div class="pt-capa pt-capa--1">
                <div class="pt-cuadro">
                    <img class="pt-entera" src="{{ asset("{$carpeta}/cielo.svg") }}" alt="">
                    <div class="pt-giro">
                        <img class="pt-rayos-sol" src="{{ asset('img/portada/rayos-sol.svg') }}" alt="">
                    </div>
                    <img class="pt-sol" src="{{ asset('img/portada/sol.svg') }}" alt="">
                </div>
            </div>
            <div class="pt-capa pt-capa--2">
                @foreach (range(1, 5) as $n)
                    <img class="pt-nube pt-nube--{{ $n }}" src="{{ asset($nube) }}" alt="">
                @endforeach
            </div>
            @foreach ([3 => 'lejos', 5 => 'medio', 7 => 'cerca'] as $profundidad => $capa)
                <div class="pt-capa pt-capa--{{ $profundidad }}">
                    <div class="pt-cuadro">
                        <img class="pt-entera" src="{{ asset("{$carpeta}/{$capa}.svg") }}" alt="">
                        @if ($escena === 'amazonia' && $capa === 'cerca')
                            <img class="pt-delfin" src="{{ asset("{$carpeta}/delfin.svg") }}" alt="">
                        @endif
                    </div>
                </div>
            @endforeach
            @if ($escena === 'amazonia')
                <div class="pt-capa pt-capa--6">
                    <div class="pt-cuadro">
                        @foreach (['roja', 'verde', 'roja'] as $color)
                            <img class="pt-guacamaya pt-guacamaya--{{ $loop->iteration }}" src="{{ asset("{$carpeta}/guacamaya-{$color}.svg") }}" alt="">
                        @endforeach
                    </div>
                </div>
            @endif
            <div class="pt-capa pt-capa--9">
                <div class="pt-cuadro">
                    <img class="pt-entera" src="{{ asset("{$carpeta}/frente.svg") }}" alt="">
                </div>
            </div>
            <svg class="pt-aves" viewBox="0 0 160 70">
                <g fill="none" stroke="{{ $colorAves }}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M8 30Q20 16 30 30Q40 16 52 30" />
                    <path d="M62 14Q72 2 81 14Q90 2 100 14" />
                    <path d="M96 48Q107 35 116 48Q125 35 136 48" />
                </g>
            </svg>
        </div>

        @include('partials.portada-mapa')

        @if ($escena === 'amazonia')
            @foreach ([3, 4, 1, 2] as $n)
                <img class="pt-hojas pt-hojas--{{ $n }}" src="{{ asset("img/portada/hojas-{$n}.svg") }}" alt="">
            @endforeach
        @endif

        @include('partials.portada-letreros')

        @if ($escena === 'amazonia')
            {{-- Mariposas morpho --}}
            @foreach ([1, 2] as $n)
                <div class="pt-mariposa pt-mariposa--{{ $n }}" aria-hidden="true">
                    <svg viewBox="0 0 100 80">
                        <path fill="#2B8CFF" stroke="#0B3E8A" stroke-width="3"
                            d="M50 40C40 8 6 2 6 24 6 40 28 46 50 42 28 46 16 60 26 70 38 78 48 60 50 42 52 60 62 78 74 70 84 60 72 46 50 42 72 46 94 40 94 24 94 2 60 8 50 40Z" />
                    </svg>
                </div>
            @endforeach
        @endif
