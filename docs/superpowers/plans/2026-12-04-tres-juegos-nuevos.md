# Tres juegos nuevos (Parejas, Ordena la historia, Clasifica al vuelo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir al portal tres juegos nuevos (`parejas`, `ordena`, `clasifica`), cada uno con mecánica propia, y garantizar que el contenido de cada partida sea al azar y distinto al de la partida anterior.

**Architecture:** Un helper compartido `public/juegos/js/ev-azar.js` (barajado Fisher-Yates + memoria de lo usado en la última partida) lo usan los tres juegos. Cada juego sigue el patrón exacto de `completa` (carpeta en `public/juegos/juegos/<slug>/`, vista Blade sobre `layouts.juego`, piel `css/ev/piel-juego-<slug>.css`, entrada en `CatalogoJuegos`, lista blanca de la API). Los bancos de datos viven en JSON por juego.

**Tech Stack:** Laravel/Blade, JS vanilla (jQuery solo si lo exige `explora-api.js`, igual que los demás), CSS con tokens `ev-*`, PHPUnit, Playwright 1.60, `node --test` para el helper.

**Spec:** `docs/superpowers/specs/2026-12-04-tres-juegos-nuevos-design.md`

## Global Constraints

- Slugs: `parejas`, `ordena`, `clasifica`. URL canónica `/juegos/juegos/<slug>/` (con barra final).
- Valores EXACTOS que envía el juego a la API (`config('explora.juegos')`, `docs/openapi.yaml:496`): `Parejas`, `Ordena la historia`, `Clasifica al vuelo`. Niveles: solo `Principiante` y `Experto`. Categoría: debe cumplir `/^[\p{L}\p{N}][\p{L}\p{N} .,:;()\/¿?¡!_-]{0,99}$/u`. Puntaje máximo 1000, tiempo en segundos (`config/explora.php`).
- Aleatoriedad: banco por categoría ≥ 2× lo que usa la partida de Experto (salvo «Etapas de la bandera», ≥ 12); barajar SOLO con `EvAzar.barajar` (Fisher-Yates), nunca `sort(() => Math.random() - 0.5)`; nada de contenido fijo por defecto.
- Accesibilidad: jugable con teclado, `aria-live` para aciertos/errores, un único `<h1>` (el del HUD), respeta `prefers-reduced-motion`, sin desborde horizontal a 375 px, temas claro y oscuro.
- Sin librerías nuevas; cabeceras de archivo comentadas en español como en el resto del proyecto; sin estilos ni `onclick` nuevos fuera del patrón de `completa.blade.php`.
- Las pruebas Playwright interceptan `/api/v1/resultados` y `/api/v1/ranking*` y marcan `ev-juego-fs-nopreguntar` (ver `tests/Browser/juego-completa-banderas.spec.js:20-30`).
- No hacer commit del trabajo previo sin confirmar de la persona (hay cambios ajenos sin commitear en el árbol): cada commit añade solo los archivos de su tarea con `git add <rutas>`.

## Review Focus

