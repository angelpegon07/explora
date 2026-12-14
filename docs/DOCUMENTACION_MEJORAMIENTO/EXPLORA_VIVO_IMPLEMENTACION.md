# Explora vivo: implementación en la app

## Propósito

Pasar a la app real el sistema visual «Explora vivo» (maquetas en `docs/mockups/explora-vivo/`). Este documento describe cómo se organiza la implementación; las páginas antiguas (Bootstrap) y las migradas conviven, por lo que la carga de CSS es por capas.

## CSS (`public/css/ev/`)

| Archivo | Papel | Dónde se carga |
|---|---|---|
| `tokens.css` | Contrato de diseño: solo custom properties `--ev-*` (paleta, tipografía, radios, espaciado, movimiento, z-index, vidrio; modos claro/oscuro). Ningún selector apunta a elementos, así que no altera páginas antiguas. | Todas las páginas del sitio |
| `radial.css` | Menú radial de navegación (sustituye al Dock de la maqueta). | Todas las páginas del sitio |
| `base.css` | Reset y estilos base: `body`, encabezados, `img`, `a`, foco global de tres capas, `::selection`, `.ev-sr-only`, `.ev-skip`, números tabulares y `prefers-reduced-motion` global con `*`. | Solo páginas migradas |
| `components.css` | Componentes `ev-*` (botones, campos, tarjetas, diálogo, hoja, toasts, etc.). Sin Dock. | Solo páginas migradas |
| `fuentes.css` | `@font-face` autoalojados de «Fredoka» y «Nunito» (variables, `font-display: swap`). Los `.woff2` (de `@fontsource-variable/fredoka` y `@fontsource-variable/nunito` 5.3.0, SIL OFL 1.1) ya están en `public/fonts/ev/`, con sus licencias y un `LEEME.md`. Si faltaran, se usa la pila de respaldo de `--ev-font-display` / `--ev-font-body`. | Solo páginas migradas |

Orden recomendado en una página migrada: `tokens.css`, `fuentes.css`, `base.css`, `components.css`, `radial.css`.

### Regla: nunca `base.css` con Bootstrap

`base.css` estiliza elementos globales (`*`, `body`, `h1`-`h4`, `a`, `:focus`...). Cargarlo junto a Bootstrap (o en una página antigua) rompe su aspecto. Las páginas antiguas solo reciben `tokens.css` y `radial.css`. No añadir reglas con selectores de elemento a `tokens.css`.

## JavaScript

| Archivo | Papel | Dónde se carga |
|---|---|---|
| `radial.js` | Comportamiento del menú radial (`window.EVRadial`): inserta el disco con el icono (`<use href="#i-…">`) de cada ítem, calcula la geometría del arco, abre/cierra con `aria-expanded` e `inert`, teclado (Enter/Espacio, flechas, Inicio/Fin, Escape, Tab) y clic fuera. Sin jQuery. | `layouts/sitio` (portada y mapas), tras `quiz.js` y `chat.js` |
| `menu-acciones.js` | Registra con `EVRadial.registrarAccion` las acciones de los ítems que no son enlaces: `test` → `verTest()` (`quiz.js`) y `chat` → `mostrarChat()` (`chat.js`, legado intacto). Solo registra si la función existe (`typeof === 'function'`). Sin código inline en Blade. | Justo después de `radial.js` |
| `ui.js` | `window.EV` (utilidades de interfaz de las páginas migradas). | Aún no se carga en ninguna página (fase base) |

Acciones y modales: un ítem con `data-ev-accion="x"` llama a la función registrada (cierra el menú sin devolver el foco al botón, porque la acción abre otra cosa); un ítem con `data-toggle="modal"` cierra el menú y deja que Bootstrap 4 abra el modal. Sin función registrada, el enlace sigue su `href` de reserva.

Compatibilidad con el chat legado: `chat.js` hace `document.getElementById('circularMenu').classList.toggle('active')`. El contenedor nuevo conserva `id="circularMenu"` y `radial.css` no define nada para `.active` (el estado abierto es `.is-open`), de modo que no hay error ni efecto visual.

## Integración en Blade

- `layouts/base` (todas las páginas): carga `css/ev/tokens.css` (`asset_v`) **antes** de `css/accesibilidad.css` e incluye `partials/ev-sprite` una vez, justo después de `<body>` (SVG de 0×0, `aria-hidden`, sin elementos enfocables; no altera el orden de foco).
- `layouts/sitio` (portada y mapas temáticos): sustituye `mapplic/menu.css` por `css/ev/radial.css` y añade `js/ev/radial.js` y `js/ev/menu-acciones.js` al final de `scripts_pie`, después de `quiz.js` y `chat.js`. `mapplic/menu.css` contenía solo el menú circular antiguo y su `@keyframes pulse`; también se quitó su `<link>` de `perfil/index.blade.php` (no tiene menú). Ya nadie lo carga: el archivo se conserva sin borrar y es **candidato a retirar**.
- `partials/menu-radial` sustituye a `partials/menu-circular` (retirado con `git rm`) en `inicio` y `mapas/tematico`. **Desde 2026-12-02 el radial tiene 5 ítems (Mapa, Juegos, Chat, Línea de tiempo, Viaja y explora): «Test» se quitó porque «Hacer el test» ya está en la tarjeta del departamento y en la ficha; `radial.js` reparte el arco según el número de ítems (22,5° entre ítems, R mínimo ≈159 px).** Mantiene los ids (`btn_menu_circular`, `btn_menu_opciones_atlas`, `btn_menu_juegos`, `btn_menu_chat`, `btn_menu_linea_tiempo`, `btn_menu_viaja_ped`) y los destinos; los enlaces externos llevan `target="_blank" rel="noopener"`; sin `<img>` (estilo plano: no se descarga ninguna PNG). El nombre accesible de cada ítem es su etiqueta visible.
- Pruebas: `tests/Browser/menu-radial.spec.js` (apertura, Escape y foco, Mapa/Test/Chat, sin PNG, mapa temático) y los Feature tests de marcado actualizados (`PaginasEstaticasTest`, `PerfilPortalTest`).
- Recorrido guiado (`public/driver/tutorial.js`, `iniciarTour`): en `onHighlightStarted`, si el elemento del paso está dentro de `.ev-radial__nav` abre el radial con `EVRadial.open(menu, {focus:false})` (idempotente) y recalcula el resalte a los 700 ms (animación escalonada); si el paso no es del menú, lo cierra con `returnFocus:false`. `onDestroyStarted` también lo cierra. Sin índices fijos. driver.js sobrescribe `aria-expanded` del elemento resaltado (y lo borra al salir del paso del botón «+»), así que `sincronizarBotonRadial()` restablece el valor real. En `radial.js`, el clic en `.driver-popover`/`.driver-overlay` y el foco hacia el popover no cuentan como «fuera» (si no, cada «Siguiente» cerraría el menú).
- Pendiente de revisar: la convivencia visual del FAB con otros botones flotantes (en móvil el arco abierto tapa la barra de búsqueda inferior de Mapplic).

## Fase Portada (piel sobre Mapplic)

**Decisión del responsable:** «solo cambio de piel». La portada `/` adopta el estilo Explora vivo sin tocar la lógica ni el marcado de Mapplic: solo CSS y una clase en `<body>`. No se quitó ni renombró ningún id ni clase; `tutorial.js`, `InicioTest` y las pruebas de navegador ven el mismo DOM.

**Archivos**
- `public/css/ev/piel-mapplic.css` (nuevo): toda la piel, con cabecera documentada (propósito, selectores, qué no hacer). Las reglas cuelgan **todas** de `.ev-piel` (comprobado con un script sobre el archivo). Solo ASCII: el id de categoría «música y danza» se escribe con escape CSS (`"m\FA sica y danza"`).
- `resources/views/inicio.blade.php`: `@section('atributos_body') class="ev-piel" style="…"` (se conserva el `style` de `layouts/sitio`; esa sección se redefine entera) y `@push('estilos')` con `fuentes.css` y `piel-mapplic.css`. Se eligió `@push('estilos')` y no `hojas_orden`: queda al final del `<head>`, después de `utilidad.css`, `general.css`, `mapplic.css`, `style.css` y `map.css`, y no altera el orden relativo que vigila `InicioTest`.

**Componentes y selectores**
- Barra lateral: `.mapplic-sidebar` (vidrio, `--ev-radius-lg`, separada 12 px del borde; se le resta el margen al 30 % para que 30 % + 70 % sigan sumando 100 %), buscador `.mapplic-search-form/-input/-clear` (píldora `.ev-search`, icono por máscara, foco de tres capas), `.mapplic-not-found`.
- Categorías: `.mapplic-list-category` como `.ev-chip` (borde y punto con `--ev-cat-N-*`; 11 ids mapeados en el orden de la maqueta; el color inline de Mapplic queda neutralizado; abierta = chip activo; chevron que gira), `.mapplic-list-count` como `.ev-chip__count`, ubicaciones `.mapplic-list-location` (hover, foco, seleccionada con el tono de su categoría).
- Controles: `.mapplic-zoom-buttons` (píldora de vidrio, botones de 44 px, iconos +/− por máscara) y `.mapplic-fullscreen-button` (44 px; el icono cambia a «reducir» en pantalla completa con `.ev-piel:is(:fullscreen *)`, porque el elemento a pantalla completa es `<html>`).
- Tooltip: `.mapplic-tooltip` (tarjeta de vidrio fuerte), `-title` (Fredoka), `-description`, `-triangle`, `-hovertip`, `-close` (círculo de 44 px), `-link` «Ver mas» (primario Selva), `.multimedia-div` con `-video/-imagenes/-play` (discos Mar/Coral/Selva), `.mapplic-coordinates`.
- Modales: `#myModal` (botones primario/secundario tipo `.ev-btn`) y `#modalOpcionesAtlas` (superficie del tema, radio y sombra grandes, tarjetas `.opcion_atlas` con borde de ancho fijo, cerrar redondo).
- Transversal: modo oscuro por tokens, `prefers-reduced-motion`, solo se anima `transform`/`opacity`, respaldo sin `backdrop-filter`. Los `!important` (solo para vencer estilos inline o `!important` de mapplic.css/style.css/general.css) llevan comentario en el archivo.

**Altura del tooltip = posición (corregido tras la revisión en navegador):** `Tooltip.position()` de `mapplic.js` usa `margin-top = -outerHeight() - shift` y, si la altura supera el espacio libre sobre el punto (`Math.abs(mt) > cy`), vuelca la tarjeta debajo (`.mapplic-bottom`). La primera versión de la piel añadía altura (un clearfix para el botón «Ver mas» y un `<br>` que, al fijar `font-size` en la tarjeta, pasó de 0 a ~22 px), y en 1366×768 el caso `puente_paez` se salía del viewport. Ahora el `<br>` se oculta y el botón «Ver mas» va con `position:absolute` a caballo del borde inferior (20 px dentro, 24 fuera; como en el original, sin sumar altura). Medido: tarjeta top 52 / bottom 364, encima del punto, sin clase `mapplic-bottom`. Regla general: esta piel no debe añadir altura a `.mapplic-tooltip`.
**Botón de reencuadrar:** `.mapplic-clear-button` es ahora un círculo de vidrio de 44 px con icono de mira (máscara), abajo a la izquierda; la píldora de zoom sube a `bottom:56px` para dejarle sitio.

**Limitaciones (no se cambió marcado ni JS)**
- `.mapplic-tooltip-close` es un `<a>` vacío sin nombre accesible (lo crea `mapplic.js`); se dibuja la X por CSS pero no se puede añadir `aria-label`. Igual las categorías y ubicaciones son `<a href="#">`.
- Los iconos de vídeo/imágenes/sonido son PNG blancos: obligan a discos de color de fondo; no pueden ser botones «secundarios» de contorno.
- Texto «Nothing found. Please try a different search.» y «More» siguen en inglés (vienen de `mapplic.js`).
- La cabecera de categoría tiene el texto como nodo anónimo: no admite elipsis, por eso el nombre largo se ajusta a dos líneas.
- No se pudo comprobar visualmente (sin navegador): revisión por lectura de CSS y pruebas automáticas.

**Fuera de esta fase (fase Ficha):** ficha modal `#modal_sitios`, quiz (`#contenedorTest`) y visor multimedia (`#contenedorVideo`, `#contenedorImagenes`, lightbox).

## Fase Ficha (piel sobre ficha, test y multimedia)

