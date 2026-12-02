// @ts-check
import { test, expect } from '@playwright/test';
import { esperarFinTutorialAutomatico } from './helpers/tutorial.js';
import { cerrarAvisoInicial as cerrarAviso } from './helpers/aviso.js';

/**
 * Menú radial «girasol» de Explora vivo (partials/menu-radial, public/js/ev/radial.js y menu-acciones.js) en la portada `/`
 * y en un mapa temático. Comprueba apertura/cierre accesibles, los destinos que no son un simple enlace (Mapa, Test, Chat)
 * y que el estilo plano no descarga las ilustraciones PNG del menú anterior.
 */

/** Nombres visibles de los seis ítems, en el orden del arco. */
const ETIQUETAS = ['Mapa', 'Juegos', 'Test', 'Chat', 'Línea de tiempo', 'Viaja y explora'];

/**
 * Cierra el aviso de pantalla completa (#myModal), que se muestra solo al cargar (en la portada es un aviso de vidrio bajo la
 * barra superior; en los mapas temáticos, el modal de Bootstrap). Ver helpers/aviso.js.
 * @param {import('@playwright/test').Page} page
 */
async function cerrarAvisoInicial(page) {
    await cerrarAviso(page);
}

/**
 * Abre el menú con el FAB y espera a que declare `aria-expanded="true"`.
 * @param {import('@playwright/test').Page} page
 */
async function abrirMenu(page) {
    await page.locator('#btn_menu_circular').click();
    await expect(page.locator('#btn_menu_circular')).toHaveAttribute('aria-expanded', 'true');
}

test('menú radial en /: abre con el FAB, muestra 6 enlaces con su disco y Escape devuelve el foco', async ({ page }) => {
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await page.goto('/');
    await cerrarAvisoInicial(page);

    const fab = page.locator('#btn_menu_circular');
    await expect(fab).toHaveAttribute('aria-expanded', 'false');
    await abrirMenu(page);

    const items = page.locator('#circularMenu .ev-radial__item');
    await expect(items).toHaveCount(6);
    for (let i = 0; i < ETIQUETAS.length; i++) {
        const item = items.nth(i);
        await expect(item).toBeVisible();
        // El nombre accesible es la etiqueta visible; el disco (insertado por radial.js) lleva un svg.
        await expect(item).toHaveAccessibleName(ETIQUETAS[i]);
        await expect(item.locator('svg use')).toHaveCount(1);
    }

    await page.keyboard.press('Escape');
    await expect(fab).toHaveAttribute('aria-expanded', 'false');
    await expect(fab).toBeFocused();
    expect(errores).toEqual([]);
});

test('menú radial en /: «Mapa» abre el modal de tipo de mapa', async ({ page }) => {
    await page.goto('/');
    await cerrarAvisoInicial(page);
    await abrirMenu(page);
    await page.locator('#btn_menu_opciones_atlas').click();
    await expect(page.locator('#modalOpcionesAtlas')).toBeVisible();
    // Bootstrap abre el modal y el menú queda cerrado.
    await expect(page.locator('#btn_menu_circular')).toHaveAttribute('aria-expanded', 'false');
});

test('menú radial en /: «Test» reacciona igual que verTest() (sin departamento avisa con SweetAlert)', async ({ page }) => {
    await page.goto('/');
    await cerrarAvisoInicial(page);
    await abrirMenu(page);
    await page.locator('#btn_menu_test').click();
    // Sin departamento elegido, verTest() abre el aviso «Debe seleccionar un departamento…» (ver sesion-ficha-quiz.spec.js).
    await expect(page.locator('.swal2-popup')).toContainText('Debe seleccionar un departamento');
    await expect(page.locator('#btn_menu_circular')).toHaveAttribute('aria-expanded', 'false');
});

test('menú radial en /: «Chat» muestra #chat sin errores de JS', async ({ page }) => {
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await page.goto('/');
    await cerrarAvisoInicial(page);
    await abrirMenu(page);
    await page.locator('#btn_menu_chat').click();
    await expect(page.locator('#chat')).toBeVisible();
    // chat.js alterna la clase `active` de #circularMenu: debe existir (si no, lanzaría un error) y no afectar al menú.
    await expect(page.locator('#circularMenu')).toHaveClass(/active/);
    await expect(page.locator('#btn_menu_circular')).toHaveAttribute('aria-expanded', 'false');
    expect(errores).toEqual([]);
});

test('menú radial en /: no descarga las PNG de ilustraciones del menú anterior', async ({ page }) => {
    /** @type {string[]} */
    const descargadas = [];
    page.on('request', (r) => {
        if (/\/img\/(general|juegos|test|chat|linea|maquina)\.png(\?|$)/.test(new URL(r.url()).pathname + new URL(r.url()).search)) descargadas.push(r.url());
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await cerrarAvisoInicial(page);
    await abrirMenu(page);
    await expect(page.locator('#circularMenu .ev-radial__item').first()).toBeVisible();
    expect(descargadas).toEqual([]);
});

test('menú radial en un mapa temático (/climatico): abre y cierra', async ({ page }) => {
    test.setTimeout(60000);
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await page.goto('/climatico');
    await cerrarAvisoInicial(page);
    // «Seguir en modo normal» desliza el panel «Dato de interés», que podría tapar el menú: se cierra (como en mapas.spec.js).
    if (await page.locator('#dato_interes').count()) {
        await page.locator('.btn_cerrar_dato_interes').dispatchEvent('click');
    }
    await abrirMenu(page);
    await expect(page.locator('#circularMenu .ev-radial__item')).toHaveCount(6);
    await page.locator('#btn_menu_circular').click();
    await expect(page.locator('#btn_menu_circular')).toHaveAttribute('aria-expanded', 'false');
    expect(errores).toEqual([]);
});

test('recorrido guiado: abre el menú radial en los pasos de sus ítems y lo cierra al terminar', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/');
    await cerrarAvisoInicial(page);
    // El tutorial automático de la carga (driver.js) arranca a los 3 s y se destruye a los 5,5 s; comparte estado global con el
    // recorrido manual, así que se espera a que termine antes de lanzar `iniciarTour`.
    await esperarFinTutorialAutomatico(page);
    await page.evaluate(() => /** @type {any} */ (window).iniciarTour('inicio'));

    const popover = page.locator('.driver-popover');
    const fab = page.locator('#btn_menu_circular');
    await expect(popover).toBeVisible();
    // Avanza hasta el paso del ítem «Mapa» (#btn_menu_opciones_atlas).
    for (let i = 0; i < 20; i++) {
        if (await page.locator('#btn_menu_opciones_atlas.driver-active-element').count()) break;
        await popover.locator('.driver-popover-next-btn').click();
    }
    await expect(page.locator('#btn_menu_opciones_atlas.driver-active-element')).toHaveCount(1);
    await expect(page.locator('#btn_menu_opciones_atlas')).toBeVisible();
    await expect(fab).toHaveAttribute('aria-expanded', 'true');

    // Cierra el recorrido con la «×» del popover: el menú se cierra.
    await popover.locator('.driver-popover-close-btn').click();
    await expect(popover).toHaveCount(0);
    await expect(fab).toHaveAttribute('aria-expanded', 'false');
});
