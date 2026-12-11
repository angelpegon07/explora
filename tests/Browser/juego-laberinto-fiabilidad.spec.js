// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Navega y aprende» (laberinto) en el navegador: preguntas, teclado, dedo, láser, mundos, vidas, puntaje y final.
 * Las reglas y los mapas se prueban sin navegador en tests/Unit/js/lab-*.test.mjs. `?lab-prueba=1` expone window.LabDebug.
 * No escribe en la base: la API se intercepta.
 */
const URL = '/juegos/juegos/laberinto/?lab-prueba=1';

/** @param {import('@playwright/test').Page} page */
async function preparar(page) {
    await page.addInitScript(() => { try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ } });
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

/**
 * Abre el juego y elige el primer tema y la nave indicada.
 * @param {import('@playwright/test').Page} page
 * @param {number} [nivel] 0 Principiante, 1 Experto
 */
async function empezar(page, nivel = 0) {
    await page.goto(URL);
    await expect(page.locator('#miModal2')).toBeVisible({ timeout: 15_000 });
    await page.locator('#categorias_container button').first().click();
    await expect(page.locator('#miModal')).toBeVisible();
    await page.locator('#miModal .card_nivel').nth(nivel).click();
    await expect(page.locator('#miModal')).toBeHidden();
    await page.waitForFunction(() => /** @type {any} */ (window).LabDebug?.vista);
}

/**
 * Evalúa con `D` = LabDebug y `P` = la partida.
 * @param {import('@playwright/test').Page} page
 * @param {string} codigo
 */
const lab = (page, codigo) => page.evaluate((c) => new Function('D', 'P', c)(/** @type {any} */ (window).LabDebug, /** @type {any} */ (window).LabDebug.partida), codigo);

test('laberinto: una pregunta solo se cuenta una vez y, al fallar, se enseña la correcta', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    await lab(page, 'D.sinOvnis(); D.llegar();');
    const opciones = page.locator('.btn_opcion');
    await expect(opciones).toHaveCount(4);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
        const w = /** @type {any} */ (window), b = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.btn_opcion')]);
        /** @type {HTMLElement} */ (b.find((x) => !w.jQuery(x).data('correcta'))).click();
        b.forEach((x) => x.click());
    });
    expect(await lab(page, 'return P.respondidas;')).toBe(1);
    await expect(page.locator('#marcador2')).toHaveText('1');
    await expect(page.locator('.respuesta_incorrecta')).toHaveCount(1);
    await expect(page.locator('.respuesta_correcta')).toHaveCount(1);
    await expect(opciones.first()).toBeDisabled();
    await expect.poll(() => lab(page, 'return P.estado;'), { timeout: 6000 }).toBe('jugando');
});

test('laberinto: las flechas mueven la nave sin desplazar la página (y no se bloquean antes de empezar)', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const tecla = () => page.evaluate(() => {
        const e = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
        document.dispatchEvent(e);
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }));
        return e.defaultPrevented;
    });
    expect(await tecla()).toBe(false); // sin partida en marcha no se intercepta
    await page.locator('#play_pause').click();
    await lab(page, 'D.sinOvnis();');
    expect(await tecla()).toBe(true);
    const dir = await lab(page, 'return Object.keys(LabMapas.DIRS).find(d => LabMapas.abierta(P.mapa, P.nave.a, d));');
    const antes = await lab(page, 'return String(P.nave.a);');
    const nombre = { arriba: 'ArrowUp', abajo: 'ArrowDown', izquierda: 'ArrowLeft', derecha: 'ArrowRight' }[/** @type {'arriba'} */ (dir)];
    await page.waitForTimeout(500);
    await page.keyboard.down(nombre); await page.waitForTimeout(300); await page.keyboard.up(nombre);
    expect(await lab(page, 'return String(P.nave.a);')).not.toBe(antes);
});

