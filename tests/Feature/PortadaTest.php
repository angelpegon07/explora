<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Pruebas de la portada de tarjetas (`GET /`) y de la reubicación del mapa en `/explora`.
 *
 * `/` ofrece dos tarjetas-enlace: «Explora» (mapa, `/explora`) y «Explorador» (administración, `/admin`). El mapa general
 * que antes vivía en `/` se sirve ahora en `/explora` y la antigua `/index.html` redirige (301) allí.
 */
class PortadaTest extends TestCase
{
    /**
     * `/` responde 200 con las dos tarjetas, sus textos y sus enlaces reales.
     */
    public function test_la_portada_muestra_las_dos_tarjetas(): void
    {
        $respuesta = $this->get('/');
        $respuesta->assertOk();
        $html = $respuesta->getContent();

        $this->assertMatchesRegularExpression('#<a [^>]*href="'.preg_quote(url('/explora'), '#').'"#', $html);
        $this->assertMatchesRegularExpression('#<a [^>]*href="'.preg_quote(url('/admin'), '#').'"#', $html);
        $respuesta->assertSee('Mapa interactivo de Colombia');
        $respuesta->assertSee('Administración de contenidos');
        $respuesta->assertSee('Administrador');
        $this->assertStringContainsString('css/portada.css?v=', $html, 'La hoja de la portada debe ir versionada');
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
