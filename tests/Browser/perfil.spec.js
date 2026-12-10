// @ts-check
import { test, expect } from '@playwright/test';
import { iniciarSesionPorApi, vigilarDialogosNativos } from './ayudas.js';

/**
 * Página «Mi perfil» (rediseño Explora vivo) conectada a la API.
 * El avatar de usuario1 se restaura al final (globalTeardown -> fixtures.php limpiar).
 * El historial se simula con page.route() para tener datos deterministas (la API real se prueba en otros specs).
 */

/** Partidas de ejemplo en el formato de GET /api/v1/historial. */
const PARTIDAS = [
    { nombre_juego: 'Completa la oración', categoria: 'Fauna', nivel: 'Principiante', puntaje: 860, tiempo: 95, fecha: '2026-11-27 14:05:09' },
    { nombre_juego: 'Sopa de letras', categoria: 'Gastronomía', nivel: 'Experto', puntaje: 940, tiempo: 168, fecha: '2026-11-26 09:30:00' },
    { nombre_juego: 'Completa la oración', categoria: 'Flora', nivel: 'Experto', puntaje: 905, tiempo: 85, fecha: '2026-11-18 00:15:00' },
    { nombre_juego: 'Sopa de letras', categoria: 'Fauna', nivel: 'Principiante', puntaje: 700, tiempo: 150, fecha: '2026-11-10 18:45:30' },
];

/**
 * Sirve un historial fijo (o un error) en lugar de la API.
 * @param {import('@playwright/test').Page} page
 * @param {any} cuerpo Filas a devolver.
 * @param {number} [estado] Código HTTP.
 */
async function simularHistorial(page, cuerpo, estado = 200) {
    await page.route('**/api/v1/historial*', (ruta) => ruta.fulfill({ status: estado, contentType: 'application/json', body: JSON.stringify(cuerpo) }));
}

/**
 * Abre el diálogo de avatar y elige el 7 con el teclado (foco en el radio + flechas hasta llegar).
 * @param {import('@playwright/test').Page} page
 */
async function elegirAvatar7(page) {
    await page.getByRole('button', { name: /cambiar avatar/i }).click();
    await expect(page.locator('#dlg-avatar')).toBeVisible();
    const radio = page.locator('#av-grid input[value="7"]');
    await radio.focus();
    await page.keyboard.press('Space');
    await expect(radio).toBeChecked();
    await expect(page.locator('#av-preview-name')).toHaveText('Avatar 7');
}

test('con sesión muestra el nombre del usuario', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await page.goto('/perfil');
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
    await expect(page.locator('#pf-user')).toHaveText('usuario1');
});

test('cambiar avatar con teclado hace PATCH 200 y persiste al recargar', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, []);
    await page.goto('/perfil');
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
    await elegirAvatar7(page);

    const patch = page.waitForResponse((r) => r.url().endsWith('/api/v1/perfil/avatar') && r.request().method() === 'PATCH');
    await page.locator('#av-save').click();
    expect((await patch).status()).toBe(200);

    // El diálogo se cierra y el avatar de la cabecera y de la barra cambian al instante.
    await expect(page.locator('#dlg-avatar')).toBeHidden();
    await expect(page.locator('#pf-avatar')).toHaveAttribute('src', /7\.png/);
    await expect(page.locator('#btn-perfil .js-avatar')).toHaveAttribute('src', /7\.png/);

    await page.reload();
    await expect(page.locator('#pf-avatar')).toHaveAttribute('src', /7\.png/);
});

test('cancelar el diálogo no cambia el avatar', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, []);
    await page.goto('/perfil');
    const antes = await page.locator('#pf-avatar').getAttribute('src');
    await elegirAvatar7(page);
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#dlg-avatar')).toBeHidden();
    await expect(page.locator('#pf-avatar')).toHaveAttribute('src', antes ?? '');
});

