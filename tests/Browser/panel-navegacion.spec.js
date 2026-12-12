// @ts-check
import { test, expect } from '@playwright/test';
import { CLAVE } from './ayudas.js';

/**
 * Red de seguridad del panel (Fase 9): navegación con CLICS REALES, no con `page.goto`.
 *
 * Por qué importa: durante la Fase 3 el panel quedó con TODOS los enlaces muertos (menú, «Cerrar sesión») porque demo.js cancelaba los
 * clics que burbujeaban hasta <html data-theme>. Las pruebas que navegaban por URL no lo vieron. Aquí:
 *  - un guardián registra cualquier clic en un enlace del panel cuyo comportamiento haya sido cancelado (`defaultPrevented`);
 *  - se recorre el menú pulsando, se cambia el tema, se abre y cierra el panel de cuenta, se cierra sesión y se comprueban los roles.
 *
 * Solo lee: no guarda ni elimina nada. Requisito: en la SQLite temporal de `pedigital`, usuario1 = Administrador, usuario2 = Profesor
 * y usuario3 = Estudiante. Alcance: solo escritorio.
 */

/** @param {import('@playwright/test').Page} page @param {string} usuario */
async function entrarComo(page, usuario) {
    await page.goto('/admin/login');
    await page.locator('#usuario').fill(usuario);
    await page.locator('#contrasena').fill(CLAVE);
    await page.getByRole('button', { name: 'Entrar' }).click();
}

/**
 * Instala el guardián en cada página: tras todos los manejadores (fase de burbuja en `document`), anota los clics en enlaces con
 * destino real que alguien canceló. Se lee con {@link clicsBloqueados}.
 *
 * @param {import('@playwright/test').Page} page
 */
async function instalarGuardian(page) {
    await page.addInitScript(() => {
        /** @type {any} */ (window).__clicsBloqueados = [];
        document.addEventListener('click', (e) => {
            const enlace = e.target instanceof Element ? e.target.closest('a[href]') : null;
            if (!enlace || !e.defaultPrevented) return;
            const href = enlace.getAttribute('href') || '';
            // Los enlaces «#» (interruptores) y javascript: se cancelan a propósito; los que navegan, no.
            if (href === '#' || href.startsWith('#') || href.startsWith('javascript:')) return;
            if (enlace.getAttribute('data-bs-toggle') || enlace.getAttribute('data-toggle')) return;
            /** @type {any} */ (window).__clicsBloqueados.push(href);
        });
    });
}

/** @param {import('@playwright/test').Page} page */
const clicsBloqueados = (page) => page.evaluate(() => /** @type {any} */ (window).__clicsBloqueados ?? []);

const menu = (/** @type {import('@playwright/test').Page} */ page) => page.getByRole('navigation', { name: 'Menú del panel' });

