<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Integridad de los bancos de datos de los juegos nuevos (Parejas, Ordena la historia, Clasifica al vuelo).
 *
 * El azar de cada partida depende del TAMAÑO del banco (se excluye lo de la partida anterior), y la corrección del juego
 * depende de que cada respuesta sea única e inequívoca: por eso se vigilan los mínimos y las unicidades.
 */
class BancosJuegosNuevosTest extends TestCase
{
    /** Patrón de categoría que acepta la API (ver App\Http\Requests\Concerns\ReglasDeJuego). */
    private const PATRON_CATEGORIA = '/^[\p{L}\p{N}][\p{L}\p{N} .,:;()\/¿?¡!_-]{0,99}$/u';

    /** @return array<string, mixed> */
    private function banco(string $slug): array
    {
        $ruta = dirname(__DIR__, 2)."/public/juegos/juegos/$slug/datos.json";
        $this->assertFileExists($ruta);
        $datos = json_decode((string) file_get_contents($ruta), true);
        $this->assertIsArray($datos, "$slug/datos.json no es JSON válido");

        return $datos;
    }

    public function test_parejas_banco(): void
    {
        $banco = $this->banco('parejas');
        $minimos = ['Departamentos y capitales' => 24, 'Ciudades y departamentos' => 20];
        $this->assertEqualsCanonicalizing(array_keys($minimos), array_keys($banco));
        foreach ($minimos as $categoria => $minimo) {
            $this->assertMatchesRegularExpression(self::PATRON_CATEGORIA, $categoria);
            $pares = $banco[$categoria];
            $this->assertGreaterThanOrEqual($minimo, count($pares), $categoria);
            foreach (['id', 'a', 'b'] as $campo) {
                $valores = array_column($pares, $campo);
                $this->assertCount(count($pares), array_filter($valores, fn ($v) => is_string($v) && $v !== ''), "$categoria: $campo vacío");
                $this->assertCount(count($pares), array_unique($valores), "$categoria: $campo repetido");
            }
            foreach ($pares as $p) {
                $this->assertNotSame($p['a'], $p['b'], "$categoria: pareja con textos iguales");
            }
        }
    }

    public function test_ordena_banco(): void
    {
        $banco = $this->banco('ordena');
        $minimos = ['Historia de Colombia' => 16, 'Fundación de ciudades' => 16, 'Departamentos por tamaño' => 16];
        $this->assertEqualsCanonicalizing(array_keys($minimos), array_keys($banco));
        foreach ($minimos as $categoria => $minimo) {
            $this->assertMatchesRegularExpression(self::PATRON_CATEGORIA, $categoria);
            $c = $banco[$categoria];
            $this->assertIsString($c['instruccion'], $categoria);
            $this->assertIsBool($c['mayor_primero'], $categoria);
            $this->assertNotSame('', $c['arriba'] ?? '', "$categoria: falta la etiqueta del extremo de arriba");
            $this->assertNotSame('', $c['abajo'] ?? '', "$categoria: falta la etiqueta del extremo de abajo");
            $items = $c['items'];
            $this->assertGreaterThanOrEqual($minimo, count($items), $categoria);
            $this->assertCount(count($items), array_unique(array_column($items, 'id')), "$categoria: id repetido");
            $this->assertCount(count($items), array_unique(array_column($items, 'texto')), "$categoria: texto repetido");
            $valores = array_column($items, 'valor');
            $this->assertCount(count($items), array_filter($valores, 'is_int'), "$categoria: valor no entero");
            $this->assertCount(count($items), array_unique($valores), "$categoria: valor repetido (el orden sería ambiguo)");
        }
    }

    public function test_clasifica_banco(): void
    {
        $banco = $this->banco('clasifica');
        $regiones = ['Andina', 'Caribe', 'Pacífica', 'Orinoquía', 'Amazonía'];
        $this->assertEqualsCanonicalizing(['Fauna y flora', 'Cultura y lugares'], array_keys($banco));
        foreach ($banco as $categoria => $items) {
            $this->assertMatchesRegularExpression(self::PATRON_CATEGORIA, $categoria);
            $this->assertGreaterThanOrEqual(30, count($items), $categoria);
            $this->assertCount(count($items), array_unique(array_column($items, 'id')), "$categoria: id repetido");
            $this->assertCount(count($items), array_unique(array_column($items, 'texto')), "$categoria: texto repetido");
            foreach ($items as $i) {
                $this->assertContains($i['region'], $regiones, "$categoria: región inválida en {$i['texto']}");
            }
            $porRegion = array_count_values(array_column($items, 'region'));
            foreach ($regiones as $r) {
                $this->assertGreaterThanOrEqual(6, $porRegion[$r] ?? 0, "$categoria: pocas tarjetas de $r");
            }
        }
    }
}