test('sin sesión muestra el estado de invitado y no llama a /api/historial', async ({ page }) => {
    /** @type {string[]} */
    const historial = [];
    page.on('request', (r) => { if (r.url().includes('/historial')) historial.push(r.url()); });
    await page.goto('/perfil');
    await expect(page.getByRole('heading', { name: 'Tu perfil te espera' })).toBeVisible();
    await expect(page.getByRole('link', { name: /volver a la portada/i })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(historial).toEqual([]);
});

test('el invitado inicia sesión desde el diálogo y ve su perfil', async ({ page }) => {
    await simularHistorial(page, PARTIDAS);
    await page.goto('/perfil');
    await page.getByRole('button', { name: 'Iniciar sesión' }).last().click();
    await page.locator('#usuario').fill('usuario1');
    await page.locator('#contrasena').fill('password');
    await page.locator('#btnEnviarLogin').click();
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
});

test('un login incorrecto muestra el error en el diálogo y no recarga', async ({ page }) => {
    await page.goto('/perfil');
    await page.getByRole('button', { name: 'Iniciar sesión' }).last().click();
    await page.locator('#usuario').fill('usuario1');
    await page.locator('#contrasena').fill('incorrecta');
    await page.locator('#btnEnviarLogin').click();
    await expect(page.locator('#login-resumen')).toBeVisible();
    await expect(page.locator('#dlg-login')).toBeVisible();
});

test('sin cookie XSRF al guardar avatar se avisa de sesión caducada', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, []);
    await page.goto('/perfil');
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
    // Cada respuesta de la API vuelve a emitir la cookie XSRF-TOKEN: se espera a que termine la red antes de borrarla.
    await page.waitForLoadState('networkidle');
    await elegirAvatar7(page);
    await page.context().clearCookies({ name: 'XSRF-TOKEN' });
    await page.locator('#av-save').click();
    await expect(page.locator('.ev-toast').first()).toContainText(/sesión/i);
});

test('el HTML del perfil ya trae los datos del usuario pintados por el servidor', async ({ page }) => {
    await iniciarSesionPorApi(page);
    const html = await (await page.request.get('/perfil')).text();
    expect(html).toContain('>Usuario 1</h1>');
    expect(html).toContain('>usuario1</span>');
    expect(html).toMatch(/<option value="6" selected>Grado 6<\/option>/);
    // La lista de avatares la genera Blade con config('explora.avatares_max') (35 por defecto).
    expect((html.match(/name="avatar" value="\d+"/g) || []).length).toBe(35);
});

test('con sesión el grado es de solo lectura y no hay botón «Guardar cambios»', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, []);
    await page.goto('/perfil');
    await expect(page.locator('#pf-grade')).toBeDisabled();
    await expect(page.locator('#pf-grade')).toHaveValue('6');
    await expect(page.getByText('Guardar cambios')).toHaveCount(0);
    await expect(page.locator('#vista-invitado')).toHaveCount(0);
});

test('las estadísticas se calculan del historial', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, PARTIDAS);
    await page.goto('/perfil');
    await expect(page.locator('#st-partidas')).toHaveText('4');
    await expect(page.locator('#st-mejor')).toHaveText('940');
    await expect(page.locator('#st-tiempo')).toHaveText('2:05');   // (95+168+85+150)/4 = 124.5 s -> 2:05
    await expect(page.locator('#st-fav')).toHaveText('Completa la oración');
    await expect(page.locator('#st-favlbl')).toContainText('2 partidas');
});

test('el historial se filtra por juego, se ordena por columna y anuncia el cambio', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, PARTIDAS);
    await page.goto('/perfil');
    const filas = page.locator('#hist-body tr');
    await expect(filas).toHaveCount(4);
    // Orden inicial: fecha, más reciente primero.
    await expect(filas.first().locator('td[data-k="game"]')).toHaveText('Completa la oración');
    await expect(filas.first().locator('td[data-k="hora"]')).toHaveText('2:05 PM');
    await expect(filas.nth(2).locator('td[data-k="hora"]')).toHaveText('12:15 AM');

    await page.getByRole('button', { name: /^Sopa de letras/ }).click();
    await expect(filas).toHaveCount(2);
    await expect(page.locator('#hist-count')).toContainText('2 partidas');
    await expect(page.locator('#hist-status')).toContainText('Sopa de letras');

    // Puntaje: primero «mayor primero»; un segundo clic lo invierte.
    await page.locator('button.pf-th[data-sort="score"]').click();
    await expect(page.locator('th[data-key="score"]')).toHaveAttribute('aria-sort', 'descending');
    await expect(filas.first().locator('td[data-k="score"]')).toHaveText('940');
    await page.locator('button.pf-th[data-sort="score"]').click();
    await expect(page.locator('th[data-key="score"]')).toHaveAttribute('aria-sort', 'ascending');
    await expect(filas.first().locator('td[data-k="score"]')).toHaveText('700');
    await expect(page.locator('th[data-key="date"]')).toHaveAttribute('aria-sort', 'none');

    await page.getByRole('button', { name: /^Todos/ }).click();
    await expect(filas).toHaveCount(4);
});

