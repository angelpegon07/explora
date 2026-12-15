// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Clasifica al vuelo» («Lluvia del mundo», 2026-12-14): cae un objeto del mundo (meteorito, coco, hoja, copo…) con una
 * tarjeta y se lanza a su recipiente (planeta, cofre, canasta…) con clic, con las teclas 1–5 o arrastrándolo.
 * Se prueban: recorrido y puntaje con racha, vidas, escudo, reloj lento, grupos por nivel, tarjetas del nivel elegido, azar entre
 * partidas, arrastre, objeto según el mundo, doble pulsación, caída con reloj simulado, movimiento reducido y 375 px.
 * La API de resultados y el ranking se INTERCEPTAN (no se escribe nada en la base).
 *
 * Casi todas las pruebas usan movimiento reducido (la tarjeta no cae y espera la respuesta): así no dependen del tiempo.
 */
const URL = '/juegos/juegos/clasifica/';
const FAUNA = 'Fauna y flora';
const CATEGORIAS = ['Fauna y flora', 'Cultura y lugares', 'Comidas y frutas', 'Fiestas y ritmos', 'Animales por grupo', 'Pisos térmicos'];

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.route('**/api/v1/resultados', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
});

async function empezar(page, categoria = FAUNA, nivel = 'Principiante') {
    await page.locator('#categorias-container .jv-choice', { hasText: categoria }).click();
    await page.locator('#niveles-container .jv-choice', { hasText: nivel }).click();
    await expect(page.locator('#np-campo .cl-carta')).toBeVisible();
}

const grupos = (page) => page.locator('#np-regiones .cl-cesta').evaluateAll((bs) => bs.map((b) => /** @type {HTMLElement} */ (b).dataset.grupo));
const cartaActual = (page) => page.locator('#np-campo .cl-carta .cl-carta__texto').textContent();

/** Grupo correcto de una tarjeta y nivel en el que está (se busca en el banco servido). */
async function datoDe(page, categoria, texto) {
    const banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    for (const [nivel, items] of Object.entries(banco[categoria].niveles)) {
        const i = /** @type {any[]} */ (items).find((x) => x.texto === texto);
        if (i) return { grupo: i.grupo, nivel };
    }
    throw new Error('Tarjeta fuera del banco: ' + texto);
}

/** Responde la tarjeta actual con la tecla de su grupo (correcta) o de otro (incorrecta). */
async function responder(page, categoria, correcta = true) {
    const texto = await cartaActual(page);
    const real = (await datoDe(page, categoria, texto)).grupo;
    const lista = await grupos(page);
    const destino = correcta ? real : lista.find((r) => r !== real);
    await page.keyboard.press(String(lista.indexOf(destino) + 1));
    return texto;
}

/** Espera a que la tarjeta respondida haya sido sustituida por la siguiente. */
const esperarOtra = (page, previa) => expect(page.locator('#np-campo .cl-carta__texto')).not.toHaveText(previa);