test.describe('panel: navegación con clics reales', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        // Simula a quien ya usó el panel: con un tema guardado, ui.js pone `data-theme` en <html> desde el primer pintado, que es
        // justo la condición con la que demo.js bloqueaba todos los enlaces. Sin esto el fallo no se reproduce en un navegador limpio.
        await page.addInitScript(() => {
            try {
                if (!localStorage.getItem('ev-theme')) localStorage.setItem('ev-theme', 'light');
            } catch (e) { /* sin almacenamiento */ }
        });
        await instalarGuardian(page);
    });

    test('el administrador recorre el menú pulsando y ningún enlace queda bloqueado', async ({ page }) => {
        await entrarComo(page, 'usuario1');
        await page.waitForURL('**/admin/administracion');

        for (const [nombre, ruta] of [
            ['Departamentos', /departamentos\/gestionar/],
            ['Regiones', /regiones\/gestionar/],
            ['Usuarios', /admin\/usuarios/],
            ['Inicio', /administracion/],
        ]) {
            await menu(page).getByRole('link', { name: nombre }).click();
            await page.waitForURL(ruta);
            await expect(page.locator('main, [role="main"]').first()).toBeVisible();
            expect(await clicsBloqueados(page), `un clic en «${nombre}» fue cancelado`).toEqual([]);
        }

        // Los enlaces del Inicio y la marca de la cabecera también navegan.
        await page.locator('.ev-acceso', { hasText: 'Regiones' }).click();
        await page.waitForURL(/regiones\/gestionar/);
        await page.locator('.main-header .ev-marca').click();
        await page.waitForURL(/administracion/);
        expect(await clicsBloqueados(page)).toEqual([]);
    });

    test('el icono de inicio de las migas lleva al Inicio', async ({ page }) => {
        await entrarComo(page, 'usuario1');
        await page.waitForURL('**/admin/administracion');
        await page.goto('/admin/regiones/gestionar');

        // El icono de la casa de las migas lleva al Inicio (antes era un «#» que no iba a ningún sitio).
        await page.locator('.content-header .breadcrumb').getByRole('link', { name: 'Inicio' }).click();
        await page.waitForURL('**/admin/administracion');
        expect(await clicsBloqueados(page)).toEqual([]);
    });

    test('el botón del menú lateral lo pliega y lo despliega', async ({ page }) => {
        await entrarComo(page, 'usuario1');
        await page.waitForURL('**/admin/administracion');

        const cuerpo = page.locator('body');
        const antes = await cuerpo.evaluate((b) => b.classList.contains('sidebar-collapse'));
        await page.getByRole('button', { name: 'Mostrar u ocultar el menú lateral' }).click();
        await expect.poll(() => cuerpo.evaluate((b) => b.classList.contains('sidebar-collapse'))).toBe(!antes);
        await page.getByRole('button', { name: 'Mostrar u ocultar el menú lateral' }).click();
        await expect.poll(() => cuerpo.evaluate((b) => b.classList.contains('sidebar-collapse'))).toBe(antes);
    });

    test('el interruptor de tema cambia y se conserva al recargar', async ({ page }) => {
        await entrarComo(page, 'usuario1');
        await page.waitForURL('**/admin/administracion');

        const html = page.locator('html');
        const inicial = await html.getAttribute('data-theme');
        const interruptor = page.locator('[data-ev-theme-toggle]');
        await interruptor.click();
        const nuevo = await html.getAttribute('data-theme');
        expect(nuevo).not.toBe(inicial);
        await expect(interruptor).toHaveAttribute('aria-pressed', nuevo === 'dark' ? 'true' : 'false');

        await page.reload();
        await expect(html).toHaveAttribute('data-theme', /** @type {string} */ (nuevo));

        // Deja el tema como estaba.
        await page.locator('[data-ev-theme-toggle]').click();
        await expect(html).toHaveAttribute('data-theme', inicial ?? 'light');
    });

    test('el panel de cuenta se abre, se cierra con Esc y «Cerrar sesión» sale de verdad', async ({ page }) => {
        await entrarComo(page, 'usuario1');
        await page.waitForURL('**/admin/administracion');

        await page.getByRole('link', { name: 'Cuenta de usuario' }).click();
        const panel = page.locator('#quick_user_toggle');
        await expect(panel).toBeVisible();
        // Bootstrap da el foco al modal al terminar la animación; Esc solo cierra desde ahí.
        await expect(panel).toHaveClass(/show/);
        await expect(panel).toBeFocused();
        await expect(panel.getByRole('link', { name: 'Cerrar sesión' })).toBeVisible();

        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(panel).not.toHaveClass(/show/);

        await page.getByRole('link', { name: 'Cuenta de usuario' }).click();
        await expect(panel).toHaveClass(/show/);
        await expect(panel).toBeFocused();
        await panel.getByRole('link', { name: 'Cerrar sesión' }).click();
        await page.waitForURL('**/admin/login');
        expect(await clicsBloqueados(page)).toEqual([]);

        // Sin sesión: el panel redirige al acceso.
        await page.goto('/admin/administracion');
        await page.waitForURL('**/admin/login');
    });

    test('el estudiante no entra al panel', async ({ page }) => {
        await entrarComo(page, 'usuario3');
        await expect(page).toHaveURL(/\/admin\/login/);
        await expect(page.locator('#contrasena')).toBeVisible();
        const respuesta = await page.goto('/admin/administracion');
        await expect(page).toHaveURL(/\/admin\/login/);
        expect(respuesta?.status()).toBeLessThan(400);
    });

    test('el profesor navega por su menú reducido con clics reales', async ({ page }) => {
        await entrarComo(page, 'usuario2');
        await page.waitForURL('**/admin/administracion');

        await expect(menu(page).getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
        for (const [nombre, ruta] of [['Departamentos', /departamentos\/gestionar/], ['Regiones', /regiones\/gestionar/], ['Inicio', /administracion/]]) {
            await menu(page).getByRole('link', { name: nombre }).click();
            await page.waitForURL(ruta);
        }
        expect(await clicsBloqueados(page)).toEqual([]);

        const respuesta = await page.goto('/admin/usuarios');
        expect(respuesta?.status()).toBe(403);
        await expect(page.getByRole('link', { name: 'Volver al panel' })).toBeVisible();
        await page.getByRole('link', { name: 'Volver al panel' }).click();
        await page.waitForURL('**/admin/administracion');
    });
});