**Decisión del responsable:** igual que en la Portada, «solo piel»: CSS nuevo sobre el marcado y el JS actuales, sin cambiar ids, clases ni scripts.

**Archivos**
- `public/css/ev/piel-ficha.css` (nuevo): toda la piel, con cabecera documentada (propósito, ámbito, qué no hacer, índice de 8 secciones). Todas las reglas cuelgan de `.ev-piel` (SweetAlert2 también, porque inserta su contenedor en `<body>`). Anillo de foco de tres capas, modo oscuro por tokens, `prefers-reduced-motion`, solo se anima `transform`/`opacity`.
- `resources/views/inicio.blade.php`: enlace a `piel-ficha.css` justo después de `piel-mapplic.css` en `@push('estilos')` y **eliminado** el `<style>` inline de SweetAlert2 (selectores `:where()` de especificidad 0: fondo negro, borde de 5 px, radio de 25 px, texto blanco en negrita con `!important`). Se comprobó antes que `tests/Feature/InicioTest.php` no lo referencia.

**Componentes cubiertos**
- Ficha `#modal_sitios`: `.modal-content` como superficie (`--ev-surface`, radio xl, sombra lg, ancho `min(1100px, 100vw - 48px)`); cerrar `.cerrar_modal` de 44 px dentro de la tarjeta; menú `.bhoechie-tab-menu` como lista vertical de píldoras `.ev-tab` con scroll propio (activa: `--ev-primary-soft` + `--ev-primary-text` + barra indicadora; sin la flecha `a.active:after`); en < 576 px el menú es una tira horizontal; títulos Fredoka (`#nombreDepartamento`, `h4`, `h5.card-title`); prosa Nunito 1.0625rem / 1.7, párrafos y listas a máx. 70ch, marcadores `--ev-primary-bright`, tablas con bordes `--ev-border`, imágenes con radio md (zoom al pasar conservado, solo `transform`); pestañas internas inyectadas (`a.nav-link`) como `.ev-chip`; datos rápidos de Descripción como `.pvf-fact` (rejilla de tarjetas con etiqueta en mayúsculas); bandera y escudo con radio y borde.
- Test `#contenedorTest`: velo `#000000d9` conservado; `.modal-content` como superficie; `.alert-primary` como insignia del departamento; reloj como píldora con icono; enunciado Fredoka sin etiqueta; opciones `button.opcion-quiz` como `.pvf-opt` (60 px, borde 2 px, sombra táctil, hover `translateY(-2px)`, `.btn-success` correcta con marca ✓, `.btn-danger` incorrecta con marca ✗, resto `:disabled` a opacidad .6); anillo de foco de tres capas en lugar del `#ffbf00` de `quiz.css`; burbuja `.speech-bubble` como píldora (el búho no se toca); `.loader` en `--ev-primary-bright` (animación intacta); botón «×» como círculo de vidrio.
- Pantalla final `#final`: sin `display` en CSS (lo gobierna `fadeToggle`). Velo a pantalla completa con `color-mix(--ev-bg)`, ilustración con radio y tarjeta `.pvf-result` centrada en horizontal con el texto y los botones (Si = primario Selva, No = secundario).
- Visores `#contenedorVideo` / `#contenedorImagenes`: video e imágenes con radio md y sombra, «×» de vidrio de 48 px, controles `.carousel-control-prev/next` como botones redondos de vidrio de 56 px.
- Lightbox `.containerImagenContenido`: imagen con radio y sombra, cerrar redondo de 44 px, transición solo de `opacity`.
- SweetAlert2 (verMas, quiz, iniciarSesion, general): popup superficie con radio xl, título Fredoka, botones `.ev-btn` (confirmar primario Selva, cancelar secundario, denegar peligro), iconos con colores de tokens (aviso = `--ev-accent-text`, porque el Sol puro da 1.5:1), `<a class="btn btn-primary">` del aviso del quiz como `.ev-btn`.

**`!important` justificados (todos con comentario en el CSS)**
- Contra estilos en línea del parcial: color `#55518a` de los títulos de la ficha; `padding`/`border`/`font-size` de las pestañas inyectadas por `verMas.js`; `color: wheat` y `font-size: 62px` del «×» del test y los visores; `padding` de la cabecera del test; color y `font-weight` de `#contador_preguntas`; color, tamaño y peso de los `<h1>` de `#final`; `padding: 7vh` y `padding-bottom` de la tarjeta final; fondo en línea de los botones de SweetAlert2 (`confirmButtonColor` etc.).
- Contra `!important` de hojas viejas o Bootstrap: `.cerrar_modal` (fondo, color y `:hover` de `style.css`); `height: 6.2vh` de `.list-group-item` (`mapplic.css`); `.modal-xl{max-width:85%}` (`utilidad.css`); `.carousel-control-*-icon` (fondo, padding y tamaño de `utilidad.css`); `.rounded-0`, `.bg-light`, `.text-dark`, `.text-muted`, `.mb-*` de Bootstrap en pestañas internas y datos rápidos.
- Anillo de foco (`box-shadow`): vence a los `box-shadow` de estado de Bootstrap, de `quiz.css` y de las propias opciones del quiz.

**Lo que no se pudo (sin tocar marcado/JS)**
- Los datos rápidos de Descripción llevan los dos puntos dentro del `<strong>` («Capital :»): no se pueden ocultar con CSS.
- Las caritas (`.facaritas`) conservan los colores en línea que les pone `quiz.js` (`#2c7b36`, `#bd4141`, `#6c757d`); en modo oscuro dan ~3:1 sobre la superficie (suficiente para un icono, pero no se ajustan a los tokens).
- `#final` no puede centrarse en vertical (sin `display` no hay flex): la tarjeta se centra en horizontal y el velo tiene scroll.
- HTML editorial con estilos en línea de CKEditor (`font-family`, `font-size`, `text-align:justify`, `margin-left/right`): normalizados con `!important` solo dentro de la ficha (`piel-ficha.css` §1.5); `text-align:center` y h1-h6/imágenes no se tocan.
- El HTML editorial de la API puede traer otros estilos propios (p. ej. el borde naranja de la imagen de portada de la ficha, texto justificado): no se sobreescriben.
- Altura de la ficha: el diálogo mide `calc(100dvh - 24px)` (respaldo `100vh`) y la cadena modal-content → card-body es flex con `min-height:0`; el `height:80vh` en línea de cada `.card-body` se anula con `!important` y el panel de contenido y el menú son lo único que desplaza (nunca la página). Medido sin recorte a 1366×768, 1280×720, 1920×1080 y 420×800 (§1.1b de `piel-ficha.css`).
- z-index de `#contenedorTest`, `.containerImagenContenido` y `.swal2-container`: no se cambió ninguno (no hay solape real).

**«Ver mas» de un lugar y alto de la tarjeta (JS mínimo, sin cambiar marcado)**
- `mapplic.js` (`// Explora:`): `Tooltip.position()` limita `.mapplic-tooltip-content` al espacio libre del mapa cuando la tarjeta no cabe ni arriba ni abajo del punto, y `set()`/`show()` ponen `data-categoria` y `data-lugar` en el botón.
- `verMas.js`: `activarPestanaFicha()` abre la pestaña de la categoría y el elemento por título normalizado (119 de 125 lugares con sub-pestaña); si no hay coincidencia queda en la pestaña de la categoría. Sin los atributos (departamentos, botón creado a mano) abre Descripción.

## Ficha como panel lateral no modal (2026-12-02)

Sustituye el diálogo modal con menú vertical descrito en «Fase Ficha». Marcado en `partials/ficha-departamento.blade.php`; estilos en `piel-ficha.css` §1; lógica en `verMas.js` (apertura, modo ampliado, Escape, test) y `mapa-comun.js` (barra de secciones).

- **Modo normal (panel):** `#modal_sitios` lleva `data-backdrop="false" data-focus="false"` (y `verMas()` abre con `modal({backdrop:false, focus:false, keyboard:true})`). El `.modal` tiene `pointer-events:none` y solo `.modal-dialog` recibe eventos, así que arrastre, rueda, zoom y pines de Mapplic funcionan fuera del panel. Geometría: `position:fixed`, **izquierda** 16 px (el sitio del panel «Categorías», que se oculta mientras la ficha está abierta en modo normal), `top:60px` (bajo `.pv-top`, que termina en y=56), `bottom:16px`, ancho `min(420px, 100vw - 32px)`; en < 640 px, izquierda 8 px, ancho `100vw - 16px` y `bottom:92px` (reserva para no tapar el «+»). Como Bootstrap solo escucha Escape si el foco está dentro, `enlazarFichaDepartamento()` añade un `keydown` de documento que cierra la ficha salvo que haya encima un SweetAlert, un `<dialog>` abierto, el radial abierto, el test, los visores o el lightbox. Al abrir, el foco va al título (`tabindex="-1"`, sin mover el scroll).
- **Modo ampliado:** `#ev_ficha_ampliar` (`aria-pressed`, `aria-label` «Ampliar ficha»/«Reducir ficha», icono `fa-expand`/`fa-compress`) alterna `ev-ficha--ampliada` en `#modal_sitios` y `ev-ficha-ampliada` en `<body>`. Ancho `min(1100px, 100vw - 48px)`, `top/bottom` 12 px; el `.modal` recupera `pointer-events:auto` y pinta el velo (`rgba(10,18,36,.58)`). Un clic directo sobre el velo reduce sin cerrar; `hidden.bs.modal` y cada apertura devuelven al modo normal. `aria-modal` es `false` en normal y `true` en ampliado.
- **Menú radial y «+»:** el FAB (abajo a la derecha, 64 px a 16 px de los bordes) no se mueve ni se tapa: el panel está a la izquierda (y en móvil reserva 92 px abajo). `body.ev-ficha-abierta .ev-radial{z-index:1060}` lo sube sobre el modal (1050) para que, en pantallas estrechas donde sus ítems abiertos (hasta ~440 px a la izquierda) rozan el panel, siga usable; con `ev-ficha-ampliada` vuelve a 200/310 y queda cubierto.
- **Clic en el mapa cierra la ficha (modo normal):** `enlazarFichaDepartamento()` (verMas.js) escucha `pointerdown`/`click` en captura. Un clic (desplazamiento ≤ 6 px; si no, es un arrastre) sobre `.mapplic-map` —fondo, departamento o pin— cierra la ficha y devuelve «Categorías»; se ignoran la rueda, el pinch, los controles de zoom (cuelgan de `.mapplic-container`), la tarjeta `.mapplic-tooltip` (su «Ver ficha» recarga la ficha), la propia ficha, `.ev-radial`, `.pv-top`, `<dialog>` y SweetAlert. Cerrar la ficha no toca la tarjeta (solo abrirla la cierra), así que el clic en un departamento sigue abriendo SU tarjeta. En modo ampliado manda el velo (reduce).
- **Logo de la barra:** `.pv-logo` pasa de 36 a 50 px (isotipo ≤ 720 px: 32 → 44 px) y la píldora de la marca a `--pv-brand-h` = 60 px (54 px en móvil). El `top` del panel «Categorías» y de la ficha, y el cálculo de su alto, cuelgan de esa variable (`8px + --pv-brand-h + 8px` = 76 px en escritorio).
- **Panel «Categorías»:** `body.ev-ficha-abierta:not(.ev-ficha-ampliada) .mapplic-sidebar` pasa a `opacity:0; visibility:hidden; pointer-events:none` (transición de opacidad) y reaparece al cerrar; en modo ampliado no se toca (lo cubre el velo). La tarjeta de Mapplic sigue siendo pulsable con la ficha abierta (comprobado con un clic real en «Ver ficha»).
- **Tarjeta del mapa:** al abrir la ficha se cierra solo la tarjeta (`window.ExploraMapa.cerrarTarjeta()`, `mapplic.js`).
- **Barra de secciones:** `div.bhoechie-tab-menu` = flecha izquierda + `div.list-group[role=tablist]` + flecha derecha. Las 15 `a.list-group-item` son `role="tab"` (`id="ev_ficha_tab_N"`, `aria-selected`, tabindex itinerante) y los 15 `.bhoechie-tab-content` son `role="tabpanel"` (`id="ev_ficha_panel_N"`). Scroll horizontal con `scroll-snap`, sin barra; el contenedor recibe `ev-mas-izq`/`ev-mas-der` cuando queda contenido a ese lado (degradados con `mask-image`) y la flecha se deshabilita en el extremo. La pestaña activa se centra (instantáneo con `prefers-reduced-motion`). Teclado: ←/→/Inicio/Fin con activación automática; Espacio también activa. **Contrato intacto:** el n-ésimo enlace conmuta el n-ésimo panel (`eq(index)`), mismos ids `#desX/#contX/#navX/#contNavX`, `quitarActive()` y texto de cada pestaña (lo compara `activarPestanaFicha`). Los inactivos se ocultan con `.bhoechie-tab > .bhoechie-tab-content:not(.active){display:none}`.
- **Pie:** `#ev_ficha_test` escribe `#departamento_seleccionado` con el `data-departamento` que guarda `verMas()` (entero positivo validado) y llama a `verTest()`.
- **Pruebas:** `tests/Browser/ficha-panel.spec.js` (panel y «+», mapa navegable, ampliado, barra, Personajes célebres, Escape, 375 px) y `InicioTest::test_la_ficha_es_un_panel_con_barra_de_secciones`.

