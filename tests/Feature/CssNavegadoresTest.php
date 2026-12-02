<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Guarda de compatibilidad entre navegadores para las hojas de «Explora vivo» (public/css/ev/*.css).
 *
 * Un selector que el navegador no reconoce invalida TODA la regla (la lista de selectores entera). `:-webkit-full-screen`
 * existe en Chromium/Safari pero NO en Firefox, y escrito en una lista como
 * `.a, .ev-piel :-webkit-full-screen .b { ... }` hacía que Firefox descartara la regla completa: la portada salía rota
 * (barra lateral sin posicionar y mapa al 70 %). Solo es seguro dentro de `:is(...)` (que ignora lo desconocido) o en una
 * regla propia cuyo único propósito sea ese estado. Esta prueba exige lo primero.
 */
class CssNavegadoresTest extends TestCase
{
    /**
     * Ningún pseudo-selector (de una sola `:`) con prefijo de motor (`:-webkit-…`, `:-moz-…`) puede aparecer fuera de `:is(...)` en las hojas ev.
     */
    public function test_las_hojas_ev_no_usan_pseudoselectores_con_prefijo_fuera_de_is(): void
    {
        foreach (glob(public_path('css/ev/*.css')) as $archivo) {
            // Sin comentarios: pueden mencionar el pseudo-selector para explicar por qué no se usa.
            $css = preg_replace('#/\*.*?\*/#s', '', file_get_contents($archivo));
            preg_match_all('/(.{0,12})(?<!:):-(?:webkit|moz)-[a-z-]+/i', $css, $coincidencias);
            foreach ($coincidencias[1] as $antes) {
                $this->assertStringContainsString(
                    ':is(',
                    $antes,
                    basename($archivo) . ': pseudo-selector con prefijo de motor fuera de :is(...); Firefox invalidaría la regla entera.'
                );
            }
        }
    }
}
