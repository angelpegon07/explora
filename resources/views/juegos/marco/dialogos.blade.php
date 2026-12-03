{{--
    Marco de los juegos, diálogos nativos <dialog> comunes (los abre js/ev/ui.js o public/juegos/js/pantalla_completa.js).
    Los incluye layouts/juego.blade.php DESPUÉS de <main>. Maqueta: docs/mockups/explora-vivo/juego.html (#dlg-fs y el selector de mundo).

    #dlg-mundo   elegir mundo (6 paisajes). Cada botón lleva `data-world` (id), `data-cat` (color del chip) y `data-img` (fondo real
                 que ya usa algún juego; ver «mundos» en js/ev/marco-juego.js). Clave de localStorage: `ev-juego-mundo`.
    #dlg-fs      aviso de pantalla completa (sustituye al SweetAlert de antes). Clave «No volver a preguntar»: `ev-juego-fs-nopreguntar`.
--}}
{{-- ===== Elegir mundo ===== --}}
<dialog class="ev-dialog ev-dialog--center jv-mundo" id="dlg-mundo" aria-labelledby="mundo-title" aria-describedby="mundo-desc">
    <div class="ev-dialog__header">
        <h2 class="ev-dialog__title" id="mundo-title">Elige tu mundo</h2>
    </div>
    <div class="ev-dialog__body ev-stack">
        <p id="mundo-desc">Cambia el paisaje de fondo de tus juegos. Las reglas son las mismas.</p>
        <div class="ev-chips jv-worlds jv-worlds--center" role="group" aria-label="Mundo del juego">
            @foreach ([
                ['desierto', 'Desierto', 8, 'juegos/juegos/completa/fondo.webp'],
                ['playa', 'Playa', 3, 'juegos/juegos/juego_ahorcado/fondo.webp'],
                ['espacio', 'Espacio', 6, 'juegos/juegos/laberinto/css/fondo.webp'],
                ['pradera', 'Pradera', 9, 'juegos/juegos/sopa_letras/images/fondo.webp'],
                ['aula', 'Aula', 5, 'juegos/juegos/banderas-color/assets/fondo.png'],
                ['montana', 'Montaña', 11, 'juegos/juegos/arrastra/img/fondo.png'],
            ] as [$id, $nombre, $cat, $imagen])
                <button type="button" class="ev-chip" data-world="{{ $id }}" data-cat="{{ $cat }}" data-img="{{ asset($imagen) }}" aria-pressed="false">{{ $nombre }}</button>
            @endforeach
        </div>
    </div>
    <div class="ev-dialog__footer">
        <button type="button" class="ev-btn" data-ev-close autofocus>Listo</button>
    </div>
</dialog>

{{-- ===== Pantalla completa ===== --}}
<dialog class="ev-dialog ev-dialog--center jv-fsd" id="dlg-fs" aria-labelledby="fs-title" aria-describedby="fs-desc">
    <div class="ev-dialog__header"><h2 class="ev-dialog__title" id="fs-title">Activa el modo pantalla completa</h2></div>
    <div class="ev-dialog__body ev-stack">
        <span class="jv-fsd__icon" aria-hidden="true"><svg class="ev-icon ev-icon--lg" focusable="false"><use href="#i-fullscreen"/></svg></span>
        <p id="fs-desc">Verás el juego más grande y sin distracciones. Puedes salir cuando quieras con la tecla <kbd>Esc</kbd>.</p>
        <label class="ev-check jv-fsd__check"><input type="checkbox" id="fs-nomore"><span>No volver a preguntar</span></label>
    </div>
    <div class="ev-dialog__footer">
        <button type="button" class="ev-btn ev-btn--ghost" id="fs-no">No, gracias</button>
        <button type="button" class="ev-btn" id="fs-yes" autofocus>¡Sí, vamos!</button>
    </div>
</dialog>
