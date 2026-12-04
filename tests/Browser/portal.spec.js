// @ts-check
import { test, expect } from '@playwright/test';
import { iniciarSesionPorApi } from './ayudas.js';

/**
 * Portal de juegos (`/juegos`, Fase 12; rediseño «Explora vivo» en la Fase Juegos): la barra superior se pinta en el
 * SERVIDOR según la sesión real, y public/js/ev/portal-juegos.js (diálogo de acceso propio, misma API) la mantiene al día. Incluye las redirecciones de las URL antiguas.
 */

// Sin sesión: «Iniciar sesión» visible; «Mi Perfil» y «Salir» ocultos.
test('el portal anónimo muestra iniciar sesión y oculta perfil y salir', async ({ page }) => {
    await page.goto('/juegos');
    await expect(page.locator('#btn-iniciar')).toBeVisible();
    await expect(page.locator('#btn-perfil')).toBeHidden();
    await expect(page.locator('#btn-cerrar')).toBeHidden();
});

// Con sesión: a la inversa, y el enlace del perfil apunta a /perfil.
test('el portal con sesión muestra perfil y salir y oculta iniciar sesión', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await page.goto('/juegos');
    await expect(page.locator('#btn-perfil')).toBeVisible();
    await expect(page.locator('#btn-cerrar')).toBeVisible();
    await expect(page.locator('#btn-iniciar')).toBeHidden();
    await expect(page.locator('#btn-perfil')).toHaveAttribute('href', /\/perfil$/);
    // «Volver al mapa» (pie) y el logo de la barra llevan a la portada del sitio.
    await expect(page.getByRole('link', { name: /volver al mapa/i })).toHaveAttribute('href', /^http:\/\/127\.0\.0\.1:\d+\/?$/);
    await expect(page.getByRole('link', { name: /Explora, ir a la portada/ })).toHaveAttribute('href', /^http:\/\/127\.0\.0\.1:\d+\/?$/);
});

// Sin parpadeo: el HTML que envía el servidor YA trae el estado correcto (atributo `hidden`; no depende del JS ni de localStorage).
test('el HTML inicial del portal ya trae el estado de la sesión', async ({ page }) => {
    /** @param {string} html @param {string} id */
    const oculto = (html, id) => {
        const m = html.match(new RegExp(`<[a-z]+\\b[^>]*\\bid="${id}"[^>]*>`, 'i'));
        expect(m, `no se encontró #${id}`).not.toBeNull();
        return /\shidden(\s|=|>)/.test(/** @type {RegExpMatchArray} */ (m)[0]);
    };

    const anonimo = await (await page.request.get('/juegos')).text();
    expect(oculto(anonimo, 'btn-iniciar')).toBe(false);
    expect(oculto(anonimo, 'btn-perfil')).toBe(true);
    expect(oculto(anonimo, 'btn-cerrar')).toBe(true);
    expect(oculto(anonimo, 'banner-invitado')).toBe(false);

    await iniciarSesionPorApi(page);
    const conSesion = await (await page.request.get('/juegos')).text();
    expect(oculto(conSesion, 'btn-iniciar')).toBe(true);
    expect(oculto(conSesion, 'btn-perfil')).toBe(false);
    expect(oculto(conSesion, 'btn-cerrar')).toBe(false);
    expect(oculto(conSesion, 'banner-invitado')).toBe(true);
});

// El servidor manda: un localStorage «sucio» (usuario guardado pero sin sesión real) no deja visibles perfil y salir.
test('un localStorage obsoleto no muestra el perfil si el servidor no tiene sesión', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('usuario', 'fantasma'));
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#btn-iniciar')).toBeVisible();
    await expect(page.locator('#btn-perfil')).toBeHidden();
    // ExploraApi lo limpió al recibir el 401 de /api/sesion.
    expect(await page.evaluate(() => window.localStorage.getItem('usuario'))).toBeNull();
});

