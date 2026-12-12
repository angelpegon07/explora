// @ts-check
import { test, expect } from '@playwright/test';
import { CLAVE } from './ayudas.js';

/**
 * Fase 7: Inicio orientado a tareas, menú lateral por rol, cabecera compacta y accesos con filtro (?q= / ?estado=).
 *
 * Solo lee: ninguna prueba guarda ni elimina. Requisito: en la SQLite temporal de `pedigital`, usuario1 es Administrador y
 * usuario2 es Profesor (ver el comando de preparación en el informe de la fase). Alcance: solo escritorio.
 */

/** @param {import('@playwright/test').Page} page @param {string} usuario */
async function entrarComo(page, usuario) {
    await page.goto('/admin/login');
    await page.locator('#usuario').fill(usuario);
    await page.locator('#contrasena').fill(CLAVE);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/admin/administracion');
}

/** Acceso rápido del Inicio por su título (el nombre accesible del enlace incluye también la descripción). */
const acceso = (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ titulo) =>
    page.locator('.ev-accesos .ev-acceso').filter({ has: page.locator('strong', { hasText: new RegExp(`^${titulo}$`) }) });

const menu = (/** @type {import('@playwright/test').Page} */ page) => page.getByRole('navigation', { name: 'Menú del panel' });

test.describe('Inicio y navegación', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
    });

    test('administrador: resumen, accesos, menú completo y vista pública plegada', async ({ page }) => {
        await entrarComo(page, 'usuario1');

        await expect(page.getByRole('heading', { name: 'Qué necesita atención' })).toBeVisible();
        await expect(page.getByRole('list', { name: 'Resumen del contenido' }).locator('li')).toHaveCount(5);
        for (const nombre of ['Departamentos', 'Regiones', 'Usuarios', 'Ver la portada']) {
            await expect(acceso(page, nombre)).toBeVisible();
        }

        // Menú: Inicio activo, grupos, Usuarios como enlace directo.
        await expect(menu(page).locator('a[aria-current="page"]')).toHaveText('Inicio');
        await expect(menu(page).getByRole('link', { name: 'Usuarios' })).toBeVisible();
        await expect(menu(page).locator('.treeview-menu')).toHaveCount(0);

        // Cabecera: marca compacta sin pastilla ni logo grande.
        await expect(page.locator('.main-header .ev-marca')).toBeVisible();
        await expect(page.locator('.main-header img[src*="logo-admin"]')).toHaveCount(0);

        // Vista pública: plegada, se abre y se cierra con el botón (aria-expanded).
        const boton = page.locator('#botonVistaPublica');
        await expect(page.locator('#vistaPublica')).toBeHidden();
        await expect(boton).toHaveAttribute('aria-expanded', 'false');
        await boton.click();
        await expect(page.locator('#vistaPublica')).toBeVisible();
        await expect(boton).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('#regDepartamentos .card, #regDepartamentos a, #regDepartamentos [onclick]').first()).toBeVisible({ timeout: 30000 });
        await boton.click();
        await expect(page.locator('#vistaPublica')).toBeHidden();
    });

    test('administrador: navegar con clics reales marca la página activa en cada pantalla', async ({ page }) => {
        await entrarComo(page, 'usuario1');

        for (const [nombre, ruta] of [['Departamentos', /departamentos\/gestionar/], ['Regiones', /regiones\/gestionar/], ['Usuarios', /admin\/usuarios/], ['Inicio', /administracion/]]) {
            await menu(page).getByRole('link', { name: nombre }).click();
            await page.waitForURL(ruta);
            await expect(menu(page).locator('a[aria-current="page"]')).toHaveText(nombre);
            await expect(menu(page).locator('li.active')).toHaveCount(1);
        }
    });

    test('los accesos con filtro abren el listado ya buscado o filtrado', async ({ page }) => {
        await entrarComo(page, 'usuario1');

        await page.goto('/admin/departamentos/gestionar?q=Amazonas');
        await expect(page.locator('#busqueda')).toHaveValue('Amazonas');
        await expect(page.locator('#listado-contador')).toHaveText(/Mostrando 1–1 de 1/);

        await page.goto('/admin/departamentos/gestionar?estado=COMPLETO');
        await expect(page.locator('select[data-filtro="estado"]')).toHaveValue('COMPLETO');
        await expect(page.locator('#listado-contador')).toHaveText(/Mostrando 1–10 de \d+/);

        // Un valor de filtro que el selector no ofrece se ignora.
        await page.goto('/admin/departamentos/gestionar?estado=cualquier-cosa');
        await expect(page.locator('select[data-filtro="estado"]')).toHaveValue('');
        await expect(page.locator('#listado-contador')).toHaveText(/Mostrando 1–10 de \d+/);
    });

    test('profesor: vista docente sin Usuarios ni datos de registro, y /admin/usuarios es 403', async ({ page }) => {
        await entrarComo(page, 'usuario2');

        await expect(page.getByRole('heading', { name: 'Tu trabajo con las preguntas' })).toBeVisible();
        await expect(page.getByRole('list', { name: 'Resumen del contenido' }).locator('li')).toHaveCount(3);
        await expect(page.getByText('con registro incompleto')).toHaveCount(0);
        await expect(menu(page).getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
        await expect(acceso(page, 'Usuarios')).toHaveCount(0);
        await expect(menu(page).getByRole('link', { name: 'Departamentos' })).toBeVisible();

        const respuesta = await page.goto('/admin/usuarios');
        expect(respuesta?.status()).toBe(403);
    });

    test('tema oscuro: la marca de la cabecera no lleva pastilla blanca', async ({ page }) => {
        await entrarComo(page, 'usuario1');
        if ((await page.locator('html').getAttribute('data-theme')) !== 'dark') {
            await page.locator('[data-ev-theme-toggle]').click();
        }
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        const fondo = await page.locator('.main-header .ev-marca img').evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(fondo).toBe('rgba(0, 0, 0, 0)');
    });
});
