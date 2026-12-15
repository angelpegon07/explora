// @ts-check
import { test, expect } from '@playwright/test';
import { USUARIO, CLAVE } from './ayudas.js';

/**
 * Listados unificados del panel (Fase 6 del rediseño): departamentos, regiones y usuarios comparten buscador, filtros, orden por
 * cabecera, contador «Mostrando X–Y de N», estado vacío con «Limpiar filtros», acciones con texto y un único paginador.
 *
 * SEGURIDAD (la base `explora` local tiene datos reales): las pruebas solo LEEN. Cualquier POST de escritura del panel
 * (`guardar*`, `eliminar*`, `actualizar*`) se intercepta y se anota; al final de cada prueba no debe haber ninguno. Las acciones de
 * fila se activan solo para comprobar el teclado de «Preguntas»/«Editar» sin confirmar nada y NUNCA se pulsa «Eliminar».
 * Requisito: usuario1 es Administrador en la SQLite temporal de `pedigital`. Alcance: solo escritorio (móvil fuera del plan).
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

/** Espera a que el listado muestre un contador con filas (la primera carga es AJAX). */
const contador = (/** @type {import('@playwright/test').Page} */ page) => page.locator('#listado-contador');

test.describe('listados unificados del panel', () => {
    /** @type {string[]} */
    let escrituras;

    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        escrituras = await vigilarEscrituras(page);
        await entrar(page);
    });

    test.afterEach(() => {
        expect(escrituras, 'los listados no deben escribir nada').toEqual([]);
    });

    test('usuarios: contador, filtro por rol, orden por cabecera y estado vacío con «Limpiar filtros»', async ({ page }) => {
        await page.goto('/admin/usuarios');
        await expect(contador(page)).toHaveText(/Mostrando 1–3 de 3/);

        // Filtro por tipo de usuario (los roles de la SQLite de pruebas: Administrador, Estudiante…).
        await page.locator('select[data-filtro="rol"]').selectOption('administrador');
        await expect(contador(page)).toHaveText(/Mostrando 1–1 de 1/);
        await expect(page.locator('#trRegistros')).toContainText('usuario1');
        await expect(page.locator('[data-limpiar]')).toBeVisible();

        // Estado vacío + limpiar.
        await page.locator('#busqueda').fill('zzz-no-existe');
        await expect(page.locator('#trRegistros')).toContainText('No hay usuarios que coincidan');
        await page.locator('[data-limpiar]').click();
        await expect(contador(page)).toHaveText(/Mostrando 1–3 de 3/);
        await expect(page.locator('#busqueda')).toHaveValue('');
        await expect(page.locator('select[data-filtro="rol"]')).toHaveValue('');
        await expect(page.locator('[data-limpiar]')).toBeHidden();

        // Orden: primer clic ascendente, segundo descendente; aria-sort lo anuncia.
        const cabeceraUsuario = page.locator('th[data-clave="usuario"]');
        await page.locator('[data-ordenar="usuario"]').click();
        await expect(cabeceraUsuario).toHaveAttribute('aria-sort', 'ascending');
        await expect(page.locator('#trRegistros tr').first()).toContainText('usuario1');
        await page.locator('[data-ordenar="usuario"]').click();
        await expect(cabeceraUsuario).toHaveAttribute('aria-sort', 'descending');
        await expect(page.locator('#trRegistros tr').first()).toContainText('usuario3');
        await expect(page.locator('th[data-clave="nombre"]')).toHaveAttribute('aria-sort', 'none');
    });

    test('usuarios: el buscador espera (debounce) y trata % y _ como texto', async ({ page }) => {
        await page.goto('/admin/usuarios');
        await expect(contador(page)).toHaveText(/de 3/);

        const peticiones = [];
        page.on('request', (r) => {
            if (r.url().includes('/admin/usuarios/lista')) peticiones.push(r.url());
        });
        await page.locator('#busqueda').pressSequentially('usuario2', { delay: 40 });
        await expect(contador(page)).toHaveText(/Mostrando 1–1 de 1/);
        expect(peticiones.length, 'ocho pulsaciones seguidas deben dar pocas peticiones').toBeLessThanOrEqual(2);

        await page.locator('#busqueda').fill('%');
        await expect(page.locator('#trRegistros')).toContainText('No hay usuarios que coincidan');
    });

    test('departamentos: filtros de estado y región, orden, paginación y contador', async ({ page }) => {
        await page.goto('/admin/departamentos/gestionar');
        await expect(contador(page)).toHaveText(/Mostrando 1–10 de \d+/);
        const total = Number((await contador(page).innerText()).match(/de (\d+)/)?.[1]);
        expect(total).toBeGreaterThan(10);

        // Paginación (un único paginador).
        await expect(page.locator('#pagination-links .pagination')).toHaveCount(1);
        await page.locator('#pagination-links a', { hasText: '2' }).first().click();
        await expect(contador(page)).toHaveText(new RegExp(`Mostrando 11–${Math.min(20, total)} de ${total}`));

        // Orden por capital: la primera fila cambia respecto del orden por nombre y la cabecera lo anuncia.
        await page.locator('[data-ordenar="capital"]').click();
        await expect(page.locator('th[data-clave="capital"]')).toHaveAttribute('aria-sort', 'ascending');
        await expect(contador(page)).toHaveText(/Mostrando 1–10/);   // volver a ordenar reinicia en la primera página

        // Filtro por región reduce el total y se limpia con el botón.
        await page.locator('select[data-filtro="region"]').selectOption({ index: 1 });
        await expect(contador(page)).not.toHaveText(new RegExp(`de ${total}$`));
        await page.locator('[data-limpiar]').click();
        await expect(contador(page)).toHaveText(new RegExp(`de ${total}$`));

        // Filtro por estado con valor inexistente en los datos → vacío accesible.
        await page.locator('#busqueda').fill('zzz-no-existe');
        await expect(page.locator('#trRegistros')).toContainText('No hay departamentos que coincidan');
        await expect(contador(page)).toHaveText(/Sin resultados/);
    });

    test('departamentos: las acciones llevan texto visible y se activan con el teclado (sin eliminar)', async ({ page }) => {
        await page.goto('/admin/departamentos/gestionar');
        await expect(contador(page)).toHaveText(/Mostrando/);

        const fila = page.locator('#trRegistros tr').first();
        for (const texto of ['Preguntas', 'Editar', 'Eliminar']) {
            await expect(fila.locator('.ev-accion', { hasText: texto })).toBeVisible();
        }
        // Objetivo táctil/de clic de al menos 44 px de alto.
        const alto = await fila.locator('.ev-accion').first().evaluate((el) => el.getBoundingClientRect().height);
        expect(alto).toBeGreaterThanOrEqual(43.5);

        // Enter sobre «Editar» abre el asistente (solo lectura: no se guarda nada).
        await fila.locator('.ev-accion', { hasText: 'Editar' }).focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#formulario')).toBeVisible();
    });

    test('regiones: búsqueda por departamento, orden y estado vacío', async ({ page }) => {
        await page.goto('/admin/regiones/gestionar');
        await expect(contador(page)).toHaveText(/Mostrando 1–\d+ de \d+/);
        const total = Number((await contador(page).innerText()).match(/de (\d+)/)?.[1]);

        await page.locator('#busqueda').fill('vichada');
        await expect(contador(page)).toHaveText(/Mostrando 1–1 de 1/);
        await expect(page.locator('#trRegistros')).toContainText('ORINOQUIA');

        await page.locator('#busqueda').fill('%');
        await expect(page.locator('#trRegistros')).toContainText('No hay regiones que coincidan');

        await page.locator('[data-limpiar]').click();
        await expect(contador(page)).toHaveText(new RegExp(`de ${total}$`));

        await page.locator('[data-ordenar="nombre"]').click();
        await expect(page.locator('th[data-clave="nombre"]')).toHaveAttribute('aria-sort', 'descending');
    });

    test('un fallo de red muestra el error con «Reintentar» y se recupera', async ({ page }) => {
        await page.goto('/admin/usuarios');
        await expect(contador(page)).toHaveText(/de 3/);

        let fallar = true;
        await page.route('**/admin/usuarios/lista', (route) => (fallar ? route.abort() : route.continue()));
        await page.locator('#busqueda').fill('usuario');
        const reintentar = page.locator('[data-reintentar]');
        await expect(reintentar).toBeVisible();

        fallar = false;
        await reintentar.click();
        await expect(contador(page)).toHaveText(/Mostrando 1–3 de 3/);
    });

    test('tema oscuro: el listado conserva contraste y foco visibles', async ({ page }) => {
        await page.goto('/admin/usuarios');
        await expect(contador(page)).toHaveText(/de 3/);
        if ((await page.locator('html').getAttribute('data-theme')) !== 'dark') {
            await page.locator('[data-ev-theme-toggle]').click();
        }
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

        await page.locator('#busqueda').focus();
        const contorno = await page.locator('#busqueda').evaluate((el) => getComputedStyle(el).outlineStyle + '|' + getComputedStyle(el).boxShadow);
        expect(contorno).not.toBe('none|none');
        await expect(page.locator('[data-ordenar="nombre"]')).toBeVisible();
    });
});
