// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Piel «Explora vivo» por dentro (fase 2) de tres juegos: «Arrastra y suelta» (arrastra), «Sopa de letras» (sopa_letras) y
 * «Adivina la palabra» (juego_ahorcado). Vistas: resources/views/juegos/juego/{arrastra,sopa_letras,juego_ahorcado}.blade.php;
 * CSS: css/ev/piel-juego-{arrastra,sopa,ahorcado}.css; JS: sopa_letras/hud-ev.js, arrastra/js/ub-juego.js y juego_ahorcado/js/ah-juego.js.
 * La sopa vestida (trazos, cursores, mundo) tiene sus propias pruebas en juego-sopa.spec.js, «Ubica los puntos» (arrastra, escena de
 * Phaser desde 2026-12-12) las suyas en juego-ubica.spec.js y «Adivina la palabra» con su rescate (2026-12-14) en juego-adivina.spec.js.
 *
 * Cubre: HUD con los contadores y los ids originales; recorrer nivel/categoría hasta arrancar cada juego (también con teclado);
 * que sopa y ahorcado abran la ventana de tema sin intro; un solo h1; sin desborde horizontal a 375 px; tema
 * claro y oscuro; y partidas completas hasta el diálogo final de guardado.
 *
 * Las pruebas INTERCEPTAN `/api/v1/resultados` y `/api/v1/ranking`: no escriben filas en la base y valen contra cualquier
 * servidor. Marcan «No volver a preguntar» de pantalla completa (si no, el diálogo #dlg-fs, modal, taparía el juego).
 *
 * Errores de JS HEREDADOS que no introduce la piel: ninguno desde que «Adivina la palabra» dejó ahorcado.js (2026-12-14), que
 * lanzaba `btnInicio is not defined` al terminar cada palabra. La lista se conserva por si vuelve a hacer falta.
 */

/** @type {string[]} */
const ERRORES_HEREDADOS = [];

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
    const tarjeta = page.locator('#categoriesGrid button.jv-choice--cat').first();
    await tarjeta.focus();
    await page.keyboard.press('Enter');
    await modalListo(page, '#nivelModal');
    await page.locator('#nivelModal .nivel-container').first().click();
    // La escena está lista cuando ub-juego.js coloca los botones sobre ella.
    await expect(page.locator('.ub-escenario--lista #ub-lienzo canvas')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#categoryModal')).toBeHidden();
    await expect(page.locator('#nivelModal')).toBeHidden();
}

/** Tarjetas de categoría: sopa las tiene en el diálogo #categoriaModal (2026-12-12); ahorcado, en #ahTemaModal (2026-12-14). */
const CATEGORIAS = { sopa_letras: '#categoriaModal .jv-choice--cat', juego_ahorcado: '#ahTemaModal .jv-choice--cat' };

/** Sopa y ahorcado ya no tienen intro de Genio (2026-12-14): esperan a que se abra la ventana de tema con sus tarjetas. */
async function esperarTemas(page, slug) {
    await expect(page.locator(CATEGORIAS[slug]).first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(450);   // fundido de Bootstrap
}

/** Arranca sopa: intro -> categoría -> nivel Principiante (modal de Bootstrap) -> tablero. */
async function arrancarSopa(page) {
    await page.goto('/juegos/juegos/sopa_letras/');
    await esperarTemas(page, 'sopa_letras');
    await page.locator(CATEGORIAS.sopa_letras).first().click();
    await modalListo(page, '#nivelModal');
    await page.locator('#nivelModal .nivel-container').first().click();
    await expect(page.locator('#juego .puzzleSquare').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#nivelModal')).toBeHidden();
}

/** Arranca ahorcado: intro -> tema (#ahTemaModal) -> nivel Principiante (#ahNivelModal) -> primera palabra. Con ?ah-prueba=1 (AhDebug). */
async function arrancarAhorcado(page) {
    await page.goto('/juegos/juegos/juego_ahorcado/?ah-prueba=1');
    await esperarTemas(page, 'juego_ahorcado');
    await page.locator(CATEGORIAS.juego_ahorcado).first().click();
    await modalListo(page, '#ahNivelModal');
    await page.locator('#ahNivelModal [data-nivel="1"]').click();
    await expect(page.locator('#abcdario .letra').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#ahNivelModal')).toBeHidden();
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
    juego_ahorcado: ['numero', 'intentos', 'racha', 'acierto'],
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
            const palabra = await page.evaluate(() => /** @type {any} */ (window).AhDebug.partida.palabra);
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

/** Solo hay teclas para A-Z, Ñ y 0-9 (las que pinta ah-juego.js); espacios y signos de la palabra se ven desde el principio. */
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
    // Que el zoom y las flechas mueven el mapa lo comprueba juego-ubica.spec.js (la escena de Phaser no se ve desde el DOM).
    // El «Reiniciar» propio (#resetGame) queda oculto: lo sustituye el común del encabezado.
    await expect(page.locator('#resetGame')).toBeHidden();
    await expect(page.locator('#btn-reiniciar')).toBeVisible();
    await expect(page.locator('#checkAnswers')).toHaveText(/Salir/);
});

test('sopa_letras y juego_ahorcado: sus botones propios son ev-btn (Rendirse, Saltar) con los ids de siempre', async ({ page }) => {
    await interceptarApi(page);
    // «Rendirse» (antes «Resolver») solo se ve cuando hay partida: antes de crearla el panel de opciones está oculto.
    await arrancarSopa(page);
    await expect(page.locator('button#solve.ev-btn')).toContainText('Rendirse');
    await page.goto('/juegos/juegos/juego_ahorcado/');
    await expect(page.locator('button#reset.ev-btn')).toContainText('Saltar');
    // «Adivina la palabra» ya no repite «Volver» abajo: está la flecha de volver de la barra superior.
    await expect(page.locator('button#pista')).toHaveCount(0);
});

// ---------------------------------------------------------------------------------------------------------------------
// Sin intro de Genio en sopa y ahorcado (2026-12-14)
// ---------------------------------------------------------------------------------------------------------------------
for (const slug of ['sopa_letras', 'juego_ahorcado']) {
    test(`${slug}: sin intro de Genio, la ventana de tema se abre sola bajo el HUD`, async ({ page }) => {
        await interceptarApi(page);
        await page.goto(`/juegos/juegos/${slug}/`);
        await expect(page.locator(CATEGORIAS[slug])).toHaveCount(7, { timeout: 15000 });
        await expect(page.locator(CATEGORIAS[slug]).first()).toBeVisible();
        await expect(page.locator('.overlay, #btnomitir, #bienvenida, #fondo_blanco')).toHaveCount(0);
        await expect(page.locator('#hud a[aria-label="Volver al portal de juegos"]')).toHaveAttribute('href', /\/juegos$/);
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
                // Los paneles y modales usan tokens: ningún texto del <main> queda negro sobre fondo oscuro. (arrastra ya no tiene
                // panel de HTML: la escena va en el lienzo; se mira su botón «Salir». Adivina la palabra pinta su tablero con el
                // color del mundo y papel claro con letra oscura en ambos temas: se mira el cartel del tablero, de letra blanca.)
                const panel = await page.evaluate(() => {
                    const el = /** @type {HTMLElement} */ (document.querySelector('main .ev-glass, main #pal, main .ub-menu #checkAnswers, main .ah-aviso'));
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
// arrastra: ubicar los 8 puntos hasta la ventana final se prueba en juego-ubica.spec.js (escena de Phaser, sin piezas en el DOM).

test('sopa_letras: encontrar las 10 palabras abre el diálogo final', async ({ page }) => {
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
    // Sin pantalla #final propia desde 2026-12-12: tras la ola de las fichas se abre la ventana común.
    await expect(page.locator('#final')).toHaveCount(0);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    expect(errores).toEqual([]);
});

test('juego_ahorcado: jugar las 10 palabras abre la ventana final común con el resultado (sin pantalla #final propia)', async ({ page }) => {
    test.setTimeout(120000);
    const errores = vigilarErrores(page);
    const cuerpos = await interceptarApi(page);
    await arrancarAhorcado(page);

    for (let ronda = 1; ronda <= 10; ronda++) {
        await expect(page.locator('#numero')).toHaveText(`Palabra ${ronda} de 10`, { timeout: 10000 });
        // Las impares se adivinan, las pares se pierden por intentos (AhDebug juega las letras como si se pulsaran).
        await page.evaluate((r) => { const d = /** @type {any} */ (window).AhDebug; if (r % 2) { d.resolver(); } else { d.fallar(); } d.siguiente(); }, ronda);
    }
    await expect(page.locator('#final')).toHaveCount(0);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    const res = await page.evaluate(() => /** @type {any} */ (window).AhDebug.resultado);
    expect(res).toMatchObject({ juego: 'Ahorcado', puntaje: 5, nivel: 'Principiante', logro: 0.5 });
    expect(cuerpos).toEqual([]);   // nada se guarda hasta que la persona lo pide en la ventana final
    expect(errores).toEqual([]);
});
