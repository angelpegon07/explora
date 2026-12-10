<?php

namespace Tests\Feature;

use App\Models\Explora\PerfilExplora;
use App\Models\Pedigital\Usuario;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\RespaldaPerfiles;
use Tests\TestCase;

/**
 * Fase 12: el perfil (`/perfil`) y el portal de juegos (`/juegos`) se pintan en el SERVIDOR con la sesión de Laravel.
 *
 * Cubre: aviso sin sesión (sin formulario ni datos) y cabeceras de caché; datos correctos con sesión (nombre, login,
 * grado, avatar y lista de avatares según `avatares_max`); escape de HTML del nombre; cuenta inactiva tratada como sin
 * sesión; aislamiento entre usuarios; estado inicial de la barra del portal; y las redirecciones 301 de las URL antiguas.
 *
 * La prueba de que `/juegos` y `/juegos/` llegan a Laravel desde Apache o el servidor de desarrollo (carpetas reales)
 * está en {@see ServidorDesarrolloTest}: aquí no hay servidor HTTP, solo el kernel de Laravel.
 */
class PerfilPortalTest extends TestCase
{
    use RespaldaPerfiles;

    /**
     * Respalda los perfiles de los usuarios de prueba (se crean avatares propios en algunas pruebas).
     */
    protected function setUp(): void
    {
        parent::setUp();
        $this->respaldarPerfiles();
    }

    /**
     * Restaura `perfiles_explora` como estaba.
     */
    protected function tearDown(): void
    {
        $this->restaurarPerfiles();
        parent::tearDown();
    }

    /**
     * Inicia sesión por la API (como el navegador) y devuelve las cookies recibidas (sesión + XSRF).
     * (Mismo mecanismo que AutenticacionTest::entrar(): cada usuario tiene su propio juego de cookies.)
     *
     * @return array<string, string> Cookies por nombre.
     */
    private function entrar(string $usuario): array
    {
        $r = $this->postJson('/api/sesion', ['usuario' => $usuario, 'contrasena' => 'password']);
        $r->assertOk();
        $cookies = [];
        foreach ($r->headers->getCookies() as $c) {
            $cookies[$c->getName()] = $c->getValue();
        }
        // En el servidor real cada petición relee al usuario; en las pruebas el guard lo conserva en memoria.
        $this->app['auth']->forgetGuards();

        return $cookies;
    }

    /**
     * Pide una página reenviando las cookies de una sesión (simula el navegador de esa persona).
     *
     * @param  array<string, string>  $cookies  Cookies devueltas por {@see self::entrar()}; vacío = anónimo.
     */
    private function paginaCon(string $ruta, array $cookies = []): TestResponse
    {
        $this->app['auth']->forgetGuards();
        foreach ($cookies as $nombre => $valor) {
            $this->withUnencryptedCookie($nombre, $valor);
        }

        return $this->get($ruta);
    }

    // ------------------------------------------------------------------------------------------------ perfil

    /**
     * Lo que NO debe cargar ni usar el perfil rediseñado (ni con sesión ni sin ella).
     */
    private function assertSinRecursosAntiguos(string $html): void
    {
        foreach (['bootstrap', 'fontawesome', 'sweetalert', 'miPerfil/', 'css/style.css', 'onclick='] as $trozo) {
            $this->assertStringNotContainsString($trozo, $html, "El perfil no debe contener $trozo");
        }
        // Sin estilos en línea propios (el único `style=` es el del sprite SVG que emite el layout, 0×0 y oculto).
        $this->assertSame(1, substr_count($html, 'style="'), 'Solo el sprite del layout puede llevar style=""');
    }

