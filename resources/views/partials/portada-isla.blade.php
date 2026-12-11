{{--
    Escena «isla» de la portada: el mapa de Colombia como una isla en el mar, y las dos opciones como islitas con faro.
    El mar (olas y espuma en las tres costas) lo dibuja `js/ev/portada-mar.js` en el <canvas>; sin WebGL o sin JavaScript queda
    un degradado. Estilos: `css/portada-isla.css`. La otra escena es `partials/portada-minimalista`.
--}}
        <div class="pt-mar" aria-hidden="true">
            <canvas class="pt-mar__olas" data-costa="{{ asset('img/portada/costa.png') }}"></canvas>
        </div>

        <div class="pt-ballena" aria-hidden="true">
            <svg viewBox="0 0 220 110">
                <path fill="#1F4E85" d="M8 84C24 30 92 4 146 22 176 32 190 52 196 72L218 66C214 82 206 92 194 94 184 98 172 108 160 106 164 96 172 88 180 82 168 62 150 56 132 58 92 62 60 92 34 98 18 100 6 96 8 84Z" />
                <path fill="#D5EAF6" d="M8 84C8 98 22 101 36 97 62 90 92 62 132 58 100 50 50 66 8 84Z" />
                <path fill="#173C69" d="M92 62C86 80 90 96 104 106 112 92 112 76 108 60Z" />
                <circle cx="42" cy="66" r="4" fill="#0C1B30" />
            </svg>
        </div>
        <div class="pt-barco" aria-hidden="true">
            <svg viewBox="0 0 140 90">
                <path fill="#fff" opacity=".7" d="M8 70Q70 84 136 68L150 78Q70 92-8 80Z" />
                <path fill="#E23D3D" d="M8 52H132C130 68 122 76 112 76H34C20 76 12 66 8 52Z" />
                <path fill="#fff" d="M8 52H132L130 59H11Z" />
                <rect x="30" y="34" width="66" height="18" rx="4" fill="#FFD234" />
                <rect x="38" y="18" width="42" height="17" rx="4" fill="#fff" />
                <g fill="#2A78B8">
                    <circle cx="46" cy="27" r="4" /><circle cx="59" cy="27" r="4" /><circle cx="72" cy="27" r="4" />
                    <rect x="38" y="39" width="9" height="8" rx="2" /><rect x="53" y="39" width="9" height="8" rx="2" />
                    <rect x="68" y="39" width="9" height="8" rx="2" />
                </g>
                <path d="M104 52V10" stroke="#6A3713" stroke-width="3" />
                <path fill="#FFD234" d="M106 10H130V18H106Z" />
                <path fill="#1D4FA8" d="M106 18H130V22H106Z" />
                <path fill="#D7263D" d="M106 22H130V26H106Z" />
            </svg>
        </div>

        <div class="pt-mapa" aria-hidden="true">
            <img src="{{ asset('img/portada/mapa.webp') }}" alt="" width="920" height="1200" fetchpriority="high">
        </div>

        <p class="pt-globo" aria-hidden="true">¡Hola! ¿Qué lugar de Colombia quieres descubrir?</p>

        <ul class="pt-cartas" role="list">
            @foreach ([
                ['explora', '/explora', 'Explora', 'Descubre Colombia', '¡Vamos! Elige un departamento y descubre su historia.'],
                ['explorador', '/admin', 'Administrador', 'Gestiona contenidos', 'Por aquí se preparan los contenidos.'],
            ] as [$id, $ruta, $nombre, $texto, $dice])
                <li>
                    <a class="pt-faro pt-faro--{{ $id }}" id="tarjeta-{{ $id }}" href="{{ url($ruta) }}"
                        data-dice="{{ $dice }}">
                        <svg class="pt-faro__isla" viewBox="0 0 420 560" aria-hidden="true">
                            <defs>
                                <clipPath id="pt-torre-{{ $id }}"><path d="M172 170H248L268 424Q220 440 152 424Z" /></clipPath>
                                <linearGradient id="pt-sombra-{{ $id }}">
                                    <stop stop-color="#fff" stop-opacity=".35" />
                                    <stop offset=".45" stop-color="#fff" stop-opacity="0" />
                                    <stop offset="1" stop-color="#0B1C40" stop-opacity=".34" />
                                </linearGradient>
                                <radialGradient id="pt-haz-{{ $id }}" gradientUnits="userSpaceOnUse" cx="210" cy="138" r="430">
                                    <stop stop-color="#FFF6B8" stop-opacity=".9" />
                                    <stop offset=".5" stop-color="#FFF6B8" stop-opacity=".35" />
                                    <stop offset="1" stop-color="#FFF6B8" stop-opacity="0" />
                                </radialGradient>
                                <radialGradient id="pt-luz-{{ $id }}">
                                    <stop offset=".2" stop-color="#FFF6B8" />
                                    <stop offset="1" stop-color="#FFF3A6" stop-opacity="0" />
                                </radialGradient>
                            </defs>

                            {{-- Islita: acantilado, arena y hierba (mismos tonos que el borde del mapa) --}}
                            <path fill="#A87F45" d="M14 462C14 420 70 384 130 378 200 366 290 368 344 390 392 408 412 436 406 470 400 512 320 548 212 548 100 548 20 512 14 462Z" />
                            <path fill="#C99D5C" d="M14 452C14 410 70 376 130 370 200 358 290 360 344 382 392 400 412 428 406 460 400 502 320 534 212 534 100 534 20 502 14 452Z" />
                            <path fill="#F6DFA4" d="M14 440C14 398 70 366 130 360 200 348 290 350 344 372 392 390 412 418 406 448 400 488 320 518 212 518 100 518 20 490 14 440Z" />
                            <path fill="#3E9E3C" d="M50 434C52 402 96 380 146 374 214 364 280 368 324 386 360 400 376 420 370 440 360 472 290 490 210 490 120 490 52 470 50 434Z" />
                            <path fill="#63C04B" d="M50 426C52 394 96 374 146 368 214 358 280 362 324 380 360 394 376 412 370 432 360 464 290 480 210 480 120 480 52 462 50 426Z" />
                            <path fill="#8AD85F" opacity=".7" d="M84 414C98 392 140 380 184 378 150 392 118 404 108 426 96 430 82 426 84 414Z" />

                            @if ($id === 'explora')
                                {{-- Palma y carpa de exploradores --}}
                                <g class="pt-faro__palma">
                                    <path d="M84 424Q78 360 98 300" fill="none" stroke="#9A6A38" stroke-width="13" stroke-linecap="round" />
                                    <g fill="#2E9B3C">
                                        <path d="M98 302C70 272 34 276 18 304 46 294 72 298 98 302Z" />
                                        <path d="M98 302C84 264 50 246 26 256 56 264 80 282 98 302Z" />
                                        <path d="M98 302C92 340 70 356 48 356 62 340 78 320 98 302Z" />
                                    </g>
                                    <g fill="#55BF4C">
                                        <path d="M98 302C96 262 116 240 144 240 130 256 112 276 98 302Z" />
                                        <path d="M98 302C124 276 152 282 164 308 140 298 118 298 98 302Z" />
                                        <path d="M98 302C122 308 138 330 136 352 122 336 110 318 98 302Z" />
                                    </g>
                                    <circle cx="94" cy="310" r="8" fill="#7A4A22" /><circle cx="106" cy="312" r="7" fill="#8F5A2C" />
                                </g>
                                <path fill="#FF8A2B" d="M324 376L282 440H366Z" />
                                <path fill="#E26A12" d="M324 376L366 440H388L336 378Z" />
                                <path fill="#5B2B0D" d="M324 396L308 440H340Z" />
                            @else
                                {{-- Casita del farero y arbustos --}}
                                <path fill="#FFF6E2" d="M294 392H366V440H294Z" />
                                <path fill="#E4D4B2" d="M350 392H376V436L350 440Z" />
                                <path fill="#F0682F" d="M284 396L306 358H362L386 392 376 398H290Z" />
                                <path fill="#7A4A22" d="M304 410H322V440H304Z" />
                                <path fill="#3BA7E0" d="M332 408H350V424H332Z" />
                                <g fill="#2E9B3C"><circle cx="84" cy="418" r="24" /><circle cx="112" cy="424" r="20" /></g>
                                <g fill="#55BF4C"><circle cx="78" cy="410" r="16" /><circle cx="110" cy="416" r="12" /></g>
                            @endif

                            {{-- Haz de luz: barre el mar de lado a lado --}}
                            <g class="pt-faro__haz" fill="url(#pt-haz-{{ $id }})"><path d="M210 130L660 60V216L210 146Z" /></g>

                            {{-- Torre --}}
                            <ellipse cx="222" cy="430" rx="86" ry="18" fill="#1D5A2A" opacity=".45" />
                            <g clip-path="url(#pt-torre-{{ $id }})">
                                <path fill="#fff" d="M140 160H280V450H140Z" />
                                <path class="pt-faro__color" d="M140 166H280V204H140ZM140 374H280V450H140ZM140 244H280V332H140Z" />
                                <path fill="url(#pt-sombra-{{ $id }})" d="M150 160H270V450H150Z" />
                            </g>
                            <path fill="#4A2A12" d="M196 432V404Q210 386 224 404V432Z" />

                            {{-- Linterna, balcón y cúpula --}}
                            <path fill="#2B3350" d="M158 164H262L254 180H166Z" />
                            <path d="M162 164V148M178 164V148M242 164V148M258 164V148M160 148H260" fill="none" stroke="#2B3350" stroke-width="5" stroke-linecap="round" />
                            <path fill="#FFE98A" d="M184 112H236V164H184Z" />
                            <circle class="pt-faro__luz" cx="210" cy="138" r="72" fill="url(#pt-luz-{{ $id }})" opacity=".75" />
                            <circle cx="210" cy="138" r="15" fill="#fff" />
                            <path d="M184 112V164M210 112V164M236 112V164" stroke="#2B3350" stroke-width="4" opacity=".75" />
                            <path class="pt-faro__color" d="M172 114Q176 74 210 68 244 74 248 114Z" />
                            <path fill="#fff" opacity=".3" d="M182 108Q184 82 206 74 196 90 196 108Z" />
                            <path class="pt-faro__color" d="M205 70V50H215V70Z" /><circle cx="210" cy="46" r="8" fill="#FFD234" />

                            {{-- Emblema --}}
                            <g class="pt-faro__emblema">
                                <circle cx="210" cy="286" r="76" fill="#fff" />
                                <circle class="pt-faro__color" cx="210" cy="286" r="67" />
                                <path fill="#fff" opacity=".2" d="M150 270A62 62 0 0 1 270 270Q210 240 150 270Z" />
                                @if ($id === 'explora')
                                    <image href="{{ asset('img/portada/silueta.webp') }}" x="162" y="232" width="96" height="108" />
                                @else
                                    <g class="pt-faro__engranaje">
                                        <g fill="#fff">
                                            @foreach ([0, 45, 90, 135] as $giro)
                                                <rect x="200" y="238" width="20" height="96" rx="5" transform="rotate({{ $giro }} 210 286)" />
                                            @endforeach
                                            <circle cx="210" cy="286" r="37" />
                                        </g>
                                        <circle class="pt-faro__color" cx="210" cy="286" r="15" />
                                    </g>
                                @endif
                            </g>
                        </svg>
                        <span class="pt-faro__letrero">
                            <span class="pt-faro__nombre">{{ $nombre }}</span>
                            <span class="pt-faro__texto">{{ $texto }}</span>
                        </span>
                    </a>
                </li>
            @endforeach
        </ul>

        @foreach (range(1, 3) as $n)
            <div class="pt-nubarron pt-nubarron--{{ $n }}" aria-hidden="true"><i></i><i></i></div>
        @endforeach
