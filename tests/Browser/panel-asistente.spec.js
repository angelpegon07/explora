// @ts-check
import { test, expect } from '@playwright/test';
import { USUARIO, CLAVE } from './ayudas.js';

/**
 * Asistente de departamentos del panel (/admin/departamentos/gestionar): guardado EXPLÍCITO (Fase 5 del rediseño).
 *
 * Contrato que se vigila:
 *  - cambiar de paso (adelante o atrás) NO guarda nada;
 *  - editar un campo (o el editor CKEditor) marca la sección y la cabecera como «Cambios sin guardar»;
 *  - «Guardar» envía exactamente UNA petición con el `form_id` del paso y deja «Guardado»; si el servidor falla, el error queda visible
 *    y la sección sigue sucia;
 *  - «Volver a listado» pide confirmación solo si hay cambios;
 *  - un registro NUEVO no sale del paso 0 hasta guardar la Descripción (y exige un id numérico en la respuesta);
 *  - «Finalizar» solo sale si el servidor confirma, y avisa si hay otras secciones sin guardar.
 *
 * SEGURIDAD (la base `explora` local tiene datos reales): NINGUNA prueba guarda de verdad. Todo POST a una ruta de escritura del panel
 * (`guardar*`, `eliminar*`, `actualizar*`) se intercepta con `page.route` y se contesta con JSON simulado; las pruebas cuentan esas
 * peticiones y comprueban que no hubo ninguna fuera de las esperadas. Las lecturas (listado, búsqueda del departamento) pasan al servidor.
 * La cuenta usuario1 debe ser Administrador en la SQLite temporal de `pedigital` (ver el comando de preparación en el informe de la fase).
 */

const RUTA_GUARDAR = '**/admin/departamentos/guardarDepartamento';

/**
 * Respuesta de éxito que devuelve el servidor real: repite el `idDepartamento` recibido (como hace al editar) y un `idRegistro`.
 *
 * @param {string} cuerpo Cuerpo multipart de la petición.
 */
function exito(cuerpo) {
    const id = Number((cuerpo.match(/name="idDepartamento"\r?\n\r?\n(\d+)/) ?? [])[1] ?? 0) || 1;
    return { status: 200, body: { success: true, idDepartamento: id, idRegistro: id } };
}

/**
 * Intercepta TODAS las escrituras del panel. Devuelve la lista viva de peticiones a `guardarDepartamento` y la de cualquier otra escritura
 * (que debe quedar vacía). `respuesta` es una función que decide la respuesta simulada de cada guardado.
 *
 * @param {import('@playwright/test').Page} page
 * @param {(n: number, cuerpo: string) => {status: number, body: object}} [respuesta] Por defecto, éxito con el id recibido.
 * @returns {Promise<{guardados: {formId: string, cuerpo: string}[], otras: string[]}>}
 */
async function interceptarEscrituras(page, respuesta = (n, cuerpo) => exito(cuerpo)) {
    /** @type {{formId: string, cuerpo: string}[]} */
    const guardados = [];
    /** @type {string[]} */
    const otras = [];

    // Red de seguridad: cualquier otra escritura del panel se simula y se anota (no debe ocurrir).
    await page.route((url) => /\/admin\/.*(guardar|eliminar|actualizar)/i.test(url.pathname), async (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        otras.push(new URL(route.request().url()).pathname);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    // Ruta del asistente (registrada después: tiene prioridad sobre la red de seguridad).
    await page.route(RUTA_GUARDAR, async (route) => {
        const cuerpo = route.request().postData() ?? '';
        const formId = (cuerpo.match(/name="form_id"\r?\n\r?\n([^\r\n]*)/) ?? [])[1] ?? '';
        guardados.push({ formId, cuerpo });
        const r = respuesta(guardados.length, cuerpo);
        await route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) });
    });

    return { guardados, otras };
}

/**
 * Inicia sesión en el panel con clics y teclado reales (usuario1 como Administrador) y abre «Gestionar departamentos».
 *
 * @param {import('@playwright/test').Page} page
 */