test('los nombres de juego guardados de forma distinta se unifican con el catálogo', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, [
        { nombre_juego: 'laberinto', categoria: 'Mapa Político de Colombia', nivel: 'Principiante', puntaje: 5, tiempo: 60, fecha: '2026-11-05 10:00:00' },
        { nombre_juego: 'Navega y aprende', categoria: 'Etnias de Colombia', nivel: 'Experto', puntaje: 6, tiempo: 61, fecha: '2026-11-04 10:00:00' },
        { nombre_juego: 'Ahorcado', categoria: 'Mapa Climático de Colombia', nivel: 'Principiante', puntaje: 7, tiempo: 62, fecha: '2026-11-03 10:00:00' },
        { nombre_juego: 'Pinta la bandera', categoria: 'Categoría Única', nivel: 'Normal', puntaje: 8, tiempo: 63, fecha: '2026-11-02 10:00:00' },
        { nombre_juego: 'Adivina la bandera', categoria: 'Categoría Única', nivel: 'Normal', puntaje: 9, tiempo: 64, fecha: '2026-11-01 10:00:00' },
    ]);
    await page.goto('/perfil');
    await expect(page.locator('#hist-body tr')).toHaveCount(5);
    // Un solo chip por juego: «laberinto» y «Navega y aprende» son lo mismo; las dos banderas también.
    await expect(page.locator('#hist-chips .ev-chip')).toHaveText([/^Todos\s*5$/, /^Adivina la palabra\s*1$/, /^Conoce las banderas\s*2$/, /^Navega y aprende\s*2$/]);
    await expect(page.locator('#st-fav')).toHaveText('Conoce las banderas');
    const juegos = await page.locator('#hist-body td[data-k="game"]').allTextContents();
    expect(juegos).toEqual(['Navega y aprende', 'Navega y aprende', 'Adivina la palabra', 'Conoce las banderas', 'Conoce las banderas']);
    // Colores de categoría: las reales se asocian a una del producto; las que no encajan quedan neutras.
    await expect(page.locator('#hist-body tr').nth(0).locator('.ev-badge[data-cat]').first()).toHaveAttribute('data-cat', '1');
    await expect(page.locator('#hist-body tr').nth(1).locator('.ev-badge[data-cat]').first()).toHaveAttribute('data-cat', '2');
    await expect(page.locator('#hist-body tr').nth(2).locator('td[data-k="cat"] .ev-badge')).not.toHaveAttribute('data-cat', /.+/);
});

test('el historial largo se pagina de 20 en 20 con «Ver más»', async ({ page }) => {
    await iniciarSesionPorApi(page);
    const filas = Array.from({ length: 45 }, (_, i) => ({
        nombre_juego: 'Sopa de letras', categoria: 'Fauna', nivel: 'Principiante', puntaje: 100 + i, tiempo: 60, fecha: '2026-11-' + String(28 - (i % 28)).padStart(2, '0') + ' 10:00:00',
    }));
    await simularHistorial(page, filas);
    await page.goto('/perfil');
    const cuerpo = page.locator('#hist-body tr');
    const mas = page.locator('#hist-more');
    await expect(cuerpo).toHaveCount(20);
    await expect(mas).toHaveText('Ver más (25 partidas más)');
    await expect(page.locator('#hist-count')).toContainText('20 de 45 partidas');
    await expect(page.locator('#st-partidas')).toHaveText('45');   // las estadísticas usan TODAS las partidas
    await mas.click();
    await expect(cuerpo).toHaveCount(40);
    await expect(mas).toHaveText('Ver más (5 partidas más)');
    await mas.click();
    await expect(cuerpo).toHaveCount(45);
    await expect(mas).toBeHidden();
    await expect(page.locator('#hist-wrap')).toBeFocused();
    // Cambiar el orden vuelve a la primera página.
    await page.locator('button.pf-th[data-sort="score"]').click();
    await expect(cuerpo).toHaveCount(20);
    await expect(mas).toBeVisible();
});

