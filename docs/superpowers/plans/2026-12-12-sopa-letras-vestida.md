# Sopa de letras vestida — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que la sopa de letras se vea y se sienta como la nave y el rompecabezas (fondo vivo, material del mundo, tablero con
cuerpo, trazo y celebración, cursor temático) sin cambiar cómo se juega.

**Architecture:** la lógica (`wordfind.js`, `wordfindgame.js`, `juego.js`) solo cambia para emitir eventos del DOM y dejar de
decidir pantallas; un módulo nuevo `sl-vestido.js` escucha esos eventos y pinta trazo, destellos, ola, tachado y reacciones de
`LabFondo`, y viste con `LabArte`. El aspecto vive en `piel-juego-sopa.css` (reescrita) y los cursores en `sl-cursores.css`.

**Tech Stack:** Laravel 12 + Blade, jQuery, Bootstrap 5.3, SweetAlert2, `LabFondo`/`LabArte`/`LabMapas` de la nave, SVG, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-sopa-letras-vestida-design.md`

## Global Constraints

- No cambia el juego: 10 palabras, orientaciones, niveles `selectNivel(10)` = «Principiante», `selectNivel(5)` = «Experto», y
  `guardar_resultado("Sopa de letras", 10, segundos, nivel, categoria, 1)`.
- Respuestas, textos y comentarios en español con tildes. Código nuevo documentado con cabecera como `pz-*.js`.
- Ids que conservan: `#contador`, `#juego`, `#Palabras`, `#pal`, `#principal`, `#nivelModal`, `#solve`, `#btnomitir`, `#bienvenida`.
- Probar solo PC y tablet grande (1366×768, 1280×600, 1024×1366); las pruebas de 375 px que ya existen deben seguir pasando.
- Sin commits ni push salvo que el usuario los pida. No arrancar MySQL.
- Movimiento solo con transform/opacity; `prefers-reduced-motion` sin destello, ola, confeti ni trazo animado.
- Contraste AA en letras, rótulos y botones, en tema claro y oscuro.
- Ejecutar Playwright con `EXPLORA_BASE_URL=http://127.0.0.1:8080` y `--workers=2` (con 4 hay fallos por carga).

## Review Focus

1. Arrastrar con el dedo en tablet (`touchmove`) debe seguir encontrando palabras y pintando el trazo provisional.
2. Palabras con tilde o «ñ» (`río`, `aluvión`): el trazo debe cubrir todas sus casillas.
3. Cambiar de mundo en plena partida no rehace la sopa ni pierde los trazos ya fijados.
4. Redimensionar la ventana con trazos fijados: siguen encima de sus casillas.
5. Rendirse (`#solve`) con palabras ya encontradas: no duplica trazos ni abre la ventana de victoria.

Cada una tiene su prueba en la tarea que posee el código (tareas 2, 3 y 4).

---

### Task 1: HUD desde el servidor y precargas

**Files:**
- Modify: `resources/views/juegos/juego/sopa_letras.blade.php` (`@section('hud_clase','sl-hud-stats')` y `@section('hud')` con el
  `.jv-timer#sl-timer` y `#contador` de hoy; quitar el bloque `data-hud-pieza`; precargar `datos.json` como el rompecabezas).
- Modify: `public/juegos/juegos/sopa_letras/hud-ev.js` (quitar §1 «Mover las piezas del HUD»; §0 solo si el layout ya publica la
  altura —comprobarlo en `layouts/juego.blade.php`—; §2 se queda).
- Test: `tests/Browser/juego-sopa.spec.js` (nuevo).

**Interfaces:**
- Produces: `#contador` dentro de `#hud-stats` desde el HTML del servidor.

- [ ] **Step 1: prueba** `sopa: el temporizador ya viene dentro del HUD en el HTML del servidor`: pide la página con
  `request.get` y comprueba que `#hud-stats` contiene `id="contador"`; y con la página abierta, `#hud-stats #contador` visible.