async function entrarAlGestor(page) {
    await page.goto('/admin/login');
    await page.locator('#usuario').fill(USUARIO);
    await page.locator('#contrasena').fill(CLAVE);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/admin/administracion');
    await page.goto('/admin/departamentos/gestionar');
    await expect(page.locator('#trRegistros a[title="Editar"]').first()).toBeVisible({ timeout: 30000 });
}

/**
 * Abre «Editar» del primer departamento y espera a que termine la carga y se tome la base de cambios.
 *
 * @param {import('@playwright/test').Page} page
 */
async function abrirEdicion(page) {
    await page.locator('#trRegistros a[title="Editar"]').first().click();
    await expect(page.locator('#formulario')).toBeVisible();
    await expect(page.locator('#formulario[data-cambios-listo="true"]')).toBeAttached({ timeout: 30000 });
}

/** Botón del asistente (Anterior / Siguiente / Finalizar). */
const accion = (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ nombre) =>
    page.locator(`.tab-wizard > .actions a[href="#${nombre}"]`);

/** Barra de guardado de la sección visible (la del paso actual). */
const seccionActual = (/** @type {import('@playwright/test').Page} */ page) => page.locator('.tab-wizard > .content > section.current');

/** Escribe en el CKEditor (iframe) del campo dado, con teclado real. */
async function escribirEnEditor(/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ idCampo, /** @type {string} */ texto) {
    const cuerpo = page.frameLocator(`#cke_${idCampo} iframe.cke_wysiwyg_frame`).locator('body');
    await cuerpo.click();
    await page.keyboard.press('End');
    await page.keyboard.type(texto);
}

