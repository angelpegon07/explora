// @ts-check
import { test, expect } from '@playwright/test';
import { esperarFinTutorialAutomatico } from './helpers/tutorial.js';
import { cerrarAvisoInicial } from './helpers/aviso.js';

/**
 * Páginas de mapas temáticos (Mapplic). Caracterización previa a fusionar las variantes de `mapplic*.js`:
 * cada página debe cargar sin errores de JS y abrir la ficha de un lugar al elegirlo en la lista.
 */
const PAGINAS = ['index', 'climatico', 'coordilleras', 'etnias', 'parques_naturales', 'vertientes'];

/**
 * URL de cada página: la portada es `/` y los cinco mapas temáticos rutas de Laravel sin extensión (Fases 10 y 11).
 *
 * @param {string} nombre Nombre de la página.
 * @returns {string} Ruta a visitar.
 */
const ruta = (nombre) => (nombre === 'index' ? '/explora' : `/${nombre}`);

for (const nombre of PAGINAS) {
    // Comprueba que la página carga, pinta la lista de lugares y que elegir uno muestra su contenido en el tooltip.
    test(`mapa ${nombre}: carga sin errores y abre un lugar`, async ({ page }) => {
        /** @type {string[]} */
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        await page.goto(ruta(nombre));
        const lugares = page.locator('.mapplic-list-location a');
        await expect(lugares.first()).toBeAttached({ timeout: 15000 });
        await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location a').first().trigger('click'));
        const tooltip = page.locator('.mapplic-tooltip-content');
        await expect(tooltip.first()).toBeAttached();
        const info = await page.evaluate(() => ({
            contenidoTexto: !!document.getElementById('contenido_texto'),
            titulosMayus: (() => { const h = document.querySelector('.mapplic-list-location a h4'); return h ? getComputedStyle(h).textTransform : null; })(),
            imagenesAttr: Array.from(document.querySelectorAll('[link-imagenes]')).length,
        }));
        console.log(nombre, JSON.stringify(info));
        expect(errores).toEqual([]);
    });
}

/**
 * Navegación del modal «Seleccione el mapa»: seleccionarTipoMapa() (general.js, compartida con la portada) navega
 * directamente a las URL de Laravel sin `.html` (Fase 11).
 */
test('el modal de tipo de mapa navega: climatico -> etnias termina en /etnias', async ({ page }) => {
    await page.goto('/climatico');
    await page.evaluate(() => /** @type {any} */ (window).seleccionarTipoMapa('etnias'));
    await page.waitForURL('**/etnias');
    expect(new URL(page.url()).pathname).toBe('/etnias');
    await expect(page).toHaveTitle('Etnias de Colombia');
});

/**
 * Desde la portada, la tarjeta «Mapa climático» del modal de tipo de mapa lleva a `/climatico` y, desde ahí, la tarjeta
 * «Mapa general» vuelve a `/` (sin pasar por una redirección `.html`).
 */
test('el modal de tipo de mapa: / -> /climatico y de vuelta a /', async ({ page }) => {
    // Recorre dos páginas pesadas de Mapplic seguidas (cada una tarda varios segundos en el servidor de desarrollo).
    test.setTimeout(120000);
    /** @type {string[]} */
    const redirecciones = [];
    page.on('response', (r) => { if (r.status() === 301 || r.status() === 302) redirecciones.push(r.url()); });

    /** Cierra el aviso de pantalla completa (se abre solo al cargar) y abre el modal de tipo de mapa desde el menú circular. */
    const abrirModalTipoMapa = async () => {
        await cerrarAvisoInicial(page);
        // En climatico «Seguir en modo normal» también desliza el panel «Dato de interés», que taparía las tarjetas: se cierra.
        if (await page.locator('#dato_interes').count()) {
            await page.locator('.btn_cerrar_dato_interes').dispatchEvent('click');
        }
        await page.locator('#btn_menu_circular').click();
        await page.locator('#btn_menu_opciones_atlas').click();
        await expect(page.locator('#modalOpcionesAtlas')).toBeVisible();
    };

    await page.goto('/explora');
    await abrirModalTipoMapa();
    await page.locator('#modalOpcionesAtlas .opcion_atlas.climatico').click();
    await page.waitForURL('**/climatico');
    expect(new URL(page.url()).pathname).toBe('/climatico');
    await expect(page).toHaveTitle('Mapa Climático de Colombia');

    await abrirModalTipoMapa();
    await page.locator('#modalOpcionesAtlas .opcion_atlas.general').click();
    await page.waitForURL((url) => url.pathname === '/explora');
    await expect(page).toHaveTitle('Explora Colombia y aprende');
    expect(redirecciones).toEqual([]);
});

