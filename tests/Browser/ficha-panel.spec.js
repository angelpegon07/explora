// @ts-check
import { test, expect } from '@playwright/test';
import { esperarFinTutorialAutomatico } from './helpers/tutorial.js';
import { cerrarAvisoInicial } from './helpers/aviso.js';

/**
 * Ficha del departamento (#modal_sitios) como PANEL LATERAL IZQUIERDO NO MODAL (Explora vivo, 2026-12-02).
 *
 * Contrato que se vigila (ver piel-ficha.css §1.1 y verMas.js):
 *  - modo normal: panel a la izquierda (sitio del panel «Categorías», que se oculta mientras está abierta y vuelve al
 *    cerrarla), sin `.modal-backdrop`; el botón «+» del menú radial (abajo a la derecha) no se mueve ni se cubre; el mapa sigue navegable (rueda y arrastre no la cierran) y un CLIC en él (fondo, departamento o pin) la cierra para devolver «Categorías»;
 *  - modo ampliado (`#ev_ficha_ampliar` -> clase `ev-ficha--ampliada`): casi pantalla completa con velo que SÍ bloquea
 *    el mapa; un clic en el velo la reduce sin cerrarla;
 *  - barra horizontal de secciones: 15 pestañas, flechas, teclado y texto completo;
 *  - «Ver mas» de un personaje célebre abre «Personajes célebres» (bug de PESTANA_POR_CATEGORIA corregido);
 *  - Escape cierra; a 375 px el panel cabe en pantalla y no desborda por dentro.
 * La ficha real del departamento 2 pesa ~10 MB: cada prueba amplía su tiempo máximo.
 */

/**
 * Carga la portada y abre la ficha del departamento 2 con el mismo mecanismo que «Ver ficha» (verMas).
 * @param {import('@playwright/test').Page} page
 * @param {{categoria?: string, lugar?: string}} [destino] Lugar de origen (categoría de Mapplic y título).
 */
async function abrirFicha(page, destino = {}) {
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    try {
        await cerrarAvisoInicial(page, { timeout: 4000 });
    } catch { /* el aviso no apareció */ }
    await esperarFinTutorialAutomatico(page);
    await page.waitForTimeout(3000);   // deja terminar la carga del mapa
    await page.evaluate((d) => {
        const a = document.createElement('a');
        a.setAttribute('id-departamento', '2');
        if (d.categoria) a.setAttribute('data-categoria', d.categoria);
        if (d.lugar) a.setAttribute('data-lugar', d.lugar);
        document.body.appendChild(a);
        // @ts-ignore función global de la página
        verMas(a);
    }, destino);
    await expect(page.locator('#modal_sitios')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('#nombreDepartamento')).toContainText('Antioquia');
    // El aviso «Consultando información» se cierra con una animación: hasta que sale del DOM sigue tapando la pantalla.
    await expect(page.locator('.swal2-container')).toHaveCount(0, { timeout: 15000 });
}

/** @param {import('@playwright/test').Page} page */
const cajaFab = (page) => page.locator('#btn_menu_circular').boundingBox();

test('ficha: abre como panel a la izquierda, sin velo, oculta Categorías (y la restaura al cerrar) y el «+» del menú radial ni se mueve ni se tapa', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/explora');
    await expect(page.locator('#btn_menu_circular')).toBeVisible();
    const antes = await cajaFab(page);
    await expect(page.locator('.mapplic-sidebar')).toBeVisible();

    await abrirFicha(page);
    await expect(page.locator('.modal-backdrop')).toHaveCount(0);

    const dialogo = await page.locator('#modal_sitios .modal-dialog').boundingBox();
    expect(dialogo).not.toBeNull();
    const d = /** @type {{x:number,y:number,width:number,height:number}} */ (dialogo);
    expect(d.x).toBeGreaterThanOrEqual(15);                    // pegado a la izquierda (16 px de margen)
    expect(d.x).toBeLessThanOrEqual(17);
    expect(d.width).toBeLessThanOrEqual(421);
    expect(d.y).toBeGreaterThanOrEqual(56);                    // bajo la barra superior
    expect(d.y + d.height).toBeGreaterThan(720 - 40);          // llega casi al borde inferior (16 px)
    // «Categorías» queda oculta mientras la ficha está abierta.
    await expect(page.locator('.mapplic-sidebar')).toBeHidden();

    // El «+» sigue en la misma caja, visible y NO tapado (el elemento en su centro es el propio botón).
    const despues = await cajaFab(page);
    expect(despues).toEqual(antes);
    const tapado = await page.evaluate(() => {
        const b = document.querySelector('#btn_menu_circular');
        const r = /** @type {Element} */ (b).getBoundingClientRect();
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!e && (e === b || /** @type {Element} */ (b).contains(e));
    });
    expect(tapado).toBe(true);

    // Al cerrar la ficha «Categorías» vuelve y el «+» sigue en su sitio.
    await page.locator('#modal_sitios .cerrar_modal').click();
    await expect(page.locator('#modal_sitios')).toBeHidden();
    await expect(page.locator('.mapplic-sidebar')).toBeVisible();
    expect(await cajaFab(page)).toEqual(antes);
});

