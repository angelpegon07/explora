# Rompecabezas «Taller» en Phaser — plan de trabajo

> **Para quien lo ejecute:** el usuario pidió **no usar subagentes**: se ejecuta en esta sesión con superpowers:executing-plans.
> Los pasos usan casillas (`- [ ]`).

**Objetivo:** rehacer el rompecabezas (`puzzle`) con Phaser 4 como un taller: piezas con pestañas, marco del material del mundo,
mesa de madera, efectos y el diálogo final común, sin cambiar cómo se juega.

**Arquitectura:** igual que la nave. Dos módulos sin DOM (`PzCortes`, `PzPartida`) probados con `node --test`, un pintor Canvas
(`PzArte`), la escena Phaser (`PzEscena`) y el pegamento de página (`PzJuego`). Todos son scripts clásicos que cuelgan de
`window`, como `Lab*`. Reutiliza `LabArte` (marco y retales), `LabFondo` (fondo vivo) y Howler.

**Tecnología:** Phaser 4 (`public/vendor/phaser/phaser.min.js`), Howler, Bootstrap 5.3 (modales), jQuery (lo pide
`explora-api.js`), Blade con `layouts/juego`, Playwright y `node --test`.

**Diseño:** `docs/superpowers/specs/2026-12-11-rompecabezas-taller-design.md`.

## Restricciones globales

- Sin subagentes. Sin commit ni push salvo que el usuario lo pida: los pasos «Revisar» sustituyen a los commits.
- Se prueba solo en PC y tablet grande (1366×768, 1280×600 y 1024×1366); no en móvil.
- Se pasan solo las pruebas de lo que cambia. MySQL apagado: la API de resultados se intercepta en las pruebas.
- Textos en español con tildes. El código nuevo va comentado en español, con una cabecera de API como en `lab-*.js`.
- No cambian: `categorias.json`, las imágenes, niveles 4/6/8 piezas por lado (`Principiante`, `Intermedio`, `Experto`), 3
  ayudas, encaje solo en su casilla, y `guardar_resultado("Rompecabezas", piezas, segundos, nivel, categoria, 1)`.
- Ids que se conservan: `#tiempo`, `#btn_ayuda`, `#btn_reiniciar`, `#btn_salir` (oculto, `onclick` a `/juegos`), `#myModal2`
  (categoría, tarjetas en `#categorias` con clase `.contenedor_categoria`), `#myModal` (nivel, `#nivel1..3`).
- Sin `transform` ni `filter` animados en CSS fuera de transform/opacity; respetar `prefers-reduced-motion`.

## Puntos a vigilar

1. **Soltar una pieza en la casilla de otra** → vuelve a la mesa y no cuenta como puesta (Task 2 y Task 4).
2. **Cambiar el tamaño de la ventana a mitad de partida** → las piezas puestas siguen en su casilla y las sueltas dentro de la mesa (Task 4).
3. **Pulsar «Ayuda» una 4.ª vez** → no hace nada; el botón queda desactivado con el texto «Sin ayudas» (Task 2 y Task 4).
4. **64 piezas en un equipo lento** → modo ligero por debajo de 30 fps sin romper el arrastre (Task 5).
5. **Cambiar de mundo durante la partida** → cambian el marco, las tarjetas y el fondo; las piezas y su posición no (Task 5).

---

### Task 1: Cortes de las piezas (`PzCortes`)

**Archivos:**
- Crear: `public/juegos/juegos/puzzle/js/pz-cortes.js`
- Modificar: `tests/Unit/js/ayudas-laberinto.mjs`. `cargar(archivos, extras, carpeta = 'laberinto')` para cargar de `juegos/<carpeta>/js/`.
- Prueba: `tests/Unit/js/pz-cortes.test.mjs`

**Interfaces:**
- Produce: `PzCortes.crear(n: number, azar: () => number) -> { n, lados(f, c) -> { arriba, derecha, abajo, izquierda } }`.
  Cada lado vale 1 (pestaña hacia fuera), -1 (hueco) o 0 (borde).
- Produce: `PzCortes.contorno(lados, pestana = 0.22) -> string`: trazado SVG en el cuadrado unidad (0..1). Las pestañas
  salen hasta `-pestana` o `1 + pestana`. Lo usa `new Path2D(...)` escalado.
- Produce: `PzCortes.MARGEN = 0.25`: fracción del lado que rodea a la pieza en su lienzo para que quepan las pestañas.

- [ ] **Paso 1: escribir las pruebas**

