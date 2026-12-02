// @ts-check
import { test, expect } from '@playwright/test';
import { cerrarAvisoInicial } from './helpers/aviso.js';

/**
 * Portada `/` · Explora vivo, tanda 2: el mapa ocupa todo el ancho de la ventana, la barra lateral de Mapplic es ahora un
 * panel flotante «Categorías» (botón «Categorías · <activa>», estado en localStorage 'ev-pv-cats') y el buscador de Mapplic
 * vive en la barra superior. Vista de escritorio (1366x768).
 */

test.use({ viewport: { width: 1366, height: 768 } });

/**
 * Abre la portada, espera a que el panel y el buscador estén montados y cierra el aviso inicial (no estorba, pero así
 * se miden los solapes sin él).
 * @param {import('@playwright/test').Page} page
 */
async function abrirPortada(page) {
    await page.goto('/');
    await expect(page.locator('#pv-cats-toggle')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#pv-buscador .mapplic-search-input')).toBeVisible();
    await cerrarAvisoInicial(page);
}

/** @param {import('@playwright/test').Locator} l @returns {Promise<{x:number,y:number,w:number,h:number}>} */
async function caja(l) {
    const b = await l.boundingBox();
    if (!b) throw new Error('Sin caja visible');
    return { x: b.x, y: b.y, w: b.width, h: b.height };
}
/** @param {any} a @param {any} b */
const solapan = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('el mapa ocupa todo el ancho de la ventana y no deja franjas vacías', async ({ page }) => {
    await abrirPortada(page);
    const m = await page.evaluate(() => {
        const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width }; };
        return { vw: window.innerWidth, vh: window.innerHeight, contenedor: r('.mapplic-container'), mapa: r('.mapplic-map') };
    });
    expect(Math.abs(m.contenedor.w - m.vw)).toBeLessThanOrEqual(2);
    expect(m.contenedor.l).toBeLessThanOrEqual(1);
    // El lienzo del mapa cubre el contenedor entero (mapfill): sin franjas vacías a los lados ni arriba/abajo.
    expect(m.mapa.l).toBeLessThanOrEqual(1);
    expect(m.mapa.r).toBeGreaterThanOrEqual(m.vw - 1);
    expect(m.mapa.t).toBeLessThanOrEqual(1);
    expect(m.mapa.b).toBeGreaterThanOrEqual(m.vh - 1);
});

test('el botón Categorías abre y cierra el panel, muestra la categoría activa y recuerda el estado', async ({ page }) => {
    await abrirPortada(page);
    const boton = page.locator('#pv-cats-toggle');
    const lista = page.locator('#pv-cats-list');
    // Primera visita en escritorio: abierto.
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    await expect(boton).toHaveAttribute('aria-controls', 'pv-cats-list');
    await expect(lista).toBeVisible();
    await expect(page.locator('#pv-cats-cur')).toHaveText('Todas');

    // Con una categoría desplegada el botón muestra su nombre.
    await page.locator('.mapplic-list-category[data-category="fauna"] > a').click();
    await expect(page.locator('#pv-cats-cur')).toHaveText('Fauna');

    await boton.click();
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    await expect(lista).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('ev-pv-cats'))).toBe('closed');

    await page.reload();
    // El botón lo monta categorias-portada.js cuando Mapplic termina de cargar (puede tardar bajo carga): plazo amplio.
    await expect(page.locator('#pv-cats-toggle')).toHaveAttribute('aria-expanded', 'false', { timeout: 20000 });
    await expect(page.locator('#pv-cats-list')).toBeHidden();

    await page.locator('#pv-cats-toggle').click();
    await expect(page.locator('#pv-cats-list')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('ev-pv-cats'))).toBe('open');
});

test('Escape cierra el panel cuando el foco está dentro y devuelve el foco al botón', async ({ page }) => {
    await abrirPortada(page);
    await page.locator('#pv-cats-toggle').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#pv-cats-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#pv-cats-toggle')).toBeFocused();
});