test('ficha: la rueda y el arrastre del mapa NO cierran la ficha; un clic en el mapa SÍ la cierra y devuelve Categorías', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await abrirFicha(page);

    const imagen = page.locator('.mapplic-layer:visible .mapplic-map-image').first();
    const antes = await imagen.boundingBox();
    // Punto del mapa FUERA del panel (el panel ocupa x = 16..436).
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(1200);
    const despues = await imagen.boundingBox();
    expect(antes && despues && Math.abs(despues.width - antes.width) > 1).toBe(true);
    await expect(page.locator('#modal_sitios .modal-dialog')).toBeVisible();

    // Arrastre (pan): el mapa se mueve y la ficha sigue abierta.
    await page.mouse.move(700, 400);
    await page.mouse.down();
    await page.mouse.move(760, 440, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    await expect(page.locator('#modal_sitios .modal-dialog')).toBeVisible();
    await expect(page.locator('.mapplic-sidebar')).toBeHidden();

    // Clic en el fondo del mapa: cierra la ficha y reaparece «Categorías».
    await page.mouse.click(900, 650);
    await expect(page.locator('#modal_sitios')).toBeHidden();
    await expect(page.locator('.mapplic-sidebar')).toBeVisible();
});

test('ficha: un clic en un departamento del mapa cierra la ficha y abre SU tarjeta', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await abrirFicha(page);
    // El departamento se pulsa con el ratón sobre su silueta (fuera del panel izquierdo).
    const centro = await page.evaluate(() => {
        const trozos = Array.from(document.querySelectorAll('#landmarks-departments path'));
        const ok = trozos.map((p) => ({ id: p.id, r: p.getBoundingClientRect() }))
            .filter((t) => t.r.width > 30 && t.r.height > 30 && t.r.left > 470 && t.r.right < 1100 && t.r.top > 90 && t.r.bottom < 640);
        const t = ok[0];
        return t ? { x: t.r.left + t.r.width / 2, y: t.r.top + t.r.height / 2 } : null;
    });
    expect(centro).not.toBeNull();
    const c = /** @type {{x:number,y:number}} */ (centro);
    await page.mouse.click(c.x, c.y);
    await expect(page.locator('#modal_sitios')).toBeHidden();
    await expect(page.locator('.mapplic-sidebar')).toBeVisible();
    await expect(page.locator('.mapplic-tooltip:not(.mapplic-hovertip)')).toBeVisible({ timeout: 15000 });
});

test('ficha: ampliar bloquea el mapa con un velo; un clic en el velo reduce sin cerrar', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await abrirFicha(page);

    const boton = page.locator('#ev_ficha_ampliar');
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    await boton.click();
    await expect(page.locator('#modal_sitios')).toHaveClass(/ev-ficha--ampliada/);
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await expect(boton).toHaveAttribute('aria-label', 'Reducir ficha');

    // Un punto fuera del diálogo (esquina superior izquierda) lo recibe el velo, no el mapa.
    const idEnPunto = await page.evaluate(() => document.elementFromPoint(10, 300)?.id);
    expect(idEnPunto).toBe('modal_sitios');

    await page.mouse.click(10, 300);
    await expect(page.locator('#modal_sitios')).not.toHaveClass(/ev-ficha--ampliada/);
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#modal_sitios')).toHaveClass(/show/);   // reducida, NO cerrada

    // Cerrar y reabrir vuelve siempre al modo normal.
    await boton.click();
    await page.locator('#modal_sitios .cerrar_modal').click();
    await expect(page.locator('#modal_sitios')).toBeHidden();
    await page.evaluate(() => {
        // @ts-ignore jQuery de la página
        window.jQuery('#modal_sitios').modal('show');
    });
    await expect(page.locator('#modal_sitios .modal-dialog')).toBeVisible();
});