```js
test('las piezas vecinas casan y los bordes son planos', () => {
    for (const n of [4, 6, 8]) {
        const k = C.crear(n, conSemilla(n));
        for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
            const l = k.lados(f, c);
            if (c < n - 1) assert.equal(l.derecha, -k.lados(f, c + 1).izquierda);
            if (f < n - 1) assert.equal(l.abajo, -k.lados(f + 1, c).arriba);
            if (f === 0) assert.equal(l.arriba, 0);
            if (c === n - 1) assert.equal(l.derecha, 0);
            if (f === n - 1) assert.equal(l.abajo, 0);
            if (c === 0) assert.equal(l.izquierda, 0);
            for (const v of [l.arriba, l.derecha, l.abajo, l.izquierda]) assert.ok([-1, 0, 1].includes(v));
        }
    }
});
test('el contorno es un trazado cerrado que no sale del margen', () => {
    const t = C.contorno({ arriba: 0, derecha: 1, abajo: -1, izquierda: 0 });
    assert.match(t, /^M/); assert.match(t, /Z$/);
    const nums = t.match(/-?\d+(\.\d+)?/g).map(Number);
    assert.ok(Math.min(...nums) >= -C.MARGEN && Math.max(...nums) <= 1 + C.MARGEN);
});
test('mismo azar, mismos cortes', () => {
    assert.deepEqual(JSON.stringify(C.crear(6, conSemilla(3)).lados(2, 2)), JSON.stringify(C.crear(6, conSemilla(3)).lados(2, 2)));
});
```

- [ ] **Paso 2:** `node --test tests/Unit/js/pz-cortes.test.mjs` → falla (no existe `pz-cortes.js`).
- [ ] **Paso 3: implementar `pz-cortes.js`.** Pestaña con dos curvas Bézier (cuello en 0,36–0,64 del lado), como la de la maqueta
  `.superpowers/brainstorm/855-1797017574/content/escena-rompecabezas-v3.html`.
- [ ] **Paso 4:** `node --test tests/Unit/js/*.test.mjs` → todo en verde (incluidas las del laberinto, por el cambio en `cargar`).

### Task 2: Estado de la partida (`PzPartida`)

**Archivos:**
- Crear: `public/juegos/juegos/puzzle/js/pz-partida.js`
- Prueba: `tests/Unit/js/pz-partida.test.mjs`

**Interfaces:**
- Consume: `PzCortes.crear`.
- Produce: `PzPartida.REGLAS = { AYUDAS: 3, AYUDA_MS: 1500 }` y `PzPartida.NIVELES = { 4: 'Principiante', 6: 'Intermedio', 8: 'Experto' }`.
- Produce: `PzPartida.crear({ n, azar }) -> Partida`:
  - `n`, `cortes`, `piezas: [{ id: 'f-c', f, c, puesta: false, mesa: { x, y, giro } }]`. `mesa.x` y `mesa.y` van de 0 a 1 dentro
    de la mesa; `giro` en grados, de -15 a 15.
  - `estado: 'listo' | 'jugando' | 'fin'`, `segundos`, `puestas`, `ayudas` (restantes).
  - `coger(id)`: el primer movimiento pasa a `'jugando'` (aquí arranca el reloj).
  - `soltar(id, f, c) -> boolean`: true solo si `f-c === id` y no estaba puesta.
  - `ayuda() -> boolean`: false sin ayudas o fuera de `'jugando'`.
  - `avanzar(ms)`: suma tiempo solo en `'jugando'`.
  - `on(evento, fn)` con los eventos `estado`, `tiempo(segundos)`, `encaje(pieza)`, `fallo(pieza)`, `ayudas(restantes)` y
    `fin({ segundos, piezas })`.
- Reparto en la mesa: rejilla de ceil(√(n·0,8)) columnas con desplazamiento al azar del 30 % de la celda, de modo que ninguna
  pieza quede tapada del todo.

- [ ] **Paso 1: escribir las pruebas**

