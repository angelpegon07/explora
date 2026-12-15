// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Descubre el pueblo» (2026-12-15): deducción por descarte. En la mesa hay 8, 12 o 16 pueblos indígenas y uno es el secreto;
 * cada pregunta de sí o no tumba las tarjetas que no cumplen y al final se señala el pueblo.
 * Se prueban: categorías y niveles, que cada respuesta tumbe EXACTAMENTE las tarjetas que no cumplen (según datos.json), que
 * la categoría decida el tipo de preguntas, el mapa (departamentos con teclado, paisajes, regiones) y el constructor
 * (comienzo + final, pestañas), la pista, el recorrido completo con su puntaje (20 + 10 por pregunta sobrante), el error
 * al señalar, que cada misterio reinicie vidas y preguntas, el uso con teclado y 375 px. La API de resultados y el ranking se INTERCEPTAN (no se escribe nada en la base).
 *
 * El azar se fija con un Math.random con semilla (addInitScript): las mesas y los secretos salen siempre iguales, así que las
 * pruebas que deducen el secreto no dependen de la suerte. El jugador de prueba (`resolver`) deduce como lo haría una persona:
 * elige la pregunta que mejor parte las tarjetas que quedan y, si se le acaban las preguntas, prueba con las candidatas.
 */
const URL = '/juegos/juegos/descubre/';
const LIMITE = { Principiante: 6, Intermedio: 6, Experto: 5 };

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try { localStorage.setItem('ev-juego-fs-nopreguntar', '1'); } catch (e) { /* sin storage */ }
        let s = 20261215;
        Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/v1/ranking*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.route('**/api/v1/resultados', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }));
});

async function empezar(page, categoria = 'De todo un poco', nivel = 'Principiante') {
    await page.locator('#categorias-container .jv-choice', { hasText: categoria }).click();
    await page.locator('#niveles-container .jv-choice', { hasText: nivel }).click();
    await expect(page.locator('#dp-tablero .dp-carta').first()).toBeVisible();
}

/** Banco servido, con la misma regla de respuesta que juego.js `cumple`. */
async function banco(page) {
    const datos = await page.evaluate(async () => (await fetch('datos.json')).json());
    const pueblo = Object.fromEntries(datos.pueblos.map((p) => [p.nombre, p]));
    const pregunta = Object.fromEntries(datos.preguntas.map((q) => [q.id, q]));
    const cumple = (nombre, id) => {
        const p = pueblo[nombre], q = pregunta[id];
        if (q.region) return p.region === q.region;
        if (q.departamento) return p.departamentos.includes(q.departamento);
        return p.rasgos.includes(q.id);
    };
    return { datos, cumple };
}

const carta = (page, nombre) => page.locator('#dp-tablero .dp-carta').filter({ has: page.locator('.dp-carta__nombre', { hasText: new RegExp(`^${nombre}$`) }) });
const vivas = (page) => page.locator('#dp-tablero .dp-carta:not(.is-tumbada) .dp-carta__nombre').allTextContents();
/** Ids de las preguntas que todavía se pueden elegir (lugares del mapa, fichas y finales del constructor). */
const preguntasLibres = (page) => page.locator('#dp-preguntas [data-pregunta]:not(.is-hecha)').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-pregunta')));

/**
 * Hace la pregunta `id` como una persona: abre su pestaña (en «De todo un poco»), en el constructor elige su comienzo, toca su
 * objetivo y pulsa «Preguntar». Los lugares del mapa son <g> de SVG: se les manda el clic directamente (el centro de su caja
 * puede caer sobre otro departamento o una marca).
 */
