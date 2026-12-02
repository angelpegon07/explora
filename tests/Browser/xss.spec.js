// @ts-check
import { test, expect } from '@playwright/test';
import { iniciarSesionPorApi, vigilarDialogosNativos } from './ayudas.js';

/**
 * XSS almacenado: filas con HTML hostil sembradas directamente en la base (fixtures.php) deben mostrarse como
 * TEXTO literal, sin ejecutar `onerror` (que fijaría window.__xss).
 */

// Comprueba que el nombre del jugador del ranking se escapa: se ve el texto «<img» y no se ejecuta nada.
test('ranking muestra el HTML hostil como texto literal', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    await page.goto('/juegos/juegos/completa/');
    await page.evaluate(() => {
        // @ts-ignore función global del juego
        guardar_resultado('Ahorcado', 1, 10, 'Principiante', 'E2E-XSS');
    });
    await expect(page.locator('#ranking_container')).toContainText('<img');
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
});

// Comprueba lo mismo para el historial del perfil, cuyo nombre de juego sembrado contiene HTML.
test('historial muestra el HTML hostil como texto literal', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    await iniciarSesionPorApi(page);
    await page.goto('/perfil');
    await page.locator('#menu-perfil .nav-link', { hasText: /historial/i }).click();
    await expect(page.locator('#historial')).toContainText('E2E-<img');
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
});

// El resumen del departamento (tarjeta del mapa) se pinta con textContent: una respuesta hostil de la API se ve como texto.
test('el resumen de la tarjeta del mapa muestra el HTML hostil como texto literal', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    const hostil = '<img src=x onerror="window.__xss=1">';
    await page.route('**/api/v1/departamentos/*/resumen', (ruta) => ruta.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 14, nombre: hostil, capital: hostil, poblacion: '1', clima: '<b>x</b>', temperatura: '2', extension: '3', extracto: hostil }),
    }));
    await page.goto('/');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').trigger('click'));
    const resumen = page.locator('.mapplic-tooltip:not(.mapplic-hovertip) .ev-resumen__extracto');
    await expect(resumen).toContainText('<img', { timeout: 10000 });
    await expect(page.locator('.ev-resumen img, .ev-resumen b')).toHaveCount(0);
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
});
