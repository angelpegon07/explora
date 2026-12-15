// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Marco «Explora vivo» de los 7 juegos (fase 1): HUD, fondo «mundo», tema, diálogos de mundo / pantalla completa y el
 * diálogo final de guardado con su Top 5. Layout: resources/views/layouts/juego.blade.php; CSS: css/ev/piel-juego.css y
 * juegos/css/terminar_juego.css; JS: js/ev/marco-juego.js, juegos/js/pantalla_completa.js y juegos/js/terminar_juego.js.
 *
 * Las pruebas de guardado INTERCEPTAN la API (`/api/v1/resultados` y `/api/v1/ranking`), así que no escriben filas en la
 * base y valen contra cualquier servidor (el de pruebas del config o uno ya levantado en otro puerto).
 *
 * Por defecto cada prueba marca «No volver a preguntar» de pantalla completa (si no, el diálogo #dlg-fs, modal, taparía el juego);
 * las pruebas del propio diálogo (título con «pantalla completa») no lo hacen.
 */

/** Los 10 juegos: carpeta, nombre real (App\Support\CatalogoJuegos) y mundo inicial (@section('mundo') de cada vista). */
const JUEGOS = [
    { slug: 'laberinto', titulo: 'Navega y aprende', mundo: 'espacio' },
    { slug: 'banderas-color', titulo: 'Conoce las banderas', mundo: 'aula' },
    { slug: 'puzzle', titulo: 'Rompecabezas', mundo: 'desierto' },
    { slug: 'sopa_letras', titulo: 'Sopa de letras', mundo: 'pradera' },
    { slug: 'juego_ahorcado', titulo: 'Adivina la palabra', mundo: 'playa' },
    { slug: 'arrastra', titulo: 'Ubica los puntos', mundo: 'montana' },
    { slug: 'completa', titulo: 'Completa la oración', mundo: 'desierto' },
    { slug: 'parejas', titulo: 'Parejas', mundo: 'pradera' },
    { slug: 'ordena', titulo: 'Ordena la historia', mundo: 'aula' },
    { slug: 'clasifica', titulo: 'Clasifica al vuelo', mundo: 'espacio' },
    { slug: 'descubre', titulo: 'Descubre el pueblo', mundo: 'aula' },
    { slug: 'agua', titulo: 'Haz llegar el agua', mundo: 'montana' },
    { slug: 'ruta', titulo: 'Ruta por Colombia', mundo: 'pradera' },
];

/** Errores de JS HEREDADOS de los juegos (ver juegos-paginas.spec.js): el marco no los introduce. */
const ERRORES_HEREDADOS = ['panzoom.on is not a function', '$.widget is not a function'];

const COMPLETA = '/juegos/juegos/completa/';
// Juego que no abre ninguna ventana al cargar (completa abre ya su ventana de temas, con su fondo y su foco atrapado).
const SIN_VENTANA = '/juegos/juegos/parejas/';

/** Resultado de ejemplo de una partida: [juego, puntaje, segundos, nivel, categoría]. */
const PARTIDA = ['Completa la oración', 30, 95, 'Principiante', 'Mapa Político de Colombia'];

/** Cuerpo de GET /api/v1/ranking: cinco filas (la 2.ª es la del jugador de la prueba, «Ana Prueba»). */
const TOP5 = [
    { jugador: 'Camila Rojas', avatar: '4.png', grado: 5, puntaje: 45, tiempo: 60 },
    { jugador: 'Ana Prueba', avatar: '1.png', grado: 5, puntaje: 30, tiempo: 95 },
    { jugador: 'Mateo Díaz', avatar: '22.png', grado: 6, puntaje: 28, tiempo: 80 },
    { jugador: 'Sofía Pérez', avatar: '30.png', grado: 7, puntaje: 20, tiempo: 70 },
    { jugador: 'Luis Gómez', avatar: '9.png', grado: 8, puntaje: 10, tiempo: 99 },
];

test.beforeEach(async ({ page }, testInfo) => {
    // No preguntar por la pantalla completa, salvo en las pruebas del propio diálogo (su título lleva «pantalla completa»).
    if (/pantalla completa/.test(testInfo.title)) return;
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
});

/** Intercepta la API de resultados/ranking. `opciones.post` = estado del POST; `opciones.ranking` = filas del GET. */
async function interceptarApi(page, opciones = {}) {
    /** @type {{post: number, ranking: any[], cuerpos: any[]}} */
    const estado = { post: opciones.post ?? 201, ranking: opciones.ranking ?? TOP5, cuerpos: [] };
    await page.route('**/api/v1/resultados', async (route) => {
        estado.cuerpos.push(route.request().postDataJSON());
        if (estado.post === 201) return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
        if (estado.post === 422) return route.fulfill({ status: 422, contentType: 'application/json', body: '{"message":"Datos no válidos","campos":["nombre"]}' });
        if (estado.post === 429) return route.fulfill({ status: 429, contentType: 'application/json', body: '{"message":"Demasiadas solicitudes. Espera un momento."}' });
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Error"}' });
    });
    await page.route('**/api/v1/ranking*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.ranking) }));
    return estado;
}

/** Abre el diálogo final desde la página (como hace cada juego al terminar). */
async function abrirFinal(page, args = PARTIDA) {
    await page.goto(SIN_VENTANA);
    await page.evaluate((a) => {
        // @ts-ignore función global de terminar_juego.js
        guardar_resultado(...a);
    }, args);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible();
}

for (const { slug, titulo, mundo } of JUEGOS) {
    test(`marco ${slug}: HUD con su nombre, botón volver, <main> y mundo inicial, sin errores nuevos de JS`, async ({ page }) => {
        /** @type {string[]} */
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        await page.goto(`/juegos/juegos/${slug}/`);

        const hud = page.locator('header#hud');
        await expect(hud).toBeVisible();
        await expect(hud.locator('h1')).toHaveText(titulo);
        await expect(hud.getByRole('link', { name: 'Volver al portal de juegos' })).toHaveAttribute('href', /\/juegos$/);
        await expect(hud.locator('[data-ev-theme-toggle]')).toBeVisible();
        await expect(hud.getByRole('button', { name: /mundo/i })).toBeVisible();

        // Destino de «Saltar al contenido»: existe una sola vez y es el <main>.
        await expect(page.locator('#contenido-principal')).toHaveCount(1);
        expect(await page.locator('#contenido-principal').evaluate((el) => el.tagName)).toBe('MAIN');
        await expect(page.locator('[role="main"]')).toHaveCount(0);

        await expect(page.locator('body')).toHaveAttribute('data-world', mundo);
        await expect(page.locator('#mundo-fondo img.is-on')).toHaveCount(1);
        expect(errores.filter((m) => !ERRORES_HEREDADOS.includes(m))).toEqual([]);
    });

    test(`marco ${slug}: a 375 px el HUD no desborda y sus botones miden al menos 44 px`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 740 });
        await page.goto(`/juegos/juegos/${slug}/`);
        const medidas = await page.evaluate(() => {
            const hud = /** @type {HTMLElement} */ (document.getElementById('hud'));
            const cajas = Array.from(hud.querySelectorAll('a, button')).filter((b) => /** @type {HTMLElement} */ (b).offsetParent !== null)
                .map((b) => b.getBoundingClientRect());
            return {
                hudAncho: hud.scrollWidth - hud.clientWidth,
                maxDerecha: Math.max(...cajas.map((c) => c.right)),
                minAlto: Math.min(...cajas.map((c) => c.height)),
                minAncho: Math.min(...cajas.map((c) => c.width)),
                ventana: window.innerWidth,
            };
        });
        expect(medidas.hudAncho).toBeLessThanOrEqual(0);
        expect(medidas.maxDerecha).toBeLessThanOrEqual(medidas.ventana);
        expect(medidas.minAlto).toBeGreaterThanOrEqual(44);
        expect(medidas.minAncho).toBeGreaterThanOrEqual(44);
    });
}

