{{-- Logo de la portada (es el <h1>) con la mascota animada. Lo usan las dos escenas. --}}
        <h1 class="pt-marca">
            <img src="{{ asset('img/portada/logo.webp') }}" alt="Explora tu conocimiento" width="640" height="524">
            {{-- Ojos animados, encajados sobre los del logo (los mueve js/ev/portada.js). --}}
            <svg viewBox="0 0 640 524" aria-hidden="true">
                <defs>
                    <clipPath id="pt-ojo-1"><circle cx="253" cy="125" r="44" /></clipPath>
                    <clipPath id="pt-ojo-2"><circle cx="386" cy="125" r="44" /></clipPath>
                </defs>
                <g clip-path="url(#pt-ojo-1)">
                    <circle cx="253" cy="125" r="46" fill="#fff" />
                    <g class="pt-pupila">
                        <circle cx="253" cy="125" r="26" fill="#231F35" />
                        <circle cx="244" cy="115" r="9" fill="#fff" />
                    </g>
                    <rect class="pt-parpado" x="206" y="-20" width="94" height="96" fill="#FF8FB0" />
                </g>
                <g clip-path="url(#pt-ojo-2)">
                    <circle cx="386" cy="125" r="46" fill="#fff" />
                    <g class="pt-pupila">
                        <circle cx="386" cy="125" r="26" fill="#231F35" />
                        <circle cx="377" cy="115" r="9" fill="#fff" />
                    </g>
                    <rect class="pt-parpado" x="339" y="-20" width="94" height="96" fill="#FF8FB0" />
                </g>
            </svg>
        </h1>
