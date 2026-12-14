// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Ubica los puntos» en Phaser: «Tableros» (2026-12-12). Vista: resources/views/juegos/juego/arrastra.blade.php;
 * JS: juegos/juegos/arrastra/js/ub-*.js; CSS: css/ev/piel-juego-arrastra.css y css/ev/ub-cursores.css.
 * Cubre los tableros de cada mundo (UbTableros), la escena (arrastrar con ratón y con el dedo, clavar o devolver la etiqueta),
 * el zoom, los efectos, el cambio de mundo, las ventanas, el contraste y los cursores.
 * Interceptan `/api/v1/*`: no escriben en la base.
 */

const URL = '/juegos/juegos/arrastra/';
const MUNDOS = ['aula', 'montana', 'playa', 'desierto', 'espacio', 'pradera'];

/** Sin aviso de pantalla completa y con la API interceptada. @param {import('@playwright/test').Page} page */
async function preparar(page) {
    await page.addInitScript(() => { try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ } });
    await page.route('**/api/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"puesto":1,"datos":[]}' }));
}

test('ubica: cada mundo pinta un marco distinto con el hueco del mapa transparente', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const firmas = await page.evaluate((mundos) => {
        const T = /** @type {any} */ (window).UbTableros;
        return mundos.map((m) => {
            const c = T.marco(m, 800, 600, 1), g = c.getContext('2d');
            const borde = Math.round(600 * T.GROSOR / 2);
            let r = 0, v = 0, a = 0;
            for (let i = 0; i < 64; i++) {
                const x = i < 32 ? Math.round(20 + i * 24) : borde, y = i < 32 ? borde : Math.round(20 + (i - 32) * 17);
                const d = g.getImageData(x, y, 1, 1).data;
                r += d[0]; v += d[1]; a += d[2];
            }
            const centro = g.getImageData(400, 300, 1, 1).data[3];
            return { m, color: [r / 64, v / 64, a / 64], centro };
        });
    }, MUNDOS);
    for (const f of firmas) expect(f.centro, `${f.m}: centro transparente`).toBe(0);
    for (let i = 0; i < firmas.length; i++) {
        for (let j = i + 1; j < firmas.length; j++) {
            const [a, b] = [firmas[i].color, firmas[j].color];
            const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            expect(d, `${firmas[i].m} y ${firmas[j].m} se distinguen`).toBeGreaterThan(18);
        }
    }
});

test('ubica: el marco no es el muro de LabArte de ese mundo', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const d = await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const media = (/** @type {HTMLCanvasElement} */ c, /** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ an, /** @type {number} */ al) => {
            const dat = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).getImageData(x0, y0, an, al).data;
            const s = [0, 0, 0];
            for (let i = 0; i < dat.length; i += 4) { s[0] += dat[i]; s[1] += dat[i + 1]; s[2] += dat[i + 2]; }
            const n = dat.length / 4;
            return s.map((x) => x / n);
        };
        const nuestro = media(w.UbTableros.marco('montana', 800, 600, 1), 0, 0, 800, 30);
        const muro = media(w.LabArte.retales('montana').muro, 0, 0, 720, 30);
        return Math.hypot(nuestro[0] - muro[0], nuestro[1] - muro[1], nuestro[2] - muro[2]);
    });
    expect(d).toBeGreaterThan(25);
});

test('ubica: la etiqueta parte los nombres largos en dos líneas como mucho y no pasa de 220 px', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const medidas = await page.evaluate(() => {
        const T = /** @type {any} */ (window).UbTableros;
        return ['CHAMÍES (EMBERÁ-CHAMÍ)', 'cactus cardón ( Cereus hexagonus ),', 'Cali', 'Raizales de San Andrés'].map((t) => {
            const e = T.etiqueta('aula', t, 1);
            return { t, ancho: e.ancho, lineas: e.lineas.length, texto: e.lineas.join(' ') };
        });
    });
    for (const m of medidas) {
        expect(m.ancho, m.t).toBeLessThanOrEqual(220);
        expect(m.lineas, m.t).toBeLessThanOrEqual(2);
        expect(m.texto.replace(/…$/, ''), m.t).toBe(m.t.slice(0, m.texto.replace(/…$/, '').length));
    }
    expect(medidas.find((m) => m.t === 'Cali')?.lineas).toBe(1);
});

