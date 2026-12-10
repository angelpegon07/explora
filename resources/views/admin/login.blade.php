<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Explora - Acceso al panel</title>

    <link rel="icon" href="{{ asset('app-assets/images/Isotipo.png') }}">

    {{-- Poppins servida desde este servidor: la vista no carga el CSS del
         panel, que era quien la definía. --}}
    <link rel="stylesheet" href="{{ asset('app-assets/fonts/Poppins.css') }}">

    <style>
        /* ------------------------------------------------------------------
           Pantalla de acceso de Explora

           Idea: un "cielo de exploración" nocturno en lugar de una página
           blanca. El color lo ponen las tarjetas, que recuperan el tono
           propio de cada ilustración (azul, rojo, morado) en vez de
           esconderlo tras una capa de transparencia.

           Esta vista es autónoma: no carga el CSS del panel de
           administración (66 archivos, ~2,6 MB) porque no usa nada de él.
           ------------------------------------------------------------------ */

        @font-face {
            font-family: 'Happy_Kiddy';
            src: url('{{ asset('app-assets/fonts/Happy_Kiddy.ttf') }}') format('truetype');
            font-weight: normal;
            font-style: normal;
            font-display: swap;
        }

        :root {
            /* Paleta de marca */
            --amarillo: #FCCD06;
            --azul: #1C92D2;
            --rojo: #F2545B;
            --morado: #7B61C9;
            --verde: #5BBF4A;
            --turquesa: #0ADEBF;

            /* Lienzo profundo: hace que el color de las tarjetas resalte */
            --fondo-1: #131A3A;
            --fondo-2: #1E2A5A;
            --fondo-3: #2B1F55;

            --texto-claro: #FFFFFF;
            --texto-tenue: rgba(255, 255, 255, .72);
            --radio: 26px;
        }

        * {
            box-sizing: border-box;
        }

        html,
        body {
            margin: 0;
            padding: 0;
        }

        body.pagina-acceso {
            min-height: 100vh;
            font-family: 'Poppins', 'Segoe UI', system-ui, -apple-system, sans-serif;
            color: var(--texto-claro);
            background: var(--fondo-1);
            position: relative;
            overflow-x: hidden;
        }

        /* --------------------------- Fondo del lienzo ------------------------- */

        /* Tres capas, todas en CSS (ningún archivo extra que descargar):
           degradados de color, puntos de "constelación" y una cuadrícula
           de cuaderno muy tenue. */
        .cielo {
            position: fixed;
            inset: 0;
            z-index: 0;
            pointer-events: none;
            background:
                radial-gradient(ellipse 80% 60% at 15% 0%, rgba(28, 146, 210, .42), transparent 60%),
                radial-gradient(ellipse 70% 55% at 85% 10%, rgba(123, 97, 201, .40), transparent 62%),
                radial-gradient(ellipse 90% 70% at 50% 110%, rgba(10, 222, 191, .20), transparent 60%),
                linear-gradient(160deg, var(--fondo-1) 0%, var(--fondo-2) 45%, var(--fondo-3) 100%);
        }

        .cielo::before {
            content: "";
            position: absolute;
            inset: 0;
            background-image:
                radial-gradient(1.6px 1.6px at 12% 18%, rgba(255, 255, 255, .9), transparent),
                radial-gradient(1.4px 1.4px at 28% 42%, rgba(255, 255, 255, .7), transparent),
                radial-gradient(2px 2px at 45% 12%, rgba(252, 205, 6, .85), transparent),
                radial-gradient(1.3px 1.3px at 62% 32%, rgba(255, 255, 255, .75), transparent),
                radial-gradient(1.7px 1.7px at 78% 20%, rgba(10, 222, 191, .8), transparent),
                radial-gradient(1.4px 1.4px at 88% 48%, rgba(255, 255, 255, .7), transparent),
                radial-gradient(1.5px 1.5px at 8% 62%, rgba(255, 255, 255, .6), transparent),
                radial-gradient(1.8px 1.8px at 35% 72%, rgba(252, 205, 6, .6), transparent),
                radial-gradient(1.3px 1.3px at 68% 78%, rgba(255, 255, 255, .55), transparent),
                radial-gradient(1.5px 1.5px at 92% 82%, rgba(255, 255, 255, .5), transparent);
            animation: titilar 5s ease-in-out infinite alternate;
        }

        /* Cuadrícula de cuaderno: el guiño educativo, apenas perceptible. */
        .cielo::after {
            content: "";
            position: absolute;
            inset: 0;
            opacity: .05;
            background-image:
                linear-gradient(rgba(255, 255, 255, .8) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255, 255, 255, .8) 1px, transparent 1px);
            background-size: 46px 46px;
            -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 20%, transparent 75%);
            mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 20%, transparent 75%);
        }

        @keyframes titilar {
            from {
                opacity: .55;
            }

            to {
                opacity: 1;
            }
        }

        .acceso-envoltorio {
            position: relative;
            z-index: 1;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            padding: 40px 18px 48px;
        }

        /* ---------------------------- Encabezado ---------------------------- */

        .acceso-encabezado {
            text-align: center;
            margin-bottom: 38px;
        }

        .marco-logo {
            display: inline-grid;
            place-items: center;
            width: 108px;
            height: 108px;
            border-radius: 32px;
            background: rgba(255, 255, 255, .07);
            border: 1px solid rgba(255, 255, 255, .16);
            box-shadow: 0 0 0 10px rgba(255, 255, 255, .03), 0 18px 40px rgba(0, 0, 0, .35);
            animation: flotar 4s ease-in-out infinite;
        }

        .acceso-logo {
            width: 78px;
            height: 78px;
            object-fit: contain;
        }

        .acceso-titulo {
            font-family: 'Happy_Kiddy', 'Poppins', sans-serif;
            font-size: clamp(2.2rem, 7vw, 4.4rem);
            line-height: 1.12;
            margin: 20px 0 10px;
            letter-spacing: .5px;
        }

        /* Cada palabra es indivisible: nunca se parte a mitad al reducir. */
        .acceso-titulo .palabra {
            display: inline-block;
            white-space: nowrap;
            margin: 0 .16em;
        }

        .acceso-titulo .palabra:nth-child(1) {
            color: var(--amarillo);
        }

        .acceso-titulo .palabra:nth-child(2) {
            color: #fff;
        }

        .acceso-titulo .palabra:nth-child(3) {
            color: var(--turquesa);
        }

        .acceso-lema {
            display: inline-flex;
            align-items: center;
            gap: 9px;
            margin: 0;
            padding: 9px 22px;
            border-radius: 999px;
            font-size: clamp(.9rem, 2.2vw, 1.02rem);
            font-weight: 500;
            color: var(--texto-tenue);
            background: rgba(255, 255, 255, .06);
            border: 1px solid rgba(255, 255, 255, .14);
        }

        .acceso-lema svg {
            width: 17px;
            height: 17px;
            color: var(--amarillo);
        }

        /* ----------------------------- Tarjetas ----------------------------- */

        .acceso-opciones {
            display: grid;
            gap: 24px;
            grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
            max-width: 1040px;
            margin: 0 auto;
            width: 100%;
        }

        .tarjeta-acceso {
            position: relative;
            display: flex;
            flex-direction: column;
            min-height: 350px;
            padding: 0;
            border: 1px solid rgba(255, 255, 255, .14);
            border-radius: var(--radio);
            background: linear-gradient(165deg, var(--tono-a), var(--tono-b));
            box-shadow: 0 20px 44px rgba(0, 0, 0, .4);
            text-align: left;
            cursor: pointer;
            overflow: hidden;
            font: inherit;
            color: var(--texto-claro);
            transition: transform .3s cubic-bezier(.2, .8, .3, 1), box-shadow .3s ease;
        }

        .tarjeta-acceso:hover {
            transform: translateY(-8px);
            box-shadow: 0 32px 60px rgba(0, 0, 0, .5);
        }

        .tarjeta-acceso:focus-visible {
            outline: 3px solid var(--amarillo);
            outline-offset: 4px;
        }

        /* Brillo diagonal que recorre la tarjeta al pasar el cursor. */
        .tarjeta-acceso::after {
            content: "";
            position: absolute;
            top: -60%;
            left: -70%;
            width: 55%;
            height: 220%;
            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .22), transparent);
            transform: rotate(18deg);
            transition: left .55s ease;
            pointer-events: none;
        }

        .tarjeta-acceso:hover::after {
            left: 125%;
        }

        .tarjeta-cuerpo {
            position: relative;
            z-index: 2;
            padding: 26px 24px 0;
            display: flex;
            flex-direction: column;
            flex: 1;
        }

        .tarjeta-icono {
            width: 60px;
            height: 60px;
            border-radius: 20px;
            display: grid;
            place-items: center;
            margin-bottom: 18px;
            background: rgba(255, 255, 255, .18);
            border: 1px solid rgba(255, 255, 255, .28);
            color: #fff;
        }

        .tarjeta-icono svg {
            width: 29px;
            height: 29px;
        }

        .tarjeta-titulo {
            font-size: 1.32rem;
            font-weight: 700;
            margin: 0 0 9px;
            line-height: 1.28;
            color: #fff;
        }

        .tarjeta-texto {
            margin: 0 0 18px;
            font-size: .95rem;
            line-height: 1.58;
            color: rgba(255, 255, 255, .86);
        }

        .tarjeta-pie {
            margin-top: auto;
            margin-bottom: 20px;
            display: inline-flex;
            align-items: center;
            gap: 9px;
            align-self: flex-start;
            padding: 11px 20px;
            border-radius: 999px;
            font-weight: 600;
            font-size: .94rem;
            color: #16203f;
            background: #fff;
            box-shadow: 0 6px 16px rgba(0, 0, 0, .22);
            transition: gap .25s ease;
        }

        .tarjeta-acceso:hover .tarjeta-pie {
            gap: 14px;
        }

        .tarjeta-pie svg {
            width: 16px;
            height: 16px;
        }

        /* Cada PNG trae su propio fondo de color, un borde punteado y una
           franja gris al pie. Mostrarlo entero metía un recuadro ajeno
           dentro de la tarjeta, así que se encuadra solo la banda donde
           están los personajes y se funde su borde superior con el color
           de la tarjeta. */
        .marco-ilustracion {
            position: relative;
            z-index: 1;
            margin-top: auto;
            height: 168px;
            overflow: hidden;
            border-radius: 0 0 calc(var(--radio) - 1px) calc(var(--radio) - 1px);
        }

        .tarjeta-ilustracion {
            display: block;
            width: 122%;
            height: 100%;
            object-fit: cover;
            /* Recorta el borde punteado lateral y encuadra a los personajes,
               dejando fuera la franja gris inferior del PNG. */
            object-position: center 72%;
            margin-left: -11%;
        }

        /* Difuminado que une la ilustración con el cuerpo de la tarjeta. */
        .marco-ilustracion::before {
            content: "";
            position: absolute;
            inset: 0 0 auto;
            height: 62px;
            z-index: 2;
            pointer-events: none;
            background: linear-gradient(to bottom, var(--tono-b), rgba(0, 0, 0, 0));
        }

        @media (max-width: 575px) {
            .marco-ilustracion {
                height: 140px;
            }
        }

        /* Tonos por tarjeta, tomados del color que trae cada ilustración. */
        .tarjeta-explorador {
            --tono-a: #1C92D2;
            --tono-b: #125F96;
        }

        .tarjeta-ra {
            --tono-a: #F2545B;
            --tono-b: #B8343F;
        }

        .tarjeta-admin {
            --tono-a: #7B61C9;
            --tono-b: #4B3B8F;
        }

        .tarjeta-solar {
            --tono-a: #8A6BD1;
            --tono-b: #4A3A8C;
        }

        .tarjeta-celula {
            --tono-a: #5BBF4A;
            --tono-b: #2F7F2B;
        }

        /* Señal de que el enlace sale del sitio. */
        .marca-externa {
            position: absolute;
            top: 18px;
            right: 18px;
            z-index: 3;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: .71rem;
            font-weight: 600;
            color: #fff;
            background: rgba(0, 0, 0, .26);
            border: 1px solid rgba(255, 255, 255, .22);
            padding: 5px 11px;
            border-radius: 999px;
        }

        .marca-externa svg {
            width: 12px;
            height: 12px;
        }

        /* --------------------------- Panel de acceso ------------------------- */

        .panel-flotante {
            max-width: 440px;
            margin: 0 auto;
            background: rgba(255, 255, 255, .97);
            border-radius: var(--radio);
            box-shadow: 0 28px 60px rgba(0, 0, 0, .45);
            padding: 36px 32px 28px;
            color: #26304d;
        }

        .logo-panel {
            display: block;
            max-width: 190px;
            margin: 0 auto 10px;
        }

        .panel-intro {
            text-align: center;
            margin: 0 0 24px;
            font-size: .93rem;
            color: #64708c;
        }

        .campo-acceso {
            position: relative;
            margin-bottom: 17px;
        }

        .campo-acceso label {
            display: block;
            font-size: .85rem;
            font-weight: 600;
            margin-bottom: 7px;
            color: #26304d;
        }

        .campo-acceso input {
            width: 100%;
            padding: 13px 14px 13px 44px;
            border: 1.5px solid #dbe1ed;
            border-radius: 13px;
            font-size: .97rem;
            font-family: inherit;
            background: #fff;
            color: #26304d;
            transition: border-color .2s ease, box-shadow .2s ease;
        }

        .campo-acceso input:focus {
            outline: none;
            border-color: var(--azul);
            box-shadow: 0 0 0 4px rgba(28, 146, 210, .18);
        }

        .icono-campo {
            position: absolute;
            left: 15px;
            top: 39px;
            color: #94a0b8;
            pointer-events: none;
            line-height: 0;
        }

        .icono-campo svg {
            width: 18px;
            height: 18px;
        }

        .boton-principal {
            width: 100%;
            margin-top: 6px;
            padding: 14px 18px;
            border: 0;
            border-radius: 13px;
            background: linear-gradient(135deg, var(--azul), #7B61C9);
            color: #fff;
            font-family: inherit;
            font-weight: 700;
            font-size: 1rem;
            cursor: pointer;
            box-shadow: 0 10px 22px rgba(28, 146, 210, .35);
            transition: filter .2s ease, transform .15s ease;
        }

        .boton-principal:hover {
            filter: brightness(1.08);
        }

        .boton-principal:active {
            transform: translateY(1px);
        }

        .boton-volver {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            margin-top: 18px;
            background: none;
            border: 0;
            padding: 7px 2px;
            color: #64708c;
            font-family: inherit;
            font-weight: 600;
            font-size: .9rem;
            cursor: pointer;
            /* Ahora es un enlace (<a>) a la portada: sin subrayado, como el botón que sustituye. */
            text-decoration: none;
        }

        .boton-volver:hover {
            color: var(--azul);
        }

        .boton-volver svg {
            width: 16px;
            height: 16px;
        }

        /* ------------------------------ Avisos ------------------------------ */

        .aviso {
            display: flex;
            gap: 11px;
            align-items: flex-start;
            padding: 13px 15px;
            border-radius: 13px;
            margin-bottom: 18px;
            font-size: .9rem;
            line-height: 1.45;
        }

        .aviso-error {
            background: #fdeced;
            color: #a3262f;
        }

        .aviso-exito {
            background: #e8f8ef;
            color: #1d6b43;
        }

        .aviso svg {
            flex-shrink: 0;
            width: 18px;
            height: 18px;
            margin-top: 1px;
        }

        /* --------------------------- Vistas y motion -------------------------- */

        .vista-oculta {
            display: none !important;
        }

        .seccion-ra-cabecera {
            text-align: center;
            margin-bottom: 26px;
        }

        .seccion-ra-titulo {
            font-family: 'Happy_Kiddy', 'Poppins', sans-serif;
            font-size: clamp(1.8rem, 5vw, 2.9rem);
            color: #fff;
            margin: 0 0 8px;
        }

        .seccion-ra-sub {
            margin: 0;
            font-size: .95rem;
            color: var(--texto-tenue);
        }

        .fila-volver {
            max-width: 1040px;
            margin: 26px auto 0;
            text-align: center;
        }

        .fila-volver .boton-volver {
            color: #fff;
            padding: 10px 22px;
            border-radius: 999px;
            background: rgba(255, 255, 255, .09);
            border: 1px solid rgba(255, 255, 255, .18);
        }

        .fila-volver .boton-volver:hover {
            color: #fff;
            background: rgba(255, 255, 255, .17);
        }

        @keyframes flotar {

            0%,
            100% {
                transform: translateY(0);
            }

            50% {
                transform: translateY(-10px);
            }
        }

        /* Quien pide menos movimiento no ve animaciones. */
        @media (prefers-reduced-motion: reduce) {

            .marco-logo,
            .cielo::before {
                animation: none;
            }

            .tarjeta-acceso,
            .tarjeta-pie,
            .tarjeta-acceso::after {
                transition: none;
            }

            .tarjeta-acceso:hover {
                transform: none;
            }

            .tarjeta-acceso:hover::after {
                left: -70%;
            }
        }

        @media (max-width: 575px) {
            .acceso-envoltorio {
                padding: 28px 15px 36px;
            }

            .acceso-encabezado {
                margin-bottom: 28px;
            }

            .marco-logo {
                width: 92px;
                height: 92px;
                border-radius: 28px;
            }

            .acceso-logo {
                width: 66px;
                height: 66px;
            }

            .tarjeta-acceso {
                min-height: 0;
            }

            .tarjeta-cuerpo {
                padding: 22px 20px 0;
            }

            .panel-flotante {
                padding: 28px 22px 24px;
            }
        }
    </style>
</head>

<body class="pagina-acceso">

    <div class="cielo" aria-hidden="true"></div>

    <div class="acceso-envoltorio">

        {{-- -------------------------- Inicio de sesión -------------------------- --}}
        <div id="formInicioSesion">
            <div class="panel-flotante">
                <img src="{{ asset('app-assets/images/logo/logo-login.png') }}" alt="Explora" class="logo-panel"
                    id="logo-login">
                <p class="panel-intro">Panel de administración: acceso para docentes y administradores. Use su cuenta de la plataforma pedigital.</p>

                @if (session('error'))
                    <div class="aviso aviso-error" role="alert">
                        <i data-feather="alert-circle"></i>
                        <span>{{ session('error') }}</span>
                    </div>
                @endif

                @if (session('success'))
                    <div class="aviso aviso-exito" role="status">
                        <i data-feather="check-circle"></i>
                        <span>{{ session('success') }}</span>
                    </div>
                @endif

                @if ($errors->any())
                    <div class="aviso aviso-error" role="alert">
                        <i data-feather="alert-circle"></i>
                        <span>{{ $errors->first() }}</span>
                    </div>
                @endif

                <form action="{{ route('admin.login.store') }}" method="POST" novalidate>
                    @csrf

                    <div class="campo-acceso">
                        <label for="usuario">Usuario</label>
                        <span class="icono-campo"><i data-feather="user"></i></span>
                        <input type="text" id="usuario" name="usuario" value="{{ old('usuario') }}"
                            autocomplete="username" required>
                    </div>

                    <div class="campo-acceso">
                        <label for="contrasena">Contraseña</label>
                        <span class="icono-campo"><i data-feather="lock"></i></span>
                        <input type="password" id="contrasena" name="contrasena" autocomplete="current-password" required>
                    </div>

                    <button type="submit" class="boton-principal">Entrar</button>
                </form>

                <a href="{{ url('/') }}" class="boton-volver">
                    <i data-feather="arrow-left"></i> Volver a la portada
                </a>
            </div>
        </div>

    </div>

    <script src="{{ asset('app-assets/icons/feather-icons/feather.min.js') }}"></script>

    <script>
        // Solo hay que pintar los iconos (Feather): ya no hay selector de plataformas ni enlaces externos.
        document.addEventListener('DOMContentLoaded', function() {
            if (typeof feather !== 'undefined') feather.replace();
            var campo = document.getElementById('usuario');
            if (campo) campo.focus();
        });
    </script>

</body>

</html>
