// @ts-check
import { test, expect } from '@playwright/test';
import { iniciarSesionPorApi, vigilarDialogosNativos } from './ayudas.js';

/**
 * Portal de juegos rediseñado (`/juegos`, Fase Juegos «Explora vivo»): tarjetas, filtro por nivel, ranking con datos reales,
 * aviso de invitado, tema oscuro, menú radial y accesibilidad. Las pruebas de SESIÓN (iniciar/cerrar) viven en portal.spec.js.
 *
 * Los datos del ranking salen de la base `explora` local: tests/Browser/fixtures.php siembra dos partidas de «Completa la oración ·
 * Principiante · Mapa Político de Colombia» (puntajes 9999 y 9998, siempre en el Top 5), una con HTML hostil en el nombre.
 */

/** Juegos esperados: slug de la carpeta, título de la tarjeta y niveles verdaderos (comprobados en el código de cada juego). */
const JUEGOS = [
    { slug: 'laberinto', titulo: 'Navega y aprende', niveles: ['Principiante', 'Experto'] },
    { slug: 'banderas-color', titulo: 'Conoce las banderas', niveles: ['Normal'] },
    { slug: 'puzzle', titulo: 'Rompecabezas', niveles: ['Principiante', 'Intermedio', 'Experto'] },
    { slug: 'sopa_letras', titulo: 'Sopa de letras', niveles: ['Principiante', 'Intermedio', 'Experto'] },
    { slug: 'arrastra', titulo: 'Ubica los puntos', niveles: ['Principiante', 'Experto'] },
    { slug: 'juego_ahorcado', titulo: 'Adivina la palabra', niveles: ['Principiante', 'Experto'] },
    { slug: 'completa', titulo: 'Completa la oración', niveles: ['Principiante', 'Experto'] },
];

/** Coincide con la petición del ranking (con o sin `?_=` de caché). */
const RANKING = /\/api\/v1\/ranking(\?.*)?$/;

test('trece tarjetas, cada una con su enlace canónico (barra final) que responde 200', async ({ page, request }) => {
    await page.goto('/juegos');
    const tarjetas = page.locator('.ev-card--juego');
    await expect(tarjetas).toHaveCount(13);

    for (const j of JUEGOS) {
        const enlace = page.getByRole('link', { name: j.titulo, exact: true });
        await expect(enlace).toHaveCount(1);
        const href = /** @type {string} */ (await enlace.getAttribute('href'));
        expect(new URL(href).pathname).toBe(`/juegos/juegos/${j.slug}/`);
        expect((await request.get(href)).status()).toBe(200);
        // Las insignias de nivel son las verdaderas de ese juego (ni más ni menos).
        const insignias = await enlace.locator('.ev-badge').allTextContents();
        expect(insignias).toEqual(j.niveles);
    }

    // Seguir una tarjeta lleva al juego.
    await page.getByRole('link', { name: 'Rompecabezas', exact: true }).click();
    await expect(page).toHaveURL(/\/juegos\/juegos\/puzzle\/$/);
});

test('todas las imágenes del portal cargan y las decorativas tienen alt vacío', async ({ page }) => {
    /** @type {string[]} */
    const rotas = [];
    page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith('http://127.0.0.1')) rotas.push(`${r.status()} ${r.url()}`); });
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');
    // Las tarjetas cargan con loading="lazy": se recorre la rejilla para forzar la carga.
    await page.locator('#rejilla').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelectorAll('img[loading="lazy"]').forEach((i) => /** @type {HTMLImageElement} */ (i).removeAttribute('loading')));
    await page.waitForLoadState('networkidle');
    // 401 de GET /api/sesion (invitado) es esperado: no es un recurso roto.
    expect(rotas.filter((r) => !r.includes('/api/v1/sesion'))).toEqual([]);

    const sinAlt = await page.locator('img:not([alt])').count();
    expect(sinAlt).toBe(0);
    await expect(page.locator('.jv-media img:not([alt=""])')).toHaveCount(0);
    await expect(page.locator('[alt="Banderas"]')).toHaveCount(0);
});

