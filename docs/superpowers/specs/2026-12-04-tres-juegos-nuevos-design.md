# Tres juegos nuevos para el portal (Parejas, Ordena la historia, Clasifica al vuelo)

Estado: aprobado de palabra por el responsable (2026-12-04).

## Intención
Ampliar el portal de 7 a 10 juegos con tres mecánicas que hoy no existen (memoria, ordenar, clasificar con reflejos), alineadas con los contenidos de Explora (Colombia: departamentos, capitales, etnias, parques, fauna, ríos, regiones, historia y bandera).

## Requisito transversal: aleatoriedad
Ningún niño debe ver lo mismo dos veces seguidas en el mismo juego:
- Cada banco de datos es MAYOR que lo que se usa en una partida (mínimo ~2x).
- Se baraja con Fisher-Yates (no `sort(() => Math.random()-0.5)`, que está sesgado). Un helper compartido `public/juegos/js/ev-azar.js` ofrece `barajar`, `elegir(n)` y `elegirSinRepetir(clave, banco, n)`.
- `elegirSinRepetir` guarda en `localStorage` los ids usados en la última partida de esa clave (juego+nivel+categoría) y los excluye mientras el banco restante alcance; si no alcanza, rellena con los menos recientes.
- También se aleatoriza el orden de las opciones, la posición de las tarjetas y el carril/orden de caída.
- Prueba Playwright por juego: dos partidas seguidas con el mismo nivel/categoría dan contenido distinto (con el banco real).

## Juegos
1. **Parejas** (`parejas`): voltear tarjetas y emparejar departamento↔capital, etnia↔región, parque↔animal. Principiante 6 parejas, Experto 10. Puntaje por pareja menos penalización por intentos fallidos.
2. **Ordena la historia** (`ordena`): ordenar hitos en una fila arrastrando tarjetas (con alternativa de teclado: botones subir/bajar). Categorías: Historia de Colombia, Etapas de la bandera, Ríos de mayor a menor. Principiante 5 tarjetas, Experto 8. Se muestran hitos al azar del banco y se ordenan entre sí.
3. **Clasifica al vuelo** (`clasifica`): caen tarjetas (animal, río, plato, lugar) y se envían a la región natural correcta (Andina, Caribe, Pacífica, Orinoquía, Amazonía). Vidas y velocidad crecientes; Principiante 3 regiones y lento, Experto 5 y rápido. Respeta movimiento reducido (caída más lenta, sin parpadeos) y se puede jugar con teclado (flechas/teclas 1–5).

## Integración (igual que los 7 existentes)
Carpeta `public/juegos/juegos/<slug>/` (JS, JSON de datos, CSS de página), vista Blade `resources/views/juegos/juego/<slug>.blade.php` sobre `layouts.juego`, piel `public/css/ev/piel-juego-<slug>.css`, slug en `config/juegos.php` y en la regla de `public/.htaccess`, entrada en `App\Support\CatalogoJuegos` (niveles, categorías de ranking, imágenes), ranking y fin de partida por `explora-api.js`/`terminar_juego.js`, `data-juego` y `mundo` del marco. Se actualizan las cifras y pruebas que cuentan 7 juegos.

## Metas / no metas
Metas: accesibles (teclado, `aria-live`, contraste, movimiento reducido), sin librerías nuevas, JS propio sin jQuery salvo lo que exija el marco. No metas: cambiar los 7 juegos actuales (se anota que sus barajados sesgados podrían migrar a `ev-azar.js` después); backend nuevo.

## Enfoques considerados
A) Un juego por vez de punta a punta (elegido): cada uno es verificable por separado. B) Hacer primero toda la infraestructura (catálogo, rutas) y luego los tres: más riesgo de integrar sin probar. C) Motor genérico de juegos: sobre-ingeniería.

## Deja al implementador
Contenido concreto de los bancos (con datos verificables), ilustraciones/fondos reutilizando los de `juegos/images`, fuentes de sonido ya existentes.
