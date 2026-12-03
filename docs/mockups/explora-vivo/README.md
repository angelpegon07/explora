# Explora vivo · maquetas navegables

Base del nuevo sistema visual de Explora. Son maquetas **estáticas** (HTML/CSS/JS sin
dependencias ni build), fuera de `public/`: no se despliegan y **no tocan la aplicación**.

Idea: el mapa ilustrado y los fondos de cada juego son los protagonistas; la interfaz que
los rodea es moderna, limpia, amable y «táctil» (tarjetas redondeadas, vidrio translúcido
sobre el mapa, sombras suaves con tinte y microinteracciones con rebote).

## Cómo verlo

Desde la raíz del repositorio:

```bash
php -S 127.0.0.1:8081 -t docs/mockups/explora-vivo docs/mockups/explora-vivo/router.php
# abrir http://127.0.0.1:8081/
```

o con `launch` (configuración `explora-mockups` de `.claude/launch.json`, puerto 8081).

`router.php` sirve la carpeta y, además, todo lo que empiece por `/assets/` desde `public/`
(primero `public/assets/<ruta>`, y si no existe `public/<ruta>`). Así las maquetas usan los
recursos reales: `/assets/maps/colombia.webp`, `/assets/img/logo.png`,
`/assets/juegos/images/sopa.png`… Es una herramienta solo de desarrollo: rechaza `..`,
bytes nulos, dotfiles y `.php`, resuelve con `realpath` y exige quedar dentro de la carpeta
o de `public/`, y solo sirve extensiones de una lista cerrada.

Nota: `icons.svg` se referencia con `<use href="icons.svg#i-…">` (archivo externo), por lo
que hay que verlo por HTTP, no abriendo el HTML con `file://`.

## Archivos

| Archivo | Para qué |
|---|---|
| `tokens.css` | Contrato de diseño: color (claro/oscuro), categorías, tipografía, radios, espaciado, sombras, vidrio, movimiento, z-index + reset y estilos base |
| `components.css` | Componentes `ev-*` (solo usan tokens) |
| `icons.svg` | Sprite de 29 íconos de trazo redondeado de 2 px |
| `mockup.js` | Utilidades: tema, diálogos, hojas, chips, pestañas, toasts, confeti, progreso |
| `radial.css` / `radial.js` | Menú radial «girasol» `ev-radial` (sustituye al dock en las páginas de producto) |
| `index.html` | Tablero de diseño (muestrario de todo) |
| `router.php` | Router del servidor integrado de PHP |

Las páginas siguientes (`portada.html`, `ficha.html`, `juegos.html`, `juego.html`,
`perfil.html`) se construyen con:

```html
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
<script src="mockup.js"></script>   <!-- al final del body -->
```

## Tokens (resumen)

Todos llevan prefijo `--ev-`. El tema oscuro se activa con `prefers-color-scheme` y con
`<html data-theme="dark">`; `data-theme="light"` fuerza el claro.

- **Color semántico** (cambia con el tema): `bg`, `bg-2`, `surface`, `surface-2`, `text`,
  `text-soft`, `text-muted`, `border`, `border-strong`; y por rol `primary`, `accent`,
  `info`, `danger`, `success` con sus variantes `-edge` (borde inferior «táctil»), `on-*`
  (texto sobre el fondo), `-text` (texto/enlace sobre superficie), `-soft` (fondo suave) y
  `-bright` (decorativo/íconos grandes). Anillo de foco: `focus`, `focus-edge`, `focus-gap`.
- **Paleta cruda** (fija): `--ev-selva-50…900`, `--ev-sol-*`, `--ev-mar-*`, `--ev-coral-*`,
  `--ev-exito-*`, `--ev-tinta-*`, `--ev-crema-*`, medallas `--ev-oro/plata/bronce`.
- **Categorías**: `--ev-cat-1…11-soft | -strong | -text` (+ `--ev-cat-on`).
- **Tipografía**: `--ev-font-display` (Fredoka), `--ev-font-body` (Nunito),
  `--ev-fs-display|h1|h2|h3|h4|body|small|caption` (fluidas con `clamp()`), `--ev-lh-*`.
- **Forma**: `--ev-radius-xs|sm|md|lg|xl|pill` (8, 12, 16, 24, 32, 999).
- **Espaciado**: `--ev-space-1…12` (4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 px),
  `--ev-gutter`, `--ev-container`, `--ev-tap` (44 px).