    /**
     * Sin sesión: 200 con el hero de invitado y el diálogo de acceso; ni datos, ni historial, ni diálogo de avatar; sin
     * recursos antiguos; y la respuesta no se puede guardar en ninguna caché.
     */
    public function test_el_perfil_anonimo_muestra_solo_el_estado_de_invitado(): void
    {
        $r = $this->paginaCon('/perfil');
        $r->assertOk();
        $html = $r->getContent();

        $this->assertStringContainsString('id="vista-invitado"', $html);
        $this->assertStringContainsString('Tu perfil te espera', $html);
        $this->assertStringContainsString('id="dlg-login"', $html);
        $this->assertStringContainsString('id="formLogin"', $html);
        $this->assertStringContainsString('js/ev/perfil.js', $html);
        $this->assertSinRecursosAntiguos($html);

        // Nada de la vista con sesión: ni cabecera, ni estadísticas, ni historial, ni diálogos de avatar o de salida.
        foreach (['id="vista-sesion"', 'id="pf-name"', 'id="pf-grade"', 'id="hist-body"', 'id="hist-table"', 'id="st-partidas"',
            'id="dlg-avatar"', 'id="av-grid"', 'name="avatar"', 'id="dlg-salir"', 'id="btn-perfil"'] as $trozo) {
            $this->assertStringNotContainsString($trozo, $html, "El perfil anónimo no debe contener $trozo");
        }
        // Ningún dato de los usuarios de prueba (ni nombre ni login).
        $this->assertStringNotContainsString('Usuario 1', $html);
        $this->assertStringNotContainsString('usuario1', $html);

        // Datos personales: ninguna caché (ni compartida ni del navegador) debe guardar esta respuesta.
        $cache = (string) $r->headers->get('Cache-Control');
        $this->assertStringContainsString('private', $cache);
        $this->assertStringContainsString('no-store', $cache);
    }

    /**
     * Con sesión: la página trae pintados el nombre, el login, el grado (solo lectura, seleccionado), el avatar vigente
     * y tantos radios de avatar como `avatares_max`; con `Cache-Control: private, no-store`.
     */
    public function test_el_perfil_con_sesion_pinta_los_datos_del_usuario(): void
    {
        PerfilExplora::updateOrCreate(['usuario_id' => 1], ['avatar' => 7]);
        $cookies = $this->entrar('usuario1');

        $r = $this->paginaCon('/perfil', $cookies);
        $r->assertOk();
        $html = $r->getContent();

        $this->assertMatchesRegularExpression('#<h1 id="pf-name">Usuario 1</h1>#', $html);
        $this->assertMatchesRegularExpression('#<span id="pf-user">usuario1</span>#', $html);
        // Grado 6: solo esa opción está marcada, el selector es de solo lectura y no hay «Sin grado».
        $this->assertMatchesRegularExpression('#<select id="pf-grade" disabled>#', $html);
        $this->assertSame(1, preg_match_all('/<option[^>]*\bselected\b/', $this->bloqueGrado($html)));
        $this->assertMatchesRegularExpression('/<option value="6" selected>Grado 6<\/option>/', $html);
        $this->assertSame(11, preg_match_all('/<option value="\d+"/', $html));
        $this->assertStringNotContainsString('Sin grado', $html);
        // Avatar vigente en la cabecera y en el diálogo.
        $this->assertMatchesRegularExpression('#id="pf-avatar" src="[^"]*/juegos/images/avatars/7\.png"#', $html);
        $this->assertMatchesRegularExpression('#<input class="ev-sr-only" type="radio" name="avatar" value="7" checked>#', $html);
        // Estructura: estadísticas, historial, diálogos y sin el hero de invitado.
        foreach (['id="vista-sesion"', 'id="st-partidas"', 'id="hist-body"', 'id="hist-chips"', 'id="dlg-avatar"', 'id="av-save"',
            'id="dlg-salir"', 'id="salir-ok"', 'js/ev/perfil.js'] as $trozo) {
            $this->assertStringContainsString($trozo, $html);
        }
        $this->assertStringNotContainsString('id="vista-invitado"', $html);
        $this->assertStringNotContainsString('id="dlg-login"', $html);
        $this->assertSinRecursosAntiguos($html);

        // Lista de avatares = avatares_max (hoy 35): un radio por avatar, uno solo marcado.
        $max = (int) config('explora.avatares_max');
        $this->assertSame($max, preg_match_all('/type="radio" name="avatar" value="\d+"/', $html));
        $this->assertSame(1, preg_match_all('/name="avatar" value="\d+" checked/', $html));
        $this->assertStringContainsString('value="'.$max.'"', $html);
        $this->assertStringNotContainsString('name="avatar" value="'.($max + 1).'"', $html);

        $cache = (string) $r->headers->get('Cache-Control');
        $this->assertStringContainsString('private', $cache);
        $this->assertStringContainsString('no-store', $cache);
    }