/**
 * La URL antigua `/index.html` redirige (301) a `/explora` y conserva la consulta y el hash del deeplinking.
 */
test('la URL antigua /index.html redirige a /explora', async ({ page }) => {
    await page.goto('/index.html?x=1#y');
    const url = new URL(page.url());
    expect(url.pathname).toBe('/explora');
    expect(url.search).toBe('?x=1');
    expect(url.hash).toBe('#y');
    await expect(page).toHaveTitle('Explora Colombia y aprende');
});

/**
 * Las URL antiguas `*.html` redirigen (301) a la ruta nueva y conservan el hash del deeplinking de Mapplic.
 */
test('la URL antigua /vertientes.html redirige a /vertientes', async ({ page }) => {
    await page.goto('/vertientes.html#x');
    expect(new URL(page.url()).pathname).toBe('/vertientes');
    expect(new URL(page.url()).hash).toBe('#x');
    await expect(page).toHaveTitle('Hidrografía de Colombia');
});

/**
 * Solo climatico tiene el panel «Dato de interés»: el modal de pantalla completa lo abre al pulsar «Seguir en modo
 * normal» y la X lo cierra (right: 20% abierto, -800px cerrado).
 */
test('climatico: el panel de dato de interés abre y cierra', async ({ page }) => {
    await page.goto('/climatico');
    const panel = page.locator('#dato_interes');
    await expect(panel).toBeAttached();
    // Cerrado al cargar (CSS: right -600px, sin estilo en línea).
    expect(await panel.evaluate((el) => el.style.right)).toBe('');

    await page.evaluate(() => /** @type {any} */ (window).mostrarCerrarDatoInteres());
    expect(await panel.evaluate((el) => el.style.right)).toBe('20%');

    await page.locator('.btn_cerrar_dato_interes').dispatchEvent('click');
    expect(await panel.evaluate((el) => el.style.right)).toBe('-800px');

    // Los otros mapas no lo llevan.
    await page.goto('/coordilleras');
    await expect(page.locator('#dato_interes')).toHaveCount(0);
});

/**
 * Las imágenes del carrusel salen de la carpeta configurada: `multimedia/imagenes/` en climatico y la subcarpeta del
 * lugar (`carpeta`) bajo `maps_parques/imagenes_parques/` en etnias.
 */
test('verImagenes usa la carpeta de imágenes de cada mapa', async ({ page }) => {
    await page.goto('/climatico');
    const climatico = await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const b = document.createElement('button');
        b.setAttribute('link-imagenes', 'a.jpg,b.jpg');
        w.verImagenes(b);
        return Array.from(document.querySelectorAll('#carouselExampleIndicators img')).map((i) => i.getAttribute('src'));
    });
    expect(climatico.map((u) => new URL(/** @type {string} */ (u)).pathname)).toEqual(['/multimedia/imagenes/a.jpg', '/multimedia/imagenes/b.jpg']);

    await page.goto('/etnias');
    const etnias = await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const b = document.createElement('button');
        b.setAttribute('link-imagenes', 'a.jpg');
        b.setAttribute('carpeta', 'wayuu');
        w.verImagenes(b);
        return Array.from(document.querySelectorAll('#carouselExampleIndicators img')).map((i) => i.getAttribute('src'));
    });
    expect(etnias.map((u) => new URL(/** @type {string} */ (u)).pathname)).toEqual(['/maps_parques/imagenes_parques/wayuu/a.jpg']);
});