- **Sombras**: `--ev-shadow-sm|md|lg|glow`; **vidrio**: `--ev-glass-bg`, `-bg-strong`,
  `-border`, `-shadow`, `-blur`.
- **Movimiento**: `--ev-dur-fast|base|slow|slower` (120/200/320/480 ms),
  `--ev-ease-out`, `--ev-ease-in-out`, `--ev-spring`.
- **Capas**: `--ev-z-base|raised|sticky|dock|sheet|dialog|toast|tooltip`.

## Decisiones

- **Solo `transform` y `opacity` se animan.** Los cambios de color y sombra se resuelven con
  capas `::before`/`::after` cuya opacidad se anima (botón, tarjeta, chip, dock); el progreso
  usa `scaleX`, el temporizador también, y el shimmer usa `translateX`. La única excepción es
  `visibility` en la hoja/velo (con retardo) para que el contenido cerrado no sea enfocable.
- **Botones «táctiles»**: borde inferior sólido (`box-shadow` estático) y hundimiento al pulsar
  con `translateY`.
- **Anillo de foco de tres capas** (hueco 2 px + anillo 3 px Sol/Mar + filete de tinta 1 px):
  el Sol sobre crema solo da 1.46:1, así que el filete de tinta garantiza el 3:1 exigible.
  Se declara con `!important` en `tokens.css` para vencer a las sombras de cada componente.
- **Color nunca es el único indicador**: los chips llevan punto/marca de verificación, las
  insignias de acierto/error llevan icono, el ranking muestra el número.
- **Tamaños de botón**: `sm` mide 36 px visibles pero amplía el área táctil a 44 px.
- **Hoja** (`ev-sheet`): no modal en escritorio (el mapa sigue interactivo), modal con velo en
  móvil; `inert` mientras está cerrada.
- **Diálogo**: `<dialog>` nativo (foco atrapado y Escape gratis) con animación de salida.
- El hero y los paneles de vidrio usan `/assets/maps/colombia.webp`.

## Razones de contraste (WCAG 2.x)

Calculadas con un script; el desglose completo (incluidas las 11 categorías) está en el
comentario de cabecera de `tokens.css`. Mínimos: 4.5:1 texto normal, 3:1 texto grande y UI.