    /**
     * La tabla del historial lleva el mapa slug → título del catálogo (`data-juegos`) con el que perfil.js unifica los
     * nombres de juego, y el botón «Ver más» de la paginación (oculto de inicio).
     */
    public function test_el_historial_lleva_el_catalogo_de_juegos_y_la_paginacion(): void
    {
        $html = $this->paginaCon('/perfil', $this->entrar('usuario1'))->getContent();

        $this->assertSame(1, preg_match('/<table class="pf-table" id="hist-table" data-juegos="([^"]*)"/', $html, $m));
        $mapa = json_decode(html_entity_decode($m[1], ENT_QUOTES), true);
        $this->assertSame('Navega y aprende', $mapa['laberinto'] ?? null);
        $this->assertSame('Adivina la palabra', $mapa['juego_ahorcado'] ?? null);
        $this->assertCount(count(config('juegos')), $mapa);
        $this->assertMatchesRegularExpression('/<button type="button" class="ev-btn ev-btn--secondary" id="hist-more" hidden>/', $html);
    }

    /**
     * Devuelve el HTML del `<select id="pf-grade">`.
     */
    private function bloqueGrado(string $html): string
    {
        $this->assertSame(1, preg_match('#<select[^>]*id="pf-grade".*?</select>#s', $html, $m));

        return $m[0];
    }

    /**
     * Un grado ajeno a 1..11 no marca ninguno de los once y deja «Sin grado» seleccionado.
     */
    public function test_un_grado_fuera_de_rango_deja_sin_grado(): void
    {
        $html = view('perfil.index', ['datos' => [
            'nombre' => 'Ana', 'usuario' => 'ana', 'grado' => 'Universidad', 'avatar' => 1, 'avatares' => 3,
        ]])->render();

        $this->assertMatchesRegularExpression('/<option value="" selected>Sin grado<\/option>/', $html);
        $this->assertSame(1, preg_match_all('/<option[^>]*\bselected\b/', $this->bloqueGrado($html)));
    }

    /**
     * La lista de avatares sale de la configuración, no de un número fijo en el JS: con otro tope cambia la cantidad.
     */
    public function test_la_lista_de_avatares_sigue_la_configuracion(): void
    {
        config(['explora.avatares_max' => 12]);
        $cookies = $this->entrar('usuario1');

        $html = $this->paginaCon('/perfil', $cookies)->getContent();
        $this->assertSame(12, preg_match_all('/type="radio" name="avatar" value="\d+"/', $html));
        $this->assertStringContainsString('name="avatar" value="12"', $html);
        $this->assertStringNotContainsString('name="avatar" value="13"', $html);
    }

    /**
     * Un avatar guardado fuera de 1..max (dato heredado inválido) no pide una imagen inexistente: se usa el 1.
     */
    public function test_un_avatar_fuera_de_rango_se_sustituye_por_el_1(): void
    {
        PerfilExplora::updateOrCreate(['usuario_id' => 1], ['avatar' => 99]);
        $cookies = $this->entrar('usuario1');

        $html = $this->paginaCon('/perfil', $cookies)->getContent();
        $this->assertMatchesRegularExpression('#id="pf-avatar" src="[^"]*/avatars/1\.png"#', $html);
        $this->assertStringNotContainsString('/avatars/99.png', $html);
    }

    /**
     * El nombre viene de una base externa y puede contener HTML: aparece ESCAPADO, nunca como etiqueta. Se prepara en
     * `pedigital_test` (con la conexión de escritura solo de pruebas) y se restaura al terminar.
     */
    public function test_el_nombre_con_html_aparece_escapado(): void
    {
        $this->conEscrituraEnPedigital(function ($db) {
            $fila = $db->table('users')->where('id', 3)->first(['nombre_usuario', 'grado_usuario']);
            try {
                $db->table('users')->where('id', 3)->update([
                    'nombre_usuario' => '<script>alert(1)</script> "x" \'y\' & <img src=x onerror=alert(2)>',
                    'grado_usuario' => '9',
                ]);
                $cookies = $this->entrar('usuario3');
                $html = $this->paginaCon('/perfil', $cookies)->getContent();

                $this->assertStringNotContainsString('<script>alert(1)', $html);
                $this->assertStringNotContainsString('<img src=x', $html);
                $this->assertStringContainsString('&lt;script&gt;alert(1)&lt;/script&gt; &quot;x&quot; &#039;y&#039; &amp; &lt;img src=x onerror=alert(2)&gt;', $html);
                // De paso, el grado 9 queda seleccionado.
                $this->assertMatchesRegularExpression('/<option value="9" selected>Grado 9<\/option>/', $html);
            } finally {
                $db->table('users')->where('id', 3)->update([
                    'nombre_usuario' => $fila->nombre_usuario, 'grado_usuario' => $fila->grado_usuario,
                ]);
            }
        });
    }

