{{--
    Paisaje de la portada (decorativo): piezas SVG de `public/img/portada/`, de lo más lejano a lo más cercano.
    Cada `.pt-capa` se desplaza un poco con el cursor (parallax) y cada pieza animada es una imagen aparte, para que el
    navegador solo mueva imágenes ya pintadas. El desenfoque va DENTRO de cada SVG por la misma razón: aplicarlo con
    `filter` de CSS obliga a recalcularlo en cada fotograma. Posiciones y animaciones: `css/portada.css`.
--}}
    <div class="pt-paisaje" aria-hidden="true">
        <div class="pt-capa pt-capa--1">
            <div class="pt-cuadro">
                <img class="pt-entera" src="{{ asset('img/portada/cielo.svg') }}" alt="">
                <div class="pt-giro">
                    <img class="pt-rayos-sol" src="{{ asset('img/portada/rayos-sol.svg') }}" alt="">
                </div>
                <img class="pt-sol" src="{{ asset('img/portada/sol.svg') }}" alt="">
            </div>
        </div>
        <div class="pt-capa pt-capa--2">
            @foreach (range(1, 5) as $n)
                <img class="pt-nube pt-nube--{{ $n }}" src="{{ asset('img/portada/nube.svg') }}" alt="">
            @endforeach
        </div>
        <div class="pt-capa pt-capa--3">
            <div class="pt-cuadro">
                <img class="pt-entera" src="{{ asset('img/portada/montanas-lejanas.svg') }}" alt="">
            </div>
        </div>
        <div class="pt-capa pt-capa--4">
            <div class="pt-cuadro">
                <img class="pt-entera" src="{{ asset('img/portada/montanas.svg') }}" alt="">
            </div>
        </div>
        <div class="pt-capa pt-capa--5">
            <div class="pt-cuadro">
                <img class="pt-entera" src="{{ asset('img/portada/colinas-lejanas.svg') }}" alt="">
            </div>
        </div>
        <div class="pt-capa pt-capa--6">
            <div class="pt-cuadro">
                <img class="pt-entera" src="{{ asset('img/portada/colinas.svg') }}" alt="">
                <img class="pt-campana" src="{{ asset('img/portada/campana.svg') }}" alt="">
            </div>
        </div>
        <div class="pt-capa pt-capa--7">
            <div class="pt-cuadro">
                @foreach (range(1, 7) as $n)
                    <img class="pt-palma pt-palma-{{ $n }}" src="{{ asset("img/portada/palma-{$n}.svg") }}" alt="">
                @endforeach
            </div>
        </div>
        <div class="pt-capa pt-capa--8">
            <div class="pt-cuadro">
                <img class="pt-entera" src="{{ asset('img/portada/camino.svg') }}" alt="">
            </div>
        </div>
        <div class="pt-capa pt-capa--9">
            <div class="pt-cuadro">
                @foreach (range(1, 8) as $n)
                    <img class="pt-flores pt-flores-{{ $n }}" src="{{ asset("img/portada/flores-{$n}.svg") }}" alt="">
                @endforeach
            </div>
        </div>
        <svg class="pt-aves" viewBox="0 0 160 70">
            <g fill="none" stroke="#2B5E78" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 30Q20 16 30 30Q40 16 52 30" />
                <path d="M62 14Q72 2 81 14Q90 2 100 14" />
                <path d="M96 48Q107 35 116 48Q125 35 136 48" />
            </g>
        </svg>
    </div>
