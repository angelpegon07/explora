// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Ordena la historia» (secuenciar): recorrido, tarjetas por nivel, AZAR entre partidas (contenido y orden inicial),
 * reordenar con botones, teclado y puntero, comprobación con intentos, accesibilidad y móvil.
 * La API de resultados y el ranking se INTERCEPTAN (no se escribe nada en la base).
 */
const URL = '/juegos/juegos/ordena/';
const HISTORIA = 'Historia de Colombia';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
});

async function empezar(page, categoria = HISTORIA, nivel = 'Principiante') {
    await page.getByRole('button', { name: new RegExp(categoria) }).click();
    await page.getByRole('button', { name: new RegExp(nivel) }).click();
    await expect(page.locator('#np-tablero .od-item').first()).toBeVisible();
}

const textos = (page) => page.locator('#np-tablero .od-item__texto').allTextContents();

/** Orden correcto de los textos mostrados, según el banco real. */
async function ordenCorrecto(page, categoria, mostrados) {
    const banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    const c = banco[categoria];
    return mostrados.slice().sort((a, b) => {
        const va = c.items.find((i) => i.texto === a).valor, vb = c.items.find((i) => i.texto === b).valor;
        return c.mayor_primero ? vb - va : va - vb;
    });
}

/** Ordena la lista pulsando «Subir» (burbuja guiada por el orden correcto). */
async function resolver(page, categoria) {
    const meta = await ordenCorrecto(page, categoria, await textos(page));
    for (let i = 0; i < meta.length; i++) {
        const actual = await textos(page);
        const j = actual.indexOf(meta[i]);
        for (let k = j; k > i; k--) {
            await page.locator('#np-tablero .od-item').nth(k).getByRole('button', { name: /Subir/ }).click();
        }
    }
}

test('recorrido completo: ordenar bien guarda el resultado con juego «Ordena la historia»', async ({ page }) => {
    let cuerpo = null;
    await page.route('**/api/v1/resultados', (route) => {
        cuerpo = route.request().postDataJSON();
        return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(URL);
    await empezar(page);
    await resolver(page, HISTORIA);
    await page.locator('#np-comprobar').click();
    await expect(page.locator('#seccion-resultados')).toBeVisible();
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('Prueba');
    await page.locator('#grado_jugador').selectOption({ index: 1 });
    await page.locator('#btnGuardar').click();
    await expect.poll(() => cuerpo).not.toBeNull();
    expect(cuerpo.juego).toBe('Ordena la historia');
    expect(cuerpo.nivel).toBe('Principiante');
    expect(cuerpo.categoria).toBe(HISTORIA);
    expect(cuerpo.puntaje).toBe(50);
});

test('Principiante muestra 5 tarjetas y Experto 8', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Fundación de ciudades', 'Principiante');
    await expect(page.locator('#np-tablero .od-item')).toHaveCount(5);
    await page.locator('#np-reiniciar').click();
    await empezar(page, 'Departamentos por tamaño', 'Experto');
    await expect(page.locator('#np-tablero .od-item')).toHaveCount(8);
});

test('el orden inicial nunca es el correcto (12 partidas)', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto(URL);
    for (let i = 0; i < 12; i++) {
        await empezar(page);
        const t = await textos(page);
        expect(t).not.toEqual(await ordenCorrecto(page, HISTORIA, t));
        await page.locator('#np-reiniciar').click();
    }
});

test('dos partidas seguidas con el mismo nivel y categoría muestran hitos distintos', async ({ page }) => {
    await page.goto(URL);
    const vistos = [];
    for (let i = 0; i < 4; i++) {
        await empezar(page);
        vistos.push(await textos(page));
        await page.locator('#np-reiniciar').click();
    }
    for (let i = 1; i < vistos.length; i++) {
        // Banco de 19 hitos y 5 por partida: sin repetir lo de la partida anterior no puede coincidir ninguno.
        expect(vistos[i].filter((x) => vistos[i - 1].includes(x)), `partida ${i}`).toEqual([]);
    }
});

test('se reordena con botones y con teclado, y se anuncia la posición', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    await page.locator('#np-tablero .od-item').nth(1).getByRole('button', { name: /Subir/ }).focus();
    await page.keyboard.press('Enter');
    const despues = await textos(page);
    expect(despues[0]).toBe(antes[1]);
    expect(despues[1]).toBe(antes[0]);
    await expect(page.locator('#np-estado')).toContainText('posición 1 de 5');
    await expect(page.locator('#np-estado')).toHaveAttribute('aria-live', 'polite');
    // El foco sigue en el botón de la tarjeta que se movió.
    await expect(page.locator('#np-tablero .od-item').nth(0).getByRole('button', { name: /Subir/ })).toBeFocused();
});

test('arrastrar con el puntero reordena', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    const items = page.locator('#np-tablero .od-item');
    const a = await items.nth(0).locator('.od-item__asa').boundingBox();
    const b = await items.nth(2).boundingBox();
    if (!a || !b) throw new Error('sin caja');
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2, b.y + b.height * 0.8, { steps: 8 });
    await page.mouse.up();
    const despues = await textos(page);
    expect(despues).not.toEqual(antes);
    expect(despues.indexOf(antes[0])).toBeGreaterThan(0);
});