test('filtro por nivel: selección única, aria-pressed, anuncio en role=status y tarjetas atenuadas', async ({ page }) => {
    await page.goto('/juegos');
    const grupo = page.getByRole('group', { name: 'Filtrar por nivel' });
    const chips = grupo.getByRole('button');
    await expect(chips).toHaveText(['Todos', 'Principiante', 'Intermedio', 'Experto', 'Normal']);
    await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');
    const estado = page.locator('#filtro-estado');
    await expect(estado).toHaveAttribute('role', 'status');

    /** @param {string} nivel @param {number} cuantos @param {string} texto */
    const comprobar = async (nivel, cuantos, texto) => {
        await grupo.getByRole('button', { name: nivel, exact: true }).click();
        await expect(grupo.getByRole('button', { pressed: true })).toHaveCount(1);
        await expect(grupo.getByRole('button', { name: nivel, exact: true })).toHaveAttribute('aria-pressed', 'true');
        await expect(estado).toHaveText(texto);
        await expect(page.locator('.jv-grid__item:not(.is-dim)')).toHaveCount(cuantos);
    };
    await comprobar('Principiante', 12, 'Se destacan 12 de 13 juegos con nivel Principiante.');
    await expect(page.locator('.jv-grid__item[data-id="banderas"]')).toHaveClass(/is-dim/);
    // Intermedio: Rompecabezas, Sopa de letras, Parejas, Ordena la historia, Clasifica al vuelo, Descubre el pueblo, Haz llegar el agua y Ruta por Colombia.
    await comprobar('Intermedio', 8, 'Se destacan 8 de 13 juegos con nivel Intermedio.');
    await expect(page.locator('.jv-grid__item[data-id="puzzle"]')).not.toHaveClass(/is-dim/);
    await comprobar('Experto', 12, 'Se destacan 12 de 13 juegos con nivel Experto.');
    await comprobar('Normal', 1, 'Se destacan 1 de 13 juegos con nivel Normal.');
    await expect(page.locator('.jv-grid__item[data-id="banderas"]')).not.toHaveClass(/is-dim/);

    // Pulsar el chip activo no deja el filtro sin selección.
    await grupo.getByRole('button', { name: 'Normal', exact: true }).click();
    await expect(grupo.getByRole('button', { pressed: true })).toHaveCount(1);

    await comprobar('Todos', 13, 'Mostrando los 13 juegos.');
});

test('el filtro anima (FLIP) y con movimiento reducido no hay animación', async ({ page }) => {
    await page.goto('/juegos');
    await page.locator('#rejilla').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500); // fin de la entrada escalonada
    // Solo cuentan las animaciones de Web Animations (las del FLIP); las de CSS (entrada escalonada, transición de opacidad) no.
    const animaciones = () => page.evaluate(() => Array.from(document.querySelectorAll('.jv-grid__item'))
        .reduce((n, e) => n + e.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length, 0));
    await page.getByRole('button', { name: 'Intermedio', exact: true }).click();
    // Banderas, Sopa… cambian de sitio: hay animaciones Web Animations en curso.
    expect(await animaciones()).toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.locator('#rejilla').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: 'Normal', exact: true }).click();
    expect(await animaciones()).toBe(0);
    // Con movimiento reducido las tarjetas son visibles desde el principio (sin entrada escalonada).
    await expect(page.locator('.jv-reveal')).toHaveCount(0);
});

