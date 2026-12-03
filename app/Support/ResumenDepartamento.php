<?php

namespace App\Support;

use App\Models\Explora\DepartamentoDescripcion;
use Illuminate\Support\Facades\Cache;

/**
 * Resumen ligero de un departamento para la tarjeta (tooltip) del mapa de la portada.
 *
 * Reutiliza la MISMA fila que la ficha (`departamento_descripcion` + su `list_departamentos`) pero sin cargar las 16
 * secciones ni las listas 1:N: solo las columnas que la ficha pinta en #descCapital, #descPoblacion, #descClima,
 * #descTemperatura y #descExtension (ver mapplic/verMas.js, mostrarDescripcion) y el inicio de `contenido` como extracto.
 *
 * Todo sale como TEXTO PLANO (sin HTML): la tarjeta lo inserta con textContent y así no depende de que la base esté limpia.
 * El resultado se guarda en caché `explora.resumen_cache_ttl` segundos (0 = desactivada). Los departamentos inexistentes NO
 * se guardan, para que nadie llene la caché pidiendo ids inventados.
 */
final class ResumenDepartamento
{
    /** Longitud objetivo del extracto, en caracteres (sin contar la «…» final). */
    public const LONGITUD_EXTRACTO = 280;

    /**
     * Devuelve el resumen de un departamento, usando la caché si está activa.
     *
     * @param  int  $id  Id de `list_departamentos`.
     * @return array<string, string|int|null>|null Resumen, o null si el departamento no tiene descripción.
     */
    public static function obtener(int $id): ?array
    {
        $ttl = (int) config('explora.resumen_cache_ttl', 0);
        $clave = 'explora:resumen:'.$id;

        if ($ttl > 0 && is_array($guardado = Cache::get($clave))) {
            return $guardado;
        }

        $resumen = self::consultar($id);
        if ($resumen !== null && $ttl > 0) {
            Cache::put($clave, $resumen, $ttl);
        }

        return $resumen;
    }

    /**
     * Consulta la base (una fila + el nombre/capital del departamento) y arma el resumen.
     *
     * @param  int  $id  Id de `list_departamentos`.
     * @return array<string, string|int|null>|null null si no existe la descripción (misma regla que la ficha).
     */
    private static function consultar(int $id): ?array
    {
        $d = DepartamentoDescripcion::where('departamento', $id)->orderBy('id')
            ->select(['id', 'departamento', 'poblacion', 'clima', 'temperatura', 'extension', 'contenido'])
            ->with('listaDepartamento:id,nombre,capital')
            ->first();

        if (! $d) {
            return null;
        }

        return [
            'id' => $id,
            'nombre' => self::texto($d->listaDepartamento?->nombre),
            'capital' => self::texto($d->listaDepartamento?->capital),
            'poblacion' => self::texto($d->poblacion),
            'clima' => self::texto($d->clima),
            'temperatura' => self::texto($d->temperatura),
            'extension' => self::texto($d->extension),
            'extracto' => self::extracto((string) $d->contenido),
        ];
    }

    /**
     * Convierte un valor de la base en texto plano de una línea (o null si queda vacío).
     *
     * @param  mixed  $valor  Valor crudo (puede traer etiquetas HTML o entidades).
     * @return string|null Texto sin etiquetas, con entidades decodificadas y espacios colapsados.
     */
    public static function texto(mixed $valor): ?string
    {
        if ($valor === null) {
            return null;
        }
        $limpio = self::aTextoPlano((string) $valor);

        return $limpio === '' ? null : $limpio;
    }

    /**
     * Extracto del contenido HTML de la descripción: texto plano de ~{@see self::LONGITUD_EXTRACTO} caracteres.
     *
     * Se corta en el último límite de palabra y se añade «…» solo si hubo recorte. Longitud máxima: LONGITUD_EXTRACTO + 1.
     *
     * @param  string  $html  Contenido de `departamento_descripcion.contenido`.
     * @return string Extracto (cadena vacía si no hay texto).
     */
    public static function extracto(string $html): string
    {
        $texto = self::aTextoPlano($html);
        if (mb_strlen($texto) <= self::LONGITUD_EXTRACTO) {
            return $texto;
        }

        $corte = mb_substr($texto, 0, self::LONGITUD_EXTRACTO);
        // Si el carácter siguiente no es un espacio, el corte cayó dentro de una palabra: se retrocede al último espacio.
        if (mb_substr($texto, self::LONGITUD_EXTRACTO, 1) !== ' ' && ($pos = mb_strrpos($corte, ' ')) !== false && $pos > 0) {
            $corte = mb_substr($corte, 0, $pos);
        }

        return rtrim($corte, " \t,;:.-–—").'…';
    }

    /**
     * HTML -> texto plano: quita bloques de script/estilo y etiquetas (sustituyéndolas por un espacio para no pegar
     * párrafos), elimina URIs `data:` sueltas (imágenes base64), decodifica entidades y colapsa los espacios.
     *
     * @param  string  $html  Texto posiblemente con HTML.
     * @return string Texto plano de una sola línea.
     */
    private static function aTextoPlano(string $html): string
    {
        // Los bloques <script>/<style> se van con su contenido: strip_tags solo quitaría las etiquetas.
        $sinBloques = preg_replace('#<(script|style)\b[^>]*>.*?</\1>#is', ' ', $html) ?? $html;
        // Etiquetas -> espacio (</p><p> no debe pegar «fin.Inicio»). Sirve también para <img src="data:...">.
        $sinEtiquetas = preg_replace('/<[^>]*>/', ' ', $sinBloques) ?? $sinBloques;
        $texto = html_entity_decode($sinEtiquetas, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        // Una URI data: que viniera como texto (o tras decodificar entidades) tampoco debe salir.
        $texto = preg_replace('#data:[a-z]+/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=_-]*#i', ' ', $texto) ?? $texto;
        // \xC2\xA0 = espacio duro (&nbsp; decodificado): se trata como espacio normal.
        $texto = preg_replace('/[\s\x{00A0}]+/u', ' ', $texto) ?? $texto;

        return trim($texto);
    }
}
