// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Ruta por Colombia» (2026-12-15): se viaja de un departamento a otro pasando solo por vecinos (que comparten límite).
 * Se prueban: categorías y niveles (largo del viaje, parada obligatoria, nombres visibles), que un departamento que no limita
 * quite una vida sin viajar, las etiquetas de los modos «nombre» y «capital», los puntos por la ruta más corta y por pasos de
 * más, quedarse sin vidas (se ve la ruta más corta), el recorrido completo con su guardado, el teclado y 375 px.
 * La API se INTERCEPTA (no se escribe nada en la base). El azar se fija con un Math.random con semilla.
 *
 * El jugador de prueba lee del mapa dónde está (g.is-actual), la llegada (g.is-destino) y la parada (g.is-parada), y busca
 * la ruta más corta con los límites de datos.json.
 */
const URL = '/juegos/juegos/ruta/';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
        let s = 20261215;
        Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.route('**/api/v1/resultados', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
});

const eleccion = (page, caja, nombre) => page.locator(`${caja} .jv-choice`).filter({ has: page.locator('.jv-choice__name', { hasText: new RegExp(`^${nombre}$`) }) });

async function empezar(page, categoria = 'Por el mapa', nivel = 'Principiante') {
    await eleccion(page, '#categorias-container', categoria).click();
    await eleccion(page, '#niveles-container', nivel).click();
    await expect(page.locator('#rt-mapa .rt-depto.is-actual')).toHaveCount(1);
}

let banco = null;
async function datos(page) {
    if (!banco) banco = await page.evaluate(async () => (await fetch('datos.json')).json());
    return banco;
}
const vecinos = (id) => banco.departamentos.find((d) => d.id === id).vecinos;
/** Ruta más corta de `a` a `b` (sin `a`). */
function camino(a, b) {
    const prev = { [a]: null }, cola = [a];
    while (cola.length) {
        const x = cola.shift();
        for (const y of vecinos(x)) if (!(y in prev)) { prev[y] = x; cola.push(y); }
    }
    const r = [];
    for (let x = b; x !== a; x = prev[x]) r.unshift(x);
    return r;
}
const distancia = (a, b) => camino(a, b).length;

async function estado(page) {
    return page.evaluate(() => {
        const id = (c) => document.querySelector(`#rt-mapa .rt-depto.${c}`)?.getAttribute('data-depto') ?? null;
        const parada = document.querySelector('.rt-billete__parada');
        return { actual: id('is-actual'), origen: id('is-origen'), destino: id('is-destino'), parada: id('is-parada'), paradaHecha: !!parada && parada.textContent.startsWith('✅') };
    });
}

/** Viaja a `id` como lo haría el jugador según el modo (el mapa o las etiquetas). */
async function ir(page, id) {
    const modo = await page.locator('#rt-diario').getAttribute('data-modo');
    if (modo === 'mapa') {
        await page.locator(`#rt-mapa .rt-depto[data-depto="${id}"]`).dispatchEvent('click');
    } else {
        await page.locator(`#rt-opciones .rt-etiqueta[data-depto="${id}"]`).click();
    }
}

/** Hace el viaje actual por la ruta más corta (pasando por la parada si la hay). Devuelve los pasos. */
async function viajarCorto(page) {
    await datos(page);
    const e = await estado(page);
    const ruta = e.parada && !e.paradaHecha ? camino(e.actual, e.parada).concat(camino(e.parada, e.destino)) : camino(e.actual, e.destino);
    for (const id of ruta) await ir(page, id);
    await expect(page.locator('#rt-ficha')).toBeVisible();
    return ruta.length;
}

/** Un departamento que NO limita con el actual (y no es él). */
async function noVecino(page) {
    await datos(page);
    const { actual } = await estado(page);
    return banco.departamentos.find((d) => d.id !== actual && !vecinos(actual).includes(d.id)).id;
}

test('hay 3 categorías (por la forma de elegir) y 3 niveles', async ({ page }) => {
    await page.goto(URL);
    for (const c of ['Por el mapa', 'Por su nombre', 'Por su capital']) await expect(eleccion(page, '#categorias-container', c)).toBeVisible();
    await eleccion(page, '#categorias-container', 'Por el mapa').click();
    for (const n of ['Principiante', 'Intermedio', 'Experto']) await expect(eleccion(page, '#niveles-container', n)).toBeVisible();
});

