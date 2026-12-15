// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Portada `/` · Explora vivo, tanda 1: barra superior de píldoras (logo, controles del mapa, accesibilidad, tema), aviso
 * inicial «Explora a pantalla completa» (en lugar del modal de Bootstrap) y coordenadas de desarrollo ocultas.
 * Vista de escritorio (1366x768, el tamaño por defecto de las pruebas de la portada).
 */

test.use({ viewport: { width: 1366, height: 768 } });

/**
 * Abre la portada y espera a que Mapplic haya creado los controles y los haya movido a la barra.
 * @param {import('@playwright/test').Page} page
 */
async function abrirPortada(page) {
    await page.goto('/explora');
    await expect(page.locator('#pv-controles-mapa .mapplic-fullscreen-button')).toBeAttached({ timeout: 20000 });
}

test('el aviso inicial aparece y «Ahora no» lo cierra (sin guardar nada)', async ({ page }) => {
    await abrirPortada(page);
    const aviso = page.locator('#myModal');
    await expect(aviso).toBeVisible();
    await expect(aviso).toHaveAttribute('role', 'region');
    await expect(aviso).toContainText('Explora a pantalla completa');
    await aviso.getByRole('button', { name: 'Ahora no' }).click();
    await expect(aviso).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('ev-pv-welcome'))).toBeNull();
    // Sin «No mostrar más», al recargar vuelve a aparecer.
    await page.reload();
    // El aviso espera a que termine la animación de carga del mapa (js/ev/cargando-mapa.js), de ahí el plazo largo.
    await expect(page.locator('#myModal')).toBeVisible({ timeout: 20000 });
});

test('«No mostrar más» persiste tras recargar', async ({ page }) => {
    await abrirPortada(page);
    const aviso = page.locator('#myModal');
    await aviso.getByLabel('No mostrar más').check();
    await aviso.getByRole('button', { name: 'Ahora no' }).click();
    await expect(aviso).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('ev-pv-welcome'))).toBe('hidden');
    await page.reload();
    await expect(page.locator('#pv-controles-mapa .mapplic-fullscreen-button')).toBeAttached({ timeout: 20000 });
    await expect(page.locator('#myModal')).toBeHidden();
});

test('Escape cierra el aviso', async ({ page }) => {
    await abrirPortada(page);
    await expect(page.locator('#myModal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#myModal')).toBeHidden();
});

test('«Tour» cierra el aviso y arranca driver.js con el recorrido completo', async ({ page }) => {
    await abrirPortada(page);
    await page.locator('#myModal').getByRole('button', { name: 'Tour' }).click();
    await expect(page.locator('#myModal')).toBeHidden();
    const popover = page.locator('.driver-popover');
    await expect(popover).toBeVisible({ timeout: 5000 });
    // Primer paso: el botón de accesibilidad de la barra (el diálogo modal no se recorre con driver.js y queda cerrado).
    await expect(popover).toContainText('Accesibilidad');
    await expect(page.locator('#contenido_menu_accesibilidad')).not.toHaveAttribute('open', '');
});

test('la portada ya no arranca sola el tutorial automático', async ({ page }) => {
    await abrirPortada(page);
    await page.waitForTimeout(4000); // el antiguo tutorial arrancaba a los 3 s
    await expect(page.locator('.driver-popover')).toHaveCount(0);
});

test('el botón de tema cambia data-theme, el icono y persiste tras recargar', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await abrirPortada(page);
    const boton = page.locator('[data-ev-theme-toggle]');
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    await boton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('ev-theme'))).toBe('dark');
    // El tema oscuro se refleja en los tokens (fondo de la barra lateral oscuro).
    const fondo = await page.locator('.mapplic-sidebar').evaluate((el) => getComputedStyle(el).backgroundColor);
    const [r, g, b] = (fondo.match(/\d+(\.\d+)?/g) || []).map(Number);
    expect(r + g + b).toBeLessThan(300);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.locator('[data-ev-theme-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('los controles del mapa viven en la barra superior con sus clases intactas y no chocan con el aviso ni con la barra lateral', async ({ page }) => {
    await abrirPortada(page);
    const grupo = page.locator('#pv-controles-mapa');
    for (const sel of ['.mapplic-zoom-buttons', '.mapplic-zoomin-button', '.mapplic-zoomout-button', '.mapplic-clear-button', '.mapplic-fullscreen-button']) {
        await expect(grupo.locator(sel)).toHaveCount(1);
    }
    // Botones de 44 px.
    for (const sel of ['.mapplic-zoomin-button', '.mapplic-clear-button', '.mapplic-fullscreen-button']) {
        const caja = await grupo.locator(sel).boundingBox();
        expect(Math.round(caja?.width ?? 0)).toBe(44);
        expect(Math.round(caja?.height ?? 0)).toBe(44);
    }
    // Sin solapes: barra (derecha) / aviso / barra lateral / menú radial.
    const cajas = await page.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
        return { acciones: r('.pv-actions'), logo: r('.pv-brand'), aviso: r('#myModal'), lateral: r('.mapplic-sidebar'), radial: r('#btn_menu_circular') };
    });
    /** @param {any} a @param {any} b */
    const solapan = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    expect(solapan(cajas.acciones, cajas.aviso)).toBe(false);
    expect(solapan(cajas.acciones, cajas.lateral)).toBe(false);
    expect(solapan(cajas.logo, cajas.lateral)).toBe(false);
    expect(solapan(cajas.aviso, cajas.radial)).toBe(false);
    // El zoom sigue funcionando desde su nueva ubicación.
    await grupo.locator('.mapplic-zoomin-button').click();
    await expect(grupo.locator('.mapplic-zoomout-button')).not.toHaveClass(/mapplic-disabled/, { timeout: 5000 });
});

test('las coordenadas de desarrollo de Mapplic están ocultas', async ({ page }) => {
    await abrirPortada(page);
    await expect(page.locator('.mapplic-coordinates')).toBeHidden();
});
