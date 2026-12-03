# Perfil «Explora vivo» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que `/perfil` use el diseño de `docs/mockups/explora-vivo/perfil.html` con datos y API reales.

**Architecture:** Vista Blade sobre `layouts.base` (como `resources/views/juegos/portal.blade.php`), hoja `public/css/ev/perfil.css` adaptada de la maqueta (`perfil.css`, prefijo `pf-`, solo tokens) y `public/js/ev/perfil.js` (jQuery + `ExploraApi`) que sustituye a `public/miPerfil/{script,cerrar-sesion}.js`. El servidor sigue pintando nombre, usuario, grado y avatar; el JS pide el historial y calcula estadísticas.

**Tech Stack:** Laravel Blade, CSS con tokens `--ev-*`, JS ES5/IIFE (estilo de `portal-juegos.js`), PHPUnit, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-perfil-explora-vivo-design.md`

## Global Constraints

- Maqueta de referencia: `docs/mockups/explora-vivo/perfil.{html,css,js}`; no copiar `mockup.js` (se usa `public/js/ev/ui.js` para tema/diálogos/pestañas/chips y `public/js/ev/radial.js`).
- Sin Bootstrap, Font Awesome, SweetAlert, `miPerfil/*` ni `css/style.css` etc. en `/perfil`. Sin `onclick` ni `style=""` en línea (solo el `<script>` del tema, como el portal).
- Hojas en este orden: `css/ev/fuentes.css`, `base.css`, `components.css`, `radial.css`, `perfil.css` (tokens y accesibilidad los emite `layouts.base`). Scripts: jQuery (`vendor/jquery/jquery-3.7.1.min.js`), `js/explora-api.js`, `js/ev/ui.js`, `js/ev/radial.js`, `js/ev/perfil.js` (este último y jQuery solo con sesión; `explora-api.js` siempre, para limpiar la caché de una sesión caducada, como hoy).
- Datos de usuario siempre con `{{ }}` o `textContent`; el historial se pinta con nodos de texto (nunca HTML).
- Sin sesión: no emitir datos, historial ni pedir `/api/historial`. `Cache-Control: private, no-store` (controlador, no se toca).
- Contrato que se conserva: `GET /api/historial` → filas `{nombre_juego, categoria, nivel, puntaje, tiempo (segundos), fecha 'YYYY-MM-DD HH:MM:SS'}`; `PATCH /api/perfil/avatar` `{avatar:N}` → `{avatar, message}`; `DELETE /api/sesion`; avatares `1..config('explora.avatares_max')` en `asset('juegos/images/avatars/N.png')`; ids de prueba del login del portal: `#usuario`, `#contrasena`, `#btnEnviarLogin`, `#formLogin`.
- Grado de solo lectura. Columna «Hora» se conserva (formato 12 h, como `formatearHoraDoce`).
- Textos en español con tildes. Cada cambio de comportamiento se documenta en `DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md` y `REGISTRO_CAMBIOS.md`.

## Review Focus

- Nombre/usuario con HTML (`<img onerror>`) → se ve como texto (ya cubierto por `test_el_nombre_con_html_aparece_escapado`; mantenerlo verde con la vista nueva).
- Historial con `nombre_juego`/`categoria` hostiles → texto, nunca HTML.
- Historial vacío, o un juego filtrado sin partidas → estado vacío (no tabla en blanco); estadísticas en 0 / «—», sin `NaN`.
- Sesión caducada con la página abierta (401/419 en `/api/historial` o en el `PATCH`) → vista de invitado/aviso, sin romper.
- Fecha o hora ausente/mal formada en una fila → celda vacía, sin `undefined`.
- Avatar guardado → cabecera, barra superior y `localStorage('avatar')` se actualizan; error del `PATCH` → aviso visible y el avatar mostrado no cambia.

---

### Task 1: Vista Blade y hoja `perfil.css`

**Files:**
- Modify: `resources/views/perfil/index.blade.php` (reescritura)
- Create: `public/css/ev/perfil.css`
- Modify: `resources/views/partials/menu-radial.blade.php` (variante `paginaActual = 'perfil'`)
- Test: `tests/Feature/PerfilPortalTest.php` (secciones del perfil, líneas ~80-335)

**Interfaces:**
- Consumes: `$datos` (`nombre, usuario, grado, avatar, avatares` | `null`), igual que hoy.
- Produces (ids/atributos que usa Task 2): `#vista-sesion`, `#vista-invitado`, `#pf-avatar`, `.js-avatar`, `#btn-avatar` (abre `dlg-avatar`), `#st-partidas #st-mejor #st-tiempo #st-fav #st-favlbl`, `#hist-count #hist-chips #hist-sort #hist-status #hist-wrap #hist-table #hist-body #hist-empty #hist-empty-title`, `th[data-key]` con `button.pf-th[data-sort]`, `dialog#dlg-avatar` con `#av-grid[role=radiogroup]` (un `input[type=radio][name=avatar][value=N]` por avatar, generado por Blade), `#av-preview-img #av-preview-name #av-save`, `dialog#dlg-salir` con `#salir-ok`, `dialog#dlg-login` con el formulario `#formLogin` (`#usuario`, `#contrasena`, `#btnEnviarLogin`, `#login-resumen`), `[data-when=guest|user]` en la barra superior.

- [ ] **Step 1: Actualizar `PerfilPortalTest` primero (rojo).** Cambiar las aserciones del perfil a: con sesión → contiene `id="pf-name"` con el nombre escapado, `<select … disabled id="pf-grade">` con la opción del grado `selected`, `#av-grid` con tantos `input[name=avatar]` como `explora.avatares_max` y el del avatar actual `checked`, `dlg-avatar`, `dlg-salir`; sin sesión → `#vista-invitado` visible, NO `#vista-sesion` con datos (ni el nombre, ni `hist-body`, ni `/api/historial`, ni `js/ev/perfil.js`), con `dlg-login`; en ambos casos: sin `bootstrap`, `fontawesome`, `sweetalert`, `miPerfil/`, `onclick=` ni `style="`. Los tests de escapado y de «un usuario no ve los datos de otro» conservan su intención sobre el HTML nuevo. Añadir una aserción de `aria-current="page"` en el ítem del menú radial para `perfil`.
- [ ] **Step 2: Ejecutar** `php artisan test --filter=PerfilPortalTest` → FAIL en las aserciones nuevas.
- [ ] **Step 3: Reescribir `perfil/index.blade.php`** con la estructura de `docs/mockups/explora-vivo/perfil.html` (cabecera `pf-top`, hero `pf-hero`/`pf-head`, `pf-stats`, historial, hero invitado, 3 diálogos), rutas con `asset()`/`url()` (logo `img/Isotipo.png`, mapa `juegos/images/colombia.webp`, "Tablero"→ enlace a `url('/juegos')` con texto «Juegos»), `@if ($datos === null)` decide qué vista lleva `hidden` y los `[data-when]`. Comentario de cabecera con las variables y las decisiones (patrón del portal). `@include('partials.menu-radial', ['paginaActual' => 'perfil'])`.
- [ ] **Step 4: En `menu-radial.blade.php`** tratar `perfil` como `juegos`-like: Mapa y Chat → `url('/')`, Juegos → `url('/juegos')` sin `aria-current`; ningún ítem actual (el perfil no está en el menú). Actualizar el comentario de cabecera.
- [ ] **Step 5: Crear `public/css/ev/perfil.css`** adaptando `docs/mockups/explora-vivo/perfil.css` (mismo contenido, comentario de cabecera como `portal-juegos.css`, sin reglas del interruptor `.pf-demo` ni del pie de maqueta).
- [ ] **Step 6: Ejecutar** `php artisan test --filter=PerfilPortalTest` y `--filter=InicioTest` → PASS.
- [ ] **Step 7: Commit** `git add resources/views public/css/ev/perfil.css tests/Feature/PerfilPortalTest.php && git commit -m "feat(perfil): vista Explora vivo"`.

### Task 2: `perfil.js` (historial, estadísticas, avatar, sesión)

**Files:**
- Create: `public/js/ev/perfil.js`
- Modify: `resources/views/perfil/index.blade.php` (bloque `scripts_pie`)
- Test: `tests/Browser/perfil.spec.js` (+ `tests/Browser/fixtures.php` si se necesitan partidas sembradas)

**Interfaces:**
- Consumes: ids de Task 1; `ExploraApi.peticion(metodo, ruta, datos, opciones)` (jQuery promise), `ExploraApi.sesionLista`, `ExploraApi.esSesionCaducada(xhr)`, `ExploraApi.mensajeError(xhr, texto)`, `ExploraApi.avatarValido(n)`, `ExploraApi.guardarSesionLocal(usuario)`, `ExploraApi.limpiarSesionLocal()`; `EVMockup`-equivalente real de `js/ev/ui.js` (`EV.closeDialog`, `EV.toast`, `data-ev-open-dialog`, `data-ev-close`, `prefersReducedMotion`) — comprobar nombres reales en `ui.js`.
- Produces: IIFE sin globales. Funciones internas: `cargarHistorial(filas)`, `calcularEstadisticas(filas) → {partidas, mejor, tiempoMedio, favorito, vecesFavorito}`, `renderHistorial(anunciar)`, `guardarAvatar()`, `cerrarSesion()`, `iniciarSesion(evento)`.

- [ ] **Step 1: Pruebas Playwright (rojo)** reescribiendo `perfil.spec.js` para la UI nueva, conservando las intenciones: nombre del usuario visible; cambiar avatar con teclado (flechas en el radiogroup + «Guardar avatar») hace `PATCH 200` y persiste al recargar; sin cookie XSRF el guardado avisa de sesión caducada; sin sesión → vista de invitado y **ninguna** petición a `/api/historial`; HTML del perfil ya trae los datos; cerrar sesión (diálogo → «Sí, cerrar sesión») limpia sesión del servidor y `localStorage`; redirección `/miPerfil.html`; cabecera `Cache-Control`. Añadir: estadísticas cuadran con las partidas sembradas; filtro por juego y orden por columna (`aria-sort`); estado vacío al filtrar un juego sin partidas; nombre de juego con HTML hostil sale como texto.
- [ ] **Step 2: Ejecutar** `npx playwright test tests/Browser/perfil.spec.js` → FAIL (el JS no existe).
- [ ] **Step 3: Implementar `perfil.js`** portando de la maqueta `perfil.js` las secciones 5 (estadísticas con conteo, respetando movimiento reducido), 6 (historial: chips por juego construidos con los juegos presentes en los datos + «Todos», `COLS`/orden, `aria-sort`, estado vacío, anuncio en `#hist-status`) y 7 (radiogroup); sustituir los datos de ejemplo por `ExploraApi.peticion('GET','historial',null,{cache:false})`; fecha `'YYYY-MM-DD HH:MM:SS'` → fecha y hora 12 h por separado; categoría y nivel como `ev-badge` con `textContent`; `guardarAvatar()` hace `PATCH perfil/avatar` (botón `#av-save` deshabilitado durante el envío; éxito → actualizar `.js-avatar`, `localStorage('avatar')`, toast; fallo → toast de error, sesión caducada → vista invitado); `cerrarSesion()` como en el portal (`DELETE sesion`, `.always` → `limpiarSesionLocal()` y `location.href = '/'`); login con el flujo de `public/js/ev/portal-juegos.js` (secciones de sesión, líneas ~96-190: `POST sesion` + `guardarSesionLocal`, luego `location.reload()` para que el servidor pinte el perfil). No portar nada de `store/NAME_KEY/AVATAR_KEY` ni del interruptor de demo.
- [ ] **Step 4: `scripts_pie` de la vista** con el orden de Global Constraints; `perfil.js` y jQuery solo con sesión, y `ui.js`, `radial.js` y el login siempre. Si el login del invitado necesita jQuery, cargarlo siempre y `perfil.js` decide por la presencia de `#vista-sesion` no oculto; documentar la elección en la cabecera de la vista y ajustar la aserción del Task 1 («sin sesión no carga `perfil.js`») a lo que se decida: el requisito duro es que **sin sesión no se pide `/api/historial`**.
- [ ] **Step 5: Ejecutar** `npx playwright test tests/Browser/perfil.spec.js tests/Browser/menu-radial.spec.js` → PASS.
- [ ] **Step 6: Commit** `git add public/js/ev/perfil.js resources/views tests/Browser && git commit -m "feat(perfil): historial, estadísticas, avatar y sesión"`.

### Task 3: Limpieza, documentación y verificación

**Files:**
- Modify: `DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md`, `DOCUMENTACION_MEJORAMIENTO/REGISTRO_CAMBIOS.md`
- Modify (si referencian lo retirado): `tests/Feature/*`, `tests/Equivalencia/comparar-paginas.php`

**Interfaces:** Consumes todo lo anterior; produce la sección «Fase Perfil» en la documentación.

- [ ] **Step 1:** `grep -rn "miPerfil/" tests app resources routes` para ver quién usa `public/miPerfil/*`. No borrar los archivos (convención del repo: «candidatos a retirar»); listarlos en la documentación. Ajustar tests que dependan de ellos.
- [ ] **Step 2: Documentar** una sección «Fase Perfil» (archivos, carga de hojas/scripts, decisiones: grado solo lectura, avatar con guardado directo, invitado, columna Hora; candidatos a retirar: `public/miPerfil/*`, `public/css/chat.css`… solo los que ya nadie cargue) y la entrada en `REGISTRO_CAMBIOS.md`.
- [ ] **Step 3: Suite completa** `php artisan test` y `npx playwright test` → todo en verde (anotar cualquier fallo previo ajeno al perfil sin tocarlo).
- [ ] **Step 4: Verificación visual** con el servidor de desarrollo (`.claude/launch.json`) y la maqueta (`explora-mockups`, puerto 8081): `/perfil` con sesión e invitado, 1366×768 y 375×812, claro y oscuro, comparada con `perfil.html`; sin desbordamiento horizontal; consola sin errores; capturas en el scratchpad.
- [ ] **Step 5: Commit** `git add DOCUMENTACION_MEJORAMIENTO tests && git commit -m "docs(perfil): fase Perfil Explora vivo"`.
