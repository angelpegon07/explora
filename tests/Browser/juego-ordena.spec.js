// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Ordena la historia» (secuenciar, «Línea del tiempo viva» 2026-12-14): recorrido, tarjetas por nivel (4/6/8), AZAR entre
 * partidas sin empates, reordenar con botones, teclado y puntero (en fila: eje X), comprobación con corazones, pista, tren
 * final, accesibilidad y pantalla estrecha (en columna: eje Y).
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
            await page.locator('#np-tablero .od-item').nth(k).getByRole('button', { name: /Mover antes/ }).click();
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
    // Antes de los resultados el tren recorre la cuerda e ilumina cada tarjeta.
    await expect(page.locator('#np-tablero .od-item.is-luz')).toHaveCount(4, { timeout: 8000 });
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 12000 });
    // Sin panel «¡Juego terminado!» (la ventana final ya tiene «Jugar de nuevo»); el tablero terminado queda de fondo.
    await expect(page.locator('#seccion-resultados')).toBeHidden();
    await expect(page.locator('#seccion-juego')).toBeVisible();
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('Prueba');
    await page.locator('#grado_jugador').selectOption({ index: 1 });
    await page.locator('#btnGuardar').click();
    await expect.poll(() => cuerpo).not.toBeNull();
    expect(cuerpo.juego).toBe('Ordena la historia');
    expect(cuerpo.nivel).toBe('Principiante');
    expect(cuerpo.categoria).toBe(HISTORIA);
    expect(cuerpo.puntaje).toBe(40);
});

test('Principiante muestra 4 tarjetas, Intermedio 6 y Experto 8', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Creación de departamentos', 'Principiante');
    await expect(page.locator('#np-tablero .od-item')).toHaveCount(4);
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    await empezar(page, 'Ríos por longitud', 'Intermedio');
    await expect(page.locator('#np-tablero .od-item')).toHaveCount(6);
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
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
        await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    }
});

test('dos partidas seguidas con el mismo nivel y categoría muestran hitos distintos', async ({ page }) => {
    await page.goto(URL);
    const vistos = [];
    for (let i = 0; i < 4; i++) {
        await empezar(page);
        vistos.push(await textos(page));
        await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    }
    for (let i = 1; i < vistos.length; i++) {
        // Banco de 37 hechos y 4 por partida: sin repetir lo de la partida anterior no puede coincidir ninguno.
        expect(vistos[i].filter((x) => vistos[i - 1].includes(x)), `partida ${i}`).toEqual([]);
    }
});

test('se reordena con botones y con teclado, y se anuncia la posición', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    await page.locator('#np-tablero .od-item').nth(1).getByRole('button', { name: /Mover antes/ }).focus();
    await page.keyboard.press('Enter');
    const despues = await textos(page);
    expect(despues[0]).toBe(antes[1]);
    expect(despues[1]).toBe(antes[0]);
    await expect(page.locator('#np-estado')).toContainText('posición 1 de 4');
    await expect(page.locator('#np-estado')).toHaveAttribute('aria-live', 'polite');
    // El foco sigue en el botón de la tarjeta que se movió.
    await expect(page.locator('#np-tablero .od-item').nth(0).getByRole('button', { name: /Mover antes/ })).toBeFocused();
});

test('arrastrar con el puntero reordena', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    const items = page.locator('#np-tablero .od-item');
    const a = await items.nth(0).locator('.od-item__asa').boundingBox();
    const b = await items.nth(2).boundingBox();
    if (!a || !b) throw new Error('sin caja');
    // En fila: se arrastra a lo largo de la cuerda (eje X).
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.8, a.y + a.height / 2, { steps: 8 });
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
    await expect(page.locator('#np-estado')).toContainText(/Bien colocadas: \d de 4/);
    await expect(page.locator('#np-tablero .od-item.is-ok, #np-tablero .od-item.is-bad')).toHaveCount(4);
    await expect(page.locator('#od-corazones .od-corazon.is-roto')).toHaveCount(1);
    await expect(page.locator('#seccion-resultados')).toBeHidden();
    // «Comprobar» se desactiva mientras se voltean las tarjetas; Playwright espera a que vuelva a estar activo.
    await page.locator('#np-comprobar').click();
    await page.locator('#np-comprobar').click();
    // Sin corazones: las tarjetas se cuelgan solas en el orden correcto con su dato y luego salen los resultados.
    await expect(page.locator('#np-tablero .od-item.is-solucion')).toHaveCount(4);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 12000 });
    await expect(page.locator('#np-resultado-texto')).toContainText('El orden correcto era');
});

test('reiniciar y jugar de nuevo no deja estado de la partida anterior', async ({ page }) => {
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.goto(URL);
    await empezar(page);
    await page.locator('#np-comprobar').click(); // 1 fallo
    await expect(page.locator('#od-corazones .od-corazon.is-roto')).toHaveCount(1);
    // «Reiniciar» del encabezado: otra partida con la misma categoría y nivel, sin pasar por las tarjetas.
    await page.locator('#btn-reiniciar').click();
    await expect(page.locator('#hud-stats')).toContainText('Intentos 0 de');
    await expect(page.locator('#np-tablero .od-item.is-ok, #np-tablero .od-item.is-bad')).toHaveCount(0);
    await expect(page.locator('#od-corazones .od-corazon.is-roto')).toHaveCount(0);
    await expect(page.locator('#od-pista')).toBeEnabled();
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
    const y = a.y + a.height / 2;
    await page.mouse.move(a.x + 10, y);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.3, y, { steps: 6 });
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
    await page.locator('#np-tablero .od-item').nth(2).getByRole('button', { name: /Mover antes/ }).click();
    await expect(page.locator('#np-tablero .od-item.is-arrastrando')).toHaveCount(0);
});