```js
test('el reloj empieza al coger la primera pieza', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) });
    p.avanzar(5000); assert.equal(p.segundos, 0); assert.equal(p.estado, 'listo');
    p.coger('0-0'); p.avanzar(2500); assert.equal(p.segundos, 2);
});
test('una pieza solo encaja en su casilla y una sola vez', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }); p.coger('1-2');
    assert.equal(p.soltar('1-2', 2, 1), false); assert.equal(p.puestas, 0);
    assert.equal(p.soltar('1-2', 1, 2), true); assert.equal(p.soltar('1-2', 1, 2), false); assert.equal(p.puestas, 1);
});
test('al poner todas termina una vez con el tiempo y las piezas', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }), fines = [];
    p.on('fin', (r) => fines.push(r)); p.coger('0-0'); p.avanzar(61000);
    p.piezas.forEach((x) => p.soltar(x.id, x.f, x.c));
    assert.deepEqual(fines, [{ segundos: 61, piezas: 16 }]); assert.equal(p.estado, 'fin');
    p.avanzar(5000); assert.equal(p.segundos, 61);
});
test('tres ayudas y ninguna más', () => {
    const p = P.crear({ n: 4, azar: conSemilla(1) }); assert.equal(p.ayuda(), false); p.coger('0-0');
    assert.deepEqual([p.ayuda(), p.ayuda(), p.ayuda(), p.ayuda()], [true, true, true, false]); assert.equal(p.ayudas, 0);
});
test('el reparto queda dentro de la mesa, con giro moderado y sin dos piezas en el mismo sitio', () => {
    for (const n of [4, 6, 8]) {
        const p = P.crear({ n, azar: conSemilla(n) }), vistos = new Set();
        for (const x of p.piezas) {
            assert.ok(x.mesa.x >= 0 && x.mesa.x <= 1 && x.mesa.y >= 0 && x.mesa.y <= 1 && Math.abs(x.mesa.giro) <= 15);
            vistos.add(Math.round(x.mesa.x * 50) + ':' + Math.round(x.mesa.y * 50));
        }
        assert.equal(vistos.size, n * n);
    }
});
```

- [ ] **Paso 2:** `node --test tests/Unit/js/pz-partida.test.mjs` → falla.
- [ ] **Paso 3: implementar `pz-partida.js`.**
- [ ] **Paso 4:** `node --test tests/Unit/js/*.test.mjs` → todo en verde.

### Task 3: Pintor de piezas, mesa y silueta (`PzArte`)

**Archivos:**
- Crear: `public/juegos/juegos/puzzle/js/pz-arte.js`
- Prueba: `tests/Browser/juego-puzzle.spec.js` (archivo nuevo; las pruebas del puzzle salen de `juego-laberinto-puzzle.spec.js` en la Task 4)

**Interfaces:**
- Consume: `PzCortes.contorno`, `PzCortes.MARGEN`.
- Produce: `PzArte.pieza(imagen: CanvasImageSource, lados, f, c, n, lado: number) -> HTMLCanvasElement`. Mide
  `lado·(1+2·MARGEN)` por lado; recorta la imagen (cuadrada, escalada a `n·lado`) por el contorno, con borde claro, bisel
  (luz arriba a la izquierda, sombra abajo a la derecha) y canto de cartón de 2 px. La sombra no se hornea: la pone la escena.
- Produce: `PzArte.mesa(ancho, alto) -> HTMLCanvasElement`: tablones de madera con vetas y canto oscuro.
- Produce: `PzArte.silueta(imagen, lado) -> HTMLCanvasElement`: imagen en gris con opacidad 0,16 sobre `rgba(250,240,225,.92)`.

- [ ] **Paso 1: escribir la prueba** `pz-arte: la pieza es transparente fuera del contorno y opaca en su centro`. Abre
  `/juegos/juegos/puzzle/`, añade `pz-cortes.js` y `pz-arte.js` con `page.addScriptTag` y pinta una pieza de 100 px con
  pestaña a la derecha. Comprueba con `getImageData`: el alfa vale 255 en el centro (75, 75) y en la pestaña (75 + 100·1,1, 75),
  y vale 0 en la esquina (2, 2) y en el lado sin pestaña (75 − 100·0,1, 75). La mesa y la silueta miden lo pedido.
- [ ] **Paso 2:** `npx playwright test juego-puzzle -g "pz-arte"` → falla.
- [ ] **Paso 3: implementar `pz-arte.js`.**
- [ ] **Paso 4:** la misma orden → pasa.

### Task 4: Escena Phaser, página y flujo jugable