// Si GET /api/sesion NO se puede completar (red caída, 503), no se sabe nada nuevo: la barra conserva lo que pintó el servidor
// (aquí, CON sesión) y no pasa a «Iniciar sesión» aunque localStorage esté vacío. Solo un 401 real cambia el estado.
for (const [nombre, fallo] of /** @type {const} */ ([
    ['la petición se aborta (red)', (/** @type {import('@playwright/test').Route} */ ruta) => ruta.abort('failed')],
    ['responde 503', (/** @type {import('@playwright/test').Route} */ ruta) => ruta.fulfill({ status: 503, contentType: 'application/json', body: '{}' })],
])) {
    test(`el portal con sesión de servidor conserva la barra si GET /api/sesion falla: ${nombre}`, async ({ page }) => {
        await iniciarSesionPorApi(page);
        // Regex y no glob: explora-api.js pide con `cache: false`, que añade `?_=<marca>` a la URL y un glob `**/api/sesion` no casaría.
        await page.route(/\/api\/v1\/sesion(\?.*)?$/, (ruta) => (ruta.request().method() === 'GET' ? fallo(ruta) : ruta.continue()));

        await page.goto('/juegos');
        await page.waitForLoadState('networkidle');
        // localStorage vacío: antes del arreglo, sesionConfirmada pasaba a true y la barra mostraba «Iniciar sesión».
        expect(await page.evaluate(() => window.localStorage.getItem('usuario'))).toBeNull();
        await expect(page.locator('#btn-perfil')).toBeVisible();
        await expect(page.locator('#btn-cerrar')).toBeVisible();
        await expect(page.locator('#btn-iniciar')).toBeHidden();
    });
}

// Iniciar sesión desde el propio portal (diálogo propio, misma API) actualiza la barra y el aviso sin recargar.
test('iniciar sesión desde el portal actualiza la barra', async ({ page }) => {
    await page.goto('/juegos');
    // Se espera a que termine el GET /api/sesion inicial: si su 401 llegara DESPUÉS del inicio de sesión, ExploraApi
    // limpiaría la caché local y la barra volvería a «Iniciar sesión» (carrera irreal para una persona, real para un test).
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#banner-invitado')).toBeVisible();
    await page.locator('#btn-iniciar').click();
    const dialogo = page.locator('#dlg-login');
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toHaveAccessibleName('Iniciar sesión');
    await page.locator('#usuario').fill('usuario1');
    await page.locator('#contrasena').fill('password');
    await page.locator('#btnEnviarLogin').click();
    await expect(page.locator('#btn-perfil')).toBeVisible();
    await expect(page.locator('#btn-cerrar')).toBeVisible();
    await expect(page.locator('#btn-iniciar')).toBeHidden();
    await expect(page.locator('#banner-invitado')).toBeHidden();
    await expect(dialogo).toBeHidden();
    // La sesión es real: el servidor la reconoce y la caché local guarda el login.
    expect((await page.request.get('/api/sesion')).status()).toBe(200);
    expect(await page.evaluate(() => window.localStorage.getItem('usuario'))).toBe('usuario1');
});

// Credenciales erróneas: el mensaje del servidor aparece en el diálogo (role=alert) y no se inicia sesión.
test('un inicio de sesión fallido muestra el error y deja el diálogo abierto', async ({ page }) => {
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');
    await page.locator('#btn-iniciar').click();
    await page.locator('#usuario').fill('usuario1');
    await page.locator('#contrasena').fill('clave-equivocada');
    await page.locator('#btnEnviarLogin').click();
    await expect(page.locator('#login-resumen')).toBeVisible();
    await expect(page.locator('#login-resumen')).not.toHaveText('');
    await expect(page.locator('#dlg-login')).toBeVisible();
    await expect(page.locator('#btn-iniciar')).toBeVisible();
    expect((await page.request.get('/api/sesion')).status()).toBe(401);
});

// Campos vacíos: aviso sin llamar a la API.
test('el diálogo de inicio de sesión pide usuario y contraseña', async ({ page }) => {
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');
    await page.locator('#btn-iniciar').click();
    await page.locator('#btnEnviarLogin').click();
    await expect(page.locator('#login-resumen')).toHaveText(/usuario y contraseña/i);
    await expect(page.locator('#usuario')).toBeFocused();
    // Escape cierra el diálogo y el foco vuelve al botón que lo abrió.
    await page.keyboard.press('Escape');
    await expect(page.locator('#dlg-login')).toBeHidden();
    await expect(page.locator('#btn-iniciar')).toBeFocused();
});

