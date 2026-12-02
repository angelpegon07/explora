{{--
    Aviso inicial de la PORTADA: «Explora a pantalla completa» (Explora vivo, portada tanda 1; maqueta portada.html l.156-167).
    Sustituye al modal de Bootstrap de partials/modal-pantalla-completa (que siguen usando los mapas temáticos).

    DECISIÓN sobre #myModal: el contenedor conserva id="myModal". Así el contrato de ids de la portada no cambia
    (InicioTest, mapa-comun.js y las pruebas siguen encontrando el id) pero YA NO ES un modal: es un aviso no bloqueante
    (sin fondo oscuro, sin atrapar el foco) de vidrio, arriba a la derecha bajo la barra superior. Nace `hidden` y lo
    muestra public/js/ev/aviso-inicio.js salvo que el usuario marcara «No mostrar más» (localStorage 'ev-pv-welcome').
    Se coloca justo tras la barra superior para que el orden de tabulación lo alcance pronto.
    Accesibilidad: role="region" con nombre (aria-labelledby) y aria-live="polite"; Escape lo cierra.
--}}
<section class="pv-welcome" id="myModal" role="region" aria-labelledby="pv-welcome-t" aria-live="polite" hidden>
    <p class="pv-welcome__title" id="pv-welcome-t">
        <svg class="pv-ico" aria-hidden="true"><use href="#i-fullscreen"/></svg> Explora a pantalla completa
    </p>
    <div class="pv-welcome__actions">
        <button type="button" class="pv-btn pv-btn--primary" id="pv-w-fs">Activar</button>
        <button type="button" class="pv-btn pv-btn--secondary" id="pv-w-tour">Tour</button>
        <button type="button" class="pv-btn pv-btn--ghost" id="pv-w-later">Ahora no</button>
    </div>
    <label class="pv-welcome__never"><input type="checkbox" id="pv-w-never"> <span>No mostrar más</span></label>
</section>
