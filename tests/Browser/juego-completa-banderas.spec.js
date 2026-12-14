// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Piel «Explora vivo» por dentro (fase 2) de «Completa la oración» y de «banderas-color» (Pinta / Adivina la bandera).
 * CSS: css/ev/piel-juego-completa.css y piel-juego-banderas.css; JS: juegos/completa/piel.js y banderas-color/{script,js/bnd-tela,js/bnd-taller}.js.
 *
 * Comprueban: HUD con las estadísticas propias (los ids originales viven ahora en #hud-stats), recorrido completo de «completa»
 * (categoría → nivel → 10 preguntas → diálogo final), elección y arranque de cada juego de banderas (con el HUD usable
 * mientras el modal está abierto), un único <h1>, sin desborde horizontal a 375 px y los dos temas.
 *
 * La API de resultados y el ranking se INTERCEPTAN: no se escribe nada en la base y valen contra cualquier servidor.
 * Cada prueba marca «No volver a preguntar» de pantalla completa (si no, #dlg-fs, modal, taparía el juego).
 */

const COMPLETA = '/juegos/juegos/completa/';
const BANDERAS = '/juegos/juegos/banderas-color/';

/** Errores de JS HEREDADOS que el marco no introduce (ver juegos-paginas.spec.js). */
const ERRORES_HEREDADOS = ['panzoom.on is not a function', '$.widget is not a function'];

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
    await page.route('**/api/v1/resultados', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
});

/** Desborde horizontal de la página (px); ≤ 0 = ninguno. */
async function desborde(page) {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/** Fija el tema (la clave la lee el script anti-parpadeo del layout) y recarga. */
async function conTema(page, url, tema) {
    await page.addInitScript((t) => { try { localStorage.setItem('ev-theme', t); } catch (e) { /* sin storage */ } }, tema);
    await page.goto(url);
    await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
}

/** Empieza una partida de completa: primera categoría y primer nivel. */
async function empezarCompleta(page) {
    await page.goto(COMPLETA);
    await page.locator('.btn-categoria').first().click();
    await page.locator('.btn-nivel').first().click();
    await expect(page.locator('#seccion-juego')).toBeVisible();
}

test.describe('completa', () => {
    test('un solo h1 (el del HUD) y las secciones usan h2', async ({ page }) => {
        await page.goto(COMPLETA);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('header#hud h1')).toHaveText('Completa la oración');
        await expect(page.locator('#seccion-categorias h2')).toHaveText('Selecciona una categoría');
    });

    test('categoría → nivel: tarjetas jv-choice con ids de la lógica y 7 categorías', async ({ page }) => {
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        await page.goto(COMPLETA);
        await expect(page.locator('#categorias-container .jv-choice.btn-categoria')).toHaveCount(7);
        await expect(page.locator('#btn-volver')).toHaveCount(1); // el duplicado se corrigió
        await page.locator('.btn-categoria').first().click();
        await expect(page.locator('#seccion-niveles')).toBeVisible();
        await expect(page.locator('#niveles-container .btn-nivel')).toHaveCount(2);
        expect(errores).toEqual([]);
    });

    test('al empezar el HUD muestra pregunta, puntaje y reloj (ids originales) y la partida no desborda', async ({ page }) => {
        await empezarCompleta(page);
        const hud = page.locator('#hud-stats');
        await expect(hud).toBeVisible();
        await expect(hud.locator('#pregunta-actual-numero')).toHaveText('1');
        await expect(hud.locator('#puntuacion-numero')).toHaveText('0');
        await expect(hud.locator('#puntuacion')).toBeVisible();
        await expect(hud.locator('[role="timer"]')).toBeVisible();
        await expect(page.locator('#btn-actualizar')).toBeVisible();
        await expect(page.locator('#btn-volver-juego')).toBeVisible();
        await expect(page.locator('.opcion')).toHaveCount(4);
        await expect(page.locator('h1')).toHaveCount(1);
    });

    test('responder con un clic marca el hueco, suma 10 si acierta y activa el mensaje', async ({ page }) => {
        await empezarCompleta(page);
        await page.locator('.opcion').first().click();
        await expect(page.locator('.espacio-arrastrable.correcta, .espacio-arrastrable.incorrecta')).toHaveCount(1);
        await expect(page.locator('.opcion.correcta')).toHaveCount(1);
        await expect(page.locator('#cmp-feedback')).not.toHaveText('');
        const aciertos = await page.locator('.espacio-arrastrable.correcta').count();
        await expect(page.locator('#puntuacion-numero')).toHaveText(String(aciertos * 10));
        // Ya respondida: las opciones no se pueden arrastrar.
        await expect(page.locator('.opcion[draggable="true"]')).toHaveCount(0);
    });

    test('el arrastre original sigue funcionando (opción → hueco)', async ({ page }) => {
        await empezarCompleta(page);
        await page.locator('.opcion').nth(1).dragTo(page.locator('#espacio-respuesta'));
        await expect(page.locator('.espacio-arrastrable.correcta, .espacio-arrastrable.incorrecta')).toHaveCount(1);
    });

    test('partida completa: 10 preguntas hasta el diálogo final', async ({ page }) => {
        test.setTimeout(90_000);
        await empezarCompleta(page);
        for (let i = 1; i <= 10; i++) {
            await expect(page.locator('#pregunta-actual-numero')).toHaveText(String(i));
            await page.locator('.opcion[draggable="true"]').first().click();
            if (i < 10) await expect(page.locator('#pregunta-actual-numero')).toHaveText(String(i + 1), { timeout: 6_000 });
        }
        await expect(page.locator('#seccion-resultados')).toBeVisible({ timeout: 6_000 });
        await expect(page.locator('#resultado-final')).toContainText('puntos');
        await expect(page.locator('#hud-stats')).toBeHidden();
        await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 6_000 });
    });

    for (const tema of ['light', 'dark']) {
        test(`tema ${tema}: partida visible y sin desborde a 375 px`, async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await conTema(page, COMPLETA, tema);
            expect(await desborde(page)).toBeLessThanOrEqual(0);
            await page.locator('.btn-categoria').first().click();
            expect(await desborde(page)).toBeLessThanOrEqual(0);
            await page.locator('.btn-nivel').first().click();
            await expect(page.locator('#seccion-juego')).toBeVisible();
            expect(await desborde(page)).toBeLessThanOrEqual(0);
            const maxDer = await page.locator('#hud-stats').evaluate((el) => Math.max(...Array.from(el.children).map((c) => c.getBoundingClientRect().right)));
            expect(maxDer).toBeLessThanOrEqual(375);
        });
    }
});

