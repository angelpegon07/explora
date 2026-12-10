<?php

namespace App\Models\Admin;

use Illuminate\Support\Facades\DB;
use Exception;

/**
 * Consultas y escrituras del panel de administración sobre regiones naturales y sus secciones (portado del proyecto «explorador»).
 *
 * NO extiende de Eloquent (no hay tabla ni columnas que mapear, y así tampoco entra en las guardas de modelos): son métodos estáticos con el constructor de consultas sobre la conexión `explora`
 * (base `explora`, tablas sin prefijo de base: la conexión ya apunta a ella). Vive en App\Models\Admin para no chocar con App\Models\Explora\* (los
 * modelos de solo lectura de la API) ni con App\Models\Pedigital\*. NO toca la base `pedigital`.
 */
class Regiones
{
    public static function GuardaeDescripcion($request)
    {
        try {

            if ($request['idRegion'] === null) {
                $respuesta = DB::connection('explora')->table('regiones')->insertGetId([
                    'nombre' => $request['nombreRegion'],
                    'departamentos' => implode(',', $request['departamentos']),
                    'descripcion' => $request['contenido'],
                    'estado' => 'ACTIVO'
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones')
                    ->where("id", $request['idRegion'])
                    ->update([
                        'nombre' => $request['nombreRegion'],
                        'departamentos' => implode(',', $request['departamentos']),
                        'descripcion' => $request['contenido'],
                    ]);

                $respuesta = $request['idRegion'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarHistoria($request)
    {
        try {
            if ($request['idHistoria'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_historia')->insertGetId([
                    'region' => $request['idRegion'],
                    'historia' => $request['contenidoHistoria']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_historia')
                    ->where("id", $request['idHistoria'])
                    ->update([
                        'historia' => $request['contenidoHistoria']
                    ]);

                $respuesta = $request['idRegion'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarGeografia($request)
    {
        try {
            if ($request['idGeografia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_geografia')->insertGetId([
                    'region' => $request['idRegion'],
                    'geografia' => $request['contenidoGeografia'],
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_geografia')
                    ->where("id", $request['idGeografia'])
                    ->update([
                        'geografia' => $request['contenidoGeografia'],
                    ]);

                $respuesta = $request['idGeografia'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarHidrografia($request)
    {
        try {
            if ($request['idHidrografia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_hidrografia')->insertGetId([
                    'region' => $request['idRegion'],
                    'hidrografia' => $request['contenidoHidrografia']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_hidrografia')
                    ->where("id", $request['idHidrografia'])
                    ->update([
                        'hidrografia' => $request['contenidoHidrografia']
                    ]);

                $respuesta = $request['idDepartamento'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }


    public static function GuardarClima($request)
    {
        try {
            if ($request['idClima'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_clima')->insertGetId([
                    'region' => $request['idRegion'],
                    'clima' => $request['contenidoClima']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_clima')
                    ->where("id", $request['idClima'])
                    ->update([
                        'clima' => $request['contenidoClima']
                    ]);

                $respuesta = $request['idClima'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarDemografia($request)
    {
        try {
            if ($request['idDemografia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_demografia')->insertGetId([
                    'region' => $request['idRegion'],
                    'demografia' => $request['contenidoDemografia']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_demografia')
                    ->where("id", $request['idDemografia'])
                    ->update([
                        'demografia' => $request['contenidoDemografia']
                    ]);

                $respuesta = $request['idDemografia'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }


    public static function GuardarEtnografia($request)
    {
        try {
            if ($request['idEtnografia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_etnografia')->insertGetId([
                    'region' => $request['idRegion'],
                    'etnografia' => $request['contenidoEtnoHistoria']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_etnografia')
                    ->where("id", $request['idEtnografia'])
                    ->update([
                        'etnografia' => $request['contenidoEtnoHistoria']
                    ]);

                $respuesta = $request['idEtnografia'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarFaunaflora($request)
    {
        try {
            if ($request['idFauFlora'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_fauna_flora')->insertGetId([
                    'region' => $request['idRegion'],
                    'fauna' => $request['contenidoFauna'],
                    'flora' => $request['contenidoFlora']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_fauna_flora')
                    ->where("id", $request['idFauFlora'])
                    ->update([
                        'fauna' => $request['contenidoFauna'],
                        'flora' => $request['contenidoFlora']
                    ]);

                $respuesta = $request['idFauFlora'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarEconomia($request)
    {
        try {
            if ($request['idEconomia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_economia')->insertGetId([
                    'region' => $request['idRegion'],
                    'economia' => $request['contenidoEconomia']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_economia')
                    ->where("id", $request['idEconomia'])
                    ->update([
                        'economia' => $request['contenidoEconomia']
                    ]);

                $respuesta = $request['idEconomia'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }


    public static function GuardarCultura($request)
    {
        try {
            if ($request['idCultura'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_cultura')->insertGetId([
                    'region' => $request['idRegion'],
                    'cultura' => $request['contenidoCultura']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_cultura')
                    ->where("id", $request['idCultura'])
                    ->update([
                        'cultura' => $request['contenidoCultura']
                    ]);

                $respuesta = $request['idCultura'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }


    public static function GuardarGastronomia($request)
    {
        try {
            if ($request['idGastronomia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_gastronomia')->insertGetId([
                    'region' => $request['idRegion'],
                    'gastronomia' => $request['contenidoGastronomia']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_gastronomia')
                    ->where("id", $request['idGastronomia'])
                    ->update([
                        'gastronomia' => $request['contenidoGastronomia']
                    ]);

                $respuesta = $request['idGastronomia'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarFestividades($request)
    {
        try {
            if ($request['idFestividad'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_festividades')->insertGetId([
                    'region' => $request['idRegion'],
                    'festividades' => $request['contenidoFestividades']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_festividades')
                    ->where("id", $request['idFestividad'])
                    ->update([
                        'festividades' => $request['contenidoFestividades']
                    ]);

                $respuesta = $request['idFestividad'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function GuardarSitios($request)
    {
        try {
            if ($request['idSitios'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_sitios')->insertGetId([
                    'region' => $request['idRegion'],
                    'sitios' => $request['contenidoSitios']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_sitios')
                    ->where("id", $request['idSitios'])
                    ->update([
                        'sitios' => $request['contenidoSitios']
                    ]);

                $respuesta = $request['idSitios'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }
    public static function GuardarReferencia($request)
    {
        try {
            if ($request['idReferencia'] === null) {
                $respuesta = DB::connection('explora')->table('regiones_referencias')->insertGetId([
                    'region' => $request['idRegion'],
                    'referencias' => $request['contenidoReferencia']
                ]);
            } else {
                $respuesta = DB::connection('explora')->table('regiones_referencias')
                    ->where("id", $request['idReferencia'])
                    ->update([
                        'referencias' => $request['contenidoReferencia']
                    ]);

                $respuesta = $request['idReferencia'];
            }
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al procesar el formulario: ' . $e->getMessage(),
            ], 500);
        }
        return  $respuesta;
    }

    public static function busquedaDescripcion($idRegion)
    {
        return DB::connection('explora')->table('regiones')
            ->where("id", $idRegion)
            ->first();
    }

    public static function busquedaHistoria($idRegion)
    {
        return DB::connection('explora')->table('regiones_historia')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaGeografia($idRegion)
    {
        return DB::connection('explora')->table('regiones_geografia')
            ->where("region", $idRegion)
            ->first();
    }

    public static function busquedaHidrografia($idRegion)
    {
        return DB::connection('explora')->table('regiones_hidrografia')
            ->where("region", $idRegion)
            ->first();
    }

    public static function busquedaClima($idRegion)
    {
        return DB::connection('explora')->table('regiones_clima')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaDemografia($idRegion)
    {
        return DB::connection('explora')->table('regiones_demografia')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaEtnografia($idRegion)
    {
        return DB::connection('explora')->table('regiones_etnografia')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaFaunaFlora($idRegion)
    {
        return DB::connection('explora')->table('regiones_fauna_flora')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaEconomia($idRegion)
    {
        return DB::connection('explora')->table('regiones_economia')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaCultura($idRegion)
    {
        return DB::connection('explora')->table('regiones_cultura')
            ->where("region", $idRegion)
            ->first();
    }

    public static function busquedaGastronomia($idRegion)
    {
        return DB::connection('explora')->table('regiones_gastronomia')
            ->where("region", $idRegion)
            ->first();
    }
    
    public static function busquedaFestividad($idRegion)
    {
        return DB::connection('explora')->table('regiones_festividades')
            ->where("region", $idRegion)
            ->first();
    }
    public static function busquedaSitios($idRegion)
    {
        return DB::connection('explora')->table('regiones_sitios')
            ->where("region", $idRegion)
            ->first();
    }

    public static function busquedaReferencia($idRegion)
    {
        return DB::connection('explora')->table('regiones_referencias')
            ->where("region", $idRegion)
            ->first();
    }

}