/**
 * Abre la partida: tema `cat` y nivel (4 = Principiante) con ?ub-prueba=1 (expone UbDebug).
 * @param {import('@playwright/test').Page} page
 */
async function empezar(page, cat = 0, minutos = 4, extra = '') {
    await page.goto(URL + '?ub-prueba=1' + extra);
    await page.locator('#categoryModal .jv-choice--cat').nth(cat).click({ timeout: 15_000 });
    await page.locator(`#nivelModal .nivel-container[onclick="selectNivel(${minutos})"]`).click();
    await expect(page.locator('#nivelModal')).toBeHidden();
    await expect.poll(() => page.evaluate(() => !!(/** @type {any} */ (window).UbDebug && /** @type {any} */ (window).UbDebug.vista && /** @type {any} */ (window).UbDebug.vista.lista)), { timeout: 15_000 }).toBe(true);
}
/** Centro en px de la página del punto o de la etiqueta `id`. */
function enPantalla(/** @type {import('@playwright/test').Page} */ page, /** @type {'puntoEnPantalla'|'etiquetaEnPantalla'} */ que, /** @type {string} */ id) {
    return page.evaluate(([q, i]) => /** @type {any} */ (window).UbDebug.vista[q](i), [que, id]);
}
/** Arrastra con el ratón real la etiqueta `id` hasta (x, y) de la página. */
async function arrastrarA(/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ id, /** @type {{x:number,y:number}} */ destino) {
    const e = await enPantalla(page, 'etiquetaEnPantalla', id);
    await page.mouse.move(e.x, e.y);
    await page.mouse.down();
    await page.mouse.move((e.x + destino.x) / 2, (e.y + destino.y) / 2, { steps: 6 });
    await page.mouse.move(destino.x, destino.y, { steps: 6 });
    await page.mouse.up();
}
const partida = (/** @type {import('@playwright/test').Page} */ page) => page.evaluate(() => {
    const p = /** @type {any} */ (window).UbDebug.partida;
    return { aciertos: p.aciertos, estado: p.estado, puntos: p.puntos.map((/** @type {any} */ q) => ({ id: q.id, nombre: q.nombre, puesto: q.puesto })) };
});

test('ubica: el HUD sale del servidor y no queda el código antiguo', async ({ page }) => {
    await preparar(page);
    const r = await page.request.get(URL);
    const html = await r.text();
    expect(html).not.toContain('data-hud-pieza');
    expect(html).not.toMatch(/panzoom|arrastra\/game\.js|arrastra\/hud-ev\.js|arrastra\/styles\.css/);
    await page.goto(URL);
    await expect(page.locator('#hud-stats #contador')).toBeAttached();
    expect(await page.evaluate(() => typeof /** @type {any} */ (window).Panzoom)).toBe('undefined');
});

test('ubica: arrastrar con el ratón al punto correcto clava la etiqueta', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    await arrastrarA(page, q.id, await enPantalla(page, 'puntoEnPantalla', q.id));
    await expect.poll(async () => (await partida(page)).aciertos).toBe(1);
    await expect(page.locator('#ub-mensaje')).toContainText('Correcto');
    await expect(page.locator('#ub-mensaje')).toContainText('7');
});

test('ubica: soltar en el punto equivocado o fuera del tablero devuelve la etiqueta a su sitio', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [a, b] = (await partida(page)).puntos;
    const casa = await enPantalla(page, 'etiquetaEnPantalla', a.id);
    await arrastrarA(page, a.id, await enPantalla(page, 'puntoEnPantalla', b.id));
    await expect.poll(async () => { const e = await enPantalla(page, 'etiquetaEnPantalla', a.id); return Math.hypot(e.x - casa.x, e.y - casa.y); }).toBeLessThanOrEqual(4);
    await expect(page.locator('#ub-mensaje')).toContainText('No es ahí');
    // Fuera del tablero (abajo a la derecha de la escena)
    const lienzo = await page.locator('#ub-lienzo canvas').boundingBox();
    if (!lienzo) throw new Error('sin lienzo');
    await arrastrarA(page, a.id, { x: lienzo.x + lienzo.width - 5, y: lienzo.y + lienzo.height - 5 });
    await expect.poll(async () => { const e = await enPantalla(page, 'etiquetaEnPantalla', a.id); return Math.hypot(e.x - casa.x, e.y - casa.y); }).toBeLessThanOrEqual(4);
    expect((await partida(page)).aciertos).toBe(0);
});