test.describe('banderas-color', () => {
    test('un solo h1 (el del HUD) y ningún id duplicado', async ({ page }) => {
        await page.goto(BANDERAS);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('header#hud h1')).toHaveText('Conoce las banderas');
        const duplicados = await page.evaluate(() => {
            const cuenta = {};
            document.querySelectorAll('[id]').forEach((e) => { cuenta[e.id] = (cuenta[e.id] || 0) + 1; });
            return Object.keys(cuenta).filter((k) => cuenta[k] > 1);
        });
        expect(duplicados).toEqual([]);
    });

    test('el modal ofrece dos tarjetas y el HUD del marco sigue usable con el modal abierto', async ({ page }) => {
        await page.goto(BANDERAS);
        await expect(page.locator('#myModal')).toBeVisible();
        await expect(page.locator('#myModal .cajon_juego')).toHaveCount(2);
        // El modal y su fondo empiezan debajo del HUD: no lo tapan.
        const topModal = await page.locator('#myModal').evaluate((el) => el.getBoundingClientRect().top);
        const bajoHud = await page.locator('#hud').evaluate((el) => el.getBoundingClientRect().bottom);
        expect(topModal).toBeGreaterThanOrEqual(bajoHud - 1);
        await page.locator('#btn-mundo').click();
        await expect(page.locator('#dlg-mundo')).toBeVisible();
    });

    test('Pinta la bandera: arranca, HUD con #pregunta, paleta accesible y se puede pintar y validar', async ({ page }) => {
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        await page.goto(BANDERAS);
        await page.locator('#myModal .cajon_juego').nth(1).click();
        await expect(page.locator('#contenedor_juego1')).toBeVisible();
        await expect(page.locator('#hud-stats #pregunta')).toHaveText('1');
        await expect(page.locator('#departamento')).not.toBeEmpty();
        const colores = page.locator('.paleta-colores .color');
        await expect(colores).toHaveCount(12);
        await expect(colores.first()).toHaveAttribute('aria-label', /^Color /);
        const medida = await colores.first().boundingBox();
        expect(medida?.width ?? 0).toBeGreaterThanOrEqual(44);
        await colores.first().focus();
        await page.keyboard.press('Enter');
        await expect(colores.first()).toHaveAttribute('aria-pressed', 'true');
        const franjas = page.locator('#contenedor_bandera .seccion_bandera');
        // Con el teclado: en San Andrés y Casanare el centro de una franja puede quedar bajo otra.
        for (let i = 0; i < await franjas.count(); i++) await franjas.nth(i).press('Enter');
        await page.locator('#boton_validar').click();
        await expect(page.locator('#contenedor_bandera .bandera-correcta, #contenedor_bandera .bandera-incorrecta')).toHaveCount(1);
        await expect(page.locator('h1')).toHaveCount(1);
        expect(errores.filter((m) => !ERRORES_HEREDADOS.includes(m))).toEqual([]);
    });

    test('el telón de SweetAlert empieza bajo el HUD y llega justo al borde inferior del visor', async ({ page }) => {
        await page.goto(BANDERAS);
        await page.locator('#myModal .cajon_juego').nth(1).click();
        await expect(page.locator('#contenedor_juego1')).toBeVisible();
        // Clic en una franja sin elegir color: el juego abre un SweetAlert («Elige un color»).
        await page.locator('#contenedor_bandera .seccion_bandera').first().press('Enter');
        const telon = page.locator('.swal2-container');
        await expect(telon).toBeVisible();
        // Swal fija height:100%; con `top` desplazado por el HUD el telón se saldría por abajo si la piel no lo acota.
        const m = await telon.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, vh: window.innerHeight, hud: document.querySelector('#hud').getBoundingClientRect().bottom };
        });
        expect(Math.abs(m.bottom - m.vh)).toBeLessThanOrEqual(1);
        expect(Math.abs(m.top - m.hud)).toBeLessThanOrEqual(1);
    });

    test('Adivina la bandera: arranca, HUD con reloj y marcadores, y responder suma un marcador', async ({ page }) => {
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        await page.goto(BANDERAS);
        await page.locator('#myModal .cajon_juego').nth(0).click();
        await expect(page.locator('#contenedor_juego2')).toBeVisible();
        const hud = page.locator('#hud-stats');
        await expect(hud.locator('#pregunta_adivina')).toHaveText('1');
        await expect(hud.locator('#timer_text_adivina')).toBeVisible();
        await expect(hud.locator('#correctas_adivina')).toHaveText('0');
        await expect(hud.locator('#incorrectas_adivina')).toHaveText('0');
        await expect(page.locator('#contenedor_banderas_row .bandera-adivinar')).toHaveCount(4);
        await page.locator('.bandera-adivinar').first().click();
        await expect(page.locator('#correctas_adivina, #incorrectas_adivina').filter({ hasText: '1' })).toHaveCount(1);
        expect(errores.filter((m) => !ERRORES_HEREDADOS.includes(m))).toEqual([]);
    });

    test('«Validar» dos veces seguidas cuenta una sola bandera, y al fallar se enseña la correcta antes de seguir', async ({ page }) => {
        await page.goto(`${BANDERAS}?bnd-prueba=1`);
        await page.locator('#myModal .cajon_juego').nth(1).click();
        await expect(page.locator('.seccion_bandera').first()).toBeVisible();
        await page.evaluate(() => { window.BndDebug.resolver(true); document.querySelector('#boton_validar').click(); });
        expect(await page.evaluate(() => window.BndDebug.partida().correctas)).toBe(1);
        await expect(page.locator('#hud-stats #pregunta')).toHaveText('2', { timeout: 6000 });
        await expect(page.locator('#boton_validar')).toHaveAttribute('aria-disabled', 'false');

        await page.evaluate(() => window.BndDebug.resolver(false));
        await expect(page.locator('#boton_siguiente')).toBeVisible({ timeout: 6000 });
        await expect(page.locator('#bnd-mensaje-pinta')).toContainText('Así es la bandera de');
        await expect(page.locator('#hud-stats #pregunta')).toHaveText('2');   // espera al alumno
        await page.locator('#boton_siguiente').click();
        await expect(page.locator('#hud-stats #pregunta')).toHaveText('3');
        expect(await page.evaluate(() => { const p = window.BndDebug.partida(); return [p.correctas, p.incorrectas]; })).toEqual([1, 1]);
    });

    test('arrastrar un color hasta la bandera la pinta', async ({ page }) => {
        await page.goto(BANDERAS);
        await page.locator('#myModal .cajon_juego').nth(1).click();
        await expect(page.locator('#contenedor_bandera')).toHaveClass(/is-izada/);
        await page.waitForTimeout(900);   // termina de izarse
        const color = await page.locator('.color').nth(2).boundingBox(), bandera = await page.locator('#contenedor_bandera').boundingBox();
        if (!color || !bandera) throw new Error('sin paleta o sin bandera');
        await page.mouse.move(color.x + color.width / 2, color.y + 20);
        await page.mouse.down();
        await page.mouse.move(bandera.x + bandera.width * 0.7, bandera.y + bandera.height * 0.12, { steps: 6 });
        await page.mouse.up();
        await expect(page.locator('.seccion_bandera[data-color-pintado]')).toHaveCount(1);
        expect(await page.locator('.seccion_bandera[data-color-pintado]').getAttribute('data-color-pintado')).toBe(await page.locator('.color').nth(2).getAttribute('data-hex'));
    });

    test('al acabar las diez banderas se guarda el resultado con los nombres de siempre', async ({ page }) => {
        await page.goto(`${BANDERAS}?bnd-prueba=1`);
        await page.evaluate(() => { window.guardados = []; window.guardar_resultado = (...a) => window.guardados.push(a); });
        await page.locator('#myModal .cajon_juego').nth(1).click();
        await expect(page.locator('.seccion_bandera').first()).toBeVisible();
        await page.evaluate(() => { window.BndDebug.ultima(); });
        await page.locator('#boton_limpiar').click();
        await page.evaluate(() => {
            const p = window.BndDebug.partida();
            p.banderas[p.n] = p.banderas[0];   // en pantalla sigue la primera bandera
            window.BndDebug.resolver(true);
        });
        await expect(page.locator('.swal2-title')).toContainText('Casi', { timeout: 6000 });
        await expect(page.locator('.bnd-repaso li')).toHaveCount(await page.evaluate(() => window.BndDebug.partida().hechas.length));
        const guardados = await page.evaluate(() => window.guardados);
        expect(guardados).toHaveLength(1);
        expect([guardados[0][0], guardados[0][1], guardados[0][3], guardados[0][4]]).toEqual(['Pinta la bandera', 1, 'Normal', 'Categoría Única']);
    });

    test('Adivina: cuatro banderas distintas, se marca la correcta y una segunda respuesta no cuenta', async ({ page }) => {
        await page.goto(`${BANDERAS}?bnd-prueba=1`);
        await page.locator('#myModal .cajon_juego').nth(0).click();
        await expect(page.locator('.bandera-adivinar')).toHaveCount(4);
        expect(await page.evaluate(() => new Set(window.BndDebug.opciones().map((o) => o.firma)).size)).toBe(4);
        await page.evaluate(() => document.querySelectorAll('.bandera-adivinar').forEach((b) => b.click()));
        await expect(page.locator('.bnd-opcion.is-correcta .bandera-correcta-adivina')).toHaveCount(1);
        expect(await page.evaluate(() => { const p = window.BndDebug.partida(); return p.correctas + p.incorrectas; })).toBe(1);
    });

    test('el paisaje animado del marco, los recipientes y los materiales cambian con el mundo', async ({ page }) => {
        await page.goto(BANDERAS);
        await page.locator('#myModal .cajon_juego').nth(1).click();
        await expect(page.locator('.bnd-recipiente')).toHaveCount(12);
        const vistos = new Set();
        for (const mundo of ['aula', 'playa', 'espacio', 'pradera', 'montana', 'desierto']) {
            await page.evaluate((m) => /** @type {any} */ (window).EVJuego.setMundo(m), mundo);
            // El fondo es el SVG animado del marco; ya no hay paisaje propio de banderas encima (js/ev/paisajes.js).
            await expect(page.locator('#mundo-fondo img.is-on')).toHaveAttribute('src', new RegExp(`img/mundos/${mundo}\\.svg`));
            await expect(page.locator('#mundo-fondo .pj-capa')).toHaveCount(0);
            vistos.add(await page.locator('.bnd-utensilio').first().innerHTML());
        }
        expect(vistos.size).toBe(6);
    });

    test('los colores que se pide pintar son los de la imagen de cada una de las 33 banderas', async ({ page }) => {
        await page.goto(BANDERAS);
        const parecido = await page.evaluate(async () => {
            const [banderas, imagenes, colores] = await Promise.all(['json_banderas.json', 'json_banderas_imagenes.json', 'colores.json'].map((r) => fetch(r).then((x) => x.json())));
            const paleta = colores.map((c) => [1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16)));
            const cercano = (d, k) => paleta.map((c, i) => [Math.hypot(c[0] - d[k], c[1] - d[k + 1], c[2] - d[k + 2]), i]).sort((a, b) => a[0] - b[0])[0][1];
            const pixeles = (dibujar) => { const c = document.createElement('canvas'); c.width = 90; c.height = 60; const g = c.getContext('2d'); dibujar(g); return g.getImageData(0, 0, 90, 60).data; };
            const salida = {};
            for (const b of banderas) {
                const img = new Image(); img.src = imagenes.find((i) => i.nombre === b.Departamento).imagen; await img.decode();
                const real = pixeles((g) => g.drawImage(img, 0, 0, 90, 60));
                const pedida = pixeles((g) => window.BndTela.geometria(b).forEach((z) => { g.fillStyle = z.color; g.beginPath(); z.puntos.forEach((p) => g.lineTo(p[0] * 90, p[1] * 60)); g.fill(); }));
                let iguales = 0;
                for (let k = 0; k < real.length; k += 4) iguales += cercano(real, k) === cercano(pedida, k) ? 1 : 0;
                salida[b.Departamento] = Math.round(iguales / (90 * 60) * 100);
            }
            return salida;
        });
        expect(Object.keys(parecido)).toHaveLength(33);
        // Escudos, estrellas y bordes suavizados no coinciden; una franja de otro color baja mucho más.
        expect(Object.entries(parecido).filter(([, p]) => p < 72)).toEqual([]);
    });

    for (const tema of ['light', 'dark']) {
        test(`tema ${tema}: modal y los dos juegos sin desborde a 375 px`, async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await conTema(page, BANDERAS, tema);
            await expect(page.locator('#myModal')).toBeVisible();
            expect(await desborde(page)).toBeLessThanOrEqual(0);
            await page.locator('#myModal .cajon_juego').nth(1).click();
            await expect(page.locator('#contenedor_juego1')).toBeVisible();
            await expect(page.locator('#contenedor_bandera .seccion_bandera').first()).toBeVisible();
            expect(await desborde(page)).toBeLessThanOrEqual(0);
            const maxDer = await page.locator('#hud-stats').evaluate((el) => Math.max(...Array.from(el.children).map((c) => c.getBoundingClientRect().right)));
            expect(maxDer).toBeLessThanOrEqual(375);
            await page.goto(BANDERAS);
            await page.locator('#myModal .cajon_juego').nth(0).click();
            await expect(page.locator('#contenedor_juego2')).toBeVisible();
            expect(await desborde(page)).toBeLessThanOrEqual(0);
        });
    }

    test('a 1280×600 no se pierde contenido: la última fila de banderas es alcanzable', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 600 });
        await page.goto(BANDERAS);
        await page.locator('#myModal .cajon_juego').nth(0).click();
        const ultima = page.locator('.bandera-adivinar').nth(3);
        await ultima.scrollIntoViewIfNeeded();
        await expect(ultima).toBeInViewport();
    });
});