1. Banco pequeño o ya casi agotado por «no repetir lo último»: si lo excluido deja menos de lo necesario, rellenar con lo menos reciente, nunca fallar ni mostrar menos tarjetas.
2. `localStorage` no disponible (modo privado, cuota): el juego sigue funcionando al azar sin memoria.
3. Pareja/hito/ítem ambiguo: dos tarjetas que podrían corresponder a dos respuestas (p. ej. dos ítems con la misma región pero en «Parejas»). Cada lado de una pareja es único en la partida; cada ítem de «Clasifica» tiene UNA sola región correcta.
4. Doble clic / respuesta repetida rápida: no cuenta dos veces, no resta dos vidas.
5. Reiniciar o «Jugar de nuevo» durante una animación/temporizador pendiente: no quedan temporizadores huérfanos que alteren la partida nueva.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `public/juegos/js/ev-azar.js` (nuevo) | `EvAzar`: barajar, elegir, elegir sin repetir lo último (UMD: navegador y `node --test`) |
| `tests/Unit/js/ev-azar.test.mjs` (nuevo) | pruebas de `ev-azar.js` con `node --test` |
| `public/juegos/juegos/<slug>/{datos.json, juego.js, estilo-pagina.css}` (nuevos, ×3) | banco, lógica, estilos de página |
| `public/css/ev/piel-juego-<slug>.css` (nuevo, ×3) | piel Explora vivo, acotada a `main[data-juego="<slug>"]` |
| `resources/views/juegos/juego/<slug>.blade.php` (nuevo, ×3) | vista (copiar estructura de `completa.blade.php`) |
| `config/juegos.php`, `public/.htaccess:91`, `config/explora.php`, `docs/openapi.yaml:496`, `app/Support/CatalogoJuegos.php` | alta de cada juego |
| `tests/Feature/BancosJuegosNuevosTest.php` (nuevo) | integridad de los tres JSON |
| `tests/Browser/juego-<slug>.spec.js` (nuevo, ×3) | recorrido, azar y accesibilidad |

## Task 0: Cimientos — `EvAzar` y conteos derivados de la configuración

**Files:**
- Create: `public/juegos/js/ev-azar.js`, `tests/Unit/js/ev-azar.test.mjs`
- Modify: `tests/Feature/CatalogoJuegosTest.php:20,22,118+`, `tests/Feature/JuegosPaginasTest.php:179,197,208`, `tests/Feature/PerfilPortalTest.php:183`, `tests/Feature/JuegosTest.php:166` (los números 7 fijos pasan a derivarse de `count(config('juegos'))` / `count(CatalogoJuegos::todos())` para que cada juego nuevo no obligue a editarlos; `JuegosPaginasTest:208` es `N + 5 + 1`)

**Interfaces:**
- Produces (global `window.EvAzar`, también `module.exports`):
  - `EvAzar.barajar<T>(lista: T[], azar?: () => number): T[]` → copia barajada (Fisher-Yates; no muta la entrada).
  - `EvAzar.elegir<T>(banco: T[], n: number, azar?): T[]` → `n` elementos distintos al azar (si `n > banco.length`, devuelve todo barajado).
  - `EvAzar.elegirSinRepetir<T>(clave: string, banco: T[], n: number, idDe: (x: T) => string, opciones?: { almacen?: Storage, azar?: () => number }): T[]` → como `elegir`, pero excluye los ids guardados bajo `ev-azar:<clave>` mientras queden ≥ `n` candidatos; si no alcanzan, completa con los excluidos MENOS recientes; guarda los ids elegidos como «última partida». Sin `almacen` utilizable (excepción o `undefined`) funciona igual sin memoria.

- [ ] **Step 1: Escribir `tests/Unit/js/ev-azar.test.mjs`** (con `node:test`, `assert`, almacén falso `{getItem,setItem}` y `azar` determinista). Tests: `barajar no muta la entrada y conserva los elementos`, `barajar con azar fijo es determinista y alcanza todas las posiciones` (500 barajadas de [1,2,3]: aparecen las 6 permutaciones), `elegir devuelve n distintos`, `elegirSinRepetir no repite ids de la partida anterior si el banco alcanza` (banco 10, n 4, dos llamadas: intersección vacía), `elegirSinRepetir rellena con lo menos reciente cuando el banco no alcanza` (banco 5, n 4: devuelve 4 distintos, siempre 4), `elegirSinRepetir funciona si el almacén lanza al leer/escribir`, `elegirSinRepetir claves distintas no se mezclan`.
- [ ] **Step 2: Ejecutar** `node --test tests/Unit/js/` — Esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar `public/juegos/js/ev-azar.js`** con las firmas de Interfaces. Guardar solo los dos últimos juegos de ids por clave no hace falta: basta la última partida más, para «menos recientes», un orden de `ev-azar:<clave>:hist` (lista de ids, más reciente al final, máx. `banco.length`). Cabecera en español.
- [ ] **Step 4: Ejecutar** `node --test tests/Unit/js/` — Esperado: PASS.
- [ ] **Step 5: Derivar los conteos** en los 4 tests PHP citados y ejecutar `php artisan test --filter="CatalogoJuegosTest|JuegosPaginasTest|PerfilPortalTest|JuegosTest"` — Esperado: PASS igual que antes.
- [ ] **Step 6: Commit** `git add public/juegos/js/ev-azar.js tests/Unit/js tests/Feature/CatalogoJuegosTest.php tests/Feature/JuegosPaginasTest.php tests/Feature/PerfilPortalTest.php tests/Feature/JuegosTest.php` → `feat(juegos): EvAzar (barajado sin sesgo y sin repetir la última partida)`. OJO: esos tests tienen cambios previos ajenos sin commitear (`PerfilPortalTest.php`); usar `git add -p` y llevarse solo las líneas propias.

