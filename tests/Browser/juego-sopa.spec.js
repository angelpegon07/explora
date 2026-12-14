// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Sopa de letras «vestida» (sopa_letras) en el navegador: HUD desde el servidor, trazo sobre las palabras, efectos, fondo vivo,
 * material del mundo y cursores. Diseño: docs/superpowers/specs/2026-12-12-sopa-letras-vestida-design.md.
 * `?sl-prueba=1` expone window.SlDebug. No escribe en la base: la API se intercepta.
 */
const URL = '/juegos/juegos/sopa_letras/';

/** Sin aviso de pantalla completa y con la API interceptada (no se escribe en la base). */
/** @param {import('@playwright/test').Page} page */
async function preparar(page) {
    await page.addInitScript(() => { try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); localStorage.setItem('ev-theme', 'light'); } catch (e) { /* sin storage */ } });
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

test('sopa: el temporizador ya viene dentro del HUD en el HTML del servidor', async ({ page, request }) => {
    const html = await (await request.get(URL)).text();
    const hud = html.slice(html.indexOf('id="hud-stats"'), html.indexOf('</header>'));
    expect(hud).toContain('id="contador"');
    expect(html).not.toContain('data-hud-pieza');
    await preparar(page);
    await page.goto(URL);
    await expect(page.locator('#hud-stats #contador')).toBeVisible();
});

/**
 * Abre la sopa (saludo ya visto), elige la categoría `n` y el nivel Principiante, y espera a la rejilla.
 * @param {import('@playwright/test').Page} page
 * @param {number} [n] índice de la categoría
 */
async function empezar(page, n = 0) {
    await page.addInitScript(() => { try { localStorage.setItem('ev-sopa-saludo', '1'); } catch (e) { /* sin storage */ } });
    await page.goto(URL + '?sl-prueba=1');
    await expect(page.locator('#categoriaModal')).toBeVisible({ timeout: 15_000 });
    await page.locator('#categoriaModal .jv-choice--cat').nth(n).click();
    await expect(page.locator('#nivelModal')).toBeVisible();
    await page.locator('#nivelModal .nivel-container').first().click();
    await expect(page.locator('#nivelModal')).toBeHidden();
    await expect(page.locator('#juego .puzzleSquare').first()).toBeVisible({ timeout: 5000 });
}

/** Palabras sin encontrar con sus casillas, como [{palabra, celdas: [[x, y], …]}]. */
/** @param {import('@playwright/test').Page} page */
function soluciones(page) {
    return page.evaluate(() => /** @type {any} */ (window).SlDebug.soluciones().map((/** @type {any} */ s) => ({
        palabra: s.palabra, celdas: s.casillas.map((/** @type {Element} */ c) => [Number(c.getAttribute('x')), Number(c.getAttribute('y'))]),
    })));
}

/**
 * Arrastra con el ratón de la primera a la última casilla pasando por todas.
 * @param {import('@playwright/test').Page} page
 * @param {number[][]} celdas
 */
async function arrastrar(page, celdas) {
    const centro = async (/** @type {number[]} */ [x, y]) => {
        const r = await page.locator(`#juego .puzzleSquare[x="${x}"][y="${y}"]`).boundingBox();
        if (!r) throw new Error('sin casilla');
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const a = await centro(celdas[0]);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (const c of celdas.slice(1)) { const p = await centro(c); await page.mouse.move(p.x, p.y, { steps: 3 }); }
    await page.mouse.up();
}

test('sopa: al encontrar una palabra se emite sl:encontrada con sus casillas en orden', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        w.__eventos = [];
        document.addEventListener('sl:encontrada', (/** @type {any} */ e) => w.__eventos.push({ palabra: e.detail.palabra, celdas: e.detail.casillas.map((/** @type {Element} */ c) => [Number(c.getAttribute('x')), Number(c.getAttribute('y'))]) }));
    });
    const [s] = await soluciones(page);
    await arrastrar(page, s.celdas);
    await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).__eventos)).toEqual([{ palabra: s.palabra, celdas: s.celdas }]);
    await expect(page.locator(`#Palabras .word.${s.palabra}`)).toHaveClass(/wordFound/);
});