test.describe('con movimiento reducido (la tarjeta espera)', () => {
    test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });

    test('hay 6 categorías y 3 niveles', async ({ page }) => {
        await page.goto(URL);
        await expect(page.locator('#categorias-container .jv-choice')).toHaveCount(6);
        for (const c of CATEGORIAS) await expect(page.locator('#categorias-container .jv-choice', { hasText: c })).toBeVisible();
        await page.locator('#categorias-container .jv-choice').first().click();
        await expect(page.locator('#niveles-container .jv-choice')).toHaveCount(3);
        await expect(page.locator('#niveles-container')).toContainText('Intermedio');
    });

    test('recorrido completo: 12 aciertos con racha guardan 205 puntos con juego «Clasifica al vuelo»', async ({ page }) => {
        let cuerpo = null;
        await page.route('**/api/v1/resultados', (route) => {
            cuerpo = route.request().postDataJSON();
            return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
        });
        await page.goto(URL);
        await empezar(page);
        for (let i = 0; i < 12; i++) {
            const t = await responder(page, FAUNA);
            // Racha: aciertos 1–2 valen 10; del 3.º al 5.º, 15; desde el 6.º, 20.
            if (i === 2) await expect(page.locator('#cl-racha')).toContainText('3');
            if (i < 11) await esperarOtra(page, t);
        }
        await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
        await expect(page.locator('#seccion-resultados')).toBeHidden();
        await page.locator('.jv-paso--celebra').click();
        await page.locator('#nombre_jugador').fill('Prueba');
        await page.locator('#grado_jugador').selectOption({ index: 1 });
        await page.locator('#btnGuardar').click();
        await expect.poll(() => cuerpo).not.toBeNull();
        expect(cuerpo.juego).toBe('Clasifica al vuelo');
        expect(cuerpo.nivel).toBe('Principiante');
        expect(cuerpo.categoria).toBe(FAUNA);
        expect(cuerpo.puntaje).toBe(10 + 10 + 15 * 3 + 20 * 7);
    });

    test('perder las 3 vidas termina la partida', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        for (let i = 0; i < 3; i++) {
            const t = await responder(page, FAUNA, false);
            if (i < 2) await esperarOtra(page, t);
        }
        await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
    });

    test('un error enseña el recipiente correcto y corta la racha', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const t1 = await responder(page, FAUNA);
        await esperarOtra(page, t1);
        const texto = await cartaActual(page);
        const real = (await datoDe(page, FAUNA, texto)).grupo;
        await responder(page, FAUNA, false);
        await expect(page.locator(`#np-regiones .cl-cesta[data-grupo="${real}"]`)).toHaveClass(/is-correcta/);
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(1);
        await expect(page.locator('#cl-racha')).toBeHidden();
    });

    test('5 aciertos seguidos dan un escudo que salva una vida en el siguiente error', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        await expect(page.locator('#cl-escudo')).toBeHidden();
        for (let i = 0; i < 5; i++) {
            const t = await responder(page, FAUNA);
            await esperarOtra(page, t);
        }
        await expect(page.locator('#cl-escudo')).toBeVisible();
        await responder(page, FAUNA, false);
        await expect(page.locator('#np-estado')).toContainText('escudo');
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(0);
        await expect(page.locator('#cl-escudo')).toBeHidden();
    });

    test('el reloj lento se usa una sola vez por partida', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const lento = page.locator('#cl-lento');
        await expect(lento).toBeEnabled();
        await lento.click();
        await expect(lento).toBeDisabled();
        await expect(page.locator('#np-estado')).toContainText('lento');
        await expect(page.locator('#np-campo')).toHaveClass(/is-lento/);
    });

    test('Principiante usa 3 recipientes, Intermedio 4 y Experto 5', async ({ page }) => {
        await page.goto(URL);
        for (const [nivel, n] of [['Principiante', 3], ['Intermedio', 4], ['Experto', 5]]) {
            await empezar(page, FAUNA, String(nivel));
            await expect(page.locator('#np-regiones .cl-cesta')).toHaveCount(Number(n));
            await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
        }
    });

    test('las tarjetas son del nivel elegido y de los recipientes en juego', async ({ page }) => {
        await page.goto(URL);
        for (const nivel of ['Intermedio', 'Experto']) {
            await empezar(page, 'Animales por grupo', nivel);
            const lista = await grupos(page);
            for (let i = 0; i < 3; i++) {
                const dato = await datoDe(page, 'Animales por grupo', await cartaActual(page));
                expect(dato.nivel).toBe(nivel);
                expect(lista).toContain(dato.grupo);
                const t = await responder(page, 'Animales por grupo');
                await esperarOtra(page, t);
            }
            await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
        }
    });

    test('Pisos térmicos rotula cada recipiente con su altura', async ({ page }) => {
        await page.goto(URL);
        await empezar(page, 'Pisos térmicos', 'Experto');
        await expect(page.locator('#np-regiones .cl-cesta[data-grupo="Nieve"]')).toContainText('más de 4500 m');
        await expect(page.locator('#np-consigna')).toContainText('piso térmico');
    });

    test('las 3 regiones de Principiante se sortean en cada partida', async ({ page }) => {
        await page.goto(URL);
        const combos = new Set();
        for (let i = 0; i < 12; i++) {
            await empezar(page);
            combos.add((await grupos(page)).slice().sort().join('|'));
            await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
        }
        expect(combos.size).toBeGreaterThanOrEqual(3);
    });

    test('dos partidas seguidas con el mismo nivel y categoría no repiten las mismas tarjetas', async ({ page }) => {
        test.setTimeout(180000); // 60 respuestas y 3 recargas: solo tarda ~1,5 min, en la tanda completa algo más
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
            // La ventana final trae «Jugar de nuevo», que recarga la página (el azar se recuerda en localStorage).
            await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
            await Promise.all([page.waitForEvent('load'), page.locator('#btn_jugar_de_nuevo').click()]);
        }
        for (let g = 1; g < partidas.length; g++) {
            expect(partidas[g].join('|')).not.toBe(partidas[g - 1].join('|'));
            // 30 por nivel y 20 por partida: al menos 10 tarjetas nuevas respecto a la anterior.
            expect(partidas[g].filter((x) => !partidas[g - 1].includes(x)).length).toBeGreaterThanOrEqual(10);
        }
    });

    test('una doble pulsación no cuenta dos veces: ni dos aciertos ni dos vidas perdidas', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const texto = await cartaActual(page);
        const real = (await datoDe(page, FAUNA, texto)).grupo;
        const lista = await grupos(page);
        const otra = lista.find((r) => r !== real);
        await page.keyboard.press(String(lista.indexOf(otra) + 1));
        await page.keyboard.press(String(lista.indexOf(otra) + 1));
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(1);
        await expect(page.locator('#np-puntaje')).toHaveText('0');
    });

    test('se puede responder con clic en el recipiente', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const real = (await datoDe(page, FAUNA, await cartaActual(page))).grupo;
        await page.locator(`#np-regiones .cl-cesta[data-grupo="${real}"]`).click();
        await expect(page.locator('#np-puntaje')).toHaveText('10');
        await expect(page.locator('#np-estado')).toContainText('Correcto');
    });

    test('se puede arrastrar la tarjeta hasta su recipiente', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const real = (await datoDe(page, FAUNA, await cartaActual(page))).grupo;
        await page.locator('#np-campo .cl-carta').dragTo(page.locator(`#np-regiones .cl-cesta[data-grupo="${real}"]`));
        await expect(page.locator('#np-puntaje')).toHaveText('10');
    });

    test('soltar la tarjeta fuera de un recipiente no cuenta como respuesta', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        const texto = await cartaActual(page);
        const carta = page.locator('#np-campo .cl-carta');
        const caja = await carta.boundingBox();
        await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
        await page.mouse.down();
        await page.mouse.move(caja.x + caja.width / 2 + 40, caja.y + caja.height / 2 + 20, { steps: 4 });
        await page.mouse.up();
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(0);
        await expect(page.locator('#np-campo .cl-carta__texto')).toHaveText(texto);
    });

    test('el objeto que cae y los recipientes cambian con el mundo', async ({ page }) => {
        await page.addInitScript(() => { try { localStorage.setItem('ev-juego-mundo', 'playa'); } catch (e) { /* */ } });
        await page.goto(URL);
        await empezar(page);
        await expect(page.locator('#np-campo .cl-carta__objeto')).toHaveText('🥥');
        await expect(page.locator('#np-regiones .cl-cesta').first()).toHaveAttribute('aria-label', /cofre/);
        await page.evaluate(() => document.body.setAttribute('data-world', 'espacio'));
        await expect(page.locator('#np-campo .cl-carta__objeto')).toHaveText('☄️');
        await expect(page.locator('#np-regiones .cl-cesta').first()).toHaveAttribute('aria-label', /planeta/);
        await expect(page.locator('#np-estado')).toContainText('meteorito a su planeta');
    });

    test('la tarjeta no se mueve sola y espera la respuesta', async ({ page }) => {
        await page.goto(URL);
        await empezar(page);
        await page.waitForTimeout(1500);
        await expect(page.locator('#np-campo .cl-carta')).toBeVisible();
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(0);
    });
});

test('la tarjeta cae y, si llega al suelo sin respuesta, se pierde una vida', async ({ page }) => {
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

test('con el reloj lento la tarjeta tarda más en caer', async ({ page }) => {
    await page.clock.install();
    await page.goto(URL);
    await empezar(page);
    await page.locator('#cl-lento').click();
    await page.clock.runFor(10000); // Principiante cae en 9 s; con el reloj lento todavía no ha llegado
    await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(0);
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
