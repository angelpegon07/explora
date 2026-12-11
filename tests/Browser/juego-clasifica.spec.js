// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Clasifica al vuelo» (reflejos): recorrido, vidas, regiones por nivel, AZAR entre partidas (tarjetas, orden y regiones del
 * nivel Principiante), teclado (1–5), doble pulsación, tarjeta que cae y se pierde, movimiento reducido, accesibilidad y móvil.
 * La API de resultados y el ranking se INTERCEPTAN (no se escribe nada en la base).
 *
 * Casi todas las pruebas usan movimiento reducido (la tarjeta no cae y espera la respuesta): así no dependen del tiempo.
 */
const URL = '/juegos/juegos/clasifica/';
const FAUNA = 'Fauna y flora';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
});

async function empezar(page, categoria = FAUNA, nivel = 'Principiante') {
    await page.getByRole('button', { name: new RegExp(categoria) }).click();
    await page.getByRole('button', { name: new RegExp(nivel) }).click();
    await expect(page.locator('#np-campo .cl-carta')).toBeVisible();
}

const regiones = (page) => page.locator('#np-regiones .cl-region').evaluateAll((bs) => bs.map((b) => /** @type {HTMLElement} */ (b).dataset.region));
const cartaActual = (page) => page.locator('#np-campo .cl-carta .cl-carta__texto').textContent();

async function regionDe(page, categoria, texto) {
    const banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    return banco[categoria].find((i) => i.texto === texto).region;
}

/** Responde la tarjeta actual con el número de tecla de su región (correcta) o de otra (incorrecta). */
async function responder(page, categoria, correcta = true) {
    const texto = await cartaActual(page);
    const real = await regionDe(page, categoria, texto);
    const lista = await regiones(page);
    const destino = correcta ? real : lista.find((r) => r !== real);
    await page.keyboard.press(String(lista.indexOf(destino) + 1));
    return texto;
}

/** Espera a que la tarjeta ANTERIOR haya sido sustituida por la siguiente (la respondida se queda 450 ms marcada). */
const esperarOtra = (page, previa) => expect(page.locator('#np-campo .cl-carta__texto')).not.toHaveText(previa);

