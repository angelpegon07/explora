// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Portada de tarjetas `/`: dos enlaces reales, «Explora» (→ /explora, el mapa) y «Explorador» (→ /admin).
 * No comprueba el panel de administración (lo cubren sus propias pruebas), solo el destino de los enlaces.
 */

test('la portada muestra las dos tarjetas con sus textos y destinos', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Explora' })).toBeVisible();

    const explora = page.locator('#tarjeta-explora');
    const explorador = page.locator('#tarjeta-explorador');
    await expect(explora).toContainText('Mapa interactivo de Colombia');
    await expect(explorador).toContainText('Administración de contenidos');
    await expect(explora).toHaveAttribute('href', /\/explora$/);
    await expect(explorador).toHaveAttribute('href', /\/admin$/);
});

test('la tarjeta «Explora» lleva al mapa y se alcanza con el teclado', async ({ page }) => {
    await page.goto('/');
    await page.locator('#tarjeta-explora').focus();
    await expect(page.locator('#tarjeta-explora')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname === '/explora');
    await expect(page.locator('#mapplic')).toBeAttached();
});
