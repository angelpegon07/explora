// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Portada `/` · Explora vivo: diálogo de accesibilidad de la maqueta (partials/dialogo-accesibilidad.blade.php +
 * public/js/ev/accesibilidad-portada.js). Sustituye en la portada al panel heredado #menuAccesibilidad.
 * Comprueba: apertura desde la barra (aria-expanded), tamaño del texto (escalones y límites), modo dislexia y contraste alto
 * (atributos en <html>), persistencia en localStorage 'ev-a11y' tras recargar, «Restablecer», «Listo», Escape y «Empezar tour».
 * Vista de escritorio (1366x768).
 */

test.use({ viewport: { width: 1366, height: 768 } });
// Varias pruebas cargan la portada dos veces (recarga para comprobar la persistencia); cada carga de Mapplic tarda varios segundos
// en el servidor de desarrollo y mantiene ocupado el hilo principal, así que el límite por prueba se amplía.
test.describe.configure({ timeout: 90000 });

/**
 * Abre la portada y espera a que Mapplic haya movido sus controles a la barra (la página ya es interactiva).
 * @param {import('@playwright/test').Page} page
 */
async function abrirPortada(page) {
    await page.goto('/explora');
    await expect(page.locator('#pv-controles-mapa .mapplic-fullscreen-button')).toBeAttached({ timeout: 20000 });
}

/**
 * Abre el diálogo con el botón de la barra y devuelve su localizador.
 * @param {import('@playwright/test').Page} page
 */
async function abrirDialogo(page) {
    await page.locator('#btn_menu_accesibilidad').click();
    const dialogo = page.getByRole('dialog', { name: 'Accesibilidad' });
    await expect(dialogo).toBeVisible();
    return dialogo;
}

test('el botón de la barra abre el diálogo y «Listo» lo cierra (aria-expanded al día)', async ({ page }) => {
    await abrirPortada(page);
    const boton = page.locator('#btn_menu_accesibilidad');
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    const dialogo = await abrirDialogo(page);
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    await expect(dialogo).toContainText('Tamaño del texto');
    await expect(dialogo).toContainText('Modo dislexia');
    await expect(dialogo).toContainText('Contraste alto');
    // Sin sesión, la fila «Tu cuenta» ofrece iniciar sesión.
    await expect(dialogo.locator('#btn_iniciar_sesion')).toBeVisible();

    await dialogo.getByRole('button', { name: 'Listo' }).click();
    await expect(dialogo).toBeHidden();
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    await expect(boton).toBeFocused();
});

test('el tamaño del texto sube y baja por escalones, con límites, y persiste tras recargar', async ({ page }) => {
    await abrirPortada(page);
    const dialogo = await abrirDialogo(page);
    const salida = dialogo.locator('#pv-size-out');
    const tamanoHtml = () => page.evaluate(() => document.documentElement.style.fontSize);

    await expect(salida).toHaveText('100 %');
    await dialogo.getByRole('button', { name: 'Aumentar el texto' }).click();
    await expect(salida).toHaveText('112,5 %');
    expect(await tamanoHtml()).toBe('112.5%');
    await dialogo.getByRole('button', { name: 'Aumentar el texto' }).click();
    await dialogo.getByRole('button', { name: 'Aumentar el texto' }).click();
    await expect(salida).toHaveText('150 %');
    await expect(dialogo.getByRole('button', { name: 'Aumentar el texto' })).toBeDisabled();

    await page.reload();
    await expect(page.locator('#pv-controles-mapa .mapplic-fullscreen-button')).toBeAttached({ timeout: 20000 });
    await expect.poll(tamanoHtml, { timeout: 15000 }).toBe('150%');
    const dialogo2 = await abrirDialogo(page);
    await expect(dialogo2.locator('#pv-size-out')).toHaveText('150 %');

    // Bajar hasta el mínimo (87,5 %): cuatro escalones abajo.
    for (let i = 0; i < 4; i++) await dialogo2.getByRole('button', { name: 'Reducir el texto' }).click();
    await expect(dialogo2.locator('#pv-size-out')).toHaveText('87,5 %');
    await expect(dialogo2.getByRole('button', { name: 'Reducir el texto' })).toBeDisabled();
});

test('dislexia y contraste alto marcan <html>, persisten y «Restablecer» los quita', async ({ page }) => {
    await abrirPortada(page);
    const dialogo = await abrirDialogo(page);
    const html = page.locator('html');

    await dialogo.getByRole('checkbox', { name: 'Modo dislexia' }).check();
    await dialogo.getByRole('checkbox', { name: 'Contraste alto' }).check();
    await expect(html).toHaveAttribute('data-ev-dislexia', '1');
    await expect(html).toHaveAttribute('data-ev-contraste', '1');
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('ev-a11y') || '{}'))).toEqual({ size: 100, dys: true, con: true });

    // El script del <head> los aplica antes de pintar: tras recargar ya están, sin abrir el diálogo.
    await page.reload();
    await expect(html).toHaveAttribute('data-ev-dislexia', '1', { timeout: 15000 });
    await expect(html).toHaveAttribute('data-ev-contraste', '1');

    const dialogo2 = await abrirDialogo(page);
    await expect(dialogo2.getByRole('checkbox', { name: 'Modo dislexia' })).toBeChecked();
    await dialogo2.getByRole('button', { name: 'Restablecer' }).click();
    await expect(html).not.toHaveAttribute('data-ev-dislexia', '1');
    await expect(html).not.toHaveAttribute('data-ev-contraste', '1');
    await expect(dialogo2.getByRole('checkbox', { name: 'Contraste alto' })).not.toBeChecked();
});

test('una preferencia guardada inválida se ignora (tamaño fuera de los escalones)', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('ev-a11y', '{"size":999,"dys":"si","con":1}'); } catch (e) { /* nada */ } });
    await abrirPortada(page);
    expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe('');
    await expect(page.locator('html')).not.toHaveAttribute('data-ev-dislexia', '1');
});

test('Escape cierra el diálogo y devuelve el foco al botón', async ({ page }) => {
    await abrirPortada(page);
    const dialogo = await abrirDialogo(page);
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(page.locator('#btn_menu_accesibilidad')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#btn_menu_accesibilidad')).toBeFocused();
});

test('«Empezar tour» cierra el diálogo y arranca el recorrido por el botón de accesibilidad', async ({ page }) => {
    await abrirPortada(page);
    const dialogo = await abrirDialogo(page);
    await dialogo.getByRole('button', { name: 'Empezar tour' }).click();
    await expect(dialogo).toBeHidden();
    const popover = page.locator('.driver-popover');
    await expect(popover).toBeVisible({ timeout: 5000 });
    await expect(popover).toContainText('Accesibilidad');
});
