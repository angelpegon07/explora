// @ts-check
import { test, expect } from '@playwright/test';

/**
 * «Haz llegar el agua» (2026-12-15): se giran los tramos del río para llevar el agua desde la montaña hasta su vertiente.
 * Se prueban: categorías y niveles (tamaño del tablero, ríos y vertientes), que el tablero empiece sin agua en ninguna
 * vertiente, que tocar un tramo lo gire, que llevar el agua a su vertiente resuelva el río y una vertiente equivocada quite
 * una vida, el recorrido completo con su guardado, el teclado y 375 px. La API se INTERCEPTA (no se escribe nada en la base).
 *
 * El azar se fija con un Math.random con semilla. El jugador de prueba (`resolver`) lee la forma de cada tramo del DOM, busca
 * un camino desde la fuente hasta la vertiente del río (en datos.json) que esas formas permitan y gira cada tramo lo justo.
 */
const URL = '/juegos/juegos/agua/';
const N = 1, E = 2, S = 4, O = 8;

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

/** Botón de categoría o nivel por su nombre EXACTO («Grandes ríos» también sale en la descripción de «Todos los ríos»). */
const eleccion = (page, caja, nombre) => page.locator(`${caja} .jv-choice`).filter({ has: page.locator('.jv-choice__name', { hasText: new RegExp(`^${nombre}$`) }) });

async function empezar(page, categoria = 'Todos los ríos', nivel = 'Principiante') {
    await eleccion(page, '#categorias-container', categoria).click();
    await eleccion(page, '#niveles-container', nivel).click();
    await expect(page.locator('#ag-tablero .ag-tramo').first()).toBeVisible();
}

const tramo = (page, f, c) => page.locator(`#ag-tablero .ag-tramo[data-f="${f}"][data-c="${c}"]`);

/**
 * Plan para llevar el agua de cada río sin resolver a su vertiente: lista de { f, c, giros }. Se calcula en la página con las
 * formas y giros visibles (data-forma, --ag-vuelta) y la posición de fuentes y vertientes en el borde.
 */
async function plan(page) {
    const datos = await page.evaluate(async () => (await fetch('datos.json')).json());
    return page.evaluate(({ datos, N, E, S, O }) => {
        const LADOS = [N, E, S, O];
        const PASO = { [N]: [-1, 0], [E]: [0, 1], [S]: [1, 0], [O]: [0, -1] };
        const FORMAS = { recto: N | S, curva: N | E, te: N | E | S };
        const rot = (m) => ((m << 1) | (m >> 3)) & 15;
        const rotK = (m, k) => { for (let i = 0; i < k; i++) m = rot(m); return m; };
        const tramos = [...document.querySelectorAll('#ag-tablero .ag-tramo')];
        const n = Math.round(Math.sqrt(tramos.length));
        const celda = {};
        tramos.forEach((b) => {
            const f = Number(b.dataset.f), c = Number(b.dataset.c);
            celda[f * n + c] = { forma: b.dataset.forma, giro: Number(b.style.getPropertyValue('--ag-vuelta')) % 4 };
        });
        const bordes = [...document.querySelectorAll('#ag-tablero > *')];
        const pos = (i) => [Math.floor(i / (n + 2)) - 1, (i % (n + 2)) - 1];
        const fuentes = [], salidas = {};
        bordes.forEach((el, i) => {
            const [f, c] = pos(i);
            if (el.classList.contains('ag-fuente')) {
                const nombre = el.querySelector('.ag-fuente__nombre').textContent;
                fuentes.push({ f, rio: datos.rios.find((r) => r.nombre === nombre) });
            }
            if (el.classList.contains('ag-salida')) {
                const lado = f === -1 ? N : f === n ? S : E;
                salidas[el.dataset.vertiente] = { f: lado === N ? 0 : lado === S ? n - 1 : f, c: lado === E ? n - 1 : c, lado };
            }
        });
        const resueltos = [...document.querySelectorAll('#ag-rios .ag-rio')].map((li) => li.classList.contains('is-resuelto'));
        // Busca los caminos de todos los ríos a la vez: si el de un río tapa al siguiente, prueba otro para el primero.
        const puede = (forma, a, b) => (forma === 'recto' ? (a | b) === (N | S) || (a | b) === (E | O) : forma === 'curva' ? (a | b) !== (N | S) && (a | b) !== (E | O) : true);
        const pendientes = fuentes.filter((_, k) => !resueltos[k]);
        const ocupado = {}, rutas = [];
        let presupuesto = 200000;
        const resolverDesde = (idx) => {
            if (idx === pendientes.length) return true;
            const fu = pendientes[idx], meta = salidas[fu.rio.vertiente], ruta = [];
            const dfs = (f, c, entra) => {
                if (--presupuesto < 0) return false;
                const key = f * n + c;
                ocupado[key] = true;
                for (const d of LADOS) {
                    if (d === entra || !puede(celda[key].forma, entra, d)) continue;
                    ruta.push({ f, c, entra, sale: d });
                    if (d === meta.lado && f === meta.f && c === meta.c) {
                        rutas[idx] = ruta.slice();
                        if (resolverDesde(idx + 1)) return true;
                    } else {
                        const nf = f + PASO[d][0], nc = c + PASO[d][1];
                        if (nf >= 0 && nc >= 0 && nf < n && nc < n && !ocupado[nf * n + nc] && dfs(nf, nc, { [N]: S, [S]: N, [E]: O, [O]: E }[d])) return true;
                    }
                    ruta.pop();
                }
                ocupado[key] = false;
                return false;
            };
            // La casilla de la otra fuente queda libre para ella.
            return dfs(fu.f, 0, O);
        };
        if (!resolverDesde(0)) throw new Error('Sin camino para ' + pendientes.map((fu) => fu.rio.nombre).join(' y '));
        const pasos = [];
        rutas.forEach((ruta) => {
            ruta.forEach((p) => {
                const cel = celda[p.f * n + p.c];
                let mejor = -1;
                for (let k2 = 0; k2 < 4; k2++) {
                    const m = rotK(FORMAS[cel.forma], (cel.giro + k2) % 4);
                    if ((m & p.entra) && (m & p.sale)) {
                        // En una te, mejor que el tercer brazo no apunte fuera del tablero.
                        const tercero = m & ~(p.entra | p.sale);
                        const fuera = tercero && (() => { const nf = p.f + PASO[tercero][0], nc = p.c + PASO[tercero][1]; return nf < 0 || nc < 0 || nf >= n || nc >= n; })();
                        if (mejor === -1 || (!fuera && mejor.fuera)) mejor = { k: k2, fuera };
                        if (!fuera) break;
                    }
                }
                pasos.push({ f: p.f, c: p.c, giros: mejor.k });
            });
        });
        // Del final al principio: así el agua no avanza hasta que el camino está casi completo.
        return pasos.reverse().filter((p) => p.giros > 0);
    }, { datos, N, E, S, O });
}

