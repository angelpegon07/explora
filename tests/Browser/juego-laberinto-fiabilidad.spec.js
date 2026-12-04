// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Fiabilidad de «Navega y aprende» (laberinto): una pregunta no puede contarse dos veces, las flechas no desplazan la página
 * y preguntas y mapas salen al azar SIN repetir los de la partida anterior (EvAzar). JS: juegos/juegos/laberinto/js/js2.js.
 * No escribe en la base: la API se intercepta.
 */
const URL = '/juegos/juegos/laberinto/';

/** @param {import('@playwright/test').Page} page */
async function preparar(page) {
    await page.addInitScript(() => { try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ } });
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

/** @param {import('@playwright/test').Page} page */
async function empezar(page) {
    await expect(page.locator('#miModal2')).toBeVisible({ timeout: 15_000 });
    await page.locator('#categorias_container button').first().click();
    await expect(page.locator('#miModal')).toBeVisible();
    await page.locator('#miModal .card_nivel').first().click();
    await expect(page.locator('#miModal')).toBeHidden();
    await expect(page.locator('#mapa tr')).toHaveCount(21);
}

test('laberinto: una pregunta solo se cuenta una vez aunque se pulse varias veces o se cambie de opción', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    await page.evaluate(() => { /** @type {any} */ (window).mostrar_pregunta(); });
    const opciones = page.locator('.btn_opcion');
    await expect(opciones).toHaveCount(4);
    await opciones.first().click();
    await opciones.first().click({ force: true }).catch(() => {});
    await opciones.nth(1).click({ force: true }).catch(() => {});
    await page.evaluate(() => { document.querySelectorAll('.btn_opcion').forEach((b) => /** @type {HTMLElement} */ (b).click()); });
    expect(await page.evaluate(() => /** @type {any} */ (window).eval('contador_preguntas'))).toBe(1);
    await expect(opciones.first()).toBeDisabled();
    const total = Number(await page.locator('#marcador1').innerText()) + Number(await page.locator('#marcador2').innerText());
    expect(total).toBe(1);
});

test('laberinto: las flechas no desplazan la página mientras se juega (y no se bloquean antes de empezar)', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    const tecla = () => page.evaluate(() => {
        const e = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
        document.dispatchEvent(e);
        return e.defaultPrevented;
    });
    expect(await tecla()).toBe(false); // sin partida en marcha no se intercepta
    await page.locator('#play_pause').click();
    expect(await tecla()).toBe(true);
});

test('laberinto: las 6 preguntas de cada partida cambian respecto a la anterior (misma categoría y nivel)', async ({ page }) => {
    test.setTimeout(90_000);
    await preparar(page);
    /** @type {string[][]} */
    const partidas = [];
    for (let i = 0; i < 6; i++) {
        await page.goto(URL);
        await empezar(page);
        const textos = await page.evaluate(() => /** @type {any} */ (window).eval('preguntas_array.map(function (p) { return p.pregunta; })'));
        expect(textos).toHaveLength(6);
        expect(new Set(textos).size).toBe(6);
        partidas.push(textos);
    }
    for (let i = 1; i < partidas.length; i++) {
        const repetidas = partidas[i].filter((t) => partidas[i - 1].includes(t));
        expect(repetidas, `partida ${i + 1} repite preguntas de la anterior`).toEqual([]);
    }
});

test('laberinto: el mapa de cada partida es distinto del de la anterior', async ({ page }) => {
    test.setTimeout(90_000);
    await preparar(page);
    /** @type {string[]} */
    const mapas = [];
    for (let i = 0; i < 8; i++) {
        await page.goto(URL);
        mapas.push(await page.evaluate(() => JSON.stringify(/** @type {any} */ (window).eval('mapData'))));
    }
    for (let i = 1; i < mapas.length; i++) expect(mapas[i], `partida ${i + 1} repite el mapa`).not.toBe(mapas[i - 1]);
    expect(new Set(mapas).size).toBeGreaterThan(2);
});

