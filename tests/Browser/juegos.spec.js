// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Guardado de resultados y ranking de los juegos, conectados a /api/resultados y /api/ranking.
 * Las filas creadas llevan el prefijo «E2E-» y las borra fixtures.php (setup y teardown).
 *
 * Marco «Explora vivo» (fase 1): el modal de guardado ya NO es de Bootstrap sino un <dialog> nativo que conserva el id
 * `modal_guardar_resultado` (y los de sus campos); por eso desapareció `.modal-backdrop`/`body.modal-open` y los tests de cierre
 * comprueban ahora que el <dialog> sale del DOM, que no queda ningún <dialog> abierto (la página no queda inerte) y que el foco
 * vuelve a un elemento VISIBLE. Los casos con la API interceptada (201/422/429/500, Top 5, teclado) están en marco-juego.spec.js.
 */

const COMPLETA = '/juegos/juegos/completa/';
const BANDERAS = '/juegos/juegos/banderas-color/';

// El aviso modal de pantalla completa (#dlg-fs) taparía el juego: se marca «No volver a preguntar» antes de cargar.
test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
    });
});

// Comprueba el flujo de invitado: guardar resultado -> POST 201 -> el ranking refleja al jugador.
test('invitado guarda un resultado (201) y aparece en el ranking', async ({ page }) => {
    await page.goto(COMPLETA);
    await page.evaluate(() => {
        // @ts-ignore función global del juego
        guardar_resultado('Completa la oración', 30, 95, 'Principiante', 'E2E-Cat-Completa');
    });
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible();
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('E2E-Jugador Uno');
    await page.locator('#grado_jugador').selectOption('5');
    await page.locator('#btn_ver_avatares').click();
    await page.locator('#avatar_1').click();

    const post = page.waitForResponse((r) => r.url().endsWith('/api/v1/resultados') && r.request().method() === 'POST');
    await page.locator('#btnGuardar').click();
    expect((await post).status()).toBe(201);
    await expect(page.locator('#ranking_container')).toContainText('E2E-Jugador');
    await expect(page.locator('#save-state')).toContainText('Resultado guardado');
});

// Comprueba que ante un error del servidor el botón no queda bloqueado en «Guardando…» y el jugador puede reintentar.
test('si /api/resultados falla (500) el botón se vuelve a habilitar', async ({ page }) => {
    await page.route('**/api/v1/resultados', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Error"}' }));
    await page.goto(COMPLETA);
    await page.evaluate(() => {
        // @ts-ignore función global del juego
        guardar_resultado('Completa la oración', 30, 95, 'Principiante', 'E2E-Cat-Completa');
    });
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible();
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('E2E-Jugador Dos');
    await page.locator('#grado_jugador').selectOption('5');
    await page.locator('#btn_ver_avatares').click();
    await page.locator('#avatar_1').click();

    const post = page.waitForResponse((r) => r.url().endsWith('/api/v1/resultados'));
    await page.locator('#btnGuardar').click();
    await post;
    await expect(page.locator('#btnGuardar')).toBeEnabled();
    await expect(page.locator('#btnGuardar')).not.toContainText('Guardando');
    // El aviso debe verse DENTRO del diálogo (un Swal quedaba detrás de él y no se veía) y se ofrece «Reintentar».
    await expect(page.locator('#aviso_guardar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
});

/** Casos de cierre del diálogo: completa (Bootstrap 5) y banderas-color (Bootstrap 4), que además cargan jQuery y Swal. */
const CIERRES = [
    { nombre: 'completa (Bootstrap 5)', url: COMPLETA, args: ['Completa la oración', 30, 95, 'Principiante', 'E2E-Cat-Completa'] },
    { nombre: 'banderas-color (Bootstrap 4)', url: BANDERAS, args: ['Pinta la bandera', 3, 40, 'Normal', 'E2E-Cat-Banderas'] },
];

for (const caso of CIERRES) {
    // La ventana final no tiene botón «Cerrar» (2026-12-14: solo se sale con «Jugar de nuevo» o «Volver al portal»). Cuando el
    // código la cierra (cerrar_modal_guardar_resultado), no deja la pantalla bloqueada (ni <dialog> abierto, ni restos de
    // Bootstrap) y devuelve el foco.
    test(`cerrar el diálogo no deja restos y devuelve el foco: ${caso.nombre}`, async ({ page }) => {
        await page.goto(caso.url);
        const fondosAntes = await page.locator('.modal-backdrop').count();
        await page.evaluate((a) => {
            // @ts-ignore función global del juego
            guardar_resultado(...a);
        }, caso.args);
        const modal = page.locator('#modal_guardar_resultado');
        await expect(modal).toBeVisible();
        await expect(modal.getByRole('button', { name: /cerrar/i })).toHaveCount(0);
        // @ts-ignore función global de terminar_juego.js
        await page.evaluate(() => cerrar_modal_guardar_resultado());
        await expect(modal).toHaveCount(0);
        await expect(page.locator('dialog[open]')).toHaveCount(0);
        // Ningún resto del modal de Bootstrap del diálogo: solo quedan los fondos de los modales PROPIOS del juego (banderas abre
        // su selector de tipo de juego al cargar), igual que antes de abrir el diálogo.
        await expect(page.locator('.modal-backdrop')).toHaveCount(fondosAntes);
        // El foco no se pierde en <body> ni en un elemento oculto: vuelve a un elemento visible (el contenido principal).
        const foco = await page.evaluate(() => ({ cuerpo: document.activeElement === document.body, visible: !!document.activeElement && document.activeElement.getClientRects().length > 0 }));
        expect(foco).toEqual({ cuerpo: false, visible: true });
    });
}
