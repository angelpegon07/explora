// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Rompecabezas «Taller» (puzzle) en el navegador. Las reglas y los cortes se prueban sin navegador en
 * tests/Unit/js/pz-*.test.mjs. `?pz-prueba=1` expone window.PzDebug. No escribe en la base: la API se intercepta.
 */
const URL = '/juegos/juegos/puzzle/';

test('pz-arte: la pieza es transparente fuera del contorno y opaca dentro, y la mesa y la silueta miden lo pedido', async ({ page }) => {
    await page.goto(URL);
    await page.addScriptTag({ url: '/juegos/juegos/puzzle/js/pz-cortes.js' });
    await page.addScriptTag({ url: '/juegos/juegos/puzzle/js/pz-arte.js' });
    const r = await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const img = document.createElement('canvas'); img.width = img.height = 400;
        const g = /** @type {CanvasRenderingContext2D} */ (img.getContext('2d')); g.fillStyle = '#3a8'; g.fillRect(0, 0, 400, 400);
        const pieza = w.PzArte.pieza(img, { arriba: 0, derecha: 1, abajo: 0, izquierda: 0 }, 0, 0, 4, 100);
        const a = (/** @type {number} */ x, /** @type {number} */ y) => /** @type {CanvasRenderingContext2D} */ (pieza.getContext('2d')).getImageData(x, y, 1, 1).data[3];
        const mesa = w.PzArte.mesa(300, 500), sil = w.PzArte.silueta(img, 320);
        return { lado: pieza.width, alto: pieza.height, centro: a(75, 75), pestana: a(135, 75), sinPestana: a(15, 75), esquina: a(2, 2), mesa: [mesa.width, mesa.height], silueta: [sil.width, sil.height] };
    });
    expect(r).toEqual({ lado: 150, alto: 150, centro: 255, pestana: 255, sinPestana: 0, esquina: 0, mesa: [300, 500], silueta: [320, 320] });
});

/** Sin aviso de pantalla completa y con la API interceptada (no se escribe en la base). */
/** @param {import('@playwright/test').Page} page */
async function preparar(page) {
    await page.addInitScript(() => { try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); localStorage.setItem('ev-theme', 'light'); } catch (e) { /* sin storage */ } });
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

/**
 * Abre el juego, elige la primera categoría y el nivel indicado, y espera a la escena.
 * @param {import('@playwright/test').Page} page
 * @param {string} [nivel] '#nivel1' (16 piezas), '#nivel2' o '#nivel3'
 */
async function empezar(page, nivel = '#nivel1') {
    await page.goto(URL + '?pz-prueba=1');
    await expect(page.locator('#myModal2')).toBeVisible({ timeout: 15_000 });
    await page.locator('#categorias .contenedor_categoria').first().click();
    await expect(page.locator('#myModal')).toBeVisible();
    await page.locator(nivel).click();
    await expect(page.locator('#myModal')).toBeHidden();
    await page.waitForFunction(() => /** @type {any} */ (window).PzDebug?.vista);
}

/**
 * Evalúa con `D` = PzDebug, `P` = la partida y `V` = la vista.
 * @param {import('@playwright/test').Page} page
 * @param {string} codigo
 * @param {any} [arg]
 */
const pz = (page, codigo, arg) => page.evaluate(([c, a]) => { const D = /** @type {any} */ (window).PzDebug; return new Function('D', 'P', 'V', 'a', c)(D, D.partida, D.vista, a); }, [codigo, arg]);

/** Arrastra con el ratón la pieza `id` hasta la casilla (f, c). */
async function arrastrar(page, id, f, c) {
    const de = await pz(page, 'return V.piezaEnPantalla(a);', id);
    const a = await pz(page, 'return V.casillaEnPantalla(a[0], a[1]);', [f, c]);
    await page.mouse.move(de.x, de.y);
    await page.mouse.down();
    await page.mouse.move(a.x, a.y, { steps: 8 });
    await page.mouse.up();
}

test('puzzle: se arma arrastrando las 16 piezas y se abre el diálogo final', async ({ page }) => {
    test.setTimeout(90_000);
    await preparar(page);
    await empezar(page);
    const piezas = await pz(page, 'return P.piezas.map((x) => [x.id, x.f, x.c]);');
    expect(piezas).toHaveLength(16);
    for (const [id, f, c] of piezas) {
        await arrastrar(page, id, f, c);
        await expect.poll(() => pz(page, 'return P.piezas.find((x) => x.id === a).puesta;', id), { timeout: 3000 }).toBe(true);
    }
    await expect(page.locator('#message')).toHaveText('¡Rompecabezas completo!');
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#modal_guardar_resultado')).toContainText('Partida terminada');
});

test('puzzle: una pieza soltada en otra casilla vuelve a la mesa y no cuenta', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const antes = await pz(page, 'return V.piezaEnPantalla("0-0");');
    await arrastrar(page, '0-0', 2, 2);
    await page.waitForTimeout(900);
    expect(await pz(page, 'return P.puestas;')).toBe(0);
    const despues = await pz(page, 'return V.piezaEnPantalla("0-0");');
    expect(Math.abs(despues.x - antes.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(despues.y - antes.y)).toBeLessThanOrEqual(3);
    await expect(page.locator('#message')).toHaveText('Faltan 16 piezas');
});

test('puzzle: el reloj marca 00:00 hasta coger la primera pieza', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.waitForTimeout(2200);
    await expect(page.locator('#tiempo')).toHaveText('00:00');
    // Empieza al COGER la pieza (no al soltarla): el arrastre simulado dura unos segundos y el reloj ya corre durante él.
    const antes = Date.now();
    await arrastrar(page, '0-0', 0, 0);
    await expect(page.locator('#tiempo')).not.toHaveText('00:00', { timeout: 3000 });
    const segundos = Number((await page.locator('#tiempo').textContent() || '').split(':')[1]);
    expect(segundos).toBeLessThanOrEqual(Math.ceil((Date.now() - antes) / 1000) + 1);
});

