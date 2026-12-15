// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Portada `/`: dos enlaces reales, «Explora» (→ /explora, el mapa) y «Administrador» (→ /admin), en sus cinco escenas.
 * No comprueba el panel de administración (lo cubren sus propias pruebas), solo el destino de los enlaces.
 */

for (const escena of ['minimalista', 'isla', 'desierto', 'llanos', 'amazonia']) {
    test(`${escena}: muestra las dos opciones con sus textos y destinos`, async ({ page }) => {
        await page.goto(`/?escena=${escena}`);
        await expect(page.getByRole('heading', { level: 1, name: 'Explora' })).toBeVisible();

        const explora = page.locator('#tarjeta-explora');
        const explorador = page.locator('#tarjeta-explorador');
        await expect(explora).toContainText('Descubre Colombia');
        await expect(explorador).toContainText('Gestiona contenidos');
        await expect(explora).toHaveAttribute('href', /\/explora$/);
        await expect(explorador).toHaveAttribute('href', /\/admin$/);
    });

    test(`${escena}: «Explora» lleva al mapa y se alcanza con el teclado`, async ({ page }) => {
        await page.goto(`/?escena=${escena}`);
        await page.locator('#tarjeta-explora').focus();
        await expect(page.locator('#tarjeta-explora')).toBeFocused();
        await page.keyboard.press('Enter');
        await page.waitForURL((url) => url.pathname === '/explora');
        await expect(page.locator('#mapplic')).toBeAttached();
    });
}