test('sopa: encontrar las 10 abre la ventana común y no existe #final', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await expect(page.locator('#final')).toHaveCount(0);
    for (const s of await soluciones(page)) {
        await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), s.palabra);
    }
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#modal_guardar_resultado')).toContainText('Partida terminada');
});

test('sopa: el saludo de Genio sale la primera vez y no la segunda', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await expect(page.locator('#bienvenida')).toContainText('Soy Genio', { timeout: 15_000 });
    await page.locator('#btnomitir').click();
    await expect(page.locator('#categoriaModal')).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.locator('#categoriaModal')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('.overlay')).toBeHidden();
});

test('sopa: ya no hay «Crear juego» y «Rendirse» marca las no encontradas sin repetir las encontradas', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await expect(page.getByRole('button', { name: /Crear juego/ })).toHaveCount(0);
    const todas = await soluciones(page);
    await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), todas[0].palabra);
    await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        document.addEventListener('sl:resuelta', (/** @type {any} */ e) => { w.__resueltas = e.detail.palabras.map((/** @type {any} */ p) => p.palabra); });
    });
    await page.locator('#solve').click();
    await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).__resueltas)).toEqual(todas.slice(1).map((s) => s.palabra).sort());
    await expect(page.locator('#solve')).toHaveAccessibleName('Rendirse y ver las palabras');
    await expect(page.locator('#modal_guardar_resultado')).toBeHidden();
});

test('sopa: arrastrar con toques encuentra la palabra', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [s] = await soluciones(page);
    await page.evaluate((celdas) => {
        const casilla = (/** @type {number[]} */ [x, y]) => /** @type {HTMLElement} */ (document.querySelector(`#juego .puzzleSquare[x="${x}"][y="${y}"]`));
        const toque = (/** @type {string} */ tipo, /** @type {HTMLElement} */ el) => {
            const r = el.getBoundingClientRect();
            const t = new Touch({ identifier: 1, target: el, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pageX: r.left + r.width / 2 + scrollX, pageY: r.top + r.height / 2 + scrollY });
            casilla(celdas[0]).dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [t], changedTouches: [t] }));
        };
        toque('touchstart', casilla(celdas[0]));
        for (const c of celdas.slice(1)) toque('touchmove', casilla(c));
        toque('touchend', casilla(celdas[celdas.length - 1]));
    }, s.celdas);
    await expect(page.locator(`#Palabras .word.${s.palabra}`)).toHaveClass(/wordFound/);
});

/**
 * Rectángulo del trazo fijado de `palabra` y centros de su primera y última casilla, en px de pantalla.
 * @param {import('@playwright/test').Page} page
 * @param {string} palabra
 */
function medirTrazo(page, palabra) {
    return page.evaluate((p) => {
        const trazo = /** @type {SVGGraphicsElement} */ (document.querySelector(`#juego .sl-trazos .sl-trazo[data-palabra="${p}"]`));
        const casillas = /** @type {any} */ (window).SlDebug.casillasDe(p);
        const centro = (/** @type {Element} */ c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
        if (!trazo) return null;
        return { caja: trazo.getBoundingClientRect().toJSON(), primera: centro(casillas[0]), ultima: centro(casillas[casillas.length - 1]), lado: casillas[0].getBoundingClientRect().width };
    }, palabra);
}

/** El trazo cubre los centros de la primera y la última casilla (con 2 px de holgura). */
function cubre(/** @type {any} */ m) {
    const dentro = (/** @type {{x:number,y:number}} */ q) => q.x >= m.caja.left - 2 && q.x <= m.caja.right + 2 && q.y >= m.caja.top - 2 && q.y <= m.caja.bottom + 2;
    return dentro(m.primera) && dentro(m.ultima);
}

test('sopa: la palabra encontrada queda con un trazo que cubre su primera y su última casilla y se tacha en la lista', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [s] = await soluciones(page);
    await arrastrar(page, s.celdas);
    await expect.poll(async () => cubre(await medirTrazo(page, s.palabra))).toBe(true);
    const lista = page.locator(`#Palabras .word.${s.palabra}`);
    await expect(lista).toHaveCSS('text-decoration-line', 'line-through');
    const color = await page.locator(`#juego .sl-trazo[data-palabra="${s.palabra}"]`).evaluate((t) => getComputedStyle(t).getPropertyValue('--sl-c').trim());
    expect(color).not.toBe('');
    expect(await lista.evaluate((li) => li.style.getPropertyValue('--sl-c').trim())).toBe(color);
});

