# Mapas temáticos con piel Explora vivo — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans. Pasos con `- [ ]`.

**Goal:** Que `/etnias`, `/climatico`, `/coordilleras`, `/parques_naturales` y `/vertientes` se vean como la portada Explora vivo (escritorio, 1366×768, claro y oscuro).

**Architecture:** Reutilizar `piel-mapplic.css` (acotada a `.ev-piel`) añadiendo `class="ev-piel"` al `<body>` de `mapas/tematico.blade.php`, con las hojas de la portada. Adaptar `mapas/estilos.blade.php` para que su CSS inline no venza a la piel. Sin cambiar ids ni JS de Mapplic.

**Tech Stack:** Laravel Blade, CSS (tokens `--ev-*`), Mapplic (`mapplic_generico.js`), PHPUnit, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-mapas-tematicos-piel-design.md`

## Global Constraints
- Solo CSS y Blade: no renombrar ni quitar clases/ids de Mapplic; `tutorial.js` y las pruebas ven el mismo DOM.
- Todas las reglas nuevas cuelgan de `.ev-piel`; no cargar `base.css`/`components.css` (chocan con Bootstrap).
- La piel se carga con `@push('estilos')` (al final del `<head>`), como en `inicio.blade.php`.
- No tocar la portada ni `config/mapas.php` (salvo que una tarea lo justifique).

## Review Focus
- Climático: el panel `#dato_interes` (derecha, `right:-600px`) sigue abriendo/cerrando y legible en oscuro.
- Etnias/parques: el tooltip con descripción en Comic Sans/imagen sigue sin desbordar.
- Vertientes: sin `.mapplic-active` ni niveles; no queda un hueco por `ocultar_niveles`.
- Anchos: barra lateral + mapa suman 100 % (30/70) tras el margen de la piel.
- `mapplic_generico.js` podría no emitir alguna clase que la piel estiliza: revisar controles (zoom, pantalla completa).

---

### Task 1: Activar la piel en la vista temática

**Files:**
- Modify: `resources/views/mapas/tematico.blade.php`
- Test: `tests/Feature/MapasTematicosTest.php`

**Interfaces:** Produces: `<body class="ev-piel">` y enlaces a `css/ev/fuentes.css`, `piel-mapplic.css`, `piel-ficha.css`, `carga-mapa`-no (no aplica) en los 5 mapas.

- [ ] **Step 1: test** `test_los_mapas_llevan_la_piel_explora_vivo` (dataProvider `mapas`): `assertMatchesRegularExpression('/<body[^>]*class="ev-piel"/')` y `assertStringContainsString(asset('css/ev/piel-mapplic.css'))`, idem `fuentes.css`.
- [ ] **Step 2:** `php artisan test --filter=MapasTematicosTest` → falla.
- [ ] **Step 3:** En `tematico.blade.php` añadir `@section('atributos_body') class="ev-piel" style="overflow: hidden; max-height: 100vh;"@endsection` y en `@push('estilos')`, ANTES del include de `mapas.estilos`... no: DESPUÉS (la piel debe ir al final) los `<link>` de `fuentes.css`, `piel-mapplic.css`, `piel-ficha.css` y los dos `<script>` de tema/accesibilidad sin parpadeo copiados de `inicio.blade.php`.
- [ ] **Step 4:** test en verde.
- [ ] **Step 5:** commit `feat(mapas): activar piel Explora vivo en mapas temáticos`.

### Task 2: Que el CSS inline no pise la piel

**Files:** Modify `resources/views/mapas/estilos.blade.php`; Test: `tests/Feature/MapasTematicosTest.php`.

**Interfaces:** Consumes: `$css['paneles'|'paneles_ajuste'|'tooltip_ancho']`, `$datoInteres`.

- [ ] **Step 1: test** que el `<style>` ya no fija `background-color: #f8f8f8` en `.mapplic-container`/`.mapplic-sidebar` ni `border-radius: 2px` en `.mapplic-tooltip` (los valores de la piel mandan), conservando `width` y `max-width` configurables.
- [ ] **Step 2:** ejecutar → falla.
- [ ] **Step 3:** quitar de `estilos.blade.php` fondo, radios y sombra del contenedor, barra y tooltip (los pone la piel); conservar anchos, `max-width` y trazo. Restilar `.dato_interes` con tokens `--ev-surface`/`--ev-text`, `--ev-radius-lg`, y el botón cerrar a 44 px.
- [ ] **Step 4:** test en verde + `php artisan test --filter=MapasTematicos`.
- [ ] **Step 5:** commit.

### Task 3: Ajustes visuales por mapa (iterativo en navegador)

**Files:** Modify `public/css/ev/piel-mapplic.css` (sección nueva «Mapas temáticos», todo bajo `.ev-piel`), `docs`.

- [ ] **Step 1:** `preview_start` del servidor de `.claude/launch.json`, abrir cada mapa a 1366×768, claro y oscuro; capturar y comparar con la portada.
- [ ] **Step 2:** corregir lo que se vea distinto (controles, tooltip, carrusel, `#dato_interes`, sin niveles en vertientes) con reglas `.ev-piel` mínimas; sin `!important` salvo vencer inline (con comentario).
- [ ] **Step 3:** repetir Step 1 hasta que los cinco cuadren; leer `read_console_messages` sin errores.
- [ ] **Step 4:** commit.

### Task 4: Pruebas y documentación

**Files:** `tests/Browser/mapas.spec.js` (si sus selectores cambian), `DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md`, `REGISTRO_CAMBIOS.md`.

- [ ] **Step 1:** `php artisan test` y `npx playwright test tests/Browser/mapas.spec.js tests/Browser/menu-radial.spec.js` → todo verde (o fallos explicados).
- [ ] **Step 2:** documentar la fase «Mapas temáticos» (archivos, decisiones, pendientes) y actualizar el comentario de `piel-mapplic.css` («los mapas temáticos no la llevan»).
- [ ] **Step 3:** commit.
