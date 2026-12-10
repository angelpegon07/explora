// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Portada `/` · animación «Construyendo el mapa» (partials/cargando-mapa, css/ev/carga-mapa.css, js/ev/cargando-mapa.js).
 * El mapa real se retiene con `page.route` (la ilustración colombia.svg) para poder ver el cargador. Escritorio 1366x768.
 */

test.use({ viewport: { width: 1366, height: 768 } });

/**
 * Retiene la respuesta de `maps/colombia.svg` (el mapa de Colombia que Mapplic carga en el nivel inicial) hasta que la prueba
 * llame a la función devuelta. Así el cargador se mantiene visible el tiempo que haga falta, sin depender de la velocidad
 * del servidor de pruebas.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<() => void>} función que libera el SVG retenido
 */
async function retenerMapa(page) {
    /** @type {() => void} */
    let liberar = () => {};
    const puerta = new Promise((resolver) => { liberar = () => resolver(undefined); });
    await page.route('**/maps/colombia.svg', async (ruta) => {
        await puerta;
        await ruta.continue();
    });
    return liberar;
}

test('con el mapa retrasado el cargador es accesible y visible; al cargar desaparece y el mapa y el aviso aparecen', async ({ page }) => {
    const liberar = await retenerMapa(page);
    await page.goto('/explora', { waitUntil: 'commit' });

    const carga = page.locator('#ev-carga-mapa');
    await expect(carga).toBeVisible();
    await expect(carga).toHaveAttribute('role', 'status');
    await expect(carga).toHaveAttribute('aria-live', 'polite');
    await expect(carga).toContainText('Cargando el mapa');
    await expect(carga).toContainText('Construyendo el mapa');
    await expect(page.locator('#mapplic')).toHaveAttribute('aria-busy', 'true');
    // El cargador no es enfocable ni contiene nada enfocable.
    expect(await carga.evaluate((el) => el.querySelectorAll('a, button, input, [tabindex]').length)).toBe(0);
    // El panel «Categorías» y la barra superior van por ENCIMA del cargador (siguen usables).
    await expect(page.locator('.pv-top')).toBeVisible();
    const z = await page.evaluate(() => {
        const zi = (s) => parseInt(getComputedStyle(document.querySelector(s)).zIndex, 10);
        return { carga: zi('#ev-carga-mapa'), barra: zi('.pv-top'), panel: zi('.mapplic-sidebar') };
    });
    expect(z.carga).toBeLessThan(z.panel);
    expect(z.panel).toBeLessThan(z.barra);
    // El aviso inicial espera a que el mapa esté listo.
    await expect(page.locator('#myModal')).toBeHidden();

    liberar();
    // Al llegar el mapa: el cargador se oculta (sale del árbol de accesibilidad) y quedan mapa y aviso.
    await expect(carga).toBeHidden({ timeout: 20000 });
    await expect(carga).toHaveAttribute('hidden', '');
    await expect(page.locator('#mapplic')).not.toHaveAttribute('aria-busy', /.*/);
    await expect(page.locator('#mapplic .mapplic-layer:visible svg').first()).toBeVisible();
    await expect(page.locator('#myModal')).toBeVisible();
});

test('mapa rápido: el cargador no se cierra antes de 600 ms (sin parpadeo) y luego se desvanece y se oculta', async ({ page }) => {
    // Reloj falso en pausa: el tiempo solo avanza con `runFor`, de modo que el mínimo de 600 ms se comprueba sin carreras.
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.goto('/explora', { waitUntil: 'commit' });
    const carga = page.locator('#ev-carga-mapa');
    await expect(carga).toBeVisible();
    await page.waitForFunction(() => document.readyState === 'complete'); // el script de la portada ya se ejecutó

    // «Mapa listo» llega de inmediato (carga muy rápida).
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('explora:mapa-listo')));
    await page.clock.runFor(500);
    await expect(carga).not.toHaveClass(/is-out/);   // aún dentro del mínimo de 600 ms
    await expect(page.locator('#mapplic')).toHaveAttribute('aria-busy', 'true');
    await page.clock.runFor(200);
    await expect(carga).toHaveClass(/is-out/);       // empieza la salida (desvanecido)
    await page.clock.runFor(600);
    await expect(carga).toBeHidden();
    await expect(page.locator('#mapplic')).not.toHaveAttribute('aria-busy', /.*/);
});

test('con movimiento reducido el cargador no tiene animaciones activas (contorno y texto estáticos)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const liberar = await retenerMapa(page);
    await page.goto('/explora', { waitUntil: 'commit' });

    const carga = page.locator('#ev-carga-mapa');
    await expect(carga).toBeVisible();
    await expect(carga).toContainText('Construyendo el mapa');
    const animaciones = await carga.evaluate((el) => el.getAnimations({ subtree: true }).length);
    expect(animaciones).toBe(0);
    // Contorno estático (dashoffset 0 = trazo completo) y sin destellos.
    const estilos = await page.evaluate(() => ({
        trazo: getComputedStyle(document.querySelector('.ev-carga__contorno')).strokeDashoffset,
        brillo: getComputedStyle(document.querySelector('.ev-carga__brillo')).display,
    }));
    expect(parseFloat(estilos.trazo)).toBe(0);
    expect(estilos.brillo).toBe('none');
    // Al terminar se oculta igualmente.
    liberar();
    await expect(carga).toBeHidden({ timeout: 20000 });
});

test('con las animaciones activas el cargador sí anima (dibujo del contorno)', async ({ page }) => {
    const liberar = await retenerMapa(page);
    await page.goto('/explora', { waitUntil: 'commit' });
    await expect(page.locator('#ev-carga-mapa')).toBeVisible();
    const animaciones = await page.locator('#ev-carga-mapa').evaluate((el) => el.getAnimations({ subtree: true }).map((a) => /** @type {any} */ (a).animationName));
    expect(animaciones).toContain('ev-carga-trazo');
    expect(animaciones).toContain('ev-carga-brillo');
    liberar();
});

test('tope de seguridad: si el mapa nunca avisa, el cargador se oculta a los 15 s y se registra un aviso', async ({ page }) => {
    // El evento `explora:mapa-listo` se suprime para simular que nunca llega; el reloj es falso para no esperar 15 s reales.
    await page.addInitScript(() => {
        const original = document.dispatchEvent.bind(document);
        document.dispatchEvent = (evento) => (evento.type === 'explora:mapa-listo' ? true : original(evento));
    });
    const avisos = [];
    page.on('console', (m) => { if (m.type() === 'warning') avisos.push(m.text()); });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000); // en pausa: solo avanza con runFor (si no, una carga lenta consumiría los 15 s reales)
    await page.goto('/explora', { waitUntil: 'commit' });

    const carga = page.locator('#ev-carga-mapa');
    await expect(carga).toBeVisible();
    await page.waitForFunction(() => document.readyState === 'complete'); // el script de la portada ya se ejecutó
    await page.clock.runFor(14000);
    await expect(carga).toBeVisible();
    await page.clock.runFor(2000);
    await expect(carga).toBeHidden();
    expect(avisos.some((t) => t.includes('el mapa no avisó'))).toBe(true);
});
