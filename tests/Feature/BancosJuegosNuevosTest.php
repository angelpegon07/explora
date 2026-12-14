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
        $minimos = ['Departamentos y capitales' => 24, 'Ciudades y departamentos' => 20, 'Departamentos y su croquis' => 24, 'Capitales y su croquis' => 24];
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
        // 2026-12-14: ocho categorías de 20 o más; los empates se permiten (Creación de departamentos: varios de 1886 o 1991)
        // porque juego.js nunca junta en una partida dos tarjetas a menos de `separacion`; aquí se exige que quepan 8 así.
        $minimos = ['Historia de Colombia' => 30, 'Creación de departamentos' => 32, 'Departamentos por tamaño' => 20,
            'Picos y volcanes por altura' => 20, 'Ríos por longitud' => 20, 'Capitales por altitud' => 32, 'Ciudades por población' => 20,
            'Departamentos por población' => 32];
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
            $this->assertContains($c['formato'] ?? null, ['anio', 'm', 'km', 'km2', 'hab'], "$categoria: formato");
            $this->assertIsInt($c['separacion'] ?? null, "$categoria: separacion");
            $this->assertGreaterThanOrEqual(1, $c['separacion'], $categoria);
            $this->assertNotSame('', $c['fuente'] ?? '', "$categoria: falta la fuente");
            $valores = array_column($items, 'valor');
            $this->assertCount(count($items), array_filter($valores, 'is_int'), "$categoria: valor no entero");
            // Con la separación mínima deben caber al menos 8 (Experto) y sobrar para variar entre partidas.
            sort($valores);
            $caben = 0;
            $ultimo = null;
            foreach ($valores as $v) {
                if ($ultimo === null || $v - $ultimo >= $c['separacion']) {
                    $caben++;
                    $ultimo = $v;
                }
            }
            $this->assertGreaterThanOrEqual(11, $caben, "$categoria: con la separación mínima solo caben $caben tarjetas");
        }
    }

    /**
     * Clasifica al vuelo: 6 categorías, cada una con sus grupos (3 a 5 «recipientes») y 30 tarjetas o más POR NIVEL.
     * En cada partida se sortean N grupos (3, 4 o 5 según el nivel) y se reparten T tarjetas (12, 16 o 20) de esos grupos:
     * aunque salgan los grupos con menos tarjetas, tienen que alcanzar.
     */
    public function test_clasifica_banco(): void
    {
        $banco = $this->banco('clasifica');
        $this->assertEqualsCanonicalizing(
            ['Fauna y flora', 'Cultura y lugares', 'Comidas y frutas', 'Fiestas y ritmos', 'Animales por grupo', 'Pisos térmicos'],
            array_keys($banco)
        );
        $reparto = ['Principiante' => [3, 12], 'Intermedio' => [4, 16], 'Experto' => [5, 20]];
        foreach ($banco as $categoria => $c) {
            $this->assertMatchesRegularExpression(self::PATRON_CATEGORIA, $categoria);
            $this->assertNotSame('', trim($c['consigna'] ?? ''), "$categoria: sin consigna");
            $this->assertNotSame('', trim($c['icono'] ?? ''), "$categoria: sin icono");
            $grupos = array_column($c['grupos'], 'nombre');
            $this->assertCount(5, $grupos, "$categoria: deben ser 5 grupos");
            foreach ($c['grupos'] as $g) {
                $this->assertNotSame('', trim($g['icono'] ?? ''), "$categoria: grupo {$g['nombre']} sin icono");
            }
            $this->assertSame(array_keys($reparto), array_keys($c['niveles']), "$categoria: niveles");
            $todos = array_merge(...array_values($c['niveles']));
            $this->assertCount(count($todos), array_unique(array_column($todos, 'id')), "$categoria: id repetido");
            $this->assertCount(count($todos), array_unique(array_map('mb_strtolower', array_column($todos, 'texto'))), "$categoria: texto repetido");
            foreach ($c['niveles'] as $nivel => $items) {
                $this->assertGreaterThanOrEqual(30, count($items), "$categoria / $nivel: menos de 30 tarjetas");
                $por = array_fill_keys($grupos, 0);
                foreach ($items as $i) {
                    $this->assertContains($i['grupo'], $grupos, "$categoria: grupo inválido en {$i['texto']}");
                    $this->assertLessThanOrEqual(30, mb_strlen($i['texto']), "$categoria: texto largo «{$i['texto']}»");
                    $por[$i['grupo']]++;
                }
                [$n, $t] = $reparto[$nivel];
                sort($por);
                $this->assertGreaterThanOrEqual(4, $por[0], "$categoria / $nivel: un grupo tiene menos de 4 tarjetas");
                $this->assertGreaterThanOrEqual($t, array_sum(array_slice($por, 0, $n)), "$categoria / $nivel: con los $n grupos más pequeños no alcanzan $t tarjetas");
            }
        }
    }
}
