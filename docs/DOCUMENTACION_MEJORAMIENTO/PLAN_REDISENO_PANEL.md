# Plan de rediseño del panel (fases 5–9)

Continúa las fases 1–4 de [EXPLORA_VIVO_IMPLEMENTACION.md](EXPLORA_VIVO_IMPLEMENTACION.md) (piel «Explora vivo» sobre la plantilla InvestX).
Objetivo: pasar de una piel CSS a un panel rediseñado por pantallas y flujos, sin perder funcionalidad y sin tocar datos reales.

Reglas comunes a todas las fases:
- Cuentas y datos de prueba solo en SQLite temporal (`tests/Browser/fixtures.php`); la BD `pedigital` es de solo lectura.
- Cada fase termina con: pruebas PHPUnit verdes, **recorrido en navegador con clics reales** (no solo navegando por URL), claro/oscuro en escritorio, consola sin errores. **El móvil queda fuera de alcance**: no se diseña ni se prueba para móvil (los estilos responsive que ya existen se dejan como están, sin ampliarlos).
- Una fase no empieza sin que la anterior esté verificada. Sin commits hasta que se pida.

---

## Fase 5 — Edición segura de departamentos (prioridad: riesgo de datos)

Problema: avanzar de paso en el asistente **guarda** el formulario sin avisar (`onStepChanging` → `guardarFormulario`).

- Botón «Guardar» explícito por sección; cambiar de paso ya no guarda.
- Indicador «Cambios sin guardar» y aviso `beforeunload` / «Volver a listado» con cambios pendientes.
- Confirmación visible al guardar (éxito/error) sin bloquear la pantalla.
- Navegación lateral entre secciones, con estado por sección: completa / pendiente.
- Se mantiene el endpoint actual (`guardarDepartamento`); no cambia el modelo de datos.

Archivos previstos: `departamentos/gestionar.blade.php` (JS del asistente), `piel-admin.css` (sección del asistente), `DepartamentoController` solo si hace falta respuesta de estado por sección.
Hecho cuando: cambiar de paso no genera ninguna petición de guardado (verificado en red); guardar sí; salir con cambios pregunta; pruebas Feature + Playwright.

## Fase 6 — Listados unificados (departamentos, regiones, usuarios) — HECHA

- Mismo patrón: buscador, filtros (estado, región, rol), orden por columna, contador «Mostrando 1–10 de N».
- Acciones con texto/ayuda (`aria-label` + tooltip): Preguntas, Editar, Eliminar.
- Un solo componente Blade de listado (`admin/partials/listado`) y un solo paginador.

Hecho cuando: las tres pantallas comparten componente y tienen foco/teclado en todas las acciones.

**Resultado:** componente `admin/partials/listado.blade.php`, script compartido `public/js/ev/admin-listado.js` (`EvListado.crear`), helper `App\Support\Listado` (página, orden con lista blanca, filtros, `LIKE` con `ESCAPE '!'`, contrato JSON común `{filas, links, total, desde, hasta, pagina, por_pagina, orden, direccion}`). Filtros: estado y región (departamentos), rol (usuarios). Pruebas: `tests/Feature/AdminListadosTest.php` y `tests/Browser/panel-listados.spec.js`.
**Limitación conocida:** `listaRegiones` usa `FIND_IN_SET`/`GROUP_CONCAT … SEPARATOR` (MySQL); en SQLite no se prueban sus filas, solo en navegador contra MySQL.


## Fase 7 — Navegación, cabecera e Inicio útil — HECHA

- Barra lateral compacta (iconos + etiqueta).
- Cabecera simplificada: migas, tema, cuenta (se retira el logo grande con pastilla).
- «Inicio» orientado a tareas: departamentos/regiones sin preguntas, contenido incompleto, accesos rápidos; las tarjetas públicas pasan a una vista secundaria.
- Vista docente reducida: oculta lo que no usa; destaca preguntas y consulta de avance.

Hecho cuando: Administrador y Profesor ven menús y resumen coherentes con su rol; probado por rol en navegador.

