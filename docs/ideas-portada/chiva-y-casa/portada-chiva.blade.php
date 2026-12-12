{{--
    Chiva de la opción «Explora» (escena minimalista). Dibujo decorativo de 600x460 con el suelo en y=430; el nombre va en HTML
    sobre el letrero del techo (ver `partials/portada-minimalista`). Animaciones: `css/portada.css`, sección «Chiva y casa».
--}}
<svg class="pt-lugar__dibujo" viewBox="0 0 600 460" aria-hidden="true">
    <defs>
        <linearGradient id="pt-chiva-faro">
            <stop stop-color="#FFF6B8" stop-opacity=".9" />
            <stop offset="1" stop-color="#FFF6B8" stop-opacity="0" />
        </linearGradient>
        <radialGradient id="pt-chiva-suelo"><stop offset=".55" stop-color="#D9BC84" /><stop offset="1" stop-color="#D9BC84" stop-opacity="0" /></radialGradient>
        <linearGradient id="pt-chiva-volumen" x2="0" y2="1">
            <stop stop-color="#fff" stop-opacity=".3" /><stop offset=".35" stop-color="#fff" stop-opacity="0" />
            <stop offset="1" stop-color="#4A0A12" stop-opacity=".36" />
        </linearGradient>
        <linearGradient id="pt-chiva-fondo" x2="0" y2="1"><stop stop-color="#1B1226" /><stop offset="1" stop-color="#5A4064" /></linearGradient>
        <clipPath id="pt-chiva-franja"><path d="M34 292H452V384H34Z" /></clipPath>
    </defs>

    <ellipse cx="300" cy="430" rx="330" ry="40" fill="url(#pt-chiva-suelo)" />
    <ellipse cx="300" cy="428" rx="262" ry="17" fill="#5F4A22" opacity=".42" />

    {{-- Borde blanco tipo calcomanía, como el del logo: separa el dibujo del paisaje --}}
    <path class="pt-lugar__borde" d="M6 156H24L30 150H480L488 160 488 176 500 222H502V252L494 264 498 284H532V220H578V252H542V284H550Q576 290 578 318L600 378V390H506A48 48 0 0 1 410 390H184A48 48 0 0 1 88 390H34V376H12Z" />

    <path class="pt-lugar__borde pt-lugar__borde--linea" d="M36 150V70H474V150" />
    <path class="pt-lugar__borde" d="M62 66C54 40 62 20 76 14L70 4 84 10 98 3 92 16C104 18 112 24 114 32 134 18 158 30 160 66ZM184 62C180 34 196 14 212 8 226 2 240 8 246 18L250 22C240 30 232 46 228 62ZM268 22H292V12H322V22H346V66H268ZM366 36L374 22Q388 12 402 12 420 14 432 26L438 36 432 66H372Z" />

    <g class="pt-chiva__humo" fill="#fff">
        <circle cx="22" cy="376" r="12" /><circle cx="22" cy="376" r="12" /><circle cx="22" cy="376" r="12" />
    </g>
    <path class="pt-chiva__luz" fill="url(#pt-chiva-faro)" d="M572 326L840 268V430L572 350Z" />

    <g class="pt-chiva__cuerpo">
        {{-- Escalera y repuesto de atrás --}}
        <path d="M10 160L16 372M28 160L32 372M11 200H29M12 236H30M13 272H31M14 308H31M15 344H32" fill="none" stroke="#7A4A22" stroke-width="5" stroke-linecap="round" />

        {{-- Carga del techo: bultos de café, plátanos, maleta y canasto --}}
        <g transform="translate(0 -30)">
        <path fill="#C99A5B" d="M62 96C54 70 64 46 84 44 108 42 122 62 118 96Z" />
        <path fill="#B07F41" d="M76 46L70 34 84 40 98 33 92 46Z" />
        <path fill="#E0B478" d="M112 96C106 72 116 54 134 54 154 54 164 72 160 96Z" />
        <g fill="none" stroke="#FFD234" stroke-width="13" stroke-linecap="round">
            <path d="M188 88C186 66 194 48 208 40" /><path d="M204 90C204 66 212 50 226 42" /><path d="M222 92C224 70 232 56 246 50" />
        </g>
        <path d="M206 42Q222 30 242 46" fill="none" stroke="#5C8F2A" stroke-width="9" stroke-linecap="round" />
        <path fill="#2E7DC8" d="M268 52H346V98H268Z" /><path fill="#1C5C9C" d="M280 52H290V98H280ZM324 52H334V98H324Z" />
        <path d="M292 52V42H322V52" fill="none" stroke="#1C5C9C" stroke-width="6" />
        <path fill="#A86A32" d="M366 66H438L428 98H376Z" /><path d="M368 76H436M371 87H432" stroke="#D69A58" stroke-width="4" />
        <g fill="#FF8A2B"><circle cx="384" cy="60" r="12" /><circle cx="420" cy="60" r="12" /></g><circle cx="402" cy="55" r="13" fill="#E8452C" />
        </g>

        {{-- Interior, pasajeros y bancas --}}
        <path fill="url(#pt-chiva-fondo)" d="M44 164H452V300H44Z" />
        @foreach ([52, 150, 250, 350] as $x)
            <path fill="#C9562C" d="M{{ $x }} 302V244Q{{ $x }} 234 {{ $x + 10 }} 234H{{ $x + 14 }}Q{{ $x + 24 }} 234 {{ $x + 24 }} 244V302Z" />
            <path d="M{{ $x + 3 }} 254H{{ $x + 21 }}M{{ $x + 3 }} 272H{{ $x + 21 }}" stroke="#FFB27E" stroke-width="4" />
        @endforeach
        @foreach ([[92, '#8D5A3A', '#FFD234', '#1F1F2B'], [192, '#F0BE93', '#2E7DC8', '#5B2E14'], [292, '#B97A50', '#E8452C', '#1F1F2B'], [378, '#E3A878', '#1FA23A', '#1C5C9C']] as $n => [$x, $piel, $ropa, $pelo])
            <g class="pt-chiva__pasajero pt-chiva__pasajero--{{ $n + 1 }}">
                <path fill="{{ $ropa }}" d="M{{ $x - 30 }} 302C{{ $x - 30 }} 270 {{ $x - 16 }} 260 {{ $x }} 260 {{ $x + 16 }} 260 {{ $x + 30 }} 270 {{ $x + 30 }} 302Z" />
                <path fill="#fff" opacity=".85" d="M{{ $x - 10 }} 261L{{ $x + 4 }} 276 {{ $x + 15 }} 262 {{ $x + 4 }} 266Z" />
                <circle cx="{{ $x }}" cy="236" r="25" fill="{{ $piel }}" />
                <circle cx="{{ $x - 5 }}" cy="246" r="5" fill="#FF6B6B" opacity=".45" />
                @if ($n === 1)
                    <path fill="{{ $pelo }}" d="M{{ $x - 28 }} 246C{{ $x - 34 }} 206 {{ $x - 14 }} 204 {{ $x }} 206 {{ $x + 16 }} 204 {{ $x + 34 }} 208 {{ $x + 28 }} 246 {{ $x + 24 }} 226 {{ $x + 8 }} 222 {{ $x }} 222 {{ $x - 10 }} 222 {{ $x - 24 }} 226 {{ $x - 28 }} 246Z" />
                @elseif ($n === 3)
                    <path fill="{{ $pelo }}" d="M{{ $x - 26 }} 230C{{ $x - 26 }} 200 {{ $x + 22 }} 198 {{ $x + 24 }} 224L{{ $x + 42 }} 228 {{ $x + 40 }} 233H{{ $x - 26 }}Z" />
                @else
                    <path fill="#F7EBCB" d="M{{ $x - 42 }} 224Q{{ $x }} 208 {{ $x + 42 }} 224 {{ $x }} 234 {{ $x - 42 }} 224ZM{{ $x - 21 }} 220C{{ $x - 20 }} 194 {{ $x + 20 }} 194 {{ $x + 21 }} 220Z" />
                    <path d="M{{ $x - 21 }} 217Q{{ $x }} 210 {{ $x + 21 }} 217M{{ $x - 17 }} 205Q{{ $x }} 199 {{ $x + 17 }} 205" fill="none" stroke="{{ $pelo }}" stroke-width="4" />
                @endif
                <g fill="#231F35"><circle cx="{{ $x + 2 }}" cy="238" r="3.4" /><circle cx="{{ $x + 16 }}" cy="238" r="3.4" /></g>
                <path d="M{{ $x + 2 }} 247Q{{ $x + 9 }} 254 {{ $x + 16 }} 247" fill="none" stroke="#231F35" stroke-width="3" stroke-linecap="round" />
            </g>
        @endforeach

        <path fill="#140C1F" opacity=".35" d="M44 164H452V188H44Z" />
        <ellipse cx="420" cy="276" rx="7" ry="21" fill="none" stroke="#231F35" stroke-width="5" transform="rotate(14 420 276)" />

        {{-- Parabrisas, capó y guardabarros --}}
        <path fill="#BFEAF8" opacity=".62" d="M398 172H452L476 292H398Z" /><path fill="#fff" opacity=".6" d="M412 172H428L444 292H424Z" />
        <path fill="#E5392F" d="M452 286H548Q572 290 574 318V384H452Z" />
        <path fill="url(#pt-chiva-volumen)" d="M452 286H548Q572 290 574 318V384H452Z" />
        <path d="M456 310H540M540 292V352" fill="none" stroke="#6E1018" stroke-opacity=".45" stroke-width="3" />
        <path fill="#fff" opacity=".25" d="M460 290H546Q562 294 566 306H460Z" />
        <path fill="#FFD234" d="M466 322H528V332H466ZM466 342H528V352H466Z" />
        <path fill="#B9C3CF" d="M564 358H590V376H564Z" />
        <circle cx="568" cy="334" r="16" fill="#F4F6F8" /><circle cx="570" cy="334" r="11" fill="#FFE98A" /><circle cx="567" cy="330" r="4" fill="#fff" />
        <path fill="#FF8A2B" d="M552 302H568V312H552Z" /><path d="M562 386H598" stroke="#8D98A6" stroke-width="9" stroke-linecap="round" /><path d="M562 384H596" stroke="#E6EBF0" stroke-width="3" stroke-linecap="round" />
        <path d="M566 358V376M573 358V376M580 358V376" stroke="#7D8896" stroke-width="2.5" />
        <path d="M478 262L496 246" stroke="#2B3350" stroke-width="5" stroke-linecap="round" /><rect x="488" y="222" width="13" height="30" rx="5" fill="#2B3350" /><rect x="491" y="226" width="7" height="22" rx="3" fill="#BFEAF8" />
        <path d="M440 284L420 214" stroke="#2B3350" stroke-width="3" stroke-linecap="round" />
        <path d="M536 288V222" stroke="#7A4A22" stroke-width="4" stroke-linecap="round" />
        <g class="pt-chiva__bandera"><path fill="#FFD234" d="M536 222H576V236H536Z" /><path fill="#1D4FA8" d="M536 236H576V243H536Z" /><path fill="#D7263D" d="M536 243H576V250H536Z" /></g>

        {{-- Costado pintado --}}
        <path fill="#E5392F" d="M34 292H456V384H34Z" />
        <g clip-path="url(#pt-chiva-franja)">
            <path fill="#FFD234" d="M34 292H456V304H34ZM34 370H456V384H34Z" />
            @for ($x = 34; $x < 456; $x += 34)
                <path fill="#1FA23A" d="M{{ $x }} 304H{{ $x + 34 }}L{{ $x + 17 }} 322Z" />
                <path fill="#2E7DC8" d="M{{ $x }} 370H{{ $x + 34 }}L{{ $x + 17 }} 353Z" />
                <circle cx="{{ $x + 17 }}" cy="298" r="3.6" fill="#E8452C" />
            @endfor
        </g>

        <g transform="translate(217 337)"><g fill="#FFD234"><circle cy="-9" r="6" /><circle cx="9" r="6" /><circle cy="9" r="6" /><circle cx="-9" r="6" /></g><g fill="#FF5C8A"><circle cx="6" cy="-6" r="4" /><circle cx="6" cy="6" r="4" /><circle cx="-6" cy="6" r="4" /><circle cx="-6" cy="-6" r="4" /></g><circle r="5.5" fill="#fff" /></g>
        <g transform="translate(365 337)"><g fill="#FFD234"><circle cy="-9" r="6" /><circle cx="9" r="6" /><circle cy="9" r="6" /><circle cx="-9" r="6" /></g><g fill="#FF5C8A"><circle cx="6" cy="-6" r="4" /><circle cx="6" cy="6" r="4" /><circle cx="-6" cy="6" r="4" /><circle cx="-6" cy="-6" r="4" /></g><circle r="5.5" fill="#fff" /></g>
        <g fill="#fff"><path d="M236 337L243 328 250 337 243 346ZM332 337L339 328 346 337 339 346Z" /></g>
        <path fill="url(#pt-chiva-volumen)" d="M34 292H456V384H34Z" />
        <path d="M34 305H456M34 369H456" stroke="#6E1018" stroke-opacity=".4" stroke-width="2.5" />
        <path fill="#8A5528" d="M192 384H402V394H192Z" /><path fill="#FFD234" d="M192 382H402V386H192Z" />

        {{-- Parales y techo --}}
        <g fill="#FFD234"><path d="M40 164H54V294H40ZM136 164H148V294H136ZM236 164H248V294H236ZM336 164H348V294H336Z" /><path d="M446 164H460L486 292H470Z" /></g>
        <path fill="#E5392F" d="M30 150H474Q486 150 486 160V172H24V160Q24 150 30 150Z" />
        <path fill="#FFD234" d="M24 172H486V179H24Z" />
        @for ($x = 30; $x < 480; $x += 30)
            <path fill="{{ ($x / 30) % 2 ? '#E8452C' : '#FFF6DC' }}" d="M{{ $x }} 179H{{ min($x + 30, 484) }}Q{{ $x + 15 }} 200 {{ $x }} 179Z" />
        @endfor
        <path d="M36 150V70M474 150V70M30 70H480" fill="none" stroke="#7A4A22" stroke-width="7" stroke-linecap="round" />

        <path fill="#fff" opacity=".28" d="M32 152H472V158H32Z" />
        <g fill="#FFF3A6">@foreach ([60, 150, 240, 330, 420] as $x)<circle cx="{{ $x }}" cy="166" r="4.5" />@endforeach</g>
        <g transform="translate(456 142) scale(.72)"><path fill="#fff" d="M-22-18C-24-32-12-30-6-24 0-20 8-22 10-34 16-44 28-38 26-28 26-10 12 2-4 2-16 2-21-8-22-18Z" /><path fill="#E4D9C6" d="M-12-16Q-2-8 10-14 4-2-6-4-12-8-12-16Z" /><path fill="#E8302B" d="M12-40Q12-50 18-44 22-52 26-42 24-38 14-38Z" /><path fill="#FFB020" d="M26-32L36-28 26-25Z" /><circle cx="20" cy="-32" r="2.4" fill="#231F35" /><path d="M-4 2V10M6 1V10" stroke="#FFB020" stroke-width="3" stroke-linecap="round" /></g>

        {{-- Emblema --}}
        <g class="pt-lugar__emblema">
            <circle cx="290" cy="338" r="54" fill="#fff" /><circle class="pt-tono" cx="290" cy="338" r="47" />
            <image href="{{ asset('img/portada/silueta.webp') }}" x="257" y="300" width="66" height="76" />
        </g>
        <path fill="#1D2A22" d="M78 384A58 58 0 0 1 194 384ZM400 384A58 58 0 0 1 516 384Z" />
    </g>

    @foreach ([136, 458] as $x)
        <g class="pt-chiva__rueda">
            <circle cx="{{ $x }}" cy="386" r="46" fill="#262A36" /><circle cx="{{ $x }}" cy="386" r="27" fill="#FFD234" />
            <path d="M{{ $x }} 362V410M{{ $x - 24 }} 386H{{ $x + 24 }}" stroke="#E8452C" stroke-width="8" />
            <circle cx="{{ $x }}" cy="386" r="38" fill="none" stroke="#4A5164" stroke-width="3" stroke-dasharray="9 7" /><circle cx="{{ $x }}" cy="386" r="27" fill="none" stroke="#C98F12" stroke-width="3" />
            <g fill="#fff"><circle cx="{{ $x - 14 }}" cy="372" r="3" /><circle cx="{{ $x + 14 }}" cy="372" r="3" /><circle cx="{{ $x - 14 }}" cy="400" r="3" /><circle cx="{{ $x + 14 }}" cy="400" r="3" /></g><circle cx="{{ $x }}" cy="386" r="10" fill="#fff" />
        </g>
    @endforeach

    <g fill="#3DAA45"><path d="M2 440Q0 420-6 410 8 418 10 436 12 416 22 406 20 424 18 440ZM574 444Q572 424 564 414 580 420 582 438 586 418 598 410 594 428 590 444ZM318 452Q316 438 310 430 322 434 324 448 328 434 338 428 334 442 330 452Z" /></g>
</svg>