/**
 * Deja visible el grupo de estadísticas `#hud-stats` de cada juego. Laberinto, puzzle, sopa, ahorcado y arrastra lo muestran
 * al cargar; «completa» y «banderas-color» solo cuando empieza la partida (su hueco nace oculto).
 * @param {import('@playwright/test').Page} page
 * @param {string} slug
 */
async function mostrarEstadisticas(page, slug) {
    await page.goto(`/juegos/juegos/${slug}/`);
    if (slug === 'completa') {
        // ventanas de Bootstrap: se espera a que cada tarjeta esté visible (fundido) antes de pulsarla
        await page.locator('#cmTemaModal .jv-choice').first().click({ timeout: 15000 });
        await page.locator('#cmNivelModal [data-nivel="nivel1"]').click({ timeout: 15000 });
    } else if (['parejas', 'ordena', 'clasifica', 'descubre', 'agua', 'ruta'].includes(slug)) {
        await page.locator('#categorias-container .jv-choice').first().click(); // juegos nuevos: categoría y nivel (ev-partida.js)
        await page.locator('#niveles-container .jv-choice').first().click();
    } else if (slug === 'banderas-color') {
        await page.locator('#myModal .cajon_juego').nth(0).click(); // «Adivina la bandera»
    }
    await expect(page.locator('#hud-stats')).toBeVisible();
}

