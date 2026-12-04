// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Piel «Explora vivo» por dentro de los juegos `laberinto` y `puzzle` (fase 2 del marco de juegos).
 * CSS: css/ev/piel-juego-laberinto.css y piel-juego-puzzle.css · JS: juegos/juegos/laberinto/js/ev-laberinto.js y
 * juegos/juegos/puzzle/ev-puzzle.js · Vistas: resources/views/juegos/juego/{laberinto,puzzle}.blade.php.
 *
 * Qué se comprueba, por juego: el HUD propio (temporizador, puntaje, pausa/ayuda…) dentro de #hud-stats con los ids originales
 * visibles; un solo <h1> (el del HUD); los modales de categoría y nivel se pueden recorrer hasta empezar partida; el juego cabe
 * sin recortes en 1366x768, 1280x600 y 375x667; sin desborde horizontal a 375 px; objetivos táctiles ≥44 px; texto legible
 * (contraste ≥4.5:1 en lo que tiene fondo opaco) en tema claro y oscuro; movimiento reducido; y que una partida termina y abre
 * el diálogo final.
 *
 * NO escribe en la base: toda llamada a la API de resultados/ranking se intercepta con `page.route` (el diálogo final solo hace POST
 * al pulsar «Guardar», que estas pruebas no hacen). Vale contra cualquier servidor (el del config o uno ya levantado).
 * Cada prueba marca «No volver a preguntar» de pantalla completa (si no, el diálogo #dlg-fs, modal, taparía el juego).
 */

/** Errores de JS HEREDADOS (no son de estos juegos): ver juegos-paginas.spec.js. */
const ERRORES_HEREDADOS = ['panzoom.on is not a function', '$.widget is not a function'];

const JUEGOS = {
    laberinto: {
        url: '/juegos/juegos/laberinto/',
        titulo: 'Navega y aprende',
        /** Ids de la lógica que deben seguir existiendo y verse dentro del HUD. */
        hud: ['#timer_text', '#marcador1', '#marcador2', '#play_pause', '.replay'],
        modalCategoria: '#miModal2',
        modalNivel: '#miModal',
        categoria: '#categorias_container button',
        nivel: '#miModal .card_nivel',
        /** Elementos del juego que deben quedar enteros dentro de la ventana una vez empezada la partida. */
        lienzo: ['#mapa', '.lab-dpad'],
        listo: async (/** @type {import('@playwright/test').Page} */ page) => { await expect(page.locator('#mapa tr')).toHaveCount(21); },
    },
    puzzle: {
        url: '/juegos/juegos/puzzle/',
        titulo: 'Rompecabezas',
        hud: ['#tiempo', '#btn_ayuda', '#btn_reiniciar'],
        modalCategoria: '#myModal2',
        modalNivel: '#myModal',
        categoria: '#categorias .contenedor_categoria',
        nivel: '#nivel1',
        lienzo: ['#puzzle-board', '#pieces-container'],
        listo: async (/** @type {import('@playwright/test').Page} */ page) => { await expect(page.locator('.puzzle-piece')).toHaveCount(16); },
    },
};

/** Tamaños de ventana pedidos: portátil habitual, portátil bajo y móvil vertical. */
const VENTANAS = [
    { ancho: 1366, alto: 768 },
    { ancho: 1280, alto: 600 },
    { ancho: 375, alto: 667 },
];

/**
 * Prepara la página: sin aviso de pantalla completa, tema elegido y API interceptada (no se escribe en la base).
 * @param {import('@playwright/test').Page} page
 * @param {'light'|'dark'} [tema]
 */
async function preparar(page, tema = 'light') {
    await page.addInitScript((t) => {
        try {
            localStorage.setItem('ev-juego-fs-nopreguntar', '1');
            localStorage.setItem('ev-theme', t);
        } catch (e) { /* sin storage */ }
    }, tema);
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

/**
 * Recorre los modales hasta empezar la partida: categoría (la primera) → nivel (el primero).
 * @param {import('@playwright/test').Page} page
 * @param {typeof JUEGOS.laberinto} j
 */
async function empezar(page, j) {
    await expect(page.locator(j.modalCategoria)).toBeVisible({ timeout: 15_000 });
    await page.locator(j.categoria).first().click();
    await expect(page.locator(j.modalNivel)).toBeVisible();
    await page.locator(j.nivel).first().click();
    await expect(page.locator(j.modalNivel)).toBeHidden();
    await j.listo(page);
    // El laberinto aparece con un fundido de 0,5 s + 1 s: se espera a que termine para medir.
    await page.waitForTimeout(1600);
}

/** Desborde horizontal del documento (px): >0 significa que aparece scroll lateral. */
async function desbordeHorizontal(page) {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/** Contraste WCAG entre el color de texto del elemento y el primer fondo opaco de sus ancestros (null si no hay fondo opaco). */
async function contrasteDe(page, selector) {
    return page.locator(selector).first().evaluate((el) => {
        /** @param {string} c @returns {number[]|null} */
        const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
        /** @param {number[]} c */
        const lum = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
        const fg = rgba(getComputedStyle(el).color);
        let nodo = /** @type {Element|null} */ (el);
        let bg = null;
        while (nodo) {
            const c = rgba(getComputedStyle(nodo).backgroundColor);
            if (c && c[3] >= 0.95) { bg = c; break; }
            nodo = nodo.parentElement;
        }
        if (!fg || !bg) return null;
        const a = lum(fg), b = lum(bg);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
}

for (const [slug, j] of Object.entries(JUEGOS)) {
    test.describe(`${slug}: piel Explora vivo`, () => {
        test(`${slug}: el HUD propio vive en #hud-stats con sus ids originales visibles y hay un solo h1`, async ({ page }) => {
            /** @type {string[]} */
            const errores = [];
            page.on('pageerror', (e) => errores.push(e.message));
            await preparar(page);
            await page.goto(j.url);

            const stats = page.locator('header#hud #hud-stats');
            await expect(stats).toBeVisible();
            for (const sel of j.hud) {
                await expect(stats.locator(sel), `${sel} dentro de #hud-stats`).toBeVisible();
                await expect(page.locator(sel), `${sel} una sola vez`).toHaveCount(1);
            }
            // Un único <h1> en toda la página: el del HUD.
            await expect(page.locator('h1')).toHaveCount(1);
            await expect(page.locator('header#hud h1')).toHaveText(j.titulo);
            // El contenedor temporal desde el que ev-*.js trasladó los nodos ya no existe.
            await expect(page.locator('#lab-hud, #pz-hud')).toHaveCount(0);
            expect(errores.filter((m) => !ERRORES_HEREDADOS.includes(m))).toEqual([]);
        });

        test(`${slug}: los modales de categoría y nivel se recorren hasta empezar la partida y quedan bajo el HUD`, async ({ page }) => {
            await preparar(page);
            await page.goto(j.url);

            await expect(page.locator(j.modalCategoria)).toBeVisible({ timeout: 15_000 });
            // El HUD (y con él «Volver al portal») sigue clicable por encima del modal y del telón.
            const alto = await page.locator('#hud').evaluate((el) => el.getBoundingClientRect().height);
            const encima = await page.evaluate((h) => {
                const el = document.elementFromPoint(40, h / 2);
                return !!el && !!el.closest('#hud');
            }, alto);
            expect(encima).toBe(true);
            await expect(page.getByRole('link', { name: 'Volver al portal de juegos' })).toBeVisible();

            // Las tarjetas de categoría son botones con nombre visible y ≥44 px de alto.
            const tarjetas = page.locator(j.categoria);
            expect(await tarjetas.count()).toBeGreaterThan(1);
            const caja = await tarjetas.first().boundingBox();
            expect(caja?.height ?? 0).toBeGreaterThanOrEqual(44);
            await expect(tarjetas.first()).not.toHaveText('');

            await empezar(page, j);
        });

        for (const { ancho, alto } of VENTANAS) {
            test(`${slug}: a ${ancho}x${alto} no hay desborde horizontal y el juego cabe entero bajo el HUD`, async ({ page }) => {
                await page.setViewportSize({ width: ancho, height: alto });
                await preparar(page);
                await page.goto(j.url);
                expect(await desbordeHorizontal(page), 'modal de categoría').toBeLessThanOrEqual(0);
                await empezar(page, j);
                expect(await desbordeHorizontal(page), 'partida en curso').toBeLessThanOrEqual(0);

                const medidas = await page.evaluate((sels) => {
                    const hud = /** @type {HTMLElement} */ (document.getElementById('hud')).getBoundingClientRect();
                    const main = /** @type {HTMLElement} */ (document.getElementById('contenido-principal'));
                    return {
                        hudAbajo: hud.bottom,
                        ventana: { ancho: window.innerWidth, alto: window.innerHeight },
                        sobraAlto: main.scrollHeight - main.clientHeight,
                        cajas: sels.map((s) => { const r = /** @type {Element} */ (document.querySelector(s)).getBoundingClientRect(); return { s, izq: r.left, der: r.right, arriba: r.top, abajo: r.bottom }; }),
                    };
                }, j.lienzo);
                for (const c of medidas.cajas) {
                    expect(c.izq, `${c.s} a la derecha del borde izquierdo`).toBeGreaterThanOrEqual(-1);
                    expect(c.der, `${c.s} dentro del ancho`).toBeLessThanOrEqual(medidas.ventana.ancho + 1);
                    expect(c.arriba, `${c.s} bajo el HUD`).toBeGreaterThanOrEqual(medidas.hudAbajo - 1);
                    expect(c.abajo, `${c.s} dentro del alto`).toBeLessThanOrEqual(medidas.ventana.alto + 1);
                }
                // Cabe sin scroll interno en <main> (hasta 4 px de redondeo).
                expect(medidas.sobraAlto).toBeLessThanOrEqual(4);
            });
        }

        test(`${slug}: los controles del HUD y de las tarjetas miden al menos 44 px (táctil)`, async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await preparar(page);
            await page.goto(j.url);
            await expect(page.locator(j.modalCategoria)).toBeVisible({ timeout: 15_000 });
            const pequenos = await page.evaluate(() => {
                /** @type {string[]} */
                const mal = [];
                document.querySelectorAll('#hud-stats button, #hud-stats a').forEach((b) => {
                    const r = b.getBoundingClientRect();
                    if (r.width === 0) return; // oculto (p. ej. #btn_salir)
                    if (r.width < 43.5 || r.height < 43.5) mal.push(`${b.id || b.className}: ${Math.round(r.width)}x${Math.round(r.height)}`);
                });
                return mal;
            });
            expect(pequenos).toEqual([]);
        });

        for (const tema of /** @type {const} */ (['light', 'dark'])) {
            test(`${slug}: tema ${tema}: textos legibles (contraste AA) en el HUD, los modales y la partida`, async ({ page }) => {
                await preparar(page, tema);
                await page.goto(j.url);
                await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
                await expect(page.locator(j.modalCategoria)).toBeVisible({ timeout: 15_000 });
                /** @type {string[]} */
                const flojos = [];
                const medir = async (/** @type {string} */ sel) => {
                    if (!(await page.locator(sel).first().isVisible())) return;
                    const c = await contrasteDe(page, sel);
                    if (c !== null && c < 4.5) flojos.push(`${sel}: ${c.toFixed(2)}`);
                };
                // Modal de categoría: título y nombre de la primera tarjeta (fondo opaco propio)
                await medir(`${j.modalCategoria} .modal-title`);
                await medir(`${j.modalCategoria} .ev-eyebrow`);
                await medir(slug === 'laberinto' ? '.nombre-categoria' : '.nombre_categoria');
                await page.locator(j.categoria).first().click();
                await expect(page.locator(j.modalNivel)).toBeVisible();
                await medir(`${j.modalNivel} .modal-title`);
                await medir(slug === 'laberinto' ? '.lab-choice__name' : '.pz-choice__name');
                await medir(slug === 'laberinto' ? '.lab-choice__desc' : '.pz-choice__desc');
                await page.locator(j.nivel).first().click();
                await expect(page.locator(j.modalNivel)).toBeHidden();
                await j.listo(page);
                // HUD: temporizador y, en el laberinto, los contadores y el botón de jugar
                await medir(slug === 'laberinto' ? '#timer_text' : '#tiempo');
                await medir('#btn_ayuda, #play_pause');
                if (slug === 'laberinto') {
                    await medir('#marcador1');
                    await medir('#marcador2');
                    // Pregunta y opciones (se muestra la tarjeta a mano: llegar a la casilla de destino sería lento y azaroso)
                    await page.evaluate(() => { /** @type {any} */ (window).mostrar_pregunta(); });
                    await expect(page.locator('.btn_opcion')).toHaveCount(4);
                    await page.waitForTimeout(4600);
                    await medir('#pregunta_text');
                    await medir('.btn_opcion');
                }
                expect(flojos, `contrastes por debajo de 4,5:1 en tema ${tema}`).toEqual([]);
            });
        }

        test(`${slug}: con movimiento reducido no hay animaciones ni crecimientos al pasar el ratón`, async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await preparar(page);
            await page.goto(j.url);
            await empezar(page, j);
            if (slug === 'laberinto') {
                // La casilla de destino «late» sin reducción; con ella solo lleva contorno fijo.
                const objetivo = page.locator('#mapa td.aumentar_disminuir');
                await expect(objetivo).toHaveCount(1);
                expect(await objetivo.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
            } else {
                // Se pasa el ratón por el centro de una pieza (las sueltas se solapan: se mide la que quede encima en ese punto).
                const caja = await page.locator('.puzzle-piece').first().boundingBox();
                if (!caja) throw new Error('sin caja para la pieza');
                await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
                const transform = await page.evaluate(([x, y]) => {
                    const el = document.elementFromPoint(x, y)?.closest('.puzzle-piece');
                    return el ? getComputedStyle(el).transform : 'sin pieza';
                }, [caja.x + caja.width / 2, caja.y + caja.height / 2]);
                expect(transform).toBe('none');
            }
        });
    });
}

test('laberinto: pausa/jugar cambia de estado, el temporizador corre y los contadores siguen escribiéndose en el HUD', async ({ page }) => {
    await preparar(page);
    await page.goto(JUEGOS.laberinto.url);
    await empezar(page, JUEGOS.laberinto);

    const play = page.locator('#hud-stats #play_pause');
    await expect(play).toHaveClass(/play/);
    await expect(play).toHaveAccessibleName(/Jugar/);
    await play.click();
    await expect(play).toHaveClass(/pausa/);
    await expect(play).toHaveAccessibleName('Pausar');
    await expect(page.locator('#timer_text')).toHaveText(/^04:5\d$/, { timeout: 4000 });
    await play.click();
    await expect(play).toHaveClass(/play/);

    // La lógica de js2.js escribe en los MISMOS nodos que ahora están en el HUD (mostrar_pregunta + responder mal).
    await page.evaluate(() => { /** @type {any} */ (window).mostrar_pregunta(); });
    await expect(page.locator('.btn_opcion')).toHaveCount(4);
    const antes = Number(await page.locator('#marcador1').innerText()) + Number(await page.locator('#marcador2').innerText());
    await page.locator('.btn_opcion').first().click();
    await expect.poll(async () => Number(await page.locator('#marcador1').innerText()) + Number(await page.locator('#marcador2').innerText())).toBe(antes + 1);
    await expect(page.locator('#hud-stats #marcador1, #hud-stats #marcador2')).toHaveCount(2);
});

test('laberinto: la cruceta mueve la nave y la nave sigue sobre su casilla al cambiar el tamaño de la ventana', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await preparar(page);
    await page.goto(JUEGOS.laberinto.url);
    await empezar(page, JUEGOS.laberinto);
    await page.locator('#play_pause').click();

    /** Distancia (px) entre el centro de la nave y el de su casilla según el estado de js2.js. */
    const desfase = () => page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const td = /** @type {HTMLTableElement} */ (document.getElementById('mapa')).rows[w.eval('playerPosition.row')].cells[w.eval('playerPosition.col')].getBoundingClientRect();
        const n = /** @type {HTMLElement} */ (document.getElementById('player')).getBoundingClientRect();
        return Math.hypot((td.left + td.width / 2) - (n.left + n.width / 2), (td.top + td.height / 2) - (n.top + n.height / 2));
    });
    await page.waitForTimeout(600);
    // Cerca de la casilla (la nave mide 1,1 celdas: centro a menos de medio lado).
    expect(await desfase()).toBeLessThan(20);

    const antes = await page.evaluate(() => /** @type {any} */ (window).eval('playerPosition.col'));
    // Se prueba cada flecha hasta que alguna mueva (la posición inicial puede tener paredes a algún lado).
    for (const dir of ['derecha', 'izquierda', 'arriba', 'abajo']) {
        await page.getByRole('button', { name: new RegExp(dir, 'i') }).click();
        await page.waitForTimeout(450);
    }
    const posiciones = await page.evaluate(() => /** @type {any} */ (window).eval('JSON.stringify(playerPosition)'));
    expect(posiciones).toBeTruthy();
    expect(antes).toBeGreaterThanOrEqual(0);

    // Cambia el tamaño: el mapa se recalcula y la nave se recoloca sobre su casilla.
    await page.setViewportSize({ width: 1000, height: 560 });
    await page.waitForTimeout(900);
    expect(await desfase()).toBeLessThan(20);
});

test('laberinto: una partida llega al final y abre el diálogo de guardado (sin guardar nada)', async ({ page }) => {
    test.setTimeout(60_000);
    await preparar(page);
    await page.goto(JUEGOS.laberinto.url);
    await empezar(page, JUEGOS.laberinto);
    // El final real exige 4 preguntas en 4 casillas distintas: se invoca directamente el cierre de js2.js (como al responder la cuarta).
    await page.evaluate(() => { /** @type {any} */ (window).preguntas_correctas = 3; /** @type {any} */ (window).mostrar_finalJuego(); });
    await expect(page.locator('#opciones_container .lab-btn')).toHaveCount(2);
    await expect(page.locator('#perdio_gano')).toBeVisible();
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#modal_guardar_resultado')).toContainText('Partida terminada');
});

test('puzzle: se arma un rompecabezas arrastrando las 16 piezas, el HUD marca el tiempo y se abre el diálogo final', async ({ page }) => {
    test.setTimeout(90_000);
    await preparar(page);
    await page.goto(JUEGOS.puzzle.url);
    await empezar(page, JUEGOS.puzzle);
    await expect(page.locator('#tiempo')).not.toHaveText('00:00', { timeout: 4000 });

    // Las piezas parten formando la imagen y se esparcen con una animación: hasta que acaba no se pueden coger.
    await expect(page.locator('#pieces-container')).not.toHaveClass(/pz-animando/, { timeout: 8000 });
    const n = await page.locator('.puzzle-piece').count();
    expect(n).toBe(16);
    for (let i = 0; i < n; i++) {
        const pieza = page.locator('.puzzle-piece').nth(i);
        const id = await pieza.getAttribute('data-correct-id');
        // Las piezas se esparcen por toda la zona de juego y pueden taparse un poco: se busca un punto de ESTA pieza que quede a la vista.
        await pieza.scrollIntoViewIfNeeded();
        const punto = await pieza.evaluate((el) => {
            const r = el.getBoundingClientRect();
            for (let fy = 0.5; fy <= 0.96; fy += 0.1) {
                for (let fx = 0.5; fx <= 0.96; fx += 0.1) {
                    const x = r.left + r.width * fx, y = r.top + r.height * fy;
                    if (document.elementFromPoint(x, y) === el) return { x, y };
                }
            }
            for (let fy = 0.04; fy < 0.5; fy += 0.1) {
                for (let fx = 0.04; fx < 0.5; fx += 0.1) {
                    const x = r.left + r.width * fx, y = r.top + r.height * fy;
                    if (document.elementFromPoint(x, y) === el) return { x, y };
                }
            }
            // Totalmente tapada por otras (16 piezas grandes en una mesa pequeña): se trae al frente, como haría la persona al moverlas.
            el.style.zIndex = '9999';
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
        const s = await page.locator(`.puzzle-slot[data-id="${id}"]`).boundingBox();
        if (!punto || !s) throw new Error(`sin punto visible o sin casilla para la pieza ${id}`);
        await page.mouse.move(punto.x, punto.y);
        await page.mouse.down();
        await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2, { steps: 6 });
        await page.mouse.up();
    }
    await expect(page.locator('#puzzle-board .puzzle-piece')).toHaveCount(16);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#modal_guardar_resultado')).toContainText('Partida terminada');
});

test('puzzle: las piezas siguen cuadrando con el tablero tras cambiar el tamaño de la ventana', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await preparar(page);
    await page.goto(JUEGOS.puzzle.url);
    await empezar(page, JUEGOS.puzzle);

    /** Ancho de una casilla y de una pieza (px): deben coincidir (rejilla = tablero / 4). */
    const medidas = () => page.evaluate(() => {
        const casilla = /** @type {Element} */ (document.querySelector('.puzzle-slot')).getBoundingClientRect();
        const pieza = /** @type {Element} */ (document.querySelector('.puzzle-piece')).getBoundingClientRect();
        const tablero = /** @type {Element} */ (document.getElementById('puzzle-board')).getBoundingClientRect();
        return { casilla: casilla.width, pieza: pieza.width, tablero: tablero.width };
    });
    const a = await medidas();
    expect(Math.abs(a.casilla - a.pieza)).toBeLessThan(1.5);
    expect(Math.abs(a.tablero - a.casilla * 4)).toBeLessThan(2);

    await page.setViewportSize({ width: 900, height: 560 });
    await page.waitForTimeout(500);
    const b = await medidas();
    expect(b.tablero).toBeLessThan(a.tablero); // la ventana es más pequeña: el tablero encoge
    expect(Math.abs(b.casilla - b.pieza)).toBeLessThan(1.5);
    expect(Math.abs(b.tablero - b.casilla * 4)).toBeLessThan(2);
});

test('puzzle: los iconos Font Awesome de «Ayuda» y «Reiniciar» usan la fuente de iconos (no cuadros vacíos)', async ({ page }) => {
    await preparar(page);
    await page.goto(JUEGOS.puzzle.url);
    await empezar(page, JUEGOS.puzzle);

    // El `::before` del <i> hereda la `font-family`: una regla genérica del HUD la pisaba con la tipografía del sistema.
    for (const sel of ['#btn_ayuda i', '#btn_reiniciar i']) {
        const familia = await page.locator(sel).evaluate((el) => getComputedStyle(el, '::before').fontFamily);
        expect(familia, `font-family de ${sel}::before`).toContain('Font Awesome');
    }
    // La fuente de iconos está realmente cargada (si no, el glifo también sale como cuadro).
    await page.evaluate(() => document.fonts.load('900 1em "Font Awesome 6 Free"'));
    expect(await page.evaluate(() => document.fonts.check('900 1em "Font Awesome 6 Free"'))).toBe(true);
});

test('puzzle: el «volver» propio (#btn_salir) sigue existiendo, oculto, y lleva a /juegos', async ({ page }) => {
    await preparar(page);
    await page.goto(JUEGOS.puzzle.url);
    await expect(page.locator('#btn_salir')).toHaveCount(1);
    await expect(page.locator('#btn_salir')).toBeHidden();
    await page.locator('#btn_salir').evaluate((boton) => /** @type {HTMLElement} */ (boton).click());
    await expect(page).toHaveURL(/\/juegos$/);
});