for (const [nivel, min, max, parada, nombres] of [['Principiante', 2, 3, false, 31], ['Intermedio', 4, 5, false, 2], ['Experto', 5, 7, true, 3]]) {
    test(`${nivel}: viaje de ${min}–${max} pasos${parada ? ' con parada obligatoria' : ''} y ${nombres === 31 ? 'todos los nombres' : 'pocos nombres'} en el mapa`, async ({ page }) => {
        await page.goto(URL);
        await empezar(page, 'Por el mapa', nivel);
        await datos(page);
        const e = await estado(page);
        expect(e.actual).toBe(e.origen);
        const d = distancia(e.origen, e.destino);
        expect(d).toBeGreaterThanOrEqual(min);
        expect(d).toBeLessThanOrEqual(max);
        expect(!!e.parada).toBe(parada);
        if (parada) await expect(page.locator('#rt-billete')).toContainText('Pasando por');
        await expect(page.locator('#rt-mapa .rt-nombre')).toHaveCount(nombres);
        await expect(page.locator('#hud-stats')).toContainText('Viaje 1 de 5');
        await expect(page.locator('#rt-sellos .rt-sello')).toHaveCount(1); // el sello de la salida
    });
}

test('por el mapa: un vecino suma un sello y mueve el bus; uno que no limita quita una vida sin viajar', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por el mapa', 'Intermedio');
    await datos(page);
    const e = await estado(page);
    const malo = await noVecino(page);
    await ir(page, malo);
    await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 2');
    await expect(page.locator('#np-estado')).toContainText('no limita con');
    expect((await estado(page)).actual).toBe(e.actual);
    const bueno = camino(e.actual, e.destino)[0];
    await ir(page, bueno);
    expect((await estado(page)).actual).toBe(bueno);
    await expect(page.locator('#rt-sellos .rt-sello')).toHaveCount(2);
    await expect(page.locator('#rt-pasos')).toHaveText('1 paso');
    await expect(page.locator('#rt-mapa .rt-carretera')).toHaveCount(1); // un tramo de carretera por paso
});

test('nivel, categoría y vidas van en el encabezado; «Reiniciar» empieza otra partida igual y no hay «Elegir otra categoría»', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por su capital', 'Experto');
    await expect(page.locator('#hud .jv-hud__title #np-contexto')).toHaveText('Experto · Por su capital');
    await expect(page.locator('#hud-sub')).toBeHidden();
    await expect(page.locator('#hud-stats #np-vidas')).toHaveAttribute('aria-label', 'Vidas: 3');
    await expect(page.locator('#np-reiniciar')).toHaveCount(0);
    await datos(page);
    const e = await estado(page);
    const todas = await page.locator('#rt-opciones .rt-etiqueta').evaluateAll((bs) => bs.map((x) => x.getAttribute('data-depto')));
    const malo = todas.find((d) => !vecinos(e.actual).includes(d)); // un señuelo que no limita
    await page.locator(`#rt-opciones .rt-etiqueta[data-depto="${malo}"]`).click();
    await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 2');
    await page.locator('#btn-reiniciar').click();
    await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 3');
    await expect(page.locator('#hud-stats')).toContainText('Viaje 1 de 5');
    await expect(page.locator('#np-contexto')).toHaveText('Experto · Por su capital');
    await expect(page.locator('#seccion-juego')).toBeVisible();
});

test('con animaciones: la carretera se traza, el bus anda echando humo y las etiquetas entran una tras otra', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(URL);
    await empezar(page, 'Por su nombre', 'Intermedio');
    await datos(page);
    await expect(page.locator('#rt-opciones .rt-etiqueta.is-entra').first()).toBeVisible();
    const e = await estado(page);
    await ir(page, camino(e.actual, e.destino)[0]);
    await expect(page.locator('#rt-mapa .rt-bus')).toHaveClass(/is-andando/);
    expect(await page.locator('#rt-mapa .rt-carretera__asfalto').evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
    await expect(page.locator('#rt-mapa .rt-bus')).not.toHaveClass(/is-andando/, { timeout: 3000 });
    // Al terminar de entrar, las etiquetas pierden la clase (si no, la entrada se repetiría al pasar el ratón).
    await expect(page.locator('#rt-opciones .rt-etiqueta.is-entra')).toHaveCount(0, { timeout: 3000 });
});

test('por su nombre: etiquetas con todos los vecinos y 3 que no lo son; la equivocada queda tachada', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por su nombre', 'Principiante');
    await datos(page);
    const { actual } = await estado(page);
    const ids = await page.locator('#rt-opciones .rt-etiqueta').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-depto')));
    const v = vecinos(actual);
    for (const x of v) expect(ids).toContain(x);
    expect(ids.length).toBe(v.length + 3);
    const malo = ids.find((x) => !v.includes(x));
    await ir(page, malo);
    await expect(page.locator(`#rt-opciones .rt-etiqueta[data-depto="${malo}"]`)).toBeDisabled();
    await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 2');
});