/**
 * La portada usa la carpeta fija `multimedia/imagenes/` (ahora absoluta, antes relativa) para su carrusel.
 */
test('verImagenes en la portada usa multimedia/imagenes', async ({ page }) => {
    await page.goto('/explora');
    const rutas = await page.evaluate(() => {
        const w = /** @type {any} */ (window);
        const b = document.createElement('button');
        b.setAttribute('link-imagenes', 'a.jpg,b.jpg');
        w.verImagenes(b);
        return Array.from(document.querySelectorAll('#carouselExampleIndicators img')).map((i) => i.getAttribute('src'));
    });
    expect(rutas.map((u) => new URL(/** @type {string} */ (u)).pathname)).toEqual(['/multimedia/imagenes/a.jpg', '/multimedia/imagenes/b.jpg']);
});

/**
 * Regresión: al pulsar un departamento en el mapa de la portada, la tarjeta (tooltip que no es el hovertip) debe
 * quedar abierta. Antes, `showLocation()` programaba un `switchLevel(id, false)` a los 1550 ms que llamaba a
 * `tooltip.hide()` justo después de mostrarla, y la tarjeta se cerraba sola. Mover el ratón sobre el mapa
 * (que dispara el hovertip) tampoco debe cerrarla.
 */
test('portada: la tarjeta de un departamento sigue abierta tras pulsarlo en el mapa', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    // El aviso de pantalla completa se abre solo y taparía el mapa.
    try {
        await cerrarAvisoInicial(page, { timeout: 5000 });
    } catch { /* no apareció */ }
    // Espera a que termine el tutorial automático, si lo hay, para que no tape el mapa.
    await esperarFinTutorialAutomatico(page, { aparecer: 3000, cerrar: 10000 });

    // El SVG repite cada departamento en todas las capas: se pulsa el que está visible.
    const depto = page.locator('#cundinamarca:visible').first();
    const caja = await depto.boundingBox();
    if (!caja) throw new Error('El departamento no tiene caja visible');
    const cx = caja.x + caja.width / 2;
    const cy = caja.y + caja.height / 2;
    await page.mouse.click(cx, cy);

    const tarjeta = page.locator('.mapplic-tooltip:not(.mapplic-hovertip)');
    await expect(tarjeta).toBeVisible({ timeout: 8000 });
    // Movimientos del ratón sobre el mapa: activan el hovertip pero no deben cerrar la tarjeta.
    await page.mouse.move(cx + 10, cy + 10, { steps: 5 });
    await page.mouse.move(cx - 10, cy - 5, { steps: 5 });
    await page.waitForTimeout(3000);
    await expect(tarjeta).toBeVisible();
    // En un departamento la tarjeta ofrece «Ver ficha» (reemplaza al «Ver mas» legado, que queda oculto por CSS).
    // La tarjeta contiene varios enlaces legados (más, imágenes, video…): ninguno debe verse.
    await expect(tarjeta.locator('.ev-resumen__ficha')).toBeVisible({ timeout: 8000 });
    await expect(tarjeta.locator('.mapplic-tooltip-link:visible')).toHaveCount(0);
});

/**
 * Pulsa un departamento en el mapa de la portada (el SVG repite cada departamento en todas las capas: se pulsa el visible).
 * @param {import('@playwright/test').Page} page Portada ya cargada y sin avisos que tapen el mapa.
 * @param {string} id Id del departamento en el SVG (p. ej. «cundinamarca»).
 */
async function pulsarDepartamento(page, id) {
    const caja = await page.locator(`#${id}:visible`).first().boundingBox();
    if (!caja) throw new Error('El departamento no tiene caja visible');
    await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
}

/** Selector de la tarjeta abierta (la que no es el hovertip). */
const TARJETA = '.mapplic-tooltip:not(.mapplic-hovertip)';