test('comprobar marca cuáles están bien y, tras 3 intentos fallidos, muestra la solución', async ({ page }) => {
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.goto(URL);
    await empezar(page);
    await page.locator('#np-comprobar').click();
    await expect(page.locator('#np-estado')).toContainText(/Bien colocadas: \d de 5/);
    await expect(page.locator('#np-tablero .od-item.is-ok, #np-tablero .od-item.is-bad')).toHaveCount(5);
    await expect(page.locator('#seccion-resultados')).toBeHidden();
    await page.locator('#np-comprobar').click();
    await page.locator('#np-comprobar').click();
    await expect(page.locator('#seccion-resultados')).toBeVisible();
    await expect(page.locator('#np-resultado-texto')).toContainText('El orden correcto era');
});

test('reiniciar y jugar de nuevo no deja estado de la partida anterior', async ({ page }) => {
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.goto(URL);
    await empezar(page);
    await page.locator('#np-comprobar').click(); // 1 fallo
    await page.locator('#np-reiniciar').click();
    await empezar(page);
    await expect(page.locator('#np-tablero .od-item.is-ok, #np-tablero .od-item.is-bad')).toHaveCount(0);
    await expect(page.locator('#np-estado')).not.toContainText('Bien colocadas');
});

test('un único h1, HUD con reloj y puntaje, y sin desborde a 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(URL);
    await empezar(page, 'Departamentos por tamaño', 'Experto');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#hud-stats')).toBeVisible();
    await expect(page.locator('#np-reloj')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

// ---------------------------------------------------------------------------------------------------------------------
// Mejoras de interacción: arrastre desde toda la tarjeta, tarjeta que sigue al puntero, flechas y etiquetas de extremos.
// ---------------------------------------------------------------------------------------------------------------------
test('se arrastra desde el cuerpo de la tarjeta (ratón) y la tarjeta sigue al puntero mientras se arrastra', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    const items = page.locator('#np-tablero .od-item');
    const a = await items.nth(0).locator('.od-item__texto').boundingBox();
    const b = await items.nth(3).boundingBox();
    if (!a || !b) throw new Error('sin caja');
    await page.mouse.move(a.x + 10, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + 10, b.y + b.height * 0.3, { steps: 6 });
    // En pleno arrastre: la tarjeta lleva una transformación (sigue al puntero) y está marcada.
    const movil = page.locator('#np-tablero .od-item.is-arrastrando');
    await expect(movil).toHaveCount(1);
    expect(await movil.evaluate((e) => getComputedStyle(e).transform)).not.toBe('none');
    await page.mouse.up();
    await expect(page.locator('#np-tablero .od-item.is-arrastrando')).toHaveCount(0);
    const despues = await textos(page);
    expect(despues.indexOf(antes[0])).toBeGreaterThanOrEqual(2);
    // Soltada: ya no queda transformación fija (la animación de asentado termina).
    await expect.poll(() => items.nth(despues.indexOf(antes[0])).evaluate((e) => /** @type {HTMLElement} */ (e).style.transform)).toBe('');
});

test('pulsar un botón no inicia un arrastre', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    await page.locator('#np-tablero .od-item').nth(2).getByRole('button', { name: /Subir/ }).click();
    await expect(page.locator('#np-tablero .od-item.is-arrastrando')).toHaveCount(0);
});

test('las flechas arriba y abajo mueven la tarjeta con el foco en su botón', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    const boton = page.locator('#np-tablero .od-item').nth(1).getByRole('button', { name: /Subir/ });
    await boton.focus();
    await page.keyboard.press('ArrowUp');
    expect((await textos(page))[0]).toBe(antes[1]);
    await expect(page.locator('#np-tablero .od-item').nth(0).getByRole('button', { name: /Subir/ })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    expect((await textos(page))[1]).toBe(antes[1]);
});

test('los extremos de la lista dicen qué va arriba y qué va abajo en cada categoría', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, HISTORIA);
    await expect(page.locator('#np-extremo-arriba')).toContainText('Más antiguo');
    await expect(page.locator('#np-extremo-abajo')).toContainText('Más reciente');
    await page.locator('#np-reiniciar').click();
    await empezar(page, 'Departamentos por tamaño');
    await expect(page.locator('#np-extremo-arriba')).toContainText('Más grande');
    await expect(page.locator('#np-extremo-abajo')).toContainText('Más pequeño');
});

test('con movimiento reducido el arrastre y las flechas funcionan igual', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    const items = page.locator('#np-tablero .od-item');
    const a = await items.nth(0).locator('.od-item__texto').boundingBox();
    const b = await items.nth(2).boundingBox();
    if (!a || !b) throw new Error('sin caja');
    await page.mouse.move(a.x + 10, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + 10, b.y + b.height * 0.8, { steps: 6 });
    await page.mouse.up();
    expect((await textos(page)).indexOf(antes[0])).toBeGreaterThan(0);
});
