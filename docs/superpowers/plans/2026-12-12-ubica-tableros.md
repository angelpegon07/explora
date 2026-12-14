# «Ubica los puntos» en Phaser: plan de trabajo

> **Para quien lo ejecute:** habilidad obligatoria superpowers:executing-plans (el usuario pidió no usar subagentes). Los pasos
> usan casillas (`- [ ]`).

**Objetivo:** rehacer el juego `arrastra` («Ubica los puntos») en Phaser 4. El mapa va clavado en un tablero distinto en cada
mundo; las etiquetas cuelgan de un hilo y, al acertar, se clavan en su punto. Se juega con ratón y con el dedo.

**Arquitectura:** como el rompecabezas (`puzzle/js/pz-*.js`).
- Reglas sin dibujo (`ub-partida.js`).
- Pintor de tableros y etiquetas en Canvas (`ub-tableros.js`).
- Escena de Phaser (`ub-escena.js`).
- Pegamento con la página (`ub-juego.js`).

La página da las ventanas de Bootstrap, el HUD desde el servidor, el fondo vivo (`LabFondo`) y la ventana final común.

**Tecnología:** Laravel/Blade sin compilación, Phaser 4 (`vendor/phaser/phaser.min.js`), Howler, Bootstrap 5.3 y Playwright.

**Diseño:** `docs/superpowers/specs/2026-12-12-ubica-tableros-design.md`

## Restricciones globales

- Todo en español: textos, comentarios, nombres y mensajes de prueba.
- Sin subagentes. Probar solo en PC y tableta grande: 1366×768, 1280×600 y 1024×1366.
- Sin commits ni push salvo que el usuario lo pida.
- No arrancar MySQL. Las pruebas de navegador interceptan `/api/v1/*`.
- Comando de navegador: `EXPLORA_BASE_URL=http://127.0.0.1:8080 npx playwright test <spec> --reporter=line --workers=2`.
- Lo que no cambia:
  - los datos (`data.js`, sus puntos y coordenadas de 0 a 1);
  - los 8 puntos por partida;
  - los niveles `selectNivel(4)` Principiante y `selectNivel(2)` Experto;
  - el resultado `guardar_resultado("Arrastra y suelta", 8, segundos, nivel, categoría, 1)`;
  - los ids `#contador`, `#resetGame`, `#categoryModal` y `#nivelModal`.
- Radio de acierto: 0,1 en coordenadas del mapa (el mismo de hoy), pero solo entre los 8 puntos de la partida.
- Los marcos **no** usan `LabArte` (muros de los otros juegos); cada mundo tiene su tablero propio.
- Con `prefers-reduced-motion`: sin vuelo, temblor, balanceo ni confeti (las etiquetas se colocan al instante).
- Por debajo de 30 fotogramas por segundo, modo ligero: sin sombras ni balanceo, y fondo aligerado.

## Puntos que vigilar en la revisión

1. Soltar una etiqueta fuera del tablero o encima de otra etiqueta: vuelve a su sitio, nunca se pierde.
2. Zoom alto y luego soltar: el acierto se calcula en coordenadas del mapa, no de la pantalla (prueba en la tarea 4).
3. Cambiar de mundo con una etiqueta en la mano: se rehace el tablero sin soltarla ni perder aciertos (prueba en la tarea 5).
4. Nombres muy largos («CHAMÍES (EMBERÁ-CHAMÍ)», «cactus cardón ( Cereus hexagonus ),») caben en la etiqueta en dos líneas
   como mucho (prueba en la tarea 3).
5. Que se acabe el tiempo con una etiqueta cogida: el aviso de tiempo sale y la escena deja de aceptar intentos (prueba en la
   tarea 3).

---

### Task 1: reglas de la partida (`ub-partida.js`)

**Archivos:**
- Crear `public/juegos/juegos/arrastra/js/ub-partida.js`.
- Prueba: `tests/Unit/js/ub-partida.test.mjs`.

**Interfaces:**
- Produce (global `UbPartida`):
  - `REGLAS = { PUNTOS: 8, RADIO: 0.1 }`, `NIVELES = { 4: 'Principiante', 2: 'Experto' }`.
  - `crear({ lugares: [{name, x, y}], minutos, azar }) -> Partida`.
  - Partida:
    - `puntos: [{ id, nombre, x, y, puesto }]` (8, con `x` e `y` como números);
    - `etiquetas: [id…]` (barajadas);
    - `estado` (`'jugando' | 'fin' | 'agotado'`), `aciertos`, `segundos`;
    - `intentar(id, x, y) -> { ok, punto }`: `punto` es el más cercano de los 8 dentro de RADIO, o `null`;
    - `avanzar(ms)`, `agotar()`, `on(evento, fn)`.
  - Eventos: `acierto(punto)`, `fallo({ id, punto })`, `tiempo(segundos)`, `fin({ segundos, aciertos })`, `agotado()`.