// Cerrar sesión: confirmación accesible (diálogo propio) y DELETE real; la barra y el aviso vuelven al estado de invitado.
test('cerrar sesión pide confirmación, cierra la sesión del servidor y actualiza la barra', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await page.goto('/juegos');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#banner-invitado')).toBeHidden();

    await page.locator('#btn-cerrar').click();
    const confirmacion = page.locator('#dlg-salir');
    await expect(confirmacion).toBeVisible();
    // Cancelar no cierra nada.
    await confirmacion.getByRole('button', { name: /cancelar/i }).click();
    await expect(confirmacion).toBeHidden();
    await expect(page.locator('#btn-perfil')).toBeVisible();

    await page.locator('#btn-cerrar').click();
    await page.locator('#btnConfirmarSalir').click();
    await expect(page.locator('#btn-iniciar')).toBeVisible();
    await expect(page.locator('#btn-perfil')).toBeHidden();
    await expect(page.locator('#btn-cerrar')).toBeHidden();
    await expect(page.locator('#banner-invitado')).toBeVisible();
    expect((await page.request.get('/api/sesion')).status()).toBe(401);
    expect(await page.evaluate(() => window.localStorage.getItem('usuario'))).toBeNull();
});

// Siete tarjetas de juego y el pie con el año (escrito por el servidor).
test('el portal muestra diez tarjetas, sin el modal antiguo, y el año del pie', async ({ page }) => {
    await page.goto('/juegos');
    await expect(page.locator('.ev-card--juego')).toHaveCount(10);
    await expect(page.locator('#myModal')).toHaveCount(0);
    await expect(page.locator('#year')).toHaveText(String(new Date().getFullYear()));
});

// Las URL antiguas redirigen (301): /juegos/index.html (marcadores antiguos; los «volver» de los juegos ya apuntan directo a `/juegos`).
test('/juegos/index.html redirige a /juegos y /juegos/ responde 200', async ({ request, page }) => {
    const r = await request.get('/juegos/index.html?x=1', { maxRedirects: 0 });
    expect(r.status()).toBe(301);
    const destino = new URL(r.headers()['location'], 'http://x');
    expect(destino.pathname).toBe('/juegos');
    expect(destino.search).toBe('?x=1');

    expect((await request.get('/juegos/')).status()).toBe(200);

    // El marcador antiguo `/juegos/index.html` termina en el portal.
    await page.goto('/juegos/juegos/puzzle/');
    await page.goto('/juegos/index.html');
    await expect(page).toHaveURL(/\/juegos$/);
    await expect(page.locator('.ev-card--juego')).toHaveCount(10);
});

// Carpetas sin index no se listan (403 en Apache, 404 en el router de desarrollo).
test('las carpetas sin index no se listan', async ({ request }) => {
    for (const ruta of ['/juegos/js/', '/miPerfil/']) {
        const r = await request.get(ruta);
        expect([403, 404]).toContain(r.status());
    }
});

// El «volver» de las páginas de juego apunta directo a /juegos: llega al portal SIN pasar por el 301 de /juegos/index.html.
test('el botón volver de un juego va directo a /juegos (sin redirección 301)', async ({ page }) => {
    /** @type {string[]} */
    const respuestas = [];
    page.on('response', (r) => { if (r.request().isNavigationRequest()) respuestas.push(`${r.status()} ${new URL(r.url()).pathname}`); });

    await page.goto('/juegos/juegos/puzzle/');
    await page.locator('#btn_salir').evaluate((boton) => /** @type {HTMLElement} */ (boton).click());
    await expect(page).toHaveURL(/\/juegos$/);
    await expect(page.locator('.ev-card--juego')).toHaveCount(10);

    expect(respuestas.filter((r) => r.includes('index.html'))).toEqual([]);
});
