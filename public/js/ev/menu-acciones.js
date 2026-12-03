/* ==========================================================================
   EXPLORA VIVO · public/js/ev/menu-acciones.js
   Acciones de los ítems del menú radial que no son un simple enlace.

   El partial resources/views/partials/menu-radial.blade.php marca «Test» y «Chat»
   con data-ev-accion="test" / "chat" (antes eran onclick inline). Aquí se
   registran las funciones que ejecuta EVRadial al activarlos:
     test → verTest()      (public/mapplic/js/quiz.js)
     chat → mostrarChat()  (public/mapplic/js/chat.js: este archivo NO lo toca ni lo reemplaza; el panel y su lógica viven allí)

   Orden de carga: DESPUÉS de quiz.js, chat.js y radial.js (ver layouts/sitio).
   Las funciones se buscan en window al momento del clic, no al cargar, y solo se
   llaman si existen; si no, EVRadial deja actuar al href de reserva ("#").
   ========================================================================== */
(function () {
    'use strict';

    if (!window.EVRadial || typeof window.EVRadial.registrarAccion !== 'function') return;

    /**
     * Registra una acción que delega en una función global de la página.
     * @param {string} nombre  Valor de data-ev-accion.
     * @param {string} funcion Nombre de la función global a invocar.
     */
    function delegarEn(nombre, funcion) {
        // Solo se registra si la función existe: sin registro, el enlace sigue su href y no hay error.
        if (typeof window[funcion] !== 'function') return;
        window.EVRadial.registrarAccion(nombre, function () {
            window[funcion]();
        });
    }

    delegarEn('test', 'verTest');
    delegarEn('chat', 'mostrarChat');
})();