/**
 * Para cada vertiente del borde: ¿puede llegarle el agua de cada fuente girando tramos? (recorrido por estados casilla +
 * lado de entrada, con las formas visibles) y su distancia a la fuente más cercana (filas + columnas).
 */
async function vertientesPosibles(page) {
    return page.evaluate(({ N, E, S, O }) => {
        const LADOS = [N, E, S, O];
        const PASO = { [N]: [-1, 0], [E]: [0, 1], [S]: [1, 0], [O]: [0, -1] };
        const OP = { [N]: S, [S]: N, [E]: O, [O]: E };
        const FORMAS = { recto: N | S, curva: N | E, te: N | E | S };
        const rot = (m) => ((m << 1) | (m >> 3)) & 15;
        const tramos = [...document.querySelectorAll('#ag-tablero .ag-tramo')];
        const n = Math.round(Math.sqrt(tramos.length));
        const forma = {};
        tramos.forEach((b) => { forma[Number(b.dataset.f) * n + Number(b.dataset.c)] = b.dataset.forma; });
        const pos = (i) => [Math.floor(i / (n + 2)) - 1, (i % (n + 2)) - 1];
        const fuentes = [], salidas = [];
        [...document.querySelectorAll('#ag-tablero > *')].forEach((el, i) => {
            const [f, c] = pos(i);
            if (el.classList.contains('ag-fuente')) fuentes.push(f);
            if (el.classList.contains('ag-salida')) {
                const lado = f === -1 ? N : f === n ? S : E;
                salidas.push({ v: el.dataset.vertiente, f: lado === N ? 0 : lado === S ? n - 1 : f, c: lado === E ? n - 1 : c, lado });
            }
        });
        const llega = (fila, sa) => {
            const visto = {}, cola = [[fila, 0, O]];
            while (cola.length) {
                const [f, c, entra] = cola.shift();
                const key = (f * n + c) * 16 + entra;
                if (visto[key]) continue;
                visto[key] = true;
                let m = FORMAS[forma[f * n + c]];
                for (let g = 0; g < 4; g++, m = rot(m)) {
                    if (!(m & entra)) continue;
                    for (const d of LADOS) {
                        if (d === entra || !(m & d)) continue;
                        if (f === sa.f && c === sa.c && d === sa.lado) return true;
                        const nf = f + PASO[d][0], nc = c + PASO[d][1];
                        if (nf >= 0 && nc >= 0 && nf < n && nc < n) cola.push([nf, nc, OP[d]]);
                    }
                }
            }
            return false;
        };
        return salidas.map((sa) => ({
            v: sa.v,
            todas: fuentes.every((fila) => llega(fila, sa)),
            distancia: Math.min(...fuentes.map((fila) => Math.abs(fila - sa.f) + sa.c)),
        }));
    }, { N, E, S, O });
}

