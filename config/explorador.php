<?php

/*
|--------------------------------------------------------------------------
| Panel de administración (/admin) y módulo de estudiantes (/Explorar)
|--------------------------------------------------------------------------
|
| Portados del proyecto «explorador». Allí este archivo guardaba los enlaces a plataformas externas (el explorador antiguo y
| dos experiencias de realidad aumentada) que mostraba la pantalla de acceso. Ya no existen: el acceso es solo para el
| panel y el explorador vive en este mismo proyecto (/Explorar), por lo que esas variables de entorno (EXPLORADOR_URL,
| RA_SISTEMA_SOLAR_URL, RA_CELULA_ANIMAL_URL) YA NO SE USAN y pueden borrarse de los .env.
*/

return [

    /*
    |--------------------------------------------------------------------------
    | Roles con acceso a cada área del panel
    |--------------------------------------------------------------------------
    |
    | Los usa App\Http\Middleware\VerificarRol (`rol:panel`, `rol:contenido`, `rol:usuarios`). El rol de cada persona es el
    | `tipo_usuario` de su cuenta en pedigital (root, Administrador, Profesor, Estudiante); la comparación no distingue
    | mayúsculas. Un rol que no figure aquí (p. ej. Estudiante) no entra al panel. Un área que no exista no da acceso a nadie.
    |
    |  - panel     : entrar a /admin (tablero).
    |  - contenido : gestionar departamentos, regiones, preguntas, etnias, festividades, sitios, fauna, flora y personajes.
    |  - usuarios  : consultar la lista de cuentas (SOLO LECTURA: las cuentas se administran en pedigital).
    */
    'roles' => [
        'panel' => ['root', 'Administrador', 'Profesor'],
        'contenido' => ['root', 'Administrador', 'Profesor'],
        'usuarios' => ['root', 'Administrador'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Filas por página de la pantalla «Usuarios»
    |--------------------------------------------------------------------------
    */
    'usuarios_por_pagina' => 10,

    // Filas por página de los listados de departamentos y regiones del panel (el de usuarios usa `usuarios_por_pagina`).
    'listado_por_pagina' => 10,

];