for (const { slug } of JUEGOS) {
    test(`HUD ${slug}: #hud-stats queda centrado en el visor (±2 px) y sin pisar el título ni los botones a 1366×768`, async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 768 });
        await mostrarEstadisticas(page, slug);
        const m = await page.evaluate(() => {
            const r = (/** @type {string} */ sel) => /** @type {Element} */ (document.querySelector(sel)).getBoundingClientRect();
            const s = r('#hud-stats');
            return { centro: (s.left + s.right) / 2, visor: document.documentElement.clientWidth / 2, izq: s.left, der: s.right, tituloDer: r('.jv-hud__title').right, botonesIzq: r('.jv-hud__tools').left };
        });
        expect(Math.abs(m.centro - m.visor), `centro ${m.centro} vs visor ${m.visor}`).toBeLessThanOrEqual(2);
        expect(m.izq).toBeGreaterThanOrEqual(m.tituloDer);
        expect(m.der).toBeLessThanOrEqual(m.botonesIzq);
    });
}

test('HUD: los siete juegos centran #hud-stats en la MISMA x (diferencia ≤ 2 px)', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    /** @type {number[]} */
    const centros = [];
    for (const { slug } of JUEGOS) {
        await mostrarEstadisticas(page, slug);
        centros.push(await page.locator('#hud-stats').evaluate((el) => { const r = el.getBoundingClientRect(); return (r.left + r.right) / 2; }));
    }
    expect(Math.max(...centros) - Math.min(...centros), centros.join(', ')).toBeLessThanOrEqual(2);
});

test('laberinto: el cronómetro usa el formato mm:ss con ceros (05:00), como los demás juegos', async ({ page }) => {
    await page.goto('/juegos/juegos/laberinto/');
    const reloj = page.locator('#hud-stats #timer_text');
    await expect(reloj).toHaveText(/^\d{2}:\d{2}$/);
    await expect(reloj).toHaveText('05:00');
    // Al arrancar baja y conserva el formato.
    await page.locator('.btn-categoria').first().click();
    await page.locator('.card_nivel').first().click();
    await expect(page.locator('#lab-juego canvas')).toBeVisible();
    await expect(page.locator('#miModal')).toBeHidden();
    await page.locator('#play_pause').click();
    await expect.poll(async () => (await reloj.textContent()) ?? '', { timeout: 6000 }).toMatch(/^04:5\d$/);
});

