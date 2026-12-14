// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Completa la oración» rehecho como «Atrapa y construye» (2026-12-14).
 * JS: juegos/completa/js/{cm-partida,cm-obra,cm-carril,cm-juego}.js; CSS: css/ev/piel-juego-completa.css.
 *
 * Comprueban: ventanas de tema y nivel bajo el HUD; arranque (barra, objetos en el carril, construcción vacía, comodines);
 * atrapar con clic, arrastrando al hueco y con las teclas 1–4; acierto (palabra en el hueco, pieza puesta, puntos) y fallo
 * (respuesta a la vista, hueco de la pieza); que los objetos CRUZAN en el sentido del mundo; las vueltas de Principiante y
 * Experto; los tres comodines; el cambio de mundo en plena partida; una partida completa hasta la ventana final común con
 * su resultado; y que todo cabe en PC y tableta sin desbordar.
 *
 * Con ?cm-prueba=1 el juego expone window.CmDebug (partida, resultado, acertar, fallar, escapar, siguiente). Para pulsar los
 * objetos con el ratón se emula movimiento reducido (quedan quietos; Playwright espera a que un elemento deje de moverse).
 * La API de resultados y el ranking se INTERCEPTAN: no se escribe nada en la base.
 */

const URL = '/juegos/juegos/completa/?cm-prueba=1';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); localStorage.setItem('ev-juego-mundo', 'playa'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/resultados', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
});

/** Errores de JS de la página (el 401 de /api/v1/sesion del usuario anónimo no es un error de JS). */
function vigilar(page) {
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    return errores;
}

/** Abre el juego, elige el primer tema y el nivel dado y espera a la partida. */
async function empezar(page, nivel = 'nivel1', { quietos = false, mundo = null } = {}) {
    if (quietos) await page.emulateMedia({ reducedMotion: 'reduce' });
    if (mundo) await page.addInitScript((m) => { localStorage.setItem('ev-juego-mundo', m); }, mundo);
    await page.goto(URL);
    await page.locator('#cmTemaModal .jv-choice').first().click({ timeout: 15000 });
    await page.locator(`#cmNivelModal [data-nivel="${nivel}"]`).click({ timeout: 15000 });
    await expect(page.locator('#cm-principal')).toBeVisible();
    await expect(page.locator('#cmNivelModal')).toBeHidden();
}
const respuesta = (page) => page.evaluate(() => /** @type {any} */ (window).CmDebug.partida.respuesta);
const estado = (page) => page.evaluate(() => /** @type {any} */ (window).CmDebug.partida.estado);
/** Lee la x (px) del transform de un objeto. */
const xDe = (loc) => loc.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);

test('la ventana de tema se abre sola bajo el HUD con los 7 temas y lleva a la de nivel', async ({ page }) => {
    const errores = vigilar(page);
    await page.goto(URL);
    await expect(page.locator('#cmTemaModal .jv-choice')).toHaveCount(7, { timeout: 15000 });
    await expect(page.locator('#cmTemaModal .jv-choice').first()).toBeVisible();
    await expect(page.locator('#cmTemaModal .jv-choice img').first()).toHaveAttribute('src', /mapas\/marron\/politico\.png$/);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('header#hud h1')).toHaveText('Completa la oración');
    // El HUD sigue pulsable: la ventana empieza debajo.
    const tope = await page.locator('#cmTemaModal').evaluate((el) => el.getBoundingClientRect().top);
    const hud = await page.locator('#hud').evaluate((el) => el.getBoundingClientRect().bottom);
    expect(tope).toBeGreaterThanOrEqual(hud - 1);
    await page.locator('#cmTemaModal .jv-choice').first().click();
    await expect(page.locator('#cmNivelModal [data-nivel]')).toHaveCount(2);
    await expect(page.locator('#cmNivelModal')).toBeVisible();
    await expect(page.locator('#cm-categoria')).toHaveText('Mapa Político de Colombia');
    expect(errores).toEqual([]);
});

test('al empezar: barra, cuatro objetos en el carril, hueco vacío, construcción sin piezas y comodines listos', async ({ page }) => {
    const errores = vigilar(page);
    await empezar(page);
    await expect(page.locator('#cm-progreso')).toHaveText('Oración 1 de 10');
    await expect(page.locator('#cm-puntos')).toHaveText('0');
    await expect(page.locator('#cm-racha')).toHaveText('0');
    await expect(page.locator('#cm-carril .cm-obj')).toHaveCount(4);
    await expect(page.locator('#cm-hueco')).toHaveText('');
    await expect(page.locator('#cm-obra .cm-p')).toHaveCount(10);
    await expect(page.locator('#cm-obra .cm-p.is-puesta')).toHaveCount(0);
    for (const id of ['cm-mitad', 'cm-letra', 'cm-tiempo']) await expect(page.locator('#' + id)).toBeEnabled();
    // Ya no hay botones de examen ni «Salir»/«Reiniciar» propios.
    await expect(page.locator('.opcion, #btn-volver-juego, #btn-actualizar, #seccion-categorias')).toHaveCount(0);
    expect(errores).toEqual([]);
});