test('sin partidas muestra el estado vacío y estadísticas en cero', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, []);
    await page.goto('/perfil');
    await expect(page.locator('#hist-empty')).toBeVisible();
    await expect(page.locator('#hist-wrap')).toBeHidden();
    await expect(page.locator('#st-partidas')).toHaveText('0');
    await expect(page.locator('#st-tiempo')).toHaveText('0:00');
    await expect(page.locator('#st-fav')).toHaveText('—');
});

test('un error al cargar el historial se muestra sin romper la página', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, { message: 'Fallo del servidor' }, 500);
    await page.goto('/perfil');
    await expect(page.locator('#hist-empty-title')).toHaveText('No se pudo cargar el historial');
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
});

test('una sesión caducada al pedir el historial avisa y se recarga una sola vez', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, { message: 'No autenticado' }, 401);
    await page.goto('/perfil');
    await expect(page.locator('.ev-toast').first()).toContainText(/sesión/i);
    // El servidor sigue viendo la sesión (solo la API está simulada): tras la recarga NO debe entrar en bucle.
    await page.waitForNavigation({ timeout: 6000 });
    await expect(page.locator('.ev-toast').first()).toContainText(/sesión/i);
    await page.waitForTimeout(3500);
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
});

test('los nombres de juego con HTML se pintan como texto', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    await iniciarSesionPorApi(page);
    await simularHistorial(page, [
        { nombre_juego: '<img src=x onerror=alert(1)>', categoria: '<b>cat</b>', nivel: '<i>n</i>', puntaje: 5, tiempo: 1, fecha: 'sin fecha' },
    ]);
    await page.goto('/perfil');
    await expect(page.locator('#hist-body td[data-k="game"]')).toHaveText('<img src=x onerror=alert(1)>');
    await expect(page.locator('#hist-body img, #hist-body b, #hist-body i')).toHaveCount(0);
    await expect(page.locator('#hist-body td[data-k="hora"]')).toHaveText('');
    expect(dialogos).toEqual([]);
});

test('cerrar sesión desde el perfil limpia la sesión del servidor y la caché local', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, []);
    await page.goto('/perfil');
    await expect(page.locator('#pf-name')).toHaveText('Usuario 1');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.locator('#dlg-salir')).toBeVisible();
    await page.locator('#salir-ok').click();
    await page.waitForURL((url) => url.pathname === '/explora');
    expect(await page.evaluate(() => window.localStorage.getItem('usuario'))).toBeNull();

    await page.goto('/perfil');
    await expect(page.getByRole('heading', { name: 'Tu perfil te espera' })).toBeVisible();
});

test('no hay desbordamiento horizontal en móvil ni en escritorio', async ({ page }) => {
    await iniciarSesionPorApi(page);
    await simularHistorial(page, PARTIDAS);
    for (const [ancho, alto] of [[375, 812], [1366, 768]]) {
        await page.setViewportSize({ width: ancho, height: alto });
        await page.goto('/perfil');
        await expect(page.locator('#hist-body tr')).toHaveCount(4);
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(sobra).toBeLessThanOrEqual(0);
    }
});

test('/miPerfil.html redirige a /perfil', async ({ request }) => {
    const r = await request.get('/miPerfil.html', { maxRedirects: 0 });
    expect(r.status()).toBe(301);
    expect(new URL(r.headers()['location'], 'http://x').pathname).toBe('/perfil');
});

test('el perfil se envía con Cache-Control private, no-store', async ({ request }) => {
    const r = await request.get('/perfil');
    expect(r.headers()['cache-control']).toMatch(/no-store/);
    expect(r.headers()['cache-control']).toMatch(/private/);
});