- [ ] **Paso 1: escribir las pruebas que fallan** en `ub-partida.test.mjs`, cargando con `cargar(['ub-partida.js'], {}, 'arrastra')` y
  `conSemilla`:
  - `elige 8 puntos distintos y números`: 8 ids únicos, `typeof x === 'number'`, y las etiquetas son esos 8 ids.
  - `con menos de 8 lugares usa todos`: con 5 lugares, 5 puntos.
  - `acierta solo su punto`: `intentar(id, x, y)` en su punto da `ok: true`; en el punto de otra etiqueta da `ok: false` con
    `punto` = ese otro.
  - `solo cuentan los 8 de la partida`: soltar sobre un lugar de la categoría que no está entre los 8 da `punto: null`.
  - `fuera del radio no hay punto`: a 0,11 de distancia de todo, `punto: null`.
  - `un punto puesto no se vuelve a aceptar`: el segundo intento sobre el mismo punto da `ok: false`.
  - `fin con 8 aciertos`: emite `fin` con `aciertos: 8` y el estado pasa a `'fin'`.
  - `agotar detiene los intentos`: tras `agotar()`, `intentar` da `ok: false` y el estado es `'agotado'`.
- [ ] **Paso 2:** `bash -c 'node --test tests/Unit/js/ub-partida.test.mjs'`. Esperado: FALLA (no existe el archivo).
- [ ] **Paso 3:** implementar `ub-partida.js` con el patrón de `pz-partida.js`: IIFE sobre `window`, barajado Fisher-Yates con `azar`.
- [ ] **Paso 4:** misma orden. Esperado: todas pasan.

### Task 2: tableros y etiquetas en Canvas (`ub-tableros.js`)

**Archivos:**
- Crear `public/juegos/juegos/arrastra/js/ub-tableros.js`.
- Prueba: `tests/Browser/juego-ubica.spec.js` (nuevo).

**Interfaces:**
- Produce (global `UbTableros`):
  - `MUNDOS = ['aula', 'montana', 'playa', 'desierto', 'espacio', 'pradera']`.
  - `paleta(mundo) -> { marco, fondo, acento, texto, confeti: [5 colores] }`.
  - `marco(mundo, ancho, alto, escala) -> HTMLCanvasElement`: marco con el hueco transparente para el mapa, de grosor
    `GROSOR = 0.06` del lado menor.
  - `liston(mundo, ancho, alto, escala)`: listón del que cuelgan las etiquetas.
  - `etiqueta(mundo, texto, escala) -> { lienzo, ancho, alto }`: tarjeta con agujero y el texto en dos líneas como mucho, sin
    pasar de 220 px de ancho a escala 1.
- Materiales:
  - aula: corcho con chinchetas;
  - montaña: tablones con cuerda;
  - playa: madera de playa con cuerda;
  - desierto: cuero cosido con pergamino;
  - espacio: panel metálico con remaches;
  - pradera: mimbre trenzado.

  Todos se dibujan con Canvas 2D, sin imágenes nuevas, y con azar fijo por mundo (el mismo dibujo en cada carga).

- [ ] **Paso 1: pruebas que fallan** (cargan la página con `?ub-prueba=1` y usan `UbTableros` desde `page.evaluate`):
  - `ubica: cada mundo pinta un marco distinto`: firma de píxeles (media de color de 64 muestras del borde) distinta entre los 6
    mundos, y el centro transparente.
  - `ubica: el marco no es el de LabArte`: la firma del marco de `montana` difiere de la de `LabArte` en ese mundo (no copia los
    muros).
  - `ubica: la etiqueta parte los nombres largos en dos líneas y no pasa de 220 px`: con «CHAMÍES (EMBERÁ-CHAMÍ)» y «cactus
    cardón ( Cereus hexagonus ),».
- [ ] **Paso 2:** `npx playwright test juego-ubica -g "marco|etiqueta"`. Esperado: FALLA.
- [ ] **Paso 3:** implementar y cargar el archivo en la vista (antes de la escena). Para comparar con `LabArte`, la prueba usa
  `LabArte.vestir`, que ya existe en todas las páginas.
- [ ] **Paso 4:** misma orden. Esperado: pasan. Captura de los 6 marcos a 1366×768 para revisarlos a ojo.

### Task 3: escena, arrastre y partida completa