- [ ] **Step 2:** `npx playwright test juego-sopa` → falla (hoy lo mueve el JS).
- [ ] **Step 3: implementar** según «Files».
- [ ] **Step 4:** `npx playwright test juego-sopa juego-arrastra-sopa-ahorcado` → verde.

### Task 2: eventos de la lógica y flujo de pantallas

**Files:**
- Modify: `public/juegos/juegos/sopa_letras/wordfindgame.js`: en `playTurn`/`select` despachar en `document`
  `new CustomEvent('sl:seleccion', {detail:{casillas}})`; en `endTurn` al acertar `sl:encontrada`
  `{detail:{palabra, casillas}}` (casillas = elementos `.puzzleSquare` en orden) y, al no quedar palabras, `sl:completa`; al
  soltar sin acierto `sl:seleccion` con `casillas: []`. Quitar de `endTurn` el manejo de `#principal`/`#final`. En `solve`,
  `sl:resuelta` `{detail:{palabras:[{palabra, casillas}]}}` solo con las no encontradas.
- Modify: `public/juegos/juegos/sopa_letras/juego.js`:
  - `sl:completa` → `terminar_juego()` a los 1500 ms (deja ver la ola);
  - categorías en `#categoriaModal` (Bootstrap) con `button.jv-choice.jv-choice--cat[data-categoria]` en lugar de
    `Swal.fire`; `seleccionar(clave)` cierra ese diálogo y abre `#nivelModal`;
  - saludo de Genio: si `localStorage['ev-sopa-saludo']` existe, ir directo a `elegir()`; si no, una sola frase
    «¡Hola! Soy Genio. Elige un tema y busca las palabras escondidas.» y guardar la marca; `#btnomitir` sigue;
  - borrar el código muerto `readText`.
- Modify: vista: quitar `#final` y el botón «Crear juego»; `#solve` pasa a «Rendirse» (`aria-label="Rendirse y ver las
  palabras"`); niveles como `<button type="button" class="nivel-container jv-choice" onclick="selectNivel(N)">`; añadir
  `#categoriaModal` con `#categorias`.
- Test: `tests/Browser/juego-sopa.spec.js`; ajustar `tests/Browser/juego-arrastra-sopa-ahorcado.spec.js` (las ayudas de sopa
  buscan `#categoriaModal .jv-choice--cat`; la prueba de victoria espera `#modal_guardar_resultado` en vez de `#final`; la de
  botones ya no busca «Resolver» sino «Rendirse»).

**Interfaces:**
- Produces (eventos en `document`): `sl:seleccion {casillas: HTMLElement[]}`, `sl:encontrada {palabra: string, casillas:
  HTMLElement[]}`, `sl:completa {}`, `sl:resuelta {palabras: {palabra, casillas}[]}`.
- Produces: `window.SlDebug` con `?sl-prueba=1`: `{ soluciones(): {palabra, casillas}[] , encontrar(palabra) }`
  (`encontrar` simula el arrastre con eventos de ratón sobre sus casillas).

- [ ] **Step 1: pruebas**
  - `sopa: al encontrar una palabra se emite sl:encontrada con sus casillas en orden` (con `SlDebug.encontrar`).
  - `sopa: encontrar las 10 abre la ventana común y no existe #final`.
  - `sopa: el saludo de Genio sale la primera vez y no la segunda` (dos cargas en el mismo contexto).
  - `sopa: ya no hay «Crear juego» y «Rendirse» marca las no encontradas sin repetir las encontradas` (Review Focus 5).
  - `sopa: arrastrar con toques encuentra la palabra` (`hasTouch`, `touchstart/touchmove/touchend` despachados; Review Focus 1).
- [ ] **Step 2:** `npx playwright test juego-sopa` → fallan las nuevas.
- [ ] **Step 3: implementar.**
- [ ] **Step 4:** `npx playwright test juego-sopa juego-arrastra-sopa-ahorcado juegos-paginas` → verde.

### Task 3: `sl-vestido.js` — trazo, efectos, fondo vivo y mundo

**Files:**
- Create: `public/juegos/juegos/sopa_letras/sl-vestido.js` (IIFE, global `SlVestido`), cargado tras `juego.js`, y
  `lab-fondo.js` en la vista.