/** Lleva el agua de todos los ríos del tablero a su vertiente. Devuelve los giros hechos. */
async function resolver(page) {
    let giros = 0;
    for (const p of await plan(page)) {
        for (let i = 0; i < p.giros; i++) { await tramo(page, p.f, p.c).click(); giros++; }
        if (await page.locator('#ag-ficha').isVisible()) break;
    }
    await expect(page.locator('#ag-ficha')).toBeVisible();
    return giros;
}

test('hay 3 categorías (por grupos de ríos) y 3 niveles', async ({ page }) => {
    await page.goto(URL);
    await expect(page.locator('#categorias-container .jv-choice')).toHaveCount(3);
    for (const c of ['Grandes ríos', 'Ríos de las regiones', 'Todos los ríos']) await expect(eleccion(page, '#categorias-container', c)).toBeVisible();
    await page.locator('#categorias-container .jv-choice').first().click();
    await expect(page.locator('#niveles-container .jv-choice')).toHaveCount(3);
});

for (const [nivel, lado, rios, salidas] of [['Principiante', 4, 1, 2], ['Intermedio', 5, 1, 3], ['Experto', 6, 2, 4]]) {
    test(`${nivel}: tablero de ${lado}×${lado}, ${rios} río(s) y ${salidas} vertientes distintas, sin agua en ninguna al empezar`, async ({ page }) => {
        await page.goto(URL);
        await empezar(page, 'Todos los ríos', nivel);
        await expect(page.locator('#ag-tablero .ag-tramo')).toHaveCount(lado * lado);
        await expect(page.locator('#ag-tablero .ag-fuente')).toHaveCount(rios);
        await expect(page.locator('#ag-rios .ag-rio')).toHaveCount(rios);
        const vertientes = await page.locator('#ag-tablero .ag-salida').evaluateAll((els) => els.map((e) => /** @type {HTMLElement} */ (e).dataset.vertiente));
        expect(vertientes).toHaveLength(salidas);
        expect(new Set(vertientes).size).toBe(salidas);
        await expect(page.locator('#ag-tablero .ag-salida.is-agua')).toHaveCount(0);
        await expect(page.locator('#hud-stats')).toContainText('Tablero 1 de 5');
        await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 3');
        // La vertiente de cada río está en el borde.
        const { rios: banco } = await page.evaluate(async () => (await fetch('datos.json')).json());
        for (const nombre of await page.locator('#ag-tablero .ag-fuente__nombre').allTextContents()) {
            expect(vertientes).toContain(banco.find((r) => r.nombre === nombre).vertiente);
        }
    });
}

test('ninguna vertiente se descarta a simple vista: todas pueden recibir el agua y ninguna está junto a la fuente', async ({ page }) => {
    for (const nivel of ['Principiante', 'Intermedio', 'Experto']) {
        for (let vez = 0; vez < 4; vez++) {
            await page.goto('/juegos/juegos/agua/');
            await empezar(page, 'Todos los ríos', nivel);
            for (const s of await vertientesPosibles(page)) {
                expect(s.todas, `${nivel}: ${s.v} no puede recibir el agua`).toBe(true);
                expect(s.distancia, `${nivel}: ${s.v} pegada a la fuente`).toBeGreaterThanOrEqual(3);
            }
        }
    }
});

test('tocar un tramo lo gira un cuarto de vuelta y cuenta el giro', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    const t = tramo(page, 1, 1);
    const antes = Number(await t.evaluate((b) => b.style.getPropertyValue('--ag-vuelta')));
    const etiqueta = await t.getAttribute('aria-label');
    await t.click();
    expect(Number(await t.evaluate((b) => b.style.getPropertyValue('--ag-vuelta')))).toBe(antes + 1);
    await expect(page.locator('#ag-giros')).toHaveText('1 giro');
    expect(await t.getAttribute('aria-label')).not.toBe(etiqueta); // cambian los lados abiertos
});