test('sopa: el trazo provisional sigue la selección y desaparece al soltar sin acertar', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const casilla = async (/** @type {number} */ x, /** @type {number} */ y) => {
        const r = await page.locator(`#juego .puzzleSquare[x="${x}"][y="${y}"]`).boundingBox();
        if (!r) throw new Error('sin casilla');
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const a = await casilla(0, 0), b = await casilla(1, 0);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await expect(page.locator('#juego .sl-trazo--vivo')).toBeVisible();
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await page.mouse.move(b.x, b.y + 400, { steps: 3 });   // fuera de la rejilla
    await page.mouse.up();
    await expect(page.locator('#juego .sl-trazo--vivo')).toBeHidden();
});

test('sopa: palabras con tilde quedan cubiertas enteras', async ({ page }) => {
    await preparar(page);
    let conTilde;
    for (let intento = 0; intento < 6 && !conTilde; intento++) {
        await empezar(page, 0);
        conTilde = (await soluciones(page)).find((s) => /[áéíóúñü]/.test(s.palabra));
    }
    if (!conTilde) throw new Error('ninguna palabra con tilde en 6 sopas');
    await arrastrar(page, conTilde.celdas);
    await expect.poll(async () => cubre(await medirTrazo(page, conTilde.palabra))).toBe(true);
});

test('sopa: al redimensionar, los trazos siguen sobre sus casillas', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [s] = await soluciones(page);
    await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), s.palabra);
    await expect.poll(async () => cubre(await medirTrazo(page, s.palabra))).toBe(true);
    await page.setViewportSize({ width: 1024, height: 1366 });
    await expect.poll(async () => cubre(await medirTrazo(page, s.palabra))).toBe(true);
    await page.setViewportSize({ width: 1280, height: 600 });
    await expect.poll(async () => cubre(await medirTrazo(page, s.palabra))).toBe(true);
});

test('sopa: cambiar de mundo cambia el material y conserva la sopa y los trazos', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const material = () => page.locator('#contenido-principal').evaluate((m) => getComputedStyle(m).getPropertyValue('--lab-muro'));
    await expect.poll(material).not.toBe('');
    const antes = await material();
    const [s] = await soluciones(page);
    await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), s.palabra);
    const letra = await page.locator('#juego .puzzleSquare[x="0"][y="0"]').textContent();
    await page.evaluate(() => /** @type {any} */ (window).EVJuego.setMundo('playa'));
    await expect.poll(material).not.toBe(antes);
    await expect(page.locator('#juego .puzzleSquare[x="0"][y="0"]')).toHaveText(letra || '');
    await expect(page.locator('#juego .sl-trazo:not(.sl-trazo--vivo)')).toHaveCount(1);
});

test('sopa: la capa de reacciones cubre la ventana sin figuras viejas encima del paisaje', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const capa = page.locator('#mundo-fondo .lab-fondo');
    await expect(capa).toHaveCount(1);
    const caja = await capa.boundingBox();
    const vista = page.viewportSize();
    if (!caja || !vista) throw new Error('sin capa');
    expect(caja.width).toBeGreaterThanOrEqual(vista.width - 2);
    expect(caja.height).toBeGreaterThanOrEqual(vista.height - 2);
    // Las figuras flotantes de los fondos anteriores están apagadas: el paisaje animado del marco ya tiene las suyas.
    await expect(capa.locator('g g')).toHaveCount(0);
});