test('el buscador está en la barra superior, a la izquierda de los botones, y al escribir abre el panel y filtra la lista', async ({ page }) => {
    await abrirPortada(page);
    const buscador = page.locator('#pv-buscador .mapplic-search-input');
    const acciones = await caja(page.locator('.pv-actions'));
    const cb = await caja(buscador);
    expect(cb.x + cb.w).toBeLessThanOrEqual(acciones.x + 1);
    expect(solapan(cb, acciones)).toBe(false);
    expect(cb.y).toBeLessThan(64);

    await page.locator('#pv-cats-toggle').click(); // cerrar
    await expect(page.locator('#pv-cats-list')).toBeHidden();
    const antes = await page.locator('.mapplic-list-category:visible').count();
    await buscador.pressSequentially('antio'); // Mapplic filtra en keyup
    await expect(page.locator('#pv-cats-list')).toBeVisible();
    await expect(page.locator('#pv-cats-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => page.locator('.mapplic-list-category:visible').count()).toBeLessThan(11);
    expect(antes).toBe(0); // cerrado: nada visible antes de escribir
    // Borrar la búsqueda restablece la lista.
    await page.locator('.mapplic-search-clear').click();
    await expect.poll(() => page.locator('.mapplic-list-category:visible').count()).toBe(11);
});

test('elegir un lugar de la lista abre su tarjeta, visible y no tapada por el panel ni por la barra', async ({ page }) => {
    test.setTimeout(60000);
    await abrirPortada(page);
    for (const id of ['narino', 'cundinamarca']) {
        await page.evaluate((i) => /** @type {any} */ (window).jQuery(`.mapplic-list-location[link-id="${i}"] a`).first().trigger('click'), id);
        const tarjeta = page.locator('.mapplic-tooltip:not(.mapplic-hovertip)');
        await expect(tarjeta).toBeVisible({ timeout: 10000 });
        // Espera a que termine el vuelo de cámara: la tarjeta debe quedarse quieta entre dos muestras (bajo carga tarda más).
        let previa = '';
        await expect.poll(async () => {
            const ahora = JSON.stringify(await caja(tarjeta));
            const quieta = ahora === previa;
            previa = ahora;
            return quieta;
        }, { timeout: 15000, intervals: [700] }).toBe(true);
        const t = await caja(tarjeta);
        expect(solapan(t, await caja(page.locator('.mapplic-sidebar')))).toBe(false);
        expect(solapan(t, await caja(page.locator('.pv-actions')))).toBe(false);
        expect(solapan(t, await caja(page.locator('.pv-brand')))).toBe(false);
        // Es la tarjeta que está por encima (no hay otro elemento encima de su centro).
        const encima = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.mapplic-tooltip'), { x: t.x + t.w / 2, y: t.y + t.h / 2 });
        expect(encima).toBe(true);
    }
});

test('el recorrido guiado de la portada incluye el botón Categorías y abre el panel', async ({ page }) => {
    await abrirPortada(page);
    await page.locator('#pv-cats-toggle').click(); // cerrado
    await page.evaluate(() => /** @type {any} */ (window).iniciarTour('inicio'));
    const popover = page.locator('.driver-popover');
    await expect(popover).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#pv-cats-toggle')).toHaveAttribute('aria-expanded', 'true');
    for (let i = 0; i < 12; i++) {
        if (await page.locator('#pv-cats-toggle.driver-active-element').count()) break;
        await popover.locator('.driver-popover-next-btn').click();
    }
    await expect(page.locator('#pv-cats-toggle.driver-active-element')).toHaveCount(1);
});

/*
 * Panel compacto de categorías como chips de selección única (portada, ajuste a la maqueta): chip «Todas» con el total,
 * lista de lugares bajo el chip elegido, nombres corregidos y búsqueda que respeta el chip activo.
 */

test('el chip «Todas» está activo por defecto y muestra el total de lugares de la lista', async ({ page }) => {
    await abrirPortada(page);
    const todas = page.locator('.pv-cats__todas');
    await expect(todas).toHaveAttribute('aria-pressed', 'true');
    const total = await page.locator('.mapplic-list-location').count();
    expect(total).toBeGreaterThan(100);
    await expect(todas.locator('.pv-cats__count')).toHaveText(String(total));
    // Ninguna categoría elegida: ninguna lista de lugares a la vista y el panel es estrecho (~220 px).
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(0);
    await expect(page.locator('.mapplic-list-category > a[aria-pressed="true"]')).toHaveCount(0);
    expect(Math.round((await caja(page.locator('.mapplic-sidebar'))).w)).toBeLessThanOrEqual(230);
});

test('elegir «Fauna» muestra solo sus lugares bajo el chip, un clic en uno abre su tarjeta y «Todas» pliega la lista', async ({ page }) => {
    test.setTimeout(60000);
    await abrirPortada(page);
    const fauna = page.locator('.mapplic-list-category[data-category="fauna"]');
    await fauna.locator('> a').click();
    await expect(fauna.locator('> a')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.pv-cats__todas')).toHaveAttribute('aria-pressed', 'false');
    const visibles = page.locator('.mapplic-list-location:visible');
    await expect(visibles).toHaveCount(23);
    await expect(fauna.locator('.mapplic-list-location:visible')).toHaveCount(23);
    // La lista queda justo debajo del chip elegido.
    const chip = await caja(fauna.locator('> a'));
    expect((await caja(visibles.first())).y).toBeGreaterThanOrEqual(chip.y + chip.h - 1);

    await visibles.first().locator('a').click();
    const tarjeta = page.locator('.mapplic-tooltip:not(.mapplic-hovertip)');
    await expect(tarjeta).toBeVisible({ timeout: 10000 });
    await expect(tarjeta.locator('.mapplic-tooltip-title')).not.toHaveText('');

    await page.locator('.pv-cats__todas').click();
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(0);
    await expect(page.locator('#pv-cats-cur')).toHaveText('Todas');
});

test('elegir otra categoría cambia la lista y pulsar la elegida vuelve a «Todas»', async ({ page }) => {
    await abrirPortada(page);
    await page.locator('.mapplic-list-category[data-category="fauna"] > a').click();
    await page.locator('.mapplic-list-category[data-category="flora"] > a').click();
    await expect(page.locator('.mapplic-list-category[data-category="fauna"] > a')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(7);
    await expect(page.locator('#pv-cats-cur')).toHaveText('Flora');
    await page.locator('.mapplic-list-category[data-category="flora"] > a').click();
    await expect(page.locator('.pv-cats__todas')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(0);
});

test('«Sitios de interés» (65 lugares) tiene scroll propio y el panel no llega al borde inferior', async ({ page }) => {
    await abrirPortada(page);
    await page.locator('.mapplic-list-category[data-category="sitios_interes"] > a').click();
    const ol = page.locator('.mapplic-list-category[data-category="sitios_interes"] > ol');
    const medidas = await ol.evaluate((el) => ({ scroll: el.scrollHeight, alto: el.clientHeight }));
    expect(medidas.scroll).toBeGreaterThan(medidas.alto);
    const panel = await caja(page.locator('.mapplic-sidebar'));
    expect(panel.y + panel.h).toBeLessThanOrEqual(768 - 60);
});

test('los nombres de categoría están corregidos: «Etnias» y «Música y danza»', async ({ page }) => {
    await abrirPortada(page);
    const titulo = (id) => page.locator(`.mapplic-list-category[data-category="${id}"] > a`);
    await expect(titulo('etnias')).toHaveAttribute('title', 'Etnias');
    await expect(titulo('música y danza')).toHaveAttribute('title', 'Música y danza');
    await expect(titulo('etnias')).toContainText('Etnias');
    await expect(titulo('música y danza')).toContainText('Música y danza');
    await expect(page.locator('.mapplic-list-category > a', { hasText: 'Etinias' })).toHaveCount(0);
});

test('con un chip activo, buscar muestra los resultados de todas las categorías y al borrar vuelve al chip', async ({ page }) => {
    await abrirPortada(page);
    await page.locator('.mapplic-list-category[data-category="fauna"] > a').click();
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(23);
    await page.locator('#pv-buscador .mapplic-search-input').pressSequentially('antio');
    await expect(page.locator('.mapplic-sidebar')).toHaveClass(/is-buscando/);
    // Resultados de otras categorías (Departamentos, Artesanías), no solo de Fauna.
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(2, { timeout: 5000 });
    await page.locator('.mapplic-search-clear').click();
    await expect(page.locator('.mapplic-sidebar')).not.toHaveClass(/is-buscando/);
    await expect(page.locator('.mapplic-list-location:visible')).toHaveCount(23, { timeout: 5000 });
    await expect(page.locator('.mapplic-list-category[data-category="fauna"] > a')).toHaveAttribute('aria-pressed', 'true');
});

/*
 * Alejar hasta ver Colombia entera (opción `alejar` de mapplic.js, solo portada) y animaciones del panel / despliegue de la lista.
 */

/**
 * Pulsa «alejar» hasta que Mapplic lo deshabilita (mínimo alcanzado) y espera a que termine el movimiento.
 * @param {import('@playwright/test').Page} page
 */
async function alejarAlMaximo(page) {
    const alejar = page.locator('.mapplic-zoomout-button');
    for (let i = 0; i < 12 && !(await alejar.evaluate((e) => e.classList.contains('mapplic-disabled'))); i++) {
        await alejar.click();
        await page.waitForTimeout(550);
    }
    await expect(alejar).toHaveClass(/mapplic-disabled/);
    await page.waitForTimeout(900);
}

/** Rectángulos útiles para comprobar el encuadre «contain». @param {import('@playwright/test').Page} page */
const rectangulos = (page) => page.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    return { vw: window.innerWidth, vh: window.innerHeight, mapa: r('.mapplic-map'), panel: r('.mapplic-sidebar'), barra: r('#pv-top') };
});

test('el botón alejar está habilitado al entrar y al pulsarlo se llega a ver el mapa entero, centrado en el espacio libre', async ({ page }) => {
    test.setTimeout(90000);
    await abrirPortada(page);
    await expect(page.locator('.mapplic-zoomout-button')).not.toHaveClass(/mapplic-disabled/);
    await alejarAlMaximo(page);
    const m = await rectangulos(page);
    // Con el panel abierto: el espacio libre es [borde derecho del panel, ventana] × [bajo la barra, ventana − 12].
    const izq = m.panel.r, arriba = m.barra.b + 8;
    expect(m.mapa.x).toBeGreaterThanOrEqual(izq - 2);
    expect(m.mapa.r).toBeLessThanOrEqual(m.vw + 2);
    expect(m.mapa.y).toBeGreaterThanOrEqual(arriba - 2);
    expect(m.mapa.b).toBeLessThanOrEqual(m.vh + 2);
    expect(Math.abs((m.mapa.x + m.mapa.r) / 2 - (izq + m.vw) / 2)).toBeLessThanOrEqual(2);
    expect(Math.abs((m.mapa.y + m.mapa.b) / 2 - (arriba + m.vh - 12) / 2)).toBeLessThanOrEqual(2);
    // Cerrar el panel recentra el mapa en todo el ancho.
    await page.locator('#pv-cats-toggle').click();
    await expect.poll(async () => { const n = await rectangulos(page); return Math.abs((n.mapa.x + n.mapa.r) / 2 - n.vw / 2); }, { timeout: 5000 }).toBeLessThanOrEqual(2);
    // «Reencuadrar» vuelve al encuadre que cubre la ventana.
    await page.locator('.mapplic-clear-button').click();
    await expect.poll(async () => (await rectangulos(page)).mapa.w, { timeout: 5000 }).toBeGreaterThanOrEqual(1360);
});

test('tras alejar, elegir un lugar sigue abriendo su tarjeta', async ({ page }) => {
    test.setTimeout(90000);
    await abrirPortada(page);
    await alejarAlMaximo(page);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').first().trigger('click'));
    const tarjeta = page.locator('.mapplic-tooltip:not(.mapplic-hovertip)');
    await expect(tarjeta).toBeVisible({ timeout: 10000 });
    await expect(tarjeta).toContainText('Cundinamarca');
});

test('la lista de una categoría se despliega con transición de altura y al cambiar de categoría la anterior se pliega', async ({ page }) => {
    await abrirPortada(page);
    const fila = page.locator('.mapplic-list-category[data-category="fauna"]');
    // El despliegue anima la fila del grid (técnica 0fr → 1fr) y los chips entran con animación al abrir el panel.
    const t = await fila.evaluate((e) => { const c = getComputedStyle(e); return { prop: c.transitionProperty, dur: c.transitionDuration }; });
    expect(t.prop).toContain('grid-template-rows');
    expect(parseFloat(t.dur)).toBeGreaterThan(0);
    const lista = fila.locator('> ol');
    await expect(lista).toBeHidden();
    await fila.locator('> a').click();
    await expect(lista).toBeVisible();
    await expect.poll(() => lista.evaluate((e) => e.clientHeight), { timeout: 3000 }).toBeGreaterThan(100); // tras la animación
    await page.locator('.mapplic-list-category[data-category="flora"] > a').click();
    await expect(page.locator('.mapplic-list-category[data-category="flora"] > ol')).toBeVisible();
    await expect(lista).toBeHidden({ timeout: 3000 });
    await expect(page.locator('.mapplic-list-category[data-category="flora"] > ol > li:visible')).toHaveCount(7);
    // El scroll propio de la lista larga sigue funcionando.
    await page.locator('.mapplic-list-category[data-category="sitios_interes"] > a').click();
    const largo = page.locator('.mapplic-list-category[data-category="sitios_interes"] > ol');
    await expect.poll(() => largo.evaluate((e) => e.clientHeight), { timeout: 3000 }).toBeGreaterThan(200);
    await largo.evaluate((e) => { e.scrollTop = 300; });
    expect(await largo.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
});

test('con movimiento reducido no hay animación de altura ni de entrada, solo un fundido corto', async ({ browser }) => {
    const contexto = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1366, height: 768 } });
    const page = await contexto.newPage();
    await abrirPortada(page);
    const fila = page.locator('.mapplic-list-category[data-category="fauna"]');
    // css/accesibilidad.css fuerza duraciones ~0 (1 µs) con movimiento reducido: la altura no se anima.
    expect(await fila.evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration))).toBeLessThan(0.001);
    expect(await page.locator('.mapplic-list-category > a').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    const dur = await fila.locator('> ol').evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration.split(',')[0]));
    expect(dur).toBeLessThanOrEqual(0.12); // fundido corto como máximo (en la práctica instantáneo por la regla global)
    await fila.locator('> a').click();
    await expect(fila.locator('> ol')).toBeVisible();
    expect(await fila.locator('> ol > li').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    await contexto.close();
});