test('atrapar la correcta con un clic: la palabra va al hueco, suma 10 y pone la primera pieza', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    const r = await respuesta(page);
    await page.locator(`#cm-carril .cm-obj[data-opcion="${r}"]`).click();
    await expect(page.locator('#cm-hueco')).toHaveText(r);
    await expect(page.locator('#cm-hueco')).toHaveClass(/is-bien/);
    await expect(page.locator('#cm-puntos')).toHaveText('10');
    await expect(page.locator('#cm-racha')).toHaveText('1');
    await expect(page.locator('#cm-obra [data-pieza="1"]')).toHaveClass(/is-puesta/);
    await expect(page.locator('#cm-obra svg')).toHaveAttribute('aria-label', /1 pieza puesta de 10/);
    // La siguiente oración llega sola.
    await expect(page.locator('#cm-progreso')).toHaveText('Oración 2 de 10', { timeout: 5000 });
    await expect(page.locator('#cm-hueco')).toHaveText('');
});

test('atrapar una equivocada: se ve la respuesta, no suma y la pieza queda como hueco', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    const r = await respuesta(page);
    await page.locator(`#cm-carril .cm-obj:not([data-opcion="${r}"])`).first().click();
    await expect(page.locator('#cm-hueco')).toHaveText(r);
    await expect(page.locator('#cm-hueco')).toHaveClass(/is-solucion/);
    await expect(page.locator('#cm-puntos')).toHaveText('0');
    await expect(page.locator('#cm-obra [data-pieza="1"]')).toHaveClass(/is-hueco/);
    await expect(page.locator('#cm-carril .cm-obj.is-mal')).toHaveCount(1);
});

test('arrastrar un objeto al hueco lo atrapa; soltarlo fuera no cuenta', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    const r = await respuesta(page);
    const obj = page.locator(`#cm-carril .cm-obj[data-opcion="${r}"]`);
    // Fuera del hueco: vuelve y la oración sigue en juego.
    await obj.dragTo(page.locator('.cm-ayuda'));
    expect(await estado(page)).toBe('jugando');
    await obj.dragTo(page.locator('#cm-hueco'));
    await expect(page.locator('#cm-hueco')).toHaveText(r);
    expect(await estado(page)).toBe('acertada');
});

test('al arrastrar, el objeto pasa POR ENCIMA de la oración (no queda recortado detrás)', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    const obj = page.locator('#cm-carril .cm-obj').first();
    const o = /** @type {{x:number,y:number,width:number,height:number}} */ (await obj.boundingBox());
    const papel = /** @type {{x:number,y:number,width:number,height:number}} */ (await page.locator('#cm-papel').boundingBox());
    await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2);
    await page.mouse.down();
    const px = papel.x + papel.width * 0.25, py = papel.y + papel.height / 2;
    await page.mouse.move(px, py, { steps: 8 });
    await expect(page.locator('#cm-carril')).toHaveClass(/con-arrastre/);
    const encima = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.cm-obj'), [px, py]);
    expect(encima).toBe(true);
    await page.mouse.up();
    await expect(page.locator('#cm-carril')).not.toHaveClass(/con-arrastre/);
});

test('las teclas 1–4 atrapan el objeto de ese carril', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    const primera = await page.locator('#cm-carril .cm-obj').first().getAttribute('data-opcion');
    await page.keyboard.press('1');
    await expect.poll(() => estado(page)).not.toBe('jugando');
    await expect(page.locator(`#cm-carril .cm-obj[data-opcion="${primera}"]`)).toHaveClass(/is-(bien|mal)/);
});

for (const [mundo, sentido] of [['playa', 1], ['espacio', -1]]) {
    test(`${mundo}: los objetos cruzan el carril (${sentido === 1 ? 'hacia la derecha' : 'hacia la izquierda'})`, async ({ page }) => {
        await empezar(page, 'nivel1', { mundo });
        await expect(page.locator('body')).toHaveAttribute('data-world', mundo);
        const obj = page.locator('#cm-carril .cm-obj').first();
        // Espera a que todos hayan salido (salidas escalonadas) y mide uno durante un segundo.
        await page.waitForTimeout(6500);
        const a = await xDe(obj);
        await page.waitForTimeout(1000);
        const b = await xDe(obj);
        expect(Math.sign(b - a), `x ${a} → ${b}`).toBe(sentido);
    });
}

test('Principiante: si se escapan, vuelven a pasar; Experto: a la segunda se pierde la oración', async ({ page }) => {
    await empezar(page, 'nivel1');
    await page.evaluate(() => /** @type {any} */ (window).CmDebug.escapar());
    await expect(page.locator('#cm-aviso')).toHaveText('¡Otra vez!');
    expect(await estado(page)).toBe('jugando');

    await empezar(page, 'nivel2');
    await page.evaluate(() => /** @type {any} */ (window).CmDebug.escapar());
    expect(await estado(page)).toBe('jugando');
    await page.evaluate(() => /** @type {any} */ (window).CmDebug.escapar());
    expect(await estado(page)).toBe('fallada');
    await expect(page.locator('#cm-hueco')).toHaveText(await respuesta(page));
});

