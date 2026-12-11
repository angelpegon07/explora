<?php

namespace App\Models\Explora;

use App\Models\Concerns\SoloLectura;
use App\Models\Concerns\UsaConexionExplora;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Base de las tablas `departamento_*` (FK `departamento` -> departamento_descripcion.id, NO list_departamentos.id).
 *
 * Columnas de las listas 1:N que el código lee de forma genérica (cada tabla solo tiene las suyas):
 *
 * @property string|null $nombre
 * @property string|null $nombre_alterno Solo en `departamento_etnografia_list`.
 * @property string|null $contenido
 * @property int|null $dep_id Alias `d.departamento as dep_id` de algunas consultas con join (no es columna).
 */
abstract class SeccionDepartamento extends Model
{
    use SoloLectura;
    use UsaConexionExplora;

    protected $hidden = ['remember_token'];

    protected $guarded = [];

    /**
     * Descripción (eje de la ficha) a la que pertenece esta sección. Se llama ficha() y no descripcion() porque
     * departamento_cultura tiene una columna `descripcion`.
     *
     * @return BelongsTo<DepartamentoDescripcion, $this> Relación N:1 hacia {@see DepartamentoDescripcion}.
     */
    public function ficha(): BelongsTo
    {
        return $this->belongsTo(DepartamentoDescripcion::class, 'departamento');
    }
}
