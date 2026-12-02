# Perfil «Explora vivo» · diseño (aprobado en el chat el 2026-12-02)

**Tamaño:** cambio mediano, mismo patrón que la migración del portal de juegos (ver `DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md`, «Fase Juegos: portal»).

## Intención
Llevar `/perfil` (`resources/views/perfil/index.blade.php`) al diseño de la maqueta `docs/mockups/explora-vivo/perfil.html` (+ `perfil.css`, `perfil.js`), eliminando Bootstrap 4, Font Awesome, SweetAlert y los estilos/`onclick` en línea de esa página.

## Objetivos
- Barra de vidrio, cabecera con mapa de fondo (avatar, nombre, usuario, grado), 4 estadísticas, historial con filtro por juego y orden por columna (`aria-sort`), diálogo de avatar (radiogroup), diálogo de cierre de sesión, estado invitado y menú radial.
- Estadísticas calculadas en el cliente desde `GET /api/historial`.

## No objetivos / anti-objetivos
- No cambiar `PerfilController`, rutas ni API. No exponer datos ni pedir `/api/historial` sin sesión.
- No portar lo que es solo de maqueta: interruptor de demostración, enlace «Tablero», datos de ejemplo.

## Decisiones (del usuario: «Sí, adelante»)
- **Grado solo lectura** (viene de una base externa; no hay API para cambiarlo).
- **Avatar:** «Guardar avatar» del diálogo hace `PATCH /api/perfil/avatar` directamente; desaparece «Guardar cambios».
- **Cerrar sesión:** `<dialog>` de confirmación + `DELETE /api/sesion`, limpiar caché local y volver a `/`.
- **Invitado:** hero de invitado de la maqueta (sin datos), con diálogo de inicio de sesión con el mismo flujo del portal (`ExploraApi`).
- Se conserva la columna **Hora** del historial. jQuery + `explora-api.js` como en el portal.

## Enfoques considerados
1. (Elegido) Reescribir vista + CSS/JS nuevos `pf-`, igual que el portal: coherente, sin dependencias heredadas.
2. Parchear la vista antigua con clases nuevas: mantiene Bootstrap y estilos en línea; descartado.

## Deja al implementador
Nombres de ids internos no listados en el plan, detalles de animación y copias de texto menores (marcarlos como decisión propia en el registro de cambios).
