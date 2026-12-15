{{--
    Panel del chat (#chat), Explora vivo: panel lateral derecho, NO modal (el mapa sigue usable mientras está abierto).

    Piel: public/css/ev/piel-portada.css §9 (prefijo `pv-chat`, todo bajo `.ev-piel`; la portada y los mapas temáticos
    llevan esa clase en <body>). Lógica: public/mapplic/js/chat.js (mostrarChat / cerrarChat / minimizarChat, globales).
    Datos: POST /api/v1/chat vía window.ExploraApi.peticion (public/js/explora-api.js).

    Estado: oculto con el atributo `hidden`; abierto = sin `hidden` y con la clase `is-open` (la pone chat.js).

    Contrato que se conserva (tests/Feature/InicioTest.php, tests/Browser/menu-radial.spec.js):
      · id="chat", ids #message_input y #enviar_mensaje y el texto onclick="minimizarChat()".
      · El menú radial (partials/menu-radial, id="circularMenu") NO se toca: mostrarChat() sigue alternando su clase `active`.

    Parámetro `$chatCompleto`: ya no distingue variantes (antes la portada y los mapas temáticos tenían barras distintas).
    Se acepta y se ignora para no romper las inclusiones existentes (`@include('partials.chat', ['chatCompleto' => true])`).

    Los mensajes se crean por DOM en chat.js (textContent): aquí solo va el esqueleto. No hay bienvenida ni botones de
    ejemplo: el panel abre vacío para no condicionar lo que el niño escriba.
--}}
<section id="chat" class="pv-chat" role="dialog" aria-modal="false" aria-labelledby="pv-chat-titulo" hidden>
    <header class="pv-chat__head">
        <h2 id="pv-chat-titulo" class="pv-chat__title">Chat</h2>
        <div class="pv-chat__tools">
            <button type="button" class="pv-round pv-chat__min" aria-label="Minimizar chat" onclick="minimizarChat()">–</button>
            <button type="button" class="pv-round" aria-label="Cerrar chat" onclick="cerrarChat()">
                <svg class="pv-ico" aria-hidden="true" focusable="false"><use href="#i-close"/></svg>
            </button>
        </div>
    </header>

    <ul class="pv-chat__msgs" role="log" aria-live="polite" aria-relevant="additions" tabindex="0" aria-label="Mensajes del chat"></ul>

    <form class="pv-chat__form" id="pv-chat-form" action="#">
        <input type="text" id="message_input" class="pv-chat__input" maxlength="300" autocomplete="off"
               placeholder="Escribe un mensaje…" aria-label="Escribe un mensaje" enterkeyhint="send" />
        <button type="button" id="enviar_mensaje" class="pv-btn pv-btn--primary pv-chat__send">Enviar</button>
    </form>
</section>