test('laberinto: Espacio dispara; el ovni explota, reaparece en otro sitio y la munición baja', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    const antes = await lab(page, `
        D.sinOvnis();
        const dir = Object.keys(LabMapas.DIRS).find(d => LabMapas.abierta(P.mapa, P.nave.a, d)), o = P.ovnis[0];
        P.nave.dir = dir; o.a = LabMapas.vecina(P.nave.a, dir); o.de = o.a; o.k = 0; o.estado = 'vivo';
        return String(o.a);`);
    await page.keyboard.press(' ');
    await expect(page.locator('#lab-municion')).toHaveText('2');
    await expect.poll(() => lab(page, 'return P.ovnis[0].estado;')).toBe('fuera');
    await expect.poll(() => lab(page, 'return P.ovnis[0].estado;'), { timeout: 10_000 }).toBe('vivo');
    expect(await lab(page, 'return String(P.ovnis[0].de);')).not.toBe(antes);
    await expect(page.locator('#btn-disparar')).toHaveAccessibleName('Disparar láser. Disparos: 2');
});

test('laberinto: el material cambia al elegir otro mundo en plena partida, que queda en pausa', async ({ page }) => {
    test.setTimeout(90_000);   // sin tarjeta gráfica, repintar los seis mundos ronda los 30 s
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    const antes = await lab(page, 'return P.mapa.join();');
    for (const mundo of ['montana', 'desierto', 'playa', 'pradera', 'aula', 'espacio']) {
        await page.locator('#btn-mundo').click();
        expect(await lab(page, 'return P.estado;')).toBe('pausa');
        await page.locator(`#dlg-mundo .ev-chip[data-world="${mundo}"]`).click();
        await expect.poll(() => lab(page, 'return D.vista.mundo;')).toBe(mundo);
        await page.keyboard.press('Escape');
        await expect(page.locator('#dlg-mundo')).toBeHidden();
    }
    expect(await lab(page, 'return P.mapa.join();')).toBe(antes); // mismo laberinto, otro material
});

test('laberinto: las 6 preguntas y el mapa cambian en cada partida', async ({ page }) => {
    test.setTimeout(90_000);
    await preparar(page);
    /** @type {string[][]} */
    const partidas = [];
    const mapas = new Set();
    for (let i = 0; i < 4; i++) {
        await empezar(page);
        const textos = await page.evaluate(() => /** @type {any} */ (window).LabDebug.preguntas());
        expect(new Set(textos).size).toBe(6);
        partidas.push(textos);
        mapas.add(await lab(page, 'return P.mapa.join();'));
    }
    for (let i = 1; i < partidas.length; i++) {
        expect(partidas[i].filter((t) => partidas[i - 1].includes(t)), `partida ${i + 1} repite preguntas de la anterior`).toEqual([]);
    }
    expect(mapas.size).toBe(4);
});

test('laberinto: el final muestra aciertos, tiempo y puntaje, y guarda ese mismo puntaje', async ({ page }) => {
    test.setTimeout(60_000);
    await preparar(page);
    await empezar(page);
    await lab(page, 'D.terminar(5, 60);');
    const texto = page.locator('#pregunta_text');
    await expect(texto).toContainText('5 de 6');
    await expect(texto).toContainText('Tiempo: 01:00');
    await expect(texto).toContainText('Puntaje: 800');
    await expect(page.locator('#perdio_gano')).toHaveAttribute('src', /gano/);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#final_puntaje')).toHaveText('800');
});

test('laberinto: ganar exige 4 aciertos de 6', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await lab(page, 'D.terminar(3, 60);');
    await expect(page.locator('#perdio_gano')).toHaveAttribute('src', /perdio/);
});

test('laberinto: un choque quita una vida, protege la nave y sin vidas termina la partida', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    await lab(page, 'D.sinOvnis(); P.chocar(); P.chocar();'); // el segundo, con la nave protegida, no cuenta
    await expect(page.locator('#marcador_vidas')).toHaveText('2');
    await expect(page.locator('#lab-vidas')).toHaveAttribute('aria-label', 'Vidas: 2');
    await lab(page, 'P.avanzar(3100); P.chocar(); P.avanzar(3100); P.chocar();');
    await expect(page.locator('.texto_final')).toContainText('sin vidas', { timeout: 10_000 });
});

test('laberinto: Experto trae 5 ovnis más rápidos que los 4 de Principiante, y el destino se dice en texto', async ({ page }) => {
    await preparar(page);
    await empezar(page, 1);
    expect(await lab(page, 'return [P.nombreNivel, P.ovnis.length, P.vidas].join();')).toBe('Experto,5,3');
    await expect(page.locator('#lab-destino')).toContainText(/esquina (superior|inferior) (izquierda|derecha)/);
    await empezar(page, 0);
    expect(await lab(page, 'return [P.nombreNivel, P.ovnis.length, P.vidas].join();')).toBe('Principiante,4,3');
});