test.describe('con pantalla táctil', () => {
    test.use({ hasTouch: true });
    test('ubica: arrastrar con el dedo clava la etiqueta', async ({ page }) => {
        await preparar(page);
        await empezar(page);
        const [q] = (await partida(page)).puntos;
        const e = await enPantalla(page, 'etiquetaEnPantalla', q.id), d = await enPantalla(page, 'puntoEnPantalla', q.id);
        // Eventos táctiles reales (touchstart/touchmove/touchend), los que manda una tableta y escucha Phaser.
        await page.evaluate(([a, b]) => {
            const lienzo = /** @type {HTMLCanvasElement} */ (document.querySelector('#ub-lienzo canvas'));
            const toque = (/** @type {{x:number,y:number}} */ p) => new Touch({ identifier: 7, target: lienzo, clientX: p.x, clientY: p.y, pageX: p.x, pageY: p.y, radiusX: 4, radiusY: 4, force: 1 });
            const enviar = (/** @type {string} */ tipo, /** @type {{x:number,y:number}} */ p) => {
                const t = toque(p), activos = tipo === 'touchend' ? [] : [t];
                lienzo.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: activos, targetTouches: activos, changedTouches: [t] }));
            };
            enviar('touchstart', a);
            for (let i = 1; i <= 8; i++) enviar('touchmove', { x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 });
            enviar('touchend', b);
        }, [e, d]);
        await expect.poll(async () => (await partida(page)).aciertos).toBe(1);
    });
});

test('ubica: ubicar las 8 abre la ventana final con 8 aciertos, el nivel y la categoría', async ({ page }) => {
    /** @type {any} */
    let cuerpo = null;
    await preparar(page);
    await page.route('**/api/v1/resultados', async (r) => { cuerpo = r.request().postDataJSON(); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"puesto":1}' }); });
    await empezar(page, 0, 2);
    for (const q of (await partida(page)).puntos) await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), q.id);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('.swal2-popup')).toHaveCount(0);   // ya no sale el «¡Felicidades!» encima
    const datos = await page.evaluate(() => { const p = /** @type {any} */ (window).UbDebug.partida; return { estado: p.estado, aciertos: p.aciertos }; });
    expect(datos).toEqual({ estado: 'fin', aciertos: 8 });
    expect(await page.evaluate(() => /** @type {any} */ (window).UbDebug.resultado)).toMatchObject({ juego: 'Arrastra y suelta', puntaje: 8, nivel: 'Experto', categoria: 'Etnias de Colombia' });
    void cuerpo;
});

test('ubica: se acaba el tiempo con una etiqueta en la mano: aviso y ya no acierta', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    const e = await enPantalla(page, 'etiquetaEnPantalla', q.id), d = await enPantalla(page, 'puntoEnPantalla', q.id);
    await page.mouse.move(e.x, e.y);
    await page.mouse.down();
    await page.mouse.move(e.x + 40, e.y + 10, { steps: 4 });
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.agotar());
    await expect(page.locator('.swal2-popup')).toBeVisible();
    await expect(page.locator('.swal2-popup')).toContainText('se ha acabado el tiempo');
    await page.mouse.move(d.x, d.y, { steps: 4 });
    await page.mouse.up();
    expect((await partida(page)).aciertos).toBe(0);
});

test('ubica: el reloj cuenta hacia atrás y mueve la barra del HUD', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await expect(page.locator('#contador')).toHaveText(/^0(3:5\d|4:00)$/, { timeout: 4000 });
    const p = await page.locator('#ar-timer .ev-progress__bar').evaluate((b) => b.style.getPropertyValue('--ev-p'));
    expect(Number(p)).toBeGreaterThan(0.9);
});

test('ubica: carga y juega sin errores de JS', async ({ page }) => {
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    await arrastrarA(page, q.id, await enPantalla(page, 'puntoEnPantalla', q.id));
    await expect.poll(async () => (await partida(page)).aciertos).toBe(1);
    expect(errores).toEqual([]);
});

const vistaDe = (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ expr) => page.evaluate((e) => {
    const v = /** @type {any} */ (window).UbDebug.vista;
    return Function('v', 'return ' + e)(v);
}, expr);