**Resultado:** menú con iconos distintos, grupos «Contenido» y «Cuentas», página activa marcada en el servidor (`aria-current`) y «Usuarios» como enlace directo; cabecera con marca compacta (isotipo + nombre, sin pastilla); Inicio con resumen de pendientes calculado por `App\Support\ResumenContenido`, accesos rápidos según rol y la vista pública plegada. Los enlaces del Inicio abren los listados ya filtrados (`?q=`, `?estado=`, `?region=`, `?rol=`). Vista docente: solo preguntas y accesos de contenido. Pruebas: `AdminInicioTest` y `panel-inicio.spec.js`.
**Nota de datos:** `preguntas.departamento` apunta a `departamento_descripcion.id` (no a `list_departamentos.id`) y, para regiones, a `regiones.id`.


## Fase 8 — Avisos, confirmaciones y páginas de error — HECHA

- Sustituir SweetAlert 1 por un diálogo propio (`<dialog>`) con la piel, accesible (foco atrapado, Esc).
- Avisos no bloqueantes (toasts) para éxito/error.
- Borrado: confirmar escribiendo el nombre del elemento; «deshacer» donde sea posible (borrado lógico solo si el modelo ya lo permite; si no, se queda en confirmación reforzada).
- Vistas de error 404, 419 y 500 con el estilo del 403 existente.
- Corregir el JS que inyecta valores sin escapar en plantillas (`value="${pregunta.opcion}"`).

Hecho cuando: no queda `swal(` en las vistas, `swal1` retirado de `footer`, pruebas de escapado ampliadas.

**Resultado:** `public/js/ev/admin-avisos.js` (`EvAviso.aviso` = toasts en región aria-live; `EvAviso.confirmar` = `<dialog>` modal con foco atrapado, Esc, foco de vuelta y escritura del nombre para borrar departamentos y regiones; `evEscapar`). Sin `swal(` en las vistas y `swal1` fuera del pie. Páginas de error 403, 404, 419, 429, 500 y 503 con una tarjeta común (`errors/_tarjeta`) que nunca muestra el mensaje de la excepción (salvo el 403, que lo escapa). Escapado en las plantillas JS de opciones de pregunta y del tablero (los campos de contenido enriquecido de CKEditor siguen insertándose como HTML a propósito). Pruebas: `AdminAvisosTest` y `panel-avisos.spec.js`.
**Pendiente de decisión:** no hay «deshacer» en los borrados porque el modelo no tiene borrado lógico; se dejó la confirmación reforzada. La hoja de estilos `swal1.css` sigue en `vendors_css.css` (compartida con el sitio público).


## Fase 9 — Deuda técnica y red de seguridad — HECHA

- Retirar `demo.js` y el código muerto de la plantilla (y el parche `off('click')` del pie).
- Evaluar subir Bootstrap 5.0.0 → 5.3 (probar modales, tooltips y el asistente).
- Quitar reglas CSS muertas (`.ev-preguntas`, etc.) y dependencias sin uso.
- Suite Playwright del panel con **clics reales**: login, menú, cambio de tema, cierre de sesión, listados, modales, asistente (sin guardar), roles. Se ejecuta con las fixtures existentes.
- Actualizar `EXPLORA_VIVO_IMPLEMENTACION.md`.

Hecho cuando: la suite Playwright del panel pasa y habría detectado el bloqueo de enlaces de `demo.js`.

**Resultado:** `demo.js` y el parche `off('click')` retirados (sustituidos por `public/js/ev/admin-base.js`); retirados también `bootstrap-wysihtml5` y `bootstrap-select` del pie; reglas CSS muertas quitadas; el icono de casa de las migas ahora lleva al Inicio (era `#`); `DespliegueArchivosTest` arreglado (buscaba la guía en la raíz). Suite `panel-navegacion.spec.js` con clics reales y un guardián de clics cancelados; comprobado por mutación (con el bloqueo reintroducido fallan 4 pruebas). **Bootstrap 5.3: evaluado y no aplicado** (ver `EXPLORA_VIVO_IMPLEMENTACION.md`).


---

## Orden, dependencias y riesgos

| Fase | Depende de | Riesgo principal |
|---|---|---|
| 5 | — | Tocar el guardado del asistente: probar solo con SQLite/BD de prueba |
| 6 | — (puede ir tras 5) | Controladores arman HTML de filas: migrar a Blade sin romper búsqueda AJAX |
| 7 | 6 | Menú y roles |
| 8 | 5, 6 | Muchas llamadas `swal` repartidas |
| 9 | 5–8 | Subir Bootstrap puede romper modales/asistente |

Pendiente aparte: subir Bootstrap 5.0.0 → 5.3 (decisión tomada en la fase 9: trabajo separado).
