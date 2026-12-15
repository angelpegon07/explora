<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Integridad de los bancos de datos de los juegos nuevos (Parejas, Ordena la historia, Clasifica al vuelo, Descubre el pueblo).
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

    /**
     * Descubre el pueblo: 3 categorías (por tipo de pregunta), 20 pueblos o más con 5 pistas o más cada uno, y preguntas de sí o no.
     * Lo esencial: en CADA categoría, dos pueblos cualesquiera responden distinto al menos a una pregunta (si no, una mesa
     * con los dos obligaría a adivinar a ciegas). Además, cada pregunta separa algo (no todos responden lo mismo), los rasgos
     * existen y son del tipo correcto, y cada pueblo tiene su ficha completa.
     */
    /**
     * Haz llegar el agua: 3 categorías por grupo de ríos, las 5 vertientes de los textos escolares y ríos con nacimiento,
     * desembocadura y dato. Cada categoría debe alcanzar para 5 tableros de Experto (10 ríos, en parejas de vertientes
     * distintas) y tener al menos dos vertientes.
     */
    public function test_agua_banco(): void
    {
        $banco = $this->banco('agua');
        $this->assertNotEmpty($banco['fuentes'] ?? [], 'falta la fuente de los datos');
        $this->assertSame(['Grandes ríos', 'Ríos de las regiones', 'Todos los ríos'], array_keys($banco['categorias']));
        $this->assertSame(['Caribe', 'Pacífico', 'Orinoco', 'Amazonas', 'Catatumbo'], array_keys($banco['vertientes']));
        foreach ($banco['vertientes'] as $nombre => $v) {
            $this->assertNotSame('', trim($v['icono'] ?? ''), "$nombre: sin icono");
            $this->assertLessThanOrEqual(10, mb_strlen($v['corto'] ?? ''), "$nombre: nombre corto largo para el borde");
        }
        $rios = array_column($banco['rios'], null, 'id');
        $this->assertCount(count($banco['rios']), $rios, 'id de río repetido');
        $this->assertCount(count($rios), array_unique(array_column($rios, 'nombre')), 'nombre de río repetido');
        foreach ($rios as $id => $r) {
            $this->assertArrayHasKey($r['vertiente'], $banco['vertientes'], "$id: vertiente desconocida");
            $this->assertContains($r['grupo'], ['grandes', 'regiones'], "$id: grupo desconocido");
            foreach (['nace', 'desemboca', 'dato'] as $campo) {
                $this->assertNotSame('', trim($r[$campo] ?? ''), "$id: sin $campo");
            }
            $this->assertLessThanOrEqual(12, mb_strlen($r['nombre']), "$id: nombre largo para la montaña");
            $this->assertLessThanOrEqual(170, mb_strlen($r['dato']), "$id: dato largo para la ficha");
        }
        foreach ($banco['categorias'] as $cat => $c) {
            $pool = array_filter($rios, fn ($r) => in_array($r['grupo'], $c['grupos'], true));
            $this->assertGreaterThanOrEqual(10, count($pool), "$cat: no alcanza para 5 tableros de Experto");
            $porVertiente = array_count_values(array_column($pool, 'vertiente'));
            $this->assertGreaterThanOrEqual(2, count($porVertiente), "$cat: necesita al menos dos vertientes");
            // Para emparejar 10 ríos de vertientes distintas, ninguna vertiente puede pasar de la mitad del grupo.
            $this->assertLessThanOrEqual(intdiv(count($pool), 2), max($porVertiente), "$cat: demasiados ríos de una vertiente");
        }
    }

    /**
     * Ruta por Colombia: 3 categorías por la forma de elegir y los 31 departamentos con límites (San Andrés no tiene límites
     * terrestres y Bogotá va dentro de Cundinamarca). Los límites deben ser recíprocos, el mapa debe estar conectado (siempre
     * hay camino), cada departamento debe existir en mapa.svg y hay viajes suficientes para los 3 niveles.
     */
    public function test_ruta_banco(): void
    {
        $banco = $this->banco('ruta');
        $this->assertNotEmpty($banco['fuentes'] ?? [], 'falta la fuente de los datos');
        $this->assertSame(['Por el mapa', 'Por su nombre', 'Por su capital'], array_keys($banco['categorias']));
        $this->assertSame(['mapa', 'nombre', 'capital'], array_column($banco['categorias'], 'modo'));
        $deptos = array_column($banco['departamentos'], null, 'id');
        $this->assertCount(31, $deptos, 'deben ser los 32 departamentos menos San Andrés');
        $this->assertArrayNotHasKey('san_andres', $deptos);
        $this->assertArrayNotHasKey('bogota', $deptos);
        $this->assertCount(31, array_unique(array_column($deptos, 'nombre')), 'nombre repetido');
        $this->assertCount(31, array_unique(array_column($deptos, 'capital')), 'capital repetida (se elige por ella)');
        $svg = file_get_contents(public_path('juegos/juegos/ruta/mapa.svg'));
        foreach ($deptos as $id => $d) {
            $this->assertStringContainsString('data-depto="'.$id.'"', $svg, "$id no está en mapa.svg");
            $this->assertContains($d['region'], ['Caribe', 'Andina', 'Pacífica', 'Orinoquía', 'Amazonía'], "$id: región desconocida");
            $this->assertNotEmpty($d['vecinos'], "$id: sin vecinos");
            [$x, $y] = $d['punto'];
            $this->assertTrue($x > 0 && $x < 349 && $y > 0 && $y < 450, "$id: punto fuera del mapa");
            foreach ($d['vecinos'] as $v) {
                $this->assertArrayHasKey($v, $deptos, "$id: vecino desconocido $v");
                $this->assertContains($id, $deptos[$v]['vecinos'], "límite no recíproco: $id → $v");
                $this->assertNotSame($id, $v);
            }
        }
        // Distancias (pasos) entre todos los pares: el mapa conectado y viajes para cada nivel (2–3, 4–5, 5–7 pasos).
        $cuenta = [];
        foreach (array_keys($deptos) as $a) {
            $dist = [$a => 0];
            $cola = [$a];
            while ($cola) {
                $x = array_shift($cola);
                foreach ($deptos[$x]['vecinos'] as $y) {
                    if (! isset($dist[$y])) {
                        $dist[$y] = $dist[$x] + 1;
                        $cola[] = $y;
                    }
                }
            }
            $this->assertCount(31, $dist, "desde $a no se llega a todos");
            foreach ($dist as $k) {
                $cuenta[$k] = ($cuenta[$k] ?? 0) + 1;
            }
        }
        $entre = fn ($min, $max) => array_sum(array_filter($cuenta, fn ($k) => $k >= $min && $k <= $max, ARRAY_FILTER_USE_KEY));
        $this->assertGreaterThanOrEqual(50, $entre(2, 3), 'pocos viajes de Principiante');
        $this->assertGreaterThanOrEqual(50, $entre(4, 5), 'pocos viajes de Intermedio');
        $this->assertGreaterThanOrEqual(20, $entre(5, 7), 'pocos viajes de Experto');
    }

    public function test_descubre_banco(): void
    {
        $banco = $this->banco('descubre');
        $this->assertNotEmpty($banco['fuentes'] ?? [], 'falta la fuente de los datos');
        $this->assertSame(['Dónde viven', 'Cómo viven', 'De todo un poco'], array_keys($banco['categorias']));
        $regiones = ['Caribe', 'Andina', 'Pacífica', 'Orinoquía', 'Amazonía'];

        $preguntas = array_column($banco['preguntas'], null, 'id');
        $this->assertCount(count($banco['preguntas']), $preguntas, 'id de pregunta repetido');
        $this->assertCount(count($preguntas), array_unique(array_column($preguntas, 'texto')), 'texto de pregunta repetido');
        // Cada pregunta se puede hacer de forma interactiva: las de territorio desde el mapa (departamento de mapa.svg, punto
        // dentro del mapa, región con sus departamentos o ficha propia) y las de cultura con el constructor (comienzo + final).
        $svg = file_get_contents(public_path('juegos/juegos/descubre/mapa.svg'));
        preg_match_all('/data-depto="([a-z_]+)"/', $svg, $m);
        $deptosMapa = array_unique($m[1]);
        $comienzos = array_column($banco['comienzos'] ?? [], null, 'id');
        $this->assertNotEmpty($comienzos, 'sin comienzos para el constructor');
        foreach ($preguntas as $id => $q) {
            if ($q['tipo'] === 'territorio') {
                $formas = array_intersect(['depto', 'punto', 'deptos', 'chip'], array_keys($q));
                $this->assertCount(1, $formas, "$id: debe tener una (y solo una) forma de tocarse en el mapa");
                foreach (array_merge(isset($q['depto']) ? [$q['depto']] : [], $q['deptos'] ?? []) as $d) {
                    $this->assertContains($d, $deptosMapa, "$id: el departamento «{$d}» no está en mapa.svg");
                }
                if (isset($q['punto'])) {
                    [$x, $y] = $q['punto'];
                    $this->assertTrue($x >= 0 && $x <= 349 && $y >= 0 && $y <= 449, "$id: punto fuera del mapa");
                    $this->assertNotSame('', trim($q['lugar'] ?? ''), "$id: paisaje sin nombre de lugar");
                }
            } else {
                $this->assertArrayHasKey($q['inicio'] ?? '', $comienzos, "$id: comienzo desconocido");
                $this->assertNotSame('', trim($q['ficha'] ?? ''), "$id: sin final para el constructor");
                $this->assertLessThanOrEqual(28, mb_strlen($q['ficha']), "$id: final largo para una ficha");
            }
        }
        foreach ($preguntas as $id => $q) {
            $this->assertContains($q['tipo'], ['territorio', 'cultura'], $id);
            $this->assertNotSame('', trim($q['grupo'] ?? ''), "$id: sin grupo");
            $this->assertMatchesRegularExpression('/^¿.+\?$/u', $q['texto'], "$id: no es una pregunta");
            $this->assertLessThanOrEqual(80, mb_strlen($q['texto']), "$id: texto largo");
            if (isset($q['region'])) {
                $this->assertContains($q['region'], $regiones, $id);
            }
        }

        $pueblos = $banco['pueblos'];
        $this->assertGreaterThanOrEqual(20, count($pueblos), 'menos de 20 pueblos (Experto pone 16 en la mesa)');
        $this->assertCount(count($pueblos), array_unique(array_column($pueblos, 'id')), 'id de pueblo repetido');
        $this->assertCount(count($pueblos), array_unique(array_column($pueblos, 'nombre')), 'nombre de pueblo repetido');
        foreach ($pueblos as $p) {
            $this->assertContains($p['region'], $regiones, $p['id']);
            $this->assertNotEmpty($p['departamentos'], "{$p['id']}: sin departamentos");
            foreach (['nombre', 'lengua', 'dato'] as $campo) {
                $this->assertNotSame('', trim($p[$campo] ?? ''), "{$p['id']}: sin $campo");
            }
            $this->assertLessThanOrEqual(22, mb_strlen($p['nombre']), "{$p['id']}: nombre largo para la tarjeta");
            // Pistas: 5 o más, distintas, cortas y sin el nombre del pueblo (si no, la pista lo delataría).
            $pistas = $p['pistas'] ?? [];
            $this->assertGreaterThanOrEqual(5, count($pistas), "{$p['id']}: menos de 5 pistas");
            $this->assertCount(count($pistas), array_unique($pistas), "{$p['id']}: pista repetida");
            foreach ($pistas as $pista) {
                $this->assertNotSame('', trim($pista), "{$p['id']}: pista vacía");
                $this->assertLessThanOrEqual(110, mb_strlen($pista), "{$p['id']}: pista larga «{$pista}»");
                $this->assertStringNotContainsStringIgnoringCase($p['nombre'], $pista, "{$p['id']}: la pista nombra al pueblo");
            }
            foreach ($p['rasgos'] as $r) {
                $this->assertArrayHasKey($r, $preguntas, "{$p['id']}: rasgo $r sin pregunta");
                // Región y departamento salen de sus campos; los rasgos son solo las demás preguntas.
                $this->assertArrayNotHasKey('region', $preguntas[$r], "{$p['id']}: $r es de región");
                $this->assertArrayNotHasKey('departamento', $preguntas[$r], "{$p['id']}: $r es de departamento");
            }
        }

        // Cada pista es de UN solo pueblo: si dos compartieran pista, la pista no ayudaría a distinguirlos.
        $todasLasPistas = array_merge(...array_column($pueblos, 'pistas'));
        $this->assertCount(count($todasLasPistas), array_unique($todasLasPistas), 'hay pistas repetidas entre pueblos');

        // Misma regla que juego.js `cumple`.
        $cumple = static function (array $p, array $q): bool {
            if (isset($q['region'])) {
                return $p['region'] === $q['region'];
            }
            if (isset($q['departamento'])) {
                return in_array($q['departamento'], $p['departamentos'], true);
            }

            return in_array($q['id'], $p['rasgos'], true);
        };

        foreach ($preguntas as $id => $q) {
            $si = count(array_filter($pueblos, static fn (array $p): bool => $cumple($p, $q)));
            $this->assertGreaterThan(0, $si, "$id: ningún pueblo responde «sí»");
            $this->assertLessThan(count($pueblos), $si, "$id: todos responden «sí»");
        }

        foreach ($banco['categorias'] as $categoria => $c) {
            $this->assertMatchesRegularExpression(self::PATRON_CATEGORIA, $categoria);
            $this->assertNotSame('', trim($c['desc'] ?? ''), "$categoria: sin descripción");
            $suyas = array_filter($preguntas, static fn (array $q): bool => in_array($q['tipo'], $c['tipos'], true));
            $this->assertGreaterThanOrEqual(10, count($suyas), "$categoria: pocas preguntas");
            $huellas = [];
            foreach ($pueblos as $p) {
                $huella = implode('', array_map(static fn (array $q): string => $cumple($p, $q) ? '1' : '0', $suyas));
                $this->assertArrayNotHasKey($huella, $huellas, "$categoria: {$p['nombre']} y ".($huellas[$huella] ?? '').' responden igual a todas las preguntas');
                $huellas[$huella] = $p['nombre'];
            }
        }
    }
}