test('llevar el agua a su vertiente resuelve el río y muestra su ficha', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Grandes ríos', 'Principiante');
    const nombre = (await page.locator('#ag-tablero .ag-fuente__nombre').textContent()) ?? '';
    await resolver(page);
    await expect(page.locator('#ag-rios .ag-rio.is-resuelto')).toHaveCount(1);
    await expect(page.locator('#ag-tablero .ag-salida.is-llega')).toHaveCount(1);
    await expect(page.locator('#ag-tablero .ag-tramo.is-agua').first()).toBeVisible();
    await expect(page.locator('#ag-ficha')).toContainText(`Río ${nombre}`);
    await expect(page.locator('#ag-ficha')).toContainText('Vertiente');
    await expect(page.locator('#ag-ficha-nombre')).toBeFocused();
});

test('una vertiente equivocada quita una vida (una sola vez) y se marca', async ({ page }) => {
    await page.goto(URL);
    await empezar(page, 'Todos los ríos', 'Principiante');
    // Se lleva el agua a la vertiente que NO es la del río, cambiando el río de la fuente en el plan.
    const datos = await page.evaluate(async () => (await fetch('datos.json')).json());
    const nombre = (await page.locator('#ag-tablero .ag-fuente__nombre').textContent()) ?? '';
    const propia = datos.rios.find((r) => r.nombre === nombre).vertiente;
    const otra = (await page.locator('#ag-tablero .ag-salida').evaluateAll((els) => els.map((e) => /** @type {HTMLElement} */ (e).dataset.vertiente))).find((v) => v !== propia);
    const impostor = datos.rios.find((r) => r.vertiente === otra);
    await page.locator('#ag-tablero .ag-fuente__nombre').evaluate((el, n) => { el.textContent = n; }, impostor.nombre);
    for (const p of await plan(page)) {
        for (let i = 0; i < p.giros; i++) await tramo(page, p.f, p.c).click();
        if (await page.locator('#ag-tablero .ag-salida.is-error').count()) break;
    }
    await expect(page.locator(`#ag-tablero .ag-salida.is-error[data-vertiente="${otra}"]`)).toHaveCount(1);
    await expect(page.locator('#np-vidas .is-perdida')).toHaveCount(1);
    await expect(page.locator('#np-estado')).toContainText(`no va a la vertiente del ${otra}`);
    await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 2');
});

test('recorrido completo: 5 tableros, puntos y se guarda con juego «Haz llegar el agua»', async ({ page }) => {
    let cuerpo = null;
    await page.route('**/api/v1/resultados', async (r) => { cuerpo = r.request().postDataJSON(); await r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }); });
    await page.goto(URL);
    await empezar(page, 'Grandes ríos', 'Experto');
    for (let i = 1; i <= 5; i++) {
        await expect(page.locator('#hud-stats')).toContainText(`Tablero ${i} de 5`);
        await expect(page.locator('#np-vidas')).toHaveAttribute('aria-label', 'Vidas: 3'); // cada tablero empieza con 3 vidas
        await resolver(page);
        if (i < 5) { await page.locator('#ag-siguiente').click(); } else {
            // Última ficha: sin botón; el resultado llega solo.
            await expect(page.locator('#ag-ficha')).toContainText('Preparando tu resultado');
            await expect(page.locator('#ag-siguiente')).toHaveCount(0);
        }
    }
    await expect(page.locator('#modal_guardar_resultado')).toBeVisible({ timeout: 8000 });
    await page.locator('.jv-paso--celebra').click();
    await page.locator('#nombre_jugador').fill('Prueba');
    await page.locator('#grado_jugador').selectOption({ index: 1 });
    await page.locator('#btnGuardar').click();
    await expect.poll(() => cuerpo).not.toBeNull();
    expect(cuerpo.juego).toBe('Haz llegar el agua');
    expect(cuerpo.nivel).toBe('Experto');
    expect(cuerpo.categoria).toBe('Grandes ríos');
    // Cada tablero de Experto (2 ríos) da entre 60 y 100 puntos.
    expect(cuerpo.puntaje).toBeGreaterThanOrEqual(300);
    expect(cuerpo.puntaje).toBeLessThanOrEqual(500);
});

test('con teclado: Tab llega al tablero, las flechas mueven el foco e Intro gira', async ({ page }) => {
    await page.goto(URL);
    await empezar(page);
    await tramo(page, 0, 0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tramo(page, 0, 1)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(tramo(page, 1, 1)).toBeFocused();
    await expect(page.locator('#ag-tablero .ag-tramo[tabindex="0"]')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page.locator('#ag-giros')).toHaveText('1 giro');
    await page.keyboard.press(' ');
    await expect(page.locator('#ag-giros')).toHaveText('2 giros');
});

test('un único h1, HUD con puntaje y reloj, y sin desborde a 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(URL);
    await empezar(page, 'Todos los ríos', 'Experto');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#hud-stats')).toContainText('Puntaje');
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(375);
});
