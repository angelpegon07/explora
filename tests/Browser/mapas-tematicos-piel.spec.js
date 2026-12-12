// @ts-check
import { test, expect } from '@playwright/test';
import { cerrarAvisoInicial } from './helpers/aviso.js';

/**
 * Mapas temáticos con la piel Explora vivo (misma barra superior, aviso, panel «Categorías» y diálogo de accesibilidad
 * que la portada). Ver DOCUMENTACION_MEJORAMIENTO/EXPLORA_VIVO_IMPLEMENTACION.md, «Mapas temáticos».
 */
const MAPAS = ['climatico', 'coordilleras', 'etnias', 'parques_naturales', 'vertientes'];

for (const mapa of MAPAS) {
    test(`/${mapa}: barra superior con los controles del mapa, buscador y panel «Categorías»`, async ({ page }) => {
        /** @type {string[]} */
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        await page.goto(`/${mapa}`);

        await expect(page.locator('body.ev-piel')).toHaveCount(1);
        // Los controles de Mapplic se mueven a la barra y el buscador a su hueco.
        await expect(page.locator('#pv-controles-mapa .mapplic-zoom-buttons')).toBeAttached({ timeout: 15000 });
        await expect(page.locator('#pv-controles-mapa .mapplic-fullscreen-button')).toBeAttached();
        await expect(page.locator('#pv-buscador .mapplic-search-input')).toBeAttached();
        await expect(page.locator('#pv-cats-toggle')).toBeVisible();
        // El modal antiguo de Bootstrap ya no existe: #myModal es el aviso no bloqueante.
        expect(await page.locator('#myModal').evaluate((el) => el.classList.contains('modal'))).toBe(false);
        expect(errores).toEqual([]);
    });
}

test('/etnias: «Empezar tour» del diálogo de accesibilidad inicia el recorrido del mapa (no el de la portada)', async ({ page }) => {
    await page.goto('/etnias');
    await cerrarAvisoInicial(page, { timeout: 20000 });
    // El recorrido automático de la primera visita puede estar activo: se cierra antes.
    await page.locator('.driver-popover-close-btn').click({ timeout: 3000 }).catch(() => {});
    const tutorial = await page.evaluate(() => /** @type {any} */ (window).EXPLORA_MAPA.tutorial);
    expect(tutorial).toBe('etnias');
    await page.locator('#btn_menu_accesibilidad').click();
    await page.locator('#pv-a11y-tour').click();
    await expect(page.locator('.driver-popover')).toBeVisible();
});

test('/climatico: el panel «Dato de interés» se abre al cerrar el aviso y se puede cerrar', async ({ page }) => {
    await page.goto('/climatico');
    const panel = page.locator('#dato_interes');
    expect(await panel.evaluate((el) => el.style.right)).not.toBe('20%');
    await cerrarAvisoInicial(page, { timeout: 20000 });
    await expect.poll(() => panel.evaluate((el) => el.style.right)).toBe('20%');
    // dispatchEvent: el recorrido automático de la primera visita (driver.js) puede cubrir el botón con su capa.
    await page.locator('.btn_cerrar_dato_interes').dispatchEvent('click');
    await expect.poll(() => panel.evaluate((el) => el.style.right)).toBe('-800px');
});

for (const mapa of ['etnias', 'climatico', 'coordilleras', 'vertientes']) {
    test(`/${mapa}: con una sola categoría no hay chip «Todas» y la categoría arranca desplegada`, async ({ page }) => {
        await page.goto(`/${mapa}`);
        await expect(page.locator('#pv-cats-toggle')).toBeVisible({ timeout: 15000 });
        await expect(page.locator('.pv-cats__todas')).toBeHidden();
        await expect(page.locator('.mapplic-list-category.mapplic-opened')).toHaveCount(1);
        await expect(page.locator('.mapplic-list-location').first()).toBeVisible();
        // Pulsar la categoría elegida no la pliega.
        await page.locator('.mapplic-list-category.mapplic-opened > a').click();
        await expect(page.locator('.mapplic-list-category.mapplic-opened')).toHaveCount(1);
    });
}