test('«Saltar al contenido» lleva el foco al <main> también en laberinto y banderas-color (antes no lo tenían)', async ({ page }) => {
    for (const slug of ['laberinto', 'banderas-color']) {
        await page.goto(`/juegos/juegos/${slug}/`);
        const enlace = page.locator('a.saltar-contenido');
        await expect(enlace).toHaveAttribute('href', '#contenido-principal');
        // El destino existe y es enfocable por programa (tabindex=-1).
        const enfocable = await page.evaluate(() => {
            const main = /** @type {HTMLElement} */ (document.getElementById('contenido-principal'));
            main.focus();
            return document.activeElement === main;
        });
        expect(enfocable, slug).toBe(true);
    }
});

test('tema claro/oscuro: el alternador cambia data-theme, se recuerda y el HUD cambia de color', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(COMPLETA);
    const html = page.locator('html');
    const boton = page.locator('#hud [data-ev-theme-toggle]');
    const fondoHud = () => page.locator('#hud').evaluate((el) => getComputedStyle(el).backgroundColor);

    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    const claro = await fondoHud();
    await boton.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await expect(boton).toHaveAttribute('aria-label', 'Cambiar a tema claro');
    expect(await fondoHud()).not.toBe(claro);
    expect(await page.evaluate(() => localStorage.getItem('ev-theme'))).toBe('dark');

    // Persistencia sin parpadeo: tras recargar, data-theme ya está en <html> desde el primer pintado.
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.locator('#hud [data-ev-theme-toggle]').click();
    await expect(html).toHaveAttribute('data-theme', 'light');
});

test('diálogo «Mundo»: cambia data-world, el fondo y el subtítulo; se anuncia y persiste entre visitas y juegos', async ({ page }) => {
    await page.goto(SIN_VENTANA);
    await expect(page.locator('body')).toHaveAttribute('data-world', 'pradera');

    await page.locator('#btn-mundo').click();
    const dialogo = page.locator('#dlg-mundo');
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toHaveAttribute('aria-describedby', 'mundo-desc');
    await expect(dialogo.locator('[data-world]')).toHaveCount(6);
    await expect(dialogo.locator('[data-world="pradera"]')).toHaveAttribute('aria-pressed', 'true');

    await dialogo.getByRole('button', { name: 'Espacio' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-world', 'espacio');
    await expect(dialogo.locator('[data-world="espacio"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(dialogo.locator('[data-world="pradera"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#sr-live')).toHaveText('Mundo Espacio');
    await expect(page.locator('#hud-sub')).toHaveText('Mundo Espacio');
    await expect(page.locator('#mundo-fondo img.is-on')).toHaveAttribute('src', /img\/mundos\/espacio\.svg$/);
    expect(await page.evaluate(() => localStorage.getItem('ev-juego-mundo'))).toBe('espacio');

    // Elegir un mundo cierra el diálogo solo y el foco vuelve al botón «Mundo».
    await expect(dialogo).toBeHidden();
    await expect(page.locator('#btn-mundo')).toBeFocused();

    // Sigue siendo una selección única: pulsar otra vez el activo no lo deja sin mundo (y también cierra).
    await page.locator('#btn-mundo').click();
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Espacio' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-world', 'espacio');
    await expect(dialogo).toBeHidden();

    // Sin elegir, se cierra con la X de arriba a la derecha y el foco vuelve al botón «Mundo» (visible).
    await page.locator('#btn-mundo').click();
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Cerrar' }).click();
    await expect(dialogo).toBeHidden();
    await expect(page.locator('#btn-mundo')).toBeFocused();

    // Persistencia: tras recargar y en OTRO juego (que por defecto sería «aula») se conserva el mundo elegido.
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-world', 'espacio');
    await page.goto('/juegos/juegos/banderas-color/');
    await expect(page.locator('body')).toHaveAttribute('data-world', 'espacio');
});

test('diálogo de pantalla completa: «No, gracias» + «No volver a preguntar» se recuerda y el juego arranca', async ({ page }) => {
    await page.goto('/juegos/juegos/arrastra/');
    const dialogo = page.locator('#dlg-fs');
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toHaveAttribute('aria-describedby', 'fs-desc');
    await expect(dialogo.getByRole('heading', { name: 'Activa el modo pantalla completa' })).toBeVisible();
    await expect(page.locator('#fs-yes')).toBeFocused();
    // Mientras está abierto el juego espera (arrastra abre su selector de categoría solo al responder).
    await expect(page.locator('#categoryModal')).toBeHidden();

    await dialogo.getByLabel('No volver a preguntar').check();
    await dialogo.getByRole('button', { name: 'No, gracias' }).click();
    await expect(dialogo).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('ev-juego-fs-nopreguntar'))).toBe('1');
    await expect(page.locator('#categoryModal')).toBeVisible();

    // Recordado: la siguiente visita ya no pregunta (el diálogo sigue cerrado y el juego arranca).
    await page.reload();
    await expect(page.locator('#categoryModal')).toBeVisible();
    await expect(page.locator('#dlg-fs')).toBeHidden();
});

test('diálogo de pantalla completa: «¡Sí, vamos!» llama a requestFullscreen dentro del clic y el botón del HUD se muestra', async ({ page }) => {
    await page.addInitScript(() => {
        // @ts-ignore contador de llamadas (el modo real no se puede activar en un navegador sin interfaz)
        window.__fs = 0;
        Element.prototype.requestFullscreen = function () { /** @ts-ignore */ window.__fs++; return Promise.resolve(); };
    });
    await page.goto(COMPLETA);
    await expect(page.locator('#dlg-fs')).toBeVisible();
    await expect(page.locator('#btn-fs')).toBeVisible();
    await expect(page.locator('#btn-fs')).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: '¡Sí, vamos!' }).click();
    await expect(page.locator('#dlg-fs')).toBeHidden();
    // @ts-ignore
    expect(await page.evaluate(() => window.__fs)).toBe(1);
});