async function preguntar(page, id) {
    const obj = page.locator(`#dp-preguntas [data-pregunta="${id}"]`);
    const { panel, inicio, esSvg } = await obj.evaluate((el) => ({
        panel: /** @type {HTMLElement} */ (el.closest('.dp-panel')).dataset.panel,
        inicio: el.getAttribute('data-inicio') || '',
        esSvg: el.namespaceURI === 'http://www.w3.org/2000/svg',
    }));
    if (await page.locator('#dp-pestanas').isVisible()) await page.locator(`.dp-pestana[data-panel="${panel}"]`).click();
    if (inicio) await page.locator(`.dp-inicio[data-inicio="${inicio}"]`).click();
    if (esSvg) await obj.dispatchEvent('click'); else await obj.click();
    await expect(obj).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#dp-preguntar').click();
}

/** Resuelve el misterio en curso deduciendo. Devuelve { preguntas, puntos } del acierto (o null si se perdió la partida). */
async function resolver(page, cumple) {
    let hechas = await page.locator('#dp-historial li').count(); // las que ya se hicieron en este misterio
    for (;;) {
        const quedan = await vivas(page);
        if (quedan.length === 1) break;
        let mejor = null, corte = 0;
        for (const id of await preguntasLibres(page)) {
            const si = quedan.filter((n) => cumple(n, id)).length;
            const c = Math.min(si, quedan.length - si);
            if (c > corte) { corte = c; mejor = id; }
        }
        if (!mejor) break;
        await preguntar(page, mejor);
        hechas++;
        await expect(page.locator('#dp-historial li')).toHaveCount(hechas);
    }
    for (const nombre of await vivas(page)) {
        // Si solo queda una, el juego ya la eligió (volver a pulsarla la soltaría).
        if ((await carta(page, nombre).getAttribute('aria-pressed')) !== 'true') await carta(page, nombre).click();
        await page.locator('#dp-senalar').click();
        if (await page.locator('#dp-ficha').isVisible()) {
            if (await page.locator('#dp-ficha.is-ok').count()) {
                const m = /\+(\d+) puntos/.exec(await page.locator('#dp-ficha .dp-ficha__eyebrow').textContent() ?? '');
                return { preguntas: hechas, puntos: Number(m?.[1]) };
            }
            return null; // sin vidas
        }
    }
    throw new Error('Ninguna candidata era el secreto');
}

test('hay 3 categorías (por tipo de pregunta) y 3 niveles', async ({ page }) => {
    await page.goto(URL);
    await expect(page.locator('#categorias-container .jv-choice')).toHaveCount(3);
    for (const c of ['Dónde viven', 'Cómo viven', 'De todo un poco']) await expect(page.locator('#categorias-container .jv-choice', { hasText: c })).toBeVisible();
    await page.locator('#categorias-container .jv-choice').first().click();
    await expect(page.locator('#niveles-container .jv-choice')).toHaveCount(3);
});

for (const [nivel, n] of [['Principiante', 8], ['Intermedio', 12], ['Experto', 16]]) {
    test(`${nivel}: ${n} tarjetas distintas en la mesa y ${LIMITE[nivel]} preguntas`, async ({ page }) => {
        await page.goto(URL);
        await empezar(page, 'De todo un poco', nivel);
        const nombres = await vivas(page);
        expect(nombres).toHaveLength(n);
        expect(new Set(nombres).size).toBe(n);
        await expect(page.locator('#dp-restantes')).toHaveText(`Te quedan ${LIMITE[nivel]} preguntas`);
        await expect(page.locator('#hud-stats')).toContainText('Misterio 1 de 5');
    });
}

