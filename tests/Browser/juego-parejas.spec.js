// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Parejas» (memoria): recorrido, número de tarjetas por nivel, AZAR entre partidas, teclado, accesibilidad y móvil.
 * La API de resultados y el ranking se INTERCEPTAN (no se escribe nada en la base).
 */
const URL = '/juegos/juegos/parejas/';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
});

/**
 * Elige categoría (por nombre) y nivel y espera el tablero. Con `jugar` (por defecto) espera también a que acabe la fase
 * de memorizar (las cartas se ven 5 s y se voltean: data-fase="juego"); sin él, solo a que estén las cartas.
 */
async function empezar(page, categoria = 'Departamentos y capitales', nivel = 'Principiante', jugar = true) {
    await page.getByRole('button', { name: new RegExp(categoria) }).click();
    await page.getByRole('button', { name: new RegExp(nivel) }).click();
    await expect(page.locator('#np-tablero .pj-carta').first()).toBeVisible();
    if (jugar) { await expect(page.locator('#np-tablero[data-fase="juego"]')).toHaveCount(1, { timeout: 12000 }); }
}

/** Textos de TODAS las tarjetas (están en el DOM aunque estén boca abajo). */
async function textos(page) {
    return page.locator('#np-tablero .pj-carta__texto').allTextContents();
}

/** Resuelve la partida: para cada par (a, b) del banco real abre las dos tarjetas que lo forman. */
async function resolver(page) {
    const banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    const cat = await page.locator('#np-contexto').textContent();
    const pares = banco[(cat || '').split(' · ')[1]];
    const cartas = page.locator('#np-tablero .pj-carta');
    const n = await cartas.count();
    const t = await textos(page);
    for (const p of pares) {
        const i = t.indexOf(p.a), j = t.indexOf(p.b);
        if (i < 0 || j < 0) continue;
        await cartas.nth(i).click();
        await cartas.nth(j).click();
    }
    expect(n).toBeGreaterThan(0);
}

test('recorrido completo guarda el resultado con juego «Parejas»', async ({ page }) => {
    let cuerpo = null;
    await page.route('**/api/v1/resultados', (route) => {
        cuerpo = route.request().postDataJSON();
        return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(URL);
    await empezar(page);
    await resolver(page);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#seccion-resultados')).toBeHidden();
    await expect(page.locator('#np-resultado-texto')).toContainText('6 parejas');
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('Prueba');
    await page.locator('#grado_jugador').selectOption({ index: 1 });
    await page.locator('#btnGuardar').click();
    await expect.poll(() => cuerpo).not.toBeNull();
    expect(cuerpo.juego).toBe('Parejas');
    expect(cuerpo.nivel).toBe('Principiante');
    expect(cuerpo.categoria).toBe('Departamentos y capitales');
    expect(cuerpo.puntaje).toBe(60);
});

test('Principiante muestra 12 tarjetas, Intermedio 16 y Experto 20', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Departamentos y capitales', 'Principiante', false);
    await expect(page.locator('#np-tablero .pj-carta')).toHaveCount(12);
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    await empezar(page, 'Ciudades y departamentos', 'Intermedio', false);
    await expect(page.locator('#np-tablero .pj-carta')).toHaveCount(16);
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    await empezar(page, 'Ciudades y departamentos', 'Experto', false);
    await expect(page.locator('#np-tablero .pj-carta')).toHaveCount(20);
});

test('dos partidas seguidas con el mismo nivel y categoría no repiten parejas ni posiciones', async ({ page }) => {
    await page.goto(URL);
    const vistos = [];
    for (let i = 0; i < 4; i++) {
        await empezar(page, undefined, undefined, false);
        const t = await textos(page);
        vistos.push(t);
        await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    }
    for (let i = 1; i < vistos.length; i++) {
        // Banco de 31 parejas y 6 por partida: con la memoria de la partida anterior no puede repetirse ninguna carta.
        const comunes = vistos[i].filter((x) => vistos[i - 1].includes(x));
        expect(comunes, `partida ${i} repite tarjetas de la anterior`).toEqual([]);
        expect(vistos[i].join('|')).not.toBe(vistos[i - 1].join('|'));
    }
});

test('la memoria de azar sobrevive a recargar la página', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, undefined, undefined, false);
    const antes = await textos(page);
    await page.reload();
    await empezar(page, undefined, undefined, false);
    const despues = await textos(page);
    expect(despues.filter((x) => antes.includes(x))).toEqual([]);
});