## Pendientes editoriales (decisión del responsable): «Ver mas» sin pareja en la ficha

«Ver mas» empareja el `title` del lugar en `public/jsons/{depto}.json` con el nombre del elemento de la ficha. De 125 lugares con sub-pestaña, 4 siguen sin pareja y quedan en la pestaña de su categoría:
- **Las corralejas** (`sucre.json`, depto 28): la ficha no tiene un elemento con ese nombre; lo más cercano es «Fiestas del 20 de Enero en Sincelejo». Decidir si se renombra o se añade el elemento.
- **El coleo** (`meta.json`, depto 20): la ficha solo tiene Festival del Cimarrón de Oro, Torneo Internacional del Joropo y Fiestas de San Isidro Labrador; no hay equivalente.
- **Páramos Cundinamarca** (`cundinamarca.json`, depto 14): sin elemento equivalente en Sitios.
- **Parque Arqueológico de San Agustín**: está en `caqueta.json` (depto 8) pero el parque es del Huila; ubicación errónea (el propio texto lo admite) y la ficha de Caquetá no lo tiene.

**Errata en la BD:** el sitio «Mentro de Medellín» (tabla `departamento_sitios_list`, columna `nombre`, departamento 2). El mapa ya dice «Metro de Medellín» y `verMas.js` lo empareja con el alias `ALIAS_ELEMENTO_FICHA`; al corregir la BD, borrar ese alias.

**Datos dudosos de la BD que ahora se ven en la tarjeta del resumen** (`departamento_descripcion`; el front no los corrige salvo el mapa de clima):
- **Clima `calido2`** (residuo de captura): Huila (id 17) y Sucre (id 28). La tarjeta lo muestra como «Cálido»; corregir el valor en la BD a `calido` y retirar la entrada `calido2` de `CLIMAS` en `resumen-departamento.js`.
- **Población 47:** Valle del Cauca (id 30), se muestra «47 hab.».
- **Población 2300:** Bolívar (id 5), se muestra «2.300 hab.».
- Otras poblaciones que parecen bajas y conviene revisar: Bogotá (id 33) 7907 y Vaupés (id 31) 42000.

## Resumen del departamento en la tarjeta de la portada

La tarjeta de Mapplic de un departamento sigue la maqueta (`portada.html` + `.pv-card*`/`.pv-facts*` de `portada.css`). Orden: título (de Mapplic) → insignia «Departamentos» (`.ev-resumen__cat`, `data-cat="1"`) → subtítulo «Capital: X» (`.ev-resumen__sub`, se omite sin capital) → tres insignias con icono en `ul.ev-resumen__datos` (Población `--info`/`i-user`, Clima `--accent`/`i-sun`, Extensión `--primary`/`i-map`; se omite la que no tenga dato) → dos botones: «Ver ficha» (`.ev-resumen__ficha`, copia `id-departamento`/`data-categoria`/`data-lugar` del «Ver mas» legado y llama a `verMas`) y «Hacer el test» (`.ev-resumen__test`, escribe `#departamento_seleccionado` y llama a `verTest()`). El extracto ya no se muestra en la tarjeta (sigue en la ficha) y la temperatura solo aparece como `title` de la insignia de clima. Mientras haya `.ev-resumen` el «Ver mas» legado se oculta por CSS (`:has`); si la petición falla, `alFallar` restaura el texto original y el «Ver mas» reaparece. `Tooltip.position()` ya no reserva los 32 px del «Ver mas» en esas tarjetas.

- **Datos:** `GET /api/v1/departamentos/{id}/resumen` (ver `docs/openapi.yaml`); JSON ligero, texto plano, con caché de servidor (`EXPLORA_RESUMEN_CACHE_TTL`).
- **JS:** `public/js/ev/resumen-departamento.js` expone `ExploraResumenDepartamento.aplicar()/esDepartamento()`; `mapplic.js` lo invoca desde `Tooltip.describir()` (única llamada nueva, con comentario `// Explora:`). Se carga en `inicio.blade.php` después de `mapplic.js`; los mapas temáticos no lo usan. Orden vigilado por `InicioTest`.
- **Condición:** ubicaciones con `category` `departamentos` (mapa general) o `hidden` (los 33 de `colombia.json` que se añaden a cada subnivel) e `id_departamento`; los lugares de los subniveles conservan su descripción propia.
- **Formatos (en el front):** población numérica con `Intl.NumberFormat('es-CO')` + « hab.» (3.100.000 hab.), si no es numérica tal cual; clima con un mapa explícito `CLIMAS` (calido→Cálido, calido2→Cálido, frio→Frío, húmedo/humedo→Húmedo, seco, templado, tropical; otro valor: tal cual con mayúscula inicial); extensión tal cual; vacío o nulo → «—» (la insignia se omite).
- **CSS:** `piel-mapplic.css`, sección 5b (`.ev-resumen*`, bajo `.ev-piel`, tokens `--ev-*`). Bloque flex en flujo normal (botones dentro): no reintroduce el `<br>` ni el botón absoluto del problema de altura; el esqueleto (misma forma que el resultado) anima solo `transform`/`opacity` y se detiene con `prefers-reduced-motion`. `mapplic.css` limita `.mapplic-tooltip-content` a 240 px; con resumen se sube a 340 px con `.mapplic-tooltip-content:has(.ev-resumen)` (el `max-height` en línea del ajuste «Explora:» sigue ganando).
- **Contraste en oscuro:** `css/style.css` fija `.mapplic-tooltip p { color:#424242 !important }`, ilegible sobre la tarjeta oscura. El subtítulo y la regla general de la descripción de la tarjeta usan `color: var(--ev-text-soft) !important` (el subtítulo también `line-height`), con el motivo comentado en el CSS. Esto también corrige la descripción de respaldo en oscuro.
- **Seguridad:** el DOM se construye con `textContent`; `tests/Browser/xss.spec.js` simula una respuesta hostil y comprueba que se ve como texto.

## Portada: detalles de la maqueta (tanda 1)

Referencia: `docs/mockups/explora-vivo/portada.html` + `portada.css` + `portada.js`. Tanda 1 de 3 (la 2 será el mapa a pantalla completa con panel de categorías y buscador; la 3, los pines).

**Barra superior de píldoras** (`partials/barra-superior.blade.php`, estilos en `public/css/ev/piel-portada.css`):
- Izquierda: píldora de vidrio con el isotipo (`img/Isotipo.png`, el logo completo con texto no se lee a 36 px) que enlaza a `/`.
- Derecha: una píldora de vidrio con dos grupos separados por una línea sutil: controles del mapa (acercar, alejar, reencuadrar, pantalla completa) | accesibilidad, tema. Botones redondos de 44 px.
- **Controles del mapa:** Mapplic los crea dentro de `.mapplic-container` cuando carga el JSON. `inicio.js` (`moverControlesAlaBarra`) los **mueve** (no copia) a `#pv-controles-mapa` con un `MutationObserver` (plazo de 15 s). Conservan `.mapplic-zoom-buttons`, `.mapplic-zoomin-button`, `.mapplic-zoomout-button`, `.mapplic-clear-button` y `.mapplic-fullscreen-button` y los manejadores de Mapplic. Zoom y reencuadrar reciben un `<svg>` del sprite (`#i-zoom-in`, `#i-zoom-out`, `#i-refresh`) y `aria-label`; pantalla completa conserva su icono por máscara CSS porque cambia a «reducir» en pantalla completa (el sprite no tiene ese icono). El CSS de los controles está en `piel-mapplic.css` §4, acotado a `.pv-actions__map`.
- **Botón de accesibilidad:** es el MISMO `#btn_menu_accesibilidad` (mismo id, clase `btn-accesibilidad` y `onclick`); `partials/menu-accesibilidad` recibe `botonExterno => true` y no lo imprime, así que no hay duplicado (`AccesibilidadBasicaTest` lo exige único). El panel `#menuAccesibilidad` se ancla bajo la barra (`top: 64px`), porque al 17 % de la altura tapaba el botón que lo cierra.
- **Tema:** `[data-ev-theme-toggle]` + `public/js/ev/ui.js` (ahora cargado en la portada). Un `<script>` inline mínimo en el `<head>` aplica el tema guardado (`ev-theme`) antes de pintar para evitar el parpadeo.
- **Buscador:** sin mover; sigue siendo el de Mapplic en la barra lateral (se reubicará en la tanda 2). Para dejar sitio a la barra, la barra lateral baja a `margin-top: 64px` (`height: calc(100% - 76px)`).
- Pasos del tour: los de `.mapplic-fullscreen-button` y `.mapplic-zoom-buttons` siguen resolviendo (ahora en la barra); se añade un paso para `[data-ev-theme-toggle]` en la portada.

**Aviso en lugar del modal de pantalla completa** (`partials/aviso-pantalla-completa.blade.php`, `public/js/ev/aviso-inicio.js`):
- Aviso de vidrio bajo la barra, arriba a la derecha: «Explora a pantalla completa», **Activar** (`pantallaCompleta()`), **Tour** (`iniciarTour('inicio')`), **Ahora no** y casilla **No mostrar más** (`localStorage['ev-pv-welcome'] = 'hidden'`, con try/catch, respetada en todas las vías de cierre). `role="region"`, `aria-labelledby`, `aria-live="polite"`; Escape lo cierra; abrir un lugar del mapa o de la lista lo cierra; el foco no se roba al cargar y, si estaba dentro, pasa al buscador al cerrar.
- **Decisión sobre `#myModal`:** el contenedor del aviso CONSERVA `id="myModal"` pero ya no es un modal de Bootstrap (no lleva clase `modal`). Motivo: es la opción menos frágil, porque `InicioTest`, `mapa-comun.js` y las pruebas siguen encontrando el id y no hay que retirar nada del contrato. Los mapas temáticos siguen con el partial `modal-pantalla-completa`. `mostrarModal()` y `pantallaCompleta()` de `mapa-comun.js` ahora solo llaman a `.modal()` si `#myModal` tiene la clase `modal`. Las reglas de piel del modal `#myModal` se retiraron de `piel-mapplic.css` (código muerto en la portada).
- **Tutorial automático:** `tutorial.js` no lanza solo el aviso de 3 s, ni en la portada ni en los mapas temáticos. El recorrido lo inicia el usuario. `iniciarTour()` abre el panel de accesibilidad al empezar (sus primeros pasos resaltan botones dentro del panel, y ahora puede iniciarse desde el aviso con el panel cerrado), espera 400 ms a que termine su deslizamiento, y al terminar lo cierra con `toggleMenuAccesibilidad(false)`.

**Coordenadas de desarrollo:** se ocultan solo visualmente (`.ev-piel .mapplic-coordinates { display: none }`). Se mantiene `developer: true` en `inicio.js` para no cambiar el comportamiento de Mapplic; ninguna prueba usaba `#x`/`#y` (las pruebas con `x`/`y` de `mapas.spec.js` son de la URL).

**Pruebas:** `tests/Browser/portada-barra.spec.js` (nueva): aviso aparece / «Ahora no» / «No mostrar más» persiste / Escape / «Tour» arranca driver.js / no hay tutorial automático / tema cambia y persiste / controles en la barra con clases y 44 px, sin solapes con aviso, barra lateral y menú radial / coordenadas ocultas. Helper nuevo `tests/Browser/helpers/aviso.js` (`cerrarAvisoInicial`, sirve para el aviso de la portada y para el modal de los mapas temáticos); `esperarFinTutorialAutomatico` queda como espera corta (casi no-op). `InicioTest` comprueba el aviso, la barra y los nuevos recursos.