test('ubica: los botones acercan, alejan y mueven el mapa', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    const a = await enPantalla(page, 'puntoEnPantalla', q.id);
    await page.locator('#zoomIn').click();
    await expect.poll(() => vistaDe(page, 'v.zoomActual')).toBeGreaterThan(1.1);
    const b = await enPantalla(page, 'puntoEnPantalla', q.id);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(5);
    for (const [id, eje, signo] of /** @type {const} */ ([['#panRight', 'x', -1], ['#panLeft', 'x', 1], ['#panDown', 'y', -1], ['#panUp', 'y', 1]])) {
        await page.locator('#zoomIn').click();
        const antes = await enPantalla(page, 'puntoEnPantalla', q.id);
        await page.locator(id).click();
        await expect.poll(async () => Math.sign(Math.round((await enPantalla(page, 'puntoEnPantalla', q.id))[eje] - antes[eje])), { message: id }).toBe(signo);
    }
    const z = await vistaDe(page, 'v.zoomActual');
    await page.locator('#zoomOut').click();
    await expect.poll(() => vistaDe(page, 'v.zoomActual')).toBeLessThan(z);
});

test('ubica: la rueda acerca hacia el puntero', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    const a = await enPantalla(page, 'puntoEnPantalla', q.id);
    await page.mouse.move(a.x, a.y);
    await page.mouse.wheel(0, -300);
    await expect.poll(() => vistaDe(page, 'v.zoomActual')).toBeGreaterThan(1.1);
    const b = await enPantalla(page, 'puntoEnPantalla', q.id);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThanOrEqual(6);
});

test('ubica: con zoom 2× y el mapa movido se acierta igual', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.evaluate(() => { const v = /** @type {any} */ (window).UbDebug.vista; v.zoom(2); v.mover(60, 40); });
    // Un punto que siga visible dentro del hueco
    const visible = await page.evaluate(() => {
        const D = /** @type {any} */ (window).UbDebug, h = D.vista.huecoEnPantalla();
        return D.partida.puntos.map((/** @type {any} */ q) => ({ id: q.id, p: D.vista.puntoEnPantalla(q.id) }))
            .find((/** @type {any} */ o) => o.p.x > h.left + 15 && o.p.x < h.right - 15 && o.p.y > h.top + 15 && o.p.y < h.bottom - 15 && (o.p.x > h.left + 140 || o.p.y > h.top + 140));
    });
    if (!visible) throw new Error('ningún punto visible con zoom 2×');
    await arrastrarA(page, visible.id, visible.p);
    await expect.poll(async () => (await partida(page)).aciertos).toBe(1);
});

test('ubica: arrastrar el mapa vacío lo desplaza y no coge etiquetas', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.zoom(2));
    const [q] = (await partida(page)).puntos;
    const antes = await enPantalla(page, 'puntoEnPantalla', q.id);
    const h = await vistaDe(page, 'v.huecoEnPantalla()');
    const casas = await page.evaluate(() => /** @type {any} */ (window).UbDebug.partida.etiquetas.map((/** @type {string} */ id) => /** @type {any} */ (window).UbDebug.vista.etiquetaEnPantalla(id)));
    const cx = (h.left + h.right) / 2, cy = (h.top + h.bottom) / 2 + 40;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy + 30, { steps: 6 });
    await page.mouse.up();
    const despues = await enPantalla(page, 'puntoEnPantalla', q.id);
    expect(Math.hypot(despues.x - antes.x, despues.y - antes.y)).toBeGreaterThan(20);
    const casas2 = await page.evaluate(() => /** @type {any} */ (window).UbDebug.partida.etiquetas.map((/** @type {string} */ id) => /** @type {any} */ (window).UbDebug.vista.etiquetaEnPantalla(id)));
    expect(casas2).toEqual(casas);
});

test('ubica: el zoom se queda entre 1× y 4× y el mapa no se sale del marco', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.zoom(50));
    expect(await vistaDe(page, 'v.zoomActual')).toBe(4);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.mover(-99999, -99999));
    const h = await vistaDe(page, 'v.huecoEnPantalla()');
    const esquina = await vistaDe(page, 'v.mapaEnPantalla(0, 0)');
    expect(Math.abs(esquina.x - h.left)).toBeLessThanOrEqual(2);
    expect(Math.abs(esquina.y - h.top)).toBeLessThanOrEqual(2);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.mover(99999, 99999));
    const otra = await vistaDe(page, 'v.mapaEnPantalla(1, 1)');
    expect(Math.abs(otra.x - h.right)).toBeLessThanOrEqual(2);
    expect(Math.abs(otra.y - h.bottom)).toBeLessThanOrEqual(2);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.zoom(0.001));
    expect(await vistaDe(page, 'v.zoomActual')).toBe(1);
});

