<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    {{-- Módulo público /Explorar (estudiantes, sin cuenta ni sesión): sus rutas se registran SIN sesión ni CSRF (routes/admin.php), por eso no hay meta csrf-token ni cabecera X-CSRF-TOKEN; son consultas de solo lectura. --}}
    <title>Explora Colombia</title>

    <link rel="icon" href="{{ asset('app-assets/images/Isotipo.png') }}">
    <link rel="stylesheet" href="{{ asset('app-assets/fonts/Poppins.css') }}">

    <style>
        /* ------------------------------------------------------------------
           Explorador de Colombia

           Mapa a la izquierda, panel del departamento a la derecha. En un
           portátil ambos caben a la vez, que es justo la ventaja frente a
           una pantalla de móvil: se señala en el mapa sin perder de vista
           la ficha.
           ------------------------------------------------------------------ */

        @font-face {
            font-family: 'Happy_Kiddy';
            src: url('{{ asset('app-assets/fonts/Happy_Kiddy.ttf') }}') format('truetype');
            font-display: swap;
        }

        :root {
            --fondo-1: #131A3A;
            --fondo-2: #1E2A5A;
            --fondo-3: #2B1F55;
            --panel: rgba(255, 255, 255, .07);
            --panel-borde: rgba(255, 255, 255, .15);
            --texto: #fff;
            --texto-tenue: rgba(255, 255, 255, .68);
            --amarillo: #FCCD06;
            --turquesa: #0ADEBF;
            --radio: 20px;
        }

        * {
            box-sizing: border-box;
        }

        html, body {
            margin: 0;
            padding: 0;
        }

        body {
            min-height: 100vh;
            font-family: 'Poppins', 'Segoe UI', system-ui, sans-serif;
            color: var(--texto);
            background:
                radial-gradient(ellipse 80% 60% at 15% 0%, rgba(28, 146, 210, .34), transparent 60%),
                radial-gradient(ellipse 70% 55% at 85% 10%, rgba(123, 97, 201, .32), transparent 62%),
                linear-gradient(160deg, var(--fondo-1) 0%, var(--fondo-2) 50%, var(--fondo-3) 100%);
            background-attachment: fixed;
        }

        /* ------------------------------ Cabecera ------------------------------ */

        .barra {
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 16px 26px;
            border-bottom: 1px solid var(--panel-borde);
            background: rgba(0, 0, 0, .18);
        }

        .barra img {
            width: 42px;
            height: 42px;
            object-fit: contain;
        }

        .barra h1 {
            font-family: 'Happy_Kiddy', 'Poppins', sans-serif;
            font-size: 1.7rem;
            margin: 0;
            color: var(--amarillo);
            letter-spacing: .5px;
        }

        .barra .cuenta {
            margin-left: auto;
            font-size: .85rem;
            color: var(--texto-tenue);
        }

        .volver-inicio {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 8px 16px;
            border-radius: 999px;
            border: 1px solid var(--panel-borde);
            background: var(--panel);
            color: var(--texto);
            text-decoration: none;
            font-size: .86rem;
            font-weight: 600;
        }

        .volver-inicio:hover {
            background: rgba(255, 255, 255, .16);
        }

        /* ------------------------------ Disposición ---------------------------- */

        .tablero {
            display: grid;
            grid-template-columns: minmax(380px, 1fr) minmax(360px, 460px);
            gap: 24px;
            padding: 24px 26px 36px;
            max-width: 1420px;
            margin: 0 auto;
            align-items: start;
        }

        .zona-mapa {
            position: relative;
            background: var(--panel);
            border: 1px solid var(--panel-borde);
            border-radius: var(--radio);
            padding: 18px;
        }

        /* ------------------------------- El mapa ------------------------------- */

        .mapa-colombia {
            display: block;
            width: 100%;
            height: auto;
            max-height: 74vh;
            margin: 0 auto;
        }

        .mapa-colombia path {
            stroke: rgba(10, 16, 40, .85);
            stroke-width: 1.1;
            stroke-linejoin: round;
            cursor: pointer;
            transition: filter .18s ease, opacity .18s ease;
        }

        .mapa-colombia path:hover {
            filter: brightness(1.28);
        }

        .mapa-colombia path:focus-visible {
            outline: 2px solid var(--amarillo);
            outline-offset: 2px;
        }

        /* Al elegir una región, los demás departamentos se apagan. */
        .mapa-colombia.filtrado path:not(.resaltado) {
            opacity: .22;
        }

        .mapa-colombia path.activo {
            stroke: #fff;
            stroke-width: 2.4;
            filter: brightness(1.3);
        }

        /* --------------------------- Leyenda de regiones ----------------------- */

        .leyenda {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-top: 16px;
        }

        .chip-region {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 7px 14px;
            border-radius: 999px;
            border: 1px solid var(--panel-borde);
            background: rgba(255, 255, 255, .05);
            color: var(--texto);
            font: inherit;
            font-size: .82rem;
            font-weight: 600;
            cursor: pointer;
            transition: background .18s ease;
        }

        .chip-region:hover {
            background: rgba(255, 255, 255, .14);
        }

        .chip-region[aria-pressed="true"] {
            background: rgba(255, 255, 255, .2);
            border-color: rgba(255, 255, 255, .45);
        }

        .punto {
            width: 11px;
            height: 11px;
            border-radius: 50%;
            flex-shrink: 0;
        }

        .chip-region small {
            color: var(--texto-tenue);
            font-weight: 500;
        }

        /* ------------------------------ Panel lateral -------------------------- */

        .panel {
            background: var(--panel);
            border: 1px solid var(--panel-borde);
            border-radius: var(--radio);
            padding: 22px;
            position: sticky;
            top: 24px;
            max-height: calc(100vh - 48px);
            overflow-y: auto;
        }

        .panel-vacio {
            text-align: center;
            padding: 40px 10px;
            color: var(--texto-tenue);
        }

        .panel-vacio strong {
            display: block;
            color: var(--texto);
            font-size: 1.05rem;
            margin-bottom: 8px;
        }

        .dep-nombre {
            font-size: 1.5rem;
            font-weight: 700;
            margin: 0 0 4px;
            line-height: 1.25;
        }

        .dep-meta {
            margin: 0 0 16px;
            font-size: .88rem;
            color: var(--texto-tenue);
        }

        .etiqueta-region {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 999px;
            font-size: .76rem;
            font-weight: 700;
            color: #14203f;
            margin-bottom: 14px;
        }

        /* Pestañas de categoría */
        .pestanas {
            display: flex;
            flex-wrap: wrap;
            gap: 7px;
            margin-bottom: 16px;
        }

        .pestana {
            padding: 8px 14px;
            border-radius: 10px;
            border: 1px solid var(--panel-borde);
            background: rgba(255, 255, 255, .05);
            color: var(--texto);
            font: inherit;
            font-size: .83rem;
            font-weight: 600;
            cursor: pointer;
        }

        .pestana:hover:not(:disabled) {
            background: rgba(255, 255, 255, .14);
        }

        .pestana[aria-selected="true"] {
            background: var(--turquesa);
            border-color: var(--turquesa);
            color: #04433b;
        }

        .pestana:disabled {
            opacity: .32;
            cursor: not-allowed;
        }

        .pestana .n {
            opacity: .75;
            font-weight: 500;
        }

        /* Lista de fichas */
        .lista {
            list-style: none;
            margin: 0;
            padding: 0;
            display: flex;
            flex-direction: column;
            gap: 7px;
        }

        .lista button {
            width: 100%;
            text-align: left;
            padding: 11px 14px;
            border-radius: 11px;
            border: 1px solid transparent;
            background: rgba(255, 255, 255, .06);
            color: var(--texto);
            font: inherit;
            font-size: .9rem;
            cursor: pointer;
            transition: background .15s ease;
        }

        .lista button:hover {
            background: rgba(255, 255, 255, .15);
            border-color: var(--panel-borde);
        }

        .cargando {
            padding: 22px 0;
            text-align: center;
            color: var(--texto-tenue);
            font-size: .88rem;
        }

        /* ------------------------------- Ficha ------------------------------- */

        .velo {
            position: fixed;
            inset: 0;
            z-index: 50;
            display: none;
            place-items: center;
            padding: 24px;
            background: rgba(8, 12, 30, .76);
            backdrop-filter: blur(3px);
        }

        .velo.abierto {
            display: grid;
        }

        .ficha {
            background: #fff;
            color: #26304d;
            border-radius: var(--radio);
            max-width: 780px;
            width: 100%;
            max-height: 88vh;
            overflow-y: auto;
            padding: 28px 30px;
            box-shadow: 0 30px 70px rgba(0, 0, 0, .5);
        }

        .ficha-cabecera {
            display: flex;
            align-items: flex-start;
            gap: 14px;
            margin-bottom: 18px;
        }

        .ficha h2 {
            margin: 0;
            font-size: 1.4rem;
            line-height: 1.3;
            flex: 1;
        }

        .cerrar {
            border: 0;
            background: #eef1f7;
            color: #26304d;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            font-size: 1.2rem;
            line-height: 1;
            cursor: pointer;
            flex-shrink: 0;
        }

        .cerrar:hover {
            background: #dfe4ee;
        }

        /* El contenido llega como HTML del editor, con estilos en línea y
           anchos fijos: se acotan para que no desborden la ventana. */
        .ficha-cuerpo {
            font-size: .95rem;
            line-height: 1.65;
        }

        .ficha-cuerpo img {
            max-width: 100% !important;
            height: auto !important;
            border-radius: 12px;
            display: block;
            margin: 14px auto;
        }

        .ficha-cuerpo table {
            max-width: 100%;
            display: block;
            overflow-x: auto;
        }

        @media (max-width: 980px) {
            .tablero {
                grid-template-columns: 1fr;
            }

            .panel {
                position: static;
                max-height: none;
            }

            .mapa-colombia {
                max-height: 56vh;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .mapa-colombia path,
            .chip-region,
            .lista button {
                transition: none;
            }
        }

        /* ------------------------------------------------------------------
           El reto: lo que convierte la consulta en recorrido.
           ------------------------------------------------------------------ */

        /* Marcador de avance en la barra superior. */
        .avance {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-left: auto;
            padding: 7px 14px;
            border: 1px solid var(--panel-borde);
            border-radius: 999px;
            background: var(--panel);
            font-size: .82rem;
            white-space: nowrap;
        }

        .avance-barra {
            position: relative;
            width: 92px;
            height: 6px;
            border-radius: 3px;
            overflow: hidden;
            background: rgba(255, 255, 255, .16);
        }

        .avance-relleno {
            position: absolute;
            inset: 0 auto 0 0;
            width: 0;
            border-radius: 3px;
            background: linear-gradient(90deg, var(--turquesa), var(--amarillo));
            transition: width .5s ease;
        }

        .avance strong {
            color: var(--amarillo);
            font-weight: 600;
        }

        /* Llamada al reto dentro del panel del departamento. */
        .reto-llamada {
            display: flex;
            align-items: center;
            gap: 14px;
            margin: 18px 0 4px;
            padding: 14px 16px;
            border: 1px solid var(--panel-borde);
            border-radius: 14px;
            background: linear-gradient(135deg, rgba(10, 222, 191, .14), rgba(252, 205, 6, .10));
        }

        .reto-llamada .texto {
            flex: 1;
            min-width: 0;
            font-size: .84rem;
            line-height: 1.45;
            color: var(--texto-tenue);
        }

        .reto-llamada .texto b {
            display: block;
            margin-bottom: 2px;
            color: var(--texto);
            font-size: .95rem;
            font-weight: 600;
        }

        .boton-reto {
            flex-shrink: 0;
            padding: 10px 18px;
            border: 0;
            border-radius: 999px;
            background: var(--amarillo);
            color: #22304F;
            font: inherit;
            font-weight: 600;
            font-size: .85rem;
            cursor: pointer;
            transition: transform .18s ease, box-shadow .18s ease;
        }

        .boton-reto:hover {
            transform: translateY(-1px);
            box-shadow: 0 6px 18px rgba(252, 205, 6, .3);
        }

        .boton-reto:disabled {
            opacity: .5;
            cursor: not-allowed;
            transform: none;
            box-shadow: none;
        }

        .sello-conquistado {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            margin: 18px 0 4px;
            padding: 9px 15px;
            border: 1px solid rgba(10, 222, 191, .5);
            border-radius: 999px;
            background: rgba(10, 222, 191, .14);
            color: var(--turquesa);
            font-size: .84rem;
            font-weight: 600;
        }

        /* --- Pantalla del reto, dentro del velo ------------------------- */
        .reto {
            width: min(680px, 100%);
            max-height: 88vh;
            display: flex;
            flex-direction: column;
            border: 1px solid var(--panel-borde);
            border-radius: var(--radio);
            background: linear-gradient(165deg, #1B2550, #241C4B);
            box-shadow: 0 30px 80px rgba(0, 0, 0, .55);
            overflow: hidden;
        }

        .reto-cabecera {
            display: flex;
            align-items: center;
            gap: 14px;
            padding: 18px 22px;
            border-bottom: 1px solid var(--panel-borde);
        }

        .reto-cabecera h2 {
            flex: 1;
            margin: 0;
            font-size: 1.05rem;
            font-weight: 600;
        }

        .reto-paso {
            padding: 5px 12px;
            border-radius: 999px;
            background: rgba(255, 255, 255, .1);
            font-size: .78rem;
            color: var(--texto-tenue);
            white-space: nowrap;
        }

        .reto-cuerpo {
            flex: 1;
            padding: 22px;
            overflow-y: auto;
        }

        .reto-enunciado {
            margin: 0 0 20px;
            font-size: 1.12rem;
            line-height: 1.5;
            font-weight: 500;
        }

        .reto-opciones {
            display: grid;
            gap: 10px;
            margin: 0;
            padding: 0;
            list-style: none;
        }

        .reto-opciones button {
            width: 100%;
            padding: 14px 16px;
            border: 1px solid var(--panel-borde);
            border-radius: 12px;
            background: rgba(255, 255, 255, .05);
            color: var(--texto);
            font: inherit;
            font-size: .92rem;
            text-align: left;
            cursor: pointer;
            transition: background .18s ease, border-color .18s ease, transform .18s ease;
        }

        .reto-opciones button:hover:not(:disabled) {
            background: rgba(255, 255, 255, .11);
            border-color: rgba(255, 255, 255, .34);
            transform: translateX(3px);
        }

        .reto-opciones button:disabled {
            cursor: default;
        }

        /* El acierto y el fallo no se distinguen sólo por el color: llevan
           un signo, para quien no percibe la diferencia entre verde y rojo. */
        .reto-opciones button.acierto {
            border-color: rgba(10, 222, 191, .7);
            background: rgba(10, 222, 191, .18);
        }

        .reto-opciones button.fallo {
            border-color: rgba(242, 84, 91, .7);
            background: rgba(242, 84, 91, .16);
        }

        .reto-opciones button .signo {
            float: right;
            margin-left: 12px;
            font-weight: 700;
        }

        .reto-reaccion {
            margin: 18px 0 0;
            padding: 14px 16px;
            border-radius: 12px;
            background: rgba(255, 255, 255, .06);
            font-size: .88rem;
            line-height: 1.5;
            color: var(--texto-tenue);
        }

        .reto-reaccion b {
            color: var(--texto);
        }

        .reto-pie {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 16px 22px;
            border-top: 1px solid var(--panel-borde);
        }

        .reto-puntos {
            flex: 1;
            font-size: .82rem;
            color: var(--texto-tenue);
        }

        .reto-pie button {
            padding: 10px 20px;
            border: 0;
            border-radius: 999px;
            background: var(--turquesa);
            color: #10283A;
            font: inherit;
            font-weight: 600;
            font-size: .85rem;
            cursor: pointer;
        }

        .reto-pie button.secundario {
            background: transparent;
            border: 1px solid var(--panel-borde);
            color: var(--texto-tenue);
        }

        /* --- Resultado final -------------------------------------------- */
        .resultado {
            text-align: center;
            padding: 14px 0 6px;
        }

        .resultado .marca {
            font-size: 3rem;
            line-height: 1;
            margin-bottom: 12px;
        }

        .resultado h3 {
            margin: 0 0 8px;
            font-size: 1.3rem;
        }

        .resultado p {
            margin: 0 auto 18px;
            max-width: 42ch;
            font-size: .92rem;
            line-height: 1.55;
            color: var(--texto-tenue);
        }

        .resultado .nota {
            display: inline-block;
            padding: 8px 20px;
            border-radius: 999px;
            background: rgba(255, 255, 255, .08);
            font-size: 1.05rem;
            font-weight: 600;
        }

        .resultado .nota.bien {
            background: rgba(10, 222, 191, .18);
            color: var(--turquesa);
        }

        /* Departamento ya conquistado: se marca en el mapa. */
        /* Un departamento conquistado debe verse de un vistazo. El borde
           turquesa solo no basta: sobre el verde andino se pierde. Se le
           añade brillo y un trazo claro, que destacan sobre los cinco
           colores de región. */
        .mapa-colombia path.conquistado {
            stroke: #FFFFFF;
            stroke-width: 2;
            filter: brightness(1.45) saturate(1.3);
        }

        .mapa-colombia path.conquistado.activo {
            stroke-width: 2.8;
        }

        /* El sello sobre el departamento ganado: visible a cualquier tamaño
           y, a diferencia del color, legible para quien no distingue tonos. */
        .marca-conquista {
            pointer-events: none;
        }

        .marca-conquista circle {
            fill: var(--turquesa);
            stroke: #10283A;
            stroke-width: 1.2;
        }

        .marca-conquista path {
            fill: none;
            stroke: #10283A;
            stroke-width: 2.4;
            stroke-linecap: round;
            stroke-linejoin: round;
            cursor: default;
        }

        @media (max-width: 760px) {
            .avance {
                margin-left: 0;
                width: 100%;
                justify-content: center;
            }

            .reto-llamada {
                flex-direction: column;
                align-items: stretch;
                text-align: center;
            }

            /* En pantalla estrecha el título y el contador no caben en una
               línea: el contador baja, y el título conserva su sitio. */
            .reto-cabecera {
                flex-wrap: wrap;
                gap: 8px 12px;
                padding: 14px 16px;
            }

            .reto-cabecera h2 {
                flex: 1 1 100%;
                order: -1;
                font-size: .98rem;
            }

            .reto-cabecera .cerrar {
                position: absolute;
                top: 12px;
                right: 14px;
            }

            .reto {
                position: relative;
                max-height: 92vh;
            }

            .reto-cuerpo {
                padding: 18px 16px;
            }

            .reto-enunciado {
                font-size: 1rem;
            }

            .reto-pie {
                flex-wrap: wrap;
                padding: 14px 16px;
            }

            .reto-pie button {
                flex: 1;
            }
        }
    </style>
</head>

<body>

    <header class="barra">
        <img src="{{ asset('app-assets/images/Isotipo.png') }}" alt="">
        <h1>Explora Colombia</h1>
        <span class="cuenta">{{ number_format($totalFichas, 0, ',', '.') }} fichas ·
            {{ number_format($totalPreguntas, 0, ',', '.') }} preguntas</span>

        <div class="avance" title="Departamentos conquistados">
            <span>Conquistados <strong id="avanceNumero">0</strong>/33</span>
            <span class="avance-barra"><span class="avance-relleno" id="avanceRelleno"></span></span>
        </div>

        <a href="{{ url('/') }}" class="volver-inicio">← Inicio</a>
    </header>

    <div class="tablero">

        <section class="zona-mapa">
            @include('explorador._mapa')

            <div class="leyenda" role="group" aria-label="Filtrar por región">
                @foreach ($resumenRegiones as $r)
                    <button type="button" class="chip-region" aria-pressed="false"
                        data-region="{{ $r['nombre'] }}">
                        <span class="punto" style="background: {{ $r['color'] }}"></span>
                        {{ $r['corto'] }}
                        <small>{{ $r['deps'] }} dep.</small>
                    </button>
                @endforeach
            </div>
        </section>

        <aside class="panel" id="panel">
            <div class="panel-vacio" id="panelVacio">
                <strong>Elige un departamento</strong>
                Pulsa cualquier zona del mapa para ver su fauna, flora,
                sitios, personajes y festividades.
            </div>

            <div id="panelDetalle" hidden>
                <h2 class="dep-nombre" id="depNombre"></h2>
                <p class="dep-meta" id="depMeta"></p>
                <span class="etiqueta-region" id="depRegion"></span>

                <div id="zonaReto"></div>

                <div class="pestanas" role="tablist" id="pestanas"></div>
                <div id="contenidoLista"></div>
            </div>
        </aside>

    </div>

    <div class="velo" id="velo" role="dialog" aria-modal="true" aria-labelledby="fichaTitulo">
        <div class="ficha">
            <div class="ficha-cabecera">
                <h2 id="fichaTitulo"></h2>
                <button type="button" class="cerrar" id="cerrarFicha" aria-label="Cerrar">×</button>
            </div>
            <div class="ficha-cuerpo" id="fichaCuerpo"></div>
        </div>
    </div>

    <div class="velo" id="veloReto" role="dialog" aria-modal="true" aria-labelledby="retoTitulo">
        <div class="reto">
            <div class="reto-cabecera">
                <h2 id="retoTitulo"></h2>
                <span class="reto-paso" id="retoPaso"></span>
                <button type="button" class="cerrar" id="cerrarReto" aria-label="Abandonar el reto">×</button>
            </div>
            <div class="reto-cuerpo" id="retoCuerpo" aria-live="polite"></div>
            <div class="reto-pie">
                <span class="reto-puntos" id="retoPuntos"></span>
                <button type="button" id="retoSiguiente" hidden></button>
            </div>
        </div>
    </div>

    <script>
        var DEPARTAMENTOS = @json($departamentos);
        var CATEGORIAS = @json($categorias);
        var BASE = @json(url('/Explorar'));
        var PREGUNTAS_POR_RETO = @json($porReto);
        // El umbral lo fija el servidor, que es quien califica: aquí sólo se
        // usa para redactar el mensaje, nunca para decidir el resultado.
        var PARA_APROBAR = @json($paraAprobar);
        var MINIMO_ACIERTOS = Math.ceil(PREGUNTAS_POR_RETO * PARA_APROBAR);

        var svg = document.querySelector('.mapa-colombia');
        var panelVacio = document.getElementById('panelVacio');
        var panelDetalle = document.getElementById('panelDetalle');
        var pestanas = document.getElementById('pestanas');
        var contenidoLista = document.getElementById('contenidoLista');
        var velo = document.getElementById('velo');

        var depActual = null;
        var categoriaActual = null;

        // --- Pintado inicial del mapa -------------------------------------
        svg.querySelectorAll('path').forEach(function (p) {
            var dep = DEPARTAMENTOS[p.dataset.dep];
            if (!dep) return;
            p.setAttribute('fill', dep.color);
            p.setAttribute('tabindex', '0');
            p.setAttribute('role', 'button');
            p.setAttribute('aria-label', dep.nombre + ', ' + dep.total + ' fichas');

            var titulo = p.querySelector('title');
            if (titulo) titulo.textContent = dep.nombre + ' — ' + dep.total + ' fichas';

            p.addEventListener('click', function () { abrirDepartamento(dep.id); });
            p.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    abrirDepartamento(dep.id);
                }
            });
        });

        // --- Selección de departamento ------------------------------------
        function abrirDepartamento(id) {
            var dep = DEPARTAMENTOS[id];
            if (!dep) return;
            depActual = dep;

            svg.querySelectorAll('path').forEach(function (p) {
                p.classList.toggle('activo', p.dataset.dep == id);
            });

            document.getElementById('depNombre').textContent = dep.nombre;
            document.getElementById('depMeta').textContent =
                'Capital: ' + dep.capital + ' · ' + dep.total + ' fichas';

            var etiqueta = document.getElementById('depRegion');
            if (dep.regiones.length) {
                etiqueta.textContent = dep.regiones.join(' y ');
                etiqueta.style.background = dep.color;
                etiqueta.hidden = false;
            } else {
                etiqueta.hidden = true;
            }

            pintarZonaReto(dep);
            construirPestanas(dep);
            panelVacio.hidden = true;
            panelDetalle.hidden = false;
            document.getElementById('panel').scrollTop = 0;
        }

        function construirPestanas(dep) {
            pestanas.innerHTML = '';
            var primera = null;

            Object.keys(CATEGORIAS).forEach(function (clave) {
                var n = dep.conteos[clave] || 0;
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'pestana';
                b.setAttribute('role', 'tab');
                b.setAttribute('aria-selected', 'false');
                b.innerHTML = CATEGORIAS[clave].etiqueta + ' <span class="n">' + n + '</span>';
                b.disabled = n === 0;
                if (n > 0) {
                    b.addEventListener('click', function () { cargarCategoria(dep.id, clave, b); });
                    if (!primera) primera = { boton: b, clave: clave };
                }
                pestanas.appendChild(b);
            });

            if (primera) {
                cargarCategoria(dep.id, primera.clave, primera.boton);
            } else {
                contenidoLista.innerHTML =
                    '<p class="cargando">Este departamento aún no tiene fichas publicadas.</p>';
            }
        }

        // --- Listado de una categoría -------------------------------------
        function cargarCategoria(idDep, clave, boton) {
            categoriaActual = clave;

            pestanas.querySelectorAll('.pestana').forEach(function (b) {
                b.setAttribute('aria-selected', b === boton ? 'true' : 'false');
            });

            contenidoLista.innerHTML = '<p class="cargando">Cargando…</p>';

            fetch(BASE + '/' + idDep + '/' + clave)
                .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.json();
                })
                .then(function (data) {
                    if (!data.items || !data.items.length) {
                        contenidoLista.innerHTML = '<p class="cargando">Sin fichas en esta categoría.</p>';
                        return;
                    }
                    var ul = document.createElement('ul');
                    ul.className = 'lista';
                    data.items.forEach(function (item) {
                        var li = document.createElement('li');
                        var b = document.createElement('button');
                        b.type = 'button';
                        b.textContent = item.nombre;
                        b.addEventListener('click', function () { abrirFicha(clave, item.id, item.nombre); });
                        li.appendChild(b);
                        ul.appendChild(li);
                    });
                    contenidoLista.innerHTML = '';
                    contenidoLista.appendChild(ul);
                })
                .catch(function () {
                    contenidoLista.innerHTML =
                        '<p class="cargando">No se pudo cargar el listado. Inténtalo de nuevo.</p>';
                });
        }

        // --- Ficha individual ---------------------------------------------
        function abrirFicha(categoria, id, nombre) {
            document.getElementById('fichaTitulo').textContent = nombre;
            document.getElementById('fichaCuerpo').innerHTML = '<p class="cargando">Cargando ficha…</p>';
            velo.classList.add('abierto');
            document.getElementById('cerrarFicha').focus();

            fetch(BASE + '/ficha/' + categoria + '/' + id)
                .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.json();
                })
                .then(function (data) {
                    document.getElementById('fichaCuerpo').innerHTML =
                        data.contenido || '<p>Esta ficha no tiene contenido.</p>';
                })
                .catch(function () {
                    document.getElementById('fichaCuerpo').innerHTML =
                        '<p>No se pudo cargar la ficha.</p>';
                });
        }

        function cerrarFicha() {
            velo.classList.remove('abierto');
        }

        document.getElementById('cerrarFicha').addEventListener('click', cerrarFicha);
        velo.addEventListener('click', function (e) {
            if (e.target === velo) cerrarFicha();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && velo.classList.contains('abierto')) cerrarFicha();
        });

        // --- Filtro por región --------------------------------------------
        document.querySelectorAll('.chip-region').forEach(function (chip) {
            chip.addEventListener('click', function () {
                var activo = chip.getAttribute('aria-pressed') === 'true';

                document.querySelectorAll('.chip-region').forEach(function (c) {
                    c.setAttribute('aria-pressed', 'false');
                });

                if (activo) {
                    svg.classList.remove('filtrado');
                    svg.querySelectorAll('path').forEach(function (p) {
                        p.classList.remove('resaltado');
                    });
                    return;
                }

                chip.setAttribute('aria-pressed', 'true');
                var region = chip.dataset.region;
                svg.classList.add('filtrado');
                svg.querySelectorAll('path').forEach(function (p) {
                    var dep = DEPARTAMENTOS[p.dataset.dep];
                    var dentro = dep && dep.regiones.indexOf(region) !== -1;
                    p.classList.toggle('resaltado', !!dentro);
                });
            });
        });

        /* ==================================================================
           EL RETO
           ==================================================================
           El progreso vive en el navegador: los estudiantes no tienen
           cuenta. Si el navegador bloquea el almacenamiento (modo privado,
           cookies restringidas), el recorrido sigue funcionando y sólo se
           pierde el avance al cerrar: nada falla por eso.
           ------------------------------------------------------------------ */

        var CLAVE_AVANCE = 'explora.conquistados';

        function leerAvance() {
            try {
                var crudo = localStorage.getItem(CLAVE_AVANCE);
                var datos = crudo ? JSON.parse(crudo) : {};
                return (datos && typeof datos === 'object') ? datos : {};
            } catch (e) {
                return {};
            }
        }

        function guardarAvance(datos) {
            try {
                localStorage.setItem(CLAVE_AVANCE, JSON.stringify(datos));
            } catch (e) {
                /* Sin almacenamiento el reto se juega igual, sólo no persiste. */
            }
        }

        var avance = leerAvance();

        function pintarAvance() {
            var hechos = Object.keys(avance).length;
            var total = Object.keys(DEPARTAMENTOS).length;

            document.getElementById('avanceNumero').textContent = hechos;
            document.getElementById('avanceRelleno').style.width =
                (total ? (hechos / total) * 100 : 0) + '%';

            svg.querySelectorAll('path').forEach(function (p) {
                var marca = avance[p.dataset.dep];
                p.classList.toggle('conquistado', !!marca);

                var dep = DEPARTAMENTOS[p.dataset.dep];
                if (!dep) return;
                var titulo = p.querySelector('title');
                if (titulo) {
                    titulo.textContent = dep.nombre + ' — ' + dep.total + ' fichas' +
                        (marca ? ' · conquistado (' + marca.aciertos + '/' + marca.total + ')' : '');
                }
                p.setAttribute('aria-label', dep.nombre + ', ' + dep.total + ' fichas' +
                    (marca ? ', conquistado' : ''));
            });

            pintarSellos();
        }

        /**
         * Centro del trozo más grande de un departamento.
         *
         * El centro de la caja envolvente no sirve: San Andrés son islas
         * separadas y su centro cae en el mar, con el sello flotando fuera
         * del territorio. Se mide cada anillo del path y se usa el mayor.
         */
        function centroDelMayorTrozo(p) {
            var trozos = (p.getAttribute('d') || '').split('M').filter(Boolean);
            var mejor = null;

            trozos.forEach(function (trozo) {
                var nums = trozo.replace(/Z/g, '').split(/[L,]/).map(parseFloat);
                var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

                for (var i = 0; i + 1 < nums.length; i += 2) {
                    var x = nums[i], y = nums[i + 1];
                    if (isNaN(x) || isNaN(y)) continue;
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }

                if (minX === Infinity) return;
                var area = (maxX - minX) * (maxY - minY);
                if (!mejor || area > mejor.area) {
                    mejor = {
                        area: area,
                        cx: (minX + maxX) / 2,
                        cy: (minY + maxY) / 2,
                        ancho: maxX - minX,
                        alto: maxY - minY
                    };
                }
            });

            return mejor;
        }

        /**
         * Lleva el punto a tierra firme.
         *
         * El centro de un trozo puede caer fuera del territorio cuando la
         * forma es cóncava: a Bogotá, estrecha y curvada, el centro le cae
         * en un entrante. Se busca en espiral el punto pintado más cercano.
         */
        function asentarEnTerritorio(p, trozo) {
            var punto = svg.createSVGPoint();
            punto.x = trozo.cx;
            punto.y = trozo.cy;

            if (!p.isPointInFill || p.isPointInFill(punto)) {
                return { x: trozo.cx, y: trozo.cy };
            }

            var paso = Math.max(1, Math.min(trozo.ancho, trozo.alto) / 10);

            for (var anillo = 1; anillo <= 10; anillo++) {
                for (var giro = 0; giro < 12; giro++) {
                    var angulo = (giro / 12) * Math.PI * 2;
                    punto.x = trozo.cx + Math.cos(angulo) * paso * anillo;
                    punto.y = trozo.cy + Math.sin(angulo) * paso * anillo;
                    if (p.isPointInFill(punto)) {
                        return { x: punto.x, y: punto.y };
                    }
                }
            }

            return { x: trozo.cx, y: trozo.cy };
        }

        /**
         * Dibuja un visto bueno sobre cada departamento conquistado, encima
         * de su porción más grande. El sello no recibe clics, así que no
         * estorba al mapa.
         */
        function pintarSellos() {
            svg.querySelectorAll('.marca-conquista').forEach(function (g) { g.remove(); });

            svg.querySelectorAll('path').forEach(function (p) {
                if (!avance[p.dataset.dep]) return;

                var trozo = centroDelMayorTrozo(p);
                if (!trozo) return;

                var punto = asentarEnTerritorio(p, trozo);
                var cx = punto.x;
                var cy = punto.y;
                // Los departamentos pequeños (San Andrés) no admiten el sello
                // a tamaño completo: se encoge, sin bajar de lo legible.
                var r = Math.max(6, Math.min(13, Math.min(trozo.ancho, trozo.alto) * 0.42));

                var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                g.setAttribute('class', 'marca-conquista');

                var circulo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                circulo.setAttribute('cx', cx);
                circulo.setAttribute('cy', cy);
                circulo.setAttribute('r', r);

                var visto = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                visto.setAttribute('d',
                    'M' + (cx - r * 0.42) + ',' + cy +
                    'L' + (cx - r * 0.1) + ',' + (cy + r * 0.38) +
                    'L' + (cx + r * 0.45) + ',' + (cy - r * 0.38));
                visto.setAttribute('stroke-width', Math.max(1.6, r * 0.22));

                g.appendChild(circulo);
                g.appendChild(visto);
                svg.appendChild(g);
            });
        }

        /* --- Llamada al reto dentro del panel ---------------------------- */
        function pintarZonaReto(dep) {
            var zona = document.getElementById('zonaReto');
            zona.innerHTML = '';

            if (!dep.preguntas) {
                return;   // Sin preguntas no se anuncia un reto que no existe.
            }

            var marca = avance[dep.id];

            if (marca) {
                var sello = document.createElement('div');
                sello.className = 'sello-conquistado';
                sello.innerHTML = '<span aria-hidden="true">✓</span> Conquistado con ' +
                    marca.aciertos + ' de ' + marca.total;
                zona.appendChild(sello);

                var repetir = document.createElement('button');
                repetir.type = 'button';
                repetir.className = 'boton-reto';
                repetir.style.marginLeft = '10px';
                repetir.textContent = 'Repetir';
                repetir.addEventListener('click', function () { abrirReto(dep); });
                zona.appendChild(repetir);
                return;
            }

            var caja = document.createElement('div');
            caja.className = 'reto-llamada';
            caja.innerHTML =
                '<div class="texto"><b>Reto de ' + dep.nombre + '</b>' +
                PREGUNTAS_POR_RETO + ' preguntas sobre lo que acabas de explorar.</div>';

            var boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'boton-reto';
            boton.textContent = 'Aceptar el reto';
            boton.addEventListener('click', function () { abrirReto(dep); });
            caja.appendChild(boton);
            zona.appendChild(caja);
        }

        /* --- Desarrollo del reto ----------------------------------------- */
        var veloReto = document.getElementById('veloReto');
        var retoCuerpo = document.getElementById('retoCuerpo');
        var retoPaso = document.getElementById('retoPaso');
        var retoPuntos = document.getElementById('retoPuntos');
        var retoSiguiente = document.getElementById('retoSiguiente');

        var sesion = null;   // { dep, preguntas, indice, respuestas, aciertos }

        function abrirReto(dep) {
            sesion = { dep: dep, preguntas: [], indice: 0, respuestas: {}, aciertos: 0 };

            document.getElementById('retoTitulo').textContent = 'Reto de ' + dep.nombre;
            retoPaso.textContent = '';
            retoPuntos.textContent = '';
            retoSiguiente.hidden = true;
            retoCuerpo.innerHTML = '<p class="cargando">Preparando el reto…</p>';
            veloReto.classList.add('abierto');
            document.getElementById('cerrarReto').focus();

            fetch(BASE + '/reto/' + dep.id)
                .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.json();
                })
                .then(function (data) {
                    if (!data.preguntas || !data.preguntas.length) {
                        retoCuerpo.innerHTML =
                            '<p class="cargando">Este departamento todavía no tiene preguntas.</p>';
                        return;
                    }
                    sesion.preguntas = data.preguntas;
                    mostrarPregunta();
                })
                .catch(function () {
                    retoCuerpo.innerHTML =
                        '<p class="cargando">No se pudo cargar el reto. Inténtalo de nuevo.</p>';
                });
        }

        function mostrarPregunta() {
            var p = sesion.preguntas[sesion.indice];

            retoPaso.textContent = 'Pregunta ' + (sesion.indice + 1) + ' de ' + sesion.preguntas.length;
            retoPuntos.textContent = sesion.indice > 0
                ? sesion.aciertos + ' de ' + sesion.indice + ' acertadas'
                : '';
            retoSiguiente.hidden = true;

            retoCuerpo.innerHTML = '';

            var enunciado = document.createElement('p');
            enunciado.className = 'reto-enunciado';
            enunciado.textContent = p.enunciado;
            retoCuerpo.appendChild(enunciado);

            var lista = document.createElement('ul');
            lista.className = 'reto-opciones';

            p.opciones.forEach(function (op) {
                var li = document.createElement('li');
                var b = document.createElement('button');
                b.type = 'button';
                b.textContent = op.texto;
                b.addEventListener('click', function () { responder(p, op, lista, b); });
                li.appendChild(b);
                lista.appendChild(li);
            });

            retoCuerpo.appendChild(lista);
            retoCuerpo.scrollTop = 0;
        }

        /**
         * Envía la respuesta al servidor y marca el resultado. La corrección
         * no se hace aquí: el navegador no sabe cuál era la correcta.
         */
        function responder(pregunta, elegida, lista, boton) {
            lista.querySelectorAll('button').forEach(function (b) { b.disabled = true; });

            fetch(BASE + '/comprobar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({ respuestas: hacerEnvio(pregunta.id, elegida.id) })
            })
                .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.json();
                })
                .then(function (data) {
                    var fallo = data.detalle && data.detalle[pregunta.id];
                    if (!fallo) throw new Error('sin detalle');

                    sesion.respuestas[pregunta.id] = elegida.id;
                    if (fallo.acerto) sesion.aciertos++;

                    marcarResultado(lista, boton, fallo);
                    prepararSiguiente();
                })
                .catch(function () {
                    lista.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
                    avisar('No se pudo comprobar la respuesta. Vuelve a intentarlo.');
                });
        }

        function hacerEnvio(idPregunta, idOpcion) {
            var envio = {};
            envio[idPregunta] = idOpcion;
            return envio;
        }

        function marcarResultado(lista, boton, fallo) {
            boton.classList.add(fallo.acerto ? 'acierto' : 'fallo');
            boton.insertAdjacentHTML('beforeend',
                '<span class="signo" aria-hidden="true">' + (fallo.acerto ? '✓' : '✕') + '</span>');

            // Al fallar, se señala también la correcta: el error enseña.
            if (!fallo.acerto) {
                lista.querySelectorAll('button').forEach(function (b) {
                    if (b !== boton && b.textContent.trim() === fallo.correcta.trim()) {
                        b.classList.add('acierto');
                        b.insertAdjacentHTML('beforeend',
                            '<span class="signo" aria-hidden="true">✓</span>');
                    }
                });
            }

            var reaccion = document.createElement('p');
            reaccion.className = 'reto-reaccion';
            reaccion.innerHTML = fallo.acerto
                ? '<b>Correcto.</b>'
                : '<b>La respuesta era:</b> ' + escapar(fallo.correcta) +
                  '. Puedes revisarlo en las fichas del departamento.';
            retoCuerpo.appendChild(reaccion);
        }

        function prepararSiguiente() {
            var quedan = sesion.indice < sesion.preguntas.length - 1;

            retoSiguiente.hidden = false;
            retoSiguiente.className = '';
            retoSiguiente.textContent = quedan ? 'Siguiente pregunta' : 'Ver resultado';
            retoPuntos.textContent = sesion.aciertos + ' de ' + (sesion.indice + 1) + ' acertadas';
            retoSiguiente.focus();

            retoSiguiente.onclick = function () {
                if (quedan) {
                    sesion.indice++;
                    mostrarPregunta();
                } else {
                    mostrarResultado();
                }
            };
        }

        function mostrarResultado() {
            var total = sesion.preguntas.length;
            var aciertos = sesion.aciertos;
            var aprobado = (aciertos / total) >= PARA_APROBAR;
            var dep = sesion.dep;

            if (aprobado) {
                var previo = avance[dep.id];
                // Repetir no empeora una marca ya conseguida.
                if (!previo || aciertos > previo.aciertos) {
                    avance[dep.id] = { aciertos: aciertos, total: total };
                    guardarAvance(avance);
                }
                pintarAvance();
            }

            var hechos = Object.keys(avance).length;

            retoPaso.textContent = 'Reto terminado';
            retoPuntos.textContent = '';
            retoCuerpo.innerHTML =
                '<div class="resultado">' +
                '<div class="marca" aria-hidden="true">' + (aprobado ? '🏅' : '📖') + '</div>' +
                '<h3>' + (aprobado ? '¡' + escapar(dep.nombre) + ' conquistado!' : 'Casi lo tienes') + '</h3>' +
                '<p>' + (aprobado
                    ? 'Has acertado lo suficiente para dominar este departamento. ' +
                      'Llevas ' + hechos + ' de ' + Object.keys(DEPARTAMENTOS).length + '.'
                    : 'Necesitas acertar ' + MINIMO_ACIERTOS + ' de ' + total +
                      '. Explora las fichas de ' +
                      escapar(dep.nombre) + ' y vuelve a intentarlo.') + '</p>' +
                '<span class="nota' + (aprobado ? ' bien' : '') + '">' +
                aciertos + ' / ' + total + '</span>' +
                '</div>';

            retoSiguiente.hidden = false;
            retoSiguiente.className = aprobado ? '' : 'secundario';
            retoSiguiente.textContent = aprobado ? 'Seguir explorando' : 'Volver a intentarlo';
            retoSiguiente.focus();

            retoSiguiente.onclick = function () {
                if (aprobado) {
                    cerrarReto();
                } else {
                    abrirReto(dep);
                }
            };

            // El panel refleja de inmediato el nuevo estado.
            if (depActual && depActual.id === dep.id) {
                pintarZonaReto(dep);
            }
        }

        function avisar(mensaje) {
            var aviso = retoCuerpo.querySelector('.reto-reaccion.aviso');
            if (!aviso) {
                aviso = document.createElement('p');
                aviso.className = 'reto-reaccion aviso';
                retoCuerpo.appendChild(aviso);
            }
            aviso.textContent = mensaje;
        }

        /** El enunciado llega del panel de administración: se escapa. */
        function escapar(texto) {
            var d = document.createElement('div');
            d.textContent = texto == null ? '' : texto;
            return d.innerHTML;
        }

        function cerrarReto() {
            veloReto.classList.remove('abierto');
            sesion = null;
        }

        document.getElementById('cerrarReto').addEventListener('click', cerrarReto);
        veloReto.addEventListener('click', function (e) {
            if (e.target === veloReto) cerrarReto();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && veloReto.classList.contains('abierto')) cerrarReto();
        });

        pintarAvance();
    </script>

</body>

</html>
