{{-- Pie del panel. Se retiraron: chat-popup.js (plantilla demo sin elementos en el panel) y CKEditor 5 por CDN (solo se usa el CKEditor 4 local), para no depender de recursos externos. Los avisos y confirmaciones los da public/js/ev/admin-avisos.js (EvAviso); SweetAlert 1, demo.js, bootstrap-wysihtml5 y bootstrap-select ya no se cargan en el panel (ninguna vista los usa). --}}
<footer class="main-footer">
	  &copy; <script>document.write(new Date().getFullYear())</script> <a href="{{ url('/') }}">Explora</a>. Todos los derechos reservados.
  </footer>

  <script src="{{ asset('app-assets/js/vendors.min.js') }}"></script>
  <script src="{{ asset('app-assets/icons/feather-icons/feather.min.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/ckeditor/ckeditor.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/select2/dist/js/select2.full.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/jquery-steps-master/build/jquery.steps.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/jquery-validation-1.17.0/dist/jquery.validate.min.js') }}"></script>




  <!-- InvestX App -->
  <script src="{{ asset('app-assets/js/template.js') }}"></script>

  {{-- Arranque mínimo del panel (menú lateral y tooltips). Sustituye a demo.js: su manejador `[data-theme]` cancelaba todos los clics
       del panel porque la piel pone `data-theme` en <html>. --}}
  <script src="{{ asset_v('js/ev/admin-base.js') }}"></script>

  {{-- Explora vivo: ui.js solo aporta aquí el botón de tema ([data-ev-theme-toggle]). No usa jQuery, escucha clics delegados en
       `document` solo sobre atributos data-ev-* / .ev-chip / .ev-tabs (que el panel no emplea) y no toca las clases del <body>
       que gobiernan template.js. --}}
  <script src="{{ asset_v('js/ev/ui.js') }}"></script>
  <script src="{{ asset_v('js/ev/admin-avisos.js') }}"></script>