## Task 1: «Parejas» (memoria)

**Files:** los de la tabla para `parejas` + alta en `config/juegos.php`, `public/.htaccess:91`, `config/explora.php`, `docs/openapi.yaml:496`, `CatalogoJuegos::todos()` (entrada `slug=parejas, id=parejas, corto=Parejas, titulo=Parejas`, `niveles=['Principiante','Experto']`, ranking `modos=[['juego'=>'Parejas','etiqueta'=>'Parejas']]` y sus categorías, fondo/ilustración reutilizando archivos existentes de `public/juegos/images`), y la ruta literal en `tests/Feature/JuegosPaginasTest.php:45-51` (fila nueva con ids del DOM).

**Interfaces:**
- Consumes: `EvAzar.elegirSinRepetir`, `EvAzar.barajar` (Task 0); `guardar_resultado(nombre_juego, puntaje, tiempo_s, nivel, categoria)` de `terminar_juego.js` (llamar con `"Parejas"`).
- Produces: `datos.json` = `{ "<categoría>": [ { "id": "string-único", "a": "texto", "b": "texto" } ] }`. Categorías (llaves exactas): `Departamentos y capitales` (≥ 24 parejas), `Parques y animales` (≥ 20), `Platos y departamentos` (≥ 20). Principiante 6 parejas (12 tarjetas), Experto 10 (20). Puntaje = `max(0, 10 × parejas − 2 × fallos)` redondeado a ≥ 0, ≤ 1000. Los textos `a` y `b` deben ser únicos entre las parejas elegidas, y los datos verificados (no inventar: p. ej. Parques y animales = animal emblemático documentado del parque).

- [ ] **Step 1: Escribir `tests/Browser/juego-parejas.spec.js`** con: `recorrido completo guarda el resultado` (categoría → nivel → todas las parejas → diálogo final, `POST /api/v1/resultados` interceptado con `juego:"Parejas"`), `Principiante muestra 12 tarjetas y Experto 20`, `dos partidas seguidas mismo nivel y categoría no repiten el mismo conjunto` (leer los textos de las tarjetas de dos partidas; los conjuntos de ids NO son iguales y, con banco 24 y 6 parejas, comparten 0), `la posición de las tarjetas cambia entre partidas`, `se juega con teclado (Tab/Enter) y anuncia aciertos en aria-live`, `un único h1 y sin desborde a 375 px`, `movimiento reducido: la tarjeta no anima el giro`.
- [ ] **Step 2: Escribir el caso de integridad en `tests/Feature/BancosJuegosNuevosTest.php`** (`test_parejas_banco`): categorías exactas, tamaños mínimos, ids únicos, `a` únicos y `b` únicos por categoría, nombres de categoría válidos contra el patrón de categoría.
- [ ] **Step 3: Ejecutar** `php artisan test --filter=BancosJuegosNuevosTest` y `npx playwright test tests/Browser/juego-parejas.spec.js` — Esperado: FAIL.
- [ ] **Step 4: Dar de alta el juego** (config, `.htaccess`, `explora.php`, `openapi.yaml`, `CatalogoJuegos`, fila de `JuegosPaginasTest`) y crear `datos.json`.
- [ ] **Step 5: Crear la vista y `juego.js`** copiando secciones/ids de `completa.blade.php` (categorías → niveles → partida → resultados, `#hud-stats`, diálogos del marco). Lógica: al elegir categoría+nivel, `EvAzar.elegirSinRepetir('parejas:'+cat+':'+nivel, banco, N, p => p.id)`, duplicar en dos tarjetas (a, b), `EvAzar.barajar`; botón por tarjeta (`<button aria-pressed>`), comparación de pares con bloqueo durante la animación (Review Focus 4 y 5), contador de intentos y reloj en el HUD, fin → `guardar_resultado("Parejas", puntaje, segundos, nivel, categoria)`.
- [ ] **Step 6: Piel** `css/ev/piel-juego-parejas.css` (rejilla 4×3 / 5×4, giro con `transform`, `@media (prefers-reduced-motion: reduce)` sin giro) y `estilo-pagina.css`.
- [ ] **Step 7: Ejecutar** los comandos del paso 3 más `php artisan test` — Esperado: PASS (los fallos conocidos previos del repo no cuentan; comparar con `git stash`-free línea base anotada en `REGISTRO_CAMBIOS.md`).
- [ ] **Step 8: Commit** solo las rutas de la tarea → `feat(juegos): Parejas (memoria) con contenido al azar`.

