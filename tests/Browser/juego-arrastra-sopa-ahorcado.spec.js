// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Piel «Explora vivo» por dentro (fase 2) de tres juegos: «Arrastra y suelta» (arrastra), «Sopa de letras» (sopa_letras) y
 * «Adivina la palabra» (juego_ahorcado). Vistas: resources/views/juegos/juego/{arrastra,sopa_letras,juego_ahorcado}.blade.php;
 * CSS: css/ev/piel-juego-{arrastra,sopa,ahorcado}.css; JS: juegos/juegos/<slug>/hud-ev.js (mueve los contadores al HUD del marco).
 *
 * Cubre: HUD con los contadores y los ids originales; recorrer nivel/categoría hasta arrancar cada juego (también con teclado);
 * que la intro de sopa y ahorcado no tape el HUD y que «Omitir» funcione; un solo h1; sin desborde horizontal a 375 px; tema
 * claro y oscuro; y partidas completas hasta el diálogo final de guardado.
 *
 * Las pruebas INTERCEPTAN `/api/v1/resultados` y `/api/v1/ranking`: no escriben filas en la base y valen contra cualquier
 * servidor. Marcan «No volver a preguntar» de pantalla completa (si no, el diálogo #dlg-fs, modal, taparía el juego).
 *
 * Errores de JS HEREDADOS que no introduce la piel (ver juegos-paginas.spec.js): `panzoom.on` (arrastra), `$.widget` (sopa) y
 * `btnInicio is not defined` (ahorcado.js compruebaFin() asigna `btnInicio.onclick`, un elemento que no existe; salta al terminar cada palabra).
 */

const ERRORES_HEREDADOS = ['panzoom.on is not a function', '$.widget is not a function', 'btnInicio is not defined'];

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
});