test('cada respuesta tumba exactamente las tarjetas que no cumplen, y solo se ofrecen preguntas que separan algo', async ({ page }) => {
    await page.goto(URL);
    const { cumple } = await banco(page);
    await empezar(page, 'De todo un poco', 'Intermedio');
    const mesa = await vivas(page);
    for (const id of await preguntasLibres(page)) {
        const si = mesa.filter((n) => cumple(n, id)).length;
        expect(si > 0 && si < mesa.length, `${id} no separa nada en la mesa`).toBe(true);
    }
    for (let i = 0; i < 3; i++) {
        const antes = await vivas(page);
        const id = (await preguntasLibres(page))[0];
        await preguntar(page, id);
        await expect(page.locator('#dp-historial li')).toHaveCount(i + 1);
        const respuesta = (await page.locator('#dp-historial li').last().locator('.dp-respuesta__valor').textContent()) === 'Sí';
        // La pregunta respondida pasa a la columna de respuestas y su lugar (o su final) queda pintado: ya no se puede elegir.
        await expect(page.locator(`#dp-historial li[data-id="${id}"]`)).toHaveCount(1);
        const obj = page.locator(`#dp-preguntas [data-pregunta="${id}"]`);
        await expect(obj).toHaveClass(new RegExp(`is-hecha.*is-${respuesta ? 'si' : 'no'}`));
        await expect(obj).toHaveAttribute('aria-disabled', 'true');
        const despues = await vivas(page);
        expect(despues).toEqual(antes.filter((n) => cumple(n, id) === respuesta));
    }
    await expect(page.locator('#dp-restantes')).toHaveText('Te quedan 3 preguntas');
});

test('cada misterio empieza con una pista del pueblo secreto, sin su nombre', async ({ page }) => {
    await page.goto(URL);
    const { datos, cumple } = await banco(page);
    await empezar(page, 'De todo un poco', 'Principiante');
    const pista = (await page.locator('#dp-pista-texto').textContent()) ?? '';
    expect(pista.length).toBeGreaterThan(10);
    await expect(page.locator('#dp-vacio')).toBeVisible();
    const r = await resolver(page, cumple);
    expect(r).not.toBeNull();
    const nombre = (await page.locator('#dp-ficha .dp-ficha__nombre').textContent()) ?? '';
    const pueblo = datos.pueblos.find((p) => p.nombre === nombre);
    expect(pueblo).toBeTruthy();
    expect(pueblo.pistas).toContain(pista);
    expect(pista.toLowerCase()).not.toContain(nombre.toLowerCase());
});

test('las pistas de un pueblo no se repiten hasta haberlas visto todas', async ({ page }) => {
    await page.goto(URL);
    const { datos, cumple } = await banco(page);
    await empezar(page, 'De todo un poco', 'Principiante');
    const primera = (await page.locator('#dp-pista-texto').textContent()) ?? '';
    await resolver(page, cumple);
    const pueblo = datos.pueblos.find((p) => p.pistas.includes(primera));
    // Se simula haber visto todas sus pistas menos una, y se borra la memoria del azar para que, con la misma semilla,
    // el primer misterio vuelva a ser ese pueblo: tiene que salir justo la pista que faltaba.
    const faltante = pueblo.pistas.findIndex((t) => t !== primera);
    await page.evaluate(([id, vistas]) => {
        Object.keys(localStorage).filter((k) => k.startsWith('ev-azar:')).forEach((k) => localStorage.removeItem(k));
        localStorage.setItem(`ev-descubre-pistas:${id}`, JSON.stringify(vistas));
    }, [pueblo.id, pueblo.pistas.map((_, i) => i).filter((i) => i !== faltante)]);
    await page.goto(URL);
    await empezar(page, 'De todo un poco', 'Principiante');
    await expect(page.locator('#dp-pista-texto')).toHaveText(pueblo.pistas[faltante]);
    // Vista la última, empieza otra vuelta: la memoria guarda solo esa.
    expect(await page.evaluate((id) => JSON.parse(localStorage.getItem(`ev-descubre-pistas:${id}`) || '[]'), pueblo.id)).toHaveLength(pueblo.pistas.length);
});