**Archivos:**
- Crear `arrastra/js/ub-escena.js` y `arrastra/js/ub-juego.js`.
- Modificar `resources/views/juegos/juego/arrastra.blade.php`:
  - `@section('hud')` con `#ar-timer` y `#contador`;
  - lienzo `#ub-lienzo` con `aria-label="Mapa clavado en el tablero y etiquetas por ubicar"`;
  - `#ub-mensaje` (región viva);
  - ventanas con el paso 1 de 2 y el paso 2 de 2;
  - carga de Phaser, Howler, `lab-fondo.js` y los `ub-*.js`.
- Borrar `arrastra/game.js`, `hud-ev.js`, `panzoom.min.js` y `styles.css`.
- Prueba: `juego-ubica.spec.js`.

**Interfaces:**
- `UbEscena.crear({ lienzo, mundo, mapa, puntos, etiquetas, reducido, alSoltar(id, x, y) }) -> Vista`, donde `x` e `y` son
  coordenadas del mapa de 0 a 1.
- Vista:
  - `clavar(id)`, `devolver(id)`, `zoom(f)`, `mover(dx, dy)`, `cambiarMundo(m)`, `aligerar()`, `celebrar()`;
  - `puntoEnPantalla(id)` y `etiquetaEnPantalla(id)` en px de la página, para las pruebas.
- `UbDebug` (solo con `?ub-prueba=1`): `{ partida, vista, ubicar(id) }`.
- Escena: 1600×900 con FIT, tablero con el mapa a la izquierda y listón con las 8 etiquetas a la derecha. Con la ventana más alta
  que ancha, el listón va debajo (escena 900×1400).

- [ ] **Paso 1: pruebas que fallan:**
  - `ubica: HUD desde el servidor`: `#contador` está en `#hud-stats` desde el HTML; no hay `data-hud-pieza`.
  - `ubica: arrastrar con el ratón al punto correcto clava la etiqueta`: con el ratón real, desde `etiquetaEnPantalla` hasta
    `puntoEnPantalla`; `partida.aciertos === 1` y `#ub-mensaje` dice «Correcto…».
  - `ubica: soltar en el punto equivocado o fuera del tablero devuelve la etiqueta`: la etiqueta vuelve a su sitio del listón (±4 px).
  - `ubica: arrastrar con toques`: con `hasTouch` y eventos de puntero táctiles, un acierto.
  - `ubica: ubicar las 8 abre la ventana final con 8 y la categoría`: intercepta `/api/v1/resultados` y comprueba el cuerpo.
  - `ubica: se acaba el tiempo con una etiqueta en la mano`: `partida.agotar()` mientras el ratón está pulsado sobre una etiqueta;
    sale el aviso y soltar ya no acierta.
  - `ubica: sin errores de JS`: ninguno, y `panzoom` ya no existe.
- [ ] **Paso 2:** `npx playwright test juego-ubica`. Esperado: las nuevas FALLAN.
- [ ] **Paso 3:** implementar.
  - El arrastre usa los punteros de Phaser (ratón y dedo).
  - La etiqueta cogida pasa al frente y se levanta.
  - El reloj (`iniciarContador`) se lleva a `ub-juego.js` con los mismos avisos de SweetAlert.
- [ ] **Paso 4:** `npx playwright test juego-ubica`. Esperado: pasan.

### Task 4: zoom y desplazamiento

**Archivos:** `ub-escena.js`, vista (los 6 botones siguen siendo `<button>` de la página con sus ids `#zoomIn`, `#zoomOut`,
`#panUp`, `#panDown`, `#panLeft` y `#panRight`) y `juego-ubica.spec.js`.

- [ ] **Paso 1: pruebas que fallan:**
  - `ubica: los botones acercan, alejan y mueven el mapa`: cambian el tamaño y la posición de `puntoEnPantalla`.
  - `ubica: la rueda acerca hacia el puntero`: el punto bajo el ratón se queda bajo el ratón (±6 px).
  - `ubica: con zoom 2× se acierta igual`: tras `zoom(2)` y `mover`, arrastrar al punto sigue acertando.
  - `ubica: arrastrar el mapa vacío lo desplaza y no coge etiquetas`.
  - `ubica: el zoom se queda entre 1× y 4× y el mapa no se sale del marco`.
  - `ubica: el texto de las etiquetas clavadas se rehace al acercar` (la textura de la etiqueta tiene más resolución a 3×).
- [ ] **Paso 2:** comprobar que fallan.
- [ ] **Paso 3:** implementar con una cámara recortada al hueco del marco. Pellizco con dos punteros.
- [ ] **Paso 4:** comprobar que pasan.

### Task 5: efectos, fondo vivo y cambio de mundo