| Par | Claro | Oscuro |
|---|---|---|
| Texto sobre fondo | 15.13 (#14213D / #FFF8EC) | 15.40 (#F4F1E8 / #0F1A2E) |
| Texto sobre superficie | 15.97 | 13.50 |
| Texto atenuado sobre superficie | 5.82 | 7.32 |
| Botón primario Selva | 4.89 (blanco / #0A7F72) | 6.31 (#0F1A2E / #26AE9D) |
| Enlace/texto Selva sobre superficie | 6.85 (#09665C) | 7.16 (#55C3B5) |
| Botón Sol | 10.33 (tinta / #FFC83D) | 10.33 |
| Enlace Mar sobre superficie | 5.69 (#1F66BD) | 7.38 (#7DB8FF) |
| Botón Mar | 5.69 | 8.42 (tinta / #7DB8FF) |
| Texto Coral sobre superficie | 5.91 (#B33A28) | 6.65 (#FF8A78) |
| Botón Coral | 5.14 (blanco / #C2412E) | 6.97 (tinta / #FF8A78) |
| Texto Éxito sobre superficie | 6.21 (#176F3E) | 8.33 (#5CD68F) |
| Botón Éxito | 5.03 (blanco / #1B7F48) | 7.74 (tinta / #4CCB82) |
| Borde de campo (UI) | 3.48 (#7C8AA5) | 4.76 |
| Foco: filete de tinta / hueco | 15.13 | anillo Mar 8.42 |
| Categorías: texto sobre fondo suave | 5.02 a 5.30 | 5.53 a 5.77 |
| Categorías: borde/icono sobre fondo suave | 3.04 a 4.31 | 3.05 a 3.45 |
| Chip activo (blanco sobre color de texto de categoría) | peor caso 5.89 | tinta sobre color claro, ≥ 4.5 |

Los colores «brillantes» (`--ev-selva-500`, `--ev-exito-500`…) son decorativos: no usarlos
como único portador de texto. El éxito brillante sobre blanco solo da 2.70:1, así que los
bordes e iconos funcionales de éxito usan `--ev-success-text` / `--ev-exito-600`.

## Categorías

| # | Categoría | Color base |
|---|---|---|
| 1 | Departamentos | índigo `#5865E0` |
| 2 | Etnias | tierra `#A8643A` |
| 3 | Sitios de interés | cian `#0A93B8` |
| 4 | Gastronomía | tomate `#D9473F` |
| 5 | Festividades | magenta `#C73E9A` |
| 6 | Música y danza | violeta `#8A4FD8` |
| 7 | Personajes célebres | ocre `#AD821C` |
| 8 | Artesanías | naranja `#CF6F20` |
| 9 | Fauna | lima `#5A9621` |
| 10 | Flora | esmeralda `#1E9654` |
| 11 | Economía | pizarra `#3F6FA8` |

Uso: `<button class="ev-chip" data-cat="4">`, `<span class="ev-badge" data-cat="4">`,
`<a class="ev-card" data-cat="4">`.

## Para la implementación real

1. **Autoalojar las fuentes** (Fredoka y Nunito, variable, subconjunto latino, `woff2`) en
   `public/fonts/` con `@font-face` y `font-display: swap`; quitar los `<link>` de Google Fonts
   de las maquetas (solo están para la maqueta). Precargar solo la de títulos/cuerpo críticas.
2. **Tokens**: copiar `tokens.css` a `public/css/tokens.css` y cargarlo antes que cualquier
   otra hoja del layout Blade; los estilos existentes pueden migrar poco a poco leyendo los
   `--ev-*` (los nombres son el contrato: no renombrar).
3. **Componentes**: migrar botones, campos, chips, tarjetas, diálogos (`<dialog>`), hoja,
   pestañas, toasts, progreso, dock y ranking a los `ev-*`, retirando Bootstrap/Font Awesome
   donde se sustituyan. El sprite `icons.svg` iría a `public/icons/` (o se inlinea en el
   layout para evitar la petición externa y el problema de `<use>` entre orígenes).
4. **JS**: `mockup.js` es solo para la maqueta; en la app, portar a módulos pequeños
   (tema con `localStorage` + `prefers-color-scheme`, gestión de foco de diálogo y hoja,
   toasts con `aria-live`, confeti desactivado con `prefers-reduced-motion`).
5. **Rendimiento**: el vidrio (`backdrop-filter`) es costoso; limitarlo a 2-3 paneles
   simultáneos sobre el mapa. Animar siempre `transform`/`opacity`.
6. **Accesibilidad**: mantener el anillo de foco global, áreas de 44 px, `aria-pressed` en
   chips, `role="tablist"` en pestañas y revisar contraste si se añaden colores.

## Menú radial «girasol» (`ev-radial`)

Sustituye al dock en `portada`, `ficha`, `juegos` y `perfil` (en `juego.html` no hay menú: el HUD ya
tiene «volver»). Es el menú del producto real (botón naranja con «+» que despliega seis accesos en
arco) adaptado al estilo nuevo. Hojas: `radial.css` + `radial.js` (se cargan tras `components.css` y
`mockup.js`). Demo y variantes en `index.html#radial`.

### Marcado

```html
<div class="ev-radial" data-ev-radial>              <!-- data-side="left" espeja el arco -->
  <div class="ev-radial__scrim" aria-hidden="true"></div>
  <div class="ev-radial__anchor">
    <div class="ev-radial__halo ev-radial__halo--outer" aria-hidden="true"></div>
    <div class="ev-radial__halo ev-radial__halo--inner" aria-hidden="true"></div>
    <button type="button" class="ev-radial__fab" aria-expanded="false" aria-controls="ev-radial-nav"
            aria-label="Abrir menú de opciones">
      <span class="ev-radial__face"><svg class="ev-radial__plus" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 5v18M5 14h18"/></svg></span>
    </button>
    <nav class="ev-radial__nav" id="ev-radial-nav" aria-label="Menú de opciones" inert aria-hidden="true">
      <ul class="ev-radial__list">
        <li class="ev-radial__li"><a class="ev-radial__item" href="portada.html" aria-current="page">
          <img class="ev-radial__img" data-src="/assets/img/general.png" data-icon="map" alt="" width="120" height="120" decoding="async">
          <span class="ev-radial__label">Mapa</span></a></li>
        <!-- … 6 ítems. Sin página: href="#" data-ev-radial-toast="Disponible en la versión real" -->
      </ul>
    </nav>
  </div>
</div>
```

Ítems: Mapa → `portada.html` (`general.png`), Juegos → `juegos.html` (`juegos.png`), Test →
`ficha.html#test` (`test.png`), Chat / Línea de tiempo / Viaja y explora → `#` con aviso
(`chat.png`, `linea.png`, `maquina.png`). Las ilustraciones originales ya son insignias redondas con
su propio aro: se recortan en círculo y se les añade un aro blanco/crema y sombra suave.

Las `<img>` llevan `data-src` (no `src`) y `data-icon`: `radial.js` pone el `src` solo en el estilo ilustrado, así
que en el plano no se descarga ninguna PNG (el analizador de precarga del navegador no ve un `src`).

### API

- `radial.js` enlaza solo los `[data-ev-radial]`. `window.EVRadial`: `init(root)`, `open(root, {focus})`,
  `close(root, {returnFocus})`, `toggle(root)`, `layout(root)`. Eventos `ev-radial:open` / `ev-radial:close`.
- Atributos de la capa: `data-side="left"` (FAB abajo-izquierda, arco espejado), `data-arc="90"` (grados),
  `data-radius="210"` (px base). Clase `ev-radial--contained` para usarlo dentro de un recuadro
  (posicionado) en vez de en el viewport.
- Variables CSS: `--ev-radial-fab` / `-fab-edge` / `-on-fab` / `-ring` / `-glow` (color y sombra con tinte),
  `--ev-radial-halo-outer|inner`, `--ev-radial-scrim`, `--ev-radial-fab-size` (64 / 60 px),
  `--ev-radial-item-size` (60 / 56 px), `--ev-radial-r` (radio base, en px), `--ev-radial-gap`.
  `--ev-radial-r-eff` lo fija radial.js.

### Geometría

- Ítem *i* de *n* = 6 en el ángulo φ = i · 90°/5 = 0°, 18°, 36°, 54°, 72°, 90°, medido desde la vertical.
  Posición desde el centro del FAB: x = ∓R·sen φ, y = −R·cos φ (FAB derecho: x negativa; izquierdo: positiva).
- R = 210 px (ítems de 60 px, FAB de 64 px) y R = 192 px bajo 560 px de ancho (ítems de 56 px, FAB de 60 px).
  Con ítems de ≥ 56 px el mínimo para que no se toquen es ~180 px (cuerda = 2·R·sen 9°), por eso en móvil el radio
  baja menos que los 150–170 px que se barajaban: no cabrían seis ítems táctiles. radial.js recorta R si el
  ítem más lejano (o la etiqueta de arriba) se saldría del viewport; se comprobó sin ítems ni etiquetas fuera
  de pantalla ni solapados en 375×812, 800×500, 800×900, 1366×768 y 1920×1080.
- Halos: dos discos concéntricos oscuros y translúcidos de radios R + 70 px y R − 42 px, que crecen con `scale`
  y rebote; donde se superponen queda más oscuro (la «roseta»). Detrás, un velo suave cierra al hacer clic fuera.
- Apertura escalonada (45 ms por ítem) con rebote usando solo `translate`/`scale`/`opacity`; el cierre es más
  rápido y en orden inverso. El hover usa el `<a>` (no hereda el retardo del escalonado).
- Etiquetas (píldoras de vidrio): encima en los ítems de 0°–36° (con un pequeño abanico horizontal ∝ sen φ para que
  no se pisen) y hacia fuera del arco en los de 54°–90°. Siempre visibles con el menú abierto; en pantallas muy
  estrechas (< 340 px) solo en hover/foco. En móvil se parten en dos líneas.

### Botón principal

Naranja derivado del acento (#FF9A1F, entre el Sol #FFC83D y el naranja original #ff9819), relieve 3D con base
#C96A00 y sombra con tinte naranja. El «+» va en tinta #14213D: **7,53:1** sobre el naranja (el blanco daría
2,12:1). Gira −45° al abrir (queda «×»). El pulso en reposo es un anillo que se expande y se desvanece
(`transform` + `opacity`), apagado abierto y con `prefers-reduced-motion`. Sin `box-shadow` en el botón: el anillo
de foco global se ve completo.

### Estilo «plano» (variante propuesta) y cómo compararlo

Variante con discos de color sólido de la paleta nueva y los iconos de trazo del sprite (`map`, `game`, `test`, `chat`,
`timeline`, `trip`) en lugar de las seis PNG. Mismo tamaño (60/56 px), geometría, aro crema, halos, etiquetas, teclado,
`data-side="left"`, hover/foco/activo y `prefers-reduced-motion`. El estilo **ilustrado** sigue siendo el predeterminado.

**Cómo se elige** (de más a menos prioridad):

1. `data-style="flat|illustrated"` en el `.ev-radial` (o la clase `ev-radial--flat`): estilo **fijo** de esa capa
   (así son las demos A/B de `index.html#radial-comparar`).
2. Parámetro de URL `?menu=plano` / `?menu=ilustrado` (también `flat` / `illustrated`) en **cualquier** página; `radial.js`
   lo guarda en `sessionStorage["ev-radial-style"]` (con `try/catch`) y se mantiene al navegar entre maquetas.
3. El estilo guardado en la sesión. Sin nada: `illustrated`.

Control visible: chips «Estilo del menú: Ilustrado | Plano» en `index.html#radial` (`<button class="ev-chip"
data-ev-radial-style="flat|illustrated" aria-pressed>`; cualquier elemento con ese atributo funciona) y enlaces de
comparación en la sección «Maquetas» del tablero. No hay controles en las páginas de producto.
API: `EVRadial.getStyle()`, `EVRadial.setStyle('flat'|'illustrated', {persist})`; evento `ev-radial:style` en `document`.

**Implementación.** `radial.js` construye el marcado según el modo: en plano inserta en cada ítem
`<span class="ev-radial__disc"><svg class="ev-radial__icon"><use href="icons.svg#i-…"/></svg></span>` y no toca las
`<img>`; en ilustrado asigna `src` desde `data-src` la primera vez y no construye el disco. El color sale de
`--ev-radial-c-<icono>` / `--ev-radial-on-<icono>` (claro y oscuro, en `radial.css`) según `data-ev-icon`. Disco con filo
inferior «táctil» y sombra tintada con el color del disco (`color-mix`). Icono de 28 px, trazo de 2 px.
Comprobado con `performance.getEntriesByType('resource')`: 0 PNG en plano.

**Colores y contrastes** (icono sobre disco, WCAG 2.x, UI ≥ 3:1; calculados con script):

| Ítem | Claro: disco / icono | Razón | Oscuro: disco / icono | Razón |
|---|---|---|---|---|
| Mapa | Selva `#0A7F72` / blanco | 4,89 | `#26AE9D` / tinta `#0F1A2E` | 6,31 |
| Juegos | Coral `#C2412E` / blanco | 5,14 | `#FF8A78` / tinta | 7,58 |
| Test | Mar-700 `#174E94` / blanco | 8,22 | `#7DB8FF` / tinta | 8,42 |
| Chat | Sol `#FFC83D` / tinta `#14213D` | 10,33 | `#FFC83D` / tinta | 11,25 |
| Línea de tiempo | violeta «Música y danza» `#8A4FD8` / blanco | 5,01 | `#9E6DDE` / tinta | 4,72 |
| Viaja y explora | esmeralda «Flora» `#1E9654` / blanco | 3,79 | `#8DCEA9` / tinta | 9,55 |

- **Daltonismo.** Se simuló protanopía, deuteranopía y tritanopía (matrices de Machado) y se buscó la combinación con la
  mayor diferencia mínima de color (ΔE Lab) entre las seis. Con Mar-600 (`#1F66BD`) y el violeta, la deuteranopía los
  hacía idénticos (ΔE 0); con Mar-700 (más oscuro) y el violeta cat-6 la diferencia mínima sube a 18,5 (protanopía,  Juegos/Viaja) (el criterio solo cubrió protanopía, deuteranopía y visión normal; en tritanopía, rara, Selva/Viaja quedan cercanos, ΔE ≈ 8). El brillo varía a propósito (Sol muy claro, Mar muy oscuro, Coral/Selva
  medios). Aun así la etiqueta con el nombre es el portador principal.
- **Disco contra el fondo.** Los discos se apoyan en el halo oscuro translúcido (42 % de tinta sobre el mapa): sobre un mapa
  muy claro (crema) el halo compuesto es ≈ `#9C9EA3`, y sobre el cian del escenario ≈ `#8098A5`, así que la razón disco/fondo
  es solo 1,25–2,3:1 en claro (la esmeralda es la más floja, 1,41) y 4,9–10,3:1 en oscuro. No llega a 3:1 en claro: lo que
  recorta cada disco es el aro crema de 3 px (que lleva el contraste de forma) y el filo inferior; con el Sol, el filo
  evita que el disco se funda con el aro. Es el mismo recurso del estilo ilustrado.
- El botón naranja (`#FF9A1F`, «+» en tinta 7,53:1) no se tocó: combina con los seis discos y mantiene su identidad 3D.

### Accesibilidad

- **Patrón: botón de despliegue + `<nav>` con lista de enlaces**, no `role="menu"`. `menu`/`menuitem` es el patrón
  de menús de aplicación (acciones) y obliga a gestionar el foco como en un escritorio; aquí los ítems son
  *enlaces de navegación*, así que el patrón correcto es el de navegación desplegable: `aria-expanded` +
  `aria-controls` en el botón, `aria-label` cambiante («Abrir/Cerrar menú de opciones»), `aria-current="page"` y
  enlaces con nombre visible (la etiqueta). Las imágenes y los discos con icono son decorativos (`alt=""` / `aria-hidden`): el nombre accesible es la etiqueta.
- Cerrado, el `<nav>` tiene `inert` + `aria-hidden="true"` (y `visibility: hidden` con retardo): no se enfoca ni se lee.
- Teclado: Enter/Espacio abren y llevan el foco al primer ítem; en el arco, ← ↓ avanzan y → ↑ retroceden
  (espejado con `data-side="left"`), Inicio/Fin, Escape cierra y devuelve el foco al botón, Tab desde el último
  ítem o hacia otro control cierra, y el clic/toque fuera cierra. Áreas táctiles ≥ 56 px.
- Movimiento reducido: sin giro, rebote, pulso ni escala; aparece y desaparece solo con opacidad (120 ms).

### Notas de uso por página

- `portada.html`: FAB abajo-derecha; los controles del mapa pasan abajo-izquierda.
- `ficha.html`: variante `data-side="left"` (el panel de 480 px ocupa la derecha). En móvil la hoja ocupa casi toda
  la pantalla y su pie lleva botones en esa esquina, así que el FAB se oculta mientras la hoja está abierta
  (`ficha.css`); arriba siguen «Tablero» y «Mapa».
- `index.html`: el dock real y el dock estático de la sección «Navegación» se dejan; el menú radial tiene su sección.
- **Implementación real**: las seis PNG (1089–1097 px, ~620 KB en total) se pintan a 56–64 px; si se mantiene el estilo
  ilustrado, servir versiones de 128 px en WebP/AVIF; el estilo plano no necesita imágenes.

## Portada: el mapa como protagonista

- **Encuadre inicial «cover»**: la imagen (3800×4008) cubre todo el escenario, sin franjas ni bordes desenfocados.
  k = 1 es el cover exacto y también el zoom mínimo, así que los límites de arrastre/zoom nunca dejan ver el borde
  vacío. La vista inicial añade un zoom extra de 1,06 y centra el foco en la parte continental
  (x 46 %, y 46 % de la imagen). «Reencuadrar» (y la tecla 0) vuelven a ese encuadre. Los pines se posicionan en %
  sobre la imagen, así que no se mueven. En escritorio solo se ve ~50 % de la altura del mapa (la imagen es casi
  cuadrada y el escenario apaisado): es el precio de llenar el cuadro; se arrastra para ver Guajira o Amazonas.
  El zoom máximo se limita a ~2× los píxeles nativos (`8000 / ancho`, entre 2 y 5).
- **Interfaz ligera**: tres píldoras de vidrio pequeñas (marca, buscador, ajustes) en vez de una barra de lado a
  lado; categorías como botón compacto «Categorías · Todas» (muestra la activa) que despliega un panel de 200 px
  más translúcido, con el estado en `localStorage` (`ev-pv-cats`); controles del mapa en una píldora abajo-izquierda;
  aviso inicial como toast pequeño arriba a la derecha; sombras `--ev-shadow-sm` en lugar de la sombra grande del
  vidrio. En móvil se mantiene la fila de chips bajo la barra.
- **Rendimiento**: `colombia.webp` pesa 1,8 MB y se escala hasta ~2000 px en pantallas grandes. En la
  implementación real conviene servir tamaños responsivos (`srcset`/`sizes` con 1600, 2400 y 3800 px) y precargar
  el adecuado; el zoom puede cargar el de 3800 px bajo demanda.

## Lo que NO se pudo comprobar

- La maqueta se revisó en el panel de navegador integrado (1366×768 y 375×812, claro y
  oscuro, sin desbordamiento horizontal) pero **no** en Safari/iOS ni Firefox: conviene probar
  `backdrop-filter`, `inert`, unidades `cqw` y `dvh`.
- No se probó con lector de pantalla ni con `prefers-reduced-motion` real (el menú radial solo se revisó leyendo su CSS) (solo lectura de
  CSS/JS) ni en pantallas táctiles físicas.
- Las fuentes se cargan de Google Fonts: sin conexión se usa la pila de respaldo.