## Task 2: «Ordena la historia» (secuenciar)

**Files:** igual que Task 1 con slug `ordena`; título `Ordena la historia`; valor API `Ordena la historia`.

**Interfaces:**
- Consumes: `EvAzar.*`, `guardar_resultado`.
- Produces: `datos.json` = `{ "<categoría>": [ { "id": "string", "texto": "string", "orden": number } ] }` donde `orden` es el valor por el que se ordena (año, longitud en km…) y es ÚNICO por categoría. Categorías: `Historia de Colombia` (≥ 16 hitos con año), `Etapas de la bandera` (≥ 12), `Ríos de Colombia por longitud` (≥ 16). Principiante 5 tarjetas, Experto 8. Puntaje = `10 × tarjetas bien colocadas` menos penalización de 5 por comprobación fallida, mínimo 0.

- [ ] **Step 1: Escribir `tests/Browser/juego-ordena.spec.js`**: `recorrido completo`, `5 y 8 tarjetas según el nivel`, `dos partidas seguidas muestran hitos y orden inicial distintos` (el orden inicial NUNCA es ya el correcto: probar en 30 inicios), `se reordena con botones subir/bajar y con teclado (flechas)`, `comprobar marca cuáles están bien con aria-live`, `arrastrar con el puntero reordena`, `un único h1 y sin desborde a 375 px`.
- [ ] **Step 2: Añadir `test_ordena_banco`** a `BancosJuegosNuevosTest` (tamaños, `orden` numérico único por categoría, ids únicos).
- [ ] **Step 3: Ejecutar** ambas pruebas — Esperado: FAIL.
- [ ] **Step 4: Alta + `datos.json`** como en Task 1 (datos históricos y geográficos verificables).
- [ ] **Step 5: Vista y `juego.js`**: elegir con `elegirSinRepetir`, barajar garantizando que el orden inicial ≠ el correcto (rebarajar), lista `<ol>` con botones subir/bajar por ítem (accesibilidad) y arrastre con eventos de puntero; «Comprobar» marca aciertos; fin al ordenar todo o tras 3 comprobaciones fallidas mostrando la solución.
- [ ] **Step 6: Piel y estilos** (`piel-juego-ordena.css`, `estilo-pagina.css`).
- [ ] **Step 7: Ejecutar** pruebas y `php artisan test` — Esperado: PASS.
- [ ] **Step 8: Commit** → `feat(juegos): Ordena la historia (secuenciar) con contenido al azar`.

## Task 3: «Clasifica al vuelo» (reflejos)

**Files:** igual que Task 1 con slug `clasifica`; título `Clasifica al vuelo`; valor API `Clasifica al vuelo`.