/** Intercepta la API: devuelve los cuerpos enviados para poder comprobar el guardado. */
async function interceptarApi(page) {
    /** @type {any[]} */
    const cuerpos = [];
    await page.route('**/api/v1/resultados', async (route) => {
        cuerpos.push(route.request().postDataJSON());
        await route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    return cuerpos;
}

/** Recoge los errores de JS de la página que no son heredados. */
function vigilarErrores(page) {
    /** @type {string[]} */
    const errores = [];
    page.on('pageerror', (e) => { if (!ERRORES_HEREDADOS.includes(e.message)) errores.push(e.message); });
    return errores;
}

/**
 * Espera a que termine el fundido (300 ms) de un modal de Bootstrap. Bootstrap IGNORA `hide()` mientras el modal está en
 * transición, y los juegos cierran el modal en el mismo clic: una persona no llega a pulsar en 300 ms, un script sí.
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 */
async function modalListo(page, selector) {
    await expect(page.locator(selector)).toBeVisible();
    await page.waitForTimeout(450);
}

/** Arranca arrastra: categoría (con TECLADO, para comprobar que las tarjetas son operables) y nivel Principiante. */
async function arrancarArrastra(page) {
    await page.goto('/juegos/juegos/arrastra/');
    await modalListo(page, '#categoryModal');
    const tarjeta = page.locator('#categoriesGrid .category-card').first();
    await expect(tarjeta).toHaveAttribute('role', 'button');
    await tarjeta.focus();
    await page.keyboard.press('Enter');
    await modalListo(page, '#nivelModal');
    await page.locator('#nivelModal .nivel-container').first().click();
    await expect(page.locator('#optionsContainer .draggable')).toHaveCount(8);
    await expect(page.locator('#categoryModal')).toBeHidden();
    await expect(page.locator('#nivelModal')).toBeHidden();
}

/** Intro de Genio de sopa/ahorcado: espera «Omitir», lo pulsa y devuelve el aviso de categoría de SweetAlert2. */
async function omitirIntro(page) {
    const omitir = page.locator('#btnomitir');
    await expect(omitir).toBeVisible({ timeout: 15000 });
    await omitir.click();
    await expect(page.locator('.swal2-popup .jv-choice--cat').first()).toBeVisible({ timeout: 15000 });
}

/** Arranca sopa: intro -> categoría -> nivel Principiante (modal de Bootstrap) -> tablero. */
async function arrancarSopa(page) {
    await page.goto('/juegos/juegos/sopa_letras/');
    await omitirIntro(page);
    await page.locator('.swal2-popup .jv-choice--cat').first().click();
    await modalListo(page, '#nivelModal');
    await page.locator('#nivelModal .nivel-container').first().click();
    await expect(page.locator('#juego .puzzleSquare').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#nivelModal')).toBeHidden();
}

/** Arranca ahorcado: intro -> categoría -> nivel (ambos de SweetAlert2) -> primera palabra. */
async function arrancarAhorcado(page) {
    await page.goto('/juegos/juegos/juego_ahorcado/');
    await omitirIntro(page);
    await page.locator('.swal2-popup .jv-choice--cat').first().click();
    const nivel = page.locator('.swal2-popup .ah-niveles .jv-choice').first();
    await expect(nivel).toBeVisible();
    await nivel.click();
    await expect(page.locator('#abcdario .letra').first()).toBeVisible({ timeout: 10000 });
}

const ARRANQUES = {
    arrastra: arrancarArrastra,
    sopa_letras: arrancarSopa,
    juego_ahorcado: arrancarAhorcado,
};

/** Ids que cada juego mueve al HUD (nodos que conservan su id). */
const IDS_HUD = {
    arrastra: ['contador'],
    sopa_letras: ['contador'],
    juego_ahorcado: ['numero', 'intentos', 'acierto'],
};

// ---------------------------------------------------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------------------------------------------------
for (const slug of Object.keys(ARRANQUES)) {
    test(`${slug}: el HUD del marco aloja los contadores con sus ids originales y la partida los actualiza`, async ({ page }) => {
        const errores = vigilarErrores(page);
        await interceptarApi(page);
        await ARRANQUES[slug](page);

        const stats = page.locator('#hud #hud-stats');
        await expect(stats).toBeVisible();
        for (const id of IDS_HUD[slug]) {
            // Un único nodo con ese id y colgando del HUD, no del <main> (se MOVIÓ, no se copió).
            await expect(page.locator(`#${id}`)).toHaveCount(1);
            await expect(stats.locator(`#${id}`)).toHaveCount(1);
            await expect(page.locator(`main #${id}`)).toHaveCount(0);
        }

        if (slug === 'juego_ahorcado') {
            await expect(page.locator('#numero')).toHaveText('Palabra 1 de 10');
            await expect(page.locator('#intentos')).toHaveText('6');
            // Un fallo y un acierto: el contador baja, la tecla queda deshabilitada y marcada, y el aviso aparece en el HUD.
            const palabra = await page.evaluate(() => /** @type {any} */ (window).palabra);
            const mala = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('').find((c) => !palabra.includes(c));
            await page.locator(`#abcdario #${mala}`).click();
            await expect(page.locator('#intentos')).toHaveText('5');
            await expect(page.locator(`#abcdario #${mala}`)).toBeDisabled();
            await expect(page.locator(`#abcdario #${mala}`)).toHaveClass(/is-miss/);
            await expect(page.locator(`#abcdario #${mala}`)).toHaveAttribute('aria-label', `${mala}, fallo`);
            const buena = palabra.split('').find((c) => c !== ' ' && c !== '.' && document_tiene_tecla(c));
            if (buena) {
                await page.locator(`#abcdario [id="${buena}"]`).click();
                await expect(page.locator(`#abcdario [id="${buena}"]`)).toHaveClass(/is-hit/);
            }
        } else {
            // Contador de la partida: arranca en 04:00 (arrastra, 4 min) o 10:00 (sopa, 10 min) y baja.
            await expect.poll(async () => (await page.locator('#contador').textContent()) ?? '', { timeout: 8000 }).toMatch(slug === 'arrastra' ? /^03:5\d$/ : /^09:5\d$/);
            // La barra del HUD se llena según el tiempo restante y el temporizador es un role=timer con nombre.
            await expect(page.locator('#hud-stats .jv-timer')).toBeVisible();
            await expect(page.locator('#contador')).toHaveAttribute('role', 'timer');
        }
        expect(errores).toEqual([]);
    });
}

/** `intento()` solo acepta letras A-Z, Ñ y 0-9 (las teclas que genera ahorcado.js); evita caracteres sueltos de la pista. */
function document_tiene_tecla(c) { return /^[A-ZÑ0-9]$/.test(c); }

// ---------------------------------------------------------------------------------------------------------------------
// Controles propios conservados
// ---------------------------------------------------------------------------------------------------------------------
test('arrastra: zoom, desplazamiento, reiniciar y salir son botones ev-btn con nombre accesible y siguen con sus ids', async ({ page }) => {
    await interceptarApi(page);
    await arrancarArrastra(page);
    for (const [id, nombre] of [['zoomIn', /Acercar/], ['zoomOut', /Alejar/], ['panUp', /arriba/], ['panDown', /abajo/], ['panLeft', /izquierda/], ['panRight', /derecha/]]) {
        const b = page.locator(`button#${id}`);
        await expect(b).toBeVisible();
        await expect(b).toHaveAttribute('aria-label', nombre);
        const caja = await b.boundingBox();
        expect(caja && caja.width >= 43.5 && caja.height >= 43.5, `${id} debe medir ≥44 px`).toBe(true);
    }
    // El zoom sigue funcionando (game.js enlaza el click por id): la transformación del lienzo cambia.
    const antes = await page.locator('#gameArea').evaluate((e) => getComputedStyle(e).transform);
    await page.locator('#zoomIn').click();
    await expect.poll(() => page.locator('#gameArea').evaluate((e) => getComputedStyle(e).transform)).not.toBe(antes);
    await expect(page.locator('#resetGame')).toHaveText(/Reiniciar/);
    await expect(page.locator('#checkAnswers')).toHaveText(/Salir/);
});

test('sopa_letras y juego_ahorcado: sus botones propios son ev-btn (Resolver, Saltar, Volver) con los ids de siempre', async ({ page }) => {
    await interceptarApi(page);
    // «Resolver» solo se ve cuando hay partida: antes de crearla el panel de opciones está oculto (sin fila de paneles colapsada).
    await arrancarSopa(page);
    await expect(page.locator('button#solve.ev-btn')).toBeVisible();
    await page.goto('/juegos/juegos/juego_ahorcado/');
    await expect(page.locator('button#reset.ev-btn')).toContainText('Saltar');
    await expect(page.locator('button#pista.ev-btn')).toContainText('Volver');
});

// ---------------------------------------------------------------------------------------------------------------------
// Intro de sopa y ahorcado
// ---------------------------------------------------------------------------------------------------------------------
for (const slug of ['sopa_letras', 'juego_ahorcado']) {
    test(`${slug}: la intro queda por debajo del HUD, el HUD sigue usable y «Omitir» funciona`, async ({ page }) => {
        await interceptarApi(page);
        await page.goto(`/juegos/juegos/${slug}/`);
        await expect(page.locator('#btnomitir')).toBeVisible({ timeout: 15000 });

        // Geometría: el overlay empieza donde acaba el HUD y su z-index es menor que el del HUD (--ev-z-sticky = 100).
        const geo = await page.evaluate(() => {
            const hud = /** @type {HTMLElement} */ (document.getElementById('hud')).getBoundingClientRect();
            const ov = /** @type {HTMLElement} */ (document.querySelector('.overlay'));
            return { hudBottom: hud.bottom, ovTop: ov.getBoundingClientRect().top, ovZ: Number(getComputedStyle(ov).zIndex), hudZ: Number(getComputedStyle(/** @type {HTMLElement} */ (document.getElementById('hud'))).zIndex) };
        });
        expect(geo.ovTop).toBeGreaterThanOrEqual(geo.hudBottom - 1);
        expect(geo.ovZ).toBeLessThan(geo.hudZ);

        // El HUD responde durante la intro: tema y «Mundo» (diálogo nativo), y el enlace de volver apunta al portal.
        const tema = page.locator('#hud [data-ev-theme-toggle]');
        const antes = await page.locator('html').getAttribute('data-theme');
        await tema.click();
        await expect.poll(() => page.locator('html').getAttribute('data-theme')).not.toBe(antes);
        await page.locator('#btn-mundo').click();
        await expect(page.locator('#dlg-mundo')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('#dlg-mundo')).toBeHidden();
        await expect(page.locator('#hud a[aria-label="Volver al portal de juegos"]')).toHaveAttribute('href', /\/juegos$/);

        // «Omitir» sigue accesible (no queda tapado por el HUD ni por el overlay) y abre la selección de categoría.
        const caja = await page.locator('#btnomitir').boundingBox();
        expect(caja && caja.y >= geo.hudBottom - 1, '«Omitir» debe quedar bajo el HUD').toBe(true);
        await page.locator('#btnomitir').click();
        await expect(page.locator('.swal2-popup .jv-choice--cat')).toHaveCount(7, { timeout: 15000 });
    });
}

// ---------------------------------------------------------------------------------------------------------------------
// Un solo h1
// ---------------------------------------------------------------------------------------------------------------------
for (const slug of Object.keys(ARRANQUES)) {
    test(`${slug}: un solo h1 (el del HUD), también con los modales abiertos y en partida`, async ({ page }) => {
        await interceptarApi(page);
        await page.goto(`/juegos/juegos/${slug}/`);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('#hud h1')).toHaveCount(1);
        await ARRANQUES[slug](page);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('#hud h1')).toHaveCount(1);
        // Los títulos propios son h2 (modales de nivel/categoría y paneles).
        await expect(page.locator('main h1, .modal h1, .swal2-container h1')).toHaveCount(0);
    });
}

// ---------------------------------------------------------------------------------------------------------------------
// 375 px sin desborde horizontal
// ---------------------------------------------------------------------------------------------------------------------
test.describe('375 px', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    for (const slug of Object.keys(ARRANQUES)) {
        test(`${slug}: sin desborde horizontal a 375 px (carga y partida) y el escenario cabe bajo el HUD`, async ({ page }) => {
            await interceptarApi(page);
            const medir = () => page.evaluate(() => {
                const m = /** @type {HTMLElement} */ (document.querySelector('main'));
                const hud = /** @type {HTMLElement} */ (document.getElementById('hud')).getBoundingClientRect();
                return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, mainSw: m.scrollWidth, mainCw: m.clientWidth, mainTop: m.getBoundingClientRect().top, hudBottom: hud.bottom, mainH: m.getBoundingClientRect().height, vh: window.innerHeight };
            });
            await page.goto(`/juegos/juegos/${slug}/`);
            let r = await medir();
            expect(r.sw, 'documento al cargar').toBeLessThanOrEqual(r.cw);
            await ARRANQUES[slug](page);
            await page.waitForTimeout(500);
            r = await medir();
            expect(r.sw, 'documento en partida').toBeLessThanOrEqual(r.cw);
            expect(r.mainSw, '<main> en partida').toBeLessThanOrEqual(r.mainCw);
            // El escenario mide lo que queda bajo el HUD (la altura real, no los 64 px del valor por defecto).
            expect(r.mainTop).toBeGreaterThanOrEqual(r.hudBottom - 1);
            expect(r.mainH).toBeLessThanOrEqual(r.vh - r.hudBottom + 1);
        });
    }
});

