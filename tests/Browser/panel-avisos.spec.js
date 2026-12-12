// @ts-check
import { test, expect } from '@playwright/test';
import { USUARIO, CLAVE } from './ayudas.js';

/**
 * Fase 8: avisos (toasts) y diálogo de confirmación propios (EvAviso), sin SweetAlert, y páginas de error con piel.
 *
 * SEGURIDAD (la base `explora` local tiene datos reales): NUNCA se confirma un borrado. Todo POST a una ruta de escritura
 * del panel se intercepta y se anota; al final de cada prueba no debe haber ninguno. En «Eliminar» solo se abre el diálogo,
 * se prueba el teclado y se cancela.
 */

/** @param {import('@playwright/test').Page} page */
async function vigilarEscrituras(page) {
    /** @type {string[]} */
    const escrituras = [];
    await page.route((url) => /\/admin\/.*(guardar|eliminar|actualizar)/i.test(url.pathname), async (route) => {
        if (route.request().method() === 'POST') {
            escrituras.push(new URL(route.request().url()).pathname);
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
        }
        return route.continue();
    });
    return escrituras;
}

/** @param {import('@playwright/test').Page} page */
async function entrar(page) {
    await page.goto('/admin/login');
    await page.locator('#usuario').fill(USUARIO);
    await page.locator('#contrasena').fill(CLAVE);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/admin/administracion');
}

test.describe('avisos y confirmaciones', () => {
    /** @type {string[]} */
    let escrituras;

    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        escrituras = await vigilarEscrituras(page);
        await entrar(page);
    });

    test.afterEach(() => {
        expect(escrituras, 'ninguna prueba de avisos debe escribir').toEqual([]);
    });

    test('Eliminar departamento: pide escribir el nombre, Esc cancela y el foco vuelve a la acción', async ({ page }) => {
        await page.goto('/admin/departamentos/gestionar');
        await expect(page.locator('#listado-contador')).toHaveText(/Mostrando/);

        const fila = page.locator('#trRegistros tr').first();
        const nombre = (await fila.locator('td').first().innerText()).trim();
        const eliminar = fila.locator('.ev-accion', { hasText: 'Eliminar' });
        await eliminar.focus();
        await page.keyboard.press('Enter');

        const dialogo = page.getByRole('dialog');
        await expect(dialogo).toBeVisible();
        await expect(dialogo.getByRole('heading')).toContainText(nombre);
        const confirmar = dialogo.getByRole('button', { name: /Sí, eliminar/ });
        await expect(confirmar).toBeDisabled();

        // Un texto distinto no habilita la acción; el nombre exacto (sin importar mayúsculas) sí.
        const campo = dialogo.getByRole('textbox');
        await expect(campo).toBeFocused();
        await campo.fill('otra cosa');
        await expect(confirmar).toBeDisabled();
        await campo.fill(nombre.toUpperCase());
        await expect(confirmar).toBeEnabled();

        // Esc cancela sin borrar nada y el foco regresa al botón que abrió el diálogo.
        await page.keyboard.press('Escape');
        await expect(dialogo).toHaveCount(0);
        await expect(eliminar).toBeFocused();
    });

    test('el diálogo atrapa el foco con Tab y «No, cancelar» lo cierra', async ({ page }) => {
        await page.goto('/admin/regiones/gestionar');
        await expect(page.locator('#listado-contador')).toHaveText(/Mostrando/);

        const eliminar = page.locator('#trRegistros tr').first().locator('.ev-accion', { hasText: 'Eliminar' });
        await eliminar.click();
        const dialogo = page.getByRole('dialog');
        await expect(dialogo).toBeVisible();

        // Varias pulsaciones de Tab (y Mayús+Tab): el foco queda en el diálogo o pasa a la interfaz del navegador (body),
        // pero nunca llega al contenido de la página, que un <dialog> modal deja inerte (menú, cabecera, listado).
        for (let i = 0; i < 8; i++) {
            await page.keyboard.press(i < 6 ? 'Tab' : 'Shift+Tab');
            const enLaPagina = await page.evaluate(() => !!document.activeElement?.closest('aside, header, main, .main-sidebar'));
            expect(enLaPagina).toBe(false);
        }

        await dialogo.getByRole('button', { name: /No, cancelar/ }).click();
        await expect(dialogo).toHaveCount(0);
    });

    test('toast de éxito: no bloquea, se anuncia como estado y se cierra con el botón', async ({ page }) => {
        await page.goto('/admin/administracion');
        await page.evaluate(() => /** @type {any} */ (window).EvAviso.aviso('¡Buen trabajo!', 'Guardado', 'success'));

        const toast = page.locator('.ev-toast--success');
        await expect(toast).toBeVisible();
        await expect(toast).toHaveAttribute('role', 'status');
        // No bloquea: se puede seguir usando la página con el aviso visible.
        await page.getByRole('link', { name: 'Regiones' }).first().click();
        await page.waitForURL('**/regiones/gestionar');

        await page.evaluate(() => /** @type {any} */ (window).EvAviso.aviso('Fallo', 'No se pudo', 'error'));
        const error = page.locator('.ev-toast--error');
        await expect(error).toHaveAttribute('role', 'alert');
        await error.getByRole('button', { name: 'Cerrar aviso' }).click();
        await expect(error).toHaveCount(0);
    });

    test('los textos del diálogo y los avisos se insertan como texto (sin ejecutar HTML)', async ({ page }) => {
        await page.goto('/admin/administracion');
        await page.evaluate(() => {
            /** @type {any} */ (window).__xss = 0;
            const w = /** @type {any} */ (window);
            w.EvAviso.aviso('<img src=x onerror="window.__xss=1">', '<b onmouseover="window.__xss=2">x</b>', 'warning');
            w.EvAviso.confirmar({ titulo: '<img src=x onerror="window.__xss=3">', texto: '<i>hola</i>' });
        });
        await expect(page.getByRole('dialog')).toBeVisible();
        await expect(page.getByRole('dialog')).toContainText('<i>hola</i>');
        await expect(page.locator('.ev-toast img, .ev-dialogo img')).toHaveCount(0);
        expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBe(0);
        await page.keyboard.press('Escape');
    });

    test('evEscapar neutraliza comillas y etiquetas', async ({ page }) => {
        await page.goto('/admin/administracion');
        const salida = await page.evaluate(() => /** @type {any} */ (window).evEscapar(`"><script>alert('x')</script>&`));
        expect(salida).toBe('&quot;&gt;&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;&amp;');
    });

    test('404 con la piel de Explora y enlace a la portada', async ({ page }) => {
        const respuesta = await page.goto('/admin/ruta-que-no-existe');
        expect(respuesta?.status()).toBe(404);
        await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Volver al panel' })).toBeVisible();
        await expect(page.getByRole('link', { name: /Volver a la portada/ })).toBeVisible();
    });
});
