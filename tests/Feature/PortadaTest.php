<?php

namespace Tests\Feature;

use App\Http\Controllers\PortadaController;
use Tests\TestCase;

/**
 * Pruebas de la portada de tarjetas (`GET /`) y de la reubicación del mapa en `/explora`.
 *
 * `/` ofrece dos opciones: «Explora» (mapa, `/explora`) y «Administrador» (`/admin`), en una de dos escenas al azar. El mapa general
 * que antes vivía en `/` se sirve ahora en `/explora` y la antigua `/index.html` redirige (301) allí.
 */
class PortadaTest extends TestCase
{
    /**
     * Las dos escenas responden 200 con las mismas opciones, textos y enlaces reales.
     */
    public function test_las_dos_escenas_muestran_las_dos_opciones(): void
    {
        foreach (PortadaController::ESCENAS as $escena) {
            $respuesta = $this->get('/?escena='.$escena);
            $respuesta->assertOk()->assertViewHas('escena', $escena);
            $html = $respuesta->getContent();

            $this->assertMatchesRegularExpression('#<a [^>]*href="'.preg_quote(url('/explora'), '#').'"#', $html);
            $this->assertMatchesRegularExpression('#<a [^>]*href="'.preg_quote(url('/admin'), '#').'"#', $html);
            $respuesta->assertSee('Descubre Colombia');
            $respuesta->assertSee('Gestiona contenidos');
            $respuesta->assertSee('Administrador');
            $this->assertStringContainsString('css/portada.css?v=', $html, 'La hoja de la portada debe ir versionada');
            $this->assertSame($escena === 'isla', str_contains($html, 'js/ev/portada-mar.js'), 'El mar solo se carga en la isla');
        }
    }

    /**
     * Sin parámetro (o con uno desconocido) la escena se elige al azar: en 60 cargas salen las dos.
     */
    public function test_la_escena_se_elige_al_azar(): void
    {
        $vistas = [];
        for ($i = 0; $i < 60; $i++) {
            $vistas[] = $this->get($i % 2 ? '/' : '/?escena=otra')->assertOk()->viewData('escena');
        }

        $this->assertEqualsCanonicalizing(PortadaController::ESCENAS, array_values(array_unique($vistas)));
    }

    /**
     * La portada no usa sesión: ni `Set-Cookie` ni archivo de sesión (está en el grupo sin sesión).
     */
    public function test_la_portada_no_emite_cookies(): void
    {
        $this->get('/')->assertOk()->assertHeaderMissing('Set-Cookie');
    }

    /**
     * El mapa se sirve en `/explora` (vista `inicio`).
     */
    public function test_el_mapa_vive_en_explora(): void
    {
        $this->get('/explora')->assertOk()->assertSee('id="mapplic"', false);
    }

    /**
     * `/index.html` redirige con 301 al mapa y conserva la consulta.
     */
    public function test_index_html_redirige_a_explora(): void
    {
        $this->get('/index.html')->assertStatus(301)->assertRedirect(url('/explora'));
        $this->get('/index.html?x=1')->assertStatus(301)->assertRedirect(url('/explora?x=1'));
    }
}