**Archivos:** `ub-escena.js`, `ub-juego.js` y `juego-ubica.spec.js`.

- [ ] **Paso 1: pruebas que fallan:**
  - `ubica: al acertar hay destello y el fondo reacciona`: la vista registra `ultimoEfecto === 'destello'` y `LabFondo.reaccionar`
    recibe `acierto`.
  - `ubica: al fallar el punto tiembla`: `ultimoEfecto === 'temblor'`.
  - `ubica: al completar, balanceo y confeti`: `ultimoEfecto === 'celebrar'` y hay partículas.
  - `ubica: con movimiento reducido no hay vuelo, temblor, balanceo ni confeti`, pero la partida termina igual.
  - `ubica: cambiar de mundo cambia el tablero y conserva aciertos y la etiqueta en la mano`.
  - `ubica: el fondo vivo se ve y se mueve` (como en la sopa).
  - `ubica: modo ligero por debajo de 30 fps` (con `UbDebug.vista.aligerar()` se quitan sombras y balanceo).
- [ ] **Paso 2:** comprobar que fallan.
- [ ] **Paso 3:** implementar. El confeti usa `paleta(mundo).confeti`.
- [ ] **Paso 4:** comprobar que pasan.

### Task 6: piel (ventanas de tablero, tamaños, contraste) y cursores

**Archivos:**
- Reescribir `public/css/ev/piel-juego-arrastra.css`.
- Recortar `arrastra/estilo-pagina.css`.
- Crear `public/css/ev/ub-cursores.css` y `arrastra/cursores/` (`chincheta-<mundo>.svg` y `mano.svg`).
- Tarjetas de categoría: `button.jv-choice` con la imagen de la categoría y el nombre en un rótulo.
- `ub-juego.js` pone el fondo de las ventanas con `UbTableros.marco` (como imagen de datos en `--ub-marco`) y el color
  `paleta().fondo`.

- [ ] **Paso 1: pruebas que fallan:**
  - `ubica: las ventanas llevan el tablero del mundo` (`--ub-marco` con `data:` y distinto por mundo).
  - `ubica: tema claro y oscuro: contraste AA` en títulos, tarjetas, botones y `#contador`.
  - `ubica: a <tamaño> la escena y los botones caben sin desplazarse`, para los 3 tamaños.
  - `ubica: cursor de chincheta por mundo y mano al arrastrar` (`mano.svg` sobre el lienzo con `.ub-arrastrando`).
  - `ubica: con forced-colors, cursores del sistema`.
- [ ] **Paso 2:** comprobar que fallan.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** comprobar que pasan, más capturas de 3 mundos.

### Task 7: limpieza, pruebas de alrededor y documentación

**Archivos:**
- `juego-arrastra-sopa-ahorcado.spec.js`: las pruebas de arrastra pasan a `juego-ubica.spec.js` o se adaptan, y se quita
  `panzoom.on` de los errores heredados.
- `juegos-paginas.spec.js`: se quita `arrastra` de `ERRORES_HEREDADOS`.
- `JuegosPaginasTest`, `JuegosRutasTest` (`PROPIOS['arrastra']` = los `js/ub-*.js` y `estilo-pagina.css`; recuento de
  «volver») y `CatalogoJuegosTest` (`arrastra` → `js/ub-partida.js`, que debe contener «Principiante» y «Experto»).
- `RecursosEstaticosPesoTest`, si menciona archivos borrados.
- Imágenes de `arrastra/img/` sin uso.
- Cabecera de la vista y entrada «Ubica los puntos en Phaser: «Tableros» (2026-12-12)» en
  `docs/DOCUMENTACION_MEJORAMIENTO/REGISTRO_CAMBIOS.md`.

- [ ] **Paso 1:** `grep -rn "panzoom\|game.js\|hud-ev\|styles.css\|data-hud-pieza" tests resources/views/juegos/juego/arrastra.blade.php
  public/juegos/juegos/arrastra app` y ajustar.
- [ ] **Paso 2:** `php artisan test --filter "JuegosPaginasTest|JuegosRutasTest|CatalogoJuegosTest|RecursosEstaticos|CssNavegadores|ServidorDesarrollo|AccesibilidadBasica"`.
  Esperado: en verde.
- [ ] **Paso 3:** `npx playwright test juego-ubica juego-arrastra-sopa-ahorcado juegos-paginas --workers=2` y
  `bash -c 'node --test tests/Unit/js/*.test.mjs'`. Esperado: en verde.
- [ ] **Paso 4:** grabar la carga lenta (red y procesador ×4). El HUD debe salir bien desde el principio y las ventanas ya vestidas.