/**
 * Comprueba la tarjeta de un departamento con el marcado «Explora vivo»: insignia de categoría, «Capital: …», tres
 * insignias de datos rápidos, los dos botones, sin extracto ni fila de Temperatura, el «Ver mas» legado oculto y la
 * tarjeta (con «Ver ficha») dentro del mapa.
 * @param {import('@playwright/test').Page} page Portada con la tarjeta de un departamento abierta.
 * @param {boolean} [sinDesplazar] true: además, el contenido de la tarjeta cabe entero sin scroll interno.
 */
async function comprobarResumenEnTarjeta(page, sinDesplazar = false) {
    const tarjeta = page.locator(TARJETA);
    await expect(tarjeta).toBeVisible({ timeout: 8000 });
    // El esqueleto se sustituye por los datos (aria-busy desaparece al pintar el bloque definitivo).
    const resumen = tarjeta.locator('.ev-resumen:not(.ev-resumen--cargando)');
    await expect(resumen).toBeVisible({ timeout: 8000 });
    await expect(resumen.locator('.ev-resumen__cat')).toHaveText('Departamentos');
    await expect(resumen.locator('.ev-resumen__sub')).toHaveText(/^Capital: \S+/);
    // Tres insignias de datos rápidos, en este orden: población, clima, extensión (cada una con su icono).
    const insignias = resumen.locator('ul.ev-resumen__datos[aria-label="Datos rápidos"] li > .ev-badge');
    await expect(insignias).toHaveCount(3);
    await expect(insignias.nth(0)).toHaveText(/^Población: .*hab\./);
    await expect(insignias.nth(1)).toHaveText(/^Clima: \S+/);
    await expect(insignias.nth(2)).toHaveText(/^Extensión: .*km/);
    await expect(insignias.nth(0).locator('use')).toHaveAttribute('href', '#i-user');
    await expect(insignias.nth(1).locator('use')).toHaveAttribute('href', '#i-sun');
    await expect(insignias.nth(2).locator('use')).toHaveAttribute('href', '#i-map');
    // Ya no hay extracto ni rejilla de hechos (la temperatura solo va en el title de la insignia de clima).
    await expect(resumen.locator('.ev-resumen__extracto, .ev-resumen__hecho')).toHaveCount(0);
    await expect(resumen.locator('.ev-resumen__ficha')).toHaveText('Ver ficha');
    await expect(resumen.locator('.ev-resumen__test')).toHaveText('Hacer el test');
    await page.waitForTimeout(2500); // fin del vuelo de cámara y de la transición de margen

    // El «Ver mas» legado sigue en el DOM pero oculto por CSS mientras haya `.ev-resumen`.
    // (puede haber más de un enlace legado con `onclick` en la tarjeta: ninguno debe verse).
    expect(await tarjeta.locator('.mapplic-tooltip-link[onclick]').count()).toBeGreaterThanOrEqual(1);
    await expect(tarjeta.locator('.mapplic-tooltip-link[onclick]:visible')).toHaveCount(0);
    const cajas = await page.evaluate(() => {
        const rect = (/** @type {Element|null} */ e) => { const b = /** @type {Element} */ (e).getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; };
        const t = /** @type {Element} */ (document.querySelector('.mapplic-tooltip:not(.mapplic-hovertip)'));
        return {
            tarjeta: rect(t),
            boton: rect(t.querySelector('.ev-resumen__ficha')),
            mapa: rect(document.querySelector('.mapplic-container')),
        };
    });
    expect(cajas.tarjeta.top).toBeGreaterThanOrEqual(cajas.mapa.top - 1);
    expect(cajas.boton.bottom).toBeLessThanOrEqual(cajas.mapa.bottom + 1);

    if (sinDesplazar) {
        expect(await sinScrollInterno(page)).toBe(true);
    }
}

