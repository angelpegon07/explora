{{--
    Secciones comunes de los juegos nuevos (Parejas, Ordena la historia, Clasifica al vuelo, Descubre el pueblo): elegir categoría, elegir nivel y resultados.
    Las pinta y las alterna public/juegos/js/ev-partida.js (clase `oculto`); la piel es css/ev/piel-juego-nuevos.css.
    Cada vista añade, junto a este parcial, su propia sección #seccion-juego (con `oculto`).

    Variables: $intro (texto bajo «Selecciona una categoría»; vacío = sin texto), $introNivel (texto bajo «Selecciona un nivel»).
    Sin salida sin escapar y sin datos del servidor: todo es texto estático.
--}}
{{-- Oculta al cargar: ev-partida.js la muestra tras el aviso de pantalla completa (si no, se veía vacía y luego volvía a salir). --}}
<section id="seccion-categorias" class="seccion jv-prep oculto" aria-labelledby="np-titulo-categorias">
    <div class="jv-prep__panel ev-glass ev-glass--strong">
        <header class="jv-prep__head">
            <p class="ev-eyebrow">Prepárate</p>
            <h2 id="np-titulo-categorias">Selecciona una categoría</h2>
            @if (($intro ?? '') !== '')
                <p class="ev-soft">{{ $intro }}</p>
            @endif
        </header>
        <div id="categorias-container" class="jv-choices jv-choices--cat" role="group" aria-labelledby="np-titulo-categorias"></div>
        <div class="jv-prep__actions">
            <a class="ev-btn ev-btn--secondary" href="{{ url('/juegos') }}">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver al portal
            </a>
        </div>
    </div>
</section>

<section id="seccion-niveles" class="seccion jv-prep oculto" aria-labelledby="np-titulo-niveles">
    <div class="jv-prep__panel ev-glass ev-glass--strong">
        <header class="jv-prep__head">
            <p class="ev-eyebrow">Un paso más</p>
            <h2 id="np-titulo-niveles">Selecciona un nivel</h2>
            <p class="ev-soft">{{ $introNivel }}</p>
        </header>
        <div id="niveles-container" class="jv-choices jv-choices--2" role="group" aria-labelledby="np-titulo-niveles"></div>
    </div>
</section>

<section id="seccion-resultados" class="seccion jv-prep oculto" aria-labelledby="np-titulo-resultados">
    <div class="jv-prep__panel ev-glass ev-glass--strong np-resultados">
        <h2 id="np-titulo-resultados">¡Juego terminado!</h2>
        <p id="np-resultado-texto" class="np-resultado-texto" role="status"></p>
        <div class="jv-prep__actions">
            <button id="np-jugar-de-nuevo" type="button" class="ev-btn ev-btn--lg">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-refresh"/></svg> Jugar de nuevo
            </button>
            <a class="ev-btn ev-btn--secondary ev-btn--lg" href="{{ url('/juegos') }}">
                <svg class="ev-icon" aria-hidden="true" focusable="false"><use href="#i-back"/></svg> Volver
            </a>
        </div>
    </div>
</section>