- Test: `tests/Browser/juego-sopa.spec.js`.

**Interfaces:**
- Consumes: eventos de la tarea 2; `LabFondo.crear({caja: #mundo-fondo, mundo, reducido})`; `LabArte.vestir(nodo, mundo, vigente)`.
- Produces: capa `svg.sl-trazos` dentro de `#juego` (posición absoluta sobre la rejilla) con `rect.sl-trazo` por palabra
  (`data-palabra`, `rx` = mitad del alto, rotado según la dirección, color `--sl-c`) y un `rect.sl-trazo--vivo` provisional;
  `#Palabras .<palabra>` recibe `.wordFound` y `style="--sl-c: …"`; `.sl-ola` en `#juego` al completar; `SlVestido.colores`
  (10 colores).

- [ ] **Step 1: pruebas**
  - `sopa: la palabra encontrada queda con un trazo que cubre su primera y su última casilla y se tacha en la lista`.
  - `sopa: el trazo provisional sigue la selección y desaparece al soltar sin acertar`.
  - `sopa: palabras con tilde quedan cubiertas entera` (elige una con tilde de la categoría hidrografía; Review Focus 2).
  - `sopa: al redimensionar, los trazos siguen sobre sus casillas` (±2 px; Review Focus 4).
  - `sopa: cambiar de mundo cambia el material y conserva la sopa y los trazos` (`EVJuego.setMundo('playa')`; la letra de
    la casilla (0,0) no cambia y el número de `.sl-trazo` se mantiene; Review Focus 3).
  - `sopa: el fondo vivo se ve y sus figuras se mueven` (igual que la del rompecabezas).
  - `sopa: con movimiento reducido no hay ola ni destello` (`reducedMotion: 'reduce'`: sin `.sl-ola` ni `.sl-destello`).
- [ ] **Step 2:** `npx playwright test juego-sopa` → fallan las nuevas.
- [ ] **Step 3: implementar.** El trazo se calcula con `getBoundingClientRect` de primera y última casilla respecto a `#juego`
  y se recalcula con `ResizeObserver` sobre `#juego`. Destello: clase `.sl-destello` 400 ms en las casillas. `LabFondo`:
  `acierto` en el centro del trazo, `victoria` en `sl:completa`; modo ligero como el rompecabezas no hace falta (sin Phaser).
  Vestir al cargar y al cambiar `data-world` (con `comoMucho(…, 2500)` antes de abrir las categorías, como `pz-juego.js`).
- [ ] **Step 4:** misma orden → verde.

### Task 4: piel — bandeja, fichas, paneles y diálogos vestidos

**Files:**
- Modify (reescribir): `public/css/ev/piel-juego-sopa.css`: bandeja (`.sl-tablero`) con `--lab-muro` y relieve; fichas
  `.puzzleSquare` crema con relieve y letra oscura; `.found` deja la ficha igual (el color lo pone el trazo); paneles de
  palabras y opciones con `--lab-muro`/`--lab-suelo` y rótulos `#10141f`; `#categoriaModal` y `#nivelModal` como `.pz-modal`
  del rompecabezas (tarjetas con `--lab-tarjeta`, medallón con el icono por máscara); avisos SweetAlert vestidos; `.lab-fondo`
  a pantalla completa; capa `.sl-trazos` sin eventos de puntero; intro de Genio sin cambios de posición.
- Modify: `public/juegos/juegos/sopa_letras/estilo-pagina.css` (quitar lo que contradiga la piel; conservar colores de la ventana final).
- Test: `tests/Browser/juego-sopa.spec.js`.

- [ ] **Step 1: pruebas**
  - `sopa: a 1366×768, 1280×600 y 1024×1366 el tablero y los paneles caben bajo el HUD sin desplazamiento`.
  - `sopa: contraste AA de letras, rótulos y botones en tema claro y oscuro` (mismo cálculo que `juego-laberinto-puzzle.spec.js`).
  - `sopa: las tarjetas de categoría y nivel toman --lab-tarjeta del mundo`.