/**
 * Indica si el contenido de la tarjeta abierta cabe sin scroll interno (`.mapplic-tooltip-content`).
 * @param {import('@playwright/test').Page} page Portada con una tarjeta abierta.
 * @returns {Promise<boolean>} true si scrollHeight <= clientHeight (con 1 px de tolerancia por redondeos).
 */
function sinScrollInterno(page) {
    return page.evaluate(() => {
        const contenido = /** @type {Element} */ (document.querySelector('.mapplic-tooltip:not(.mapplic-hovertip) .mapplic-tooltip-content'));
        return contenido.scrollHeight <= contenido.clientHeight + 1;
    });
}

/**
 * La tarjeta de un departamento muestra su resumen (insignia de categoría, capital, tres insignias y dos botones, pedidos
 * a /api/v1/departamentos/{id}/resumen), con «Ver mas» legado oculto, dentro del mapa y sin scroll interno.
 */
test('portada: la tarjeta de un departamento muestra categoría, capital, datos rápidos y los botones «Ver ficha» y «Hacer el test»', async ({ page }) => {
    test.setTimeout(60000);
    // 1366x768: la tarjeta completa cabe sin desplazar el contenido.
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    try {
        await cerrarAvisoInicial(page, { timeout: 5000 });
    } catch { /* el aviso no apareció */ }
    await esperarFinTutorialAutomatico(page, { aparecer: 3000, cerrar: 10000 });
    await pulsarDepartamento(page, 'cundinamarca');
    await comprobarResumenEnTarjeta(page, true);
});

/** Lo mismo en una ventana de escritorio baja (1280x600): la tarjeta cabe en el mapa, sin scroll interno, y «Ver ficha» es pulsable. */
test('portada 1280x600: la tarjeta de un departamento cabe en el mapa sin scroll interno y «Ver ficha» es pulsable', async ({ page }) => {
    test.setTimeout(90000);
    await portadaListaBaja(page);
    await pulsarDepartamento(page, 'cundinamarca');
    await comprobarResumenEnTarjeta(page, true);
    // trial: comprueba que es pulsable (visible, estable y no tapado) sin abrir la ficha.
    await page.locator(`${TARJETA} .ev-resumen__ficha`).click({ trial: true });
    await page.locator(`${TARJETA} .ev-resumen__test`).click({ trial: true });
});

/**
 * «Ver ficha» hace lo mismo que el antiguo «Ver mas» de un departamento: abre la ficha (#modal_sitios) en Descripción.
 */
test('portada: «Ver ficha» de un departamento abre la ficha (#modal_sitios)', async ({ page }) => {
    test.setTimeout(150000);
    await portadaListaBaja(page);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').trigger('click'));
    const ficha = page.locator(`${TARJETA} .ev-resumen:not(.ev-resumen--cargando) .ev-resumen__ficha`);
    await expect(ficha).toBeVisible({ timeout: 10000 });
    await expect(ficha).toHaveAttribute('aria-label', /^Ver ficha de \S+/);
    await ficha.click();
    await expect(page.locator('#modal_sitios')).toBeVisible({ timeout: 120000 });
});

/**
 * «Hacer el test» escribe el departamento en #departamento_seleccionado y llama a verTest(): se muestra #contenedorTest
 * y la cabecera del test lleva el nombre del departamento (lo pone quiz.js al recibir las preguntas).
 */