test('ranking: pestañas con roles WAI-ARIA y teclado (flechas, Inicio, Fin)', async ({ page }) => {
    await page.goto('/juegos');
    const lista = page.getByRole('tablist', { name: 'Ranking por juego' });
    await expect(lista.getByRole('tab')).toHaveCount(13);
    await expect(lista.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveCount(1); // solo el activo es visible

    await lista.getByRole('tab').first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(lista.getByRole('tab', { name: 'Banderas' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Banderas');
    await page.keyboard.press('End');
    await expect(lista.getByRole('tab', { name: 'Ruta' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(lista.getByRole('tab', { name: 'Navega' })).toHaveAttribute('aria-selected', 'true');
});

test('ranking con datos reales: tabla con posición, avatar, nombre, grado, puntaje y tiempo; el HTML se muestra como texto', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    await page.goto('/juegos');
    await page.getByRole('tab', { name: 'Completa' }).click();
    const panel = page.getByRole('tabpanel');
    await expect(panel.getByRole('combobox', { name: 'Nivel' })).toHaveValue('Principiante');
    await expect(panel.getByRole('combobox', { name: 'Categoría' })).toHaveValue('Mapa Político de Colombia');

    const tabla = panel.getByRole('table');
    await expect(tabla).toBeVisible();
    await expect(tabla).toHaveClass(/ev-ranking/);
    await expect(tabla.getByRole('columnheader')).toHaveText(['Puesto', 'Jugador', 'Grado', 'Puntaje', 'Tiempo']);
    const filas = tabla.locator('tbody tr');
    expect(await filas.count()).toBeGreaterThanOrEqual(2);
    expect(await filas.count()).toBeLessThanOrEqual(5);

    const primera = filas.nth(0);
    await expect(primera.locator('.ev-ranking__pos')).toHaveText(/Puesto 1/);
    await expect(primera).toContainText('E2E-Portal Ana');
    await expect(primera.locator('td').nth(2)).toHaveText('7.º');
    await expect(primera.locator('td').nth(3)).toHaveText(/^9[.,]?999$/);
    await expect(primera.locator('td').nth(4)).toHaveText('01:15');
    await expect(primera.locator('img')).toHaveAttribute('src', /\/juegos\/images\/avatars\/5\.png$/);
    await expect(primera.locator('img')).toHaveAttribute('alt', '');

    // Segunda fila: HTML hostil mostrado como texto, sin crear elementos ni ejecutar nada.
    const segunda = filas.nth(1);
    await expect(segunda).toContainText('E2E-<img src=x onerror="window.__xss=3">');
    await expect(segunda.locator('img')).toHaveCount(1); // solo el avatar
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
    await expect(panel.locator('[data-jv-resultado]')).toHaveAttribute('aria-busy', 'false');
});

test('ranking: carga perezosa (nada al abrir, una petición al llegar a la sección y otra por pestaña nueva)', async ({ page }) => {
    /** @type {string[]} */
    const peticiones = [];
    page.on('request', (r) => { if (RANKING.test(r.url())) peticiones.push(new URL(r.url()).searchParams.get('juego') ?? ''); });
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');
    expect(peticiones).toEqual([]);

    await page.locator('#ranking').scrollIntoViewIfNeeded();
    await expect.poll(() => peticiones.length).toBe(1);
    expect(peticiones[0]).toBe('laberinto');

    await page.getByRole('tab', { name: 'Sopa' }).click();
    await expect.poll(() => peticiones.length).toBe(2);
    expect(peticiones[1]).toBe('Sopa de letras');
    // Volver a una pestaña ya cargada con los mismos filtros no repite la petición.
    await page.getByRole('tab', { name: 'Navega' }).click();
    await page.waitForTimeout(300);
    expect(peticiones.length).toBe(2);
});

test('ranking: cambiar nivel, categoría o modo consulta la combinación elegida', async ({ page }) => {
    /** @type {URL[]} */
    const urls = [];
    page.on('request', (r) => { if (RANKING.test(r.url())) urls.push(new URL(r.url())); });
    await page.goto('/juegos');
    await page.getByRole('tab', { name: 'Rompecabezas' }).click();
    const panel = page.getByRole('tabpanel');
    // El rompecabezas es el único con tres niveles y sus propias categorías.
    await expect(panel.getByRole('combobox', { name: 'Nivel' }).locator('option')).toHaveText(['Principiante', 'Intermedio', 'Experto']);
    await expect(panel.getByRole('combobox', { name: 'Categoría' }).locator('option')).toHaveText(['Mapa de Colombia', 'Etnias de Colombia', 'Geografía de Colombia', 'Fauna y Flora de Colombia']);
    await panel.getByRole('combobox', { name: 'Nivel' }).selectOption('Experto');
    await panel.getByRole('combobox', { name: 'Categoría' }).selectOption('Fauna y Flora de Colombia');
    await expect.poll(() => urls.some((u) => u.searchParams.get('nivel') === 'Experto' && u.searchParams.get('categoria') === 'Fauna y Flora de Colombia' && u.searchParams.get('juego') === 'Rompecabezas')).toBe(true);

    // Banderas: sin niveles ni categorías que elegir, pero dos modos (dos juegos distintos para la API).
    await page.getByRole('tab', { name: 'Banderas' }).click();
    const banderas = page.getByRole('tabpanel');
    await expect(banderas.getByRole('combobox')).toHaveCount(1);
    await expect(banderas.getByRole('combobox', { name: 'Modo' }).locator('option')).toHaveText(['Pinta la bandera', 'Adivina la bandera']);
    await banderas.getByRole('combobox', { name: 'Modo' }).selectOption('Adivina la bandera');
    await expect.poll(() => urls.some((u) => u.searchParams.get('juego') === 'Adivina la bandera' && u.searchParams.get('nivel') === 'Normal' && u.searchParams.get('categoria') === 'Categoría Única')).toBe(true);
});

test('ranking: estado de carga con esqueleto, estado vacío amable y estado de error con reintento', async ({ page }) => {
    let modo = 'lento-vacio';
    await page.route(RANKING, async (ruta) => {
        if (modo === 'lento-vacio') {
            await new Promise((r) => setTimeout(r, 800));
            return ruta.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
        if (modo === 'error') return ruta.fulfill({ status: 500, contentType: 'application/json', body: '{"mensaje":"x"}' });
        return ruta.continue();
    });
    await page.goto('/juegos');
    await page.locator('#ranking').scrollIntoViewIfNeeded();
    const salida = page.locator('[data-jv-panel]:not([hidden]) [data-jv-resultado]');
    // Carga: esqueleto decorativo y aria-busy.
    await expect(salida).toHaveAttribute('aria-busy', 'true');
    await expect(salida.locator('.jv-skel .ev-skeleton').first()).toBeVisible();
    // Vacío: mensaje amable y enlace a los juegos.
    await expect(salida.getByText('Aún no hay partidas')).toBeVisible();
    await expect(salida.getByRole('link', { name: 'Ver los juegos' })).toHaveAttribute('href', '#juegos');
    await expect(salida).toHaveAttribute('aria-busy', 'false');
    await expect(salida.getByRole('table')).toHaveCount(0);

    // Error: aviso con role=alert y botón Reintentar; al reintentar con el servidor bien aparece la tabla.
    modo = 'error';
    await page.locator('[data-jv-panel]:not([hidden]) select[name="nivel"]').selectOption('Experto');
    await expect(salida.getByRole('alert')).toContainText('No se pudo cargar el ranking');
    modo = 'real';
    await page.locator('[data-jv-panel]:not([hidden]) select[name="nivel"]').selectOption('Principiante');
    await expect(salida.getByRole('alert')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Completa' }).click();
    await expect(page.getByRole('tabpanel').getByRole('table')).toBeVisible();
    modo = 'error';
    await page.getByRole('tabpanel').getByRole('combobox', { name: 'Categoría' }).selectOption('Clima de Colombia');
    const alerta = page.getByRole('tabpanel').getByRole('alert');
    await expect(alerta).toBeVisible();
    modo = 'real';
    await alerta.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('tabpanel').getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('tabpanel').locator('[data-jv-resultado]')).toHaveAttribute('aria-busy', 'false');
});

test('aviso de invitado: solo sin sesión', async ({ page }) => {
    await page.goto('/juegos');
    const aviso = page.getByRole('complementary', { name: 'Aviso para invitados' });
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText('Inicia sesión para guardar tu progreso');
    // Su botón abre el diálogo de inicio de sesión.
    await aviso.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.locator('#dlg-login')).toBeVisible();

    await iniciarSesionPorApi(page);
    await page.goto('/juegos');
    await expect(page.locator('#banner-invitado')).toBeHidden();
    await expect(page.getByRole('complementary', { name: 'Aviso para invitados' })).toHaveCount(0); // oculto: fuera del árbol de accesibilidad
});

test('cifras del hero: 13 juegos, 3 niveles y los avatares reales, con su texto para lectores de pantalla', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/juegos');
    const cifras = page.locator('.jv-stat');
    await expect(cifras).toHaveCount(3);
    await expect(cifras.nth(0)).toHaveText(/13\s*juegos/);
    await expect(cifras.nth(1)).toHaveText(/3\s*niveles/);
    await expect(cifras.nth(2)).toHaveText(/35\s*avatares/);
    // El avatar «35.png» existe y el «36.png» no: la cifra sale de los archivos.
    expect((await page.request.get('/juegos/images/avatars/35.png')).status()).toBe(200);
    expect((await page.request.get('/juegos/images/avatars/36.png')).status()).toBe(404);
    // Con animación activa cuentan hasta el valor final.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await expect(page.locator('.jv-stat__num').nth(2)).toHaveText('35');
});

test('tema oscuro: el botón alterna, recuerda la elección y cambia los colores', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/juegos');
    const boton = page.locator('[data-ev-theme-toggle]');
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    const fondoClaro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await boton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await expect(boton).toHaveAttribute('aria-label', 'Cambiar a tema claro');
    const fondoOscuro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(fondoOscuro).not.toBe(fondoClaro);

    // Persiste y se aplica antes de pintar (script del <head>).
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(fondoOscuro);

    await boton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('menú radial: presente, «Juegos» es la página actual y Mapa y Chat llevan a la portada', async ({ page }) => {
    await page.goto('/juegos');
    const fab = page.locator('#btn_menu_circular');
    await expect(fab).toHaveAttribute('aria-expanded', 'false');
    await fab.click();
    await expect(fab).toHaveAttribute('aria-expanded', 'true');

    const items = page.locator('#circularMenu .ev-radial__item');
    await expect(items).toHaveCount(5);
    await expect(items.locator('xpath=self::*[@aria-current="page"]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Juegos', exact: true })).toHaveAttribute('aria-current', 'page');
    for (const nombre of ['Mapa', 'Chat']) {
        const enlace = page.getByRole('link', { name: nombre, exact: true });
        await expect(enlace).toHaveAttribute('href', /^http:\/\/127\.0\.0\.1:\d+$/);
        await expect(enlace).not.toHaveAttribute('data-toggle', /.*/);
        await expect(enlace).not.toHaveAttribute('data-ev-accion', /.*/);
    }
    await page.keyboard.press('Escape');
    await expect(fab).toHaveAttribute('aria-expanded', 'false');
    await expect(fab).toBeFocused();

    // «Chat» te lleva al mapa (/explora), donde sí existe.
    await fab.click();
    await page.getByRole('link', { name: 'Chat', exact: true }).click();
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/explora$/);
});

test('estructura accesible: un h1, landmarks, enlace de salto y sin Bootstrap ni recursos antiguos', async ({ page }) => {
    /** @type {string[]} */
    const peticiones = [];
    page.on('request', (r) => peticiones.push(r.url()));
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Juega y aprende Colombia!');
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
    // El menú radial cerrado es `inert`/`aria-hidden`: no está en el árbol de accesibilidad hasta abrirlo.
    await expect(page.locator('nav.ev-radial__nav[aria-label="Menú de opciones"]')).toHaveCount(1);

    await page.keyboard.press('Tab');
    await expect(page.locator('.saltar-contenido')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#contenido-principal')).toBeFocused();

    // El portal antiguo (Bootstrap, AOS, SweetAlert, clouds, main.js) ya no se descarga.
    for (const antiguo of ['bootstrap', 'aos.', 'sweetalert', 'clouds', 'juegos/js/main.js', 'juegos/css/styles.css', 'iniciarSesion.js']) {
        expect(peticiones.filter((u) => u.includes(antiguo)), antiguo).toEqual([]);
    }
});

test('foco visible en tarjetas, chips y pestañas (anillo de foco, no outline:none)', async ({ page }) => {
    await page.goto('/juegos');
    for (const localizador of [page.locator('.jv-card').first(), page.getByRole('button', { name: 'Principiante', exact: true }).first(), page.getByRole('tab').first()]) {
        await localizador.focus();
        const sombra = await localizador.evaluate((e) => { const c = getComputedStyle(e); return `${c.outlineStyle}|${c.outlineWidth}|${c.boxShadow}`; });
        expect(sombra, 'sin indicador de foco').not.toMatch(/^none\|0px\|none$/);
    }
});

test('tarjetas: los botones «Jugar» de una misma fila comparten el borde inferior, con insignias de una o dos filas', async ({ page }) => {
    // 1366 (4 columnas) y 1000 (3 columnas, tarjetas más estrechas: las insignias pasan a dos filas).
    for (const ancho of [1366, 1000]) {
        await page.setViewportSize({ width: ancho, height: 768 });
        await page.goto('/juegos');
        const filas = await page.evaluate(() => {
            /** @type {Record<number, number[]>} */
            const porFila = {};
            document.querySelectorAll('.ev-card--juego').forEach((c) => {
                const fila = Math.round(c.getBoundingClientRect().top + window.scrollY);
                (porFila[fila] = porFila[fila] || []).push(Math.round((c.querySelector('.jv-card__go') ?? c).getBoundingClientRect().bottom + window.scrollY));
            });
            return Object.values(porFila);
        });
        expect(filas.flat().length).toBe(13);
        for (const bottoms of filas) expect(Math.max(...bottoms) - Math.min(...bottoms), `${ancho}px: ${bottoms.join(',')}`).toBeLessThanOrEqual(1);
    }
});

test('pie: el borde derecho del enlace «Volver al mapa» coincide con el del contenido (±1 px)', async ({ page }) => {
    for (const ancho of [1366, 1280, 1024]) {
        await page.setViewportSize({ width: ancho, height: 768 });
        await page.goto('/juegos');
        const m = await page.evaluate(() => ({
            enlace: /** @type {Element} */ (document.querySelector('.jv-footer__row a')).getBoundingClientRect().right,
            contenido: /** @type {Element} */ (document.querySelector('#rejilla')).getBoundingClientRect().right,
            texto: /** @type {Element} */ (document.querySelector('.jv-footer__row p')).getBoundingClientRect().left,
            contenidoIzq: /** @type {Element} */ (document.querySelector('#rejilla')).getBoundingClientRect().left,
        }));
        expect(Math.abs(m.enlace - m.contenido), `${ancho}px`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.texto - m.contenidoIzq), `${ancho}px (borde izquierdo)`).toBeLessThanOrEqual(1);
    }
});
