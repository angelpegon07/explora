<?php

namespace App\Support;

use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Utilidades comunes de los listados del panel (departamentos, regiones y usuarios).
 *
 * Los tres endpoints de listado reciben los mismos parámetros (`page`, `search`, `sort`, `dir` y filtros) y devuelven el
 * mismo contrato JSON; centralizar aquí la lectura y validación evita tres copias distintas. Regla de seguridad: el orden y
 * los filtros NUNCA se interpolan en SQL tal como llegan: se traducen con una lista blanca ({@see self::orden()}).
 */
final class Listado
{
    /** Longitud máxima del texto de búsqueda (el resto se recorta). */
    private const BUSQUEDA_MAXIMA = 100;

    /** Número de página: un valor no numérico o menor que 1 vuelve a la primera. */
    public static function pagina(mixed $valor): int
    {
        return is_numeric($valor) && (int) $valor >= 1 ? (int) $valor : 1;
    }

    /** Texto de búsqueda saneado: cadena sin espacios en los extremos y de longitud acotada ('' si no es texto). */
    public static function busqueda(mixed $valor): string
    {
        return is_string($valor) ? mb_substr(trim($valor), 0, self::BUSQUEDA_MAXIMA) : '';
    }

    /** Cláusula que acompaña a cada `LIKE ?` construido con {@see self::patronLike()}; `!` es el carácter de escape. */
    public const ESCAPE_LIKE = " ESCAPE '!'";

    /**
     * Patrón LIKE con los comodines `%` y `_` del texto escrito tratados como literales.
     *
     * Se escapa con `!` (no con `\`) y la consulta debe llevar {@see self::ESCAPE_LIKE}: así funciona igual en MySQL y en
     * SQLite (el escape `\` solo es implícito en MySQL).
     */
    public static function patronLike(string $texto): string
    {
        return '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $texto).'%';
    }

    /** Dirección de orden: `desc` solo si se pide exactamente así; cualquier otro valor es `asc`. */
    public static function direccion(mixed $valor): string
    {
        return is_string($valor) && strtolower($valor) === 'desc' ? 'desc' : 'asc';
    }

    /**
     * Clave de orden validada contra una lista blanca.
     *
     * @param  list<string>  $permitidas  Claves que el cliente puede pedir.
     * @param  string  $defecto  Clave usada cuando la pedida no es válida.
     */
    public static function orden(mixed $valor, array $permitidas, string $defecto): string
    {
        return is_string($valor) && in_array($valor, $permitidas, true) ? $valor : $defecto;
    }

    /**
     * Valor de un filtro validado contra una lista blanca (`null` = sin filtro).
     *
     * @param  list<string>  $permitidos
     */
    public static function filtro(mixed $valor, array $permitidos): ?string
    {
        return is_string($valor) && in_array($valor, $permitidos, true) ? $valor : null;
    }

    /** Entero positivo de un filtro numérico (`null` si no lo es o viene vacío). */
    public static function entero(mixed $valor): ?int
    {
        return is_numeric($valor) && (int) $valor >= 1 ? (int) $valor : null;
    }

    /**
     * Contrato JSON común de los listados.
     *
     * @param  string  $clave  Nombre histórico de las filas (`departamentos`, `regiones`, `usuarios`), por compatibilidad.
     * @param  string  $filas  HTML de las filas (`<tr>…`).
     * @return array<string, mixed> `{<clave>, links, total, desde, hasta, pagina, por_pagina, orden, direccion}`.
     */
    public static function respuesta(LengthAwarePaginator $paginador, string $clave, string $filas, string $orden, string $direccion): array
    {
        return [
            $clave => $filas,
            'links' => $paginador->links('admin.partials.paginador')->toHtml(),
            'total' => $paginador->total(),
            'desde' => $paginador->firstItem() ?? 0,
            'hasta' => $paginador->lastItem() ?? 0,
            'pagina' => $paginador->currentPage(),
            'por_pagina' => $paginador->perPage(),
            'orden' => $orden,
            'direccion' => $direccion,
        ];
    }

    /**
     * Acciones de una fila del listado: icono + etiqueta visible, accesibles con teclado (Enter / Espacio).
     *
     * @param  list<array{funcion: string, etiqueta: string, icono: string, peligro?: bool}>  $acciones
     * @param  int  $id  Identificador numérico de la fila (se castea a entero: nunca texto sin validar).
     */
    public static function acciones(array $acciones, int $id): string
    {
        $html = '<td class="table-action min-w-100"><div class="ev-acciones">';
        foreach ($acciones as $accion) {
            $clase = 'ev-accion text-fade hover-primary'.(($accion['peligro'] ?? false) ? ' ev-accion--peligro' : '');
            $etiqueta = e($accion['etiqueta']);
            $html .= '<a onclick="'.$accion['funcion'].'('.$id.');" title="'.$etiqueta.'" aria-label="'.$etiqueta.'"'
                .' role="button" tabindex="0"'
                .' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click();}"'
                .' class="'.$clase.'"><i class="align-middle" data-feather="'.$accion['icono'].'" aria-hidden="true"></i>'
                .'<span class="ev-accion__texto">'.$etiqueta.'</span></a>';
        }

        return $html.'</div></td>';
    }
}