test('puzzle: tres ayudas y el botón queda desactivado', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const ayuda = page.locator('#btn_ayuda');
    await expect(ayuda).toBeDisabled(); // antes de mover ninguna pieza no hay nada que ayudar
    await arrastrar(page, '0-0', 0, 0);
    for (const quedan of [2, 1]) {
        await ayuda.click();
        await expect(ayuda).toHaveAttribute('aria-label', `Ayuda: ver la imagen completa (quedan ${quedan})`);
        await expect.poll(() => pz(page, 'return V.ayudaVisible;')).toBe(false);
    }
    await ayuda.click();
    await expect(ayuda).toBeDisabled();
    await expect(ayuda).toContainText('Sin ayudas');
});

for (const [width, height] of [[1366, 768], [1280, 600], [1024, 1366]]) {
    test(`puzzle: a ${width}×${height} el tablero es cuadrado y la escena cabe en la ventana`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await preparar(page);
        await empezar(page);
        const r = await page.locator('#pz-lienzo canvas').boundingBox();
        if (!r) throw new Error('sin lienzo');
        expect(r.x).toBeGreaterThanOrEqual(-1);
        expect(r.x + r.width).toBeLessThanOrEqual(width + 1);
        expect(r.y + r.height).toBeLessThanOrEqual(height + 1);
        const [a, b, c] = await pz(page, 'return [V.casillaEnPantalla(0, 0), V.casillaEnPantalla(0, 3), V.casillaEnPantalla(3, 0)];');
        expect(Math.abs((b.x - a.x) - (c.y - a.y))).toBeLessThanOrEqual(1);
    });
}

test('puzzle: tras cambiar el tamaño de la ventana, una pieza puesta sigue en su casilla', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await preparar(page);
    await empezar(page);
    await pz(page, 'D.poner(1);');
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.waitForTimeout(600);
    const [p, c] = await pz(page, 'return [V.piezaEnPantalla("0-0"), V.casillaEnPantalla(0, 0)];');
    expect(Math.abs(p.x - c.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(p.y - c.y)).toBeLessThanOrEqual(2);
});

test('puzzle: los iconos Font Awesome de «Ayuda» y «Reiniciar» usan la fuente de iconos', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    for (const sel of ['#btn_ayuda i', '#btn_reiniciar i']) {
        expect(await page.locator(sel).evaluate((el) => getComputedStyle(el, '::before').fontFamily)).toContain('Font Awesome');
    }
});

test('puzzle: el «volver» propio (#btn_salir) sigue existiendo, oculto, y lleva a /juegos', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await expect(page.locator('#btn_salir')).toHaveCount(1);
    await expect(page.locator('#btn_salir')).toBeHidden();
    await page.locator('#btn_salir').evaluate((boton) => /** @type {HTMLElement} */ (boton).click());
    await expect(page).toHaveURL(/\/juegos$/);
});

test('puzzle: al cambiar de mundo cambian el marco y las tarjetas pero no las piezas', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const tarjeta = () => page.locator('#contenido-principal').evaluate((m) => getComputedStyle(m).getPropertyValue('--lab-tarjeta'));
    await expect.poll(tarjeta).not.toBe('');
    const antes = await tarjeta();
    const pieza = await pz(page, 'return V.piezaEnPantalla("1-1");');
    await page.evaluate(() => /** @type {any} */ (window).EVJuego.setMundo('playa'));
    await expect.poll(() => pz(page, 'return V.mundo;')).toBe('playa');
    await expect.poll(tarjeta).not.toBe(antes);
    const despues = await pz(page, 'return V.piezaEnPantalla("1-1");');
    expect(Math.abs(despues.x - pieza.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(despues.y - pieza.y)).toBeLessThanOrEqual(1);
});

test('puzzle: con 64 piezas en modo ligero se sigue pudiendo encajar', async ({ page }) => {
    await preparar(page);
    await empezar(page, '#nivel3');
    await pz(page, 'V.aligerar(); return null;');
    expect(await pz(page, 'return [V.ligero, P.piezas.length];')).toEqual([true, 64]);
    await arrastrar(page, '2-5', 2, 5);
    await expect.poll(() => pz(page, 'return P.puestas;')).toBe(1);
    await pz(page, 'D.poner(3); return null;');
    await expect.poll(() => pz(page, 'return P.puestas;')).toBe(4);
});

test('puzzle: con movimiento reducido no hay confeti', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await preparar(page);
    await empezar(page);
    expect(await pz(page, 'V.celebrar(); return [V.reducido, V.confeti];')).toEqual([true, 0]);
});

test('puzzle: al terminar hay confeti', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    expect(await pz(page, 'V.celebrar(); return V.confeti;')).toBeGreaterThan(0);
});

test('puzzle: la capa de reacciones cubre la ventana sin figuras viejas encima del paisaje', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const capa = page.locator('#mundo-fondo .lab-fondo');
    await expect(capa).toHaveCount(1);
    const caja = await capa.boundingBox();
    const vista = page.viewportSize();
    if (!caja || !vista) throw new Error('sin capa');
    // La capa cubre la ventana (sin estilos quedaba como un SVG pequeño en el flujo).
    expect(caja.width).toBeGreaterThanOrEqual(vista.width - 2);
    expect(caja.height).toBeGreaterThanOrEqual(vista.height - 2);
    // Las figuras flotantes de los fondos anteriores están apagadas: el paisaje animado del marco ya tiene las suyas.
    await expect(capa.locator('g g')).toHaveCount(0);
});
