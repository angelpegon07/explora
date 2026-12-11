# Plan de rediseño del panel (fases 5–9)

Continúa las fases 1–4 de [EXPLORA_VIVO_IMPLEMENTACION.md](EXPLORA_VIVO_IMPLEMENTACION.md) (piel «Explora vivo» sobre la plantilla InvestX).
Objetivo: pasar de una piel CSS a un panel rediseñado por pantallas y flujos, sin perder funcionalidad y sin tocar datos reales.

Reglas comunes a todas las fases:
- Cuentas y datos de prueba solo en SQLite temporal (`tests/Browser/fixtures.php`); la BD `pedigital` es de solo lectura.
- Cada fase termina con: pruebas PHPUnit verdes, **recorrido en navegador con clics reales** (no solo navegando por URL), claro/oscuro, 375 px y escritorio, consola sin errores.
- Una fase no empieza sin que la anterior esté verificada. Sin commits hasta que se pida.

---

## Fase 5 — Edición segura de departamentos (prioridad: riesgo de datos)

Problema: avanzar de paso en el asistente **guarda** el formulario sin avisar (`onStepChanging` → `guardarFormulario`).

- Botón «Guardar» explícito por sección; cambiar de paso ya no guarda.
- Indicador «Cambios sin guardar» y aviso `beforeunload` / «Volver a listado» con cambios pendientes.
- Confirmación visible al guardar (éxito/error) sin bloquear la pantalla.
- Navegación entre secciones (lateral en escritorio, tira superior en móvil) con estado por sección: completa / pendiente.
- Se mantiene el endpoint actual (`guardarDepartamento`); no cambia el modelo de datos.

Archivos previstos: `departamentos/gestionar.blade.php` (JS del asistente), `piel-admin.css` (sección del asistente), `DepartamentoController` solo si hace falta respuesta de estado por sección.
Hecho cuando: cambiar de paso no genera ninguna petición de guardado (verificado en red); guardar sí; salir con cambios pregunta; pruebas Feature + Playwright.

## Fase 6 — Listados unificados (departamentos, regiones, usuarios)

- Mismo patrón: buscador, filtros (estado, región, rol), orden por columna, contador «Mostrando 1–10 de N».
- Móvil (≤ 640 px): filas como tarjetas con acciones siempre visibles (reemplaza la columna sticky).
- Acciones con texto/ayuda (`aria-label` + tooltip): Preguntas, Editar, Eliminar.
- Un solo componente Blade de listado (`admin/partials/listado`) y un solo paginador.

Hecho cuando: las tres pantallas comparten componente, sin scroll horizontal a 375 px, foco/teclado en todas las acciones.

## Fase 7 — Navegación, cabecera e Inicio útil

- Barra lateral compacta (iconos + etiqueta); en móvil, cajón con cierre al navegar.
- Cabecera simplificada: migas, tema, cuenta (se retira el logo grande con pastilla).
- «Inicio» orientado a tareas: departamentos/regiones sin preguntas, contenido incompleto, accesos rápidos; las tarjetas públicas pasan a una vista secundaria.
- Vista docente reducida: oculta lo que no usa; destaca preguntas y consulta de avance.

Hecho cuando: Administrador y Profesor ven menús y resumen coherentes con su rol; probado por rol en navegador.

## Fase 8 — Avisos, confirmaciones y páginas de error

- Sustituir SweetAlert 1 por un diálogo propio (`<dialog>`) con la piel, accesible (foco atrapado, Esc).
- Avisos no bloqueantes (toasts) para éxito/error.
- Borrado: confirmar escribiendo el nombre del elemento; «deshacer» donde sea posible (borrado lógico solo si el modelo ya lo permite; si no, se queda en confirmación reforzada).
- Vistas de error 404, 419 y 500 con el estilo del 403 existente.
- Corregir el JS que inyecta valores sin escapar en plantillas (`value="${pregunta.opcion}"`).

Hecho cuando: no queda `swal(` en las vistas, `swal1` retirado de `footer`, pruebas de escapado ampliadas.

## Fase 9 — Deuda técnica y red de seguridad

- Retirar `demo.js` y el código muerto de la plantilla (y el parche `off('click')` del pie).
- Evaluar subir Bootstrap 5.0.0 → 5.3 (probar modales, tooltips y el asistente).
- Quitar reglas CSS muertas (`.ev-preguntas`, etc.) y dependencias sin uso.
- Suite Playwright del panel con **clics reales**: login, menú, cambio de tema, cierre de sesión, listados, modales, asistente (sin guardar), roles. Se ejecuta con las fixtures existentes.
- Actualizar `EXPLORA_VIVO_IMPLEMENTACION.md`.

Hecho cuando: la suite Playwright del panel pasa y habría detectado el bloqueo de enlaces de `demo.js`.

---

## Orden, dependencias y riesgos

| Fase | Depende de | Riesgo principal |
|---|---|---|
| 5 | — | Tocar el guardado del asistente: probar solo con SQLite/BD de prueba |
| 6 | — (puede ir tras 5) | Controladores arman HTML de filas: migrar a Blade sin romper búsqueda AJAX |
| 7 | 6 | Menú y roles |
| 8 | 5, 6 | Muchas llamadas `swal` repartidas |
| 9 | 5–8 | Subir Bootstrap puede romper modales/asistente |

Pendiente aparte (fuera de estas fases): `DespliegueArchivosTest` falla porque busca `GUIA_DESPLIEGUE.md` en la raíz y está en `docs/`.