**Verificación visual (escritorio):** claro y oscuro a 1366×768 y 1280×720, sin solapes entre barra, aviso, menú radial, panel lateral y panel de accesibilidad.

## Portada: detalles de la maqueta (tanda 2)

Referencia: `portada.html` l.65-94, `portada.css` §5, `portada.js` «Panel de categorías». Tanda 2 de 3 (la 3 serán los pines).

**1. Mapa a todo el ancho (vía elegida: CSS + dos ajustes mínimos «Explora:» en `mapplic.js`).**
- Cómo calcula Mapplic el tamaño: la barra lateral es un `float` del 30 % y el contenedor del mapa (`.mapplic-container`) un `inline-block` del 70 %; el manejador `resize` lee `container.width()/height()` para `fitscale` (con `mapfill`, `max(ancho/alto)`), y `normalizeX/Y`, `zoomTo`, el zoom con rueda y las posiciones de la tarjeta leen siempre el ancho real del contenedor. Por eso basta con dar `width: 100 %` al contenedor y sacar la barra del flujo: Mapplic recalcula solo (`piel-mapplic.css` §2; también con `:-webkit-full-screen`, que mapplic.css fija a 70 %/30 %).
- La barra pasa a `position: fixed` (sobre el mapa). Como tapa la izquierda, hay dos ajustes en `public/mapplic/mapplic.js`, ambos comentados con `// Explora:` y que valen 0 en los mapas temáticos (no tienen ni la barra flotante ni `#pv-top`):
  - `zoomTo()` centra el lugar en el espacio libre a la derecha del panel (`espacioTapadoIzquierda()`: solo si la barra es fixed/absolute, su lista está visible y quedan ≥ 400 px libres). Sin esto un lugar del oeste (p. ej. Nariño) quedaba bajo el panel.
  - `Tooltip.position()` reserva el alto de la barra superior (`margenSuperiorTapado()` = fondo de `#pv-top` + 20 px para el botón de cierre) para que la tarjeta no quede bajo la barra: si no cabe arriba del punto, se pone debajo.
- Resultado: el contenedor mide el 100 % de la ventana y el lienzo (`mapfill`: cubre, `max(ancho, alto)`) no deja franjas; con un mapa cuadrado de 1200×1200 en 1366×768 se ve a todo el ancho y se recorta arriba/abajo (se arrastra). Arrastrar, rueda y botones de zoom siguen funcionando. La tarjeta lleva `z-index: 10` (sobre el panel, que lleva 5; la barra superior, 600).

**2. Panel «Categorías»** (`public/js/ev/categorias-portada.js`, estilos en `piel-mapplic.css` §2 y `piel-portada.css` §5):
- La `.mapplic-sidebar` se queda como panel de vidrio de 300 px bajo el logo (`top: 64px`, altura máxima hasta el borde inferior, la lista `.mapplic-list-container` con scroll propio, se encoge con pocos resultados). Se le antepone `#pv-cats-toggle` «Categorías · <activa>» (punto del color de la categoría, `aria-expanded`, `aria-controls="pv-cats-list"`; «activa» = la única categoría desplegada o «Todas»). Plegado muestra solo el botón (220 px).
- Estado en `localStorage['ev-pv-cats']` (`open`/`closed`, try/catch). Sin valor: abierto si la ventana mide ≥ 900 px. Escape cierra el panel con el foco dentro y devuelve el foco al botón.
- Se conservan la lista y sus clases (`.mapplic-list`, `.mapplic-list-category[data-category]`, `.mapplic-list-location a`) y el clic → `showLocation`.
- API: `window.ExploraCategorias.abrir(persistir) / cerrar(persistir) / estaAbierto()`.

**3. Buscador en la barra:** `#pv-buscador` (en `barra-superior.blade.php`, entre el logo y el grupo de botones) recibe el `.mapplic-search-form` MOVIDO (no copiado), con su input `.mapplic-search-input` y la lógica de Mapplic intactos. Placeholder «Busca un departamento…»; 320 px de ancho, 48 px de alto. Escribir abre el panel si está cerrado (sin recordarlo) para que se vean los resultados. Nota: Mapplic filtra en `keyup`, no en `input` (pegar con el ratón no filtra hasta soltar una tecla; es comportamiento previo de Mapplic).

**4. Solapes revisados** (1366×768 y 1280×720, claro y oscuro): logo + botón Categorías (izquierda) · buscador + controles (derecha) · aviso bajo la barra a la derecha · menú radial abajo a la derecha · tarjeta de Mapplic por encima del panel y no bajo la barra · ficha y test por encima de todo (sus z-index son mayores).

**5. Tour:** pasos nuevos/actualizados de la portada: botón Categorías, lista (el panel se abre sin recordarlo), buscador (ahora en la barra), tema, pantalla completa, zoom.

**Pruebas:** `tests/Browser/portada-categorias.spec.js` (nueva): ancho del contenedor ≈ ventana y mapa sin franjas; botón Categorías abre/cierra, muestra la activa y persiste; Escape; buscador a la izquierda de los botones, abre el panel y filtra; tarjeta de Nariño y Cundinamarca visible y sin solape con panel/barra; tour con el paso de Categorías. `InicioTest` comprueba `#pv-buscador` y el orden de scripts.

### Portada tanda 2, ajuste: panel «Categorías» compacto con chips de selección única

El responsable pidió acercar el panel a la maqueta (`portada.html` l.65-94, `portada.css` §5, `portada.js` «Panel de categorías»). Sin pines (decisión firme).
- **Compacto y translúcido:** 220 px (antes 300), fondo `color-mix(--ev-glass-bg 78 %)` con blur de 8 px (el mapa se ve a través), altura máxima `100vh − 64 px − 72 px` (deja aire abajo). El texto sigue legible porque cada chip lleva el 82 % de su tono suave y cada fila de lugar el 88 % de `--ev-surface` (fondos semitransparentes propios). No se calculó el contraste con una herramienta: se comprobó a ojo en claro y oscuro.
- **Chips de selección única** (`piel-mapplic.css` §3): la cabecera de categoría de Mapplic (`.mapplic-list-category > a`) se re-estila como `.ev-chip` (punto de color, nombre, contador; elegida = fondo de la categoría + ✓). `categorias-portada.js` les pone `role="button"` y `aria-pressed`, e **intercepta en fase de captura** el clic que Mapplic usaba para alternar con `slideToggle`; pulsar la elegida equivale a «Todas».
- **Chip «Todas»** (`.pv-cats__todas`, fuera de `.mapplic-list` para que el filtro de búsqueda de Mapplic no lo oculte): seleccionado por defecto con ✓; su total (216) se calcula contando los `.mapplic-list-location.mapplic-list-shown` de la lista (no se escribe a mano) y se actualiza al buscar.
- **Lista bajo el chip elegido:** son los `.mapplic-list-location` existentes de la categoría con su comportamiento de Mapplic (clic → `showLocation`/tarjeta). Filas compactas (38 px mín., 0.875rem, hover/foco), sin miniaturas ni descripción; `max-height: min(40vh, 340px)` con scroll propio. Solo se ve la de la categoría `.mapplic-opened` (CSS con `!important` sobre el `display` en línea de Mapplic). «Todas» la pliega.
- **Búsqueda:** al escribir (o con texto) el panel lleva `is-buscando` y se muestran los resultados de todas las categorías con coincidencias aunque haya un chip activo; al borrar vuelve al estado del chip. El botón «borrar» de Mapplic llama a `input.keyup()` de jQuery, que no dispara escuchas nativos: se atiende también su clic (lo detectó la prueba).
- **Categoría elegida:** NO se guarda (opcional; así no se abre una lista al recargar). Solo `ev-pv-cats` guarda abierto/cerrado. El botón «Categorías · <activa>» sigue mostrando la elegida.
- **Nombres:** en `public/departamentos.json` solo el `title` de las categorías: «Etinias» → «Etnias» y «música y danza» → «Música y danza»; los ids no cambian (verMas.js, piel-mapplic.css y las pruebas usan ids; nada dependía de esos títulos).
- **Tour:** el paso de la lista describe los chips con su lista debajo y el del botón Categorías lo menciona.
- **Pruebas** (`portada-categorias.spec.js`, +6): «Todas» activo con el total; «Fauna» muestra 23 lugares bajo el chip, clic abre la tarjeta y «Todas» pliega; cambiar de categoría y pulsar la elegida; «Sitios de interés» (65) con scroll propio y panel sin llegar al borde; nombres corregidos; búsqueda con chip activo y vuelta al borrar.

## Compatibilidad con Firefox (portada rota en Firefox 161, corregido)

**Síntoma:** en Firefox la portada salía con columnas blancas, el mapa al 70 % y centrado, la barra lateral de Mapplic en el flujo (float del 30 %, sin vidrio) con su cabecera «Categorías» solapada por el logo. En Chromium (donde se verificaron todas las tandas) estaba bien.

**Causa exacta:** `piel-mapplic.css` §2 escribía las reglas `.ev-piel .mapplic-container, .ev-piel :-webkit-full-screen .mapplic-container { width: 100% }` y `.ev-piel .mapplic-sidebar, .ev-piel :-webkit-full-screen .mapplic-sidebar { position: fixed; … }` como **listas de selectores** que incluían `:-webkit-full-screen`. Firefox no reconoce ese pseudo-selector y un selector desconocido invalida **toda la regla**, así que Firefox descartaba las dos reglas completas (la barra seguía `position: relative`, 384 px, fondo `#f8f8f8`; el contenedor 896 px). Medido por WebDriver BiDi a 1280×610 en Firefox 161: sidebar `0,0,384,610` y contenedor `384,0,896,610` antes; `16,60,224,474` y `0,0,1280,610` después (en Chromium ya eran los segundos).

**Corrección:** se quitó `:-webkit-full-screen` de esas listas. No hacía falta: la variante `.ev-piel :-webkit-full-screen …` nunca coincidía (el elemento a pantalla completa es `<html>`, ancestro de `<body>`) y las reglas de `mapplic.css` que se pisan (`:-webkit-full-screen .mapplic-*`, especificidad 0,2,0) pierden por orden de carga contra `.ev-piel .mapplic-*` (0,2,0). Las reglas `:is(:-webkit-full-screen *)` de piel-mapplic §4 son seguras porque `:is()` ignora los selectores desconocidos.

**Guarda automática:** `tests/Feature/CssNavegadoresTest.php` falla si alguna hoja de `public/css/ev/` usa un pseudo-selector de una sola `:` con prefijo de motor (`:-webkit-…`, `:-moz-…`) fuera de `:is(...)`. (Los pseudo-elementos `::-webkit-scrollbar` en regla propia son inocuos.) Se comprobó que falla con la forma antigua y pasa con la nueva.

**Cómo comprobar en Firefox sin Playwright** (no hay que descargar nada; Firefox.app ya está instalado): arrancar `Firefox.app/Contents/MacOS/firefox --headless --no-remote --profile <carpeta-nueva> --remote-debugging-port=9333` y controlarlo por WebDriver BiDi (WebSocket `ws://127.0.0.1:9333/session`): `session.new`, `browsingContext.create` (tab), `browsingContext.setViewport`, `browsingContext.navigate` (wait `complete`), `script.evaluate` para medir y `browsingContext.captureScreenshot`. No usar el contexto que devuelve `getTree` (es la ventana privilegiada). Firefox solo admite una sesión activa: reiniciarlo entre capturas. Pendiente de automatizar: ninguna prueba de Playwright cubre Firefox (no está instalado en Playwright); la guarda de CSS es la protección en CI.

## Portada: animaciones del panel, despliegue de categorías y alejar el mapa

**1. Animaciones y estados del panel igualados a la maqueta** (medidos con `getComputedStyle`, `getAnimations()` y `hover`/`mouse.down` en Chromium; la maqueta es `portada.html` en :8081). En la maqueta el panel NO anima su propio tamaño: al abrir, la lista pasa de `hidden` a visible y cada chip repite `pv-rise`; el ancho cambia al instante (`.is-collapsed { width: auto }`).