// ---------------------------------------------------------------------------------------------------------------------
// Tema claro y oscuro
// ---------------------------------------------------------------------------------------------------------------------
for (const slug of Object.keys(ARRANQUES)) {
    test(`${slug}: el HUD y el juego cambian con el tema claro y oscuro`, async ({ page }) => {
        await interceptarApi(page);
        /** @type {Record<string, number>} */
        const luz = {};
        for (const tema of ['light', 'dark']) {
            await page.addInitScript((t) => { try { localStorage.setItem('ev-theme', t); } catch (e) { /* sin storage */ } }, tema);
            await ARRANQUES[slug](page);
            await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
            // Luminosidad aproximada (0-255) del texto del HUD y del fondo del HUD: son opuestas según el tema.
            luz[tema] = await page.evaluate((id) => {
                const el = /** @type {HTMLElement} */ (document.getElementById(id));
                const n = (getComputedStyle(el).color.match(/\d+(\.\d+)?/g) || ['0', '0', '0']).slice(0, 3).map(Number);
                return (n[0] + n[1] + n[2]) / 3;
            }, IDS_HUD[slug][0]);
            if (tema === 'dark') {
                // Los paneles y modales usan tokens: ningún texto del <main> queda negro sobre fondo oscuro.
                const panel = await page.evaluate(() => {
                    const el = /** @type {HTMLElement} */ (document.querySelector('main .ev-glass, main .ar-lateral, main #pal'));
                    const n = (s) => (s.match(/\d+(\.\d+)?/g) || ['0', '0', '0']).slice(0, 3).map(Number);
                    const t = n(getComputedStyle(el).color);
                    return (t[0] + t[1] + t[2]) / 3;
                });
                expect(panel, 'texto del panel en oscuro').toBeGreaterThan(150);
            }
        }
        expect(luz.dark, 'texto del HUD en oscuro más claro que en claro').toBeGreaterThan(luz.light + 60);
    });
}

