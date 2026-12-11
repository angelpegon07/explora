{{-- Pie del panel. Se retiraron: chat-popup.js (plantilla demo sin elementos en el panel) y CKEditor 5 por CDN (solo se usa el CKEditor 4 local), para no depender de recursos externos. SweetAlert 1.x (API swal(opciones, callback) que usan las pantallas) vive en vendor_components/swal1, con ese nombre porque NO es SweetAlert2 (el de public/vendor) y no debe confundirse con una copia duplicada. --}}
<footer class="main-footer">
	  &copy; <script>document.write(new Date().getFullYear())</script> <a href="{{ url('/') }}">Explora</a>. Todos los derechos reservados.
  </footer>

  <script src="{{ asset('app-assets/js/vendors.min.js') }}"></script>
  <script src="{{ asset('app-assets/icons/feather-icons/feather.min.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/ckeditor/ckeditor.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/bootstrap-select/dist/js/bootstrap-select.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/select2/dist/js/select2.full.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/jquery-steps-master/build/jquery.steps.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/jquery-validation-1.17.0/dist/jquery.validate.min.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_components/swal1/swal1.min.js') }}"></script>
  <script src="{{ asset('app-assets/vendor_plugins/bootstrap-wysihtml5/bootstrap3-wysihtml5.all.js') }}"></script>




  <!-- InvestX App -->
  <script src="{{ asset('app-assets/js/demo.js') }}"></script>
  <script src="{{ asset('app-assets/js/template.js') }}"></script>

  {{-- demo.js registra `$('[data-theme]').on('click', e => e.preventDefault())` para su selector de skins. Como la piel
       «Explora vivo» marca el tema con `data-theme` en <html>, ese manejador capturaba y cancelaba TODOS los clics del
       panel (menú, «Cerrar sesión», enlaces). Se retira solo del elemento <html>; el panel no usa el selector de skins. --}}
  <script>jQuery(function () { jQuery(document.documentElement).off('click'); });</script>

  {{-- Explora vivo: ui.js solo aporta aquí el botón de tema ([data-ev-theme-toggle]). No choca con el JS del panel:
       no usa jQuery, escucha clics delegados en `document` solo sobre atributos data-ev-* / .ev-chip / .ev-tabs (que
       el panel no emplea) y no toca las clases del <body> que gobiernan template.js/demo.js. --}}
  <script src="{{ asset_v('js/ev/ui.js') }}"></script>