test('ubica: el texto de las etiquetas clavadas se rehace con más resolución al acercar', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), q.id);
    await expect.poll(() => vistaDe(page, `v.resolucionClavada('${q.id}')`)).toBeGreaterThan(0);
    const a = await vistaDe(page, `v.resolucionClavada('${q.id}')`);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.zoom(3));
    await expect.poll(() => vistaDe(page, `v.resolucionClavada('${q.id}')`)).toBeGreaterThan(a);
});

/* ------------------------------ Efectos, fondo vivo y cambio de mundo ------------------------------ */

test('ubica: al acertar hay destello y el fondo reacciona', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [q] = (await partida(page)).puntos;
    await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), q.id);
    await expect.poll(() => vistaDe(page, 'v.ultimoEfecto')).toBe('destello');
    expect(await page.evaluate(() => /** @type {any} */ (window).UbDebug.reacciones)).toContain('acierto');
});

test('ubica: al fallar el punto tiembla', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [a, b] = (await partida(page)).puntos;
    await arrastrarA(page, a.id, await enPantalla(page, 'puntoEnPantalla', b.id));
    await expect.poll(() => vistaDe(page, 'v.ultimoEfecto')).toBe('temblor');
    expect(await page.evaluate(() => /** @type {any} */ (window).UbDebug.reacciones)).toContain('error');
});

test('ubica: al completar, balanceo y confeti', async ({ page }) => {
    await preparar(page);
    // Sin el paso automático a modo ligero: con varias pruebas a la vez los fotogramas bajan y quitaría el balanceo.
    await empezar(page, 0, 4, '&ub-sin-ligero=1');
    for (const q of (await partida(page)).puntos) await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), q.id);
    await expect.poll(() => vistaDe(page, 'v.ultimoEfecto')).toBe('celebrar');
    expect(await vistaDe(page, 'v.confeti')).toBeGreaterThan(0);
    expect(await vistaDe(page, 'v.balanceos')).toBeGreaterThan(0);
});

test('ubica: con movimiento reducido no hay vuelo, temblor, balanceo ni confeti, y la partida termina igual', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await preparar(page);
    await empezar(page);
    const [a, b] = (await partida(page)).puntos;
    await arrastrarA(page, a.id, await enPantalla(page, 'puntoEnPantalla', b.id));
    expect(await vistaDe(page, 'v.animaciones()')).toBe(0);
    for (const q of (await partida(page)).puntos) await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), q.id);
    expect(await vistaDe(page, 'v.animaciones()')).toBe(0);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    expect(await vistaDe(page, 'v.confeti')).toBe(0);
    expect(await vistaDe(page, 'v.balanceos')).toBe(0);
});

test('ubica: cambiar de mundo cambia el tablero y conserva aciertos y la etiqueta en la mano', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const [a, b] = (await partida(page)).puntos;
    await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), a.id);
    const marcoAntes = await vistaDe(page, 'v.claveMarco()');
    const e = await enPantalla(page, 'etiquetaEnPantalla', b.id), d = await enPantalla(page, 'puntoEnPantalla', b.id);
    await page.mouse.move(e.x, e.y);
    await page.mouse.down();
    await page.mouse.move(e.x + 30, e.y + 20, { steps: 4 });
    const nuevo = (await page.evaluate(() => document.body.dataset.world)) === 'espacio' ? 'playa' : 'espacio';
    await page.evaluate((m) => /** @type {any} */ (window).EVJuego.setMundo(m), nuevo);
    await expect.poll(() => vistaDe(page, 'v.mundo')).toBe(nuevo);
    expect(await vistaDe(page, 'v.claveMarco()')).not.toBe(marcoAntes);
    await page.mouse.move(d.x, d.y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => (await partida(page)).aciertos).toBe(2);
});

test('ubica: la capa de reacciones cubre la ventana sin figuras viejas encima del paisaje', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    const capa = page.locator('#mundo-fondo .lab-fondo');
    await expect(capa).toHaveCount(1);
    const caja = await capa.boundingBox();
    const vp = page.viewportSize();
    if (!caja || !vp) throw new Error('sin capa');
    expect(caja.width).toBeGreaterThanOrEqual(vp.width - 2);
    expect(caja.height).toBeGreaterThanOrEqual(vp.height - 2);
    // Las figuras flotantes de los fondos anteriores están apagadas: el paisaje animado del marco ya tiene las suyas.
    await expect(capa.locator('g g')).toHaveCount(0);
});

