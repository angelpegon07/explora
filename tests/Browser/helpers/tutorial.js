// @ts-check

/**
 * ANTES esperaba a que terminara el tutorial automático de la portada (driver/tutorial.js lanzaba `drive()` a los 3 s de cargar
 * `/` y `destroy()` a los 5,5 s, y su overlay competía con foco, atributos aria-* y clics de las pruebas).
 * Portada tanda 1 (Explora vivo): ese tutorial YA NO arranca solo en `/`; el recorrido lo inicia el usuario con «Tour» del aviso
 * inicial o con «Tutorial de uso» del menú de accesibilidad. La función se conserva como NO-OP para no tocar todas las llamadas
 * existentes (y por si se reactiva el aviso automático en otra página). Si el popover de driver.js llegara a aparecer en los
 * primeros `aparecer` ms (p. ej. en un mapa temático, que sí lo conserva), sigue esperando a que se cierre.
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