| Pieza / estado | Maqueta | App antes | App después |
|---|---|---|---|
| Panel (`transition`) | none | `opacity .6s` (heredada de `.mapplic-element > *` de mapplic.css) | none |
| Panel cerrado (ancho × alto) | 187 × 46 | 224 × 46 | 187 × 46 |
| Cabecera: transición | `transform 200ms` resorte | none | `transform 200ms` resorte |
| Cabecera: hover | `translateY(-2px)` + capa `::before` (opacity 120 ms) | solo fondo | `translateY(-2px)` + capa `::before` |
| Cabecera: pulsada | `translateY(2px) scale(.98)`, 120 ms | — | igual |
| Flecha: transición y giro | `transform 200ms` resorte, 90° ↔ −90° | igual | igual |
| Chip: transición | `transform 200ms` resorte | igual | igual |
| Chip: hover | `translateY(-2px)`; punto `scale(1.35)` (con transición 200 ms resorte) | −1 px; punto sin transición | −2 px; punto 1,35 con transición |
| Chip: pulsado | `scale(.95)` | `.97` | `.95` |
| Apertura del panel | `pv-rise` 360 ms resorte × 12 chips, 30 ms entre chips | ninguna | `ev-rise` 360 ms resorte × 12, 30 ms (clase `.ev-entra` del panel) |
| Elegir chip | rebote 460 ms (`pv-bounce`) | ninguno | `ev-bounce` 460 ms |
| Contador | sin transición | igual | igual |
Medidas de reposo (abierto, cerrado y con la cabecera en hover) siguen cuadrando; el ancho abierto es 224 px (maqueta 200) por el defecto del contador de «Personajes célebres».
Detalle de implementación: la entrada va en la clase `.ev-entra` (la pone `categorias-portada.js` al abrir y la quita a 1 s) y no como animación permanente del chip, porque al quitar `.is-bounce` la animación base volvería a empezar y ocultaría el chip durante su retardo.

**2. Despliegue de la lista bajo cada chip.** Antes: `slideToggle` de jQuery de Mapplic (animaba `height` en línea, brusco). Ahora (`piel-mapplic.css` §3): el `<li>` de la categoría es un grid `auto 0fr` → `auto 1fr` con `transition: grid-template-rows 320ms ease-out` (anima la altura real del contenido sin conocerla, sin saltos); la `<ol>` es la fila 2 (`min-height: 0`, `max-height: min(40vh, 340px)`, `overflow-y: auto`: el scroll propio se conserva), con `opacity` y `visibility: hidden` retardado al plegar (sale del orden de tabulación). Las filas entran con `ev-fila-in` (opacidad + 6 px, 25 ms entre filas, como mucho 8 escalones = 200 ms). Elegir otra categoría pliega la anterior y despliega la nueva a la vez.
- **Neutralización del slideToggle de Mapplic (solo portada):** no se toca `mapplic.js`. `categorias-portada.js` intercepta en fase de captura el clic de las cabeceras de categoría (`stopImmediatePropagation`), por lo que el manejador de Mapplic (`item.toggleClass` + `ol.slideToggle`) nunca se ejecuta; el CSS fuerza `display: block !important` en la `<ol>` para vencer el `display:none` en línea que Mapplic puso con `ol.hide()`. La búsqueda sigue usando sus propios `slideUp/show` sobre los `<li>` de lugares (intactos). El tour no se ve afectado.
- **Movimiento reducido:** sin transición de altura ni de entrada. `css/accesibilidad.css` ya fuerza duraciones de ~1 µs con `prefers-reduced-motion`, así que el «fundido de 120 ms» que pide el diseño queda en la práctica instantáneo (más restrictivo; se declaró 120 ms por si esa regla global cambia).

**3. Alejar hasta ver Colombia entera** (opción `alejar: true` en `inicio.js`; cambios `// Explora:` en `mapplic.js`, que solo usa la portada; los mapas temáticos usan `mapplic_generico.js`, sin cambios). Antes `normalizeScale` limitaba a `fitscale` (encuadre que CUBRE, `mapfill`), por eso «alejar» salía deshabilitado al entrar.
- `fitscale` (cubre) sigue siendo el encuadre inicial y el de «Reencuadrar». Además se calcula `containscale` = `min(ancho libre / ancho del mapa, alto libre / alto del mapa)` donde el espacio libre excluye la barra superior (`#pv-top` + 8 px), 12 px abajo y, si está abierto, el panel de la izquierda (`espacioTapadoIzquierda`, que ahora devuelve 0 con `is-collapsed`).
- `escalaMinima()` = `min(fitscale, containscale)`: usada por `normalizeScale` (botones, rueda, pellizco, doble clic) y por el botón alejar (se deshabilita al llegar a ese mínimo). En el primer cálculo la escala parte del encuadre que cubre.
- `normalizeX/Y`: si el mapa alejado cabe en el espacio libre se coloca CENTRADO en él (no se puede arrastrar fuera); si no cabe, el límite normal. Al abrir/cerrar el panel, `categorias-portada.js` dispara `resize`, y Mapplic recalcula el mínimo y recentra.
- **Fondo alrededor:** `.mapplic-container::before` pinta la ilustración `maps/colombia.webp` desenfocada y ampliada (la misma técnica que `.pv-bg` de la maqueta), así que se ve el color del mar y no el crema del tema.
- Verificado: `showLocation/zoomTo`, la tarjeta y el resumen siguen bien tras alejar (prueba nueva). A 1366×768 con el panel abierto el mapa mide 690×690 en `x=458…1148` (centro 803 = (240+1366)/2); a 1280×610, 532×532.

**Pruebas nuevas** (`portada-categorias.spec.js`, +4): alejar habilitado al entrar y al máximo el mapa queda dentro del espacio libre y centrado ±2 px (y se recentra al cerrar el panel; «Reencuadrar» vuelve a cubrir); la tarjeta de Cundinamarca sigue abriéndose tras alejar; la lista se despliega con transición de altura, al elegir otra se pliega la anterior y el scroll propio funciona; con movimiento reducido no hay animación de altura ni de entrada. Nota: el panel en sí NO tiene transición (como la maqueta); lo que anima es la fila de cada categoría y la entrada de los chips.

## Portada: animación de carga del mapa

**Problema:** al abrir `/` aparecían primero el panel «Categorías» y los botones, y el mapa tardaba en verse (es pesado). Ahora, mientras Mapplic descarga y dibuja el mapa, una animación «Construyendo el mapa» cubre SOLO la zona del mapa.

**Qué tarda realmente (local, `php -S` con 4 trabajadores, Chromium 1366×768, Resource Timing):**

| Hito | ms desde el inicio de la navegación |
|---|---|
| `mapplic.js` descargado | ~470 |
| `DOMContentLoaded` / `load` | ~860 / ~970 |
| `departamentos.json` y `jsons/colombia.json` pedidos | 883 / 884 |
| 33 `jsons/{depto}.json` (en paralelo, 34 en total con colombia) terminados | ~1.930 |
| `maps/colombia.svg` (114 KB) pedido (solo después de procesar TODOS los JSON) | ~2.140 |
| `maps/colombia.webp` (1,7 MB) pedido / terminado | ~2.470 / ~2.500 |
| **Mapa listo** (`explora:mapa-listo`) | **~2,5 s** |

Además, `processData` pide a la vez los 33 SVG de departamento (`maps/*.svg`, 4,1 MB en total, terminan hacia ~2.440 ms) aunque no se vean hasta abrir el departamento. En un equipo real con red lenta la webp de 1,7 MB domina el tiempo.

**Dónde se detecta «mapa listo»:** `public/mapplic/mapplic.js`, en el callback de `.load()` del SVG del nivel que se muestra al entrar (en la portada, Colombia; `if (value.id === shownLevel) avisarMapaListo(this)`) y la función `avisarMapaListo` (justo antes de `processData`). Espera a que cargue la ilustración raster que el SVG lleva dentro (`<image href="maps/colombia.webp">`, con una sonda `new Image()` a la misma URL: el navegador reutiliza la descarga) y dispara UNA vez `document.dispatchEvent(new CustomEvent('explora:mapa-listo', {detail:{cargaMs}}))`. El primer encuadre (`resize()` → `moveTo`) ya se aplicó antes, en `processData`, así que el mapa llega colocado. Solo la portada usa `mapplic.js` (los mapas temáticos usan `mapplic_generico.js`, sin cambios). Si la imagen falla (`onerror`) también se avisa: no se bloquea la página.

**Piezas:**

| Archivo | Papel |
|---|---|
| `resources/views/partials/cargando-mapa.blade.php` | Marcado: `#ev-carga-mapa` con `role="status"` + `aria-live="polite"` y el texto «Cargando el mapa» (`.sr-only`); el resto, `aria-hidden`: SVG con el contorno de Colombia, 9 puntos, «Construyendo el mapa…» (Fredoka) con 3 puntos y un mensaje rotativo. |
| `public/css/ev/carga-mapa.css` | Estilos y fotogramas (en el `<head>`, así se pinta en el primer render sin esperar a JS). Ámbito `.ev-piel`, solo tokens `--ev-*` (claro y oscuro). |
| `public/js/ev/cargando-mapa.js` | Mensajes rotativos (1,5 s), `aria-busy`, mínimo de visualización, salida y tope de seguridad. |
| `resources/views/partials/mapa-contenedor.blade.php` | Variable opcional `$cargandoMapa`: la portada pone `aria-busy="true"` en `#mapplic` desde el primer render (los mapas temáticos no la pasan). |
| `public/js/ev/aviso-inicio.js` | El aviso inicial espera a `explora:carga-terminada`. |

**Diseño:** capa `position: fixed; inset: 0` con `z-index: 4`, DEBAJO del panel de Mapplic (5), el aviso (590), la barra superior (600) y el menú radial (200+): siguen usables. Fondo: `--ev-bg` con dos degradados suaves (`--ev-info-soft` arriba a la izquierda, `--ev-primary-soft` abajo a la derecha). Concepto «construyendo el mapa»: el contorno de Colombia se DIBUJA (`stroke-dasharray/stroke-dashoffset`, la forma lleva `pathLength="1"`), el relleno (`--ev-primary-soft`) aparece cuando el trazo casi cierra, un destello Sol (`--ev-accent`) recorre el contorno y 9 puntos (Sol/Mar/Selva) se encienden por las regiones; el ciclo de 3,2 s se repite hasta que el mapa esté listo y el conjunto flota 5 px. Solo se animan `transform`, `opacity` y `stroke-dashoffset`; no hay imágenes extra.

**El contorno** se generó con una herramienta desechable (no está en el repositorio): se rasterizaron en un canvas los 35 paths de `public/maps/colombia.svg`, se trazó el borde de la masa continental (Moore), se suavizó con media móvil y se simplificó (Douglas-Peucker, ε = 0,9) a 220 puntos: 1,6 KB de `d`. Se define una vez en `<defs>` y se reutiliza con `<use>` (relleno, contorno, destello). Archivo completo del partial: ~4,7 KB con los comentarios.

**Ciclo de vida (`cargando-mapa.js`):**
1. Al arrancar: mensajes rotativos cada 1,5 s (decorativos).
2. `explora:mapa-listo` → espera hasta completar **600 ms** de visualización mínima (`MINIMO_MS`, para que no parpadee si carga rápido) → dispara `explora:carga-terminada`, quita `aria-busy`, añade `.is-out` al cargador (desvanecido 400 ms, `--ev-ease-out`) y `.ev-mapa-entra` a `.mapplic-container` (entra con `scale(1.02) → 1` y opacidad 0,35 → 1, 400 ms) → a los 480 ms pone `hidden` (sale del árbol de accesibilidad).
3. **Tope de seguridad de 15 s** (`TOPE_MS`): si el evento no llega, se cierra igual y se escribe `console.warn('Explora: el mapa no avisó…')`. La página no se rompe.
4. **Movimiento reducido:** sin dibujo, destellos, puntos, flotado ni mensajes rotativos (`animation: none`, `display: none` en destello y puntos): contorno estático completo, relleno fijo y texto; salida instantánea (`hidden`). Se declara `animation: none` explícito porque la regla global de `accesibilidad.css` solo acorta duraciones (las dejaría «activas»).
5. **Aviso inicial («Explora a pantalla completa»): decisión** → ESPERA al fin de la carga (`explora:carga-terminada`, que también se dispara por el tope) para no competir con la animación; aparece mientras el mapa hace su entrada. Si el cargador no existe o ya cerró, se muestra al instante. Las pruebas que cierran el aviso con `helpers/aviso.js` lo esperan hasta 10 s.