test('laberinto: el silencio se recuerda entre partidas', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const boton = page.locator('#btn-sonido');
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    await boton.click();
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await empezar(page);
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
});

test('laberinto: deslizar el dedo mueve la nave y un toque corto dispara (solo táctil)', async ({ browser }) => {
    const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 375, height: 812 } });
    const page = await ctx.newPage();
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    await lab(page, 'D.sinOvnis();');
    const caja = /** @type {{x:number,y:number,width:number,height:number}} */ (await page.locator('#lab-juego').boundingBox());
    const x = caja.x + caja.width / 2, y = caja.y + caja.height / 2;
    const cdp = await ctx.newCDPSession(page);
    const toque = (/** @type {string} */ type, /** @type {{x:number,y:number}[]} */ touchPoints) => cdp.send('Input.dispatchTouchEvent', { type: /** @type {any} */ (type), touchPoints });
    await toque('touchStart', [{ x, y }]); await toque('touchEnd', []);
    await expect(page.locator('#lab-municion')).toHaveText('2');
    const antes = await lab(page, 'return String(P.nave.a);');
    const dir = await lab(page, 'return Object.keys(LabMapas.DIRS).find(d => LabMapas.abierta(P.mapa, P.nave.a, d));');
    const [dx, dy] = { arriba: [0, -90], abajo: [0, 90], izquierda: [-90, 0], derecha: [90, 0] }[/** @type {'arriba'} */ (dir)];
    await toque('touchStart', [{ x, y }]);
    for (let i = 1; i <= 6; i++) await toque('touchMove', [{ x: x + dx * i / 6, y: y + dy * i / 6 }]);
    await page.waitForTimeout(300);
    await toque('touchEnd', []);
    expect(await lab(page, 'return String(P.nave.a);')).not.toBe(antes);
    await ctx.close();
});

test('laberinto: la nave trae la pregunta desde la izquierda, se detiene en el centro y sale por la derecha; el fondo oscurece al llegar', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    // Se anota en cada cuadro dónde está el conjunto y cuánto ha oscurecido el fondo.
    await page.evaluate(() => {
        const w = /** @type {any} */ (window), q = /** @type {HTMLElement} */ (document.getElementById('pregunta')), c = /** @type {HTMLElement} */ (document.querySelector('.contenedor_pregunta'));
        w.viaje = [];
        (function f() {
            const s = getComputedStyle(q), r = c.getBoundingClientRect(), m = /rgba\(.*, ([\d.]+)\)/.exec(s.backgroundColor);
            if (s.visibility === 'visible') w.viaje.push({ centro: (r.left + r.right) / 2 / innerWidth, oscuro: m ? Number(m[1]) : 1 });
            requestAnimationFrame(f);
        })();
    });
    await lab(page, 'D.sinOvnis(); D.llegar();');
    await page.waitForTimeout(2600);
    const entrada = await page.evaluate(() => /** @type {any} */ (window).viaje.splice(0));
    expect(entrada[0].centro).toBeLessThan(0);
    expect(entrada[0].oscuro).toBeLessThan(0.05);
    expect(entrada.at(-1).centro).toBeCloseTo(0.5, 1);
    expect(entrada.at(-1).oscuro).toBeGreaterThan(0.4);
    await page.evaluate(() => { const w = /** @type {any} */ (window); /** @type {HTMLElement} */ ([...document.querySelectorAll('.btn_opcion')].find((x) => w.jQuery(x).data('correcta'))).click(); });
    await expect.poll(() => lab(page, 'return P.estado;'), { timeout: 6000 }).toBe('jugando');
    await expect(page.locator('#pregunta')).not.toHaveClass(/is-saliendo/);
    const salida = await page.evaluate(() => /** @type {any} */ (window).viaje);
    expect(Math.max(...salida.map((/** @type {any} */ v) => v.centro))).toBeGreaterThan(1);
    expect(Math.min(...salida.map((/** @type {any} */ v) => v.centro))).toBeGreaterThan(0.4); // nunca retrocede
});

