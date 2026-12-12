{{--
    Casa cafetera de la opción «Administrador» (escena minimalista). Dibujo decorativo de 600x460 con el suelo en y=430; el
    nombre va en HTML sobre el letrero del tejado (ver `partials/portada-minimalista`). Animaciones: `css/portada.css`.
--}}
<svg class="pt-lugar__dibujo" viewBox="0 0 600 460" aria-hidden="true">
    <defs>
        <linearGradient id="pt-casa-sombra" x2="0" y2="1">
            <stop stop-color="#5B3A1E" stop-opacity=".4" /><stop offset="1" stop-color="#5B3A1E" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="pt-casa-teja" x2="0" y2="1"><stop stop-color="#F58A4B" /><stop offset="1" stop-color="#D9562A" /></linearGradient>
        <radialGradient id="pt-casa-suelo"><stop offset=".55" stop-color="#4FAE42" /><stop offset="1" stop-color="#4FAE42" stop-opacity="0" /></radialGradient>
        <linearGradient id="pt-casa-lado"><stop stop-color="#7A5A3A" stop-opacity=".16" /><stop offset=".16" stop-color="#7A5A3A" stop-opacity="0" /><stop offset=".8" stop-color="#7A5A3A" stop-opacity="0" /><stop offset="1" stop-color="#7A5A3A" stop-opacity=".3" /></linearGradient>
    </defs>

    <ellipse cx="300" cy="430" rx="330" ry="40" fill="url(#pt-casa-suelo)" />
    <path fill="#D9BC84" d="M262 428H338L372 452H228Z" />
    <ellipse cx="300" cy="428" rx="250" ry="13" fill="#24501F" opacity=".4" />

    {{-- Chimenea con humo --}}
    <g class="pt-casa__humo" fill="#fff"><circle cx="452" cy="48" r="12" /><circle cx="452" cy="48" r="12" /><circle cx="452" cy="48" r="12" /></g>
    <path fill="#E9DCC0" d="M436 62H468V120H436Z" /><path fill="#C9562C" d="M430 54H474V66H430Z" />

    {{-- Borde blanco tipo calcomanía, como el del logo: separa el dibujo del paisaje --}}
    <path class="pt-lugar__borde" d="M102 78H434V54H474V78H498L556 176V188H532V436H590Q590 392 572 376H526V436H68L14 432Q0 400 30 376 50 366 70 378V188H44V176Z" />

    {{-- Muros y zócalo --}}
    <path fill="#FFF8EA" d="M88 168H512V428H88Z" />
    <path class="pt-tono" d="M88 390H512V428H88Z" /><path fill="#fff" opacity=".55" d="M88 386H512V391H88Z" />

    <path d="M88 408H512M130 391V408M186 408V428M236 391V408M366 391V408M420 408V428M470 391V408M110 408V428M488 408V428" fill="none" stroke="#2A0E5E" stroke-opacity=".38" stroke-width="2.5" />
    <g fill="#E39A6B"><rect x="94" y="206" width="17" height="8" rx="2" /><rect x="94" y="217" width="11" height="8" rx="2" /><rect x="486" y="340" width="20" height="8" rx="2" /><rect x="494" y="351" width="12" height="8" rx="2" /><rect x="236" y="366" width="13" height="7" rx="2" /><rect x="94" y="352" width="14" height="8" rx="2" /></g>
    <path fill="url(#pt-casa-lado)" d="M88 168H512V428H88Z" />

    {{-- Segundo piso: puertas-ventana que se encienden --}}
    @foreach ([128, 206, 336, 414] as $n => $x)
        <g>
            <path class="pt-tono" d="M{{ $x - 6 }} 192H{{ $x + 64 }}V290H{{ $x - 6 }}Z" />
            <path fill="#7FB4D6" d="M{{ $x + 2 }} 200H{{ $x + 56 }}V290H{{ $x + 2 }}Z" />
            <path class="pt-casa__ventana pt-casa__ventana--{{ $n + 1 }}" fill="#FFE07A" d="M{{ $x + 2 }} 200H{{ $x + 56 }}V290H{{ $x + 2 }}Z" />
            <path fill="#fff" opacity=".8" d="M{{ $x + 2 }} 200H{{ $x + 24 }}Q{{ $x + 18 }} 232 {{ $x + 2 }} 244ZM{{ $x + 56 }} 200H{{ $x + 34 }}Q{{ $x + 40 }} 232 {{ $x + 56 }} 244Z" />
            <path class="pt-trazo" d="M{{ $x + 29 }} 200V290M{{ $x + 2 }} 228H{{ $x + 56 }}" stroke-width="5" />
        </g>
    @endforeach

    {{-- Planta baja: puerta y ventanas con postigos --}}
    <path class="pt-tono" d="M258 322H342V428H258Z" /><path class="pt-tono-osc" d="M266 330H297V428H266ZM303 330H334V428H303Z" />
    <path fill="#fff" opacity=".18" d="M272 340H291V372H272ZM309 340H328V372H309ZM272 382H291V418H272ZM309 382H328V418H309Z" />
    <circle cx="294" cy="382" r="4" fill="#FFD234" /><circle cx="306" cy="382" r="4" fill="#FFD234" />
    <path fill="#CFC6B4" d="M246 424H354V434H246Z" /><path fill="#E8E0CF" d="M252 416H348V425H252Z" />
    @foreach ([246, 354] as $x)
        <circle cx="{{ $x }}" cy="346" r="17" fill="#FFE98A" opacity=".45" />
        <path fill="#2B3350" d="M{{ $x - 8 }} 336H{{ $x + 8 }}L{{ $x }} 328ZM{{ $x - 6 }} 356H{{ $x + 6 }}V360H{{ $x - 6 }}Z" /><path fill="#FFF3A6" d="M{{ $x - 6 }} 337H{{ $x + 6 }}V356H{{ $x - 6 }}Z" />
        <g fill="#2E9B3C"><path d="M{{ $x }} 408Q{{ $x - 20 }} 398 {{ $x - 16 }} 382 {{ $x - 4 }} 390 {{ $x }} 408Q{{ $x + 20 }} 398 {{ $x + 16 }} 382 {{ $x + 4 }} 390 {{ $x }} 408" /></g>
        <g fill="#C77BEA"><circle cx="{{ $x - 8 }}" cy="386" r="5.5" /><circle cx="{{ $x + 7 }}" cy="383" r="5.5" /><circle cx="{{ $x }}" cy="376" r="5.5" /></g><circle cx="{{ $x }}" cy="383" r="3" fill="#FFD234" />
        <path fill="#C4632F" d="M{{ $x - 14 }} 404H{{ $x + 14 }}L{{ $x + 10 }} 428H{{ $x - 10 }}Z" />
    @endforeach
    @foreach ([132, 386] as $n => $x)
        <path class="pt-tono" d="M{{ $x - 20 }} 324H{{ $x }}V378H{{ $x - 20 }}ZM{{ $x + 82 }} 324H{{ $x + 102 }}V378H{{ $x + 82 }}Z" />
        <path class="pt-tono-osc" d="M{{ $x - 4 }} 318H{{ $x + 86 }}V384H{{ $x - 4 }}Z" /><path fill="#7FB4D6" d="M{{ $x + 4 }} 326H{{ $x + 78 }}V376H{{ $x + 4 }}Z" />
        <path class="pt-casa__ventana pt-casa__ventana--{{ $n + 5 }}" fill="#FFE07A" d="M{{ $x + 4 }} 326H{{ $x + 78 }}V376H{{ $x + 4 }}Z" />
        <path class="pt-trazo" d="M{{ $x + 41 }} 326V376M{{ $x + 4 }} 351H{{ $x + 78 }}" stroke-width="5" />
        <path d="M{{ $x - 17 }} 336H{{ $x - 3 }}M{{ $x - 17 }} 346H{{ $x - 3 }}M{{ $x - 17 }} 356H{{ $x - 3 }}M{{ $x - 17 }} 366H{{ $x - 3 }}M{{ $x + 88 }} 336H{{ $x + 99 }}M{{ $x + 88 }} 346H{{ $x + 99 }}M{{ $x + 88 }} 356H{{ $x + 99 }}M{{ $x + 88 }} 366H{{ $x + 99 }}" stroke="#2A0E5E" stroke-opacity=".4" stroke-width="2.5" />
        <g fill="#3B9E41">@for ($k = 0; $k < 6; $k++)<circle cx="{{ $x + 4 + $k * 15 }}" cy="382" r="9" />@endfor</g>
        <g fill="#FF5C8A">@for ($k = 0; $k < 5; $k++)<circle cx="{{ $x + 9 + $k * 16 }}" cy="{{ 377 + ($k % 2) * 6 }}" r="4.6" />@endfor</g>
        <path fill="#8A5528" d="M{{ $x - 6 }} 386H{{ $x + 88 }}V398H{{ $x - 6 }}Z" />
    @endforeach

    {{-- Balcón con chambranas y flores --}}
    <path fill="url(#pt-casa-sombra)" d="M88 306H512V334H88Z" />
    <path fill="#FFD234" d="M74 246H526V255H74Z" />
    @for ($x = 84; $x < 510; $x += 24)
        <path class="pt-trazo" d="M{{ $x }} 255L{{ $x + 24 }} 296M{{ $x + 24 }} 255L{{ $x }} 296" stroke-width="4.5" />
    @endfor
    <path class="pt-tono" d="M70 294H530V308H70Z" />
    <path fill="#8A5528" d="M74 178H84V296H74ZM516 178H526V296H516ZM74 308H84V428H74ZM516 308H526V428H516Z" />
    @foreach ([[104, '#FF5C8A'], [176, '#FFB020'], [424, '#E8452C'], [496, '#FF5C8A']] as $n => [$x, $flor])
        <g class="pt-casa__flor pt-casa__flor--{{ $n + 1 }}">
            <g fill="#3B9E41"><circle cx="{{ $x - 13 }}" cy="286" r="12" /><circle cx="{{ $x + 13 }}" cy="286" r="12" /><circle cx="{{ $x }}" cy="280" r="14" /></g>
            <g fill="{{ $flor }}"><circle cx="{{ $x - 15 }}" cy="280" r="6" /><circle cx="{{ $x - 3 }}" cy="272" r="7" /><circle cx="{{ $x + 11 }}" cy="277" r="6" /><circle cx="{{ $x + 19 }}" cy="287" r="5" /><circle cx="{{ $x - 1 }}" cy="287" r="5" /></g>
            <path fill="#C4632F" d="M{{ $x - 17 }} 292H{{ $x + 17 }}L{{ $x + 12 }} 314H{{ $x - 12 }}Z" />
        </g>
    @endforeach

    {{-- Buganvilla que trepa por el poste --}}
    <path d="M76 428C62 380 94 340 76 296 64 262 88 226 78 190" fill="none" stroke="#3B7D34" stroke-width="5" stroke-linecap="round" />
    <g fill="#3B9E41"><circle cx="70" cy="396" r="10" /><circle cx="86" cy="352" r="10" /><circle cx="70" cy="284" r="10" /><circle cx="82" cy="232" r="11" /><circle cx="70" cy="206" r="10" /></g>
    <g fill="#E0349A"><circle cx="66" cy="196" r="9" /><circle cx="82" cy="202" r="8" /><circle cx="90" cy="222" r="7" /><circle cx="72" cy="226" r="8" /><circle cx="66" cy="274" r="7" /><circle cx="78" cy="336" r="8" /><circle cx="92" cy="344" r="6" /><circle cx="64" cy="386" r="6" /></g>
    <g fill="#FF8BC8"><circle cx="72" cy="192" r="4" /><circle cx="86" cy="214" r="4" /><circle cx="70" cy="222" r="4" /><circle cx="80" cy="332" r="4" /></g>

    {{-- Tejado --}}
    <path fill="url(#pt-casa-sombra)" d="M88 178H512V206H88Z" />
    <path fill="url(#pt-casa-teja)" d="M108 84H492L556 176Q556 184 548 184H52Q44 184 44 176Z" />
    <g fill="none" stroke="#B8431E" stroke-width="4" opacity=".55">
        @for ($k = 1; $k < 14; $k++)
            <path d="M{{ round(108 + $k * 27.43) }} 86L{{ round(44 + $k * 36.57) }} 182" />
        @endfor
    </g>
    <g fill="none" stroke="#8F2F12" stroke-width="3.5" opacity=".4" stroke-dasharray="26 5"><path d="M92 110H508" /><path d="M76 134H524" /><path d="M60 158H540" /></g>
    <g fill="#FFC79E" opacity=".75"><path d="M118 114L124 94H134L129 114ZM206 138L210 118H221L218 138ZM430 162L425 142H436L442 162ZM488 138L480 118H491L500 138ZM150 162L157 142H168L162 162Z" /></g>
    <path fill="#FFB27E" d="M102 78H498Q506 84 498 92H102Q94 84 102 78Z" />
    <path fill="none" stroke="#B8431E" stroke-width="9" stroke-linecap="round" stroke-dasharray="1 17" d="M54 184H548" />

    {{-- Emblema --}}
    <g class="pt-lugar__emblema">
        <circle cx="300" cy="266" r="54" fill="#fff" /><circle class="pt-tono" cx="300" cy="266" r="47" />
        <g class="pt-casa__engranaje">
            <g fill="#fff">
                @foreach ([0, 45, 90, 135] as $giro)
                    <rect x="293" y="232" width="14" height="68" rx="4" transform="rotate({{ $giro }} 300 266)" />
                @endforeach
                <circle cx="300" cy="266" r="26" />
            </g>
            <circle class="pt-tono" cx="300" cy="266" r="11" />
        </g>
    </g>

    {{-- Cafetos a un lado y bultos de café al otro --}}
    <g fill="#23813A"><circle cx="46" cy="404" r="30" /><circle cx="76" cy="412" r="22" /><circle cx="22" cy="416" r="20" /></g>
    <g fill="#46AF4A"><circle cx="40" cy="394" r="19" /><circle cx="72" cy="406" r="13" /></g>
    <g fill="#E0302B"><circle cx="30" cy="402" r="5.5" /><circle cx="48" cy="410" r="5.5" /><circle cx="56" cy="392" r="5.5" /><circle cx="40" cy="384" r="5" /><circle cx="76" cy="418" r="5" /><circle cx="18" cy="420" r="5" /><circle cx="70" cy="402" r="4.5" /></g>
    <path fill="#C99A5B" d="M530 436C520 404 528 380 548 378 572 376 586 402 580 436Z" /><path fill="#B07F41" d="M538 380L532 366 548 373 562 365 558 380Z" />
    <path fill="#7A4A22" d="M554 396C566 400 566 418 554 422 542 418 542 400 554 396Z" /><path d="M554 398Q549 409 554 420" fill="none" stroke="#E0B478" stroke-width="3" />
    {{-- Mecedora, cantina de leche y gallina --}}
    <g fill="none" stroke="#7A4A22" stroke-width="5.5" stroke-linecap="round"><path d="M440 434Q466 444 492 432M450 436V408H482V436M482 408L490 366M450 408V392H478M456 408H482" /><path d="M468 372L488 376M466 386L486 390" stroke-width="4" /></g>
    <path fill="#B9C3CF" d="M118 400H140L146 412V438H112V412Z" /><path fill="#8D98A6" d="M117 392H141V401H117Z" /><path fill="#E6EBF0" d="M118 414H124V434H118Z" />
    <g class="pt-casa__gallina"><g transform="translate(186 438) scale(0.8)"><path fill="#fff" d="M-22-18C-24-32-12-30-6-24 0-20 8-22 10-34 16-44 28-38 26-28 26-10 12 2-4 2-16 2-21-8-22-18Z" /><path fill="#E4D9C6" d="M-12-16Q-2-8 10-14 4-2-6-4-12-8-12-16Z" /><path fill="#E8302B" d="M12-40Q12-50 18-44 22-52 26-42 24-38 14-38Z" /><path fill="#FFB020" d="M26-32L36-28 26-25Z" /><circle cx="20" cy="-32" r="2.4" fill="#231F35" /><path d="M-4 2V10M6 1V10" stroke="#FFB020" stroke-width="3" stroke-linecap="round" /></g></g>
    <path fill="#FFD234" d="M206 444C206 436 218 436 218 443 224 442 224 450 216 450 208 450 206 448 206 444Z" />
    <g fill="#3DAA45"><path d="M112 444Q110 428 104 420 118 426 120 440 124 424 134 416 130 432 128 444ZM470 446Q468 430 462 422 476 428 478 442 482 426 492 418 488 434 486 446Z" /></g>
</svg>
