// @ts-check
import { test, expect } from '@playwright/test';
import { iniciarSesionPorApi, vigilarDialogosNativos } from './ayudas.js';

/**
 * XSS almacenado: filas con HTML hostil sembradas directamente en la base (fixtures.php) deben mostrarse como
 * TEXTO literal, sin ejecutar `onerror` (que fijaría window.__xss).
 */

// Comprueba que el nombre del jugador del ranking se escapa: se ve el texto «<img» y no se ejecuta nada.
test('ranking muestra el HTML hostil como texto literal', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    await page.goto('/juegos/juegos/completa/');
    await page.evaluate(() => {
        // @ts-ignore función global del juego
        guardar_resultado('Ahorcado', 1, 10, 'Principiante', 'E2E-XSS');
    });
    await expect(page.locator('#ranking_container')).toContainText('<img');
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
});

// Comprueba lo mismo para el historial del perfil, cuyo nombre de juego sembrado contiene HTML.
test('historial muestra el HTML hostil como texto literal', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    await iniciarSesionPorApi(page);
    await page.goto('/perfil');
    await expect(page.locator('#hist-body')).toContainText('E2E-<img');
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
});

// El resumen del departamento (tarjeta del mapa) se pinta con textContent: una respuesta hostil de la API se ve como texto.
// La tarjeta ya no muestra el extracto: se prueban los campos que SÍ se pintan (capital, población, clima, temperatura
// en el `title`, extensión). El nombre sale del título que Mapplic ya escapó y va en el aria-label de los botones.
test('el resumen de la tarjeta del mapa muestra el HTML hostil como texto literal', async ({ page }) => {
    const dialogos = vigilarDialogosNativos(page);
    const hostil = '<img src=x onerror="window.__xss=1">';
    await page.route('**/api/v1/departamentos/*/resumen', (ruta) => ruta.fulfill({
        status: 200,
        contentType: 'application/json',
        // La población no numérica se muestra tal cual; el clima desconocido solo cambia la primera letra a mayúscula.
        body: JSON.stringify({
            id: 14, nombre: hostil, capital: hostil, poblacion: '<b>pob</b>', clima: '<b>x</b>',
            temperatura: hostil, extension: '<b>ext</b>', extracto: hostil,
        }),
    }));
    await page.goto('/explora');
    await expect(page.locator('.mapplic-list-location a').first()).toBeAttached({ timeout: 15000 });
    await page.evaluate(() => /** @type {any} */ (window).jQuery('.mapplic-list-location[link-id="cundinamarca"] a').trigger('click'));
    const resumen = page.locator('.mapplic-tooltip:not(.mapplic-hovertip) .ev-resumen:not(.ev-resumen--cargando)');
    // El HTML hostil se ve como texto literal (textContent), no como marcado.
    await expect(resumen.locator('.ev-resumen__sub')).toHaveText('Capital: ' + hostil, { timeout: 10000 });
    const insignias = resumen.locator('.ev-resumen__datos li > .ev-badge');
    await expect(insignias).toHaveCount(3);
    await expect(insignias.nth(0)).toHaveText('Población: <b>pob</b>');
    await expect(insignias.nth(1)).toHaveText('Clima: <b>x</b>');
    await expect(insignias.nth(1)).toHaveAttribute('title', 'Temperatura: ' + hostil);
    await expect(insignias.nth(2)).toHaveText('Extensión: <b>ext</b>');
    // El extracto hostil no se pinta en ningún sitio.
    await expect(resumen.locator('.ev-resumen__extracto')).toHaveCount(0);
    // Ni una sola etiqueta inyectada dentro del resumen (los únicos hijos con marcado son los propios del componente).
    await expect(page.locator('.ev-resumen img, .ev-resumen b')).toHaveCount(0);
    // El aria-label de los botones lleva el nombre (título de Mapplic) como atributo, sin interpretarse.
    await expect(resumen.locator('.ev-resumen__ficha')).toHaveAttribute('aria-label', /^Ver ficha de /);
    await expect(resumen.locator('.ev-resumen__test')).toHaveAttribute('aria-label', /^Hacer el test de /);
    expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
    expect(dialogos).toEqual([]);
});