test.describe('con movimiento reducido (la tarjeta espera)', () => {
    test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });

    test('recorrido completo: 12 aciertos guardan 120 puntos con juego «Clasifica al vuelo»', async ({ page }) => {
        let cuerpo = null;
        await page.route('**/api/v1/resultados', (route) => {
            cuerpo = route.request().postDataJSON();
            return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
        });
        await page.goto(URL);
        await empezar(page);
        for (let i = 0; i < 12; i++) {
            const t = await responder(page, FAUNA);
            if (i < 11) await esperarOtra(page, t);
        }
        await expect(page.locator('#seccion-resultados')).toBeVisible();
        await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
        await page.locator('.jv-paso--celebra').click();
        await page.locator('#nombre_jugador').fill('Prueba');
        await page.locator('#grado_jugador').selectOption({ index: 1 });
        await page.locator('#btnGuardar').click();
        await expect.poll(() => cuerpo).not.toBeNull();
        expect(cuerpo.juego).toBe('Clasifica al vuelo');
        expect(cuerpo.nivel).toBe('Principiante');
        expect(cuerpo.categoria).toBe(FAUNA);
        expect(cuerpo.puntaje).toBe(120);
    });

    test('perder las 3 vidas termina la partida', async ({ page }) => {
        await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
        await page.goto(URL);
        await empezar(page);
        for (let i = 0; i < 3; i++) {
            const t = await responder(page, FAUNA, false);
            if (i < 2) await esperarOtra(page, t);
        }
        await expect(page.locator('#seccion-resultados')).toBeVisible();
    });

    test('Principiante usa 3 regiones y Experto 5', async ({ page }) => {
        await page.goto(URL);
        await empezar(page, FAUNA, 'Principiante');
        await expect(page.locator('#np-regiones .cl-region')).toHaveCount(3);
        await page.locator('#np-reiniciar').click();
        await empezar(page, FAUNA, 'Experto');
        await expect(page.locator('#np-regiones .cl-region')).toHaveCount(5);
    });

    test('las 3 regiones de Principiante se sortean en cada partida', async ({ page }) => {
        await page.goto(URL);
        const combos = new Set();
        for (let i = 0; i < 12; i++) {
            await empezar(page);
            combos.add((await regiones(page)).slice().sort().join('|'));
            await page.locator('#np-reiniciar').click();
        }
        expect(combos.size).toBeGreaterThanOrEqual(3);
    });

    test('las tarjetas de una partida son solo de las regiones del juego', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const lista = await regiones(page);
        for (let i = 0; i < 4; i++) {
            const real = await regionDe(page, FAUNA, await cartaActual(page));
            expect(lista).toContain(real);
            const t = await responder(page, FAUNA);
            await esperarOtra(page, t);
        }
    });

    test('dos partidas seguidas con el mismo nivel y categoría no tienen las mismas tarjetas en el mismo orden', async ({ page }) => {
        test.setTimeout(90000);
        await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
        await page.goto(URL);
        const partidas = [];
        for (let g = 0; g < 3; g++) {
            await empezar(page, FAUNA, 'Experto');
            const vistas = [];
            for (let i = 0; i < 20; i++) {
                const t = await responder(page, FAUNA);
                vistas.push(t);
                if (i < 19) await esperarOtra(page, t);
            }
            partidas.push(vistas);
            await expect(page.locator('#seccion-resultados')).toBeVisible();
            await page.locator('#modal_guardar_resultado').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
            await page.evaluate(() => { const d = document.getElementById('modal_guardar_resultado'); if (d && d.open) d.close(); });
            await page.locator('#np-jugar-de-nuevo').click();
        }
        for (let g = 1; g < partidas.length; g++) {
            expect(partidas[g].join('|')).not.toBe(partidas[g - 1].join('|'));
            // El banco tiene 36: con 20 por partida, la anterior se excluye todo lo posible (al menos 16 tarjetas nuevas).
            expect(partidas[g].filter((x) => !partidas[g - 1].includes(x)).length).toBeGreaterThanOrEqual(10);
        }
    });

    test('una doble pulsación no cuenta dos veces: ni dos aciertos ni dos vidas perdidas', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const texto = await cartaActual(page);
        const real = await regionDe(page, FAUNA, texto);
        const lista = await regiones(page);
        const otra = lista.find((r) => r !== real);
        await page.keyboard.press(String(lista.indexOf(otra) + 1));
        await page.keyboard.press(String(lista.indexOf(otra) + 1));
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(1);
        await expect(page.locator('#np-puntaje')).toHaveText('0');
    });

    test('se puede responder con clic en el botón de la región', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const real = await regionDe(page, FAUNA, await cartaActual(page));
        await page.locator(`#np-regiones .cl-region[data-region="${real}"]`).click();
        await expect(page.locator('#np-puntaje')).toHaveText('10');
        await expect(page.locator('#np-estado')).toContainText('Correcto');
    });

    test('la tarjeta no se mueve sola y espera la respuesta', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        await page.waitForTimeout(1500);
        await expect(page.locator('#np-campo .cl-carta')).toBeVisible();
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(0);
    });
});

test('la tarjeta cae y, si llega al fondo sin respuesta, se pierde una vida', async ({ page }) => {
    await page.clock.install();
    await page.goto(URL);
    await empezar(page);
    const antes = await page.locator('#np-campo .cl-carta').evaluate((e) => e.getBoundingClientRect().top);
    await page.clock.runFor(2000);
    const despues = await page.locator('#np-campo .cl-carta').evaluate((e) => e.getBoundingClientRect().top);
    expect(despues).toBeGreaterThan(antes);
    await page.clock.runFor(12000);
    await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(1);
    await expect(page.locator('#np-estado')).toContainText('Se te pasó');
});

test('un único h1, HUD con puntaje y reloj, y sin desborde a 375 px', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(URL);
    await empezar(page, 'Cultura y lugares', 'Experto');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#hud-stats')).toBeVisible();
    await expect(page.locator('#np-reloj')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