/*
 * La cabecera «Categorías · <activa>» (abierta y cerrada) nunca desborda: la flecha y «Categorías» no se mueven ni se recortan y
 * solo el nombre de la categoría activa cede espacio (puntos suspensivos).
 */

/** Ids de categoría de Mapplic (data-category) de las 11 categorías. */
const CATEGORIAS = ['departamentos', 'etnias', 'sitios_interes', 'gastronomia', 'festividades', 'música y danza', 'personajes_celebres', 'artesanias', 'fauna', 'flora', 'economia'];

/**
 * Mide la cabecera y devuelve los desbordes: scrollWidth > clientWidth del botón y del panel, hijos fuera del botón y botón fuera
 * del panel (tolerancia 1 px), y la flecha y «Categorías» visibles y con su ancho natural.
 * @param {import('@playwright/test').Page} page
 */
const medirCabecera = (page) => page.evaluate(() => {
    const dentro = (h, c) => h.left >= c.left - 1 && h.right <= c.right + 1;
    const boton = /** @type {HTMLElement} */ (document.querySelector('#pv-cats-toggle'));
    const panel = /** @type {HTMLElement} */ (document.querySelector('.mapplic-sidebar'));
    const rb = boton.getBoundingClientRect(), rp = panel.getBoundingClientRect();
    const hijos = Array.from(boton.children).map((h) => ({ clase: h.className.baseVal ?? h.className, dentro: dentro(h.getBoundingClientRect(), rb) }));
    const chev = boton.querySelector('.pv-cats__chev').getBoundingClientRect();
    const etiqueta = /** @type {HTMLElement} */ (boton.querySelector('.pv-cats__label'));
    return {
        // +4: el área táctil `::after` (inset -4px -2px, como `.ev-btn--sm`) suma 2 px por lado al scrollWidth sin verse.
        botonDesborda: boton.scrollWidth > boton.clientWidth + 4,
        panelDesborda: panel.scrollWidth > panel.clientWidth + 1,
        botonEnPanel: dentro(rb, rp),
        hijosFuera: hijos.filter((h) => !h.dentro).map((h) => h.clase),
        chevAncho: Math.round(chev.width),
        etiquetaCompleta: etiqueta.scrollWidth <= etiqueta.clientWidth + 1,
        anchoPanel: Math.round(rp.width),
        cur: /** @type {HTMLElement} */ (boton.querySelector('#pv-cats-cur')).textContent,
    };
});