test('comodines: quitar dos, primera letra y más tiempo; cada uno una vez por partida', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    const r = await respuesta(page);
    await page.locator('#cm-mitad').click();
    await expect(page.locator('#cm-carril .cm-obj.is-quitado')).toHaveCount(2);
    await expect(page.locator(`#cm-carril .cm-obj[data-opcion="${r}"]`)).not.toHaveClass(/is-quitado/);
    await expect(page.locator('#cm-mitad')).toBeDisabled();
    await expect(page.locator('#cm-mitad')).toHaveClass(/is-gastado/);
    await page.locator('#cm-letra').click();
    await expect(page.locator('#cm-hueco')).toHaveText(r.charAt(0) + '…');
    await page.locator('#cm-tiempo').click();
    expect(await page.evaluate(() => /** @type {any} */ (window).CmDebug.partida.lenta)).toBe(true);
    // En la siguiente oración siguen gastados.
    await page.locator(`#cm-carril .cm-obj[data-opcion="${r}"]`).click();
    await expect(page.locator('#cm-progreso')).toHaveText('Oración 2 de 10', { timeout: 5000 });
    for (const id of ['cm-mitad', 'cm-letra', 'cm-tiempo']) await expect(page.locator('#' + id)).toBeDisabled();
    await expect(page.locator('#cm-carril .cm-obj.is-quitado')).toHaveCount(0);
});

test('cambiar de mundo en plena partida cambia la construcción y conserva sus piezas', async ({ page }) => {
    await empezar(page, 'nivel1', { quietos: true });
    await page.evaluate(() => /** @type {any} */ (window).CmDebug.acertar());
    await expect(page.locator('#cm-obra [data-pieza="1"]')).toHaveClass(/is-puesta/);
    const marco = () => page.evaluate(() => document.body.style.getPropertyValue('--cm-marco').slice(0, 200));
    const antes = await marco();
    await page.evaluate(() => /** @type {any} */ (window).EVJuego.setMundo('espacio'));
    await expect(page.locator('#cm-obra svg')).toHaveAttribute('data-mundo', 'espacio');
    await expect(page.locator('#cm-obra [data-pieza="1"]')).toHaveClass(/is-puesta/);
    await expect(page.locator('#cm-obra svg')).toHaveAttribute('aria-label', /cohete/);
    expect(await marco()).not.toBe(antes);
});

test('partida completa: estrellas sobre la construcción y la ventana final común con el resultado', async ({ page }) => {
    test.setTimeout(60_000);
    const errores = vigilar(page);
    const cuerpos = [];
    page.on('request', (rq) => { if (rq.url().includes('/api/v1/resultados')) cuerpos.push(rq.postData()); });
    await empezar(page, 'nivel1', { quietos: true });
    for (let i = 1; i <= 10; i++) {
        await expect(page.locator('#cm-progreso')).toHaveText(`Oración ${i} de 10`);
        await page.evaluate((impar) => { const d = /** @type {any} */ (window).CmDebug; if (impar) d.acertar(); else d.fallar(); d.siguiente(); }, i % 2 === 1);
    }
    await expect(page.locator('#cm-estrellas')).toBeVisible();
    await expect(page.locator('#cm-estrellas .cm-estrella.is-ganada')).toHaveCount(1);   // 5 de 10 → 1 estrella
    await expect(page.locator('#cm-obra .cm-p.is-puesta')).toHaveCount(5);
    await expect(page.locator('#cm-obra .cm-p.is-hueco')).toHaveCount(5);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    const res = await page.evaluate(() => /** @type {any} */ (window).CmDebug.resultado);
    expect({ ...res, segundos: undefined }).toEqual({ juego: 'Completa la oración', puntaje: 50, segundos: undefined, nivel: 'Principiante', categoria: 'Mapa Político de Colombia', logro: 0.5 });
    expect(cuerpos).toEqual([]);   // anónimo: no se envía nada hasta que se guarda
    expect(errores).toEqual([]);
});

for (const [w, h] of [[1366, 768], [1024, 768], [1920, 1080], [1024, 1366]]) {
    test(`a ${w}×${h} todo cabe: sin desborde y con la construcción, la oración, el carril y los comodines a la vista`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await empezar(page, 'nivel1', { quietos: true });
        const m = await page.evaluate(() => {
            const r = (s) => /** @type {Element} */ (document.querySelector(s)).getBoundingClientRect();
            return {
                sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, vh: window.innerHeight,
                fondo: Math.max(r('.cm-escena').bottom, r('.cm-tablero').bottom, r('.cm-comodines').bottom),
                hud: r('#hud').bottom, tope: Math.min(r('.cm-escena').top, r('.cm-tablero').top),
            };
        });
        expect(m.sw).toBeLessThanOrEqual(m.cw);
        expect(m.tope).toBeGreaterThanOrEqual(m.hud);
        expect(m.fondo, `fondo ${m.fondo} de ${m.vh}`).toBeLessThanOrEqual(m.vh);
    });
}