test('ficha: barra de secciones (15 pestañas, flechas, teclado y texto completo)', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await abrirFicha(page);

    const pestanas = page.locator('.bhoechie-tab-menu .list-group > a[role="tab"]');
    await expect(pestanas).toHaveCount(15);
    await expect(page.locator('.bhoechie-tab-content[role="tabpanel"]')).toHaveCount(15);
    await expect(page.locator('.bhoechie-tab-content.active')).toHaveCount(1);

    // Texto completo: ninguna píldora trunca su contenido y todas son de una línea (alto < 56 px).
    const recortadas = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.bhoechie-tab-menu .list-group > a')).filter((a) =>
            a.scrollWidth > a.clientWidth + 1 || a.getBoundingClientRect().height >= 56).length);
    expect(recortadas).toBe(0);

    const lista = page.locator('.bhoechie-tab-menu .list-group');
    const izq = page.locator('#ev_ficha_flecha_izq');
    const der = page.locator('#ev_ficha_flecha_der');
    await expect(izq).toBeDisabled();            // al inicio no hay nada a la izquierda
    await expect(der).toBeEnabled();
    const inicio = await lista.evaluate((e) => e.scrollLeft);
    await der.click();
    await expect.poll(() => lista.evaluate((e) => e.scrollLeft)).toBeGreaterThan(inicio);
    await expect(izq).toBeEnabled();

    // Teclado: ArrowRight pasa a la pestaña siguiente y muestra SU panel; el roving tabindex y aria-selected siguen.
    await pestanas.first().click();
    await pestanas.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(pestanas.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(pestanas.nth(1)).toHaveAttribute('tabindex', '0');
    await expect(pestanas.first()).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('.bhoechie-tab-content').nth(1)).toHaveClass(/active/);
    await expect(page.locator('.bhoechie-tab-content').nth(1)).toBeVisible();
    await page.keyboard.press('End');
    await expect(pestanas.nth(14)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.bhoechie-tab-content').nth(14)).toHaveClass(/active/);

    // La pestaña activa queda dentro del área visible de la lista (tras el desplazamiento suave).
    await page.waitForTimeout(900);
    const dentro = await page.evaluate(() => {
        const l = /** @type {Element} */ (document.querySelector('.bhoechie-tab-menu .list-group')).getBoundingClientRect();
        const a = /** @type {Element} */ (document.querySelector('.bhoechie-tab-menu .list-group > a.active')).getBoundingClientRect();
        return a.left >= l.left - 1 && a.right <= l.right + 1;
    });
    expect(dentro).toBe(true);
    await expect(der).toBeDisabled();            // en el extremo final
});

test('ficha: la barra de secciones se desplaza con la rueda y con el arrastre del ratón sin cambiar de pestaña; el clic normal sí la cambia', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await abrirFicha(page);
    const lista = page.locator('.bhoechie-tab-menu .list-group');
    const pestanas = page.locator('.bhoechie-tab-menu .list-group > a[role="tab"]');
    const scroll = () => lista.evaluate((e) => e.scrollLeft);
    const caja = /** @type {{x:number,y:number,width:number,height:number}} */ (await lista.boundingBox());
    const cx = caja.x + caja.width / 2;
    const cy = caja.y + caja.height / 2;

    // Rueda vertical sobre la barra -> desplazamiento horizontal (y el zoom del mapa no cambia).
    const imagen = page.locator('.mapplic-layer:visible .mapplic-map-image').first();
    const anchoMapa = (await imagen.boundingBox())?.width;
    expect(await scroll()).toBe(0);
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, 200);
    await expect.poll(scroll).toBeGreaterThan(50);
    expect((await imagen.boundingBox())?.width).toBe(anchoMapa);
    // Los degradados y las flechas siguen el scroll.
    await expect(page.locator('#ev_ficha_flecha_izq')).toBeEnabled();
    await expect(page.locator('.bhoechie-tab-menu')).toHaveClass(/ev-mas-izq/);
    await page.mouse.wheel(0, -2000);
    await expect.poll(scroll).toBe(0);
    await expect(page.locator('#ev_ficha_flecha_izq')).toBeDisabled();

    // Arrastre con el ratón: mueve la barra y NO activa la pestaña sobre la que se suelta.
    const activaAntes = await page.locator('.bhoechie-tab-menu .list-group > a.active').innerText();
    await page.mouse.move(cx + 150, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 100, cy, { steps: 10 });
    await page.mouse.up();
    expect(await scroll()).toBeGreaterThan(100);
    await expect(page.locator('.bhoechie-tab-menu .list-group > a.active')).toHaveText(activaAntes);

    // Clic normal (sin movimiento): sigue cambiando de pestaña.
    await pestanas.nth(3).scrollIntoViewIfNeeded();
    await pestanas.nth(3).click();
    await expect(pestanas.nth(3)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.bhoechie-tab-content').nth(3)).toHaveClass(/active/);
});