test('mapa: con teclado se elige un departamento, «Preguntar» lo pregunta y el departamento queda pintado', async ({ page }) => {
    await page.goto(URL);
    const { datos } = await banco(page);
    await empezar(page, 'Dónde viven', 'Experto');
    await expect(page.locator('#dp-pestanas')).toBeHidden();
    await expect(page.locator('#dp-panel-mapa')).toBeVisible();
    await expect(page.locator('#dp-preguntar')).toBeDisabled();
    const depto = page.locator('#dp-mapa .dp-depto[data-pregunta]').first();
    const id = await depto.getAttribute('data-pregunta');
    const q = datos.preguntas.find((x) => x.id === id);
    await depto.focus();
    await page.keyboard.press('Enter');
    await expect(depto).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#dp-bocadillo-lugar')).toHaveText(q.departamento);
    await expect(page.locator('#dp-bocadillo-texto')).toHaveText(q.texto);
    await page.locator('#dp-preguntar').click();
    await expect(page.locator(`#dp-historial li[data-id="${id}"]`)).toHaveCount(1);
    await expect(depto).toHaveClass(/is-hecha/);
    await expect(depto).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('#dp-preguntar')).toBeDisabled();
    // Los paisajes son marcas sobre el mapa y las regiones, fichas debajo que resaltan sus departamentos.
    await expect(page.locator('#dp-mapa .dp-marca[data-pregunta]').first()).toBeVisible();
    await page.locator('.dp-chip--region').first().hover();
    expect(await page.locator('#dp-mapa .dp-depto.is-region').count()).toBeGreaterThan(0);
});

test('constructor: comienzo + final arman la pregunta; en «De todo un poco» hay pestañas Mapa / Costumbres', async ({ page }) => {
    await page.goto(URL);
    const { datos } = await banco(page);
    await empezar(page, 'De todo un poco', 'Experto');
    await expect(page.locator('#dp-pestanas')).toBeVisible();
    await expect(page.locator('#dp-panel-mapa')).toBeVisible();
    await expect(page.locator('#dp-panel-costumbres')).toBeHidden();
    await page.locator('.dp-pestana[data-panel="costumbres"]').click();
    await expect(page.locator('#dp-panel-mapa')).toBeHidden();
    const inicio = page.locator('.dp-inicio').first();
    await inicio.click();
    await expect(inicio).toHaveAttribute('aria-pressed', 'true');
    const clave = await inicio.getAttribute('data-inicio');
    // Solo se ven los finales de ese comienzo.
    const visibles = await page.locator('.dp-final:visible').evaluateAll((bs) => bs.map((b) => /** @type {HTMLElement} */ (b).dataset.inicio));
    expect(visibles.length).toBeGreaterThan(0);
    expect(visibles.every((x) => x === clave)).toBe(true);
    const final = page.locator('.dp-final:visible').first();
    const id = await final.getAttribute('data-pregunta');
    await final.click();
    await expect(page.locator('#dp-bocadillo-texto')).toHaveText(datos.preguntas.find((x) => x.id === id).texto);
    await page.locator('#dp-preguntar').click();
    await expect(final).toBeDisabled();
    await expect(page.locator(`#dp-historial li[data-id="${id}"]`)).toHaveCount(1);
});

test('la categoría decide el tipo de preguntas', async ({ page }) => {
    await page.goto(URL);
    const { datos } = await banco(page);
    const tipo = Object.fromEntries(datos.preguntas.map((q) => [q.id, q.tipo]));
    await empezar(page, 'Dónde viven', 'Experto');
    const ids = await preguntasLibres(page);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => tipo[id] === 'territorio')).toBe(true);
    await page.goto(URL); // otra categoría: se vuelve a la portada del juego (ya no hay «Elegir otra categoría»)
    await empezar(page, 'Cómo viven', 'Experto');
    expect((await preguntasLibres(page)).every((id) => tipo[id] === 'cultura')).toBe(true);
});