test('las flechas mueven la tarjeta con el foco en su botón (← ↑ antes, → ↓ después)', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const antes = await textos(page);
    const boton = page.locator('#np-tablero .od-item').nth(1).getByRole('button', { name: /Mover antes/ });
    await boton.focus();
    await page.keyboard.press('ArrowLeft');
    expect((await textos(page))[0]).toBe(antes[1]);
    await expect(page.locator('#np-tablero .od-item').nth(0).getByRole('button', { name: /Mover antes/ })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    expect((await textos(page))[1]).toBe(antes[1]);
    await page.keyboard.press('ArrowUp');
    expect((await textos(page))[0]).toBe(antes[1]);
    await page.keyboard.press('ArrowDown');
    expect((await textos(page))[1]).toBe(antes[1]);
});

test('los extremos de la lista dicen qué va arriba y qué va abajo en cada categoría', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, HISTORIA);
    await expect(page.locator('#np-extremo-arriba')).toContainText('Más antiguo');
    await expect(page.locator('#np-extremo-abajo')).toContainText('Más reciente');
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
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
    await page.mouse.move(b.x + b.width * 0.8, a.y + a.height / 2, { steps: 6 });
    await page.mouse.up();
    expect((await textos(page)).indexOf(antes[0])).toBeGreaterThan(0);
});

// ---------------------------------------------------------------------------------------------------------------------
// «Línea del tiempo viva» (2026-12-14): sin empates, pista, volteo con el dato, cuerda vertical en pantallas estrechas.
// ---------------------------------------------------------------------------------------------------------------------
test('nunca salen juntas dos tarjetas con el mismo dato ni a menos de la separación de la categoría', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto(URL);
    const banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    for (const categoria of ['Creación de departamentos', 'Capitales por altitud', 'Ríos por longitud']) {
        const c = banco[categoria];
        for (let i = 0; i < 5; i++) {
            await empezar(page, categoria, 'Experto');
            const valores = (await textos(page)).map((t) => c.items.find((x) => x.texto === t).valor).sort((a, b) => a - b);
            expect(valores).toHaveLength(8);
            for (let k = 1; k < valores.length; k++) {
                expect(valores[k] - valores[k - 1], `${categoria}: ${valores.join(', ')}`).toBeGreaterThanOrEqual(c.separacion);
            }
            await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
        }
    }
});

test('comprobar voltea las tarjetas: las bien puestas muestran su dato y las mal puestas vuelven a su cara', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Ciudades por población', 'Principiante');
    await page.locator('#np-comprobar').click();
    await expect(page.locator('#np-comprobar')).toBeDisabled();
    await expect(page.locator('#np-tablero .od-item.is-volteada')).toHaveCount(4);
    await expect(page.locator('#np-tablero .od-item.is-volteada .od-item__valor').first()).toContainText(/hab\./);
    await expect(page.locator('#np-comprobar')).toBeEnabled({ timeout: 6000 });
    const malas = await page.locator('#np-tablero .od-item.is-bad').count();
    await expect(page.locator('#np-tablero .od-item.is-volteada')).toHaveCount(4 - malas);
});

test('la pista cuelga una tarjeta en su sitio, muestra su dato, se gasta y resta 5 puntos', async ({ page }) => {
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.goto(URL);
    await empezar(page, HISTORIA, 'Intermedio');
    await page.locator('#od-pista').click();
    const pista = page.locator('#np-tablero .od-item.is-pista');
    await expect(pista).toHaveCount(1);
    await expect(pista).toHaveClass(/is-volteada/);
    await expect(page.locator('#od-pista')).toBeDisabled();
    await expect(page.locator('#np-estado')).toContainText('Pista');
    const t = await textos(page);
    const meta = await ordenCorrecto(page, HISTORIA, t);
    const texto = await pista.locator('.od-item__texto').textContent();
    expect(t.indexOf(texto)).toBe(meta.indexOf(texto));
    // Todo ordenado con una pista: 6 × 10 − 5.
    await resolver(page, HISTORIA);
    await page.locator('#np-comprobar').click();
    await expect(page.locator('#hud-stats')).toContainText('55');
});

test('en pantalla estrecha la cuerda va en vertical y se reordena con los botones', async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto(URL);
    await empezar(page, 'Picos y volcanes por altura', 'Intermedio');
    const cajas = await page.locator('#np-tablero .od-item').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
    for (let i = 1; i < cajas.length; i++) expect(cajas[i]).toBeGreaterThan(cajas[i - 1]);
    const antes = await textos(page);
    await page.locator('#np-tablero .od-item').nth(1).getByRole('button', { name: /Mover antes/ }).click();
    expect((await textos(page))[0]).toBe(antes[1]);
});