test('sin localStorage el juego sigue funcionando', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } });
    });
    await page.goto(URL);
    await page.locator('#fs-no').click(); // sin localStorage no se puede recordar «No volver a preguntar»: el aviso aparece
    await page.getByRole('button', { name: /Departamentos y capitales/ }).click();
    await page.getByRole('button', { name: /Principiante/ }).click();
    await expect(page.locator('#np-tablero .pj-carta')).toHaveCount(12);
});

test('un fallo resta puntos, se oculta de nuevo y un doble clic no cuenta dos veces', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    const t = await textos(page);
    const pares = banco['Departamentos y capitales'];
    const A = pares.find((p) => t.includes(p.a));
    const B = pares.find((p) => t.includes(p.a) && p.id !== A.id && t.includes(p.b));
    const cartas = page.locator('#np-tablero .pj-carta');
    await cartas.nth(t.indexOf(A.a)).dblclick(); // doble clic: una sola apertura
    await cartas.nth(t.indexOf(B.b)).click();
    await expect(page.locator('#np-estado')).toContainText('no van juntos');
    await expect(page.locator('#np-puntaje')).toHaveText('0');
    await expect(page.locator('#np-tablero .pj-carta[aria-pressed="true"]')).toHaveCount(0, { timeout: 3000 });
});

test('se juega con teclado y se anuncia en aria-live', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    await page.keyboard.press('Enter'); // la primera tarjeta ya tiene el foco
    await expect(page.locator('#np-tablero .pj-carta[aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator('#np-estado')).toHaveAttribute('aria-live', 'polite');
});

test('un único h1, HUD con puntaje y reloj, y sin desborde a 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(URL);
    await empezar(page, 'Ciudades y departamentos', 'Experto', false);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#hud-stats')).toBeVisible();
    await expect(page.locator('#np-reloj')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('movimiento reducido: la tarjeta abierta muestra su texto sin giro', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL);
    await empezar(page);
    const c = page.locator('#np-tablero .pj-carta').first();
    await c.click();
    await expect(c.locator('.pj-carta__texto')).toBeVisible();
    expect(await c.locator('.pj-carta__cara').evaluate((e) => getComputedStyle(e).transform)).toBe('none');
});

test('al empezar se ven todas las cartas 5 segundos, no se pueden abrir y luego se voltean', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Departamentos y capitales', 'Principiante', false);
    const tablero = page.locator('#np-tablero');
    const abiertas = page.locator('#np-tablero .pj-carta[aria-pressed="true"]');
    await expect(tablero).toHaveAttribute('data-fase', 'memoriza');
    await expect(abiertas).toHaveCount(12, { timeout: 3000 });
    await expect(page.locator('#np-estado')).toContainText('Memoriza');
    await page.locator('#np-tablero .pj-carta').first().click(); // bloqueada: no cuenta como jugada
    await expect(page.locator('#np-puntaje')).toHaveText('0');
    await expect(tablero).toHaveAttribute('data-fase', 'juego', { timeout: 9000 });
    await expect(abiertas).toHaveCount(0);
    await expect(page.locator('#np-estado')).toContainText('A jugar');
});

test('las categorías de croquis dibujan la silueta del departamento', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Departamentos y su croquis', 'Principiante', false);
    await expect(page.locator('#np-tablero .pj-carta--croquis')).toHaveCount(6);
    await expect(page.locator('#np-tablero .pj-croquis path').first()).toBeAttached();
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    await empezar(page, 'Capitales y su croquis', 'Principiante', false);
    await expect(page.locator('#np-tablero .pj-carta--croquis')).toHaveCount(6);
});
