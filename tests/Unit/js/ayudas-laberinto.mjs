// Utilidades de las pruebas del laberinto y del rompecabezas: carga sus scripts de navegador en un contexto aislado, azar con semilla y almacén falso.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** Carga los scripts de `public/juegos/juegos/<carpeta>/js/` en orden con un `window` propio (con los extras dados) y lo devuelve. */
export function cargar(archivos, extras = {}, carpeta = 'laberinto') {
    const contexto = { window: { ...extras } };
    vm.createContext(contexto);
    for (const a of archivos) vm.runInContext(readFileSync(new URL('../../../public/juegos/juegos/' + carpeta + '/js/' + a, import.meta.url), 'utf8'), contexto);
    return contexto.window;
}

/** Azar reproducible (mulberry32). */
export function conSemilla(a) {
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function almacen() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