test('recorrido completo: 5 misterios, 20 + 10 por pregunta sobrante, y se guarda con juego «Descubre el pueblo»', async ({ page }) => {
    let cuerpo = null;
    await page.route('**/api/v1/resultados', (route) => {
        cuerpo = route.request().postDataJSON();
        return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(URL);
    const { cumple } = await banco(page);
    await empezar(page, 'De todo un poco', 'Principiante');
    let total = 0;
    for (let m = 1; m <= 5; m++) {
        await expect(page.locator('#hud-stats')).toContainText(`Misterio ${m} de 5`);
        const r = await resolver(page, cumple);
        expect(r, `misterio ${m}: se perdió la partida`).not.toBeNull();
        if (!r) return;
        expect(r.puntos).toBe(20 + 10 * (LIMITE.Principiante - r.preguntas));
        total += r.puntos;
        await expect(page.locator('#np-puntaje')).toHaveText(String(total));
        if (m < 5) { await page.locator('#dp-siguiente').click(); } else {
            // Última ficha: sin botón; el resultado llega solo.
            await expect(page.locator('#dp-ficha')).toContainText('Preparando tu resultado');
            await expect(page.locator('#dp-siguiente')).toHaveCount(0);
        }
    }
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('Prueba');
    await page.locator('#grado_jugador').selectOption({ index: 1 });
    await page.locator('#btnGuardar').click();
    await expect.poll(() => cuerpo).not.toBeNull();
    expect(cuerpo.juego).toBe('Descubre el pueblo');
    expect(cuerpo.nivel).toBe('Principiante');
    expect(cuerpo.categoria).toBe('De todo un poco');
    expect(cuerpo.puntaje).toBe(total);
});

test('señalar un pueblo equivocado quita una vida y tumba esa tarjeta; perder las 3 de un misterio termina la partida', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Dónde viven', 'Experto');
    let errores = 0;
    while (errores < 3) {
        const nombre = (await vivas(page))[0];
        await carta(page, nombre).click();
        await expect(page.locator('#dp-senalar')).toHaveText(`¡Es ${nombre}!`);
        await page.locator('#dp-senalar').click();
        // Acertó: el misterio siguiente empieza con las 3 vidas, así que la cuenta de errores vuelve a cero.
        if (await page.locator('#dp-ficha.is-ok').isVisible()) { await page.locator('#dp-siguiente').click(); errores = 0; continue; }
        errores++;
        await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(errores);
        await expect(carta(page, nombre)).toHaveClass(/is-tumbada/);
        await expect(carta(page, nombre)).toHaveClass(/is-error/);
    }
    await expect(page.locator('#dp-ficha.is-bad')).toBeVisible();
    await expect(page.locator('#dp-ficha')).toContainText('El pueblo secreto era');
    // Sin vidas la partida termina: la ficha no tiene botón y el resultado llega solo.
    await expect(page.locator('#dp-siguiente')).toHaveCount(0);
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
});

test('cada misterio nuevo empieza con las 3 vidas y todas las preguntas del nivel', async ({ page }) => {
    await page.goto(URL);
    const { cumple } = await banco(page);
    await empezar(page, 'De todo un poco', 'Principiante');
    // Se señala la primera tarjeta hasta fallar una vez (si acierta, se pasa al misterio siguiente y se vuelve a probar).
    for (let intento = 0; intento < 4; intento++) {
        await page.locator('#dp-tablero .dp-carta').first().click();
        await page.locator('#dp-senalar').click();
        if (!(await page.locator('#dp-ficha').isVisible())) break;
        await page.locator('#dp-siguiente').click();
    }
    await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(1);
    await preguntar(page, (await preguntasLibres(page))[0]);
    await expect(page.locator('#dp-restantes')).toHaveText('Te quedan 5 preguntas');
    const r = await resolver(page, cumple);
    expect(r).not.toBeNull();
    await page.locator('#dp-siguiente').click();
    await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(0);
    await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 3');
    await expect(page.locator('#dp-restantes')).toHaveText('Te quedan 6 preguntas');
});

test('con teclado: Tab llega a una tarjeta, Espacio la elige e Intro la señala', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const primera = page.locator('#dp-tablero .dp-carta').first();
    await primera.focus();
    await page.keyboard.press(' ');
    await expect(primera).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(page.locator('#np-estado')).toContainText(/Correcto|No es/);
});

test('un único h1, HUD con puntaje y reloj, y sin desborde a 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(URL);
    await empezar(page, 'De todo un poco', 'Experto');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#hud-stats')).toBeVisible();
    await expect(page.locator('#np-reloj')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