test('ubica: el modo ligero quita sombras y balanceo', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    expect(await vistaDe(page, 'v.sombrasVisibles()')).toBeGreaterThan(0);
    await page.evaluate(() => /** @type {any} */ (window).UbDebug.vista.aligerar());
    expect(await vistaDe(page, 'v.sombrasVisibles()')).toBe(0);
    for (const q of (await partida(page)).puntos) await page.evaluate((id) => /** @type {any} */ (window).UbDebug.ubicar(id), q.id);
    await expect.poll(() => vistaDe(page, 'v.ultimoEfecto')).toBe('celebrar');
    expect(await vistaDe(page, 'v.balanceos')).toBe(0);
});

/* ------------------------------ Piel: ventanas, tamaños, contraste y cursores ------------------------------ */

test('ubica: las ventanas llevan el tablero del mundo', async ({ page }) => {
    await preparar(page);
    await page.goto(URL);
    await expect(page.locator('#categoryModal')).toBeVisible({ timeout: 15_000 });
    const marco = () => page.locator('#categoryModal .modal-content').evaluate((el) => getComputedStyle(el).getPropertyValue('--ub-marco'));
    await expect.poll(marco).toContain('data:image/png');
    const borde = await page.locator('#categoryModal .modal-content').evaluate((el) => getComputedStyle(el).borderImageSource);
    expect(borde).toContain('data:image/png');
    const antes = await marco();
    const nuevo = (await page.evaluate(() => document.body.dataset.world)) === 'espacio' ? 'pradera' : 'espacio';
    await page.evaluate((m) => /** @type {any} */ (window).EVJuego.setMundo(m), nuevo);
    await expect.poll(marco).not.toBe(antes);
    await expect(page.locator('#categoryModal .ev-eyebrow')).toHaveText('Paso 1 de 2');
});

/** Contraste WCAG entre el color de texto del elemento y el primer fondo opaco de sus ancestros (null si no hay fondo opaco). */
function contrasteDe(/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ selector) {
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
    test(`ubica: tema ${tema}: contraste AA en ventanas, botones y reloj`, async ({ page }) => {
        await preparar(page);
        await page.addInitScript((t) => { try { localStorage.setItem('ev-theme', t); } catch (e) { /* sin storage */ } }, tema);
        /** @type {string[]} */
        const flojos = [];
        const medir = async (/** @type {string} */ sel) => {
            await expect(page.locator(sel).first(), sel).toBeVisible();
            const c = await contrasteDe(page, sel);
            if (c === null || c < 4.5) flojos.push(`${sel}: ${c === null ? 'sin fondo opaco' : c.toFixed(2)}`);
        };
        await page.goto(URL + '?ub-prueba=1');
        await expect(page.locator('#categoryModal')).toBeVisible({ timeout: 15_000 });
        await medir('#categoryModal .modal-title');
        await medir('#categoryModal .ev-eyebrow');
        await medir('#categoryModal .jv-choice__name');
        await page.locator('#categoryModal .jv-choice--cat').first().click();
        await expect(page.locator('#nivelModal')).toBeVisible();
        await medir('#nivelModal .modal-title');
        await medir('#nivelModal .jv-choice__name');
        await medir('#nivelModal .jv-choice__desc');
        await page.locator('#nivelModal .nivel-container').first().click();
        await expect.poll(() => page.evaluate(() => !!(/** @type {any} */ (window).UbDebug.vista)), { timeout: 15_000 }).toBe(true);
        await medir('#resetGame');
        await medir('#checkAnswers');
        await medir('#contador');
        expect(flojos, `contrastes por debajo de 4,5:1 en tema ${tema}`).toEqual([]);
    });
}

