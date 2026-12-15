<?php

namespace App\Models\Concerns;

/**
 * Fija la conexión `explora` en los modelos de la base propia de Explora (contenido de departamentos y regiones, quiz,
 * resultados de juegos, `perfiles_explora`).
 *
 * Por qué existe: la conexión POR DEFECTO de Laravel es `pedigital` (identidad de la plataforma, SOLO LECTURA), así que un
 * modelo sin conexión explícita leería —o intentaría escribir— en la base equivocada. Los modelos de `pedigital`
 * (App\Models\Pedigital\Usuario) declaran su propia conexión y NO usan este trait.
 *
 * Por qué un método `initialize…` y no una propiedad `$connection` en el trait: PHP considera incompatible una propiedad de
 * trait que redeclara la de la clase base (`Model::$connection` es `protected $connection;` sin valor). Laravel invoca
 * automáticamente `initialize<NombreDelTrait>()` al construir cada instancia, y así el nombre queda en un solo sitio.
 */
trait UsaConexionExplora
{
    /** Nombre de la conexión de `config/database.php` donde viven las tablas de Explora. */
    public const CONEXION_EXPLORA = 'explora';

    /**
     * Laravel lo llama al instanciar el modelo (convención `initialize<Trait>`): apunta el modelo a la conexión `explora`.
     */
    public function initializeUsaConexionExplora(): void
    {
        $this->setConnection(self::CONEXION_EXPLORA);
    }
}