test('portada: «Hacer el test» de un departamento muestra #contenedorTest con su nombre', async ({ page }) => {
    test.setTimeout(90000);
    await portadaListaBaja(page);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').trigger('click'));
    const test_ = page.locator(`${TARJETA} .ev-resumen:not(.ev-resumen--cargando) .ev-resumen__test`);
    await expect(test_).toBeVisible({ timeout: 10000 });
    await expect(test_).toHaveAttribute('aria-label', /^Hacer el test de \S+/);
    await test_.click();
    await expect(page.locator('#contenedorTest')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#departamento_seleccionado')).toHaveValue(/^[1-9]\d*$/);
    await expect(page.locator('#departamento_nombre')).toContainText(/cundinamarca/i, { timeout: 15000 });
});

/**
 * El sin-scroll-interno también debe cumplirse a 1366x768 abriendo la tarjeta desde la lista (otro camino al mismo
 * tooltip) y con el «Ver mas» legado oculto.
 */
test('portada 1366x768: la tarjeta de un departamento no tiene scroll interno y «Ver mas» legado no se ve', async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    try {
        await cerrarAvisoInicial(page, { timeout: 4000 });
    } catch { /* el aviso no apareció */ }
    await page.waitForTimeout(8000);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').trigger('click'));
    await expect(page.locator(`${TARJETA} .ev-resumen:not(.ev-resumen--cargando)`)).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(2500);
    expect(await sinScrollInterno(page)).toBe(true);
    await expect(page.locator(`${TARJETA} .mapplic-tooltip-link:visible`)).toHaveCount(0);
});

/**
 * Si la API del resumen falla (404 o 500), mapplic.js restaura el texto original: no queda `.ev-resumen` y el «Ver mas»
 * legado vuelve a verse (la tarjeta sigue siendo útil).
 */
for (const estado of [404, 500]) {
    test(`portada: con la API del resumen en ${estado} reaparece «Ver mas» y no hay .ev-resumen`, async ({ page }) => {
        test.setTimeout(90000);
        await page.route('**/api/v1/departamentos/*/resumen', (ruta) => ruta.fulfill({
            status: estado,
            contentType: 'application/problem+json',
            body: JSON.stringify({ type: 'about:blank', title: 'Error simulado', status: estado }),
        }));
        await portadaListaBaja(page);
        await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').trigger('click'));
        const tarjeta = page.locator(TARJETA);
        await expect(tarjeta).toBeVisible({ timeout: 10000 });
        const verMas = tarjeta.locator('.mapplic-tooltip-link[onclick]:visible');
        await expect(verMas).toBeVisible({ timeout: 10000 });
        await expect(verMas).toContainText(/ver mas/i);
        await expect(tarjeta.locator('.ev-resumen')).toHaveCount(0);
        await expect(tarjeta.locator('.ev-resumen__ficha')).toHaveCount(0);
    });
}

/**
 * Abre la portada en una ventana de escritorio de poca altura, cierra los avisos que tapan el mapa y espera a que
 * Mapplic esté listo (el vuelo inicial de la cámara tarda unos segundos).
 * @param {import('@playwright/test').Page} page
 */
async function portadaListaBaja(page) {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    try {
        await cerrarAvisoInicial(page, { timeout: 4000 });
    } catch { /* el aviso no apareció */ }
    await page.waitForTimeout(8000);
}

/**
 * Regresión: con una ventana baja (1280x600), un lugar de descripción larga (Semana Santa, Pamplona) hacía que la
 * tarjeta se saliera por debajo del mapa y ocultara «Ver mas». La tarjeta debe quedar dentro del contenedor del mapa
 * y el botón debe ser visible y pulsable.
 */
test('portada 1280x600: la tarjeta de un lugar con descripción larga cabe en el mapa y «Ver mas» es pulsable', async ({ page }) => {
    test.setTimeout(90000);
    await portadaListaBaja(page);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="semana_santa_pamplona"] a').trigger('click'));
    const tarjeta = page.locator('.mapplic-tooltip:not(.mapplic-hovertip)');
    await expect(tarjeta).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(2500); // fin del vuelo de cámara y de la transición de margen

    const cajas = await page.evaluate(() => {
        const rect = (/** @type {Element|null} */ e) => { const b = /** @type {Element} */ (e).getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; };
        const t = document.querySelector('.mapplic-tooltip:not(.mapplic-hovertip)');
        return {
            tarjeta: rect(t),
            boton: rect(Array.from(/** @type {Element} */ (t).querySelectorAll('.mapplic-tooltip-link[onclick]')).find((e) => e.getBoundingClientRect().height > 0) ?? null),
            mapa: rect(document.querySelector('.mapplic-container')),
        };
    });
    expect(cajas.tarjeta.top).toBeGreaterThanOrEqual(cajas.mapa.top - 1);
    expect(cajas.tarjeta.bottom).toBeLessThanOrEqual(cajas.mapa.bottom + 1);
    // El botón sobresale por el borde inferior de la tarjeta, pero debe seguir dentro del mapa (y de la ventana).
    expect(cajas.boton.bottom).toBeLessThanOrEqual(cajas.mapa.bottom + 1);
    expect(cajas.boton.bottom).toBeLessThanOrEqual(600);

    const verMas = tarjeta.locator('.mapplic-tooltip-link[onclick]:visible');
    await expect(verMas).toBeVisible();
    // Una festividad NO es un departamento: conserva «Ver mas» y no lleva el resumen ni «Ver ficha».
    await expect(tarjeta.locator('.ev-resumen')).toHaveCount(0);
    await expect(tarjeta.locator('.ev-resumen__ficha')).toHaveCount(0);
    // trial: comprueba que es pulsable (visible, estable y no tapado) sin disparar la petición de la ficha.
    await verMas.click({ trial: true });
});