**Verificación visual:** Chromium (Playwright) y Firefox 161 real por WebDriver BiDi (método de «Compatibilidad con Firefox»), a 1366×768, en claro y oscuro: el contorno se dibuja con el destello, aparecen los puntos, la barra superior y el panel «Categorías» quedan por encima y usables, y al llegar el mapa el cargador se desvanece. Con el servidor local el mapa tarda ~2,5 s (en Firefox ~3-4 s con el equipo cargado); para ver el cargador a mitad de dibujo en Chromium se retuvo `maps/colombia.svg` con `page.route`. No se comprobó con tamaños móviles (decisión del responsable). Las pruebas de la portada que cierran el aviso con `helpers/aviso.js` siguen pasando (esperan hasta 10 s) y a `portada-barra.spec.js` (recarga y aviso visible) se le dio un plazo de 20 s porque el aviso ahora espera al mapa.

**Pruebas:** `tests/Feature/InicioTest.php` (marcado accesible, `carga-mapa.css` en el `<head>`, orden de `cargando-mapa.js` antes de `aviso-inicio.js` e `inicio.js`) y `tests/Browser/portada-carga.spec.js` (5 pruebas, con el SVG del mapa retenido por `page.route` y relojes falsos de Playwright): cargador visible con `role=status`, `aria-busy`, sin elementos enfocables, por debajo de panel y barra; al liberar el mapa desaparece, el mapa queda visible y aparece el aviso; mínimo de 600 ms; movimiento reducido sin animaciones activas (`getAnimations({subtree:true})` = 0); con animaciones activas existen `ev-carga-trazo` y `ev-carga-brillo`; el tope de 15 s oculta el cargador y registra el aviso en consola.

**Oportunidades de rendimiento detectadas (NO implementadas):**
- `colombia.svg` solo se pide cuando terminan TODOS los JSON de departamento (serie: JSON → SVG → webp); pedirlo (y la webp con `<link rel="preload" as="image">`) al principio ahorraría ~1,2 s.
- La ilustración raster va DENTRO del SVG (`<image href=colombia.webp>`, 1,7 MB, se descubre al insertar el SVG) y `.mapplic-container::before` repite la misma webp desenfocada; una versión más ligera (p. ej. 1.200 px, ≤ 400 KB) o AVIF reduciría la parte dominante. `colombia_gris.webp` (1,7 MB) también se descarga al cargar.
- `processData` descarga los 33 SVG de departamento (4,1 MB) y 34 JSON al entrar aunque no se vean: cargarlos al abrir cada departamento (o con baja prioridad tras el primer encuadre) liberaría ancho de banda para el mapa inicial.
- `departamentos.json` y `colombia.json` se piden en serie con cada JSON de departamento tras ellos; con HTTP/2 y caché larga (hoy `?v=` solo versiona los assets) mejoraría en visitas repetidas.

## Portada: diálogo de accesibilidad como la maqueta (2026-12-02)

**Problema:** el botón de accesibilidad de la barra abría el panel HEREDADO (`partials/menu-accesibilidad`: cuatro botones grises en rejilla de Bootstrap + «Iniciar sesión» inyectado por `iniciarSesion.js`), distinto del diálogo de la maqueta (`portada.html`, «Diálogo de accesibilidad»). Faltaban el porcentaje del tamaño, «Contraste alto», «Restablecer»/«Listo» y la persistencia; «Aumentar/Disminuir texto» ponían `px` en línea a cada elemento sin límite.

**Ahora (solo la portada; los mapas temáticos conservan el panel heredado):**

| Pieza | Archivo | Detalle |
|---|---|---|
| Diálogo | `resources/views/partials/dialogo-accesibilidad.blade.php` (nuevo) | `<dialog class="pv-dlg" id="contenido_menu_accesibilidad">` modal: tamaño del texto (A− / % / A+), modo dislexia, contraste alto, «Empezar tour», **fila «Tu cuenta»** (añadida frente a la maqueta: antes la sesión vivía en el panel heredado) y pie «Restablecer» / «Listo». Conserva los ids de los que dependen pruebas y ARIA (`contenido_menu_accesibilidad`, `btn_aumentar_fuente`, `btn_disminuir_fuente`, `btn_iniciar_sesion`, `btn_perfil`, `btn_cerrar_sesion`). |
| Lógica | `public/js/ev/accesibilidad-portada.js` (nuevo) | Escalones 87,5 / 100 / 112,5 / 125 / 150 % sobre el `font-size` de `<html>` (como la maqueta; escala todo lo que mide en `rem`); `data-ev-dislexia` y `data-ev-contraste` en `<html>`; guarda `localStorage['ev-a11y'] = {size, dys, con}` (validado al leer). Abre/cierra con `EV.openDialog/closeDialog` (ui.js) y enlaza él mismo Escape y el clic en el fondo (ui.js solo lo hace con `dialog.ev-dialog`). Expone `window.ExploraAccesibilidad`. |
| Sin parpadeo | `resources/views/inicio.blade.php` | Script inline en el `<head>` (junto al del tema) que aplica las preferencias guardadas antes del primer pintado. |
| Estilos | `public/css/ev/piel-portada.css` §7 y §8 | §7: tokens de dislexia (pila Verdana + espaciado) y contraste alto (textos, bordes y vidrio opacos), como `portada.css` §1 de la maqueta. §8: diálogo `.pv-dlg`, filas, selector de tamaño y casilla, copiados de `components.css` con prefijo `pv-` (la portada no carga components.css porque convive con Bootstrap). Se retiró la §4 (posición del panel heredado). |
| Panel «Categorías» | `public/css/ev/piel-mapplic.css` §2 | Ancho `14rem` (= 224 px) en vez de `224px`, para que crezca con el tamaño del texto; `16.5rem` en modo dislexia. Antes, a 112,5 % los contadores quedaban cortados. |
| Puente | `public/js/mapa-comun.js` | `toggleMenuAccesibilidad()` delega en `ExploraAccesibilidad` cuando no existe `#menuAccesibilidad`. |
| Tour | `public/driver/tutorial.js` | En la portada los tres pasos de los botones del panel se sustituyen por UNO sobre `#btn_menu_accesibilidad` (un `<dialog>` modal deja inerte el resto de la página y no se puede recorrer con driver.js); el reemplazo va DESPUÉS de los `splice` por página porque estos usan índices fijos. `aria-expanded` real del botón: diálogo abierto o no. |
| Sesión | `public/mapplic/js/iniciarSesion.js` | `cargar_sesion_dialogo_portada()` pinta en `#pv-a11y-sesion` los botones con la piel (`.pv-btn`) creados con el DOM. «Cerrar sesión» cierra antes el diálogo: es capa superior y taparía la confirmación de SweetAlert. |

**Verificación:** Chromium (navegador integrado) y Firefox 161 real por WebDriver BiDi (puerto 9444 para no chocar con otras instancias en 9333), 1366×768: el diálogo coincide con la maqueta; A+, dislexia y contraste cambian `<html>` y persisten tras recargar; «Listo»/Escape cierran y devuelven `aria-expanded="false"` y el foco al botón. Con 150 % + contraste el panel «Categorías» escala sin recortes.

**Pruebas:** `tests/Browser/portada-accesibilidad.spec.js` (nuevo, 6 pruebas), `tests/Feature/InicioTest.php` (prueba nueva del diálogo; ajustadas la lista de ids y la del tutorial) y `tests/Browser/portada-barra.spec.js` (el primer paso del tour es ahora el botón de accesibilidad).

**Detalles encontrados al probar:**
- Login y «Cerrar sesión» cierran el diálogo **sin animación** (`ExploraAccesibilidad.cerrar(true)`): durante los ~200 ms de la animación el `<dialog>` sigue en la capa superior y deja inerte el modal de Bootstrap, así que lo que se escribía en usuario/contraseña se perdía (lo detectó `sesion-ficha-quiz.spec.js`). Al cerrar el modal de login el diálogo se vuelve a abrir, como hacía el panel heredado.
- Las preferencias guardadas solo se aceptan con `true` literal (antes `!!"si"` activaba la dislexia en el JS aunque el script del `<head>` no lo hiciera).
- Las pruebas de Playwright de la portada NO deben correr a la vez que otra ejecución de la suite (comparten el puerto 8090 y la base `explora` local y el SQLite `pedigital-e2e.sqlite`, que siembra/limpia cada ejecución; antes `explora_test`, eliminada el 2026-12-02): los fallos cruzados en `mapas.spec.js` y `menu-radial.spec.js` desaparecieron al ejecutarlas solas.

**Resultados:** Playwright `portada-accesibilidad` 6/6, `sesion-ficha-quiz` + `portada-barra` + `accesibilidad` + `mapas` (modal de tipo de mapa) + `menu-radial` (modal y recorrido) en verde ejecutados solos. PHPUnit 486/491: los 4 fallos conocidos de la fila 1102 y `ServidorDesarrolloTest` (`#btn-iniciar` del portal de juegos, trabajo de la sesión de juegos en curso, ajeno a este cambio).

## Fase Juegos: portal

**Decisión del responsable:** REHACER `/juegos` siguiendo la maqueta (`docs/mockups/explora-vivo/juegos.html`, `juegos.css`, `juegos.js`), no una piel. Siete tarjetas (desaparece el modal «Selecciona el tipo de juego»: «Ubica los puntos» y «Completa la oración» son tarjetas separadas), ranking por juego, filtro por nivel, cifras del hero y aviso de invitado.

**Archivos**

| Archivo | Papel |
|---|---|
| `app/Support/CatalogoJuegos.php` (nuevo) | Única fuente de los datos del portal: slug, id, título, etiqueta corta, descripción, fondo, ilustración, `alt`, niveles, URL y datos del ranking. También calcula las cifras (`totalNiveles()`, `totalAvatares()`) y los chips (`nivelesDisponibles()`). `config/juegos.php` sigue siendo la lista cerrada de slugs (la leen rutas, `servidor-desarrollo.php` y `.htaccess`); `CatalogoJuegosTest` comprueba que coinciden. |
| `app/Http/Controllers/PortalJuegosController.php` | Pasa `haySesion` + los datos del catálogo. |
| `resources/views/juegos/portal.blade.php` (reescrita) | Extiende `layouts.base`. Sin onclick ni estilos en línea (solo el `<script>` del tema, igual que la portada). |
| `public/css/ev/portal-juegos.css` (nuevo) | Adaptación de `juegos.css` (prefijo `jv-`, solo tokens, cabecera documentada). |
| `public/js/ev/portal-juegos.js` (nuevo) | Sesión, cifras, filtro y ranking (sin lo de maqueta). |
| `resources/views/partials/menu-radial.blade.php` | Variante `['paginaActual' => 'juegos']` (ver abajo). Sin la variable el marcado no cambia. |

**Carga:** `tokens.css` (layout base), `accesibilidad.css` (layout base), `fuentes.css`, `base.css`, `components.css`, `radial.css`, `portal-juegos.css`; scripts: jQuery (lo EXIGE `explora-api.js`, que hace sus peticiones con `$.ajax`; no hay Bootstrap ni plugins), `explora-api.js`, `ui.js`, `radial.js`, `portal-juegos.js`. NO se cargan Bootstrap, `styles.css`, `clouds.css`, AOS, SweetAlert, `main.js`, `clouds.js` ni `iniciarSesion.js` (lo vigila `PerfilPortalTest`).

**Niveles REALES por juego** (comprobados en el código; `CatalogoJuegosTest` los vuelve a comprobar):

| Juego | Niveles | Dónde se comprueba |
|---|---|---|
| Navega y aprende (`laberinto`) | Principiante, Experto | `js/lab-partida.js` `NIVELES` |
| Conoce las banderas (`banderas-color`) | sin niveles (la API guarda «Normal») | `script.js` |
| Rompecabezas (`puzzle`) | Principiante, **Intermedio**, Experto | `script.js` `seleccionar_nivel` |
| Sopa de letras (`sopa_letras`) | Principiante, Experto | `juego.js` `selectNivel` |
| Ubica los puntos (`arrastra`) | Principiante, Experto | `game.js` `selectNivel` |
| Adivina la palabra (`juego_ahorcado`) | Principiante, Experto | `ahorcado.js` `seleccionarNivel` |
| Completa la oración (`completa`) | Principiante, Experto | `script.js` `seleccionarNivel` |

La maqueta mostraba tres niveles en casi todos; la realidad es **dos** (Principiante y Experto) y «Intermedio» solo en el Rompecabezas. Por eso cada tarjeta lleva solo sus insignias verdaderas y el filtro es honesto: Principiante 6 juegos, Intermedio 1, Experto 6, Normal 1. **Cifra del hero «niveles» = 3** (Principiante, Intermedio, Experto; «Normal» significa «sin niveles» y no cuenta). Recomendación: el filtro funciona, pero «Intermedio» y «Normal» destacan una sola tarjeta; si se quiere más valor, añadir el nivel Intermedio a los demás juegos (requiere cambios en cada juego, fuera de esta fase).