test('/parques_naturales: varias categorías conservan «Todas»; el buscador habla de lugares y no de departamentos', async ({ page }) => {
    await page.goto('/parques_naturales');
    await expect(page.locator('.pv-cats__todas')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.mapplic-list-category.mapplic-opened')).toHaveCount(0);
    await expect(page.locator('.mapplic-search-input')).toHaveAttribute('placeholder', 'Busca un lugar…');
});

for (const mapa of MAPAS) {
    test(`/${mapa}: se puede alejar hasta ver el mapa entero y «Reencuadrar» vuelve al encuadre inicial`, async ({ page }) => {
        await page.goto(`/${mapa}`);
        await expect(page.locator('#pv-controles-mapa .mapplic-zoomout-button')).toBeAttached({ timeout: 15000 });
        /** @returns {Promise<{w:number,h:number}>} Tamaño en pantalla de la imagen del mapa. */
        const tamano = () => page.evaluate(() => {
            const r = /** @type {HTMLElement} */ (document.querySelector('.mapplic-map-image') || document.querySelector('.mapplic-layer')).getBoundingClientRect();
            return { w: Math.round(r.width), h: Math.round(r.height) };
        });
        // El encuadre inicial se mide cuando el mapa termina de animarse: mapplic lo ajusta al visor con una animación de jQuery
        // (`moveTo`, 100 ms) y medir antes da un valor intermedio (p. ej. 1230 px) distinto del que devuelve «Reencuadrar» (1280 px).
        // Se comparan dos lecturas separadas por una espera real; dos lecturas seguidas pueden coincidir en pleno movimiento.
        await expect.poll(async () => {
            const antes = await tamano();
            await page.waitForTimeout(250);
            const despues = await tamano();
            return antes.w === despues.w && antes.h === despues.h;
        }).toBe(true);
        const inicial = await tamano();
        // Al inicio el mapa cubre el visor: «Alejar» está activo (antes estaba desactivado desde el principio).
        await expect(page.locator('.mapplic-zoomout-button')).not.toHaveClass(/mapplic-disabled/);
        for (let i = 0; i < 5; i++) {
            if (await page.locator('.mapplic-zoomout-button.mapplic-disabled').count()) break;
            await page.locator('.mapplic-zoomout-button').dispatchEvent('click');
            await page.waitForTimeout(500);
        }
        await expect(page.locator('.mapplic-zoomout-button')).toHaveClass(/mapplic-disabled/);
        const alejado = await tamano();
        expect(alejado.h).toBeLessThan(inicial.h);
        // El mapa entero cabe en la ventana, bajo la barra superior.
        const vista = page.viewportSize();
        expect(alejado.h).toBeLessThanOrEqual((vista?.height ?? 768) - 60);
        await page.locator('.mapplic-clear-button').dispatchEvent('click');
        await expect.poll(tamano).toEqual(inicial);
    });
}

/** Tarjeta del selector de mapas que corresponde a cada página. */
const TARJETA_ACTUAL = { '/explora': 'general', '/vertientes': 'hidrico', '/coordilleras': 'coordilleras', '/climatico': 'climatico', '/parques_naturales': 'parques_naturales', '/etnias': 'etnias' };

for (const [ruta, clave] of Object.entries(TARJETA_ACTUAL)) {
    test(`selector de mapas en ${ruta}: marca «${clave}» como el mapa actual`, async ({ page }) => {
        await page.goto(ruta);
        const modal = page.locator('#modalOpcionesAtlas');
        await page.evaluate(() => /** @type {any} */ (window).jQuery('#modalOpcionesAtlas').modal('show'));
        await expect(modal).toBeVisible();
        await expect(modal.locator('.opcion_atlas.is-actual')).toHaveCount(1);
        await expect(modal.locator(`.opcion_atlas.${clave}`)).toHaveAttribute('aria-current', 'true');
        await expect(modal.locator('.opcion_atlas__actual')).toHaveText('Estás aquí');
        await expect(modal).toHaveAttribute('aria-labelledby', 'titulo-tipo-mapa');
    });
}

test('selector de mapas: Escape lo cierra', async ({ page }) => {
    await page.goto('/etnias');
    const modal = page.locator('#modalOpcionesAtlas');
    await page.evaluate(() => /** @type {any} */ (window).jQuery('#modalOpcionesAtlas').modal('show'));
    await expect(modal).toBeVisible();
    await expect(modal).toBeFocused();   // Bootstrap le da el foco al terminar la transición de apertura (necesita tabindex="-1")
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
});

test('selector de mapas: Enter sobre una tarjeta navega a ese mapa', async ({ page }) => {
    await page.goto('/etnias');
    await page.evaluate(() => /** @type {any} */ (window).jQuery('#modalOpcionesAtlas').modal('show'));
    await expect(page.locator('#modalOpcionesAtlas')).toBeFocused();   // si no, Bootstrap roba el foco a la tarjeta al terminar la apertura
    await page.locator('#modalOpcionesAtlas .opcion_atlas.climatico').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/climatico$/);
});