test.describe('diálogo final «¡Partida terminada!» (API interceptada)', () => {
    test('invitado: valida, guarda (201), muestra el estado y resalta su fila en el Top 5 con aria-current', async ({ page }) => {
        const api = await interceptarApi(page);
        await abrirFinal(page);
        const dialogo = page.locator('#modal_guardar_resultado');

        await expect(dialogo).toHaveAttribute('aria-describedby', 'final_descripcion');
        await expect(dialogo.getByRole('heading', { name: '¡Partida terminada!' })).toBeFocused();
        await expect(dialogo.locator('#final_puntaje')).toHaveText('30');
        await expect(dialogo.locator('#final_tiempo')).toHaveText('1:35');
        await expect(dialogo.locator('#final_nivel')).toHaveText('Principiante');
        await expect(page.locator('#save-state')).toHaveAttribute('role', 'status');
        // Top 5 (tabla del sistema): cinco filas con el puesto, sin ninguna marcada todavía.
        await expect(page.locator('#ranking_container .ranking_item')).toHaveCount(5);
        await expect(page.locator('#ranking_container [aria-current]')).toHaveCount(0);

        await page.locator('.jv-paso--celebra').click();
        // Validación: sin nombre no se envía, el aviso se ve dentro del diálogo y el foco va al campo.
        await page.locator('#btnGuardar').click();
        await expect(page.locator('#aviso_guardar')).toBeVisible();
        await expect(page.locator('#aviso_guardar')).toContainText('Escribe tu nombre');
        await expect(page.locator('#nombre_jugador')).toBeFocused();
        await expect(page.locator('#nombre_jugador')).toHaveAttribute('aria-invalid', 'true');
        expect(api.cuerpos).toHaveLength(0);

        await page.locator('#nombre_jugador').fill('Ana Prueba');
        await expect(page.locator('#nombre_jugador')).not.toHaveAttribute('aria-invalid', 'true');
        await page.locator('#grado_jugador').selectOption('5');
        await page.locator('#btn_ver_avatares').click();
        await page.locator('#avatar_1').click();
        await expect(page.locator('#avatar_1')).toHaveAttribute('aria-checked', 'true');

        const post = page.waitForResponse((r) => r.url().endsWith('/api/v1/resultados'));
        await page.locator('#btnGuardar').click();
        expect((await post).status()).toBe(201);
        await expect(page.locator('#save-state')).toContainText('¡Resultado guardado!');
        await expect(page.locator('#btnGuardar')).toBeDisabled();
        // Misma carga útil de siempre: juego, nivel, categoría, puntaje, tiempo + nombre, grado y avatar de invitado.
        expect(api.cuerpos[0]).toEqual({ juego: 'Completa la oración', nivel: 'Principiante', categoria: 'Mapa Político de Colombia', puntaje: 30, tiempo: 95, nombre: 'Ana Prueba', grado: '5', avatar: '1.png' });

        // Tras el POST se pasa solo al Top 5, que se vuelve a pedir, y la fila propia se resalta.
        const fila = page.locator('#ranking_container tr[aria-current="true"]');
        await expect(fila).toHaveCount(1, { timeout: 5000 });
        await expect(fila).toContainText('Ana Prueba');
        await expect(fila).toContainText('(tu resultado)');
        await expect(fila).toHaveClass(/is-me/);
        await expect(fila.locator('td').nth(2)).toHaveText('30');
        await expect(fila.locator('td').nth(3)).toHaveText('1:35');
    });

    test('error 500: estado con «Reintentar», botón Guardar habilitado y el reintento (201) funciona', async ({ page }) => {
        const api = await interceptarApi(page, { post: 500 });
        await abrirFinal(page);
        await page.locator('.jv-paso--celebra').click();
        await page.locator('#nombre_jugador').fill('Ana Prueba');
        await page.locator('#grado_jugador').selectOption('5');
        await page.locator('#btnGuardar').click();

        await expect(page.locator('#save-state')).toContainText('No pudimos guardar tu resultado.');
        await expect(page.locator('#aviso_guardar')).toBeVisible();
        await expect(page.locator('#aviso_guardar')).toContainText('error en el servidor');
        await expect(page.locator('#btnGuardar')).toBeEnabled();
        await expect(page.locator('#btnGuardar')).not.toContainText('Guardando');

        api.post = 201;
        await page.getByRole('button', { name: 'Reintentar' }).click();
        await expect(page.locator('#save-state')).toContainText('¡Resultado guardado!');
        expect(api.cuerpos).toHaveLength(2);
    });

    test('errores 422 y 429 se muestran con el mensaje del servidor y el campo inválido queda marcado', async ({ page }) => {
        const api = await interceptarApi(page, { post: 422 });
        await abrirFinal(page);
        await page.locator('.jv-paso--celebra').click();
        await page.locator('#nombre_jugador').fill('Ana Prueba');
        await page.locator('#grado_jugador').selectOption('5');
        await page.locator('#btnGuardar').click();
        await expect(page.locator('#aviso_guardar')).toContainText('Datos no válidos');
        await expect(page.locator('#nombre_jugador')).toHaveAttribute('aria-invalid', 'true');
        await expect(page.locator('#btnGuardar')).toBeEnabled();

        api.post = 429;
        await page.locator('#btnGuardar').click();
        await expect(page.locator('#aviso_guardar')).toContainText('Demasiadas solicitudes');
        await expect(page.locator('#btnGuardar')).toBeEnabled();
    });

    test('avatares: radiogroup con flechas, Inicio y Fin; un solo avatar en el orden de tabulación', async ({ page }) => {
        await interceptarApi(page);
        await abrirFinal(page);
        const grupo = page.locator('#div_avatar');
        await expect(grupo).toHaveAttribute('role', 'radiogroup');
        await expect(grupo.locator('[role="radio"]')).toHaveCount(35);
        await expect(grupo.locator('[tabindex="0"]')).toHaveCount(1);

        await page.locator('.jv-paso--celebra').click();
        await page.locator('#btn_ver_avatares').click();
        await page.locator('#avatar_1').focus();
        await page.keyboard.press('ArrowRight');
        await expect(page.locator('#avatar_2')).toBeFocused();
        await expect(page.locator('#avatar_2')).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#avatar_1')).toHaveAttribute('aria-checked', 'false');
        await page.keyboard.press('End');
        await expect(page.locator('#avatar_35')).toHaveAttribute('aria-checked', 'true');
        await page.keyboard.press('ArrowRight'); // da la vuelta
        await expect(page.locator('#avatar_1')).toHaveAttribute('aria-checked', 'true');
    });

    test('las estrellas salen del logro, y sin logro no se muestran', async ({ page }) => {
        await interceptarApi(page);
        for (const [logro, estrellas, elogio] of [[1, 3, '¡Increíble!'], [0.7, 2, '¡Muy bien!'], [0.2, 1, '¡Buen intento!'], [0, 0, '¡No te rindas!']]) {
            await abrirFinal(page, [...PARTIDA, logro]);
            await expect(page.locator('#final_estrellas')).toHaveAttribute('aria-label', `${estrellas} de 3 estrellas`);
            await expect(page.locator('.jv-estrella.is-ganada')).toHaveCount(Number(estrellas));
            await expect(page.locator('#final_elogio')).toHaveText(String(elogio));
        }
        await abrirFinal(page);
        await expect(page.locator('#final_estrellas')).toBeHidden();
    });

    test('recuerda al invitado para la próxima partida y «No soy yo» lo borra', async ({ page }) => {
        const api = await interceptarApi(page);
        await abrirFinal(page);
        await page.locator('.jv-paso--celebra').click();
        await page.locator('#nombre_jugador').fill('Ana Prueba');
        await page.locator('#grado_jugador').selectOption('5');
        await page.locator('#btn_avatar_siguiente').click();
        await page.locator('#btnGuardar').click();
        await expect(page.locator('#ficha_jugador')).toBeVisible();
        expect(api.cuerpos[0].avatar).toBe('2.png');

        await abrirFinal(page);
        await page.locator('.jv-paso--celebra').click();
        await expect(page.locator('#nombre_jugador')).toHaveValue('Ana Prueba');
        await expect(page.locator('#grado_jugador')).toHaveValue('5');
        await expect(page.locator('#avatar_grande')).toHaveAttribute('src', /\/2\.png$/);
        await page.locator('#btn_no_soy_yo').click();
        await expect(page.locator('#nombre_jugador')).toHaveValue('');
        expect(await page.evaluate(() => localStorage.getItem('ev-juego-invitado'))).toBeNull();
    });

    test('con sesión se guarda solo, sin pulsar nada ni pedir datos, y el paso 2 llega solo con el Top 5', async ({ page }) => {
        const api = await interceptarApi(page);
        await page.route('**/api/v1/sesion*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ usuario_objeto: { id: 1, login_usuario: 'ana', nombre_usuario: 'Ana Prueba', grado_usuario: '5', avatar_explora: '4.png' } }) }));
        await page.goto(COMPLETA);
        await page.waitForFunction(() => !!localStorage.getItem('usuario'));
        // @ts-ignore función global de terminar_juego.js
        await page.evaluate((a) => guardar_resultado(...a), PARTIDA);
        await expect.poll(() => api.cuerpos.length).toBe(1);
        await expect(page.locator('#final_elogio')).toBeVisible(); // ya se envió y aún se celebra
        await expect(page.locator('#ranking_titulo')).toBeVisible({ timeout: 8000 });
        await expect(page.locator('#save-state')).toContainText('¡Resultado guardado!');
        await expect(page.locator('#form_guardar_resultado')).toBeHidden();
        await expect(page.locator('#ficha_nombre')).toHaveText('Ana Prueba');
        expect(api.cuerpos).toHaveLength(1);
        // La identidad la pone el servidor: no se envían nombre, grado ni avatar, ni se recuerda como invitado.
        expect(Object.keys(api.cuerpos[0]).sort()).toEqual(['categoria', 'juego', 'nivel', 'puntaje', 'tiempo']);
        expect(await page.evaluate(() => localStorage.getItem('ev-juego-invitado'))).toBeNull();
    });

    for (const visor of [{ width: 1280, height: 720 }, { width: 1024, height: 1366 }]) {
        test(`ningún paso necesita desplazarse a ${visor.width}×${visor.height}`, async ({ page }) => {
            await page.setViewportSize(visor);
            await interceptarApi(page);
            await abrirFinal(page, [...PARTIDA, 1]);
            const sobra = () => page.locator('#cuerpo_guardar_resultado').evaluate((c) => c.scrollHeight - c.clientHeight);
            expect(await sobra()).toBeLessThanOrEqual(0);
            await page.locator('.jv-paso--celebra').click();
            expect(await sobra()).toBeLessThanOrEqual(0);
            await page.locator('#btn_ver_avatares').click();
            expect(await sobra()).toBeLessThanOrEqual(0);
            await page.locator('#avatar_3').click();
            await page.locator('#nombre_jugador').fill('Ana Prueba');
            await page.locator('#grado_jugador').selectOption('5');
            await page.locator('#btnGuardar').click();
            await expect(page.locator('#final_puesto')).toBeVisible();
            expect(await sobra()).toBeLessThanOrEqual(0);
        });
    }

    test('no se puede cerrar: sin «Cerrar», ni con Esc (dos veces) ni con un clic fuera; solo «Jugar de nuevo» o «Volver al portal»', async ({ page }) => {
        await interceptarApi(page);
        await abrirFinal(page);
        const dialogo = page.locator('#modal_guardar_resultado');
        await expect(dialogo.getByRole('button', { name: 'Cerrar' })).toHaveCount(0);
        await expect(page.locator('#btn_cerrar_resultado')).toHaveCount(0);
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        await expect(dialogo).toBeVisible();
        await page.mouse.click(5, 5);   // fuera de la ventana (sobre el fondo oscuro)
        await page.keyboard.press('Escape');
        await expect(dialogo).toBeVisible();
        await expect(page.locator('dialog#modal_guardar_resultado[open]')).toHaveCount(1);
        // Las dos únicas salidas siguen en el pie.
        await expect(dialogo.locator('#btn_volver_portal')).toBeVisible();
        await expect(dialogo.locator('#btn_jugar_de_nuevo')).toBeVisible();
    });

    test('«Volver al portal» enlaza a /juegos y «Jugar de nuevo» recarga la página', async ({ page }) => {
        await interceptarApi(page);
        await abrirFinal(page);
        await page.locator('.jv-paso--celebra').click();
        // (dentro del diálogo: la página de fondo tiene su propio «Volver al portal»)
        await expect(page.locator('#modal_guardar_resultado').getByRole('link', { name: 'Volver al portal', exact: true })).toHaveAttribute('href', '/juegos');
        const titulo = await page.locator('header#hud h1').textContent();
        const recarga = page.waitForEvent('load');
        await page.getByRole('button', { name: 'Jugar de nuevo' }).click();
        await recarga;
        await expect(page.locator('#modal_guardar_resultado')).toHaveCount(0);
        await expect(page.locator('header#hud h1')).toHaveText(titulo ?? '');
    });

    test('Top 5 vacío o con error se explica con texto y a 375 px el diálogo cabe sin desbordar', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 740 });
        const api = await interceptarApi(page, { ranking: [] });
        await abrirFinal(page);
        await expect(page.locator('#ranking_container')).toContainText('Aún no hay resultados');
        const caja = await page.locator('#modal_guardar_resultado').boundingBox();
        expect(caja && caja.x).toBeGreaterThanOrEqual(0);
        expect(caja && caja.x + caja.width).toBeLessThanOrEqual(375);
        const desborde = await page.locator('#modal_guardar_resultado').evaluate((d) => d.scrollWidth - d.clientWidth);
        expect(desborde).toBeLessThanOrEqual(0);
        api.ranking = TOP5;
    });
});