**Archivos:**
- Crear: `public/juegos/juegos/puzzle/js/pz-escena.js` y `public/juegos/juegos/puzzle/js/pz-juego.js`
- Reescribir: `resources/views/juegos/juego/puzzle.blade.php` (HUD con `@section('hud')` y `@section('hud_clase', 'pz-hud-stats')`,
  `<div id="pz-lienzo" class="pz-lienzo" role="img" aria-label="Tablero del rompecabezas y mesa con las piezas">`,
  `#message` role=status, los dos modales con los mismos ids, precarga de `categorias.json` como en el laberinto). Scripts del
  pie en orden: terminar-js, sweetalert2 (lo usa el marco), pantalla-js, ev-azar, phaser, howler, pz-cortes, pz-partida,
  pz-arte, pz-escena, pz-juego.
- Reescribir: `public/css/ev/piel-juego-puzzle.css` (escenario a pantalla bajo el HUD, tarjetas vestidas con `--lab-*` como las
  de la nave, HUD). Quitar de la vista `styles.css`, `jquery-ui.min.js` y `popper`.
- Prueba: `tests/Browser/juego-puzzle.spec.js`. Se mueven ahí, reescritas sobre `PzDebug`, las pruebas del puzzle de
  `juego-laberinto-puzzle.spec.js`, y se quita de allí la entrada `puzzle`.

**Interfaces:**
- Consume: `PzPartida`, `PzArte`, `PzCortes`, `LabArte.retales(mundo).muro` (canvas 720×480 para el marco), `LabArte.vestir`.
- Produce: `PzEscena.crear(contenedor, { imagen, partida, mundo, reducido }) -> Promise<Vista>`. Escena lógica de 1600×900
  con `Scale.FIT`. Tablero cuadrado a la izquierda (marco del 4 % del lado) y mesa a la derecha.
  - Vista: `cambiarMundo(mundo)`, `mostrarAyuda(ms)`, `celebrar()`, `aligerar()`, `piezaEnPantalla(id) -> {x, y}`,
    `casillaEnPantalla(f, c) -> {x, y}`, `renderer`, `destruir()`.
  - Arrastre con la entrada de Phaser. `dragstart` llama a `partida.coger(id)`, endereza la pieza (giro 0 en 120 ms), la sube
    al frente y le da escala 1,06 con más sombra. `drop` busca la casilla bajo el centro: si `partida.soltar` acierta, la coloca
    en 150 ms con rebote; si no, vuelve a su sitio de la mesa en 400 ms (`Back.easeOut`).
- Produce: `pz-juego.js` (flujo: pantalla completa → `#myModal2` → `#myModal` → partida). Imagen al azar
  `<id>/<1..imagenes>.png`, música `../sounds/fondo_arrastra.mp3`, `../sounds/ok.mp3` al encajar y `../sounds/victory.mp3` al
  final. Al terminar llama a `guardar_resultado("Rompecabezas", piezas, segundos, NIVELES[n], nombreCategoria, 1)` a los
  1500 ms. El HUD: `#tiempo` en mm:ss; `#btn_ayuda` con `aria-label` «Ayuda: ver la imagen completa (quedan N)», desactivado y
  con texto «Sin ayudas» a 0; `#btn_reiniciar` recarga. `#message`: «Faltan N piezas».
- Produce: `window.PzDebug` con `?pz-prueba=1`: `{ partida, vista, poner(k) }`, donde `poner(k)` coloca las k primeras piezas
  como si se soltaran bien.

- [ ] **Paso 1: escribir las pruebas** en `juego-puzzle.spec.js` (con `preparar()` igual que en el laberinto):
  - `puzzle: se arma arrastrando las 16 piezas y se abre el diálogo final`. Con el ratón, de `piezaEnPantalla(id)` a
    `casillaEnPantalla(f, c)`; después `#modal_guardar_resultado` contiene «Partida terminada».
  - `puzzle: una pieza soltada en otra casilla vuelve a la mesa y no cuenta`. Tras soltarla, `partida.puestas` es 0 y la
    pieza vuelve a `piezaEnPantalla` ±3 px de donde estaba.
  - `puzzle: el reloj marca 00:00 hasta coger la primera pieza`: 2 s después de empezar, `#tiempo` sigue en 00:00.
  - `puzzle: tres ayudas y el botón queda desactivado` (`toBeDisabled`, texto «Sin ayudas»).
  - `puzzle: el tablero es cuadrado y cabe en la ventana` a 1366×768, 1280×600 y 1024×1366. El canvas queda dentro de la
    ventana, y la diferencia de x entre `casillaEnPantalla(0,0)` y `(0,3)` es igual a la de y entre `(0,0)` y `(3,0)`, ±1 px.
  - `puzzle: tras cambiar el tamaño de la ventana, una pieza puesta sigue en su casilla` (±2 px).
  - Las de HUD en su sitio, modales bajo el HUD y `#btn_salir`, adaptadas de `juego-laberinto-puzzle.spec.js`.
