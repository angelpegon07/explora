// @ts-check

/**
 * ANTES esperaba a que terminara el tutorial automático (driver/tutorial.js lanzaba `drive()` a los 3 s y `destroy()` a los 5,5 s).
 * Ese aviso ya no arranca solo, ni en la portada ni en los mapas temáticos. La función se conserva como NO-OP para no tocar
 * todas las llamadas. Si un popover de driver.js apareciera en los primeros `aparecer` ms, sigue esperando a que se cierre.
 * @param {import('@playwright/test').Page} page
 * @param {{aparecer?: number, cerrar?: number}} [opciones] Tiempos máximos (ms) de espera a que aparezca y a que se cierre.
 */
export async function esperarFinTutorialAutomatico(page, { aparecer = 500, cerrar = 5000 } = {}) {
    const popover = page.locator('.driver-popover');
    try {
        await popover.waitFor({ state: 'attached', timeout: aparecer });
    } catch {
        return; // nunca apareció (caso normal en la portada)
    }
    await popover.waitFor({ state: 'detached', timeout: cerrar });
}
