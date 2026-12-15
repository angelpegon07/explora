// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Los juegos nuevos (Parejas, Ordena la historia, Clasifica al vuelo) muestran, como los demás, el aviso de pantalla completa
 * (#dlg-fs) ANTES de las categorías, y solo después de responderlo aparecen. EvPartida.iniciar (public/juegos/js/ev-partida.js).
 * Sin API: no se llega a jugar.
 */
const JUEGOS = ['parejas', 'ordena', 'clasifica', 'descubre', 'agua', 'ruta'];

for (const slug of JUEGOS) {
    test(`${slug}: pregunta por pantalla completa antes de mostrar las categorías`, async ({ page }) => {
        await page.goto(`/juegos/juegos/${slug}/`);
        await expect(page.locator('#dlg-fs')).toBeVisible();
        await expect(page.locator('#seccion-categorias')).toBeHidden();
        await page.locator('#fs-no').click();
        await expect(page.locator('#dlg-fs')).toBeHidden();
        await expect(page.locator('#seccion-categorias')).toBeVisible();
        await expect(page.locator('#categorias-container button').first()).toBeVisible();
    });

    test(`${slug}: con «No volver a preguntar» entra directo a las categorías`, async ({ page }) => {
        await page.goto(`/juegos/juegos/${slug}/`);
        await page.locator('#fs-nomore').check();
        await page.locator('#fs-no').click();
        await expect(page.locator('#seccion-categorias')).toBeVisible();
        await page.reload();
        await expect(page.locator('#dlg-fs')).toBeHidden();
        await expect(page.locator('#seccion-categorias')).toBeVisible();
    });
}