- [ ] **Step 2:** `npx playwright test juego-sopa` → fallan las nuevas que dependen de la piel.
- [ ] **Step 3: implementar.** Capturas a 1366×768 en desierto, espacio y playa, claro y oscuro; revisar a ojo.
- [ ] **Step 4:** `npx playwright test juego-sopa juego-arrastra-sopa-ahorcado marco-juego` → verde.

### Task 5: cursores temáticos

**Files:**
- Create: `public/css/ev/sl-cursores.css` (enlazada tras `piel-juego-sopa.css`) y `public/juegos/juegos/sopa_letras/cursores/`
  con SVG de 32×32: `lupa-<mundo>.svg` (6 mundos: espacio, montana, desierto, playa, pradera, aula), `lupa-<mundo>-pulsar.svg`
  y `rotulador.svg` (el color se cambia con una variante por color: `rotulador-<n>.svg`, n = 0..9, mismos colores que
  `SlVestido.colores`).
- Modify: `sl-vestido.js` añade a `#juego` la clase `sl-arrastrando` y `data-color="n"` durante la selección.

**Interfaces:**
- Consumes: `body[data-world]`, `#juego.sl-arrastrando[data-color]`.

- [ ] **Step 1: pruebas**
  - `sopa: cada mundo define su lupa en el escenario y su variante sobre botones` (computed `cursor` contiene
    `lupa-<mundo>.svg` y `lupa-<mundo>-pulsar.svg`, con `auto`/`pointer` de reserva).
  - `sopa: al arrastrar el cursor es el rotulador del color del trazo` (`rotulador-<n>.svg` con `n` = `data-color`).
  - `sopa: con forced-colors se usa el cursor del sistema` (`page.emulateMedia({forcedColors: 'active'})` → `auto`).
- [ ] **Step 2:** `npx playwright test juego-sopa -g cursor` → fallan.
- [ ] **Step 3: implementar.** Punto activo: centro del cristal de la lupa (`11 11`) y punta del rotulador (`2 30`).
- [ ] **Step 4:** misma orden → verde; captura ampliada de cada cursor para revisar que no se vea pixelado.

### Task 6: limpieza, pruebas de alrededor y documentación

**Files:**
- Delete: `public/juegos/juegos/sopa_letras/tag-it.js` (nada lo usa; causa el error heredado `$.widget`) y lo que quede sin
  uso tras quitar `#final` (comprobar con grep `victoria.webp` y las imágenes de `sopa_letras/images` e `img`).
- Modify: `tests/Browser/juegos-paginas.spec.js` (quitar `sopa_letras` de `ERRORES_HEREDADOS` y su comentario),
  `tests/Feature/JuegosPaginasTest.php` (ids de sopa: quitar `final`, añadir `categoriaModal`), `JuegosRutasTest`
  (`PROPIOS['sopa_letras']` + `sl-vestido.js`), cabecera de la vista y de `juego-arrastra-sopa-ahorcado.spec.js`,
  `docs/DOCUMENTACION_MEJORAMIENTO/REGISTRO_CAMBIOS.md` (entrada «Sopa de letras vestida (2026-12-12)»).

- [ ] **Step 1:** `grep -rn "tag-it\|#final\|Crear juego\|Resolver\|data-hud-pieza" tests resources/views/juegos/juego/sopa_letras.blade.php public/juegos/juegos/sopa_letras public/css/ev/piel-juego-sopa.css` → ajustar lo que quede.
- [ ] **Step 2:** `php artisan test --filter "JuegosPaginasTest|JuegosRutasTest|CatalogoJuegosTest|RecursosEstaticos|CssNavegadores|ServidorDesarrollo|AccesibilidadBasica"` → verde.
- [ ] **Step 3:** `npx playwright test juego-sopa juego-arrastra-sopa-ahorcado juegos-paginas recursos marco-juego --workers=2` → verde.
- [ ] **Step 4:** grabar la carga lenta (red y CPU ×4) como con el rompecabezas: el HUD sale bien desde el primer fotograma.