    /**
     * Lo mismo sobre la VISTA con datos falsos (sin base de datos): nombre y login con HTML y comillas salen escapados.
     */
    public function test_la_vista_escapa_nombre_y_login_con_datos_falsos(): void
    {
        $hostil = '"><script>alert(1)</script>\'';
        $html = view('perfil.index', ['datos' => [
            'nombre' => $hostil, 'usuario' => $hostil, 'grado' => '5', 'avatar' => 3, 'avatares' => 4,
        ]])->render();

        $this->assertStringNotContainsString('<script>alert(1)', $html);
        $this->assertSame(2, substr_count($html, '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&#039;'));
        $this->assertSame(4, preg_match_all('/type="radio" name="avatar" value="\d+"/', $html));
    }

    /**
     * Una cuenta con estado distinto de ACTIVO, aunque aún conserve la cookie de sesión, se trata como sin sesión: solo
     * el estado de invitado, sin datos. La página NO cierra la sesión ni escribe en la base (eso lo hace la API).
     */
    public function test_una_cuenta_inactiva_se_trata_como_sin_sesion(): void
    {
        $this->conEscrituraEnPedigital(function ($db) {
            try {
                $cookies = $this->entrar('usuario2');
                $this->paginaCon('/perfil', $cookies)->assertSee('id="pf-name"', false);

                $db->table('users')->where('id', 2)->update(['estado_usuario' => 'INACTIVO']);
                $perfil = $this->paginaCon('/perfil', $cookies);
                $perfil->assertOk()->assertSee('Tu perfil te espera');
                $this->assertStringNotContainsString('id="pf-name"', $perfil->getContent());
                $this->assertStringNotContainsString('id="hist-body"', $perfil->getContent());
                $this->assertStringNotContainsString('Usuario 2', $perfil->getContent());
                $this->assertStringContainsString('no-store', (string) $perfil->headers->get('Cache-Control'));

                // El portal también la trata como anónima.
                $portal = $this->paginaCon('/juegos', $cookies)->getContent();
                $this->assertFalse($this->estaOculto($portal, 'btn-iniciar'));
                $this->assertTrue($this->estaOculto($portal, 'btn-perfil'));
                $this->assertTrue($this->estaOculto($portal, 'btn-cerrar'));
            } finally {
                $db->table('users')->where('id', 2)->update(['estado_usuario' => 'ACTIVO']);
            }
        });
    }

    /**
     * Cada persona ve SOLO sus datos: A y B, con avatares distintos, no se mezclan, y la URL no admite ids (un `?id=`
     * o `?usuario=` ajeno se ignora).
     */
    public function test_un_usuario_no_ve_los_datos_de_otro(): void
    {
        PerfilExplora::updateOrCreate(['usuario_id' => 1], ['avatar' => 5]);
        PerfilExplora::updateOrCreate(['usuario_id' => 2], ['avatar' => 9]);
        $a = $this->entrar('usuario1');
        $b = $this->entrar('usuario2');

        $paraA = $this->paginaCon('/perfil?id=2&usuario=usuario2&id_usuario=2', $a)->getContent();
        $this->assertStringContainsString('<h1 id="pf-name">Usuario 1</h1>', $paraA);
        $this->assertMatchesRegularExpression('#/avatars/5\.png"[^>]*id="pf-avatar"|id="pf-avatar" src="[^"]*/avatars/5\.png"#', $paraA);
        $this->assertStringNotContainsString('Usuario 2', $paraA);
        $this->assertStringNotContainsString('usuario2', $paraA);

        $paraB = $this->paginaCon('/perfil?id=1', $b)->getContent();
        $this->assertStringContainsString('<h1 id="pf-name">Usuario 2</h1>', $paraB);
        $this->assertMatchesRegularExpression('#id="pf-avatar" src="[^"]*/avatars/9\.png"#', $paraB);
        $this->assertStringNotContainsString('Usuario 1', $paraB);
        $this->assertStringNotContainsString('usuario1', $paraB);
    }

    /**
     * Ni el hash, ni el correo, ni el token, ni el id interno salen en el HTML del perfil.
     */
    public function test_el_perfil_no_filtra_datos_internos(): void
    {
        $html = $this->paginaCon('/perfil', $this->entrar('usuario1'))->getContent();

        $this->assertStringNotContainsString('$2y$', $html);
        $this->assertStringNotContainsStringIgnoringCase('pasword', $html);
        $correo = (string) Usuario::findOrFail(1)->email_usuario;
        if ($correo !== '') {
            $this->assertStringNotContainsString($correo, $html);
        }
        $this->assertStringNotContainsString('remember_token', $html);
    }