test('laberinto: el puntaje va de 0 a 1000 según aciertos y rapidez', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const p = (/** @type {number} */ a, /** @type {number} */ s) => page.evaluate(([a2, s2]) => /** @type {any} */ (window).calcularPuntaje(a2, 6, s2), [a, s]);
    expect(await p(6, 0)).toBe(1000);
    expect(await p(6, 300)).toBe(800);
    expect(await p(0, 0)).toBe(0);      // sin aciertos no hay bono por rapidez
    expect(await p(3, 150)).toBe(450);
    expect(await p(6, 9999)).toBe(800); // el tiempo no baja del tope
    expect(await p(6, 100)).toBeGreaterThan(await p(6, 200)); // más rápido, más puntos
    expect(await p(5, 60)).toBeLessThan(await p(6, 60));
});

test('laberinto: el final muestra aciertos de 6, tiempo y puntaje, y guarda ese mismo puntaje', async ({ page }) => {
    test.setTimeout(60_000);
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    await page.evaluate(() => { const w = /** @type {any} */ (window); w.preguntas_correctas = 5; w.contador_juego = 64; w.mostrar_finalJuego(); });
    const texto = page.locator('#pregunta_text');
    await expect(texto).toContainText('5 de 6');
    await expect(texto).toContainText('Tiempo: 01:00');
    await expect(texto).toContainText('Puntaje: 800');
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#final_puntaje')).toHaveText('800');
    await expect(page.locator('#perdio_gano')).toHaveAttribute('src', /gano/);
});

test('laberinto: ganar exige 4 aciertos de 6', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    await page.evaluate(() => { const w = /** @type {any} */ (window); w.preguntas_correctas = 3; w.mostrar_finalJuego(); });
    await expect(page.locator('#perdio_gano')).toHaveAttribute('src', /perdio/);
});

// ---------------------------------------------------------------------------------------------------------------------
// Bloque C: vidas, dificultad por nivel, mapas generados, destino marcado y deslizar el dedo.
// ---------------------------------------------------------------------------------------------------------------------

test('laberinto: los mapas generados siempre son jugables (forma de laberinto, sin salas abiertas, conexión y esquinas libres) y casi nunca se repiten', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const res = await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const mapas = [];
        for (let i = 0; i < 40; i++) mapas.push(w.generarMapaAleatorio());
        const problemas = [];
        mapas.forEach((m, k) => {
            if (m.length !== 21 || m.some((f) => f.length !== 30)) problemas.push(k + ': tamaño');
            if (m[1][0] !== 'W' || m[1][29] !== 'W' || m[19][0] !== 'W' || m[19][29] !== 'W') problemas.push(k + ': esquinas');
            const unaNave = m.join('').split('o').length === 2;
            if (!unaNave) problemas.push(k + ': inicio');
            const fi = m.findIndex((x) => x.includes('o')), ci = m[fi].indexOf('o');
            if (m[0] !== '*'.repeat(30) || m[20] !== '*'.repeat(30)) problemas.push(k + ': borde');
            // Conexión: todas las casillas libres se alcanzan desde la nave.
            const libres = m.join('').split('').filter((c) => c !== '*').length;
            const visto = new Set([fi + ',' + ci]); const pila = [[fi, ci]];
            while (pila.length) {
                const [f, c] = /** @type {number[]} */ (pila.pop());
                for (const [df, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nf = f + df, nc = c + dc;
                    if (nf >= 0 && nf < 21 && nc >= 0 && nc < 30 && m[nf][nc] !== '*' && !visto.has(nf + ',' + nc)) { visto.add(nf + ',' + nc); pila.push([nf, nc]); }
                }
            }
            if (visto.size !== libres) problemas.push(k + ': zona aislada');
            // Es un laberinto, no un campo abierto: ni salas de 3x3 libres ni muy pocos muros.
            for (let f = 1; f <= 17; f++) for (let c = 1; c <= 26; c++) {
                let libre = true;
                for (let a = 0; a < 3 && libre; a++) for (let b = 0; b < 3; b++) if (m[f + a][c + b] === '*') { libre = false; break; }
                if (libre) problemas.push(k + ': sala abierta ' + f + ',' + c);
            }
            let muros = 0; for (let f = 1; f <= 19; f++) for (let c = 1; c <= 28; c++) if (m[f][c] === '*') muros++;
            if (muros / (19 * 28) < 0.35) problemas.push(k + ': muy abierto');
            if ([[1, 1], [19, 1], [1, 28], [19, 28]].some(([f, c]) => m[f][c] === '*')) problemas.push(k + ': esquina tapada');
        });
        return { problemas, distintos: new Set(mapas.map((m) => m.join('|'))).size };
    });
    expect(res.problemas).toEqual([]);
    expect(res.distintos).toBeGreaterThan(35);
});

