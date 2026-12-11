<head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="">
    <meta name="author" content="">
    <link rel="icon" href="{{ asset('app-assets/images/Isotipo.png') }}">

    <title>Explora · @yield('title', 'Administración')</title>

    {{-- Anti-parpadeo del tema: aplica el tema guardado ('ev-theme') ANTES del primer pintado. Mismo criterio que
         js/ev/ui.js: solo se aceptan 'dark'/'light' y localStorage va en try/catch (puede lanzar en modo privado). --}}
    <script>
        try { var t = localStorage.getItem('ev-theme'); if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
    </script>

	<!-- Vendors Style-->
	<link rel="stylesheet" href="{{ asset('app-assets/css/vendors_css.css') }}">

	<!-- Style-->
	<link rel="stylesheet" href="{{ asset('app-assets/css/style.css') }}">
	<link rel="stylesheet" href="{{ asset('app-assets/css/skin_color.css') }}">

	{{-- Explora vivo: tokens (variables --ev-*), fuentes locales y la piel del panel. Van DESPUÉS de la plantilla de
	     terceros para sobrescribirla (ver la cabecera de piel-admin.css). base.css NO se carga: choca con Bootstrap 5. --}}
	<link rel="stylesheet" href="{{ asset_v('css/ev/tokens.css') }}">
	<link rel="stylesheet" href="{{ asset_v('css/ev/fuentes.css') }}">
	<link rel="stylesheet" href="{{ asset_v('css/ev/piel-admin.css') }}">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  </head>