    /**
     * El menú radial del perfil lleva Mapa y Chat a la portada y a «Juegos» sin pestaña nueva; ningún ítem es la página actual.
     */
    public function test_el_menu_radial_del_perfil_enlaza_a_la_portada_y_a_juegos(): void
    {
        foreach ([[], $this->entrar('usuario1')] as $cookies) {
            $html = $this->paginaCon('/perfil', $cookies)->getContent();
            $this->assertStringContainsString('data-ev-radial', $html);
            $this->assertStringNotContainsString('data-target="#modalOpcionesAtlas"', $html);
            $this->assertStringNotContainsString('aria-current="page" data-icon', $html);
            $this->assertMatchesRegularExpression('#id="btn_menu_juegos" class="ev-radial__item" data-icon="game" href="[^"]*/juegos">#', $html);
        }
    }

    // (El cierre de sesión → perfil con aviso se comprueba en el navegador, con la sesión real de archivo: ver
    // tests/Browser/perfil.spec.js. El almacén de sesión en memoria de PHPUnit no lo reproduce con fidelidad.)

    // ------------------------------------------------------------------------------------------------ portal

    /**
     * Devuelve la etiqueta de apertura del elemento con ese id (para inspeccionar sus atributos).
     *
     * @param  string  $html  Documento.
     * @param  string  $id  Valor del atributo id.
     */
    private function etiquetaDe(string $html, string $id): string
    {
        $this->assertSame(1, preg_match('/<[a-z0-9]+\b[^>]*\bid="'.preg_quote($id, '/').'"[^>]*>/i', $html, $m), "No se encontró #$id");

        return $m[0];
    }

    /**
     * true si el elemento lleva el atributo booleano `hidden` (el rediseño ya no usa `style="display:…"`).
     */
    private function estaOculto(string $html, string $id): bool
    {
        return preg_match('/\shidden(\s|=|>|\/)/', $this->etiquetaDe($html, $id)) === 1;
    }

    /**
     * Anónimo: «Iniciar sesión» y el aviso de invitado visibles; «Mi Perfil» y «Salir» ocultos (atributo `hidden`);
     * enlace al perfil y a la portada; siete tarjetas con su enlace; sin el antiguo modal «Selecciona el tipo de
     * juego»; caché privada y revalidable.
     */
    public function test_el_portal_anonimo_muestra_iniciar_sesion(): void
    {
        $r = $this->paginaCon('/juegos');
        $r->assertOk();
        $html = $r->getContent();

        $this->assertStringContainsString('<title>Juegos Educativos Explora</title>', $html);
        $this->assertTrue($this->estaOculto($html, 'btn-perfil'));
        $this->assertTrue($this->estaOculto($html, 'btn-cerrar'));
        $this->assertFalse($this->estaOculto($html, 'btn-iniciar'));
        $this->assertFalse($this->estaOculto($html, 'banner-invitado'), 'El aviso de invitado debe verse sin sesión');
        $this->assertStringContainsString('href="'.url('/perfil').'"', $this->etiquetaDe($html, 'btn-perfil'));
        $this->assertMatchesRegularExpression('/<a class="jv-brand" href="'.preg_quote(url('/explora'), '/').'"/', $html);

        // Una tarjeta por juego (ya no hay modal de tipos de juego ni fichas que giran).
        $this->assertSame(count(config('juegos')), substr_count($html, 'ev-card--juego'));
        $this->assertStringNotContainsString('id="myModal"', $html);
        $this->assertStringNotContainsString('puzzle-piece', $html);
        $this->assertStringNotContainsString('Selecciona el tipo de juego', $html);
        $this->assertStringNotContainsString('btn-outline-danger', $html);

        $cache = (string) $r->headers->get('Cache-Control');
        $this->assertStringContainsString('private', $cache);
        $this->assertStringContainsString('no-cache', $cache);
    }

    /**
     * Con sesión: «Mi Perfil» y «Salir» visibles; «Iniciar sesión» y el aviso de invitado ocultos, ya en el HTML (sin
     * esperar al JS).
     */
    public function test_el_portal_con_sesion_muestra_perfil_y_salir(): void
    {
        $r = $this->paginaCon('/juegos', $this->entrar('usuario1'));
        $r->assertOk();
        $html = $r->getContent();

        $this->assertFalse($this->estaOculto($html, 'btn-perfil'));
        $this->assertFalse($this->estaOculto($html, 'btn-cerrar'));
        $this->assertTrue($this->estaOculto($html, 'btn-iniciar'));
        $this->assertTrue($this->estaOculto($html, 'banner-invitado'), 'El aviso de invitado no debe verse con sesión');
        // El portal no muestra datos personales: solo el estado de la sesión.
        $this->assertStringNotContainsString('Usuario 1', $html);
        $this->assertStringNotContainsString('usuario1', $html);
        $this->assertStringContainsString('no-cache', (string) $r->headers->get('Cache-Control'));
    }