test('sopa: al acertar hay destello y al completar, ola', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const todas = await soluciones(page);
    await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), todas[0].palabra);
    await expect(page.locator('#juego .puzzleSquare.sl-destello').first()).toBeAttached();
    for (const s of todas.slice(1)) await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), s.palabra);
    await expect(page.locator('#juego.sl-ola')).toBeAttached();
});

test('sopa: con movimiento reducido no hay ola ni destello', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await preparar(page);
    await empezar(page);
    await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        w.__efectos = 0;
        new MutationObserver(() => { if (document.querySelector('#juego.sl-ola, #juego .sl-destello')) w.__efectos++; })
            .observe(/** @type {Element} */ (document.getElementById('juego')), { attributes: true, subtree: true, attributeFilter: ['class'] });
    });
    for (const s of await soluciones(page)) await page.evaluate((p) => /** @type {any} */ (window).SlDebug.encontrar(p), s.palabra);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    expect(await page.evaluate(() => /** @type {any} */ (window).__efectos)).toBe(0);
    await expect(page.locator('#juego .sl-trazo:not(.sl-trazo--vivo)')).toHaveCount(10);
});

for (const [width, height] of [[1366, 768], [1280, 600], [1024, 1366]]) {
    test(`sopa: a ${width}×${height} el tablero y los paneles caben bajo el HUD sin desplazamiento`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await preparar(page);
        await empezar(page);
        const main = await page.locator('main.jv-stage').evaluate((m) => ({ sobra: m.scrollHeight - m.clientHeight, ancho: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        expect(main.sobra).toBeLessThanOrEqual(2);
        expect(main.ancho).toBeLessThanOrEqual(0);
        for (const sel of ['.sl-tablero', '#pal', '.sl-opciones']) {
            const r = await page.locator(sel).boundingBox();
            if (!r) throw new Error(sel);
            expect(r.x, sel).toBeGreaterThanOrEqual(0);
            expect(r.x + r.width, sel).toBeLessThanOrEqual(width + 1);
            expect(r.y + r.height, sel).toBeLessThanOrEqual(height + 1);
        }
    });
}

/** Contraste WCAG entre el color de texto del elemento y el primer fondo opaco de sus ancestros (null si no hay fondo opaco). */
/** @param {import('@playwright/test').Page} page @param {string} selector */
function contrasteDe(page, selector) {
    return page.locator(selector).first().evaluate((el) => {
        /** @param {string} c @returns {number[]|null} */
        const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
        /** @param {number[]} c */
        const lum = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
        const fg = rgba(getComputedStyle(el).color);
        let nodo = /** @type {Element|null} */ (el), bg = null;
        while (nodo) { const c = rgba(getComputedStyle(nodo).backgroundColor); if (c && c[3] >= 0.95) { bg = c; break; } nodo = nodo.parentElement; }
        if (!fg || !bg) return null;
        const a = lum(fg), b = lum(bg);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
}

for (const tema of ['light', 'dark']) {
    test(`sopa: tema ${tema}: contraste AA de letras, rótulos y botones`, async ({ page }) => {
        await preparar(page);
        await page.addInitScript((t) => { try { localStorage.setItem('ev-theme', t); } catch (e) { /* sin storage */ } }, tema);
        /** @type {string[]} */
        const flojos = [];
        const medir = async (/** @type {string} */ sel) => {
            await expect(page.locator(sel).first(), sel).toBeVisible();
            const c = await contrasteDe(page, sel);
            if (c === null || c < 4.5) flojos.push(`${sel}: ${c === null ? 'sin fondo opaco' : c.toFixed(2)}`);
        };
        await page.addInitScript(() => { try { localStorage.setItem('ev-sopa-saludo', '1'); } catch (e) { /* sin storage */ } });
        await page.goto(URL + '?sl-prueba=1');
        await expect(page.locator('#categoriaModal')).toBeVisible({ timeout: 15_000 });
        await medir('#categoriaModal .modal-title');
        await medir('#categoriaModal .jv-choice__name');
        await page.locator('#categoriaModal .jv-choice--cat').first().click();
        await expect(page.locator('#nivelModal')).toBeVisible();
        await medir('#nivelModal .modal-title');
        await medir('#nivelModal .jv-choice__name');
        await medir('#nivelModal .jv-choice__desc');
        await page.locator('#nivelModal .nivel-container').first().click();
        await expect(page.locator('#juego .puzzleSquare').first()).toBeVisible({ timeout: 5000 });
        await medir('#juego .puzzleSquare');
        await medir('#pal .sl-t');
        await medir('#Palabras .word');
        await medir('#solve');
        await medir('#contador');
        expect(flojos, `contrastes por debajo de 4,5:1 en tema ${tema}`).toEqual([]);
    });
}

test('sopa: las tarjetas de categoría y nivel y la bandeja toman el material del mundo', async ({ page }) => {
    await preparar(page);
    await page.addInitScript(() => { try { localStorage.setItem('ev-sopa-saludo', '1'); } catch (e) { /* sin storage */ } });
    await page.goto(URL);
    await expect(page.locator('#categoriaModal')).toBeVisible({ timeout: 15_000 });
    const fondo = (/** @type {string} */ sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundImage);
    await expect.poll(() => fondo('#categoriaModal .jv-choice--cat')).toContain('url(');
    await expect.poll(() => fondo('#categoriaModal .modal-content')).toContain('url(');
    const icono = await page.locator('#categoriaModal .sl-icono').first().boundingBox();
    expect(icono && icono.width).toBeGreaterThanOrEqual(48);
    await page.locator('#categoriaModal .jv-choice--cat').first().click();
    await expect(page.locator('#nivelModal')).toBeVisible();
    await expect.poll(() => fondo('#nivelModal .nivel-container')).toContain('url(');
    await page.locator('#nivelModal .nivel-container').first().click();
    await expect.poll(() => fondo('.sl-tablero')).toContain('url(');
});

test('sopa: las 10 palabras son distintas aunque el tema repita alguna', async ({ page }) => {
    await preparar(page);
    // «Mapa político» repite «censo»: se fuerza el orden para que salga dos veces entre las 10 primeras.
    await page.addInitScript(() => { Math.random = () => 0.5; });
    await page.route('**/sopa_letras/datos.json', async (ruta) => {
        const r = await ruta.fetch();
        const datos = await r.json();
        const p = datos.mapa_politico.palabras;
        datos.mapa_politico.palabras = ['censo', 'censo', 'Censo'].concat(p.filter((/** @type {string} */ w) => w.toLowerCase() !== 'censo'));
        await ruta.fulfill({ response: r, json: datos });
    });
    await empezar(page, 0);
    const palabras = await page.locator('#Palabras .word').allTextContents();
    expect(palabras).toHaveLength(10);
    expect(new Set(palabras).size).toBe(10);
});

const MUNDOS = ['espacio', 'montana', 'desierto', 'playa', 'pradera', 'aula'];
/** Valor calculado de `cursor` del primer elemento que casa con `sel`. */
function cursorDe(/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ sel) {
    return page.locator(sel).first().evaluate((el) => getComputedStyle(el).cursor);
}

test('sopa: cada mundo define su lupa en el escenario y su variante sobre botones (cursor)', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    for (const m of MUNDOS) {
        await page.evaluate((id) => /** @type {any} */ (window).EVJuego.setMundo(id), m);
        await expect(page.locator('body')).toHaveAttribute('data-world', m);
        const enFicha = await cursorDe(page, '#juego .puzzleSquare');
        expect(enFicha, m).toContain(`cursores/lupa-${m}.svg`);
        expect(enFicha, m).toMatch(/, (auto|crosshair|pointer)$/);
        const enBoton = await cursorDe(page, '#solve');
        expect(enBoton, m).toContain(`cursores/lupa-${m}-pulsar.svg`);
        expect(enBoton, m).toMatch(/, pointer$/);
        expect(await cursorDe(page, '#nivelModal .nivel-container'), m).toContain(`cursores/lupa-${m}-pulsar.svg`);
    }
    // Las imágenes existen
    for (const m of MUNDOS) {
        for (const f of [`lupa-${m}.svg`, `lupa-${m}-pulsar.svg`]) {
            const r = await page.request.get(`${URL}cursores/${f}`);
            expect(r.status(), f).toBe(200);
        }
    }
});

test('sopa: al arrastrar el cursor es el rotulador del color del trazo', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [s] = await soluciones(page);
    const [x, y] = s.celdas[0];
    const r = await page.locator(`#juego .puzzleSquare[x="${x}"][y="${y}"]`).boundingBox();
    if (!r) throw new Error('sin casilla');
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    const n = await page.locator('#juego').getAttribute('data-color');
    expect(n).toMatch(/^\d$/);
    expect(await cursorDe(page, '#juego .puzzleSquare')).toContain(`cursores/rotulador-${n}.svg`);
    await page.mouse.up();
    for (let i = 0; i < 10; i++) {
        expect((await page.request.get(`${URL}cursores/rotulador-${i}.svg`)).status()).toBe(200);
    }
});

test('sopa: con forced-colors se usa el cursor del sistema', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await preparar(page);
    await empezar(page);
    expect(await cursorDe(page, '#juego .puzzleSquare')).not.toContain('url(');
    expect(await cursorDe(page, '#solve')).not.toContain('url(');
});

for (const [width, height] of [[1366, 768], [1024, 1366]]) {
    test(`sopa: a ${width}×${height} los 7 temas van en 2 filas de 4 y caben sin desplazarse`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await preparar(page);
        await page.addInitScript(() => { try { localStorage.setItem('ev-sopa-saludo', '1'); } catch (e) { /* sin storage */ } });
        await page.goto(URL);
        const tarjetas = page.locator('#categoriaModal .jv-choice--cat');
        await expect(tarjetas).toHaveCount(7, { timeout: 15_000 });
        await expect(page.locator('#categoriaModal')).toBeVisible();
        await page.waitForTimeout(400); // fin del fundido de Bootstrap
        const cajas = await tarjetas.evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().toJSON()));
        const filas = [...new Set(cajas.map((c) => Math.round(c.top)))];
        expect(filas).toHaveLength(2);
        expect(cajas.filter((c) => Math.round(c.top) === filas[0])).toHaveLength(4);
        for (const c of cajas) expect(c.bottom).toBeLessThanOrEqual(height);
    });
}

test('sopa: hay 3 niveles e «Intermedio» da 7 minutos y se guarda con su nombre', async ({ page }) => {
    await preparar(page);
    await page.addInitScript(() => { try { localStorage.setItem('ev-sopa-saludo', '1'); } catch (e) { /* sin storage */ } });
    await page.goto(URL);
    await page.locator('#categoriaModal .jv-choice--cat').first().click({ timeout: 15_000 });
    const niveles = page.locator('#nivelModal .nivel-container');
    await expect(niveles).toHaveCount(3);
    await expect(niveles.locator('.jv-choice__name')).toHaveText(['Principiante', 'Intermedio', 'Experto']);
    await expect(niveles.nth(1)).toHaveAccessibleName(/Intermedio: 7 minutos/);
    await niveles.nth(1).click();
    await expect(page.locator('#nivelModal')).toBeHidden();
    await expect(page.locator('#contador')).toHaveText(/^0[67]:\d\d$/, { timeout: 5000 });
    expect(await page.evaluate(() => /** @type {any} */ (window).nivel_seleccionado)).toBe('Intermedio');
});
