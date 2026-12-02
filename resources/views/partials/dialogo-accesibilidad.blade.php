{{--
    Diálogo de accesibilidad de la PORTADA (Explora vivo; maqueta docs/mockups/explora-vivo/portada.html, «Diálogo de
    accesibilidad»). Sustituye en `/` al panel heredado (partials/menu-accesibilidad), que siguen usando los mapas temáticos.

    Es un <dialog class="pv-dlg"> modal que abre el botón #btn_menu_accesibilidad de la barra superior
    (partials/barra-superior) a través de toggleMenuAccesibilidad() (public/js/mapa-comun.js), que delega en
    window.ExploraAccesibilidad (public/js/ev/accesibilidad-portada.js). Ese script aplica y recuerda las preferencias.

    Filas (como la maqueta):
      1. Tamaño del texto: «A−» / «A+» con el porcentaje actual (87,5 % … 150 %, escala del `font-size` de <html>).
      2. Modo dislexia (casilla): letra abierta y más espacio entre letras y palabras.
      3. Contraste alto (casilla): paneles opacos, textos oscuros y bordes marcados.
      4. «¿Primera vez aquí?»: cierra el diálogo y arranca el tour (iniciarTour('inicio'), public/driver/tutorial.js).
      5. Tu cuenta (añadido frente a la maqueta): `#pv-a11y-sesion` nace vacío y lo pinta public/mapplic/js/iniciarSesion.js
         («Iniciar sesión», o «Mi perfil» y «Cerrar sesión»). Antes esos botones vivían en el panel heredado.
    Pie: «Restablecer» (vuelve a 100 %, sin dislexia ni contraste) y «Listo» (cierra).

    Contratos que se conservan del panel heredado:
      - id="contenido_menu_accesibilidad" (lo nombra aria-controls del botón; lo vigila AccesibilidadBasicaTest).
      - #btn_aumentar_fuente, #btn_disminuir_fuente (los botones del selector de tamaño) y, en la fila de sesión,
        #btn_iniciar_sesion, #btn_perfil y #btn_cerrar_sesion (pruebas de Playwright).
--}}
<dialog class="pv-dlg" id="contenido_menu_accesibilidad" aria-labelledby="pv-a11y-titulo">
    <div class="pv-dlg__header">
        <h2 class="pv-dlg__title" id="pv-a11y-titulo" tabindex="-1" autofocus>Accesibilidad</h2>
        <button type="button" class="pv-round" data-ev-close aria-label="Cerrar accesibilidad">
            <svg class="pv-ico" aria-hidden="true"><use href="#i-close"/></svg>
        </button>
    </div>

    <div class="pv-dlg__body pv-a11y">
        <div class="pv-a11y__row" role="group" aria-labelledby="pv-size-l">
            <div>
                <p class="pv-a11y__label" id="pv-size-l">Tamaño del texto</p>
                <p class="pv-a11y__hint">Cambia el tamaño de los textos de la página.</p>
            </div>
            <div class="pv-stepper">
                <button type="button" class="pv-stepper__btn" id="btn_disminuir_fuente" aria-label="Reducir el texto">
                    <span class="pv-stepper__a pv-stepper__a--sm" aria-hidden="true">A−</span>
                </button>
                <output class="pv-stepper__out" id="pv-size-out" aria-live="polite">100 %</output>
                <button type="button" class="pv-stepper__btn" id="btn_aumentar_fuente" aria-label="Aumentar el texto">
                    <span class="pv-stepper__a" aria-hidden="true">A+</span>
                </button>
            </div>
        </div>

        <div class="pv-a11y__row">
            <div>
                <p class="pv-a11y__label" id="pv-dys-l">Modo dislexia</p>
                <p class="pv-a11y__hint" id="pv-dys-h">Letra abierta, más espacio entre letras y palabras.</p>
            </div>
            <label class="pv-check"><input type="checkbox" id="pv-dys" aria-labelledby="pv-dys-l" aria-describedby="pv-dys-h"></label>
        </div>

        <div class="pv-a11y__row">
            <div>
                <p class="pv-a11y__label" id="pv-con-l">Contraste alto</p>
                <p class="pv-a11y__hint" id="pv-con-h">Paneles opacos, textos oscuros y bordes marcados.</p>
            </div>
            <label class="pv-check"><input type="checkbox" id="pv-con" aria-labelledby="pv-con-l" aria-describedby="pv-con-h"></label>
        </div>

        <div class="pv-a11y__row">
            <div>
                <p class="pv-a11y__label">¿Primera vez aquí?</p>
                <p class="pv-a11y__hint">Un recorrido guiado por la portada.</p>
            </div>
            <button type="button" class="pv-btn pv-btn--accent" id="pv-a11y-tour">Empezar tour</button>
        </div>

        <div class="pv-a11y__row" role="group" aria-labelledby="pv-cuenta-l">
            <div>
                <p class="pv-a11y__label" id="pv-cuenta-l">Tu cuenta</p>
                <p class="pv-a11y__hint">Guarda tu progreso en los juegos y los tests.</p>
            </div>
            {{-- Lo pinta public/mapplic/js/iniciarSesion.js (cargar_opciones_accesibilidad) según la sesión. --}}
            <div class="pv-a11y__sesion" id="pv-a11y-sesion"></div>
        </div>
    </div>

    <div class="pv-dlg__footer">
        <button type="button" class="pv-btn pv-btn--ghost" id="pv-a11y-reset">Restablecer</button>
        <button type="button" class="pv-btn pv-btn--primary" data-ev-close>Listo</button>
    </div>
</dialog>