for (const abierto of [true, false]) {
    test(`la cabecera no desborda con ninguna de las 11 categorías activas (panel ${abierto ? 'abierto' : 'cerrado'})`, async ({ page }) => {
        test.setTimeout(120000);
        await abrirPortada(page);
        for (const id of CATEGORIAS) {
            // Elegir la categoría con el panel abierto y, si toca, cerrarlo para medir la píldora.
            if (!(await page.locator('#pv-cats-toggle').getAttribute('aria-expanded') === 'true')) await page.locator('#pv-cats-toggle').click();
            await page.locator(`.mapplic-list-category[data-category="${id}"] > a`).click();
            if (!abierto) await page.locator('#pv-cats-toggle').click();
            await page.waitForTimeout(450); // fin de la entrada/ancho del panel
            const m = await medirCabecera(page);
            expect(m.botonDesborda, `${id}: el botón desborda`).toBe(false);
            expect(m.panelDesborda, `${id}: el panel desborda`).toBe(false);
            expect(m.botonEnPanel, `${id}: el botón sale del panel`).toBe(true);
            expect(m.hijosFuera, `${id}: hijos fuera de la cabecera`).toEqual([]);
            expect(m.chevAncho, `${id}: la flecha se encoge`).toBe(18);
            expect(m.etiquetaCompleta, `${id}: «Categorías» recortada`).toBe(true);
            expect(m.anchoPanel, `${id}: el panel pasa de 224 px`).toBeLessThanOrEqual(224);
            // Con nombre recortado se ofrece el completo en title.
            const recortado = await page.locator('#pv-cats-cur').evaluate((e) => e.scrollWidth > e.clientWidth + 1);
            if (recortado) await expect(page.locator('#pv-cats-cur')).toHaveAttribute('title', m.cur ?? '');
        }
    });
}

test('los contadores de los chips no se salen de su chip', async ({ page }) => {
    await abrirPortada(page);
    const fuera = await page.evaluate(() => Array.from(document.querySelectorAll('.pv-cats__todas, .mapplic-list-category > a')).filter((chip) => {
        const c = chip.getBoundingClientRect(), n = chip.querySelector('.pv-cats__count, .mapplic-list-count').getBoundingClientRect();
        return n.right > c.right + 1 || n.left < c.left - 1;
    }).map((c) => c.textContent));
    expect(fuera).toEqual([]);
});