test('ficha: «Ver mas» de un personaje célebre abre la pestaña «Personajes célebres»', async ({ page }) => {
    test.setTimeout(180000);
    await abrirFicha(page, { categoria: 'personajes_celebres', lugar: 'inexistente' });
    await expect(page.locator('.bhoechie-tab-menu .list-group > a.active')).toContainText('Personajes célebres');
    await expect(page.locator('#modal_sitios .bhoechie-tab-content.active h4')).toContainText('Personajes célebres');
});

test('ficha: Escape cierra la ficha', async ({ page }) => {
    test.setTimeout(180000);
    await abrirFicha(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal_sitios')).toBeHidden();
});

test('ficha a 375 px: el panel cabe en la pantalla y no desborda por dentro', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 375, height: 700 });
    await abrirFicha(page);
    const medidas = await page.evaluate(() => {
        const r = /** @type {Element} */ (document.querySelector('#modal_sitios .modal-dialog')).getBoundingClientRect();
        const c = /** @type {Element} */ (document.querySelector('#modal_sitios .modal-content'));
        // (El scroll horizontal de la PÁGINA no se mide: la portada ya mide más que la ventana de forma intencionada,
        // porque el mapa desborda con `overflow:hidden` en <body>; importa que el panel no desborde por dentro.)
        return { izq: r.left, der: r.right, desborde: c.scrollWidth - c.clientWidth };
    });
    expect(medidas.izq).toBeGreaterThanOrEqual(0);
    expect(medidas.der).toBeLessThanOrEqual(375);
    expect(medidas.desborde).toBeLessThanOrEqual(1);
    // Las pestañas siguen siendo de una línea y táctiles (>= 40 px de alto).
    const alto = await page.locator('.bhoechie-tab-menu .list-group > a').first().evaluate((e) => e.getBoundingClientRect().height);
    expect(alto).toBeGreaterThanOrEqual(40);
});

test('ficha: al abrirla se cierra la tarjeta del mapa y, con la ficha abierta, otro departamento abre SU tarjeta y «Ver ficha» recarga la ficha', async ({ page }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    try {
        await cerrarAvisoInicial(page, { timeout: 4000 });
    } catch { /* el aviso no apareció */ }
    await page.waitForTimeout(6000);
    const TARJETA = '.mapplic-tooltip:not(.mapplic-hovertip)';
    const eligir = (/** @type {string} */ id) =>
        page.evaluate((i) => /** @type {any} */ (window).jQuery(`.mapplic-list-location[link-id="${i}"] a`).trigger('click'), id);

    // 1) Tarjeta de Antioquia -> «Ver ficha» -> la ficha se abre y la tarjeta se cierra (sin tocar el resto del mapa).
    await eligir('antioquia');
    const ficha = page.locator(`${TARJETA} .ev-resumen:not(.ev-resumen--cargando) .ev-resumen__ficha`);
    await expect(ficha).toBeVisible({ timeout: 15000 });
    await ficha.click();
    await expect(page.locator('#modal_sitios .modal-dialog')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('#nombreDepartamento')).toContainText('Antioquia');
    await expect(page.locator(TARJETA)).toBeHidden({ timeout: 5000 });
    await expect(page.locator('#modal_sitios')).toHaveAttribute('data-departamento', '2');
    await expect(page.locator('#departamento_seleccionado')).toHaveValue('2');

    // 2) Con la ficha abierta, elegir otro departamento abre SU tarjeta y la ficha sigue abierta.
    await eligir('cundinamarca');
    await expect(page.locator(TARJETA)).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#modal_sitios .modal-dialog')).toBeVisible();
    const idNuevo = await page.locator('#departamento_seleccionado').inputValue();
    expect(idNuevo).not.toBe('2');

    // 3) Su «Ver ficha» recarga la ficha con el nuevo departamento y vuelve a cerrar la tarjeta.
    const ficha2 = page.locator(`${TARJETA} .ev-resumen:not(.ev-resumen--cargando) .ev-resumen__ficha`);
    await expect(ficha2).toBeVisible({ timeout: 15000 });
    await ficha2.click({ timeout: 10000 });   // la tarjeta debe poder pulsarse aunque haya un panel abierto a la izquierda
    await expect(page.locator('#nombreDepartamento')).toContainText('Cundinamarca', { timeout: 120000 });
    await expect(page.locator('#modal_sitios')).toHaveAttribute('data-departamento', idNuevo);
    await expect(page.locator(TARJETA)).toBeHidden({ timeout: 5000 });
    await expect(page.locator('#modal_sitios .modal-dialog')).toBeVisible();
});