    /**
     * `/juegos/` (con barra) llega a la misma ruta de Laravel sin redirigir, y el portal carga sus recursos con URL
     * absolutas (las relativas del HTML original ya no resolverían desde `/juegos`) y enlaza a cada juego con barra final.
     */
    public function test_el_portal_responde_con_barra_final_y_usa_urls_absolutas(): void
    {
        $this->paginaCon('/juegos/')->assertOk()->assertSee('Juegos Educativos Explora');

        $html = $this->paginaCon('/juegos')->getContent();
        preg_match_all('/\s(?:src|href)="([^"]*)"/i', $html, $urls);
        foreach ($urls[1] as $u) {
            $this->assertMatchesRegularExpression('#^(https?://|\#|/$)#i', $u, "URL no absoluta en el portal: $u");
        }
        $this->assertStringContainsString(asset('juegos/juegos/laberinto').'/', $html);
        $this->assertStringContainsString(asset('js/ev/portal-juegos.js').'?v=', $html);
        $this->assertStringContainsString(asset('css/ev/portal-juegos.css').'?v=', $html);
    }

    /**
     * El portal rediseñado NO carga nada del portal antiguo ni Bootstrap (`base.css` jamás convive con él).
     */
    public function test_el_portal_no_carga_bootstrap_ni_los_recursos_antiguos(): void
    {
        $html = $this->paginaCon('/juegos')->getContent();

        foreach (['bootstrap', 'juegos/css/styles.css', 'juegos/css/clouds.css', 'librerias/aos', 'juegos/js/main.js', 'juegos/js/clouds.js', 'sweetalert2', 'iniciarSesion.js', 'anio-pie.js'] as $recurso) {
            $this->assertStringNotContainsString($recurso, $html, "El portal no debe cargar $recurso");
        }
        foreach (['fuentes.css', 'base.css', 'components.css', 'radial.css', 'portal-juegos.css', 'ui.js', 'radial.js', 'explora-api.js'] as $recurso) {
            $this->assertStringContainsString($recurso, $html, "El portal debe cargar $recurso");
        }
    }

    // ----------------------------------------------------------------------------- redirecciones y plantillas

    /**
     * Las URL antiguas redirigen (301) a las nuevas y conservan la cadena de consulta.
     */
    public function test_las_urls_antiguas_redirigen_con_301(): void
    {
        $this->get('/miPerfil.html')->assertStatus(301)->assertRedirect('/perfil');
        $this->get('/juegos/index.html')->assertStatus(301)->assertRedirect('/juegos');
        $this->get('/juegos/index.html?a=1&b=2')->assertStatus(301)->assertRedirect('/juegos?a=1&b=2');
        $this->get('/miPerfil.html?x=1')->assertStatus(301)->assertRedirect('/perfil?x=1');
    }

    /**
     * Los archivos estáticos antiguos se eliminaron (un archivo real ganaría a la ruta) y el menú de la portada enlaza
     * a `/juegos`, no a `juegos/index.html`.
     */
    public function test_los_html_antiguos_ya_no_existen_y_el_menu_enlaza_al_portal(): void
    {
        $this->assertFileDoesNotExist(public_path('miPerfil.html'));
        $this->assertFileDoesNotExist(public_path('juegos/index.html'));

        $html = $this->get('/explora')->getContent();
        $this->assertStringContainsString('id="btn_menu_juegos" class="ev-radial__item" data-icon="game" href="'.url('/juegos').'"', $html);
        $this->assertStringNotContainsString('juegos/index.html', $html);
    }

    /**
     * Las vistas nuevas no usan `{!! !!}` (salida sin escapar): todo el contenido dinámico pasa por `{{ }}`.
     */
    public function test_las_vistas_nuevas_no_usan_salida_sin_escapar(): void
    {
        foreach (['perfil', 'juegos', 'layouts'] as $carpeta) {
            foreach (File::allFiles(resource_path('views/'.$carpeta)) as $archivo) {
                $this->assertStringNotContainsString('{!!', $archivo->getContents(), $archivo->getFilename());
            }
        }
    }
}