**Interfaces:**
- Consumes: `EvAzar.*`, `guardar_resultado`.
- Produces: `datos.json` = `{ "<categoría>": [ { "id": "string", "texto": "string", "region": "Andina|Caribe|Pacífica|Orinoquía|Amazonía" } ] }`. Categorías: `Fauna y flora` (≥ 40 ítems, ≥ 6 por región), `Cultura y lugares` (≥ 40, ≥ 6 por región). Cada ítem tiene UNA región correcta indiscutible. Principiante: 3 regiones (se sortean entre las 5 al iniciar), 12 tarjetas, caída lenta; Experto: 5 regiones, 20 tarjetas, caída rápida que acelera. 3 vidas. Puntaje = 10 por acierto, máx. 1000.

- [ ] **Step 1: Escribir `tests/Browser/juego-clasifica.spec.js`**: `recorrido completo hasta el diálogo final`, `perder las 3 vidas termina la partida`, `Principiante usa 3 regiones y Experto 5`, `dos partidas seguidas con mismo nivel y categoría muestran tarjetas distintas y en otro orden`, `las regiones de Principiante se sortean (en 20 partidas aparecen ≥ 4 combinaciones)`, `se juega con teclado (teclas 1–5)`, `un acierto repetido con doble pulsación no cuenta dos veces ni resta dos vidas`, `con movimiento reducido las tarjetas no se animan por caída continua (aparecen por turnos)`, `sin desborde a 375 px`.
- [ ] **Step 2: Añadir `test_clasifica_banco`** a `BancosJuegosNuevosTest` (regiones válidas, mínimos por región, ids únicos).
- [ ] **Step 3: Ejecutar** — Esperado: FAIL.
- [ ] **Step 4: Alta + `datos.json`**.
- [ ] **Step 5: Vista y `juego.js`**: bucle con `requestAnimationFrame` (pausar al ocultar la pestaña y al abrir diálogos; limpiar el bucle al reiniciar: Review Focus 5), carriles/posición de aparición al azar vía `EvAzar`, botones de región (clic/tecla/arrastre), `aria-live` de aciertos y vidas, fin → `guardar_resultado("Clasifica al vuelo", puntaje, segundos, nivel, categoria)`.
- [ ] **Step 6: Piel y estilos**; con `prefers-reduced-motion` la tarjeta no cae: aparece una a la vez y espera la respuesta.
- [ ] **Step 7: Ejecutar** pruebas y `php artisan test` — Esperado: PASS.
- [ ] **Step 8: Commit** → `feat(juegos): Clasifica al vuelo (reflejos) con contenido al azar`.

## Task 4: Cierre — portal, documentación y verificación global

**Files:**
- Modify: `DOCUMENTACION_MEJORAMIENTO/{REGISTRO_CAMBIOS.md,INVENTARIO_JUEGOS.md,EXPLORA_VIVO_IMPLEMENTACION.md}` (nuevas filas de los 3 juegos, bancos y política de azar; cifra «10 juegos»), `tests/Browser/portal-juegos.spec.js` (10 tarjetas, ranking de los nuevos), `tests/Browser/marco-juego.spec.js` (HUD de los 3).

- [ ] **Step 1: Actualizar** las pruebas de portal y marco para los 10 juegos y ejecutar `npx playwright test tests/Browser/portal-juegos.spec.js tests/Browser/marco-juego.spec.js tests/Browser/juegos-paginas.spec.js tests/Browser/recursos.spec.js` — Esperado: PASS.
- [ ] **Step 2: Verificación global:** `node --test tests/Unit/js/`, `php artisan test`, `npx playwright test` — Esperado: solo los fallos preexistentes ya documentados en `REGISTRO_CAMBIOS.md`; ninguno nuevo.
- [ ] **Step 3: Recorrido visual** de los 3 juegos en claro/oscuro y 375 px con el navegador integrado (capturas).
- [ ] **Step 4: Documentar y commit** → `docs(juegos): documenta los tres juegos nuevos y la política de azar`.