test('laberinto: un choque quita una vida, protege 3 s y sin vidas termina la partida', async ({ page }) => {
    test.setTimeout(60_000);
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    await page.locator('#play_pause').click();
    const w = (/** @type {string} */ e) => page.evaluate((x) => /** @type {any} */ (window).eval(x), e);
    expect(await w('vidas')).toBe(3);
    await expect(page.locator('#marcador_vidas')).toHaveText('3');
    await w('chocar()');
    expect(await w('vidas')).toBe(2);
    await expect(page.locator('#marcador_vidas')).toHaveText('2');
    await expect(page.locator('#lab-vidas')).toHaveAttribute('aria-label', 'Vidas: 2');
    await expect(page.locator('#player')).toHaveClass(/invulnerable/);
    await w('chocar()'); // protegida: no cuenta
    expect(await w('vidas')).toBe(2);
    await page.waitForTimeout(3300);
    await expect(page.locator('#player')).not.toHaveClass(/invulnerable/);
    await w('chocar()'); await w('invulnerable = false'); await w('chocar()');
    expect(await w('vidas')).toBe(0);
    await expect(page.locator('.texto_final')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.texto_final')).toContainText('sin vidas');
});

test('laberinto: Experto mueve las naves más rápido que Principiante y cada partida empieza con 3 vidas', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await empezar(page); // primer nivel = Principiante
    expect(await page.evaluate(() => /** @type {any} */ (window).eval('VELOCIDAD_NAVES_MS'))).toBe(1500);
    await page.goto(URL);
    await expect(page.locator('#miModal2')).toBeVisible({ timeout: 15_000 });
    await page.locator('#categorias_container button').first().click();
    await page.locator('#miModal .card_nivel').nth(1).click();
    await expect(page.locator('#mapa tr')).toHaveCount(21);
    expect(await page.evaluate(() => /** @type {any} */ (window).eval('VELOCIDAD_NAVES_MS'))).toBe(1000);
    expect(await page.evaluate(() => /** @type {any} */ (window).eval('vidas'))).toBe(3);
    await expect(page.locator('.dragon')).toHaveCount(5);
});

test('laberinto: la esquina de destino está marcada con contorno y dicha en texto', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    const meta = page.locator('#mapa td.aumentar_disminuir');
    await expect(meta).toHaveCount(1);
    await expect(page.locator('#lab-destino')).toContainText(/esquina (superior|inferior) (izquierda|derecha)/);
    const contorno = await meta.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(contorno).toBe('solid');
});

test('laberinto: deslizar el dedo sobre el mapa mueve la nave (solo táctil)', async ({ browser }) => {
    const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 800, height: 600 } });
    const page = await ctx.newPage();
    await preparar(page);
    await page.goto(URL);
    await empezar(page);
    await page.locator('#play_pause').click();
    const pos = () => page.evaluate(() => /** @type {any} */ (window).eval('playerPosition.row + "," + playerPosition.col'));
    const antes = await pos();
    // Se prueba una dirección tras otra hasta que alguna tenga la casilla libre (la nave empieza en una zona abierta).
    const caja = /** @type {{x:number,y:number,width:number,height:number}} */ (await page.locator('#game-container').boundingBox());
    const cx = caja.x + caja.width / 2, cy = caja.y + caja.height / 2;
    const cdp = await ctx.newCDPSession(page);
    for (const [dx, dy] of [[90, 0], [-90, 0], [0, 90], [0, -90]]) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] });
        for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + dx * i / 6, y: cy + dy * i / 6 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(300);
        if ((await pos()) !== antes) break;
    }
    expect(await pos()).not.toBe(antes);
    await ctx.close();
});