// ---------------------------------------------------------------------------------------------------------------------
// Partidas completas hasta el diálogo final
// ---------------------------------------------------------------------------------------------------------------------
test('arrastra: colocar las 8 piezas abre el aviso de victoria y el diálogo final con el resultado enviado', async ({ page }) => {
    const errores = vigilarErrores(page);
    await interceptarApi(page);
    await arrancarArrastra(page);

    // Suelta cada pieza sobre su punto con eventos de arrastre reales de DOM (dragstart en la pieza, drop en el lienzo).
    const nombres = await page.locator('#optionsContainer .draggable').evaluateAll((els) => els.map((e) => /** @type {HTMLElement} */ (e).dataset.name));
    expect(nombres).toHaveLength(8);
    for (const nombre of nombres) {
        await page.evaluate((n) => {
            const pieza = /** @type {HTMLElement} */ ([...document.querySelectorAll('#optionsContainer .draggable')].find((e) => /** @type {HTMLElement} */ (e).dataset.name === n));
            const punto = /** @type {HTMLElement} */ ([...document.querySelectorAll('#gameArea .target-point')].find((e) => /** @type {HTMLElement} */ (e).dataset.name === n));
            const r = punto.getBoundingClientRect();
            pieza.dispatchEvent(new DragEvent('dragstart', { bubbles: true }));
            document.getElementById('gameArea')?.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
        }, nombre);
    }
    await expect(page.locator('#gameArea .correct')).toHaveCount(8);
    await expect(page.locator('.swal2-popup')).toContainText('Felicidades', { timeout: 5000 });
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
    expect(errores).toEqual([]);
});