**Descripciones:** salen de la maqueta, ajustadas. La de «Sopa de letras» ya no habla de historia (describía otro juego). La del Rompecabezas no promete tiempo límite (el juego no lo tiene por lo que se pudo comprobar).

**Imágenes:** fondos e ilustraciones de `public/juegos/…` (ver el catálogo). El fondo del laberinto es `laberinto/css/fondo.webp` (72 KB) y no `finall.webp` (1,2 MB) de la maqueta. El mapa del hero es `juegos/images/colombia.webp` (66 KB, apaisado) en lugar de `maps/colombia.webp` (1,7 MB). Fondo e ilustración llevan `alt=""` (decorativas: el título ya nombra el juego).

**Ranking (datos REALES).** `GET /api/v1/ranking?juego=&nivel=&categoria=` (los tres obligatorios, validados con listas blancas) → arreglo de 0 a 5 filas `{jugador, avatar:'N.png', grado, puntaje, tiempo (segundos)}`, ordenadas por puntaje descendente y, a igualdad, menor tiempo; con `ETag`. No existe un Top 5 «global» por juego: el ranking es por **juego + nivel + categoría**, y banderas son dos juegos distintos para la API («Pinta la bandera» y «Adivina la bandera»). Por eso cada panel tiene sus selectores (Modo, Nivel, Categoría; los que solo tienen una opción se omiten) con los valores del catálogo. Una pestaña por juego (`role=tablist`, patrón de `ui.js`); carga perezosa: nada al abrir la página, la primera pestaña al acercarse la sección y cada una al activarse o al cambiar un selector; una combinación ya cargada no repite la petición; se ignoran respuestas viejas. Estados: esqueleto (`aria-busy`), tabla `.ev-ranking` (puesto, avatar, nombre, grado, puntaje, tiempo mm:ss), vacío amable («Aún no hay partidas» + enlace a los juegos) y error (`role=alert` + «Reintentar»). Todo el DOM con `textContent`/`setAttribute`: un nombre con HTML se ve como texto (prueba con una partida sembrada).

**Sesión (decisión): se reescribe, no se reutiliza `iniciarSesion.js`.** Éste crea un modal de Bootstrap 5 y avisa con SweetAlert (aquí no hay ninguno de los dos) y declara globales. El portal usa un `<dialog class="ev-dialog">` propio con la MISMA API: `ExploraApi.peticion('POST','sesion',{usuario,contrasena})` → `guardarSesionLocal(usuario_objeto)`; cierre: confirmación en otro `<dialog>` y `DELETE sesion`, tras lo cual (pase lo que pase) `limpiarSesionLocal()`. Se conserva la regla de «sesión confirmada» (solo un 200/401 de `GET /sesion` cambia lo que pintó el servidor; un 503 o una red caída no) y los ids de las pruebas: `#btn-iniciar`, `#usuario`, `#contrasena`, `#btnEnviarLogin`, `#btn-perfil` (→ `/perfil`), `#btn-cerrar`, `#formLogin`. Visibilidad inicial con el atributo `hidden` según `haySesion` (ya no `style="display:…"`); tras iniciar o cerrar sesión se actualiza sin recargar (barra, aviso de invitado, avatar). Antes de enviar espera a `ExploraApi.sesionLista` para que la cookie CSRF esté lista y su 401 tardío no borre la sesión recién creada. Los errores del servidor se muestran en el diálogo (`role=alert`), sin SweetAlert. El foco entra en «Usuario» (`autofocus`), Escape cierra y devuelve el foco, y al cerrar sesión pasa a «Iniciar sesión». El avatar de la barra sale de la caché local; mientras no se conoce se muestra un icono.

**Menú radial:** `@include('partials.menu-radial', ['paginaActual' => 'juegos'])`. En `/juegos` no existen el modal del atlas (Bootstrap) ni `mostrarChat()` (solo viven en la portada), así que en esa variante **Mapa y Chat son enlaces a `/`** (la portada, donde esas funciones existen) y «Juegos» lleva `aria-current="page"` y no abre pestaña nueva. No se carga `menu-acciones.js`.

**Cifras del hero:** 7 juegos (`count($juegos)`), 3 niveles (`CatalogoJuegos::totalNiveles()`), 35 avatares (archivos `N.png`, de 1 a `explora.avatares_max`, que existen en `public/juegos/images/avatars/`; `lugar1-3.png` no cuentan). Animación de conteo con `IntersectionObserver`; con movimiento reducido se queda el valor final del HTML. El texto para lectores de pantalla va en un `.ev-sr-only` («7 juegos»).

**Accesibilidad:** un `<h1>`, `<header>`, `<main id="contenido-principal" tabindex="-1">` (destino del enlace de salto del layout), `<footer>`, `<aside>`s con nombre; tarjetas como enlaces con `aria-labelledby`/`aria-describedby`; chips `aria-pressed` con selección única y anuncio en `role=status`; pestañas con flechas/Inicio/Fin; diálogos nativos con foco gestionado; foco visible de `base.css`; el aviso de invitado, filtro y ranking son operables con teclado. FLIP del filtro solo con `transform`, desactivado con `prefers-reduced-motion` (igual que el parallax, las cifras y la entrada escalonada).

**«¿Cómo se ganan puntos?»:** texto verdadero según el código: el puntaje cuenta aciertos (Completa la oración, 10 por oración; Sopa y Ubica puntúan fijo al terminar), a igual puntaje gana quien tardó menos (orden del ranking) y cada juego+nivel+categoría tiene su propio Top 5. No se promete un bono por velocidad ni «experto vale más» (no es así).

**Pruebas**
- PHPUnit: `CatalogoJuegosTest` (nuevo: slugs = `config/juegos.php`, imágenes existen, categorías = datos de cada juego, niveles = código de cada juego, cifras), `PerfilPortalTest` (botones de sesión por `hidden` según sesión, 7 tarjetas, sin `#myModal`/`puzzle-piece`/«Volver», sin Bootstrap ni recursos antiguos), `JuegosPaginasTest` (7 enlaces canónicos), `AccesibilidadBasicaTest` (estructura del portal).
- Playwright: `portal.spec.js` actualizado (sesión con diálogo propio: éxito, error, vacío, cierre con confirmación) y `portal-juegos.spec.js` (nuevo: tarjetas y enlaces, imágenes, filtro, FLIP/movimiento reducido, pestañas, ranking real/perezoso/selectores/esqueleto/vacío/error, aviso de invitado, cifras, tema oscuro, menú radial, estructura accesible y foco). `accesibilidad.spec.js`: la prueba del `.scroll-indicator role=button` se sustituye por una de teclado (CTA del hero → `#juegos`; chip con Espacio). `tests/Browser/fixtures.php` siembra dos partidas de «Completa la oración · Principiante · Mapa Político de Colombia» (puntajes 9999 y 9998, una con HTML hostil en el nombre).

**Verificación visual:** Chromium (Playwright) y Firefox 161 real por WebDriver BiDi, 1366×768 y 1280×720, claro y oscuro, comparado con la maqueta (`:8081`). Capturas `portal-*.png`, `portal-ff-*.png` y `maqueta-*.png` en el scratchpad de la sesión.

**Candidatos a retirar (NO se borró nada).** Ya nadie del portal los carga; se comprobó que las páginas de juego (`resources/views/juegos/juego/*`, `layouts/juego`) no los usan:
- `public/juegos/js/main.js`, `public/juegos/js/clouds.js`, `public/juegos/js/anio-pie.js`.
- `public/juegos/css/styles.css`, `public/juegos/css/clouds.css`.
- `public/juegos/librerias/aos/` (los juegos usan solo `bootstrap-5.3`, que se conserva).
- `public/juegos/images/ficha1.png`…`ficha6.png` y `images/arrastra.png` (las fichas giratorias antiguas; `pinta`, `arma`, `sopa`, `drag`, `cruci`, `completa` sí se usan).
- `public/mapplic/js/iniciarSesion.js` NO es candidato: lo siguen usando `layouts/sitio` y la ficha.
Al retirarlos hay que actualizar `tests/Feature/ServidorDesarrolloTest.php` (usa `juegos/css/styles.css` y `anio-pie.js` como ejemplos de archivos estáticos) y `tests/Equivalencia/comparar-paginas.php`.

## Mapas temáticos con la piel de la portada (2026-12-02)

**Decisión del responsable:** los cinco mapas temáticos (`/etnias`, `/climatico`, `/coordilleras`, `/parques_naturales`, `/vertientes`) no tienen maqueta propia; se les aplica la piel de la portada (`portada.html`, escritorio). Enfoque aprobado: reutilizar la piel (solo CSS y Blade). Diseño y plan: `docs/superpowers/specs/2026-12-02-mapas-tematicos-piel-design.md` y `docs/superpowers/plans/2026-12-02-mapas-tematicos-piel.md`.

| Archivo | Cambio |
|---|---|
| `resources/views/mapas/tematico.blade.php` | `@section('atributos_body')` con `class="ev-piel"` (conserva el `style` de `layouts/sitio`); tras el `<style>` del mapa carga `fuentes.css`, `piel-mapplic.css`, `piel-ficha.css` y los dos scripts de tema/accesibilidad sin parpadeo (copiados de `inicio.blade.php`). |
| `resources/views/mapas/estilos.blade.php` | Sin Comic Sans (etnias/parques usan `--ev-font-body`); sin color/tamaño propio del título del tooltip; `.dato_interes` (climático) con `--ev-surface`, `--ev-text`, `--ev-radius-md`, `--ev-shadow-md` y `--ev-danger-text` (antes blanco fijo, ilegible en oscuro). Se conservan anchos, `max-width` y trazo configurables. |
| `public/css/ev/piel-mapplic.css` | Sección «Mapas temáticos»: título del panel de dato de interés (Fredoka), nombre del mapa en la barra que se parte en líneas y contador que no se parte. |
| `tests/Feature/MapasTematicosTest.php` | `test_los_mapas_llevan_la_piel_explora_vivo` y `test_el_css_inline_no_pisa_la_piel`. |

**Verificación:** Chromium (Playwright) a 1366×768, claro y oscuro, los cinco mapas con tooltip abierto; PHPUnit 459 verdes (1 intermitente de `ServidorDesarrolloTest` que pasa sola) y Playwright `mapas` + `menu-radial` 31/31.

**Segunda tanda: barra, aviso y accesibilidad de la portada (2026-12-03).** El responsable aprobó llevar también a los temáticos la barra superior, el aviso de pantalla completa y el diálogo de accesibilidad.

| Archivo | Cambio |
|---|---|
| `mapas/tematico.blade.php` | Incluye `partials/barra-superior` y `partials/aviso-pantalla-completa` (sustituye al modal de Bootstrap `modal-pantalla-completa`; conserva `id="myModal"`) y `partials/dialogo-accesibilidad` (sustituye a `menu-accesibilidad`). Carga `piel-portada.css`, `categorias-portada.js`, `ui.js`, `accesibilidad-portada.js` y `aviso-inicio.js`. `EXPLORA_MAPA` lleva ahora `tutorial`. |
| `public/js/mapa-comun.js` | `moverControlesAlaBarra()` se mueve aquí desde `inicio.js` (la comparten portada y temáticos). |
| `public/js/mapa-tematico.js` | Tras crear Mapplic: `moverControlesAlaBarra()` y `ExploraCategorias.iniciar()`. `abrirDatoInteresTrasElAviso()` (climático): el panel «Dato de interés» se abre cuando el aviso vuelve a quedar `hidden` (antes lo abrían los botones del modal); si el aviso está desactivado con «No mostrar más», a los 1,5 s. |
| `aviso-inicio.js`, `accesibilidad-portada.js` | `iniciarTour(window.EXPLORA_MAPA.tutorial || 'inicio')`: cada mapa abre su propio recorrido; la portada sigue con `'inicio'`. |
| Pruebas | `MapasTematicosTest` (el tutorial se lee de `EXPLORA_MAPA`; ids nuevos) y `tests/Browser/mapas-tematicos-piel.spec.js` (barra, controles movidos, tour del mapa, dato de interés). |

