<?php

namespace Tests\Feature;

use App\Support\ResumenDepartamento;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * GET /api/v1/departamentos/{id}/resumen: datos ligeros de la tarjeta del mapa de la portada.
 *
 * Comprueba la forma del JSON, el 404 RFC 9457 y la validación del id, que el extracto sea texto plano (sin etiquetas, sin
 * `data:` y sin entidades) y corto, la caché del servidor y que no se carguen las secciones pesadas de la ficha.
 */
class ResumenDepartamentoTest extends TestCase
{
    /** Claves del resumen, en orden. */
    private const CLAVES = ['id', 'nombre', 'capital', 'poblacion', 'clima', 'temperatura', 'extension', 'extracto'];

    /** 200 con la forma documentada y valores de texto. */
    public function test_devuelve_el_resumen_con_su_forma(): void
    {
        $j = $this->getJson('/api/v1/departamentos/2/resumen')->assertOk()->json();

        $this->assertSame(self::CLAVES, array_keys($j));
        $this->assertSame(2, $j['id']);
        $this->assertNotSame('', (string) $j['nombre']);
        $this->assertNotSame('', (string) $j['capital']);
        $this->assertNotSame('', $j['extracto']);
        foreach (['nombre', 'capital', 'poblacion', 'clima', 'temperatura', 'extension', 'extracto'] as $k) {
            $this->assertTrue($j[$k] === null || is_string($j[$k]), "$k debe ser texto");
        }
    }

    /** También responde en el prefijo legado `/api` (las rutas se registran en ambas versiones). */
    public function test_tambien_responde_en_la_ruta_legada(): void
    {
        $this->getJson('/api/departamentos/2/resumen')->assertOk()->assertJsonPath('id', 2);
    }

    /** Departamento inexistente: 404 en `application/problem+json` (RFC 9457) en la v1. */
    public function test_404_rfc9457_si_no_existe(): void
    {
        $r = $this->getJson('/api/v1/departamentos/999999/resumen')->assertNotFound();
        $this->assertStringStartsWith('application/problem+json', (string) $r->headers->get('Content-Type'));
        $c = $r->json();
        $this->assertSame(404, $c['status']);
        $this->assertSame('No encontrado', $c['title']);
        $this->assertSame('/api/v1/departamentos/999999/resumen', $c['instance']);
        $this->assertStringContainsString('999999', $c['detail']);
    }

    /** Ids no numéricos o inyectados se rechazan con 404 sin error fatal ni rastro de SQL. */
    public function test_id_invalido_se_rechaza(): void
    {
        foreach (['abc', rawurlencode('2 OR 1=1'), '1234567890'] as $malo) {
            $r = $this->getJson("/api/v1/departamentos/$malo/resumen")->assertNotFound();
            $this->assertStringNotContainsString('SQLSTATE', $r->getContent());
            $this->assertStringNotContainsString('vendor/laravel', $r->getContent());
        }
    }

    /** En los 33 departamentos el extracto es texto plano: sin etiquetas, `data:`, entidades ni espacios dobles, y corto. */
    public function test_el_extracto_es_texto_plano_y_corto_en_todos_los_departamentos(): void
    {
        $con_texto = 0;
        for ($id = 1; $id <= 33; $id++) {
            $r = $this->getJson("/api/v1/departamentos/$id/resumen");
            if ($r->status() === 404) {
                continue;
            }
            $e = $r->assertOk()->json('extracto');
            $con_texto++;
            $this->assertDoesNotMatchRegularExpression('/<[^>]*>/', $e, "dep $id: etiquetas");
            $this->assertStringNotContainsString('data:', $e, "dep $id: data URI");
            $this->assertDoesNotMatchRegularExpression('/&[a-z]+;|&#\d+;/i', $e, "dep $id: entidades sin decodificar");
            $this->assertDoesNotMatchRegularExpression('/\s{2,}/u', $e, "dep $id: espacios sin colapsar");
            $this->assertLessThanOrEqual(ResumenDepartamento::LONGITUD_EXTRACTO + 1, mb_strlen($e), "dep $id: largo");
        }
        $this->assertGreaterThan(10, $con_texto);
    }

    /** Lógica del extracto con entradas controladas: etiquetas, base64, entidades, párrafos pegados y corte por palabra. */
    public function test_la_logica_del_extracto(): void
    {
        $html = '<p>Hola&nbsp;<b>mundo</b> &aacute;rbol</p><p>Segundo</p><img src="data:image/png;base64,AAAA+/=="><script>alert(1)</script><style>p{}</style>';
        $this->assertSame('Hola mundo árbol Segundo', ResumenDepartamento::extracto($html));

        // Texto largo: corta en límite de palabra, añade «…» y no supera 281 caracteres.
        $largo = str_repeat('palabra ', 100);
        $e = ResumenDepartamento::extracto('<p>'.$largo.'</p>');
        $this->assertStringEndsWith('palabra…', $e);
        $this->assertLessThanOrEqual(281, mb_strlen($e));

        // Una palabra enorme sin espacios se corta duro pero igual respeta el máximo.
        $this->assertLessThanOrEqual(281, mb_strlen(ResumenDepartamento::extracto(str_repeat('a', 1000))));

        // Texto corto: queda igual, sin «…».
        $this->assertSame('Corto.', ResumenDepartamento::extracto('<p>Corto.</p>'));
        $this->assertNull(ResumenDepartamento::texto('  <br> '));
    }

    /** La segunda lectura sale de la caché sin consultar la base, y con TTL 0 no se guarda nada. */
    public function test_cache_del_servidor(): void
    {
        config(['explora.resumen_cache_ttl' => 60]);
        $primero = $this->getJson('/api/v1/departamentos/2/resumen')->assertOk()->json();

        $consultas = 0;
        DB::listen(function () use (&$consultas) {
            $consultas++;
        });
        $segundo = $this->getJson('/api/v1/departamentos/2/resumen')->assertOk()->json();
        $this->assertSame($primero, $segundo);
        $this->assertSame(0, $consultas, 'la segunda lectura no debe tocar la base');

        // Los 404 no se guardan.
        $this->getJson('/api/v1/departamentos/999999/resumen')->assertNotFound();
        $this->assertFalse(Cache::has('explora:resumen:999999'));

        Cache::flush();
        config(['explora.resumen_cache_ttl' => 0]);
        $this->getJson('/api/v1/departamentos/2/resumen')->assertOk();
        $this->assertFalse(Cache::has('explora:resumen:2'));
    }

    /** No arma la ficha entera: pocas consultas (descripción + nombre/capital). */
    public function test_es_ligero_en_consultas(): void
    {
        config(['explora.resumen_cache_ttl' => 0]);
        $n = 0;
        DB::listen(function () use (&$n) {
            $n++;
        });
        $this->getJson('/api/v1/departamentos/2/resumen')->assertOk();
        $this->assertLessThanOrEqual(3, $n, "demasiadas consultas: $n");
    }
}