test('sopa_letras: encontrar las 10 palabras muestra la victoria y abre el diálogo final', async ({ page }) => {
    const errores = vigilarErrores(page);
    await interceptarApi(page);
    await arrancarSopa(page);
    await expect(page.locator('#Palabras li')).toHaveCount(10);

    // Con la solución del propio wordfind se hace el gesto real de cada palabra: mousedown, mouseenter por las casillas, mouseup.
    await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const encontradas = w.wordfind.solve(w.gamePuzzle, w.words).found;
        encontradas.forEach((/** @type {any} */ f) => {
            const siguiente = w.wordfind.orientations[f.orientation];
            const casillas = [];
            for (let i = 0; i < f.word.length; i++) {
                const p = siguiente(f.x, f.y, i);
                casillas.push(w.$(`[x="${p.x}"][y="${p.y}"]`));
            }
            casillas[0].trigger('mousedown');
            casillas.slice(1).forEach((c) => c.trigger('mouseenter'));
            casillas[casillas.length - 1].trigger('mouseup');
        });
    });
    await expect(page.locator('#final')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#final h1')).toHaveCount(0);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
    expect(errores).toEqual([]);
});

test('juego_ahorcado: jugar las 10 palabras llega a la pantalla final y abre el diálogo de guardado', async ({ page }) => {
    test.setTimeout(120000);
    const errores = vigilarErrores(page);
    await interceptarApi(page);
    await arrancarAhorcado(page);

    for (let ronda = 1; ronda <= 10; ronda++) {
        await expect(page.locator('#numero')).toHaveText(`Palabra ${ronda} de 10`, { timeout: 10000 });
        // Se juegan las letras de la palabra; si alguna no tiene tecla (signos), se agotan los intentos con letras que no están.
        await page.evaluate(() => {
            const w = /** @type {any} */ (window);
            const unicas = [...new Set(String(w.palabra).split(''))].filter((c) => c !== ' ');
            const jugables = unicas.filter((c) => document.getElementById(c));
            // try/catch: al completar la palabra compruebaFin() lanza el error heredado `btnInicio is not defined` (después de lo importante).
            const jugar = (c) => { try { w.intento(c); } catch (e) { /* heredado */ } };
            jugables.forEach((c) => { if (w.cont > 0 && !(/** @type {HTMLButtonElement} */ (document.getElementById(c))).disabled) jugar(c); });
            if (w.oculta.indexOf('_') !== -1) {
                'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789'.split('').filter((c) => !unicas.includes(c)).forEach((c) => { if (w.cont > 0) jugar(c); });
            }
        });
    }
    await expect(page.locator('#final')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#final h1')).toHaveCount(0);
    await expect(page.locator('#texto_final')).not.toBeEmpty();
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 5000 });
    expect(errores).toEqual([]);
});