test.describe('asistente de departamentos: guardado explícito', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
    });

    test('cambiar de paso adelante y atrás NO genera ninguna petición de guardado', async ({ page }) => {
        const { guardados, otras } = await interceptarEscrituras(page);
        await entrarAlGestor(page);
        await abrirEdicion(page);

        for (let i = 0; i < 4; i++) await accion(page, 'next').click();
        for (let i = 0; i < 4; i++) await accion(page, 'previous').click();
        // También saltando con la lista de pasos.
        await page.locator('.tab-wizard > .steps li').nth(8).locator('a').click();
        await page.locator('.tab-wizard > .steps li').nth(0).locator('a').click();
        await page.waitForTimeout(600);

        expect(guardados).toHaveLength(0);
        expect(otras).toHaveLength(0);
        await expect(page.locator('#indicadorCambios')).toHaveText('');
    });

    test('editar un campo marca «Cambios sin guardar» en la sección, en la cabecera y en el paso', async ({ page }) => {
        await interceptarEscrituras(page);
        await entrarAlGestor(page);
        await abrirEdicion(page);

        const estado = seccionActual(page).locator('.ev-estado-seccion');
        await expect(estado).toHaveText('Sin cambios');
        await expect(page.locator('#indicadorCambios')).toHaveText('');

        // Campo normal (evento input).
        await page.locator('#temperatura').fill('x-prueba');
        await expect(estado).toHaveText('Cambios sin guardar');
        await expect(page.locator('#indicadorCambios')).toHaveText('Cambios sin guardar');
        await expect(page.locator('#indicadorCambios')).toHaveAttribute('aria-live', 'polite');
        await expect(page.locator('.tab-wizard > .steps li').nth(0)).toHaveClass(/ev-paso-pendiente/);
        await expect(page.locator('.tab-wizard > .steps li').nth(0).locator('.ev-sr-solo')).toHaveText(/pendiente de guardar/);

        // CKEditor (evento change del editor) en el paso de Historia.
        await accion(page, 'next').click();
        const estadoHistoria = seccionActual(page).locator('.ev-estado-seccion');
        await expect(estadoHistoria).toHaveText('Sin cambios');
        await escribirEnEditor(page, 'contenidoHistoria', ' cambio-de-prueba');
        await expect(estadoHistoria).toHaveText('Cambios sin guardar');
    });

    test('«Guardar» envía exactamente 1 petición con el form_id del paso y deja «Guardado»', async ({ page }) => {
        const { guardados, otras } = await interceptarEscrituras(page);
        await entrarAlGestor(page);
        await abrirEdicion(page);

        await accion(page, 'next').click();                       // Historia
        const seccion = seccionActual(page);
        await escribirEnEditor(page, 'contenidoHistoria', ' cambio-de-prueba');
        await expect(page.locator('#indicadorCambios')).toHaveText('Cambios sin guardar');

        await seccion.getByRole('button', { name: 'Guardar' }).click();
        await expect(seccion.locator('.ev-aviso-seccion--ok')).toBeVisible();
        await expect(seccion.locator('.ev-aviso-seccion--ok')).toContainText('guardada correctamente');
        await expect(seccion.locator('.ev-estado-seccion')).toHaveText('Guardado');
        await expect(page.locator('#indicadorCambios')).toHaveText('');
        await expect(page.locator('.tab-wizard > .steps li').nth(1)).not.toHaveClass(/ev-paso-pendiente/);

        expect(guardados).toHaveLength(1);
        expect(guardados[0].formId).toBe('historia');
        expect(guardados[0].cuerpo).toMatch(/name="idDepartamento"\r?\n\r?\n\d+/);
        expect(guardados[0].cuerpo).toContain('cambio-de-prueba');
        expect(otras).toHaveLength(0);
    });

    test('con respuesta 500 se muestra el error, permanece hasta reintentar y la sección sigue «Cambios sin guardar»', async ({ page }) => {
        const { guardados } = await interceptarEscrituras(page, (n, cuerpo) =>
            n === 1 ? { status: 500, body: { success: false, error: 'Fallo simulado del servidor' } } : exito(cuerpo));
        await entrarAlGestor(page);
        await abrirEdicion(page);

        await accion(page, 'next').click();
        const seccion = seccionActual(page);
        await escribirEnEditor(page, 'contenidoHistoria', ' cambio-de-prueba');
        await seccion.getByRole('button', { name: 'Guardar' }).click();

        const error = seccion.locator('.ev-aviso-seccion--error');
        await expect(error).toBeVisible();
        await expect(error).toContainText('Fallo simulado del servidor');
        await expect(error).toHaveAttribute('role', 'alert');
        await expect(seccion.locator('.ev-estado-seccion')).toHaveText('Cambios sin guardar');
        await expect(page.locator('#indicadorCambios')).toHaveText('Cambios sin guardar');
        // Persistente: sigue ahí pasados los 6 s con que desaparece el aviso de éxito.
        await page.waitForTimeout(6500);
        await expect(error).toBeVisible();
        await expect(seccion.getByRole('button', { name: 'Guardar' })).toBeEnabled();

        // Reintentar (2.ª respuesta: éxito) limpia el error.
        await seccion.getByRole('button', { name: 'Guardar' }).click();
        await expect(seccion.locator('.ev-estado-seccion')).toHaveText('Guardado');
        await expect(error).toBeHidden();
        expect(guardados).toHaveLength(2);
    });

    test('un 200 con success:false también cuenta como error', async ({ page }) => {
        await interceptarEscrituras(page, () => ({ status: 200, body: { success: false, message: 'No se pudo guardar (simulado)' } }));
        await entrarAlGestor(page);
        await abrirEdicion(page);

        await accion(page, 'next').click();
        const seccion = seccionActual(page);
        await escribirEnEditor(page, 'contenidoHistoria', ' x');
        await seccion.getByRole('button', { name: 'Guardar' }).click();
        await expect(seccion.locator('.ev-aviso-seccion--error')).toContainText('No se pudo guardar (simulado)');
        await expect(seccion.locator('.ev-estado-seccion')).toHaveText('Cambios sin guardar');
    });

    test('«Volver a listado» con cambios pide confirmación; sin cambios vuelve directo', async ({ page }) => {
        const { guardados } = await interceptarEscrituras(page);
        await entrarAlGestor(page);
        await abrirEdicion(page);

        // Sin cambios: directo, sin diálogo.
        await page.getByRole('button', { name: 'Volver a listado' }).click();
        await expect(page.locator('#listado')).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0);

        // Con cambios: confirmación.
        await abrirEdicion(page);
        await page.locator('#temperatura').fill('x-prueba');
        await page.getByRole('button', { name: 'Volver a listado' }).click();
        const dialogo = page.getByRole('dialog');
        await expect(dialogo).toBeVisible();
        await expect(dialogo).toContainText('Hay cambios sin guardar');
        await expect(dialogo).toContainText('Descripción');

        // «Seguir editando» se queda.
        await dialogo.getByRole('button', { name: 'Seguir editando' }).click();
        await expect(page.locator('#formulario')).toBeVisible();
        await expect(page.locator('#listado')).toBeHidden();
        await expect(page.locator('#indicadorCambios')).toHaveText('Cambios sin guardar');

        // «Salir sin guardar» vuelve al listado y no guarda nada.
        await page.getByRole('button', { name: 'Volver a listado' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
        await expect(page.locator('#listado')).toBeVisible();
        await expect(page.locator('#formulario')).toBeHidden();
        expect(guardados).toHaveLength(0);

        // Al abrir otro registro todo parte «Sin cambios» y en el paso 0.
        await abrirEdicion(page);
        await expect(page.locator('#indicadorCambios')).toHaveText('');
        await expect(page.locator('.tab-wizard > .steps li.current')).toContainText('Descripción');
    });

    test('Nuevo registro: sin id no se puede pasar del paso 0; la respuesta debe traer un id numérico', async ({ page }) => {
        const { guardados, otras } = await interceptarEscrituras(page, (n) =>
            n === 1 ? { status: 200, body: { success: true } }                                  // sin idDepartamento: error
                : { status: 200, body: { success: true, idDepartamento: 987654, idRegistro: 987654 } });
        await entrarAlGestor(page);
        await page.getByRole('button', { name: 'Nuevo registro' }).click();
        await expect(page.locator('#formulario')).toBeVisible();
        await expect(page.locator('#formulario[data-cambios-listo="true"]')).toBeAttached({ timeout: 30000 });

        // Siguiente sin haber guardado: se queda en el paso 0 y avisa.
        await accion(page, 'next').click();
        await expect(page.locator('.tab-wizard > .steps li.current')).toContainText('Descripción');
        await expect(seccionActual(page).locator('.ev-aviso-seccion--error')).toContainText('Guarda primero la Descripción');
        expect(guardados).toHaveLength(0);

        // Rellena lo mínimo (el departamento es un select2: se elige la 2.ª opción real).
        await page.locator('#departamento').selectOption({ index: 1 });
        await page.locator('#poblacion').fill('12345');
        await page.locator('select#clima').selectOption('frio');
        const seccion = seccionActual(page);
        await seccion.getByRole('button', { name: 'Guardar' }).click();

        // 1.ª respuesta {success:true} SIN id: es un error y no habilita los demás pasos.
        await expect(seccion.locator('.ev-aviso-seccion--error')).toContainText('identificador');
        expect(await page.locator('#idDepartamento').inputValue()).toBe('');
        await accion(page, 'next').click();
        await expect(page.locator('.tab-wizard > .steps li.current')).toContainText('Descripción');

        // 2.ª respuesta con id: guarda el id y deja avanzar.
        await seccion.getByRole('button', { name: 'Guardar' }).click();
        await expect(seccion.locator('.ev-estado-seccion')).toHaveText('Guardado');
        expect(await page.locator('#idDepartamento').inputValue()).toBe('987654');
        await accion(page, 'next').click();
        await expect(page.locator('.tab-wizard > .steps li.current')).toContainText('Historia');
        expect(guardados).toHaveLength(2);
        expect(guardados.every((g) => g.formId === 'descripcion')).toBe(true);
        expect(otras).toHaveLength(0);
    });

    test('REGRESIÓN: HTML que CKEditor normaliza no cuenta como cambio al abrir (todo «Sin cambios» y sin indicador)', async ({ page }) => {
        test.setTimeout(90000);
        const { guardados, otras } = await interceptarEscrituras(page);
        // HTML «sucio»: CKEditor lo reescribe al cargarlo (br final, etiquetas en mayúsculas, atributos desordenados, <b> por <strong>,
        // entidades, párrafos vacíos y tabla sin <tbody>). Si la base de comparación se tomara antes de que se asiente, saldría como cambio.
        const SUCIO = '<p>texto<br></p><P CLASS="b" id=a style="color:red;">mal &nbsp; <b>negrita</b> <i>cursiva</i></P><p></p><p>&nbsp;</p>' +
            '<table><tr><td>celda</td></tr></table><p style="x:y;" class="a">fin</p>';
        /** Campos HTML de cada bloque de la respuesta de busquedaDepartamento. */
        const CAMPOS = {
            descripcion: ['contenido', 'geografia', 'actividad_economica', 'bandera', 'escudo'], historia: ['historia'],
            geografia: ['ubicacion', 'coordenadas', 'limites', 'relieve'], hidrografia: ['hidrografia'], clima: ['clima'],
            demografia: ['poblacion', 'densidad', 'subregiones'], etnografia: ['contenido'], faunaFlora: ['fauna', 'flora'],
            economia: ['economia'], cultura: ['descripcion', 'arte', 'danza', 'musica'], gastronomia: ['gastronomia'],
            capital: ['capital'], referencia: ['referencia', 'webgrafia'],
        };
        await page.route('**/admin/departamentos/buscaDepartamento', async (route) => {
            const respuesta = await route.fetch();
            const datos = await respuesta.json();
            for (const [bloque, campos] of Object.entries(CAMPOS)) {
                if (!datos[bloque]) datos[bloque] = { id: 1 };   // fuerza que todos los editores reciban HTML sucio
                for (const c of campos) datos[bloque][c] = SUCIO;
            }
            // Contenido grande (como las ubicaciones de cientos de KB de la base real) en tres editores.
            datos.descripcion.contenido = SUCIO.repeat(300);
            datos.historia.historia = SUCIO.repeat(600);
            datos.geografia.ubicacion = SUCIO.repeat(600);
            await route.fulfill({ response: respuesta, json: datos });
        });
        await entrarAlGestor(page);
        // Se repite con dos aperturas seguidas (la segunda reutiliza los editores ya inicializados).
        for (let vuelta = 0; vuelta < 2; vuelta++) {
            await abrirEdicion(page);
            // CKEditor normaliza el HTML y dispara `change` DE FORMA ASÍNCRONA, a veces cuando la base ya se tomó (equipos lentos, contenido de
            // cientos de KB). Se simula una de esas reescrituras tardías, sin que la persona toque nada: no debe contar como cambio. La versión
            // anterior (base a los 500 ms y todo `change` válido) la marcaba como «Cambios sin guardar».
            await page.waitForTimeout(1500);
            await page.evaluate(() => {
                // @ts-ignore globales de la página
                for (const nombre of ['contenido', 'contenidoHistoria', 'contenidoUbicacion']) CKEDITOR.instances[nombre].setData('<p>reescrito tarde por CKEditor</p>');
            });
            await page.waitForTimeout(2500);
            await expect(page.locator('#indicadorCambios')).toHaveText('');
            await expect(page.locator('.ev-estado-seccion:not([data-estado="limpio"])')).toHaveCount(0);
            await expect(page.locator('.tab-wizard > .steps li.ev-paso-pendiente')).toHaveCount(0);
            // El HTML sucio sí se cargó antes de la reescritura simulada (lo prueba la base: otro editor no reescrito lo conserva).
            expect(await page.evaluate(() => CKEDITOR.instances.contenidoClima.getData())).toContain('negrita');
            await page.getByRole('button', { name: 'Volver a listado' }).click();
            await expect(page.locator('#listado')).toBeVisible();
        }
        expect(guardados).toHaveLength(0);
        expect(otras).toHaveLength(0);
    });

    test('editar un carácter en CKEditor marca la sección y deshacerlo la deja limpia', async ({ page }) => {
        await interceptarEscrituras(page);
        await entrarAlGestor(page);
        await abrirEdicion(page);
        await accion(page, 'next').click();
        const estado = seccionActual(page).locator('.ev-estado-seccion');
        await expect(estado).toHaveText('Sin cambios');

        const cuerpo = page.frameLocator('#cke_contenidoHistoria iframe.cke_wysiwyg_frame').locator('body');
        await cuerpo.click();
        await page.keyboard.press('Control+End');
        await page.keyboard.type('Q');
        await expect(estado).toHaveText('Cambios sin guardar');
        await page.keyboard.press('Backspace');
        await expect(estado).toHaveText('Sin cambios');
        await expect(page.locator('#indicadorCambios')).toHaveText('');
    });

    /**
     * Teclea una letra con teclado real al final del editor `contenido` (Descripción), mide cuánto tarda en aparecer «Cambios sin guardar»,
     * la borra y comprueba que todo vuelve a «Sin cambios»; después hace Ctrl+Z de más (no debe retroceder más allá del contenido cargado).
     *
     * @param {import('@playwright/test').Page} page
     */
    async function teclearYDeshacer(page) {
        const indicador = page.locator('#indicadorCambios');
        const cuerpo = page.frameLocator('#cke_contenido iframe.cke_wysiwyg_frame').locator('body');
        await cuerpo.click();
        await page.keyboard.press('Control+End');
        const inicio = Date.now();
        await page.keyboard.type('x');
        await expect(indicador).toHaveText('Cambios sin guardar', { timeout: 1500 });
        expect(Date.now() - inicio).toBeLessThan(1500);
        await expect(seccionActual(page).locator('.ev-estado-seccion')).toHaveText('Cambios sin guardar');

        await page.keyboard.press('Backspace');
        await expect(indicador).toHaveText('', { timeout: 1500 });
        await expect(seccionActual(page).locator('.ev-estado-seccion')).toHaveText('Sin cambios');

        // Teclear de nuevo y deshacer con Ctrl+Z VARIAS veces: el historial no debe retroceder a antes de la carga (vaciaría el editor).
        await page.keyboard.type('yz');
        await expect(indicador).toHaveText('Cambios sin guardar', { timeout: 1500 });
        for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z');
        await expect(indicador).toHaveText('', { timeout: 1500 });
        expect(await page.evaluate(() => CKEDITOR.instances.contenido.getData().length)).toBeGreaterThan(1000);
    }

    test('contenido GRANDE (≥ 200 KB con imagen y tabla): teclear una letra marca en < 1,5 s y borrarla/deshacer deja limpio', async ({ page }) => {
        test.setTimeout(90000);
        const { guardados, otras } = await interceptarEscrituras(page);
        // 1×1 px en base64 + tabla: el bloque se repite hasta superar los 200 KB.
        const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
        const BLOQUE = '<p>Párrafo de prueba con <strong>negrita</strong> y texto largo para engordar el documento de forma realista.</p>' +
            '<p><img alt="p" src="' + PIXEL + '" /></p><table border="1"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
        const GRANDE = BLOQUE.repeat(Math.ceil(210000 / BLOQUE.length)) + '<p>Fin del documento</p>';   // termina en párrafo: Ctrl+Fin deja el cursor en texto
        expect(GRANDE.length).toBeGreaterThan(200000);
        await page.route('**/admin/departamentos/buscaDepartamento', async (route) => {
            const respuesta = await route.fetch();
            const datos = await respuesta.json();
            datos.descripcion.contenido = GRANDE;
            await route.fulfill({ response: respuesta, json: datos });
        });
        await entrarAlGestor(page);
        await abrirEdicion(page);
        expect(await page.evaluate(() => CKEDITOR.instances.contenido.getData().length)).toBeGreaterThan(200000);
        await expect(page.locator('#indicadorCambios')).toHaveText('');

        await teclearYDeshacer(page);
        expect(guardados).toHaveLength(0);
        expect(otras).toHaveLength(0);
    });

    test('departamento REAL (datos de la base local, solo lectura): abre limpio y teclear/borrar/deshacer en `contenido` marca y limpia; sin guardados', async ({ page }) => {
        test.setTimeout(90000);
        const { guardados, otras } = await interceptarEscrituras(page);
        await entrarAlGestor(page);
        await abrirEdicion(page);
        // Abrió limpio con los datos reales (margen para eventos tardíos de CKEditor).
        await page.waitForTimeout(2500);
        await expect(page.locator('#indicadorCambios')).toHaveText('');
        await expect(page.locator('.ev-estado-seccion:not([data-estado="limpio"])')).toHaveCount(0);

        await teclearYDeshacer(page);
        expect(guardados).toHaveLength(0);
        expect(otras).toHaveLength(0);
    });

    test('«Finalizar» con otras secciones sin guardar avisa y no guarda; si el servidor falla no sale; si confirma, vuelve al listado', async ({ page }) => {
        const { guardados } = await interceptarEscrituras(page, (n, cuerpo) =>
            n === 1 ? { status: 500, body: { success: false, error: 'Fallo simulado' } } : exito(cuerpo));
        await entrarAlGestor(page);
        await abrirEdicion(page);

        // Ensucia la Descripción y salta a Referencias.
        await page.locator('#temperatura').fill('x-prueba');
        await page.locator('.tab-wizard > .steps li').nth(15).locator('a').click();
        await expect(accion(page, 'finish')).toBeVisible();

        await accion(page, 'finish').click();
        // Aviso no bloqueante (toast de advertencia): nombra las secciones pendientes y no guarda nada.
        const aviso = page.locator('.ev-toast--warning');
        await expect(aviso).toContainText('Hay secciones sin guardar');
        await expect(aviso).toContainText('Descripción');
        await aviso.getByRole('button', { name: 'Cerrar aviso' }).click();
        expect(guardados).toHaveLength(0);

        // Guarda la Descripción (1.ª respuesta: 500 → error) y de nuevo (2.ª: éxito) para dejarla limpia.
        await page.locator('.tab-wizard > .steps li').nth(0).locator('a').click();
        const s0 = seccionActual(page);
        await s0.getByRole('button', { name: 'Guardar' }).click();
        await expect(s0.locator('.ev-aviso-seccion--error')).toContainText('Fallo simulado');
        await s0.getByRole('button', { name: 'Guardar' }).click();
        await expect(s0.locator('.ev-estado-seccion')).toHaveText('Guardado');
        expect(guardados).toHaveLength(2);

        // Ahora Finalizar: la respuesta es éxito → «¡Buen trabajo!» y listado.
        await page.locator('.tab-wizard > .steps li').nth(15).locator('a').click();
        await accion(page, 'finish').click();
        await expect(page.locator('.ev-toast--success')).toContainText('¡Buen trabajo!');
        await expect(page.locator('#listado')).toBeVisible();
        expect(guardados).toHaveLength(3);
        expect(guardados[2].formId).toBe('referencia');
    });

    test('«Finalizar» con error del servidor muestra el error y NO sale del asistente', async ({ page }) => {
        const { guardados } = await interceptarEscrituras(page, () => ({ status: 500, body: { success: false, error: 'Fallo simulado' } }));
        await entrarAlGestor(page);
        await abrirEdicion(page);

        await page.locator('.tab-wizard > .steps li').nth(15).locator('a').click();
        await accion(page, 'finish').click();
        await expect(seccionActual(page).locator('.ev-aviso-seccion--error')).toContainText('Fallo simulado');
        await expect(page.locator('#formulario')).toBeVisible();
        await expect(page.locator('#listado')).toBeHidden();
        await expect(page.locator('.ev-toast--success')).toHaveCount(0);
        expect(guardados).toHaveLength(1);
        expect(guardados[0].formId).toBe('referencia');
    });
});
