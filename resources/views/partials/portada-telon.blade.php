{{--
    Telón de la portada: evita el parpadeo blanco al entrar. Va EN LÍNEA y es lo primero del <head> para que el navegador pinte
    el color de la escena en cuanto llega el HTML, sin esperar hojas de estilos ni imágenes; por eso las hojas de la portada se
    enlazan dentro del <body> (ahí no detienen el primer pintado).
    `js/ev/portada.js` pone `pt-lista` en <html> cuando la escena está completa y el telón se desvanece. Si el script no llega a
    ejecutarse, se quita solo a los 4 s.
--}}
    <style>
        html { background: #5CC6F5; }
        body.pt-page { margin: 0; }
        body.pt-page::before {
            content: "";
            position: fixed;
            inset: 0;
            z-index: 2147483647;
            pointer-events: none;
            background: {{ [
                'isla' => 'radial-gradient(60vh 52vh at 50% 64%, #6FE0DC, #1FB4D8 45%, #0B74BE 78%, #08529B)',
                'desierto' => 'linear-gradient(#3DA8EE, #8FD3F4 42%, #FFE6B8 72%, #FFD49A)',
                'llanos' => 'linear-gradient(#4A86E0, #8FB6F0 30%, #F8B4A8 58%, #FFD596 80%, #FFE6B4)',
                'amazonia' => 'linear-gradient(#5EC8E8, #A8E4EE 50%, #E4F6EC)',
            ][$escena] ?? 'linear-gradient(#2FB1F5, #86DAF8 50%, #DDF8FB)' }};
            animation: pt-telon .5s ease 4s forwards;
        }
        html[data-theme="dark"] body.pt-page::before { filter: brightness(.5); }
        @media (prefers-color-scheme: dark) {
            html:not([data-theme="light"]) body.pt-page::before { filter: brightness(.5); }
        }
        /* Transparente y no oculta: así no se dibuja todavía, pero el teclado ya puede llegar a los enlaces */
        .pt-main { opacity: 0; animation: pt-escena 1ms linear 4s forwards; }
        html.pt-monta .pt-main { opacity: 1; animation: none; }
        html.pt-lista body.pt-page::before { animation: pt-telon .5s ease forwards; }
        @keyframes pt-telon { to { opacity: 0; visibility: hidden; } }
        @keyframes pt-escena { to { opacity: 1; } }
    </style>
