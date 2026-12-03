// @ts-check
import { expect } from '@playwright/test';

/**
 * Cierra el aviso inicial de pantalla completa, sea cual sea su forma, y comprueba que quedó oculto.
 *
 * - Portada `/` (Explora vivo, tanda 1): #myModal es un AVISO no bloqueante (partials/aviso-pantalla-completa); se cierra con
 *   «Ahora no» (#pv-w-later).
 * - Mapas temáticos: desde 2026-12-03 también llevan el aviso de la portada. Se conserva la rama del modal de Bootstrap
 *   («Seguir en modo normal», [data-dismiss="modal"]) por si otra página lo reutiliza.
 *
 * Mantiene la intención de las pruebas que antes cerraban el modal a mano: dejar el mapa libre antes de interactuar.
 * @param {import('@playwright/test').Page} page
 * @param {{timeout?: number}} [opciones] Tiempo máximo (ms) de espera a que aparezca el aviso.
 */
export async function cerrarAvisoInicial(page, { timeout = 10000 } = {}) {
    const aviso = page.locator('#myModal');
    await expect(aviso).toBeVisible({ timeout });
    const esModal = await aviso.evaluate((el) => el.classList.contains('modal'));
    await (esModal ? aviso.locator('[data-dismiss="modal"]') : aviso.locator('#pv-w-later')).click();
    await expect(aviso).toBeHidden();
}