- [ ] **Paso 2:** `npx playwright test juego-puzzle` → fallan.
- [ ] **Paso 3: implementar `pz-escena.js`, `pz-juego.js`, la vista y la hoja.**
- [ ] **Paso 4:** `npx playwright test juego-puzzle juego-laberinto-puzzle marco-juego` → todo en verde. Revisar a ojo
  las capturas a 1366×768.

### Task 5: Efectos, fondo vivo, mundos y modo ligero

**Archivos:**
- Modificar: `pz-escena.js` (destello y aro al encajar, brillo y confeti con `celebrar()`, sombras), `pz-juego.js` (`LabFondo`
  con las reacciones `acierto` al encajar y `victoria` al final, cambio de mundo y precarga de material e iconos con
  `comoMucho(…, 2500)` como en `lab-juego.js`).
- Modificar: `resources/views/juegos/juego/puzzle.blade.php` (cargar `lab-fondo.js`).
- Prueba: `tests/Browser/juego-puzzle.spec.js`

**Interfaces:**
- Consume: `LabFondo.crear({ caja: #mundo-fondo, mundo, reducido })` con `reaccionar(suceso, punto)` y `cambiarMundo`;
  `LabArte.vestir(nodo, mundo, vigente) -> Promise`.

- [ ] **Paso 1: escribir las pruebas:**
  - `puzzle: al cambiar de mundo cambian el marco y las tarjetas pero no las piezas`. Tras `EVJuego.setMundo('playa')`,
    `vista.mundo` es `'playa'`, `--lab-tarjeta` cambia y `piezaEnPantalla` no se mueve.
  - `puzzle: con 64 piezas en modo ligero se sigue pudiendo encajar` (`vista.aligerar()` y después `poner`/arrastre de una).
  - `puzzle: con movimiento reducido no hay confeti` (`reducedMotion: 'reduce'`, `vista.celebrar()` no crea partículas).
- [ ] **Paso 2:** `npx playwright test juego-puzzle` → fallan las nuevas.
- [ ] **Paso 3: implementar.** Modo ligero: el mismo contador de fps que `cuadro()` en `lab-juego.js` (1,5 s por encima de 33 ms
  por cuadro).
- [ ] **Paso 4:** la misma orden → todo en verde.

### Task 6: Limpieza, pruebas de alrededor y documentación

**Archivos:**
- Borrar: `public/juegos/juegos/puzzle/script.js`, `ev-puzzle.js`, `jquery-ui.min.js`, `styles.css`, `fuente.ttf` (si nada la
  usa) y lo que quede sin uso de `estilo-pagina.css`.
- Modificar: `tests/Feature/JuegosRutasTest.php` (`PROPIOS['puzzle']` pasa a los `js/pz-*.js` y `estilo-pagina.css`),
  `tests/Feature/JuegosPaginasTest.php` (ids de la línea 49: `pz-lienzo`, `btn_ayuda`, `btn_reiniciar`…, y la línea 233
  `'puzzle/js/pz-juego.js' => ['Rompecabezas']`), `tests/Feature/RecursosEstaticosPesoTest.php:32,51` (el nombre se arma ahora
  en `pz-juego.js`).
- Modificar: `docs/DOCUMENTACION_MEJORAMIENTO/REGISTRO_CAMBIOS.md` (entrada «Rompecabezas en Phaser (fecha)») y la cabecera
  de la vista.

- [ ] **Paso 1:** `grep -rn "script.js\|ev-puzzle\|jquery-ui\|styles.css\|puzzle-piece\|pieces-container" tests resources public/juegos/juegos/puzzle`.
  Lo que quede apunta al juego viejo y se ajusta.
- [ ] **Paso 2:** `php artisan test --filter "JuegosPaginasTest|JuegosRutasTest|CatalogoJuegosTest|RecursosEstaticos|CssNavegadores"` → verde.
- [ ] **Paso 3:** `npx playwright test juego-puzzle juego-laberinto juegos-paginas recursos marco-juego portal.spec portal-juegos`.
  Todo en verde salvo las 4 de `portal-juegos.spec.js` que ya fallaban (MySQL apagado y «Mapa»).
- [ ] **Paso 4:** grabar la carga lenta como con la nave (red y CPU lentas) y comprobar que el HUD y el marco salen bien desde el principio.