**Verificación:** PHPUnit 477 verdes; Playwright `mapas`, `menu-radial`, `portada-barra`, `portada-accesibilidad`, `portada-categorias`, `accesibilidad`, `xss`, `recursos`, `bloqueos` y el spec nuevo, sin fallos. Capturas a 1366×768 en claro y oscuro.

**Tercera tanda (2026-12-03): pendientes de los temáticos.**
- `categorias-portada.js`: el buscador dice «Busca un lugar…» fuera de la portada (`EXPLORA_MAPA.slug !== 'inicio'`). En mapas con UNA categoría (etnias, climático, cordilleras, vertientes) se oculta el chip «Todas» (repetía el total), la categoría arranca desplegada y pulsarla no la pliega. Parques naturales (5 categorías) no cambia.
- Pruebas nuevas en `tests/Browser/mapas-tematicos-piel.spec.js` (una sola categoría; parques conserva «Todas»).

**Decisiones de no hacer:**
- *Cargador «Construyendo el mapa»:* no se añade. `mapplic_generico.js` no emite `explora:mapa-listo` (0 apariciones; `mapplic.js` sí), así que el cargador quedaría girando hasta su tope de 15 s.
- *Recorrido automático de la primera visita:* se conserva. Es un aviso de un solo paso sobre el botón de accesibilidad (`driver` a los 3 s, `destroy()` a los 5,5 s; ver `public/driver/tutorial.js`), deliberado para los temáticos.
- *Solape de «Dato de interés» con el tooltip (climático):* heredado; el panel se abre con `right: 20%` en línea (lo comprueban `mapas.spec.js` y el spec nuevo). Moverlo es una decisión de diseño pendiente.

**Cuarta tanda (2026-12-03): zoom y selector de mapas.**
- *Zoom (`mapplic/mapplic_generico.js`):* se porta de `mapplic.js` la opción `alejar` y lo que la acompaña (`escalaMinima`, `alturaBarraSuperior`, `margenSuperiorTapado`, `espacioTapadoIzquierda`, `MARGEN_INFERIOR`; cambios en `resize`, `normalizeX/Y/Scale`, `zoomTo` y el botón «Alejar»). Antes el mapa arrancaba a 1366×1366 en un visor de 768 de alto, salía cortado y «Alejar» estaba desactivado desde el inicio. Ahora: encuadre inicial y «Reencuadrar» igual que antes (cubre), pero se puede alejar hasta ver el mapa ENTERO bajo la barra superior; «Alejar» solo se desactiva en el mínimo real; al elegir un lugar se centra en el espacio libre a la derecha del panel «Categorías» (antes quedaba detrás); la tarjeta de un lugar no se coloca bajo la barra superior. `mapa-tematico.js` activa `alejar: true`.
- *Selector de mapas (`#modalOpcionesAtlas`, compartido con la portada):* ancho 960 px (antes `modal-xl`) y tarjetas de altura acotada (150-230 px) que caben en dos filas; distintivo «Estás aquí» y `aria-current` en el mapa actual (`mapa-comun.js`, por `EXPLORA_MAPA.slug`); Enter/Espacio activan las tarjetas; `role="dialog"`, `aria-modal`, `aria-labelledby`, `tabindex="-1"` y Escape cierra (`data-keyboard="true"`; el fondo sigue estático).
- Pruebas en `tests/Browser/mapas-tematicos-piel.spec.js` (zoom en los 5 mapas, marca del mapa actual en 6 páginas, Escape y Enter).

## Fase 2: piel por juego (2026-12-03)

Las pieles por juego están descritas en `REGISTRO_CAMBIOS.md`, «Juegos, fase 2: piel por juego y cierre del marco».

### Correcciones de alineación (auditoría visual)

- **Marco (`piel-juego.css`):** desde 900 px el HUD es una rejilla de 3 columnas, `minmax(0,1fr) minmax(360px,520px) minmax(0,1fr)`, y `#hud-stats` queda centrado en los 7 juegos.
- **Portal (`portal-juegos.css`):** `.jv-card` con `height: 100%` y pie con `margin-top: auto`. Los defectos de los botones «Jugar» y del pie no se reprodujeron; solo se dejaron guardas.
- **Laberinto:** el cronómetro se normaliza a `mm:ss` (`ev-laberinto.js`).
- **Completa:** la insignia de la cuenta atrás queda dentro del hueco.
- **Puzzle:** la bandeja es una rejilla sin solapes, con scroll vertical (`ordenarBandeja()` en `ev-puzzle.js`); el helper clone va en `body` (`script.js`).
- **Sopa y ahorcado:** el telón de SweetAlert queda bajo el HUD (`top: var(--jv-hud-h)`); «Omitir» se alinea al contenedor; los paneles vacíos se ocultan con `:has` (`.sl-grid` en la sopa, `.ah-grid` en el ahorcado); el teclado del ahorcado es una rejilla de 13 columnas.
- **Arrastra:** `.ar-grid` con `align-items: start`.
- **Pruebas:** nuevas en `marco-juego`, `portal-juegos` y `juego-*.spec.js`; 110 aprobadas entre los 5 specs.
- **Resuelto (2026-12-11):** el telón de `banderas-color` tenía `height: 100%` con el `top` desplazado (unos 63 px de sobra).


## Panel de administración y docente (piel `.ev-admin`)

**Archivos**
- `public/css/ev/piel-admin.css`: piel sobre la plantilla heredada (InvestX + Bootstrap 5) para `/admin/*`. Índice en su cabecera: 0 foco y enlace de salto · 1 base · 2 cabecera · 3 botón redondo · 4 menú lateral · 5 pie · 6 tarjetas · 7 botones · 8 tablas · 9 tablero · 10 formularios/select2 · 11 modales · 12 SweetAlert 1.x · 13 utilidades heredadas · 14 movimiento reducido · 15 migas · 16 usuarios · 17 paginador · 18 departamentos/regiones · 19 jQuery Steps · 20 pestañas y listas internas · 21 formularios del gestor/CKEditor · 22 preguntas · 23 modales con scroll · 24 tarjetas públicas.
- `public/css/ev/piel-admin-login.css`: login autónomo (clase `.ev-acceso`; no carga Bootstrap).
- `resources/views/admin/partials/paginador.blade.php`: paginador único (`->links('admin.partials.paginador', ['clase' => 'pag2'])` en preguntas).

**Método.** Piel sobre plantilla heredada: todo cuelga de `body.ev-admin`, se carga después de `vendors_css/style/skin_color` y no se cambia el marcado. Los `!important` se limitan a vencer otro `!important` de la plantilla (utilidades `.bg-*`, `.text-*`, `.badge-*`), estilos en línea de SweetAlert 1.x y el `box-shadow` del foco; cada uno lleva su comentario. Tema claro/oscuro por tokens (`data-theme` en `<html>`, botón `data-ev-theme-toggle`, script anti-parpadeo en `head.blade.php`).

**Contrato que no se debe romper**
- Ids y clases que leen `template.js`, `admin-avisos.js`, select2, CKEditor y el JS de cada vista (`#trRegistros`, `#pagination-links`, `#pagination-linksPreg`, `#regPreguntas`, `.pagination a` con `?page=N`, `.pag2 a`).
- `lang="es"`, `<title>` distinto por página, `#contenido-principal` (`role="main"`) y enlace «Saltar al contenido».
- Pruebas: `AdminPanelTest`, `AdminPielTest` (piel, sprite, sin CDN, CSS existentes) y `AdminEscapadoTest` (escapado).

**Cómo se verificó.** `php artisan test` (suite completa) y revisión de CSS/HTML. Las pruebas de escapado sustituyen la conexión `explora` por SQLite en memoria o prueban los métodos con objetos: nunca escriben en bases reales. No hay prueba de navegador del panel (`tests/Browser` no tiene sesión de panel).

**Limitaciones conocidas**
- CKEditor 4 no se reviste (lleva su propia skin `.cke_*`).
- Las filas de las listas internas del asistente las arma JS sin `tabindex`: no se alcanzan con teclado.
- El pie del modal de lista queda dentro del área con scroll.
- Todo texto plano que el servidor arma como HTML pasa por `e()` (`tarjetaDepartamento`, `filaRegion`, listas, preguntas y opciones). El extracto de la tarjeta sale del HTML de CKEditor pero se reduce a texto y se escapa. Pendiente: las plantillas JS de `gestionar.blade.php` (p. ej. `value="${pregunta.opcion}"` al editar una pregunta) inyectan valores sin escapar en el navegador.

## Rediseño del panel, fases 5–9 (2026-12)

Plan y resultado de cada fase: `PLAN_REDISENO_PANEL.md`. Resumen de lo que quedó y de lo que hay que saber para tocarlo.

**Piezas nuevas**
- `public/js/ev/admin-listado.js` + `resources/views/admin/partials/listado.blade.php` + `App\Support\Listado`: listado único de departamentos, regiones y usuarios (buscador con espera, filtros, orden por cabecera con `aria-sort`, contador, estado vacío, error con «Reintentar»). Contrato JSON común: `{<clave>, links, total, desde, hasta, pagina, por_pagina, orden, direccion}`. Orden y filtros con lista blanca; `LIKE` con `ESCAPE '!'` (`Listado::patronLike()` + `Listado::ESCAPE_LIKE`). Admite valores iniciales por URL (`?q=`, `?estado=`, `?region=`, `?rol=`).
- `public/js/ev/admin-avisos.js`: `EvAviso.aviso()` (toasts), `EvAviso.confirmar()` (`<dialog>` modal; `escribir` pide teclear el nombre) y `evEscapar()`. Sustituye a SweetAlert 1 en el panel.
- `public/js/ev/admin-base.js`: arranque mínimo (menú lateral y tooltips). Sustituye a `demo.js`.
- `App\Support\ResumenContenido`: pendientes del Inicio (solo lectura de `explora`; devuelve `null` si no puede consultar).
- `resources/views/errors/_tarjeta.blade.php` + 403, 404, 419, 429, 500 y 503: páginas de error autónomas con la piel del acceso; no muestran el mensaje de la excepción (el 403 lo escapa).

**Cosas que no son obvias**
- `preguntas.departamento` apunta a `departamento_descripcion.id` (no a `list_departamentos.id`); en las preguntas de regiones apunta a `regiones.id`.
- `demo.js` registraba `$('[data-theme]').on('click', preventDefault)`; como la piel pone `data-theme` en `<html>`, cancelaba TODOS los clics del panel. Solo se manifiesta con un tema guardado en `localStorage` (`ev-theme`), por eso un navegador limpio no lo reproduce.
- El asistente de departamentos guarda solo con «Guardar» por sección; cambiar de paso no guarda (Fase 5).
- `listaRegiones` usa `FIND_IN_SET`/`GROUP_CONCAT … SEPARATOR` (MySQL): sus filas no se prueban en SQLite.

**Red de seguridad (pruebas)**
- PHPUnit: `AdminListadosTest`, `AdminInicioTest`, `AdminAvisosTest`, `AdminDepartamentoGuardadoTest`, `AdminPielTest`, `AdminEscapadoTest`.
- Playwright (clics reales, sin escribir nada; ver cabecera de cada spec): `panel-navegacion` (menú, migas, tema, panel de cuenta, cierre de sesión, roles y un guardián que registra clics en enlaces cancelados), `panel-listados`, `panel-inicio`, `panel-avisos`, `panel-asistente`. Se ejecutan con `EXPLORA_BASE_URL=http://127.0.0.1:<puerto> npx playwright test tests/Browser/panel-*.spec.js` contra un servidor con las fixtures SQLite (usuario1 Administrador, usuario2 Profesor, usuario3 Estudiante). Comprobado por mutación: reintroducir el bloqueo de `demo.js` hace fallar 4 pruebas de `panel-navegacion`.

**Decisiones de la fase 9**
- No se sube Bootstrap 5.0.0 → 5.3: viene empaquetado dentro de `app-assets/js/vendors.min.js` junto con otras librerías y no hay paso de compilación; actualizarlo es un trabajo aparte (rehacer ese paquete y repasar modales, tooltips y pestañas). Las specs de arriba sirven de red para hacerlo.
- Retirados del pie: `demo.js`, SweetAlert 1, `bootstrap-wysihtml5` (580 KB) y `bootstrap-select`; ninguna vista los usaba. Quedan en `public/app-assets` por si otra parte del sitio los necesita.
- Quitadas las reglas CSS muertas `.ev-preguntas` y `th.ev-col-60`; el resto de clases `ev-*` de `piel-admin.css` tienen uso (las de rol y toast se generan dinámicamente).
