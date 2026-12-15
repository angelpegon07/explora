// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Adivina la palabra» con su RESCATE (2026-12-14): resources/views/juegos/juego/juego_ahorcado.blade.php,
 * juego_ahorcado/js/{ah-partida,ah-rescate,ah-juego}.js y css/ev/piel-juego-ahorcado.css. Las reglas sin DOM se prueban en
 * tests/Unit/js/ah-partida.test.mjs; aquí, lo que se ve y se toca: el rescate de cada mundo, el teclado (en pantalla y
 * físico), «Descubrir una letra», «Saltar», la racha, las ventanas de tema y nivel (sin parpadeo), el marco del mundo y que
 * todo quepa en PC y tableta. La partida completa hasta la ventana final está en juego-arrastra-sopa-ahorcado.spec.js.
 *
 * Usa ?ah-prueba=1 (window.AhDebug). Intercepta la API de resultados y ranking: no escribe en la base.
 */

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); localStorage.setItem('ev-juego-mundo', 'playa'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
});

/** Errores de JS de la página. */
function vigilarErrores(page) {
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    return errores;
}

/** Intro -> tema (el primero) -> nivel Principiante -> primera palabra. */
async function arrancar(page) {
    await page.goto('/juegos/juegos/juego_ahorcado/?ah-prueba=1');
    await expect(page.locator('#ahTemaModal .jv-choice--cat')).toHaveCount(7, { timeout: 15000 });
    await expect(page.locator('#ahTemaModal')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(450);   // fundido de Bootstrap
    await page.locator('#ahTemaModal .jv-choice--cat').first().click();
    await expect(page.locator('#ahNivelModal')).toBeVisible();
    await page.waitForTimeout(450);
    await page.locator('#ahNivelModal [data-nivel="1"]').click();
    await expect(page.locator('#abcdario .letra')).toHaveCount(37, { timeout: 10000 });
}

/** La palabra en juego y una letra que no está en ella. */
async function palabraYAusente(page) {
    return page.evaluate(() => {
        const p = /** @type {any} */ (window).AhDebug.partida.palabra;
        return { palabra: p, ausente: 'QWXZKJYVFHBGP'.split('').find((c) => !p.includes(c)) };
    });
}

test('cada fallo empeora el rescate un paso y al adivinar se celebra', async ({ page }) => {
    const errores = vigilarErrores(page);
    await arrancar(page);
    const svg = page.locator('#ah-rescate svg.ah-rescate--playa');
    await expect(svg).toHaveAttribute('data-fallos', '0');
    await expect(svg).toHaveAttribute('aria-label', /6 de 6 intentos/);

    const { palabra, ausente } = await palabraYAusente(page);
    await page.locator(`#abcdario [id="${ausente}"]`).click();
    await expect(svg).toHaveAttribute('data-fallos', '1');
    await expect(svg.locator('.is-ido')).toHaveCount(1);
    await expect(svg).toHaveAttribute('aria-label', /5 de 6 intentos/);
    await expect(page.locator('#intentos')).toHaveText('5');
    await expect(page.locator(`#abcdario [id="${ausente}"]`)).toHaveClass(/is-miss/);

    await page.evaluate(() => /** @type {any} */ (window).AhDebug.resolver());
    await expect(svg).toHaveAttribute('data-fin', 'ganada');
    await expect(svg).toHaveAttribute('aria-label', /Rescate logrado/);
    await expect(page.locator('#ah-aviso')).toHaveText('¡Rescate logrado!');
    await expect(page.locator('#palabra .ah-ficha:not(.is-vista)')).toHaveCount(0);
    expect(palabra.length).toBeGreaterThan(0);
    // Pasa sola a la siguiente palabra, con el rescate como nuevo.
    await expect(page.locator('#numero')).toHaveText('Palabra 2 de 10', { timeout: 5000 });
    await expect(svg).not.toHaveAttribute('data-fin', /.+/);
    await expect(svg).toHaveAttribute('data-fallos', '0');
    expect(errores).toEqual([]);
});

test('los seis mundos tienen su rescate y cambiar de mundo a mitad de palabra conserva los fallos', async ({ page }) => {
    await arrancar(page);
    const { ausente } = await palabraYAusente(page);
    await page.locator(`#abcdario [id="${ausente}"]`).click();
    for (const mundo of ['espacio', 'montana', 'pradera', 'aula', 'desierto', 'playa']) {
        await page.evaluate((m) => /** @type {any} */ (window).EVJuego.setMundo(m), mundo);
        const svg = page.locator(`#ah-rescate svg.ah-rescate--${mundo}`);
        await expect(svg).toHaveCount(1);
        await expect(svg).toHaveAttribute('data-fallos', '1');
    }
});

test('se juega con el teclado físico; repetir una letra no gasta intentos', async ({ page }) => {
    await arrancar(page);
    const { palabra, ausente } = await palabraYAusente(page);
    const buena = palabra.split('').find((c) => /[A-Z]/.test(c));
    await page.keyboard.press(String(buena).toLowerCase());
    await expect(page.locator(`#abcdario [id="${buena}"]`)).toHaveClass(/is-hit/);
    await expect(page.locator('#palabra .ah-ficha.is-vista').first()).toHaveText(String(buena));
    await page.keyboard.press(String(ausente).toLowerCase());
    await expect(page.locator('#intentos')).toHaveText('5');
    await page.keyboard.press(String(ausente).toLowerCase());
    await expect(page.locator('#intentos')).toHaveText('5');
    await expect(page.locator('#ah-mensaje')).toHaveText(`Ya probaste la ${ausente}.`);
});

test('«Descubrir una letra» destapa una ficha a cambio de un intento y no se puede con el último', async ({ page }) => {
    await arrancar(page);
    const boton = page.locator('#ah-descubrir');
    await expect(boton).toBeEnabled();
    const antes = await page.locator('#palabra .ah-ficha.is-vista').count();
    await boton.click();
    await expect(page.locator('#intentos')).toHaveText('5');
    expect(await page.locator('#palabra .ah-ficha.is-vista').count()).toBeGreaterThan(antes);
    // Hasta quedarse con un intento: el botón se desactiva.
    await page.evaluate(() => {
        const d = /** @type {any} */ (window).AhDebug;
        const malas = 'QWXZKJYVFHBGP'.split('').filter((c) => !d.partida.palabra.includes(c));
        while (d.partida.intentos > 1) { d.jugar(malas.shift()); }
    });
    await expect(page.locator('#intentos')).toHaveText('1');
    await expect(boton).toBeDisabled();
});

test('«Saltar» pierde la palabra, enseña la solución, corta la racha y sigue con la siguiente', async ({ page }) => {
    await arrancar(page);
    await page.evaluate(() => /** @type {any} */ (window).AhDebug.resolver());
    await expect(page.locator('#racha')).toHaveText('1');
    await expect(page.locator('#numero')).toHaveText('Palabra 2 de 10', { timeout: 5000 });
    await page.evaluate(() => /** @type {any} */ (window).AhDebug.resolver());
    await expect(page.locator('#racha')).toHaveText('2');
    await expect(page.locator('#ah-racha')).toHaveClass(/is-on/);
    await expect(page.locator('#numero')).toHaveText('Palabra 3 de 10', { timeout: 5000 });
    await page.locator('#reset').click();
    await expect(page.locator('#ah-rescate svg')).toHaveAttribute('data-fin', 'perdida');
    await expect(page.locator('#palabra .ah-ficha:not(.is-vista)')).toHaveCount(0);
    await expect(page.locator('#palabra .ah-ficha.is-solucion').first()).toBeVisible();
    await expect(page.locator('#racha')).toHaveText('0');
    await expect(page.locator('#ah-racha')).not.toHaveClass(/is-on/);
    await expect(page.locator('#reset')).toBeDisabled();
    await expect(page.locator('#numero')).toHaveText('Palabra 4 de 10', { timeout: 6000 });
});

test('de la ventana de tema a la de nivel no parpadea el velo y ambas llevan el marco del mundo', async ({ page }) => {
    await page.goto('/juegos/juegos/juego_ahorcado/?ah-prueba=1');
    await expect(page.locator('#ahTemaModal .jv-choice--cat')).toHaveCount(7, { timeout: 15000 });
    await expect(page.locator('#ahTemaModal')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(450);
    const marco = await page.evaluate(() => getComputedStyle(/** @type {Element} */ (document.querySelector('#ahTemaModal .modal-content'))).borderImageSource);
    expect(marco).toMatch(/^url\("data:image\/png/);
    // Durante el cambio se mide, cuadro a cuadro, la opacidad mínima del velo (debe seguir tapando).
    const minima = await page.evaluate(() => new Promise((hecho) => {
        let min = 1;
        const fin = performance.now() + 1200;
        /** @type {HTMLElement} */ (document.querySelector('#ahTemaModal .jv-choice--cat')).click();
        (function cuadro() {
            const velos = [...document.querySelectorAll('.modal-backdrop')].map((v) => Number(getComputedStyle(v).opacity));
            min = Math.min(min, velos.length ? Math.max(...velos) : 0);
            if (performance.now() < fin) { requestAnimationFrame(cuadro); } else { hecho(min); }
        }());
    }));
    expect(minima).toBeGreaterThan(0.4);
    await expect(page.locator('#ahNivelModal')).toBeVisible();
    await expect(page.locator('.modal-backdrop')).toHaveCount(1);
});

test('el tablero y la escena llevan el marco del mundo y cambia con el mundo', async ({ page }) => {
    await arrancar(page);
    // El marco es una imagen PNG en data URL: se compara entera (el principio es la cabecera, igual en todos los mundos).
    const leer = () => page.evaluate(() => getComputedStyle(/** @type {Element} */ (document.querySelector('.ah-tablero'))).borderImageSource);
    const playa = await leer();
    expect(playa).toMatch(/^url\("data:image\/png/);
    expect(await page.evaluate(() => getComputedStyle(/** @type {Element} */ (document.querySelector('.ah-escena'))).borderImageSource)).toBe(playa);
    await page.evaluate(() => /** @type {any} */ (window).EVJuego.setMundo('espacio'));
    await expect.poll(leer).not.toBe(playa);
});

for (const [ancho, alto] of [[1366, 768], [1024, 768], [1920, 1080], [1024, 1366]]) {
    test(`a ${ancho}×${alto} todo cabe sin desplazarse (escena, tablero, teclado y acciones)`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await arrancar(page);
        const m = await page.evaluate(() => {
            const abajo = /** @type {Element} */ (document.querySelector('.ah-acciones')).getBoundingClientRect().bottom;
            return { abajo, alto: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
        });
        expect(m.abajo).toBeLessThanOrEqual(m.alto);
        expect(m.sw).toBeLessThanOrEqual(m.cw);
    });
}

test.describe('movimiento reducido', () => {
    test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });
    test('el rescate cambia de estado sin animaciones y sin errores', async ({ page }) => {
        const errores = vigilarErrores(page);
        await arrancar(page);
        const { ausente } = await palabraYAusente(page);
        await page.locator(`#abcdario [id="${ausente}"]`).click();
        await expect(page.locator('#ah-rescate svg')).toHaveAttribute('data-fallos', '1');
        const anim = await page.evaluate(() => getComputedStyle(/** @type {Element} */ (document.querySelector('.ah-rescate .ah-ola > *'))).animationName);
        expect(anim).toBe('none');
        expect(errores).toEqual([]);
    });
});