for (const [width, height] of [[1366, 768], [1280, 600], [1024, 1366]]) {
    test(`ubica: a ${width}×${height} la escena y los botones caben sin desplazarse ni tapar etiquetas`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await preparar(page);
        await empezar(page);
        const main = await page.locator('main.jv-stage').evaluate((m) => ({ sobra: m.scrollHeight - m.clientHeight, ancho: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        expect(main.sobra).toBeLessThanOrEqual(2);
        expect(main.ancho).toBeLessThanOrEqual(0);
        for (const sel of ['#ub-lienzo canvas', '#zoomIn', '#panDown', '#resetGame', '#checkAnswers']) {
            const r = await page.locator(sel).boundingBox();
            if (!r) throw new Error(sel);
            expect(r.x, sel).toBeGreaterThanOrEqual(0);
            expect(r.x + r.width, sel).toBeLessThanOrEqual(width + 1);
            expect(r.y + r.height, sel).toBeLessThanOrEqual(height + 1);
            if (sel !== '#ub-lienzo canvas') expect(Math.min(r.width, r.height), sel).toBeGreaterThanOrEqual(32);
        }
        // Ningún botón tapa una etiqueta colgada
        const etiquetas = await page.evaluate(() => /** @type {any} */ (window).UbDebug.partida.etiquetas.map((/** @type {string} */ id) => /** @type {any} */ (window).UbDebug.vista.etiquetaEnPantalla(id)));
        for (const sel of ['#resetGame', '#checkAnswers', '#zoomIn', '#zoomOut', '#panUp', '#panDown', '#panLeft', '#panRight']) {
            const r = await page.locator(sel).boundingBox();
            if (!r) throw new Error(sel);
            for (const e of etiquetas) expect(e.x > r.x && e.x < r.x + r.width && e.y > r.y && e.y < r.y + r.height, `${sel} tapa una etiqueta`).toBe(false);
        }
    });
}

const cursorDe = (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).cursor);

test('ubica: cursor de chincheta por mundo y mano al arrastrar', async ({ page }) => {
    await preparar(page);
    await empezar(page);
    const mundo = await page.evaluate(() => document.body.dataset.world);
    expect(await cursorDe(page, '#ub-lienzo canvas')).toContain(`chincheta-${mundo}.svg`);
    const [q] = (await partida(page)).puntos;
    const e = await enPantalla(page, 'etiquetaEnPantalla', q.id);
    await page.mouse.move(e.x, e.y);
    await page.mouse.down();
    await page.mouse.move(e.x + 30, e.y + 30, { steps: 4 });
    await expect(page.locator('#ub-lienzo')).toHaveClass(/ub-arrastrando/);
    expect(await cursorDe(page, '#ub-lienzo canvas')).toContain('mano.svg');
    await page.mouse.up();
    await expect(page.locator('#ub-lienzo')).not.toHaveClass(/ub-arrastrando/);
});

test('ubica: con forced-colors, cursores del sistema', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await preparar(page);
    await empezar(page);
    expect(await cursorDe(page, '#ub-lienzo canvas')).not.toContain('url(');
    expect(await cursorDe(page, '#resetGame')).not.toContain('url(');
});

for (const [width, height] of [[1366, 768], [1280, 600], [1024, 1366]]) {
    test(`ubica: a ${width}×${height} los 4 temas caben sin desplazarse`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await preparar(page);
        await page.goto(URL);
        const tarjetas = page.locator('#categoryModal .jv-choice--cat');
        await expect(tarjetas).toHaveCount(4, { timeout: 15_000 });
        await expect(page.locator('#categoryModal')).toBeVisible();
        await page.waitForTimeout(400); // fin del fundido de Bootstrap
        const cajas = await tarjetas.evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().toJSON()));
        for (const c of cajas) { expect(c.bottom).toBeLessThanOrEqual(height); expect(c.right).toBeLessThanOrEqual(width); }
        // En horizontal, los 4 en una fila
        // (los papeles van un poco torcidos: sus bordes de arriba difieren unos px)
        if (width > height) expect(Math.max(...cajas.map((c) => c.top)) - Math.min(...cajas.map((c) => c.top))).toBeLessThan(20);
    });
}

test('ubica: si el mapa no se puede bajar, avisa y deja reintentar (no se queda en blanco)', async ({ page }) => {
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await preparar(page);
    await page.route('**/arrastra/img/*.webp', (r) => r.fulfill({ status: 404, body: '' }));
    await page.goto(URL);
    await page.locator('#categoryModal .jv-choice--cat').first().click({ timeout: 15_000 });
    await page.locator('#nivelModal .nivel-container').first().click();
    await expect(page.locator('.swal2-popup')).toContainText('No se pudo cargar el mapa', { timeout: 10_000 });
    await expect(page.locator('.swal2-confirm')).toHaveText('Reintentar');
    expect(errores).toEqual([]);
});