/**
 * «Ver mas» de un lugar abre la ficha en la pestaña de su categoría y con el elemento concreto activo (Semana Santa
 * (Pamplona) -> Festividades > «Semana Santa (Pamplona)»); desde un departamento sigue abriendo Descripción.
 */
test('portada: «Ver mas» de una festividad abre la ficha en Festividades con ese elemento', async ({ page }) => {
    test.setTimeout(150000);
    await portadaListaBaja(page);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="semana_santa_pamplona"] a').trigger('click'));
    const verMas = page.locator('.mapplic-tooltip:not(.mapplic-hovertip) .mapplic-tooltip-link[onclick]:visible');
    await expect(verMas).toBeVisible({ timeout: 10000 });
    await verMas.click();

    await expect(page.locator('#modal_sitios')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('.bhoechie-tab-menu .list-group > a.active')).toContainText('Festividades');
    const activa = page.locator('#navFestividades a.nav-link.active');
    await expect(activa).toContainText('Semana Santa (Pamplona)');
    await expect(page.locator(await activa.getAttribute('href') ?? '#sin-panel')).toBeVisible();

    // La píldora activa queda ENTERA dentro de su fila (centrada al abrir, no bajo el degradado del borde).
    await page.waitForTimeout(1000);   // el desplazamiento al abrir es suave
    const fila = await page.locator('#navFestividades').boundingBox();
    const pildora = await activa.boundingBox();
    expect(fila && pildora && pildora.x >= fila.x && pildora.x + pildora.width <= fila.x + fila.width).toBe(true);
});

/**
 * Lugares cuyo título en el JSON se igualó al nombre del elemento en la ficha: «Ver mas» debe dejar activa su
 * sub-pestaña. La píldora activa va en UNA línea (alto < 48 px): antes, con `nav-justified`, un nombre largo se
 * repartía en 3-4 líneas y la píldora se veía como un círculo.
 */
test('portada: «Ver mas» de «Metro de Medellín» activa su sub-pestaña (alias de la errata «Mentro» de la BD) en Sitios y la píldora no se parte', async ({ page }) => {
    test.setTimeout(150000);
    await portadaListaBaja(page);
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="metro_medellin"] a').trigger('click'));
    const verMas = page.locator('.mapplic-tooltip:not(.mapplic-hovertip) .mapplic-tooltip-link[onclick]:visible');
    await expect(verMas).toBeVisible({ timeout: 10000 });
    await verMas.click();

    await expect(page.locator('#modal_sitios')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('.bhoechie-tab-menu .list-group > a.active')).toContainText('Sitios');
    const activa = page.locator('#navSitios a.nav-link.active');
    await expect(activa).toContainText('Mentro de Medellín')  // nombre de la ficha (errata en la BD); el lugar del mapa se titula «Metro de Medellín»;
    const caja = await activa.boundingBox();
    expect(caja && caja.height).toBeLessThan(48);
});