test('laberinto: tras la última pregunta, el resumen también entra desde la izquierda (la nave no vuelve marcha atrás)', async ({ page }) => {
    test.setTimeout(60_000);
    await preparar(page);
    await empezar(page);
    await page.locator('#play_pause').click();
    await lab(page, 'D.sinOvnis(); P.respondidas = 5; D.llegar();');
    await expect(page.locator('.btn_opcion').first()).toBeVisible();
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const w = /** @type {any} */ (window); /** @type {HTMLElement} */ ([...document.querySelectorAll('.btn_opcion')].find((x) => w.jQuery(x).data('correcta'))).click(); });
    // Dónde está la tarjeta en cada cuadro desde que el resumen empieza a entrar.
    const centros = await page.evaluate(() => new Promise((listo) => {
        const c = /** @type {HTMLElement} */ (document.querySelector('.contenedor_pregunta')), lista = /** @type {number[]} */ ([]);
        let salio = false, fin = 0;
        (function f() {
            const r = c.getBoundingClientRect(), abierta = !!document.querySelector('#pregunta.is-abierta');
            if (!abierta) salio = true;
            if (salio && abierta) { fin = fin || performance.now() + 1800; lista.push((r.left + r.right) / 2 / innerWidth); }
            if (fin && performance.now() > fin) listo(lista); else requestAnimationFrame(f);
        })();
    }));
    await expect(page.locator('#pregunta_text')).toContainText('de 6 preguntas');
    expect(centros[0]).toBeLessThan(0.2);
    expect(Math.max(...centros)).toBeLessThan(0.6);
    expect(centros.at(-1)).toBeCloseTo(0.5, 1);
});

test('laberinto: el fondo SVG tiene figuras de cada mundo y reacciona a una explosión; con movimiento reducido queda quieto', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const figuras = () => page.evaluate(() => document.querySelector('.lab-fondo > g')?.innerHTML.replace(/transform="[^"]*"/g, '') ?? '');
    const antes = await figuras();
    expect(antes.length).toBeGreaterThan(100);
    await page.evaluate(() => /** @type {any} */ (window).EVJuego.setMundo('playa'));
    await expect.poll(figuras).not.toBe(antes);
    await page.locator('#play_pause').click();
    await lab(page, `D.sinOvnis();
        const dir = Object.keys(LabMapas.DIRS).find(d => LabMapas.abierta(P.mapa, P.nave.a, d)), o = P.ovnis[0];
        P.nave.dir = dir; o.a = LabMapas.vecina(P.nave.a, dir); o.de = o.a; o.k = 0; o.estado = 'vivo'; P.disparar();`);
    await expect.poll(() => page.locator('.lab-fondo circle[stroke*="255,210,110"]').count()).toBeGreaterThan(0); // onda expansiva

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await empezar(page);
    const sitio = () => page.evaluate(() => document.querySelector('.lab-fondo g g')?.getAttribute('transform'));
    const quieta = await sitio();
    await page.waitForTimeout(400);
    expect(await sitio()).toBe(quieta);
});

test('laberinto: con una carga lenta el HUD y el paisaje ya salen en su sitio y las tarjetas se abren vestidas', async ({ page }) => {
    await preparar(page);
    /** @type {() => void} */
    let soltar = () => {};
    const espera = new Promise((r) => { soltar = () => r(null); });
    await page.route('**/phaser.min.js*', async (route) => { await espera; await route.continue(); });
    await page.goto(URL, { waitUntil: 'commit' });

    // Phaser sigue bajando: ningún script del juego ha corrido todavía.
    const jugar = page.locator('header#hud #hud-stats #play_pause');
    await expect(jugar).toBeVisible();
    await expect(jugar).toHaveCSS('background-image', 'none');
    await expect(page.locator('#hud-stats #marcador1')).toHaveCSS('background-image', 'none');
    await expect(page.locator('#hud-sub')).toHaveText('Mundo Espacio');
    await expect(page.locator('#mundo-fondo')).toHaveCSS('background-image', /laberinto\/css\/fondo\.webp/);
    expect(await page.evaluate(() => 'LabEscena' in window)).toBe(false);

    soltar();
    // En cuanto se ve el diálogo, el material del mundo ya está puesto.
    await page.waitForFunction(() => document.getElementById('miModal2')?.classList.contains('show'));
    expect(await page.locator('#contenido-principal').evaluate((el) => el.style.getPropertyValue('--lab-tarjeta'))).toContain('blob:');
});