test('por su capital: las etiquetas y el billete dicen capitales', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por su capital', 'Principiante');
    await datos(page);
    const e = await estado(page);
    const cap = (id) => banco.departamentos.find((d) => d.id === id).capital;
    await expect(page.locator('#rt-billete')).toContainText(cap(e.origen));
    await expect(page.locator('#rt-billete')).toContainText(cap(e.destino));
    const vecino = vecinos(e.actual)[0];
    await expect(page.locator(`#rt-opciones .rt-etiqueta[data-depto="${vecino}"]`)).toHaveText(cap(vecino));
});

test('la ruta más corta da 50 puntos; un rodeo da menos', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por el mapa', 'Principiante');
    await viajarCorto(page);
    await expect(page.locator('#rt-ficha')).toContainText('+50 puntos');
    await expect(page.locator('#rt-ficha')).toContainText('Ruta perfecta');
    await page.locator('#rt-siguiente').click();
    // Segundo viaje: ir y volver a un vecino antes de seguir (2 pasos de más) → 30 + 20 − 10.
    await datos(page);
    const e = await estado(page);
    const otro = vecinos(e.actual)[0];
    await ir(page, otro);
    await ir(page, e.actual);
    await viajarCorto(page);
    await expect(page.locator('#rt-ficha')).toContainText('+40 puntos');
    await expect(page.locator('#hud-stats')).toContainText('90');
});

test('sin vidas el viaje se cierra mostrando la ruta más corta', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por el mapa', 'Intermedio');
    for (let i = 0; i < 3; i++) await ir(page, await noVecino(page));
    await expect(page.locator('#rt-ficha')).toBeVisible();
    await expect(page.locator('#rt-ficha')).toHaveClass(/is-bad/);
    await expect(page.locator('#rt-mapa .rt-ruta__corta')).toHaveCount(1);
    await expect(page.locator('#rt-ficha-titulo')).toBeFocused();
});

test('recorrido completo: 5 viajes en Experto, parada obligatoria y se guarda con juego «Ruta por Colombia»', async ({ page }) => {
    let cuerpo = null;
    await page.route('**/api/v1/resultados', async (r) => { cuerpo = r.request().postDataJSON(); await r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }); });
    await page.goto(URL);
    await empezar(page, 'Por su nombre', 'Experto');
    for (let i = 1; i <= 5; i++) {
        await expect(page.locator('#hud-stats')).toContainText(`Viaje ${i} de 5`);
        await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 3');
        await viajarCorto(page);
        await expect(page.locator('#rt-ficha')).toContainText('+50 puntos');
        if (i < 5) { await page.locator('#rt-siguiente').click(); } else {
            // Última ficha: sin botón; el resultado llega solo.
            await expect(page.locator('#rt-ficha')).toContainText('Preparando tu resultado');
            await expect(page.locator('#rt-siguiente')).toHaveCount(0);
        }
    }
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('Prueba');
    await page.locator('#grado_jugador').selectOption({ index: 1 });
    await page.locator('#btnGuardar').click();
    await expect.poll(() => cuerpo).not.toBeNull();
    expect(cuerpo.juego).toBe('Ruta por Colombia');
    expect(cuerpo.nivel).toBe('Experto');
    expect(cuerpo.categoria).toBe('Por su nombre');
    expect(cuerpo.puntaje).toBe(250);
});

test('con teclado: los departamentos del mapa son botones y Intro viaja', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Por el mapa', 'Principiante');
    await datos(page);
    const e = await estado(page);
    const v = camino(e.actual, e.destino)[0];
    const g = page.locator(`#rt-mapa .rt-depto[data-depto="${v}"]`);
    await expect(g).toHaveAttribute('role', 'button');
    await expect(g).toHaveAttribute('tabindex', '0');
    await g.focus();
    await page.keyboard.press('Enter');
    expect((await estado(page)).actual).toBe(v);
    await expect(page.locator(`#rt-mapa .rt-depto[data-depto="${v}"]`)).toBeFocused();
});

test('un único h1, HUD con puntaje y reloj, y sin desborde a 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(URL);
    await empezar(page, 'Por su capital', 'Experto');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#hud-stats')).toContainText('Puntaje');
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(375);
});
