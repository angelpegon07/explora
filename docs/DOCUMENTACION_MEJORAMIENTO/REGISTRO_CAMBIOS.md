# REGISTRO DE CAMBIOS

> **Nota sobre las rutas.** Hasta el commit 53eee80 la aplicación estaba en `laravel/`; desde la reestructuración está en la raíz del repositorio. Las rutas de las entradas anteriores se escribieron con ese prefijo (`laravel/app/…` es hoy `app/…`). Etiqueta de recuperación previa a la reestructuración: `pre-reestructura-raiz`.

| Fecha | Hallazgo | Archivos | Descripción / motivo | Pruebas | Resultado |
|---|---|---|---|---|---|
| 2026-11-18 | Plan, Fase 0 | etiqueta Git `pre-migracion-laravel` (sobre `main`, `c29b29e`); rama `migracion-laravel` | Punto de recuperación y rama de trabajo. Sin commits; los 3 `conexion*.php` con cambios ajenos siguen sin confirmar. | — | Exitoso |
| 2026-11-18 | Plan, Fase 0 / TEC-05, CAL-01 | `laravel/` (nuevo, sin confirmar) | Esqueleto Laravel 10 (`laravel/laravel` v10.3.3, `laravel/framework` 10.50.4) instalado con Composer; clave de aplicación generada en `.env` local (ignorado por Git). | `php artisan test`: 2 de 2 pruebas del esqueleto | Exitoso |
| 2026-11-18 | Decisión de riesgo | `laravel/composer.json` (`config.policy.advisories.ignore-id`) | Por decisión expresa del responsable (alinear con pednia/ambientes en Laravel 10) se ignoran **solo** los 8 avisos de seguridad que bloqueaban la instalación; no se desactivó el control en general. | `composer install` correcto | Exitoso (riesgo aceptado, ver abajo) |

No se modificó código del sistema actual, ni la base de datos, ni credenciales.

## Riesgo aceptado: Laravel 10 con avisos sin parche
Avisos ignorados (ajustado tras el barrido: solo los **5** que afectan a 10.50.4): PKSA-yxbx-3c9s-cjt9 (inyección de salida en Concurrency), PKSA-d5tc-s1qs-h781 (XSS en página de depuración), PKSA-m5cs-t1y6-qpcs (URLs firmadas), PKSA-3r5d-mb8f-1qw9 y PKSA-mdq4-51ck-6kdq (CRLF en regla `email`). Los otros 3 que se ignoraron al inicio (PKSA-b41t-wbzk-9q51, PKSA-8qx3-n5y5-vvnd, PKSA-w7xr-vk7n-rstm) ya están corregidos en 10.50.4 y se retiraron de la lista.
Mitigaciones de diseño en este proyecto:
- `APP_DEBUG=false` fuera del entorno local (XSS en la página de depuración).
- No usar URLs firmadas temporales ni `TokenGuard` con credenciales no validadas.
- No confiar en la regla `email` para cabeceras de correo; no enviar correo con datos del usuario sin saneado propio.
- Validar archivos subidos por contenido y no solo por la regla de validación (no hay subidas hoy).
- Repetir `composer audit` en cada fase y planificar la actualización de Explora y pednia a una versión con soporte.

## Fase 0 — entorno de pruebas (2026-11-18)

| Hallazgo | Cambio | Detalle | Resultado |
|---|---|---|---|
| TEC-05, FUN-08 | Bases de prueba locales | MySQL 8.0.41 local no tenía `explora` ni `pedigital`. Se crearon `explora_test` (39 tablas, 32 FK, 33 departamentos, 1.136 preguntas) y `pedigital_test` (1 tabla, 1.672 usuarios) importando los dumps con el nombre de BD reescrito. Los sistemas reales y los dumps no se modificaron. | Exitoso |
| Privacidad | Anonimización | En ambas copias: nombre → `Usuario N`, login → `usuarioN`, correo → `uN@example.test`, `remember_token` nulo y contraseña = hash bcrypt de una clave de prueba común; `jugador` en resultados → `Jugador N`. Solo afecta las copias de prueba. | Exitoso |
| SEC-02, SEC-03 | Usuarios MySQL de mínimo privilegio | `explora_app` (todos los privilegios solo sobre `explora_test`) y `pedigital_ro` (solo `SELECT` sobre `pedigital_test`). Sus contraseñas aleatorias están únicamente en `laravel/.env` (ignorado por Git). La clave de `root` no se guardó en ningún archivo. | Exitoso |
| Plan, Fase 0 | Conexión `pedigital` | `laravel/config/database.php` (conexión de solo lectura) y `laravel/.env.example` (sin secretos). Verificado: lectura de 1.672 usuarios correcta y `CREATE TABLE` denegado. | Exitoso |

### Incidente (corregido)
Durante la verificación de la conexión `explora` ejecuté por error una sentencia `DROP TABLE list_departamentos` sobre `explora_test` (la prueba pretendía comprobar permisos y no debió incluir una sentencia destructiva). Afectó solo a la copia de pruebas. Se restauró la tabla desde el dump: 33 registros, codificación UTF-8 verificada, 39 tablas y 32 FK intactas. Lección: las comprobaciones de permisos no se harán con sentencias que puedan destruir datos.

### Advertencia para la Fase 2
**No ejecutar `php artisan migrate` con las migraciones por defecto de Laravel** sobre `explora_test`: crean `users`, `password_reset_tokens`, etc. y chocan con tablas existentes (`users`). Se sustituirán por una migración base del esquema real.

## Fase 1 — pruebas de caracterización (2026-11-18)

| Hallazgo | Archivos | Descripción | Pruebas | Resultado |
|---|---|---|---|---|
| FUN-08, CAL-01 | `laravel/tests/Characterization/LegacyEndpointsTest.php`, `laravel/tests/Legacy/serve.sh`, `laravel/tests/Legacy/harness/{conexion,conexion_pedigital}.php`, `laravel/phpunit.xml` (suite `Characterization`), `laravel/.env(.example)` (variables `LEGACY_*`) | 20 pruebas que fijan el comportamiento actual de los 8 endpoints, contra una copia temporal del legado y bases `*_test`. Se creó el usuario MySQL `legacy_test` (solo bases de prueba). Hallazgo nuevo REN-03 (ficha ≈9,8 MB). | 20/20 (con servidor); 20 omitidas (sin servidor); suite completa 22/22 | Exitoso |

No se modificó el PHP legado ni los `conexion*.php`.

## Barrido de Fases 0 y 1 (2026-11-18)

| Verificación | Resultado |
|---|---|
| Secretos (clave de `root`, claves de usuarios de prueba) en documentación o código no ignorado | Ninguno; solo en `laravel/.env` (ignorado) |
| `.env`, `vendor/`, `node_modules/` ignorados por Git | Sí |
| `composer validate` | Válido |
| `composer audit` | 5 avisos activos, todos ignorados de forma explícita; 0 sin ignorar |
| Lista de avisos ignorados | Reducida de 8 a 5 (los 3 retirados ya estaban corregidos en 10.50.4) |
| Estilo (Pint) en `tests/` y `config/database.php` | Fallaba en 3 archivos; corregido con `pint` |
| Documentación | Corregida una afirmación inexacta (SEC-07: «5 endpoints con error fatal» → 3 fatales + 3 con advertencias) |
| Pruebas | Suite completa verde tras los ajustes |

## Fase 2 — datos y modelos (2026-11-18)

| Hallazgo | Archivos (`laravel/`) | Descripción | Pruebas | Resultado |
|---|---|---|---|---|
| TEC-05 | `database/migrations/2026_11_18_000001_baseline_esquema_explora.php`; se retiraron las 4 migraciones por defecto del esqueleto | Migración base **idempotente** (crea solo las tablas que no existen; `down()` no elimina nada) generada desde el esquema real: 39 tablas, 32 FK. Las migraciones por defecto (`users`, `password_reset_tokens`, `failed_jobs`, `personal_access_tokens`) chocaban con tablas reales y se retiraron. | Sobre una BD vacía temporal: 422 elementos de esquema (columnas, tipos, nulos, valores por defecto, FK con ON DELETE, índices, collation y motor) **idénticos** a `explora_test` (0 diferencias). Sobre `explora_test`: no modificó ninguna tabla (40 = 39 + `migrations`; datos intactos). BD temporal eliminada. | Exitoso |
| TEC-01, TEC-03 | `app/Models/Explora/*` (26 clases), `app/Models/Pedigital/Usuario.php`, `app/Models/Concerns/SoloLectura.php` | Capa Eloquent con relaciones desde la BD real; modelos de contenido y `pedigital` de solo lectura; `Usuario` oculta hash/token/correo. | `tests/Feature/ModelosExploraTest.php`: 11 pruebas | Exitoso |
| FUN-08 | `tests/Feature/ModelosExploraTest.php` | Prueba de **equivalencia** con el endpoint legado en 3 departamentos (nombre, ids, clima, historia, capital y conteo de sitios, festividades, personajes, fauna, flora y etnias). | Con el servidor legado activo | Exitoso |

Suite completa: **33 pruebas, 160 aserciones, todas correctas** (22 de Fases 0–1 + 11 de modelos; las 21 que dependen del servidor legado se omiten solas sin él).

### Defecto detectado y corregido durante la fase
Las relaciones `clima` y `geografia` de `DepartamentoDescripcion` no funcionaban: la tabla tiene columnas con esos nombres y Eloquent devolvía el atributo en lugar de la relación. Se renombraron `climaDetalle()` y `geografiaDetalle()`.

### Notas
- Sanctum registra su propia migración (`personal_access_tokens`) desde el paquete; **no se ha ejecutado sobre `explora_test`** (se migró solo la ruta de la base). Se decidirá en la Fase 4.
- Siguen sin corregirse en BD: FK autorreferenciadas de `regiones_*` (DAT-02), FK ausentes (DAT-04), `fecha` como texto (DAT-03). Requieren migración de datos con autorización (propuesta pendiente).
- `app/Models/User.php` del esqueleto sigue sin uso; se reemplazará en la Fase 4.

## Revisión integral de las Fases 0–2 (2026-11-18)
Revisión con 5 agentes y correcciones aplicadas; detalle, defectos y decisiones en [REVISION_INTEGRAL_FASES_0_2.md](REVISION_INTEGRAL_FASES_0_2.md). Archivos tocados en `laravel/`: `app/Models/Explora/{DepartamentoDescripcion,SeccionDepartamento,OpcionMultiple,OpcionVerfal,Pregunta}.php`, `app/Models/Concerns/SoloLectura.php`, `database/migrations/2026_11_18_000001_baseline_esquema_explora.php`, `tests/TestCase.php`, `tests/Feature/{ModelosExploraTest,ModelosSinChoquesTest}.php`, `tests/Legacy/serve.sh`, `phpunit.xml`, `.env.example`. Resultado: 34 pruebas / 206 aserciones correctas. Correcciones de documentación en 8 archivos.

## Decisión del avatar → `perfiles_explora` (2026-11-18)

| Hallazgo | Archivos (`laravel/`) | Descripción | Pruebas | Resultado |
|---|---|---|---|---|
| SEC-01, SEC-03 (cambiarAvatar) | `database/migrations/2026_11_18_000002_crear_perfiles_explora.php`, `app/Models/Explora/PerfilExplora.php`, `tests/Feature/PerfilExploraTest.php` | El avatar se guarda en `explora` en vez de escribir en `pedigital`. Tabla nueva aditiva; sin perfil se lee el valor de pedigital (sin copiar datos). Migración ejecutada solo sobre `explora_test` (41 tablas = 39 + `migrations` + `perfiles_explora`). | 3 pruebas nuevas (fallback, prioridad sin tocar pedigital, unicidad). Suite: **37 pruebas, 214 aserciones, todas correctas** | Exitoso |

Nota de coexistencia: ver INVENTARIO_SISTEMA.md (el legado sigue escribiendo en pedigital hasta retirarlo).

## Fase 3 — lectura pública: ficha y quiz (2026-11-18)

| Hallazgo | Archivos (`laravel/`) | Descripción | Pruebas | Resultado |
|---|---|---|---|---|
| SEC-01, SEC-07, FUN-02, TEC-03 | `routes/api.php`, `app/Http/Controllers/Api/{FichaDepartamento,PreguntasDepartamento}Controller.php`, `app/Http/Resources/{FichaDepartamento,PreguntasDepartamento}Resource.php`, `app/Http/Middleware/MemoriaParaFichas.php`, `app/Exceptions/Handler.php`, `config/explora.php` | `GET /api/departamentos/{id}/ficha` y `/preguntas`: misma forma que `consultarInfo.php` / `buscarPreguntas.php`, con **lista blanca** de columnas (sin `remember_token` ni marcas de tiempo), solo ids numéricos, límite de peticiones (60/min) y JSON siempre (incluidos 404). Ids inexistentes → 404 con JSON (el legado: 200 con error o cuerpo vacío). `correcta`/`respuesta` se mantienen mientras el cliente corrija en el navegador (`QUIZ_INCLUIR_RESPUESTAS`, SEC-06). | Escritas **antes** que el código (en rojo: 9 fallaban): `tests/Contract/{Ficha,Quiz}ContractTest.php`, 15 pruebas: equivalencia campo a campo con el legado en los **33** departamentos, todas las claves que lee `verMas.js` (extraídas del propio archivo), sin columnas internas, 404 sin trazas, sin consultas en bucle, límite de peticiones | Exitoso |
| FUN-11 | `app/Http/Middleware/MemoriaParaFichas.php`, `tests/Legacy/serve.sh` | El departamento 10 pesa 46 MB y el legado agota 128 MB. El endpoint nuevo eleva el límite a 512 MB **solo en esa ruta** (pico medido 225 MB); verificado por HTTP real con `memory_limit=128M`: HTTP 200, 48,6 MB, JSON válido. El arnés del legado usa 1 GB para servir de oráculo. | Comprobación manual por HTTP; contrato del departamento 10 contra el oráculo | Exitoso (paliativo; la solución de fondo es DAT-07) |

Suite completa: **52 pruebas, 736 aserciones, todas correctas.** `APP_DEBUG=false` forzado en `phpunit.xml` (con `true` el 404 devolvía una traza con rutas: detectado al probar por HTTP).

**Sin cambiar el frontend todavía.** Los endpoints nuevos no están conectados: `verMas.js` hace `JSON.parse(response)` sobre una respuesta que el legado sirve como `text/html`; con `application/json` jQuery ya entrega un objeto y fallaría. Al conmutar (Fase 7 o un adaptador previo) hay que quitar ese `JSON.parse` y manejar el 404 JSON.

## Fase 4 — autenticación por sesión y avatar (2026-11-18)

| Hallazgo | Archivos (`laravel/`) | Descripción | Pruebas | Resultado |
|---|---|---|---|---|
| SEC-03, SEC-04, DAT-01, SEC-10 | `app/Models/Pedigital/Usuario.php` (ahora `Authenticatable`), `config/auth.php` (proveedor `usuarios`), `app/Http/Controllers/Api/{Sesion,PerfilAvatar}Controller.php`, `app/Http/Requests/{Login,CambiarAvatar}Request.php`, `app/Http/Resources/UsuarioSesionResource.php`, `app/Providers/RouteServiceProvider.php` (limitador `login`), `app/Http/Middleware/Authenticate.php`, `routes/api.php`, `config/explora.php` | `POST/GET/DELETE /api/sesion` y `PATCH /api/perfil/avatar`. **Sesión de servidor** (cookie cifrada, HttpOnly, SameSite=Lax) + **CSRF**; el usuario sale de la sesión, nunca del cliente. Login: respuesta con lista blanca de 6 campos (sin hash, correo ni token); mismo cuerpo 401 para usuario inexistente, clave errónea o cuenta inactiva; comparación bcrypt también con un hash señuelo para igualar tiempos; regeneración del id de sesión; límite 5 intentos/min por usuario+IP y 30/min por IP (429 JSON). Se respeta `estado_usuario`. El avatar valida entero 1–35, solo actúa sobre el usuario de la sesión y se guarda en `perfiles_explora` (pedigital no se toca). `Usuario::getRememberToken()` devuelve null para que cerrar sesión no escriba en pedigital. Se retiraron `App\Models\User` y `UserFactory` del esqueleto. | Escritas antes que el código (16 en rojo): `tests/Feature/AutenticacionTest.php`, 16 pruebas, 71 aserciones. Verificado además por HTTP real con cookies: 419 sin token CSRF, 401/200/422, cookie `HttpOnly; SameSite=Lax`, sesión invalidada tras cerrar | Exitoso |

### Defecto propio detectado por las pruebas y corregido
El limitador de login convertía `usuario` a texto sin comprobar el tipo: un cliente que enviara un arreglo (`usuario[]=x`) provocaba un **error 500**. Ahora usa una cadena vacía si no es texto y el formulario responde 422.

### Notas para conectar el frontend (aún no conectado)
- `iniciarSesion.js` y `miPerfil/script.js` hacen `JSON.parse(response)`: con `application/json` jQuery ya entrega un objeto. Además, el éxito/fallo llega con HTTP 200/401 (el legado siempre 200): el `error` de `$.ajax` debe leer `responseJSON.mensaje`.
- Antes del primer POST/PATCH hay que hacer `GET /api/sesion` (entrega la cookie `XSRF-TOKEN`) y enviarla en `X-XSRF-TOKEN`.
- `localStorage` deja de ser la fuente de verdad de la sesión; los endpoints de Fase 5 (historial, guardar resultado) leerán el usuario de la sesión.
- Sitio y API deben servirse desde el mismo origen (cookies `SameSite=Lax`). En HTTPS: `SESSION_SECURE_COOKIE=true`.
- Pendiente de decisión del responsable: rutas de producción (¿el sitio estático y Laravel bajo el mismo dominio?).

### Documentación del código (pedido del responsable, 2026-11-18)
Se auditó todo el código nuevo con un escáner de **presencia** de bloque (clases/métodos): **74 elementos** sin documentar → **0 en código propio**. *(Matiz: ese escáner no medía @param/@return ni la veracidad del texto; ver la revisión posterior, que los completó.)* (quedan 8 archivos de esqueleto de Laravel que no se modificaron: `EncryptCookies`, `TrimStrings`, `TrustHosts`, `TrustProxies`, `ValidateSignature`, `VerifyCsrfToken`, `RedirectIfAuthenticated`, `PreventRequestsDuringMaintenance`). Se añadió `laravel/README.md` (estructura, API, pruebas, convenciones y estándar de documentación) y todo el código de la Fase 4 se escribió documentado desde el inicio. El estándar está en el README (convención 1) y en la memoria del proyecto.

Suite completa: **68 pruebas, 806 aserciones, todas correctas** (con el servidor legado activo).

## Revisión integral de las Fases 3 y 4 (2026-11-18)

Revisión con **5 agentes independientes de solo lectura**: seguridad de autenticación (Opus), contrato de API y compatibilidad con el frontend (Opus), QA que ejecuta la suite (Sonnet), auditoría de la documentación del código (Haiku) e integridad de Git y entorno (Haiku). Los informes son salida de modelo: cada afirmación se contrastó con el código antes de actuar. Dos afirmaciones de los agentes **eran incorrectas** y se rechazaron con evidencia: que CSRF se evalúa antes que `auth` (se midió dos veces —en pruebas y por HTTP real— que sin sesión responde 401; con sesión válida y token viejo sí 419) y que `contenido` de la etnografía no es LONGBLOB (la migración lo convierte con `ALTER` y la comparación de esquema dio 0 diferencias).

### Defectos de código hallados y corregidos
| # | Origen | Defecto | Corrección | Prueba |
|---|---|---|---|---|
| 1 | Seguridad | El límite de intentos por cuenta se esquivaba cambiando de mayúsculas/acentos (la base no los distingue) o de IP | Clave normalizada (`App\Support\NormalizaLogin`) y **límite por cuenta**: 20 fallos/15 min, comprobado antes de la clave, también para usuarios inexistentes (no delata cuáles existen); un login correcto reinicia el contador | `test_el_limite_por_cuenta_*`, `test_un_login_correcto_reinicia_el_contador_de_fallos` |
| 2 | Seguridad | `TrimStrings` recortaba los espacios de `contrasena` (el legado no) | `contrasena` excluida de `TrimStrings` y de `dontFlash` | `test_la_contrasena_no_se_recorta` |
| 3 | Seguridad (confirmado con datos reales) | 1 de los 1.672 hashes es `$2a$12$`: Laravel solo reconoce `$2y$` y lo trataba como error, dejando fuera a esa persona (el legado la admitía). Las demás son `$2y$10$` | `Usuario::getAuthPassword()` normaliza `$2a$`/`$2b$` a `$2y$` (`$2x$` no). *Un primer intento con `preg_replace` fallaba porque `$2` se interpreta como referencia de grupo: lo encontró la prueba.* | `test_los_hashes_bcrypt_2a_y_2b_se_aceptan` |
| 4 | Seguridad | Una cuenta desactivada conservaba su sesión abierta (DAT-01 solo se comprobaba al iniciar sesión) | Middleware `cuenta.activa` (relee el estado en cada petición con sesión y cierra la sesión) | `test_una_cuenta_desactivada_pierde_la_sesion_abierta` |
| 5 | Seguridad | Una cuenta con hash vacío se comparaba con el hash señuelo | Una cuenta sin hash nunca es utilizable | `test_una_cuenta_sin_hash_no_puede_entrar` |
| 6 | Seguridad | Dos primeras peticiones simultáneas de avatar podían dar 500 por la clave única | `retry()` en `PerfilAvatarController` | (cubierto por unicidad en `PerfilExploraTest`) |
| 7 | Seguridad | `avatarDe()` podía devolver 0 (pediría `0.png`) | Valores < 1 → 1 | `test_un_avatar_vacio_o_cero_en_pedigital_se_sustituye_por_el_1` |
| 8 | Seguridad | CORS abierto (`*`); `SESSION_SECURE_COOKIE` ausente de la plantilla; `.env.*` no ignorado | CORS solo mismo origen (`CORS_ALLOWED_ORIGINS`), variables documentadas en `.env.example`, `.env.*` ignorado (salvo `.env.example`); permisos `600` en `.env` y `700` en las sesiones | — |
| 9 | Documentación | `EtnografiaItem` heredaba `update_at`, pero su tabla usa `updated_at` | Hereda de `SeccionDepartamento`; documentadas las 5 listas que sí usan `update_at` | cubierto por la comparación de esquema |
| 10 | QA | La prueba de cuenta inactiva se omitía en silencio sin credencial de pruebas | Ahora **falla** con un mensaje claro | — |
| 11 | QA | El `tearDown` borraba perfiles de los usuarios de prueba sin restaurarlos | Trait `RespaldaPerfiles` (respalda y restaura) | — |
| 12 | Documentación | 15 textos inexactos (cifras de modelos, comentarios obsoletos, README) | Corregidos; README con variables de entorno, límites, 401/419, `cuenta.activa` | — |
| 13 | Documentación | 27 relaciones/métodos sin `@return` descriptivo y 65 pruebas sin docblock | Añadidos (Pint elimina los `@return` que solo repiten el tipo, así que se escriben con descripción) | — |

### Pruebas nuevas (11) y cifras reales
Regeneración del id de sesión, CSRF del cierre de sesión, límite por cuenta (con cambio de IP y mayúsculas), límite por cuenta para usuarios inexistentes, reinicio del contador, contraseña sin recorte, cuenta desactivada con sesión abierta, cuenta sin hash, hashes `$2a$`/`$2b$`, bordes del avatar, avatar 0, y el corte a la petición 61 del límite de lectura. **Suite completa: 80 pruebas, 983 aserciones, todas correctas** (ejecutada con el servidor legado activo; sin residuos: `perfiles_explora` vacía, `resultado_juegos` con su fila original, todos los usuarios ACTIVO). Contract: 522 aserciones (no 512).

### Pendiente / decisiones
Ver [GUIA_CONMUTACION_FRONTEND.md](GUIA_CONMUTACION_FRONTEND.md) (11 pasos y riesgos: NAT en colegios, proxy inverso, cabeceras y HTTPS). Siguen abiertos: SEC-04 y SEC-03 en el legado hasta retirar `iniciarSesion.php`/`cambiarAvatar.php`/historial/guardar resultado; prueba negativa de la guarda de `TestCase`; pruebas de navegador. Git: confirmar siempre por ruta (nunca `-A`), revisar `git diff --cached --name-only` y repetir `git add -A --dry-run` antes del commit.

## Fase 5 — juegos: resultados, ranking e historial (2026-11-18)

| Hallazgo | Archivos (`laravel/`) | Descripción | Pruebas | Resultado |
|---|---|---|---|---|
| SEC-01, SEC-03, SEC-05, SEC-06, FUN-09, FUN-01 (parcial) | `routes/api.php`, `app/Http/Controllers/Api/{ResultadoJuego,Ranking,Historial}Controller.php`, `app/Http/Requests/{GuardarResultado,Ranking}Request.php`, `app/Http/Requests/Concerns/ReglasDeJuego.php`, `app/Providers/RouteServiceProvider.php` (limitador `resultados`), `config/explora.php` | `POST /api/resultados`, `GET /api/ranking` y `GET /api/historial`. **Identidad desde la sesión** (el id de usuario, nombre, grado y avatar del cuerpo se ignoran si hay sesión); **modo invitado conservado** (FUN-09) con datos estrictos y 10 partidas/min por IP; listas cerradas para `juego` y `nivel` (los 8 juegos y 4 niveles reales, extraídos de `juegos/`), categoría y nombre sin HTML ni comillas, puntaje 0–1000 y tiempo 0–14400 s; ranking público con solo 5 campos (sin `id_usuario`); historial solo del usuario de la sesión (ignora `?id_usuario=`), orden por `id` descendente y máx. 500 filas; `fecha` en el formato del legado. Sin SQL concatenado. | Escritas antes que el código (17 en rojo): `tests/Feature/JuegosTest.php`, 19 pruebas, incluida la equivalencia de ranking e historial con el legado. Verificado por HTTP real con cookies y CSRF (9 pasos) | Exitoso |

### Decisiones y límites (para el responsable)
- **Honestidad del puntaje (SEC-06): límite aceptado.** El navegador calcula puntaje y tiempo; el servidor solo descarta valores imposibles. Evitar el fraude exige mover la lógica de los juegos al servidor (fuera del alcance de esta migración).
- **Las peticiones inválidas también cuentan para el límite** de 10/min (el límite se evalúa antes de validar): es deliberado contra el abuso; la prueba rota la IP para probar la validación.
- **Datos existentes sin sanear:** la validación protege las filas nuevas. Las filas ya guardadas por el legado pueden contener HTML (SEC-05); el cliente debe escapar al mostrarlas (Fase 7) y una limpieza de datos requeriría autorización.
- **`fecha` sigue siendo texto** (`d-m-Y H:i:s`, UTC): cambiarla a `datetime` es una migración de datos (DAT-03).
- **Grado vacío:** las cuentas sin grado (p. ej. profesores) se guardan con grado vacío; el ranking mostraría «° Grado».
- **Zona horaria:** el legado usó la del servidor (UTC en la copia de pruebas); producción por confirmar (PV).

Suite completa: **99 pruebas, 1.096 aserciones, todas correctas** (con el servidor legado activo). Sin residuos en las bases de prueba.

## Fase 6 — aplazada por decisión del responsable (2026-11-18)
No se implementa nada. El chat con IA y el corrector se tratarán en un trabajo aparte enfocado solo en IA; el legado (`chat.php`, `chat copy.php`, `corrector.html`) no se modifica. Riesgos que quedan abiertos y se aceptan de forma explícita: SEC-02 (credenciales en `chat.php` y `chat copy.php`), SEC-08, SEC-11, FUN-03, FUN-04, FUN-05. Resumen del trabajo futuro, con lo que ya se sabe y las decisiones pendientes: [PENDIENTE_TRABAJO_IA.md](PENDIENTE_TRABAJO_IA.md).

## Fase 7 — conmutación segura del frontend a la API Laravel (2026-11-19)

Organización (pedido del responsable): el líder (Opus) diseñó, revisó cada diff y ejecutó las suites; los lotes de código los escribió **Sonnet** y la exploración la hizo **Haiku**, sobre archivos disjuntos. **Esta fase no tocó** los 3 `conexion*.php` (siguen con los cambios ajenos sin confirmar que ya tenían antes de empezar el proyecto) ni el chat. Alcance acordado: «conmutación segura»; Vite, librerías, Mapplic y medios van a la Fase 7B.

| Lote | Archivos | Descripción | Resultado |
|---|---|---|---|
| A. Infraestructura | `laravel/servidor-desarrollo.php`, `.htaccess` (raíz), `laravel/.htaccess`, `laravel/public/.htaccess`, `DOCUMENTACION_MEJORAMIENTO/.htaccess`, `mapplic/php/.htaccess`, `juegos/php/.htaccess`, `laravel/config/explora.php` + `RouteServiceProvider` (límite `API_POR_MINUTO`, 300), `laravel/tests/Feature/ServidorDesarrolloTest.php`, `DESPLIEGUE_APACHE.md` | Sitio y API en el **mismo origen**; 410 a los 7 PHP sustituidos (sin distinguir mayúsculas ni por `PATH_INFO`), 404 a `laravel/`, `.git`, documentación, `conexion*.php` y otros `.php`; el router **nunca devuelve `false` ante un segmento PHP** (así `php -S` no ejecuta el legado con sus credenciales); con `EXPLORA_SOLO_BD_PRUEBA=1` aborta si las bases no son `*_test`. | 19 pruebas PHPUnit; `.htaccess` **sin probar con un Apache real** (no hay Apache en este equipo) |
| B. Cliente común | `js/explora-api.js` | `window.ExploraApi` (URL desde cualquier profundidad, CSRF leído de la cookie en cada petición, errores unificados, sincronización de sesión, `escaparHtml`, `avatarValido`). Sin `innerHTML`/`eval`; el token no se guarda. | Revisado por el líder |
| C. Fichas y quiz | `mapplic/verMas.js`, `mapplic/js/quiz.js`, `mapplic/quiz.css` y las 6 páginas raíz | Sin `JSON.parse`; en error se cierra la carga y se avisa; ids validados como enteros; quiz con botones reales, foco, `aria-live`, primer clic bloquea (corrige el doble conteo) y una sola llamada a preguntas; aviso claro en las 5 páginas sin selector de departamento; `lang="es"`. El contenido editorial sigue insertándose como HTML por diseño. | Playwright |
| D. Sesión y perfil | `mapplic/js/iniciarSesion.js`, `miPerfil/script.js`, `miPerfil.html`, `juegos/index.html` | Login/cierre por la API (DELETE), `tipo_modal` eliminado, historial sin `id_usuario` y con `textContent`, avatar por PATCH con avatares accesibles, aviso «Debe iniciar sesión». | Playwright |
| E. Juegos | `juegos/js/terminar_juego.js` y las 7 páginas de juegos | Guardar con los nombres nuevos (invitado envía nombre/grado/avatar), ranking con `createElement`/`textContent` y avatar validado, modal compatible con Bootstrap 4 y 5, errores visibles. | Playwright |
| F. Pruebas en navegador | `laravel/package.json`, `package-lock.json`, `playwright.config.js`, `laravel/tests/Browser/*` | 36 pruebas: bloqueos, sesión, ficha, quiz, perfil, juegos y XSS con filas hostiles sembradas; abortan si las bases no son `*_test`; limpian lo que crean. | 36/36 |

### Verificación (cifras reales)
- **PHPUnit:** 118 pruebas, 1.136 aserciones, todas correctas (con el servidor del legado activo).
- **Playwright:** 36 de 36, **dos ejecuciones completas seguidas** (1,8 min cada una) tras la última corrección; antes, 35 de 35 en tres ejecuciones. Sin residuos en las bases de prueba y sin puertos abiertos.
- **Prueba de mutación:** al quitar el bloqueo de opciones de `quiz.js`, la prueba del doble clic falla (esperado 1, recibido 2); restaurado, pasa. La prueba original era débil (podía pulsar una opción incorrecta) y se reescribió con un cuestionario controlado.
- **Revisión del líder:** sin sumideros HTML con datos de usuarios (`.html()` solo con textos fijos o contenido editorial), sin llamadas a los PHP legados en el frontend (salvo chat y corrector, fuera de alcance), `node --check` en todo el JS, y sin cambios nuevos en `chat.js`, `corrector.html`, `chat.php`, `chat copy.php` ni los `conexion*.php` (estos tres conservan los cambios ajenos sin confirmar de siempre).

### Incidencias y decisiones durante la fase
1. **Límite de uso de los agentes:** los lotes C, D y E se cortaron sin guardar ediciones; se retomaron con sus instrucciones originales tras restablecerse el límite.
2. **El Google Chrome del sistema desapareció** del equipo a mitad de la fase (no lo tocó el proyecto) y las pruebas de navegador dejaron de arrancar. Se consultó al responsable; Playwright no maneja el Firefox instalado y **Playwright 1.65 no soporta macOS 13 con ningún navegador**, por lo que se **fijó `@playwright/test` en 1.60.0** y se descargó su Chromium a `~/Library/Caches/ms-playwright` (fuera del repo). *Nota honesta: la descarga ocupó ≈565 MB en caché (incluye el «headless shell»), más de los ≈150 MB estimados.* La configuración ya no depende del Chrome del sistema.
3. **Defecto real del modal de avatares:** Bootstrap 4 ignora `hide()` mientras el modal aún se abre; elegir un avatar enseguida lo dejaba abierto sobre «Guardar». Se añadió `cerrarModalAvatar()` (reintenta al terminar de abrirse). Una prueba intermitente que seguía fallando resultó ser una **carrera de la propia prueba** (Bootstrap mueve el foco al modal al terminar de abrirse; si ocurre entre el `focus()` y el `Enter`, la tecla no llega a la opción): ahora espera el evento `shown.bs.modal`. 6 ejecuciones seguidas sin fallos.
4. **Prueba «sin cookie XSRF»:** una respuesta tardía del historial volvía a emitir la cookie después de borrarla (carrera de la prueba); ahora espera a que termine la red y borra la cookie justo antes de guardar.
5. **Límite de peticiones:** el límite de lectura pasó de 60 a 300 por minuto (`API_POR_MINUTO`) porque un aula comparte IP y cada página sincroniza la sesión al cargar.

### Límites y pendientes
Solo se probó en **Chromium** (no Firefox ni Safari). Los `.htaccess` no se probaron con un Apache real. Sitio en subdirectorio: el cliente lo soporta, el servidor no. Nombre del juego «laberinto» en minúsculas se conserva (renombrarlo partiría los rankings existentes). Fase 7B (Vite, unificar Bootstrap/jQuery/Font Awesome, Mapplic, medios de 11 MB) y el retiro definitivo de los PHP legados quedan pendientes; el despliegue real requiere autorización aparte.

## Fase 7B (parcial, 2026-11-19)
- **Font Awesome:** de ~83 MB a ~3 MB (solo `css/` y `webfonts/`; sin js/svgs/sprites/metadata/less/scss). banderas-color usa la copia de `juegos/librerias/fontawesome`.
- **Mapplic:** `mapplic_vertientes.js` fusionado en `mapplic_generico.js` con la opción `variante: 'vertientes'` (sin id `contenido_texto` ni títulos en mayúsculas). `.load(fn)` → `.on('load', fn)` (compatibilidad jQuery 3).
- **jQuery:** páginas raíz, `miPerfil.html` y `juegos/index.html` pasan de 1.11.3 a 3.5.1 (`bootstrap/jquery.min.js`); se borra `js/jquery.min.js`.
- **Pruebas:** `laravel/tests/Browser/mapas.spec.js` (6 páginas de mapas: sin errores de JS y abre un lugar). Playwright: 42 pruebas. Corregido un error de JS previo en `index.html` (`.mapplic-levels` nulo).
- **Pendiente:** GIF/MP4 (~200 MB; faltan herramientas para redimensionar: `sharp` denegado), Bootstrap 4/5 por grupo, Vite.
- **Medios (7B, cierre):** 16 GIF >1 MB convertidos a WebP animado (640 px; 800 px en laberinto): 169 MB → 47 MB, mismos fotogramas; 4 sin referencia eliminados (`normal`, `saludando`, `nave`, `nave_lenta`); referencias actualizadas. `mapplic/images/loader.gif`, `fantasma.gif` y `mario.gif` se conservan. `ventana_mundo.mp4` recodificado (H.264 CRF 30, audio 64 kbps, faststart): 30,8 MB → 19,0 MB, misma duración y resolución (640x360).
- **Bootstrap:** laberinto usa `juegos/librerias/bootstrap-5.3` (5.3.5) y se borra su copia 5.3.0. banderas-color (4.6.2) y las páginas raíz (4.5.2) se mantienen: son dos generaciones con CSS propio distinto.
- **Pruebas:** `recursos.spec.js` (11 páginas sin 4xx/5xx). Playwright: 53. Defecto previo: laberinto pide `css/perdio_gano.png`, que nunca existió (exento en la prueba).
- **Build ligero:** `laravel/build-sitio.mjs` (`npm run build:sitio`) genera `dist/` minificando JS/CSS con el esbuild de Vite, sin módulos ni cambios en HTML; el router acepta `EXPLORA_RAIZ_SITIO` y las 53 pruebas pasan también contra `dist/`. Migrar a módulos ES/Vite completo queda descartado por riesgo.
- **Fuera de alcance / pendiente:** Firefox/Safari, Apache real.

## Fase 9 — Cimientos Blade: `laravel/public` como único documento raíz (2026-11-19)
- **Movimiento (`git mv`, historial conservado):** las 8 páginas HTML, los 6 JSON de datos y las 25 carpetas del sitio (`bootstrap css driver fontawesome fonts images img js jsons juegos lineaTiempo maps* mapplic miPerfil multimedia sounds sweetalert ViajaPED`) pasan de la raíz a `laravel/public/`, con la misma estructura relativa (las referencias `../` siguen resolviendo) y sin tocar el contenido de ninguna página. El PHP legado (`mapplic/php`, `juegos/php`, incluido `chat.php`) se movió con su carpeta; el chat sigue activo y no se arregla aquí. Los `conexion*.php` se movieron igual que el resto (sin tocar su contenido).
- **Apache:** `laravel/public/.htaccess` fusiona las reglas de seguridad de la raíz (sin listado ni MultiViews, 404 a `.git`/`.env`, deniega `conexion*.php` y `sql|gz|zip|md|sh|lock|log|bak`), añade `DirectoryIndex index.html index.php` y conserva el front controller de Laravel. Se elimina `/.htaccess` (la regla `RewriteRule ^api …` y el `Require all granted` ya no tienen sentido). `DOCUMENTACION_MEJORAMIENTO/.htaccess` y `laravel/.htaccess` se conservan como defensa en profundidad. Hallazgo: con `AllowOverride All` en una carpeta PADRE, Apache leería `laravel/.htaccess` (`Require all denied`) y bloquearía todo el sitio; `DESPLIEGUE_APACHE.md` indica conceder `AllowOverride All` solo sobre `laravel/public`.
- **`laravel/servidor-desarrollo.php`:** docroot por defecto `laravel/public`; sirve `index.html` en `/` y en carpetas (`php -S` preferiría `index.php`), redirige 301 las carpetas sin «/»; se retiró el bloqueo por nombre de carpeta (`laravel`, documentación, `node_modules`), que ya no pueden existir bajo el docroot. Conserva el resto de protecciones.
- **Pruebas/herramientas:** `playwright.config.js` (`EXPLORA_RAIZ_SITIO` por defecto `public`), `ServidorDesarrolloTest` (docroot nuevo; casos: `/` sirve index.html, carpetas, `/.htaccess`, `/.env`, `/index.php` sin fuente, `/laravel/.env`, `/vendor/…`, `/storage/…` → 404), `FichaContractTest` (`public/mapplic/verMas.js`), `tests/Legacy/serve.sh` (copia desde `public/`). Nuevo `laravel/pint.json` que excluye el PHP legado movido bajo `public/` (si no, Pint lo reformateaba).
- **Build ligero retirado:** se eliminan `laravel/build-sitio.mjs`, el script `build:sitio` y `dist/` del `.gitignore` (la minificación pasará a Vite). `.gitignore` ignora `graphify-out/` y `graphify-out-laravel/`.
- **Documentación:** `DESPLIEGUE_APACHE.md`, `PROPUESTA_DESPLIEGUE.md`, `ARQUITECTURA_ACTUAL.md`, `laravel/README.md` y `PLAN_MIGRACION_BLADE.md` (layouts, parciales y rutas web de la Fase 9 se posponen a la Fase 10).
- **Pruebas:** `php artisan test` 130 de 130 (con el oráculo legado en :8081); `npm run test:e2e` 53 de 53; `pint --test` correcto; comprobación manual con `php -S` y con Apache 2.4.68 sin PHP (ver `DESPLIEGUE_APACHE.md`).

## Fase 10 — Mapas temáticos: una vista Blade para 5 páginas (2026-11-20)
- **Nuevo:** `laravel/config/mapas.php` (un arreglo por mapa, clave = slug), `MapaTematicoController` (un método `__invoke`), `resources/views/layouts/sitio.blade.php`, parciales en `resources/views/partials/` (mapa-contenedor, panel-contenido, chat, modal-pantalla-completa, modal-tipo-mapa, multimedia, menu-circular, menu-accesibilidad, final; pensados para reutilizarse en `index` en la Fase 11), `resources/views/mapas/{tematico,estilos,dato-interes}.blade.php` y `public/js/mapa-tematico.js` (JS inline idéntico entre páginas, parametrizado por `window.EXPLORA_MAPA` impreso con `@json` y banderas `JSON_HEX_*`). Todas las URL de recursos usan `asset()`; todo dato dinámico va con `{{ }}` (no hay `{!! !!}`). El argumento de `iniciarTour()` pasa por `Js::from()`.
- **Rutas:** `GET /{slug}` restringido por `where` a los 5 slugs de `config/mapas.php` (otros -> 404 de Laravel) y `GET /{slug}.html` -> 301 a `/{slug}` (conserva la consulta; el hash lo conserva el navegador). `seleccionarTipoMapa()` de `general.js` NO se cambió (lo comparte `index.html`) y funciona por la redirección.
- **Eliminados (`git rm`):** `public/{climatico,coordilleras,etnias,parques_naturales,vertientes}.html` (un archivo estático gana a una ruta).
- **Servidor de desarrollo:** `servidor-desarrollo.php` entrega a Laravel las rutas que no existen en disco (como el `RewriteRule` de Apache), quita la barra final con 301 y aplica la guarda de bases `_test` a TODA petición que llegue a Laravel (antes solo `/api`). Se conservan todas las protecciones (400, ocultos, `.php`, extensiones sensibles, fuera de la raíz).
- **Correcciones respecto al original (admitidas):** título de coordilleras «Mapa de Cordilleras de Colombia» (decía «Coordilleras»); bloque `#final` (derrota) añadido a coordilleras (omisión); desaparece el texto suelto «iv>» de vertientes (visible dentro del modal de tipo de mapa) y un `</div>` sobrante que lo acompañaba.
- **Conservado a propósito (no se «arregla» aquí):** opciones de Mapplic idénticas (incl. `startScale/minZoom/maxZoom`); `.modal-body.quizmodal` anidado en 4 de las 5 páginas (`quiz_anidado` en la config); un `</div>` de más tras `#contenedorVideo` en todas; reglas CSS repetidas con otros valores (30/70 gana a 20/80).
- **Pruebas:** `MapasTematicosTest` (33), `ServidorDesarrolloTest` ampliado, `mapas.spec.js` con rutas nuevas, modal de tipo de mapa, redirección y dato de interés, `recursos.spec.js` con las 5 páginas. Compuerta de equivalencia: `php tests/Equivalencia/comparar-paginas.php` (ver README). Resultados: `php artisan test` 166 de 166 (con el oráculo legado en :8081; antes 130), `npm run test:e2e` 61 de 61 (antes 53), `pint --test` correcto, compuerta de equivalencia OK, y comprobación manual con `php -S` (`/climatico` 200, `/climatico.html` 301, `/vertientes` 200, `/inexistente` 404 de Laravel, `/api/sesion` 401).


## Fase 11 — Portada (`index`) en Blade y cierre de pendientes de la Fase 10 (2026-11-20)
- **Nuevo:** `InicioController` (`__invoke`), vista `resources/views/inicio.blade.php`, parciales `ficha-departamento` (el `#modal_sitios` COPIADO TAL CUAL, con sus ids duplicados heredados), `lightbox-imagen`, `test-quiz` (portada) y `test-aviso` (mapas), y los JS `public/js/mapa-comun.js` (acordeón, modal de pantalla completa, pestañas de la ficha, visores de video/imágenes, accesibilidad, ocultar niveles), `public/js/inicio.js` (init de Mapplic con las opciones exactas de la portada, vuelo del búho, visor ampliado) y `mapa-tematico.js` (ahora solo el dato de interés y el init de Mapplic temática). Los datos del JS llegan por `window.EXPLORA_MAPA` con `@json` + banderas `JSON_HEX_*`. Sin `{!! !!}`.
- **Layout:** secciones `hojas_orden` (orden de `utilidad.css`/`general.css`/icono por página: la portada los carga al revés que los mapas) y `script_mapplic` (la portada usa `mapplic.js`, los mapas `mapplic_generico.js`). Parciales parametrizados sin cambiar los mapas: `chat` (`chatCompleto`) y `modal-pantalla-completa` (`relleno`).
- **Rutas:** `GET /` -> `InicioController`; `GET /index.html` -> 301 a `/` (conserva la consulta). `public/.htaccess`: `DirectoryIndex index.php index.html` (`/` lo atiende Laravel; `/juegos/` sigue con su index.html). `servidor-desarrollo.php`: la raíz `/` se delega en Laravel (con la guarda de bases `_test` y el resto de protecciones intactas).
- **Eliminados (`git rm`):** `public/index.html` y la vista sin uso `resources/views/welcome.blade.php`.
- **Pendientes de la Fase 10 cerrados:** `.modal-body.quizmodal` unificado en coordilleras, etnias, parques_naturales y vertientes (clave `quiz_anidado` eliminada de `config/mapas.php`); `</div>` sobrante tras `#contenedorVideo` eliminado. Medición con Playwright (1366x768, etnias, ventana del test): el modal no cambia (800x685 en x=283,y=42); el `.quizmodal` exterior (798x538) ya no envuelve a otro interior (766x538, con 16 px de relleno a cada lado): el único cambio visible es que el texto del aviso gana 16 px de ancho por lado (h2 de 734 a 766 px; misma altura, 115 px). Los cuatro mapas quedan idénticos a climatico.
- **Enlaces:** `seleccionarTipoMapa()` de `general.js` usa URL absolutas sin `.html` (`/`, `/climatico`, `/vertientes`…; las redirecciones 301 `*.html` quedan para marcadores viejos); `miPerfil.html`, `miPerfil/script.js`, `quiz.js` y `juegos/index.html` apuntan a `/`. Los `../../index.html` de `juegos/juegos/*` resuelven al menú de juegos y NO se tocaron.
- **Diferencias admitidas frente al original de la portada:** JS inline extraído, URL absolutas con `asset()`, bloque condicional de IE (código muerto de IE < 9) descartado, `</div>` sobrantes eliminados (el original tenía DOS: tras el modal de tipo de mapa, por el comentario de volcanes, y tras `#contenedorVideo`) y espacio antes de `/>` normalizado. En vertientes la ocultación del selector de niveles ahora comprueba que exista (la portada ya lo hacía).
- **Defectos heredados que solo se reportan (no se corrigieron):** `cerrarOpciones()` (onclick de `#opciones_mapa`) no está definida en ningún sitio; `verMas.js` escribe en un `#modal-content-info` inexistente; `mapplic*.js` usa un `#opciones_multimedia` inexistente; ids duplicados en la ficha (`desEtnografia`, varios `justified-tabs-preview`).
- **Compuerta de equivalencia:** `tests/Equivalencia/comparar-paginas.php` compara ahora `index` (original en `0c60734`) y los 5 mapas (originales en `0c7c594`) con referencia configurable por página (`--ref=<pagina>:<commit>`); además exige que los cupos de diferencias admitidas se consuman exactamente.
- **Pruebas:** `InicioTest` (7), `MapasTematicosTest` ampliado (quizmodal único, `<div>` equilibrados, mapa-comun.js), `ServidorDesarrolloTest` (`/` la sirve Laravel, `/index.html` 301, guarda de bases en `/`), Playwright: `/` en lugar de `/index.html`, redirección de `/index.html`, ida y vuelta `/` <-> `/climatico` desde el modal, carpeta de imágenes de la portada. Resultados: `php artisan test` 178 de 178 (con el oráculo legado en :8081; antes 166), `npm run test:e2e` 64 de 64 (antes 61), `pint --test` correcto, compuerta de equivalencia OK en las 6 páginas, y comprobación manual con `php -S` (`/` 200, `/index.html` 301 a `/`, `/climatico` 200, `/inexistente` 404 de Laravel, `/api/sesion` 401).

## Fase 12 — Perfil y portal de juegos en Blade con la sesión del servidor (2026-11-20)
- **Nuevo:** `layouts/base.blade.php` (esqueleto mínimo; `layouts/sitio` lo extiende sin cambiar su salida: las seis páginas del mapa renderizan idénticas byte a byte tras normalizar espacios), `PerfilController` y `PortalJuegosController` (`__invoke`, documentados), `App\Support\SesionServidor::usuarioActivo()` (usuario del guard `web` solo si `esActivo()`; una cuenta inactiva = sin sesión, sin escribir en la base), vistas `perfil/index` y `juegos/portal`, y los JS estáticos `public/miPerfil/cerrar-sesion.js` y `public/juegos/js/anio-pie.js` (antes scripts inline).
- **Perfil `/perfil`:** con sesión pinta en servidor nombre, usuario, grado (opción seleccionada), avatar (`PerfilExplora::avatarDe` validado 1..`avatares_max`) y la lista de avatares con `config('explora.avatares_max')`; sin sesión o con cuenta inactiva solo el aviso «Debe iniciar sesión para ver su perfil.» (+ «Ir al inicio» a `/`), sin formulario, historial ni datos y sin cargar `script.js` (no se pide `/api/historial`). `Cache-Control: private, no-store`. Sin ids en la URL: solo la sesión. Todo con `{{ }}`; sin `{!! !!}`. `miPerfil/script.js` ya no usa `sesionLista` para rellenar: toma los datos del DOM (la URL de cada avatar sale de la opción pintada) y conserva historial (`textContent`), PATCH de avatar con CSRF (401/419 «Su sesión caducó»), `localStorage.avatar` y el aviso por caducidad en caliente.
- **Portal `/juegos`:** la barra se pinta en servidor (`#btn-perfil` y `#btn-cerrar` con sesión; `#btn-iniciar` sin ella, con `display: block` como lo dejaría el JS: sin parpadeo). `Cache-Control: private, no-cache`. Enlace del perfil → `/perfil`, «Volver» → `/`; todo con `asset()` (las rutas relativas del original no resolverían desde `/juegos`). `mapplic/js/iniciarSesion.js` cambia lo mínimo: la variable `sesionConfirmada` hace que `verificarSesion()` no toque la barra hasta que `/api/sesion` confirme la sesión (o se inicie/cierre sesión desde la página), de modo que un `localStorage` obsoleto no contradice al servidor; `mostrarPerfil()` → `perfil`.
- **Carpeta frente a ruta:** `public/miPerfil/` y `public/juegos/` son carpetas reales. Apache: regla `RewriteRule ^juegos/?$ index.php [L]` en `public/.htaccess`, antes de las reglas genéricas (`!-d`), que casa EXACTAMENTE `/juegos` y `/juegos/` (no `/juegos/css/…`, `/juegos/juegos/…`) y no habilita listados (`-Indexes` intacto: el resto de carpetas sin index dan 403). Router de desarrollo: `if ($minusculas === ['juegos']) return explora_delegar_en_laravel(false);` antes del tratamiento de carpetas (con la guarda de bases `_test`); las demás carpetas sin `index.html` siguen dando 404. El perfil va en `/perfil` (no `/miPerfil`) por la misma razón. La regla de Apache NO se pudo probar aquí (no hay Apache en este equipo): validada por lectura; el router sí está probado por HTTP real.
- **Rutas:** `GET /perfil`, `GET /juegos`, y 301 (conservando la consulta) de `/miPerfil.html` → `/perfil` y `/juegos/index.html` → `/juegos`. Los ~20 `../../index.html` de las páginas de juegos se dejaron: los cubre el 301.
- **Eliminados (`git rm`):** `public/miPerfil.html` y `public/juegos/index.html`.
- **Enlaces:** `partials/menu-circular` → `url('/juegos')`; «Volver» del perfil → `/juegos`.
- **Compuerta de equivalencia:** ahora compara también `juegos` (portal anónimo; original en `bb4b68b`, con las URL relativas del original resueltas contra `juegos/`). Diferencias admitidas nuevas: script del año extraído, enlace `miPerfil.html` → `perfil`, `#btn-iniciar` con `display: block` sin sesión, `<meta viewport>` tras el `<title>` y, en las seis páginas del mapa, el enlace del menú circular `juegos/index.html` → `juegos`. El perfil no es comparable por texto (formulario frente a aviso): comprobación ESTRUCTURAL (todos los `id` del original existen con sesión, las funciones de los `onclick` siguen definidas, 35 opciones de avatar, el aviso sin sesión usa el mismo texto que el JS y no emite formulario ni datos). El script fuerza las bases `_test` (lee el usuario 1) y admite URL raíz-relativas (`/`).
- **Defectos heredados solo reportados:** enlaces `#` de las fichas del portal (FUN-07: `navbar-brand href="#"`, `#myModal`); varias imágenes del portal con `alt="Banderas"` repetido; `cerrarSesion()` del portal y del perfil son dos implementaciones distintas con distinto texto de confirmación; `AVATARES_MAX = 35` duplicado en `explora-api.js` (la lista ya sale de la config, pero `avatarValido()` sigue con el 35 fijo).
- **Pruebas:** `PerfilPortalTest` (15: aviso anónimo y cabeceras, datos con sesión, lista según config, avatar fuera de rango, escape con un nombre hostil en `pedigital_test` y con datos falsos en la vista, cuenta inactiva, aislamiento entre usuarios, sin datos internos, portal anónimo/autenticado, URL absolutas, 301, HTML antiguos eliminados, sin `{!! !!}`), `ServidorDesarrolloTest` ampliado (portal y perfil desde Laravel, `/juegos` y `/juegos/`, estáticos bajo `/juegos/…`, 301, carpetas sin index no se listan, guarda de bases) y corregido un aviso previo (`«$pista»` → `«{$pista}»`); Playwright: URL nuevas en perfil/recursos/bloqueos/xss, ampliado `perfil.spec.js` y nuevo `portal.spec.js`.
- **Resultados:** `php artisan test` 195 de 195 (antes 178; oráculo legado propio en :8082 con `LEGACY_BASE_URL`, porque en :8081 había un `php -S` huérfano de otra sesión con un docroot ya borrado), `npm run test:e2e` 79 de 79 (antes 64), `pint --test` correcto, compuerta de equivalencia OK (6 páginas del mapa + portal + comprobación estructural del perfil) y comprobación manual con `php -S` (`/perfil` 200 con `no-store`, `/juegos` y `/juegos/` 200, `/miPerfil.html` y `/juegos/index.html` 301, `/juegos/css/styles.css` 200, `/juegos/js/` y `/miPerfil/` 404 sin listado, `/api/sesion` 401). Un test del portal (login por la interfaz) era inestable por una carrera del GET `/api/sesion` inicial; ahora espera a `networkidle`.

## Fase 13 — Los 7 juegos en Blade con un layout común (2026-11-20)
- **Nuevo:** `layouts/juego` (extiende `base`; pilas `cabecera`/`pie`; cada vista declara su propio orden de CSS y JS), parciales `juegos/partials/{terminar-css,terminar-js,explora-api,pantalla-css,pantalla-js}`, siete vistas `resources/views/juegos/juego/<slug>.blade.php`, `JuegoController` (`__invoke` + `redirigirACanonica`), `config/juegos.php` (lista cerrada de slugs; arreglo plano para que también lo lea `servidor-desarrollo.php`), `public/juegos/juegos/<slug>/estilo-pagina.css` (el `<style>` inline de cada juego, enlazado en la misma posición del `<head>`) y `sopa_letras/juego.js` (el `<script>` inline de ~235 líneas, sin tocar el código, incluido el muerto `readText`). `layouts/base` admite `@section('sin_viewport', 'sí')` (sopa y ahorcado no tenían viewport).
- **URL canónica con barra:** `/juegos/juegos/<slug>/` (el JS/CSS de cada juego usa rutas relativas a la página: sin `<base>` y sin mover assets). Sin barra y `/<slug>/index.html` -> 301 a la canónica conservando la consulta. Hallazgo propio: `redirect()->to()` recorta la barra final (provocaría un bucle sin barra <-> con barra); el controlador usa `redirect()->away()` y la prueba compara la cabecera `Location` EXACTA.
- **Servidor:** `.htaccess`: `RewriteRule ^juegos/juegos/(…)/?$ index.php [L]` antes de las genéricas (solo la carpeta, no sus archivos; sin listados). `servidor-desarrollo.php`: esos slugs (leídos de `config/juegos.php`, con distinción de mayúsculas) con barra -> Laravel con la guarda `_test`, sin barra -> 301; el resto de carpetas sin index.html siguen en 404. Verificado también con Apache 2.4.68 (sin PHP, config propia fuera del repo): con barra llega al front controller (200), sin barra mod_dir redirige 301 a la forma con barra (equivalente), `/index.html` y slugs inexistentes caen en la regla genérica, JSON/CSS/mp3 se sirven con su content-type, `…/js/`, `assets/`, `mapas/` dan 403.
- **Eliminados (`git rm`):** los 7 `public/juegos/juegos/<slug>/index.html`. No se borró ningún asset.
- **Enlaces:** el portal enlaza a la URL canónica (5 `href` y 2 `onclick`). Los `../../index.html` de los juegos se dejaron (los cubre el 301 de `/juegos/index.html`).
- **Compuerta de equivalencia:** `tests/Equivalencia/comparar-paginas.php` compara además los 7 juegos con su `index.html` de `b97b191` (referencia por `--ref=<slug>:<commit>`). El `<style>` y el `<script>` extraídos se REINTEGRAN en el render y se comparan texto a texto (el JS inline ya no se descarta en los juegos); las URL relativas del original (incluidos los `url()` de atributos `style`) se resuelven contra la carpeta del juego. Diferencias admitidas: URL con `asset()`, `<style>`/`<script>` extraídos a archivo en la misma posición, `<title>` duplicado o movido (4 originales traían un segundo `<title>`; se compara el primero), `<html lang="en">` de banderas-color y `<html>` sin `lang` de sopa pasan a `lang="es"`, sopa gana `<meta charset="utf-8">` (el original la salvaba con la cabecera HTTP) y se ignora su BOM inicial. El portal admite los 7 enlaces `…/<slug>/index.html` -> `…/<slug>/`.
- **Defectos heredados solo reportados (no se corrigieron):** `laberinto/css/perdio_gano.png` y `sopa_letras/style.css:19 ../portadas/sopa_letras.png` no existen; `arrastra/game.js` llama a `panzoom.on(...)` (no existe en Panzoom 4.x: error de JS al cargar); `sopa_letras` carga `tag-it.js` sin jQuery UI (`$.widget is not a function`); ids duplicados `boton_volver`/`boton_actualizar` en banderas-color; `sopa_letras/wordfind-master/example/index.html` es una página estática accesible. El inventario completo (librerías duplicadas, archivos sin uso con evidencia, 10 ficheros más pesados) está en `INVENTARIO_JUEGOS.md`.
- **M19–M21 resuelto:** arrastra y completa SÍ son accesibles (modal del portal); `juegos/juegos/mapas` son solo imágenes (6 juegos), no una página. Corregida en el plan la cifra de «2.217 archivos» de banderas-color (son 69).
- **Pruebas:** `JuegosPaginasTest` (27: 200 y `<title>` por juego, ids críticos, orden jQuery < explora-api < terminar_juego, sopa con pantalla_completa antes, sin barra/index.html -> 301 con `Location` exacta, slug desconocido 404, enlaces del portal, `.htaccess` ↔ `config/juegos.php`, sin `{!! !!}`, nombres de juego en los JS), `JuegosRutasTest` (rutas literales de HTML, CSS y JS existen; solo las 2 conocidas rotas), `ServidorDesarrolloTest` actualizado (carpetas con index.html ahora `/lineaTiempo/`; juegos por Laravel, estáticos con su content-type, sin listados, mayúsculas) y `PerfilPortalTest`; Playwright: URLs canónicas en `juegos/xss/recursos/portal.spec.js` y `juegos-paginas.spec.js` (humo por juego: carga, sin `pageerror` salvo los 2 heredados, fichero de datos 200 con ruta relativa, y los 301).

- **Resultados:** `php artisan test` 224 de 224 (antes 195; oráculo legado propio en :8084 con `LEGACY_BASE_URL`, detenido al terminar), `npm run test:e2e` 93 de 93 (antes 79), `pint --test` limpio, compuerta de equivalencia en verde (portada, 5 mapas, portal, perfil y 7 juegos), comprobación manual con `php -S` y con Apache 2.4.68 sin PHP.

## Fase 15 — `lineaTiempo` y `ViajaPED` en Blade y retiro del PHP legado sustituido (2026-11-20)
- **Recuperación:** todo lo eliminado sigue en git, en la etiqueta `pre-retiro-legado` (p. ej. `git show pre-retiro-legado:laravel/public/mapplic/php/consultarInfo.php`, `git checkout pre-retiro-legado -- <ruta>`).
- **Eliminados (`git rm`, 21 archivos):** los 7 scripts `public/mapplic/php/{iniciarSesion,cambiarAvatar,consultarInfo,buscarPreguntas}.php` y `public/juegos/php/{guardar_resultado,consultar_ranking,consultar_historial}.php`; los 3 `conexion*.php` (nadie los incluía tras el retiro: verificado con grep; `chat.php` usa sus propias credenciales); los `.htaccess` de `mapplic/php/` y `juegos/php/` (la carpeta `public/juegos/php/` desapareció); `tests/Characterization/` (20 pruebas), `tests/Legacy/` (`serve.sh` + harness); `public/lineaTiempo/index.html` y `public/ViajaPED/index.html`; `ViajaPED/package.json` y `package-lock.json` (React/Babel que ninguna página usa); `jsons/unir.html` (utilidad suelta, sin referencias, jQuery por CDN).
- **No se tocó (decisión del responsable, riesgos aceptados):** `mapplic/php/chat.php`, `chat copy.php`, `mapplic/js/chat.js` (y los parciales de chat) y `corrector.html`. `public/.htaccess` mantiene denegado `^conexion.*\.php$` como defensa en profundidad. Ver `PENDIENTE_TRABAJO_IA.md`.
- **410 desde Laravel:** ruta `servicio-retirado` en `routes/web.php` (`Route::any`, patrón `(?i:…)`, sin los middlewares de sesión/cookies/CSRF para que un POST antiguo no dé 419 ni `Set-Cookie`) con la lista única `config/servicios_retirados.php`; mismo JSON `{"status":"error","mensaje":"Servicio retirado"}` que el router de desarrollo, que ahora lee esa misma lista. `chat.php`/`chat copy.php`/`conexion*.php` NO quedan afectados (Laravel no tiene ruta para ellos: 404; bajo Apache `chat.php` lo sirve el archivo; en desarrollo, 404).
- **`lineaTiempo` y `ViajaPED`:** vistas `resources/views/paginas/{lineaTiempo,ViajaPED}.blade.php` sobre `layouts/base`, `PaginaEstaticaController` (sin barra y `*/index.html` -> 301 con `redirect()->away()`), lista `config/paginas_estaticas.php`, regla `RewriteRule ^(lineaTiempo|ViajaPED)/?$ index.php [L]` en `.htaccess` y su equivalente en `servidor-desarrollo.php` (con la guarda `_test`). Hallazgo propio: las dos rutas `/{slug}` (mapas y estas páginas) se pisaban en silencio porque Laravel indexa por URI literal; el parámetro de esta se llama `{pagina}`. Menú circular enlaza a `…/lineaTiempo/` y `…/ViajaPED/` (con barra: `asset()` y `url()` la recortan). El original no tenía `<style>`/`<script>` inline, así que no hubo nada que extraer. Un `</div>` sobrante de ViajaPED no se conservó.
- **Compuerta de equivalencia:** `comparar-paginas.php` compara además `lineaTiempo` y `ViajaPED` con su `index.html` de `25acea1` (los `<script src>` se comparan aparte: misma lista y orden; título aparte; diferencias admitidas documentadas en su cabecera, incluida la del menú circular de las seis páginas del mapa y la portada).
- **Pruebas retiradas (25 de la línea base de 224):** 20 de `Characterization`; `test_equivale_al_legado_en_los_33_departamentos` (`FichaContractTest` y `QuizContractTest`), `test_el_ranking_equivale_al_del_legado` y `test_el_historial_equivale_al_del_legado` (`JuegosTest`), `test_equivalencia_con_el_endpoint_legado_en_tres_departamentos` (`ModelosExploraTest`): 25 en total; todas necesitaban el servidor legado (los otros tests de esos archivos siguen). Se quitaron también `legadoDisponible`, `normalizar`, `sinInternas`, `primeraDiferencia` y `proyectarLegado` (sin uso); el trait `ContractoLegado` se conserva (lo usan `contieneClave`/`claveInterna`) y `tests/TestCase.php` ya no exige `LEGACY_BASE_URL`. `LEGACY_DB_USER/PASS` (nombre histórico) se conservan: los usan `AutenticacionTest` y `PerfilPortalTest`; `.env.example` y README lo documentan.
- **Pruebas nuevas:** `ServiciosRetiradosTest` (24: 7 rutas × 6 métodos + HEAD, mayúsculas, JSON exacto, sin cookies ni internos, sin falsos positivos, chat/conexion no afectados), `PaginasEstaticasTest` (11), `ServidorDesarrolloTest` ajustado (+1 y casos de `chat copy`, `CHAT.PHP` y `conexion*.php` -> 404), Playwright `paginas-estaticas.spec.js` (8), `bloqueos.spec.js` (+10) y `recursos.spec.js` (+2). El 404 de `img/placeholder.jpg` de `lineaTiempo/script.js:30` NO se dispara (solo ocurre si una imagen falla): no hizo falta eximirlo.
- **Verificación con Apache 2.4.68 sin PHP:** solo se comprueba la reescritura (ver `DESPLIEGUE_APACHE.md`).
- **Hallazgos solo reportados:** `lineaTiempo/script.js:30` referencia `img/placeholder.jpg`, que no existe; hay un `ViajaPED/node_modules` local (22 MB, sin versionar, bajo el docroot: conviene borrarlo en el equipo y no desplegarlo); `juegos/juegos/sopa_letras/wordfind-master/` (tercero, con `example/index.html` y jQuery 1.7.1) sin tocar; `pint.json` sigue excluyendo `public/mapplic`, `public/juegos` y `public/ViajaPED`.
- **Resultados:** PHPUnit sin oráculo 239 de 239 (línea base 224: -25 retiradas, +40 nuevas), Playwright 115 de 115 (línea base 93), Pint limpio y compuerta de equivalencia en verde (portada, 5 mapas, portal, 7 juegos, `lineaTiempo`, `ViajaPED` y estructura del perfil).

## Verificación y correcciones posteriores a la Fase 15 (2026-11-21)
Cuatro verificadores independientes (rastreo y consistencia, seguridad, equivalencia del JS, calidad y documentación) revisaron la rama `migracion-blade` (HEAD `8bf66a6`); no hubo fallos críticos. Se aplicó este paquete de correcciones (sin commits: se confirman por ruta).
- **Host de confianza (E-H1, B-4):** `App\Http\Middleware\TrustHosts` activado como middleware global (`app/Http/Kernel.php`). Acepta el host de `APP_URL`, los de la variable `TRUSTED_HOSTS` (`config/explora.php` → `hosts_confiables`, documentada en `.env.example`) y, solo en `local`/`testing`, `localhost`, `127.0.0.1` y `[::1]` con cualquier puerto. Un host ajeno da 400 (no 404, que es lo que haría Laravel por defecto) sin reflejar el host. Si `APP_URL` no tiene host válido y no hay `TRUSTED_HOSTS`, no se restringe nada (decisión: no romper el sitio por un error de configuración). Prueba: `HostConfiableTest` (8).
- **Sin sesión donde no se usa (B-1, E-H4, A-B2):** `routes/web.php` excluye con `withoutMiddleware()` (funciona con middleware de un grupo en Laravel 10) `EncryptCookies`, `AddQueuedCookiesToResponse`, `StartSession`, `ShareErrorsFromSession` y `VerifyCsrfToken` de `/`, los 5 mapas, los 7 juegos, `/lineaTiempo/`, `/ViajaPED/` y todas las redirecciones 301. Siguen con sesión `/perfil`, `/juegos` y la API (`GET /api/sesion` entrega la cookie CSRF al JS del login). Comprobado: 50 peticiones anónimas no crean ningún archivo de sesión. Las páginas siguen con `Cache-Control: no-cache, private` (valor por defecto de Symfony): quitar la cookie las hace cacheables, pero habilitar caché compartida exigiría cabeceras explícitas (NO hecho). Pruebas: `SinSesionTest`.
- **Cabeceras de seguridad (B-2, A-3):** middleware global `CabecerasSeguridad` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, sin pisar valores previos; también en 400/404/410/redirecciones) y las mismas con `Header always set` + `Header unset X-Powered-By` en `public/.htaccess` (`mod_headers`) para los estáticos. No se añaden HSTS ni CSP (recomendaciones en `DESPLIEGUE_APACHE.md`). Verificado con grep que ninguna página usa `<iframe>`. Prueba: `CabecerasSeguridadTest` (incluye coherencia con `.htaccess`).
- **«Volver» de los juegos (A-B-1):** 13 usos de `'../../index.html'` en 7 JS y 11 en las 6 vistas Blade de juego pasan a `'/juegos'` (sin el salto 301). `/juegos/index.html` sigue redirigiendo para marcadores. La compuerta de equivalencia admite exactamente ese cambio de cadena. Pruebas: `JuegosRutasTest::test_el_volver_apunta_directo_al_portal` y Playwright `portal.spec.js` (volver sin 301).
- **Listas de config vacías (E-H8):** cada grupo de rutas basado en `mapas`, `juegos`, `paginas_estaticas` o `servicios_retirados` se registra solo si la lista no está vacía. Prueba: `RutasListasVaciasTest`.
- **Router de desarrollo (E-H5, B-3):** `servidor-desarrollo.php` responde 400 a una barra codificada (`%2F`) y bloquea `*.map` (404; también `Require all denied` en `.htaccess`; ninguna página necesita los source maps de Bootstrap). Pruebas en `ServidorDesarrolloTest` (incluida una que exige que la lista de extensiones del router y la de `.htaccess` coincidan).
- **Limpieza (E-H7, E-H10, B-3):** `git rm -r --cached` de `laravel/graphify-out`, `graphify-out` y `graphify-out-laravel` (175 archivos de caché del grafo; los archivos siguen en disco y `.gitignore` los cubre); `git rm` de `tests/Unit/ExampleTest.php`, `tests/Feature/ExampleTest.php` (duplicaba `InicioTest::test_la_portada_se_sirve_con_sus_bloques`) y de `public/juegos/juegos/sopa_letras/wordfind-master/example/index.html` (demo de terceros sin referencias). `tests/Unit/` queda con un `.gitkeep` (PHPUnit exige que exista el directorio de la suite). La prueba de carpetas con `index.html` crea ahora una carpeta temporal bajo `public/` y la borra siempre.
- **Sesión de cliente ante fallo de red (D-2):** `ExploraApi.sincronizarSesion`/`sesionLista` resuelven con `(usuario, comprobada)`: `comprobada=false` en fallos que no son 200/401 (red, 5xx, 419) y `iniciarSesion.js` no marca `sesionConfirmada` ni repinta en ese caso. Prueba Playwright en `portal.spec.js` (GET `/api/sesion` abortado y con 503 en `/juegos` con sesión de servidor; se comprobó que falla sin el arreglo).
- **Documentación:** `PROPUESTA_DESPLIEGUE.md` (comandos válidos y rama), `DESPLIEGUE_APACHE.md` (líneas desactualizadas y nueva «Lista de comprobación de despliegue seguro»), `README.md`, `PLAN_MIGRACION_BLADE.md` (`build-sitio` y `quiz_anidado` como históricos) e `INVENTARIO_JUEGOS.md`. `route:cache` probado (viable; archivos de `bootstrap/cache` borrados después).
- **NO hecho a propósito:** el andamiaje de Vite sin uso se deja (H6); el chat (`chat.php`, `chat copy.php`) sigue sin protección bajo Apache (la opción `<Files "chat*.php"> Require all denied` rompe el chat: decisión del responsable); el `ViajaPED/node_modules` local (22 MB) no se borró (no versionado; desplegar desde un checkout limpio); defectos heredados del JS de `arrastra` y `sopa_letras`, y recursos inexistentes de A-6/A-7, solo reportados.

## Fase 16A — Imágenes base64 de las fichas a archivos (2026-11-21)
**Estado: solución implementada y verificada en bases de prueba; PENDIENTE de aplicar en producción. El comando NO se ha ejecutado contra la base real `explora` ni sobre `explora_test` (solo lectura para clonar).** Cierra, una vez aplicado, DAT-07, REN-03 y FUN-11. Sin commits (se confirman por ruta).
- **Comando:** `php artisan explora:externalizar-imagenes` (`app/Console/Commands/ExternalizarImagenes.php`; lógica pura y probada en `app/Support/ImagenesEmbebidas.php`). Descubre por `INFORMATION_SCHEMA` todas las columnas de texto/blob con `data:image/`; por fila (clave primaria, transacción propia con `FOR UPDATE`, archivo primero y fila después): decodificación estricta, tipo REAL por magic bytes (png/jpg/gif/webp; el MIME declarado miente: 1.941 GIF se declaraban PNG), archivo `<destino>/<2 hex>/<sha256>.<ext>` y reemplazo SOLO del `src` por `/contenido/fichas/<2 hex>/<sha256>.<ext>`. SVG y otros tipos, `data:image` fuera de `<img src>` y base64 inválido (fila entera) se dejan intactos y se reportan. Opciones: `--dry-run` (defecto, no escribe nada), `--aplicar`, `--revertir` (equivalente funcional, no byte a byte), `--verificar=<informe>`, `--tabla`, `--columna`, `--limite`, `--destino`, `--conexion`. Informe JSON en `storage/logs/externalizar-imagenes-<fecha>.json` (sin contenido).
- **Guardas:** `--aplicar`/`--revertir` exigen base `*_test`/`*_migtest` o `--base-real` + `--confirmo-respaldo` (las dos); `--destino` solo dentro de `public/` (sin `..`, sin byte nulo, sin enlaces que salgan, no `public/` mismo); nombres solo del hash; identificadores escapados y valores parametrizados; `config('explora.externalizar_excluir')` (por defecto `sessions`, `cache`, `jobs`… : PHP serializado).
- **Servir:** `config/explora.php` (`contenido_dir`, `contenido_url`, `externalizar_excluir`, `memoria_fichas`); `.gitignore` (`/public/contenido/`, `/public/contenido-*/`); `public/.htaccess`: bajo `/contenido/` solo png/jpg/gif/webp (el resto 404, `RewriteRule … [NC,R=404,L]`) con `Cache-Control: public, max-age=31536000, immutable` (SetEnvIf + `Header set … env=`, dentro de `IfModule`); verificado con Apache 2.4.68 real (png/webp 200 con la cabecera, html/svg/php/carpetas 404). `servidor-desarrollo.php`: punto 5b (igual regla) y la guarda `EXPLORA_SOLO_BD_PRUEBA` acepta también `_migtest` (rechaza `_migtestx`, `migtest`, `explora`…; no se debilita). `MemoriaParaFichas` lee `explora.memoria_fichas` (`FICHAS_MEMORIA`, por defecto 512M, en `.env.example`): NO se baja en el código porque código y datos se despliegan por separado (bajarlo antes de aplicar rompería el depto 10); tras aplicar, `FICHAS_MEMORIA=128M`.
- **Medidas a escala** (sandbox `explora_migtest` clonado de `explora_test` con `mysqldump --single-transaction`; el real y `explora_test` no se tocaron): 35 columnas, 1.703 filas, 4.128 imágenes, 348,7 MB de base64, **4.009 archivos distintos (256,7 MB; 265 MB en disco)**, 119 repetidas, tipos reales png 2.184 / gif 1.941 / jpg 3, 0 anomalías. Tiempos: dry-run 20-32 s, `--aplicar` 52-61 s, `--revertir` 29 s; memoria pico de PHP 73 MB (aplicar), 112 MB (revertir), 71 MB (dry-run). **Fichas (33 deptos, `GET /api/departamentos/{id}/ficha`): 355.173.598 B → 9.059.447 B (−97,4 %)**; depto 10: 48.578.869 → 264.149 B (3,2 s → 0,26 s); depto 14: 27,9 MB → 0,51 MB; depto 18: 18,2 MB → 0,31 MB; depto 6: 16,6 MB → 0,28 MB; depto 16: 15,8 MB → 0,27 MB; la mayor tras aplicar pesa 0,51 MB. Pico de memoria de PHP de la ficha: depto 10 208 MB → 22 MB; depto 14 136 MB → 22 MB; las 33 ≤ 22 MB tras aplicar. Tiempo de las 33 fichas en serie con curl: 38,0 s → 8,9 s.
- **Verificación a escala:** las 33 fichas antes/después comparadas con un script independiente (JSON decodificado; esqueleto idéntico salvo los `src` de `<img>`): 3.513 `<img>` iguales en número, 3.513 URL servidas con 200 e `image/*` y sus bytes iguales a los originales (y al sha256 del nombre), 0 `data:image` restantes; `--verificar` del informe 0 problemas (4.128 referencias, 4.009 archivos); 2.ª ejecución de `--aplicar` = 0 filas; `--revertir` → fichas con la misma decodificación de imágenes (355.173.599 B: 1 byte más, por un MIME declarado `image/jpg`→`image/jpeg`) y comparación de las 20.159 celdas de texto/blob de todas las tablas entre `explora_test` y el sandbox revertido: 809 distintas solo por el MIME declarado (imágenes idénticas al decodificar), 0 diferencias reales y mismo número de filas en las 41 tablas. Con Playwright (Chromium) sobre el sandbox: portada → ficha de Cauca (114 `<img>`, todas con `naturalWidth>0`, todas URL) y de Antioquia (87), visor ampliado abre con la misma `src`. Ningún JS/CSS asume `data:` (`verMas.js` inserta con `.html()`; el visor lee `e.target.src`).
- **Pruebas nuevas (+35 PHPUnit, +1 Playwright):** `tests/Feature/ExternalizarImagenesTest.php` (26; sobre `explora_migtest` con tablas `tmp_ext_img_*` que se borran, carpeta `public/contenido-prueba-*` y los informes que se borran; cubre los 4 formatos, GIF declarado PNG → `.gif`, duplicados, base64 inválido/truncado, SVG/otros, varias imágenes por fila, LONGBLOB y clave compuesta, dry-run = aplicar en cifras, idempotencia, revertir, fila intacta si falla la escritura, guardas, destinos inválidos y enlace simbólico, exclusiones, `--limite`, informe y `--verificar`), `tests/Unit/ImagenesEmbebidasTest.php` (6), `ServidorDesarrolloTest` (+3: `/contenido/` solo imágenes, coincidencia `.htaccess`/router, guarda `_migtest`), `tests/Browser/contenido.spec.js` (sirve un archivo creado por la prueba, no lista carpetas, no sirve lo que no es imagen; lo borra). Hallazgo de la propia prueba: Laravel reutiliza la misma instancia del comando en un proceso, por lo que `handle()` reinicia su estado.
- **Resultados:** PHPUnit 342 de 342 (línea base 307), Playwright 119 de 119 (línea base 118), Pint limpio, compuerta de equivalencia en verde.
- **Estado de las bases y del disco tras las pruebas:** `explora_test` y `pedigital_test` sin cambios por esta fase; `explora_migtest` no existía (se creó con `CREATE DATABASE`, permitido por el privilegio del usuario de la app) y quedó vacía salvo durante las pruebas PHPUnit (sus tablas `tmp_ext_img_*` se borran); `public/contenido/` y los informes de prueba de `storage/logs` se eliminaron.

## Fase 16B — Esquema, fechas, índices y claves foráneas (2026-11-21)
**Estado: solución implementada y verificada en bases de prueba; PENDIENTE de aplicar en producción. Las migraciones `2026_11_21_000003` y `2026_11_21_000004` NO se han aplicado a la base real `explora` (ni se tocó `pedigital*`); sí a `explora_test` (necesario para que el código nuevo pase la suite) y se probaron en el sandbox `explora_migtest`.**
- **Migración `2026_11_21_000003_ampliar_resultado_juegos_creado_en_e_indices` (DAT-03, fase «expandir»):** añade `creado_en DATETIME NULL`, la rellena desde `fecha` y crea `idx_resultado_ranking (nombre_juego(32), nivel(16), categoria(100), puntaje DESC, tiempo ASC)` e `idx_resultado_historial (id_usuario, id)`. No borra ni cambia el tipo de columnas existentes. El relleno valida cada fecha en PHP (formato exacto, calendario real, año ≥ 1000) y convierte solo esas ids con `STR_TO_DATE`, porque en modo SQL estricto un `UPDATE … STR_TO_DATE` directo abortaría entero ante `31-02-2026`; lo no interpretable queda en NULL y se cuenta en el aviso. Idempotente (INFORMATION_SCHEMA); `down()` elimina solo lo añadido.
- **Migración `2026_11_21_000004_agregar_indices_y_fk_de_integridad` (DAT-04):** índices `preguntas(departamento)` y `opciones_verfal(pregunta)`; FK `departamento_descripcion.departamento → list_departamentos.id` (ON UPDATE CASCADE, ON DELETE RESTRICT; índice de apoyo propio) solo si no hay huérfanas: si las hay, o si MySQL la rechaza, no falla y deja un aviso (consola y registro) con los ids. Idempotente; `down()` elimina solo lo añadido. **No** se añadió FK a `opciones_verfal` (4 huérfanas: opciones 223 → pregunta 590, 277 → 719, 278 → 720, 279 → 721; decisión del dueño del contenido), ni a `preguntas.departamento` (polimórfica), ni se tocaron las FK de `regiones_*`, ni se añadió UNIQUE a las tablas 1:1 (duplicados), ni se convirtieron charsets: solo se reportan.
- **Código:** `ResultadoJuegoController` y `ResultadoJuego` escriben TAMBIÉN `creado_en` (doble escritura con el mismo `now()` que `fecha`); `fecha` sigue siendo el texto `d-m-Y H:i:s` de siempre y las lecturas (ranking, historial) y el contrato de la API no cambian. **El código nuevo exige la migración 000003 aplicada ANTES de desplegar** (orden: respaldo → migrar → código).
- **Comando `php artisan explora:auditar-integridad`** (`app/Console/Commands/AuditarIntegridad.php`; `--json`, `--max-ids`, `--conexion`): solo SELECT/INFORMATION_SCHEMA en una transacción `READ ONLY`; informa de huérfanos (con ids), duplicados 1:1, `preguntas` polimórfica por `origen_pregunta`, FK existentes y faltantes, compatibilidad de tipos/colaciones, formatos de `fecha`, `creado_en` NULL, índices esperados y charsets mezclados. Código de salida 0 sin bloqueantes, 2 con bloqueantes para añadir una FK, 1 si no pudo ejecutarse. Sobre `explora_test` (antes de migrar): 1 bloqueante (las 4 huérfanas de `opciones_verfal`) y 10 avisos.
- **Medidas a escala** (sandbox `explora_migtest`, MySQL 8.0.41, 200.000 filas sintéticas: 8 juegos, 77 combinaciones juego/nivel/categoría, ≈30 % con `id_usuario > 0`, 500 usuarios; 200 ejecuciones de cada consulta tras calentar; mismos resultados antes y después, comprobados por huella): **ranking** antes `type=ALL`, `key=NULL`, ≈198.946 filas, `Using where; Using filesort`, p50 319,11 ms / p95 391,70 ms → después `type=ref`, `key=idx_resultado_ranking` (key_len 601), ≈4.780 filas, `Using where` (sin filesort), p50 0,38 ms / p95 1,10 ms. **Historial** antes `type=index` sobre `PRIMARY` (recorrido inverso filtrando), p50 285,38 ms / p95 1431,66 ms / máx. 2725 ms → después `type=ref`, `key=idx_resultado_historial`, ≈117 filas, p50 1,25 ms / p95 2,52 ms. **Índices:** 18,09 MB en total para los dos (datos 25,56 MB). **Coste de escritura** (con la columna `creado_en` y los dos índices frente a la tabla original): 10.000 filas en lotes de 1.000, 0,80 s → 1,64 s; INSERT individuales (lo que hace la API), 3,98 → 4,11 ms por fila. **Migración:** ≈22-24 s con 200.000 filas (relleno + índices); `down()` 0,16 s. El sandbox se vació al terminar.
- **Pruebas nuevas (+17 PHPUnit):** `tests/Feature/EsquemaIntegridadTest.php` (sobre `explora_migtest` como conexión por defecto, con `SELECT DATABASE()` previo; cubre relleno con formatos válidos, vacío, NULL, basura, `31-02-2026`, `29-02` de año no bisiesto, mes 13, `24:00:00`, espacios, inyección y año < 1000; coherencia `creado_en`/`fecha` con paginación; idempotencia; `down()` limpio con DDL idéntico; índices y EXPLAIN sin filesort; FK con datos limpios y reglas CASCADE/RESTRICT; FK NO creada con huérfanas y con aviso; auditoría con cada anomalía sembrada y sus códigos de salida; solo lectura; POST escribe ambas columnas; ranking e historial idénticos antes y después).
- **Resultados:** PHPUnit 359 de 359 (línea base 342), Pint limpio, compuerta de equivalencia en verde, Playwright 119 de 119 (línea base 119).
- **Estado de las bases tras la fase:** `explora_test` con las dos migraciones aplicadas (una a una, con `SELECT DATABASE()` previo; FK creada, 5 filas de `resultado_juegos` con `creado_en` rellenado, 0 no interpretables). `explora_migtest` con el esquema base, sin datos y sin las migraciones de la 16B. La base real `explora` y `pedigital*` no se tocaron.

## Reestructuración — el proyecto Laravel pasa a la raíz del repositorio (2026-11-21)
**Estado: realizada; sin cambios de comportamiento.** Etiqueta de recuperación: `pre-reestructura-raiz` (= commit 53eee80, última versión con la aplicación en `laravel/`).
- **Movimiento:** todo lo versionado de `laravel/` (`app/`, `bootstrap/`, `config/`, `database/`, `public/`, `resources/`, `routes/`, `storage/`, `tests/`, `artisan`, `composer.json`, `package.json`, `phpunit.xml`, `playwright.config.js`, `pint.json`, `server.php`, `servidor-desarrollo.php`, `vite.config.js`, `.editorconfig`, `.env.example`, `README.md`…) se movió con `git mv` a la raíz (commit de solo movimientos, para conservar el historial). `DOCUMENTACION_MEJORAMIENTO/` se queda donde estaba. La carpeta `laravel/` ya no existe.
- **Ignorados:** `.env`, `vendor/`, `node_modules/`, `test-results/`, `.phpunit.result.cache`, `storage/*` y `bootstrap/cache/*` se movieron con `mv` (sin copiar). `.gitignore` y `.gitattributes` se unificaron en uno solo cada uno en la raíz (se conservan todas las reglas de ambos; `* text=auto eol=lf` sustituye al `* text=auto` anterior).
- **Rutas:** el código no dependía de la profundidad (`base_path()`, `dirname(__DIR__, 2)` ya eran relativos al proyecto); solo cambiaron comentarios, mensajes y documentación. Las pruebas que comprobaban que `/laravel/.env` y `/laravel/composer.json` dan 404 ahora comprueban `/.env` y `/composer.json`. `tests/Equivalencia/comparar-paginas.php` lee los HTML originales con `leerOriginalGit()`, que prueba `public/<archivo>` y, si el commit es anterior a la reestructuración, `laravel/public/<archivo>`.
- **Despliegue:** `DocumentRoot` = `<raíz del repositorio>/public`; el `.env` de producción va en la raíz del repositorio; los comandos se ejecutan sin `cd laravel`.

## Fase 16C — guía de despliegue ejecutable y ensayo completo (2026-11-23)
**Estado: hecha; nada se desplegó en un servidor real ni se tocó la base real.** El ensayo escribió únicamente en el sandbox `explora_migtest` (recreado desde un volcado de `explora_test`, leído con `mysqldump --single-transaction`).
- **Ensayo de punta a punta** (macOS 13, httpd 2.4.68 + php-fpm 8.2.31, MySQL 8.0.41, Composer 2.10.0, Laravel 10.50.4): `git clone` limpio, `composer install --no-dev --optimize-autoloader` (11 s; `vendor/` 36 MB), `APP_ENV=production`, `APP_DEBUG=false`, cachés `config/route/view/event`; Apache + PHP-FPM por TCP **y** por socket UNIX; HTTPS con un certificado autofirmado (`mod_ssl`). Flujo completo sobre el sandbox: respaldo (48 s, 277 MB) → auditoría → mantenimiento (503) → migraciones → cachés → `up` → externalizar (simulación 17 s, aplicar 31 s, verificar 4 s) → `FICHAS_MEMORIA=128M` (las 33 fichas dan 200) → verificación → marcha atrás (`--revertir` 21 s, `migrate:rollback --step=2` 0,6 s, restauración del volcado 22 s). Se ensayó tanto el **primer despliegue** (base de 39 tablas sin tabla `migrations`) como la **actualización**. Cierra el hueco «Apache con PHP real nunca se probó» (Fase 9).
- **Verificación contra la pila real:** `deploy/verificar.sh` (104 comprobaciones, 0 fallos, también por HTTPS) y Playwright con `EXPLORA_BASE_URL` (bloqueos, recursos, mapas, sesion-ficha-quiz: 66 de 70; las 4 que fallan describen el router de desarrollo: chat 200 en vez de 404 y `conexion*.php` 403 en vez de 404). Diferencias `php -S` vs Apache+FPM en `GUIA_DESPLIEGUE.md`, anexo B. El chat legado **se ejecuta** bajo Apache (200); sin Ollama responde un error interno de curl (filtra host y puerto); la mitigación `<FilesMatch "^chat.*\.php$">` da 403 y fue verificada.
- **Defectos corregidos en el repositorio:** (1) `public/.htaccess` ahora niega `.htaccess`/`.htpasswd` (con una configuración mínima de Apache `GET /.htaccess` daba 200); (2) la plantilla de Apache usaba un vhost por defecto `*:80 *:443` con `SSLEngine on` (activaba TLS también en el 80): ahora son dos; (3) `desplegar.sh` borraba las cachés después de migrar, ponía el sitio en mantenimiento sin migraciones pendientes, no quitaba `o+r` a `bootstrap/cache/config.php` (contiene las contraseñas) y no admitía un usuario de esquema distinto (`DDL_DB_USERNAME`/`DDL_DB_PASSWORD`); (4) la documentación decía que bastaba `migrate --force`, que además aplicaría la migración de Sanctum (`personal_access_tokens`): ahora siempre `--path`; (5) la marcha atrás de la externalización no avisaba de que con `FICHAS_MEMORIA=128M` la ficha 10 revertida da 500.
- **Archivos nuevos:** `DOCUMENTACION_MEJORAMIENTO/GUIA_DESPLIEGUE.md`; `deploy/{env.produccion.ejemplo, apache-vhost.conf.ejemplo, php-fpm-pool.conf.ejemplo, php.ini.ejemplo, respaldar.sh, verificar.sh, desplegar.sh}`; `tests/Feature/DespliegueArchivosTest.php`. **Cambiados:** `PROPUESTA_DESPLIEGUE.md` (ahora solo un puntero a la guía; el texto anterior sigue en el historial), `DESPLIEGUE_APACHE.md`, `README.md` (sección «Despliegue en producción» y la opción `EXPLORA_BASE_URL`), `INFORME_FINAL.md`, `PLAN_MIGRACION_BLADE.md`, `MATRIZ_HALLAZGOS.md` y `app/Console/Commands/ExternalizarImagenes.php` (solo enlaces a la guía), `playwright.config.js` (opt-in `EXPLORA_BASE_URL`: sin la variable el comportamiento es idéntico), `public/.htaccess`.
- **No verificado:** Linux, nginx, `mod_php`, certificado HTTPS real, OPcache, los `GRANT` de mínimo privilegio (no se pudieron crear usuarios en el MySQL del ensayo), la base y el servidor reales.

## Explora vivo · Fase base (2026-11-30)

- **Alcance:** primer paso de la migración visual «Explora vivo» sobre las páginas Bootstrap: el menú circular naranja se sustituye por el menú radial `ev-radial` (estilo plano, iconos SVG de un sprite inline). Sin cambios en `chat.js` ni en otros archivos del chat legado.
- **Nuevos:** `resources/views/partials/menu-radial.blade.php`, `public/js/ev/menu-acciones.js`, `tests/Browser/menu-radial.spec.js`. **Retirado:** `partials/menu-circular.blade.php` (`git rm`). **Cambiados:** `layouts/base` (tokens.css antes de accesibilidad.css; sprite tras `<body>`), `layouts/sitio` (radial.css en vez de `mapplic/menu.css`; radial.js y menu-acciones.js tras `quiz.js`/`chat.js`), `inicio` y `mapas/tematico` (include nuevo), `tests/Feature/PaginasEstaticasTest.php` y `PerfilPortalTest.php` (marcado de los ítems).
- **Compatibilidad:** se conservan los ids y destinos de los seis ítems y `id="circularMenu"` (lo usa `chat.js`; la clase `active` no tiene efecto). Test y Chat usan `data-ev-accion` en lugar de `onclick`.
- **Observaciones:** `public/mapplic/menu.css` ya no se carga en portada ni mapas (se conserva el archivo; `perfil/index` aún lo enlaza). `tests/Equivalencia/comparar-paginas.php` ya fallaba antes de este cambio (1695 diferencias no admitidas por fases anteriores) y no se tocó. Detalle en `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Recorrido guiado y perfil:** `public/driver/tutorial.js` abre/cierra el radial según el paso (sustituye al `addClass('active')` por índice fijo); `public/js/ev/radial.js` ignora clics y foco en el popover/overlay de driver.js; `perfil/index.blade.php` deja de enlazar `mapplic/menu.css` (queda sin uso, candidato a retirar). Prueba nueva del recorrido en `menu-radial.spec.js`.
- **Pruebas:** PHPUnit 470 de 470; Playwright 130 de 131 (la que falla, `accesibilidad.spec.js` sobre el foco del botón de accesibilidad, es intermitente también sin este cambio: probablemente por el recorrido guiado de `driver.js`, que arranca a los 3 s).


## Explora vivo · Fase Portada, piel sobre Mapplic (2026-11-30)

- **Alcance:** la portada `/` adopta el estilo Explora vivo solo con CSS (decisión: «solo cambio de piel»): barra lateral de vidrio, buscador, categorías como chips con el color de `--ev-cat-1…11`, controles del mapa, tooltip y los modales `#myModal` y `#modalOpcionesAtlas`. Sin cambios de JS ni de ids/clases de Mapplic.
- **Nuevo:** `public/css/ev/piel-mapplic.css` (todas las reglas bajo `.ev-piel`). **Cambiado:** `resources/views/inicio.blade.php` (`atributos_body` con `class="ev-piel"` conservando el `style` previo; `fuentes.css` y `piel-mapplic.css` en `@push('estilos')`, tras las demás hojas).
- **Fuera:** ficha `#modal_sitios`, quiz y multimedia (fase Ficha). Limitaciones por marcado/JS no tocado en `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Pruebas:** PHPUnit 470 de 470 (InicioTest 7 de 7); Playwright `mapas`, `menu-radial`, `sesion-ficha-quiz` y `accesibilidad` 33 de 34 y, al repetir, `accesibilidad.spec.js:53` pasa (fallo intermitente preexistente del recorrido de driver.js).
- **Corrección tras revisión en navegador:** el tooltip se salía del viewport porque la piel le sumaba altura (clearfix + `<br>` con `font-size`), y Mapplic coloca con `-outerHeight()` y vuelca debajo si no cabe arriba. Se oculta el `<br>` y el botón «Ver mas» pasa a `position:absolute` (sin clearfix); medido top 52 / bottom 364 en 1366×768. El botón de reencuadrar (`.mapplic-clear-button`) se integra como círculo de vidrio de 44 px. Pruebas: InicioTest 7/7, mapas + menu-radial 20/20.
- **Corrección: la tarjeta del departamento se cerraba sola (defecto preexistente de Mapplic, no de la piel ni del JS de Explora vivo):** en `showLocation()` (`public/mapplic/mapplic.js`) el temporizador de 1550 ms llamaba a `switchLevel(layer.id, false)`, que ejecuta `tooltip.hide()` justo después de que el de 1500 ms mostrara la tarjeta. Ahora se llama con `true` (comentario «Explora:»). Regresión en `tests/Browser/mapas.spec.js` (tarjeta con «Ver mas» visible 3 s después de pulsar el departamento y mover el ratón).

## Explora vivo · Fase Ficha, piel sobre ficha, test y multimedia (2026-11-30)

- **Alcance:** la ficha `#modal_sitios`, el test `#contenedorTest`, la pantalla final `#final`, los visores `#contenedorVideo`/`#contenedorImagenes`, el lightbox `.containerImagenContenido` y los avisos de SweetAlert2 de la portada adoptan el estilo Explora vivo solo con CSS (decisión: «solo cambio de piel»). Sin cambios de JS ni de ids/clases; no se tocó ningún z-index.
- **Nuevo:** `public/css/ev/piel-ficha.css` (todas las reglas bajo `.ev-piel`). **Cambiado:** `resources/views/inicio.blade.php` (enlace tras `piel-mapplic.css`; se elimina el `<style>` inline de SweetAlert2, cuya piel pasa a la hoja nueva; `InicioTest` no lo referenciaba).
- **Detalle:** menú de 16 pestañas como píldoras con scroll propio, prosa a 70ch, pestañas internas como `.ev-chip`, datos rápidos como `.pvf-fact`, opciones del quiz como `.pvf-opt` con estados correcta/incorrecta (con marca ✓/✗ además del color), botones de SweetAlert2 como `.ev-btn` (el azul `#3085d6` con texto blanco daba 3.9:1). Cada `!important` lleva su motivo en el CSS; resumen y limitaciones en `EXPLORA_VIVO_IMPLEMENTACION.md` (Fase Ficha).
- **Verificación visual** (Chromium, 1280×900 y 420×800, claro y oscuro): ficha, quiz (inicio, pregunta, correcta, incorrecta), final, visores, lightbox y avisos de SweetAlert2. Se corrigieron dos defectos hallados así: subrayado del menú al pasar el cursor y píldoras Bandera/Escudo desiguales (el `li + li` de la prosa les añadía margen).
- **Pruebas:** `InicioTest` 7 de 7; PHPUnit 470 de 470 (6168 aserciones); Playwright `sesion-ficha-quiz`, `mapas`, `menu-radial` y `accesibilidad` 35 de 35.
- **Ajustes posteriores:** (1) prosa editorial de la ficha normalizada (CKEditor trae `font-family`/`font-size`/`justify`/márgenes en cm inline: se anulan solo dentro de `#modal_sitios`; `center`, h1-h6 e imágenes intactos); (2) la ficha cabe entera en portátiles: diálogo de `calc(100dvh - 24px)`, cadena flex con `min-height:0` y `.card-body` sin el `height:80vh` inline (`!important`), de modo que desplazan solo el panel y el menú. Medidas (contenido 12 a vh-12 px, página sin scroll): 1366×768 → 12–756, panel 652 px con 1555 de contenido; 1280×720 → 12–708; 1920×1080 → 12–1068; test `#contenedorTest` a 1280×720 → 31–689. Pruebas: `sesion-ficha-quiz.spec.js` 8 de 8.
- **Corrección: tarjeta cortada y «Ver mas» que no abría el lugar (portada, ventana baja):** (1) `Tooltip.position()` de `public/mapplic/mapplic.js` colocaba la tarjeta sin comprobar que cupiera en ningún lado del punto: con 1280×600 la de «Semana Santa (Pamplona)» medía 312 px, no cabía arriba, se volcaba debajo y su borde inferior quedaba en 622 px (mapa de 600) con el botón fuera de la ventana. Defecto de geometría preexistente de Mapplic (el contenido ya tenía `max-height:240px` en `mapplic.css`) que la piel agravó al añadir padding y el botón que sobresale 24 px. Ahora, si no cabe ni arriba ni abajo, se limita el `max-height` de `.mapplic-tooltip-content` al espacio libre del lado mayor (reservando 32 px para el botón); sin tocar CSS ni reintroducir altura extra. (2) `verMas(element)` solo leía `id-departamento`, por lo que abría siempre Descripción; el botón lleva ahora `data-categoria` y `data-lugar` (`mapplic.js`, `set()` y `show()`) y `verMas.js` añade `activarPestanaFicha()`: parte siempre de Descripción, activa la pestaña de la categoría (festividades, sitios_interes, etnias, fauna/flora, personajes_celebres, gastronomia, economia, «música y danza»/artesanias→Cultura) y la sub-pestaña del elemento con `.tab('show')`. Correspondencia lugar↔elemento: por título normalizado (sin tildes/mayúsculas); el id de Mapplic no se relaciona con el id de la ficha. Cobertura sobre los 33 JSON y fichas reales: 119 de 125 lugares con sub-pestaña (sitios 62/65, festividades 10/12, etnias 15/16, fauna 23/23, flora 7/7, personajes 2/2); los 6 sin coincidencia por nombre distinto (Las corralejas, El coleo, Tukanos, Páramos Cundinamarca, Parque Arqueológico de San Agustín, METRO DE MEDELLÍN) abren la pestaña de la categoría. Pruebas nuevas en `tests/Browser/mapas.spec.js`.
- **Ficha: nombres igualados y píldoras en fila horizontal:** (1) «Ver mas» empareja el `title` del JSON con el nombre del elemento de la ficha; se igualaron dos de los seis lugares sin pareja: `antioquia.json` «METRO DE MEDELLÍN» → «Metro de Medellín» (la ficha lleva la errata «Mentro de Medellín» en `departamento_sitios_list.nombre`; se empareja con el alias temporal `ALIAS_ELEMENTO_FICHA` de `verMas.js`, a borrar al corregir la BD) y `guainia.json` «Tukanos» → «Tukano». Sin cambio por no existir elemento equivalente: «El coleo» (Meta), «Páramos Cundinamarca», «Parque Arqueológico de San Agustín» (está en `caqueta.json` pero es del Huila) y «Las corralejas» (Sucre; lo más cercano, «Fiestas del 20 de Enero en Sincelejo», es una decisión editorial). Cruce JSON↔ficha: de 125 lugares con sub-pestaña, 121 emparejan. (2) `public/css/ev/piel-ficha.css` §1.6: las sub-pestañas pasan de repartirse el ancho (`nav-justified`, círculos con texto en 3-4 líneas) a una fila de píldoras `flex: none`, `nowrap`, alto 44 px, nombre con elipsis a 28ch (el texto íntegro sigue en el DOM), `overflow-x: auto` sin barra, snap y degradado en los bordes. `public/mapplic/verMas.js`: al abrir se acerca el enlace activo con `scrollIntoView({inline:'nearest', block:'nearest'})`. Prueba nueva en `tests/Browser/mapas.spec.js` (sub-pestaña activa y píldora < 48 px).

## Explora vivo · Resumen del departamento en la tarjeta del mapa (2026-11-30)

- **Petición del responsable:** en la portada, al pulsar un departamento, la tarjeta de Mapplic solo mostraba el título y la `description` de una palabra de `departamentos.json` («Cesar.»). Ahora muestra capital, población, clima, temperatura, extensión y un extracto; «Ver mas» sigue abriendo la ficha completa.
- **API (nueva):** `GET /api/v1/departamentos/{id}/resumen` (y su gemela legada `/api/...`, como el resto) con el mismo `throttle:api` y validación de id (`[0-9]{1,9}`) que ficha y preguntas. Devuelve `{id, nombre, capital, poblacion, clima, temperatura, extension, extracto}`, todo texto plano. Salen de: `list_departamentos.nombre/capital` y `departamento_descripcion.poblacion/clima/temperatura/extension` (las mismas columnas que `mostrarDescripcion()` de `verMas.js` pinta en `#descCapital`, `#descPoblacion`, `#descClima`, `#descTemperatura`, `#descExtension`); el `extracto` es el inicio de `departamento_descripcion.contenido` sin etiquetas, scripts, estilos ni URIs `data:`, con entidades decodificadas, espacios colapsados y recortado a 280 caracteres por límite de palabra con «…» (máx. 281). Solo se lee UNA fila más el nombre/capital (no las 16 secciones ni las listas 1:N). 404 `{error}` como la ficha, que en `/api/v1` pasa a RFC 9457 por `ErroresProblemJson`.
- **Caché:** `config/explora.php` `resumen_cache_ttl` (`EXPLORA_RESUMEN_CACHE_TTL`, 3600 s; 0 = desactivada; añadida a `.env.example` y `deploy/env.produccion.ejemplo`, que `DespliegueArchivosTest` exige). Se usa `Cache::get` + `Cache::put` y no `Cache::remember` para no guardar los 404 (nadie llena la caché con ids inventados, mismo criterio que el ranking). No usa `CacheLecturaPublica`: el cuerpo es diminuto y no necesita ETag.
- **Archivos nuevos:** `app/Support/ResumenDepartamento.php` (consulta, limpieza y caché), `app/Http/Controllers/Api/ResumenDepartamentoController.php`, `public/js/ev/resumen-departamento.js`, `tests/Feature/ResumenDepartamentoTest.php`, `tests/Contract/ResumenContractTest.php`. **Modificados:** `routes/api.php`, `config/explora.php`, `.env.example`, `deploy/env.produccion.ejemplo`, `docs/openapi.yaml` (operación `obtenerResumenDepartamento` y esquema `ResumenDepartamento`), `public/mapplic/mapplic.js` (`Tooltip.describir()`, usada por `set()` y `show()`), `public/css/ev/piel-mapplic.css` (sección 5b), `resources/views/inicio.blade.php` (script tras `chat.js` y antes de `mapa-comun.js`), `tests/Feature/InicioTest.php` (orden de scripts), `tests/Feature/OpenApiTest.php`, `tests/Browser/mapas.spec.js`, `tests/Browser/xss.spec.js`.
- **Front:** el módulo aparte (no dentro de `mapplic.js`) deja el plugin con una sola llamada nueva y permite probar/leer la lógica por separado; solo la portada lo carga (los mapas temáticos usan `mapplic_generico.js`). Condición de «es departamento»: `(category === 'departamentos' || category === 'hidden') && id_departamento > 0` (`departamentos.json`: 33 ubicaciones `departamentos`; `colombia.json`, que Mapplic añade a cada subnivel: 33 `hidden`; los lugares de los subniveles llevan su propia categoría y descripción y no se tocan). Esqueleto con `aria-busy`, caché en memoria por id (también para peticiones en curso), descarte de respuestas tardías con la marca `data-resumen-id`, DOM solo con `createElement/textContent` y, si la petición falla, se restaura el texto original. Tras pintar se llama a `Tooltip.position()`, de modo que el ajuste «Explora:» de `max-height` sigue funcionando.
- **Pruebas:** PHPUnit 481 de 481 (6908 aserciones; nuevas: `ResumenDepartamentoTest` 8, `ResumenContractTest` 2, un caso en `OpenApiTest`); Playwright `mapas`, `sesion-ficha-quiz`, `xss` y `menu-radial` 37 de 37 (incluye las dos pruebas nuevas de la tarjeta, a tamaño por defecto y a 1280×600, y el caso XSS).
- **Pulido de la tarjeta (2026-11-30):** orden título → extracto (3 líneas) → rejilla 2×2 (Capital, Población, Extensión, Clima) → Temperatura en una fila a todo el ancho (máx. 2 líneas, texto completo en `title`); hechos compactos (6px 10px, valor 0.95rem). Formato en `resumen-departamento.js`: población con `Intl.NumberFormat('es-CO')` + « hab.» (si no es numérica, tal cual); clima con un mapa explícito (valores en la BD: calido, calido2, frio, húmedo, seco, templado, tropical); vacíos como «—» sin ocultar la celda. CSS: `mapplic.css` limita el contenido a 240 px, así que `.mapplic-tooltip-content:has(.ev-resumen)` sube el tope a 290 px (el ajuste «Explora:» pone su `max-height` en línea y sigue ganando); `css/style.css` fija `.mapplic-tooltip p {color:#424242 !important}` (ilegible en oscuro), por lo que el extracto y la regla general de la tarjeta usan `!important` con su motivo. Pruebas: `mapas.spec.js` + `xss.spec.js` 22 de 22 (la de 1366×768 comprueba que el extracto es visible y el contenido no desborda).

## Explora vivo · Portada, detalles de la maqueta, tanda 1 (2026-11-30)

- **Alcance:** barra superior de píldoras (logo, controles del mapa, accesibilidad, tema), aviso inicial no bloqueante en lugar del modal de pantalla completa, coordenadas de desarrollo ocultas. El tutorial automático de la portada deja de arrancar solo. Detalle y decisiones en `EXPLORA_VIVO_IMPLEMENTACION.md` («Portada: detalles de la maqueta (tanda 1)»).
- **Nuevos:** `resources/views/partials/barra-superior.blade.php`, `partials/aviso-pantalla-completa.blade.php`, `public/css/ev/piel-portada.css`, `public/js/ev/aviso-inicio.js`, `tests/Browser/portada-barra.spec.js`, `tests/Browser/helpers/aviso.js`. **Modificados:** `inicio.blade.php`, `partials/menu-accesibilidad.blade.php` (parámetro `botonExterno`), `public/css/ev/piel-mapplic.css` (§2 barra lateral, §4 controles en la barra, §6 coordenadas, §7 sin reglas de `#myModal`), `public/js/inicio.js` (`moverControlesAlaBarra`), `public/js/mapa-comun.js` (guardas de `#myModal`), `public/driver/tutorial.js`, `tests/Feature/InicioTest.php`, `tests/Browser/{mapas,menu-radial}.spec.js`, `tests/Browser/helpers/tutorial.js`.
- **Decisiones:** `#myModal` se conserva como id del aviso (ya no es modal de Bootstrap); `developer:true` se mantiene y las coordenadas se ocultan con CSS; `#btn_menu_accesibilidad` se reubica (no se duplica) en la barra; los controles de Mapplic se mueven a la barra por JS (los crea Mapplic de forma asíncrona).
- **Pruebas:** PHPUnit 481 de 481 (6935 aserciones); Playwright completo 147 de 147 (incluye las 8 de `portada-barra.spec.js`). Verificación visual en escritorio, claro y oscuro, 1366×768 y 1280×720.

## Explora vivo · Portada, detalles de la maqueta, tanda 2 (2026-11-30)

- **Alcance:** mapa de Mapplic a todo el ancho; la barra lateral pasa a panel de vidrio flotante «Categorías» con botón «Categorías · activa» (`localStorage 'ev-pv-cats'`); el buscador de Mapplic se mueve a la barra superior. Detalle en `EXPLORA_VIVO_IMPLEMENTACION.md` («Portada: detalles de la maqueta (tanda 2)»).
- **Nuevos:** `public/js/ev/categorias-portada.js`, `tests/Browser/portada-categorias.spec.js`. **Modificados:** `public/css/ev/piel-mapplic.css` (§2 contenedor 100 %, barra fixed, buscador), `public/css/ev/piel-portada.css` (§5), `partials/barra-superior.blade.php` (`#pv-buscador`), `inicio.blade.php`, `public/js/inicio.js`, `public/driver/tutorial.js` (pasos), `public/mapplic/mapplic.js` (`zoomTo` con `espacioTapadoIzquierda()` y `Tooltip.position()` con `margenSuperiorTapado()`, marcados `// Explora:`; 0 en mapas temáticos), `tests/Feature/InicioTest.php`.
- **Decisión:** vía CSS (contenedor 100 % + barra fixed) porque Mapplic lee `container.width()` en cada cálculo; los dos ajustes en `mapplic.js` solo compensan lo que tapan el panel y la barra.
- **Pruebas (tanda 2):** PHPUnit 481 de 481 (6940 aserciones); Playwright completo 153 de 153 (6 nuevas en `portada-categorias.spec.js`). Verificación visual en escritorio, claro y oscuro, 1366×768 y 1280×720.

## Explora vivo · Portada, panel «Categorías» compacto con chips (2026-12-01)

- **Alcance:** el panel de la tanda 2 pasa de acordeón de 300 px a panel de 220 px y más translúcido, con chip «Todas» (total calculado de los datos), chips de categoría de selección única y la lista de lugares bajo el chip elegido; búsqueda que respeta el chip; títulos «Etnias» y «Música y danza» corregidos. Detalle en `EXPLORA_VIVO_IMPLEMENTACION.md` («Portada tanda 2, ajuste»).
- **Modificados:** `public/css/ev/piel-mapplic.css` (§2 y §3), `public/js/ev/categorias-portada.js`, `public/departamentos.json` (solo `title` de 2 categorías), `public/driver/tutorial.js` (textos), `tests/Browser/portada-categorias.spec.js`.
- **Pruebas:** PHPUnit 481 de 481 (6940 aserciones); Playwright completo 159 de 159 (6 nuevas en `portada-categorias.spec.js`).

## Explora vivo · Portada, panel «Categorías» igualado a la maqueta con medidas (2026-12-01)

- **Método:** script de Playwright (fuera del repositorio) que abre `http://localhost:8081/portada.html` y la app a 1366×768, abre el panel con «Todas» y compara `getComputedStyle` + `getBoundingClientRect` de la píldora de marca, la cabecera «Categorías · Todas», el panel, los chips «Todas», «Departamentos», «Etnias» y «Personajes célebres», sus puntos y contadores.
- **Diferencias encontradas (antes) y corrección** (`piel-mapplic.css` §2-§3, `piel-portada.css`):
  - Chips: relleno 3×12 → **4×16**, alto 36 → **34**, `white-space: normal` → **nowrap** («Personajes célebres» ocupaba 2 líneas: 43,6 px), hueco entre chips 3 → **1 px**, fondo semitransparente al 82 % → **sólido** (`--pm-soft`, como la maqueta), línea del contador 1,6 → **1,2** (alto 20,8 → 15,6).
  - Cabecera «Categorías · Todas»: Nunito 400 sin borde → **Fredoka 600**, interlineado 1,2, borde transparente 2 px, relleno 4×8×4×12, alto 38, nowrap.
  - Panel: desenfoque 8 → **16 px** (`--ev-glass-blur`); lista sin relleno lateral; borde de pantalla 12 → **16 px** (`--pv-edge`); panel en `top: 60px`.
  - Píldoras de la barra: fondo `--ev-glass-bg` (.68) y sombra `--ev-shadow-sm` (antes `-strong` y sombra grande).
  - Marca: antes círculo de 50 px con el isotipo; ahora la píldora de la maqueta sin «← Tablero»: relleno 4×8, alto 46, **logo completo (`img/logo.png`) de 36 px**, y el isotipo de 32 px solo a ≤ 720 px como la maqueta. Enlaza a `/` con el mismo texto accesible. Las píldoras de la barra arrancan a 8 px del borde (`align-items: flex-start`).
- **Diferencia deliberada:** el panel mide **224 px** (maqueta 200) y los chips 216 (maqueta 192): con 200 px el contador «2» de «Personajes célebres» se sale del chip (defecto de la maqueta); con 224 cabe en una línea (contador 22,9 px, como la maqueta).
- **Resultado:** tras la corrección coinciden con la maqueta (±1 px) familia, tamaño, peso, interlineado, espaciado, relleno, borde, radio, colores, fondo, punto, contador, hueco entre chips y `white-space`; solo difieren el ancho del panel/chips (arriba), la altura del panel (la maqueta añade una nota) y la posición del logo (sin botón «Tablero»).
- **Intermitencia corregida:** en la suite completa fallaba a veces `menu-radial.spec.js` («recorrido guiado»: `aria-expanded` del botón «+» quedaba sin valor tras cerrar el tour porque driver.js lo borra después de nuestra restauración); `tutorial.js` repone ahora el valor real en 3 instantes tras `onDestroyed`.
- **Pruebas:** PHPUnit 481 de 481 (6942 aserciones); Playwright completo 159 de 159.

## Explora vivo · Portada rota en Firefox (2026-12-01)

- **Síntoma:** en Firefox 161 el mapa quedaba al 70 % (columnas blancas), la barra lateral en el flujo, sin vidrio y bajo el logo. Todas las tandas se habían verificado solo en Chromium.
- **Causa:** listas de selectores con `:-webkit-full-screen` en `public/css/ev/piel-mapplic.css` §2; Firefox no conoce ese pseudo-selector e invalida la regla entera. Ver `EXPLORA_VIVO_IMPLEMENTACION.md` («Compatibilidad con Firefox»).
- **Cambio:** `piel-mapplic.css` §2 (reglas `.ev-piel .mapplic-container` y `.ev-piel .mapplic-sidebar` sin la variante `:-webkit-full-screen`, con el porqué comentado). **Nuevo:** `tests/Feature/CssNavegadoresTest.php` (guarda contra pseudo-selectores con prefijo de motor fuera de `:is()`).
- **Medidas en Firefox 161, 1280×610 (BiDi):** sidebar `0,0,384,610` → `16,60,224,474`; contenedor `384,0,896,610` → `0,0,1280,610`; `backdrop-filter` de la barra `none` → `blur(16px) saturate(1.4)`; `position` `relative` → `fixed`.
- **Pruebas:** PHPUnit 482 de 482 (6943 aserciones); Playwright completo 159 de 159.

## Explora vivo · Portada: animaciones del panel, despliegue de categorías y alejar el mapa (2026-12-01)

- **Alcance:** (1) transiciones y animaciones del panel «Categorías» igualadas a la maqueta (medidas con `getAnimations()`/estados hover y pulsado); (2) lista de lugares bajo el chip con despliegue `grid-template-rows` y entrada escalonada de filas, sin el `slideToggle` de Mapplic; (3) se puede alejar hasta ver Colombia entera (encuadre «contain») con el mapa centrado y fondo desenfocado. Ver `EXPLORA_VIVO_IMPLEMENTACION.md` («Portada: animaciones del panel…»).
- **Modificados:** `public/css/ev/piel-mapplic.css` (§2 panel sin transición y cerrado `width: auto`, fondo del contenedor, §3 grid de categoría y lista), `public/css/ev/piel-portada.css` (§5 cabecera como `.ev-btn`, §6 animaciones), `public/js/ev/categorias-portada.js` (`--i`, rebote, `.ev-entra`, `resize` al abrir/cerrar), `public/mapplic/mapplic.js` (`// Explora:` opción `alejar`: `escalaMinima`, `alturaBarraSuperior`, `normalizeX/Y`, `containscale`), `public/js/inicio.js` (`alejar: true`), `tests/Browser/portada-categorias.spec.js`.
- **Pruebas:** PHPUnit 482 de 482 (6943 aserciones); Playwright completo 163 de 163 (4 nuevas). Verificado también en Firefox 161 por BiDi (mapa alejado al máximo, lista desplegándose).

## Explora vivo · Cabecera del panel «Categorías» sin desbordes (2026-12-01)

- **Defecto:** con una categoría de nombre largo activa («Departamentos», «Personajes célebres»…) la cabecera `Categorías · <activa> ↑` crecía por encima del ancho del panel (el botón `flex:1` con contenido `nowrap` tenía `min-width: auto`) y la flecha quedaba cortada en el borde derecho.
- **Corrección** (`piel-portada.css` §5, `piel-mapplic.css` §2, `categorias-portada.js`): `min-width: 0` en la cabecera y el botón; punto, «Categorías» y flecha con `flex: none`; el nombre activo `flex: 1 1 auto; min-width: 0` alineado a la derecha con una línea y `text-overflow: ellipsis`; su nombre completo en `title` cuando cabe recortado (el texto íntegro sigue en el DOM); píldora cerrada con `max-width: 224px` (ancho del panel abierto).
- **Verificación:** las 11 categorías activas, panel abierto y cerrado, en Chromium (prueba `portada-categorias.spec.js`, 2 pruebas por estado + contadores de chips) y en Firefox 161 por BiDi: ningún hijo de la cabecera sobresale, el botón queda dentro del panel (≤ 224 px) y la flecha mide siempre 18 px. Con la píldora cerrada se recortan con «…» los nombres que no caben en 224 px (Departamentos, Sitios de interés, Gastronomía, Festividades, Música y danza, Personajes célebres).
- **Pruebas:** `portada-categorias.spec.js` + `portada-barra.spec.js` 27 de 27.

## Explora vivo · Portada: animación «Construyendo el mapa» mientras carga el mapa (2026-12-02)

- **Motivo:** al abrir `/` aparecían antes el panel «Categorías» y los botones que el mapa (pesado: `colombia.svg` + `colombia.webp` de 1,7 MB + 34 JSON); en local el mapa está listo a ~2,5 s.
- **Cambio:** cargador que cubre solo la zona del mapa (z-index 4, bajo barra, panel, aviso y menú radial): contorno de Colombia que se dibuja (SVG de ~220 puntos generado a partir de `colombia.svg`, `stroke-dashoffset`), relleno, destello y puntos por regiones, texto «Construyendo el mapa…» y mensajes rotativos; claro/oscuro por tokens; `role="status"`, `aria-busy` en `#mapplic`; movimiento reducido = contorno estático. Salida a los 600 ms como mínimo (desvanecido 400 ms y entrada del mapa con `scale(1.02)→1`), tope de seguridad de 15 s con `console.warn`.
- **Detección de «mapa listo»:** `public/mapplic/mapplic.js` (callback del SVG del nivel inicial + imagen embebida cargada) dispara `explora:mapa-listo`. El aviso «Explora a pantalla completa» espera a `explora:carga-terminada`.
- **Archivos:** `resources/views/partials/cargando-mapa.blade.php`, `public/css/ev/carga-mapa.css`, `public/js/ev/cargando-mapa.js` (nuevos); `resources/views/inicio.blade.php`, `resources/views/partials/mapa-contenedor.blade.php` (variable opcional `$cargandoMapa`), `public/mapplic/mapplic.js`, `public/js/ev/aviso-inicio.js`; pruebas `tests/Feature/InicioTest.php`, `tests/Browser/portada-carga.spec.js` (nuevo, 5) y `tests/Browser/portada-barra.spec.js` (plazo del aviso tras recargar).
- **Verificación:** Chromium y Firefox 161 (BiDi) a 1366×768 en claro y oscuro. Oportunidades de rendimiento (no implementadas) descritas en `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Pruebas:** PHPUnit 478 de 482 (los 4 fallos son de perfiles/avatar por una fila obsoleta en `explora_test`, ajena a este cambio); Playwright completo 171 de 171 (166 previos + 5 nuevos de `portada-carga.spec.js`).

## Explora vivo · Portal de juegos `/juegos` rehecho según la maqueta (2026-12-02)

- **Motivo:** decisión del responsable: rehacer el portal (no solo piel) con siete tarjetas, filtro por nivel, ranking por juego, cifras del hero y aviso de invitado; sin Bootstrap, AOS ni SweetAlert.
- **Cambio:** vista nueva (`layouts/base` + tokens/fuentes/base/components/radial + `portal-juegos.css`), catálogo único de juegos (`App\Support\CatalogoJuegos`), inicio/cierre de sesión con `<dialog>` propios sobre la misma API, ranking real (`GET /api/v1/ranking`, por juego + nivel + categoría, carga perezosa por pestaña con esqueleto, vacío y error) y menú radial con «Juegos» como página actual (Mapa/Test/Chat → `/`). Niveles reales: Principiante y Experto en seis juegos, Intermedio solo en el Rompecabezas y banderas sin niveles («Normal»); la maqueta suponía tres para casi todos.
- **Archivos:** `app/Support/CatalogoJuegos.php`, `public/css/ev/portal-juegos.css`, `public/js/ev/portal-juegos.js`, `tests/Feature/CatalogoJuegosTest.php`, `tests/Browser/portal-juegos.spec.js` (nuevos); `resources/views/juegos/portal.blade.php`, `app/Http/Controllers/PortalJuegosController.php`, `resources/views/partials/menu-radial.blade.php` (variante `paginaActual`), `tests/Feature/{PerfilPortalTest,JuegosPaginasTest,AccesibilidadBasicaTest}.php`, `tests/Browser/{portal,accesibilidad}.spec.js`, `tests/Browser/fixtures.php` (modificados). No se borró nada del portal antiguo: candidatos a retirar listados en `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Verificación:** Chromium y Firefox 161 (BiDi), 1366×768 y 1280×720, claro y oscuro, comparado con la maqueta.
- **Pruebas:** PHPUnit 487 de 491 (los 4 fallos son los conocidos de perfiles/avatar por la fila obsoleta de `explora_test`; incluye `CatalogoJuegosTest` nuevo y `ServidorDesarrolloTest` actualizado); Playwright completo 194 de 195 (portal.spec.js y portal-juegos.spec.js nuevos/actualizados); el fallo restante es `sesion-ficha-quiz.spec.js` «login desde el menú de accesibilidad» (portada, `iniciarSesion.js`), que coincide con cambios simultáneos de otro trabajo en esos archivos y no toca el portal.

## Explora vivo · Portada: diálogo de accesibilidad como la maqueta (2026-12-02)
- **Motivo:** el responsable vio el menú de accesibilidad de la portada distinto a la maqueta: seguía siendo el panel heredado (botones grises de Bootstrap), sin porcentaje del tamaño, sin contraste alto, sin «Restablecer»/«Listo» y sin recordar las preferencias.
- **Cambio:** en `/` el botón de la barra abre un `<dialog>` modal como el de `portada.html`: tamaño del texto por escalones (87,5–150 % del `font-size` de `<html>`), modo dislexia, contraste alto, «Empezar tour», fila «Tu cuenta» (iniciar sesión / mi perfil / cerrar sesión, que antes vivían en el panel heredado) y «Restablecer»/«Listo». Preferencias en `localStorage['ev-a11y']`, aplicadas en el `<head>` sin parpadeo. El panel «Categorías» mide en `rem` para crecer con el texto. El tour de la portada resalta el botón de accesibilidad en lugar de los botones del panel. Los mapas temáticos conservan el panel heredado.
- **Archivos:** `resources/views/partials/dialogo-accesibilidad.blade.php`, `public/js/ev/accesibilidad-portada.js`, `tests/Browser/portada-accesibilidad.spec.js` (nuevos); `resources/views/inicio.blade.php`, `resources/views/partials/barra-superior.blade.php`, `resources/views/partials/menu-accesibilidad.blade.php` (se quita el parámetro `botonExterno`, ya sin uso), `public/css/ev/piel-portada.css`, `public/css/ev/piel-mapplic.css`, `public/js/mapa-comun.js`, `public/driver/tutorial.js`, `public/mapplic/js/iniciarSesion.js`, `tests/Feature/InicioTest.php`, `tests/Browser/portada-barra.spec.js`.
- **Verificación:** Chromium y Firefox 161 (BiDi), 1366×768, comparado con la maqueta.
- **Pruebas:** Playwright `portada-accesibilidad.spec.js` 6/6 (nuevo); `sesion-ficha-quiz`, `portada-barra`, `accesibilidad`, `mapas`, `menu-radial` en verde ejecutados solos. PHPUnit 486/491 (4 fallos conocidos de la fila 1102 + `ServidorDesarrolloTest` del portal de juegos, ajeno).

## Explora vivo · Portada: tarjeta del departamento como la maqueta (2026-12-02)
- **Motivo:** la tarjeta mostraba extracto, rejilla 2×2, temperatura y un solo «Ver mas»; la maqueta pide insignia, subtítulo, tres insignias con icono y dos botones.
- **Cambio:** `resumen-departamento.js` pinta insignia «Departamentos», «Capital: X», insignias de población/clima/extensión (temperatura en el `title` del clima) y los botones «Ver ficha» (`verMas`) y «Hacer el test» (`verTest`); el esqueleto imita esa forma. El «Ver mas» legado se oculta mientras haya `.ev-resumen` y vuelve si la petición falla. `Tooltip.position()` no reserva los 32 px del «Ver mas» en esas tarjetas.
- **Archivos:** `public/js/ev/resumen-departamento.js`, `public/css/ev/piel-mapplic.css`, `public/mapplic/mapplic.js`, `EXPLORA_VIVO_IMPLEMENTACION.md`. Pruebas de navegador pendientes de actualizar.

## Explora vivo · Ficha del departamento: panel lateral no modal, modo ampliado y barra de secciones (2026-12-02)
- **Qué cambia:** `#modal_sitios` pasa de diálogo modal grande con menú vertical a un **panel lateral derecho NO modal** (sin velo; el mapa sigue navegable y un clic en él no la cierra; Escape y la «×» sí). Botón de cabecera `#ev_ficha_ampliar` → modo **ampliado** (`ev-ficha--ampliada`, casi pantalla completa con velo que bloquea el mapa; clic en el velo reduce sin cerrar; al cerrar/reabrir vuelve al modo normal). Las 15 secciones forman una **barra horizontal** (`role="tablist"`) con flechas `#ev_ficha_flecha_izq`/`#ev_ficha_flecha_der`, degradados, pestaña activa centrada, teclado (flechas/Inicio/Fin) y píldoras de una línea de ≥ 44 px. Pie con «Hacer el test» (`#ev_ficha_test`, reutiliza `verTest()`).
- **Menú radial:** el panel termina 92 px sobre el borde inferior y el «+» (`#btn_menu_circular`) no se mueve; con la ficha en modo normal el radial sube a `z-index:1060` mediante `body.ev-ficha-abierta` (no `body.modal-open`, para no subirlo sobre otros modales con velo). En modo ampliado vuelve a su z-index y lo cubre el velo.
- **Bug corregido:** `PESTANA_POR_CATEGORIA.personajes_celebres` apuntaba a «Personajes» (no existe); ahora es «Personajes célebres».
- **Riesgo conocido, no tocado:** `mostrarDescripcion()` sigue sin guardas ante secciones `null` de la API.
- **Incidente durante el desarrollo:** un generador del parcial dejó 14 paneles con la clase `bhoechie-tab-contentNone` (todos visibles); corregido y vigilado por `InicioTest`.
- **Archivos:** `resources/views/partials/ficha-departamento.blade.php`, `public/css/ev/piel-ficha.css`, `public/js/mapa-comun.js`, `public/mapplic/verMas.js`, `tests/Browser/ficha-panel.spec.js` (nuevo), `tests/Feature/InicioTest.php`, `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Pruebas:** InicioTest 9/9, FichaContractTest 6/6, `ficha-panel.spec.js` 7/7 (Edge).
- **Ficha y tarjeta del mapa (2026-12-02):** al abrir la ficha se cierra solo la tarjeta de Mapplic (`window.ExploraMapa.cerrarTarjeta()`, definida en `public/mapplic/mapplic.js`, usa `tooltip.hide()` sin tocar deeplink ni cámara). Con la ficha abierta se puede elegir otro departamento: su tarjeta se abre y «Ver ficha» recarga la ficha (`data-departamento` y `#departamento_seleccionado` se actualizan); `verMas.js` ya no deja registrado un `shown.bs.modal` huérfano cuando la ficha estaba abierta. Prueba nueva en `tests/Browser/ficha-panel.spec.js` (8/8 con Edge).
- **Ficha a la izquierda (2026-12-02):** a petición del usuario, el panel de la ficha (modo normal) pasa al lado IZQUIERDO (`left:16px; top:60px; bottom:16px`; en ≤ 640 px `left:8px` y `bottom:92px`), ocupando el sitio del panel «Categorías», que se oculta mientras está abierta (`body.ev-ficha-abierta:not(.ev-ficha-ampliada) .mapplic-sidebar`) y vuelve al cerrarla. El «+» del menú radial queda libre en la derecha. Modo ampliado sin cambios. Archivos: `public/css/ev/piel-ficha.css`, `ficha-departamento.blade.php`, `verMas.js` (comentarios), `tests/Browser/ficha-panel.spec.js`, `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Clic en el mapa cierra la ficha y logo mayor (2026-12-02):** en modo normal, un clic (no arrastre, rueda ni zoom) sobre el mapa cierra la ficha y devuelve «Categorías»; el clic en un departamento/pin abre además su tarjeta (`verMas.js`). El logo de `.pv-top` sube de 36 a 50 px (isotipo móvil 44 px), la píldora a `--pv-brand-h` 60/54 px y el `top` de «Categorías» y de la ficha pasa a `8px + --pv-brand-h + 8px`. Archivos: `verMas.js`, `piel-portada.css`, `piel-mapplic.css`, `piel-ficha.css`, `tests/Browser/ficha-panel.spec.js` (9/9 con Edge), `EXPLORA_VIVO_IMPLEMENTACION.md`.
- **Barra de secciones desplazable (2026-12-02):** además de flechas y teclado, la barra de la ficha se mueve con la rueda vertical (→ horizontal, solo si hay recorrido; listener `wheel` no pasivo acotado a la barra), con arrastre del ratón (umbral 5 px, `cursor: grab/grabbing`, sin scroll-snap mientras se arrastra y sin disparar el clic de la pestaña tras arrastrar) y de forma táctil nativa (`touch-action: pan-x`, `overscroll-behavior-x: contain`). Flechas, degradados y estado deshabilitado siguen el evento `scroll`. Archivos: `public/js/mapa-comun.js`, `public/css/ev/piel-ficha.css` §1.3, `tests/Browser/ficha-panel.spec.js`.

## Pruebas: `pedigital` simulada en SQLite en memoria (2026-12-02)

- **Motivo:** `php artisan test --testsuite=Feature` daba 24 fallos. 23 eran de inicio de sesión y perfil (`AutenticacionTest` 15, `PerfilPortalTest` 8): la base real `pedigital` es de solo lectura y no contiene las cuentas `usuario1..3`, así que el login respondía 401 y el ayudante de escritura exigía una base `*_test` que ya no existe. El 24.º, `ModelosExploraTest::usuario pedigital se lee sin exponer el hash`, esperaba 1672 usuarios y la clave `password` para el id 1.
- **Cambio:** nuevo trait `tests/Concerns/PedigitalEnMemoria.php`, usado por `tests/TestCase.php`: en cada `setUp` reemplaza por completo la conexión `pedigital` por SQLite `:memory:` (aborta si no queda así), crea `users` con las columnas del legado (`login_usuario` sin distinguir mayúsculas, como la colación de MySQL), siembra 3 cuentas con contraseña `password` y deja la conexión en solo lectura (`PRAGMA query_only`). `conEscrituraEnPedigital()` abre la escritura solo durante el callback. La guarda de `TestCase` ahora exige host local solo para `mysql` (`explora`). `AutenticacionTest` y `PerfilPortalTest` usan ese ayudante (ya no dependen de `LEGACY_DB_USER/PASS` ni de `pedigital_rw`); `ModelosExploraTest` compara con el número de cuentas sembradas. README (sección Pruebas) actualizado.
- **Garantía:** ninguna prueba abre una conexión MySQL a `pedigital`. `explora` sigue siendo la base real local (decisión previa del responsable); `ServidorDesarrolloTest` y su guarda `EXPLORA_SOLO_BD_PRUEBA` del router no se modificaron.
- **Pruebas:** `php artisan test`: 448 aprobadas, 44 omitidas (las de `explora_migtest`, que no existe), 0 fallidas.

## Pruebas de navegador (Playwright): sin `explora_test` ni `pedigital_test` (2026-12-02)

- **Motivo:** `fixtures.php`, `playwright.config.js` y `comparar-paginas.php` seguían forzando las bases `_test` eliminadas, y `pedigital` real (solo lectura) no tiene `usuario1..3`.
- **Inventario:** usos de `_test` en `tests/Browser/fixtures.php`, `playwright.config.js` (env del `webServer`), `tests/Equivalencia/comparar-paginas.php`, comentarios de `ayudas.js`, `ci.yml`, `.env.example`, README y docs (las notas históricas de fases anteriores en este registro, `INFORME_PRUEBAS`, `PLAN_*`, `ESQUEMA_BASE_DATOS` y `GUIA_DESPLIEGUE` se conservan: describen lo que ocurrió entonces). El guardia legado `EXPLORA_SOLO_BD_PRUEBA` y su prueba `ServidorDesarrolloTest` no cambian.
- **Diseño:** nueva clase `tests/Support/PedigitalSqlite.php` (esquema de `users` + cuentas, compartida con el trait `PedigitalEnMemoria`, que se refactorizó sin cambiar su comportamiento). Para Playwright, `fixtures.php sembrar` crea `storage/framework/testing/pedigital-e2e.sqlite` (ignorado por Git) y `limpiar` lo borra; el servidor de pruebas arranca con `PEDIGITAL_DB_DRIVER=sqlite`, `PEDIGITAL_DB_DATABASE=<archivo>` y `EXPLORA_E2E=1`, solo en su proceso (`.env` y el servidor del puerto 8080 no cambian). `config/database.php` lee el driver de `pedigital` con `env('PEDIGITAL_DB_DRIVER','mysql')` (sin la variable, igual que antes). Guarda en `servidor-desarrollo.php`: con `EXPLORA_E2E=1` toda ruta de Laravel da 500 si `pedigital` no es sqlite con archivo `pedigital-e2e.sqlite` (variables solo del entorno, no de `.env`) o si `explora` no es local; `fixtures.php` aborta con las mismas condiciones. Escrituras en `explora` (base real local): solo filas `E2E-` de `resultado_juegos` y el perfil del usuario 1, restaurados en `limpiar` (setup y teardown), como antes. `comparar-paginas.php` usa SQLite en memoria para el perfil.
- **No se tocó** la base real `pedigital` (ni lectura ni escritura), no se ejecutaron migraciones y no se mostraron secretos.
- **Pruebas:** ver el informe final de la tarea (Playwright con Edge mediante una config temporal fuera del repo, y PHPUnit).


## Menú radial: se quita el ítem «Test» (2026-12-02)

- **Cambio:** el radial de la portada («+») pasa de 6 a 5 ítems (Mapa, Juegos, Chat, Línea de tiempo, Viaja y explora) porque «Hacer el test» ya está en la tarjeta del departamento y en la ficha. Se quita `#btn_menu_test` de `partials/menu-radial.blade.php` (también en la variante `/juegos`) y su paso del recorrido guiado (`public/driver/tutorial.js`). `radial.js` deriva el reparto del número de ítems (22,5° entre ítems de 0° a 90°; radio mínimo por cuerda ≈159 px, antes ≈198 px; ítems de 60 px sin solaparse); solo se actualizaron comentarios y el valor de reserva de `--n` en `radial.css`. `verTest()`, `menu-acciones.js` y el quiz se conservan.
- **Pruebas:** `menu-radial.spec.js` (5 ítems y comprobación de que «Test» ya no está) y `portal-juegos.spec.js` (5 ítems; Mapa y Chat llevan a la portada) actualizadas.


## Explora vivo · Marco de los juegos (fase 1) (2026-12-02)

- **Cambio:** los 7 juegos (`/juegos/juegos/<slug>/`) llevan un marco común según `docs/mockups/explora-vivo/juego.html`: capa de fondo «mundo» (6 paisajes con los fondos reales ya existentes; clave `localStorage['ev-juego-mundo']`), HUD de vidrio sticky (volver al portal, `h1` con el nombre real del catálogo, «Mundo», pantalla completa, tema), `<main id="contenido-principal">` (laberinto y banderas-color ya tienen «Saltar al contenido»; se quitaron `role="main"` e ids duplicados), y diálogos nativos `<dialog>`: `#dlg-mundo`, `#dlg-fs` (sustituye al SweetAlert de `pantalla_completa.js`, clave `ev-juego-fs-nopreguntar`) y `#modal_guardar_resultado` (sustituye al modal de Bootstrap de `terminar_juego.js`: estado de guardado con «Reintentar», avatares como `radiogroup`, Top 5 en tabla `ev-ranking` con la fila propia en `aria-current`, «Volver al portal» / «Jugar de nuevo»; sin estrellas porque no hay regla definida). La API HTTP y los ids/clases del contrato no cambian (solo desaparece `#row_guardar_resultado`). Los modales de nivel/categoría de cada juego reciben una piel base común bajo `body.jv-game`; su lógica no se toca (fase 2: lienzo y HUD propios).
- **Archivos:** nuevos `public/css/ev/piel-juego.css`, `public/js/ev/marco-juego.js`, `resources/views/juegos/marco/{cabecera,dialogos}.blade.php`, `tests/Browser/marco-juego.spec.js`; reescritos `resources/views/layouts/juego.blade.php`, `public/juegos/js/{pantalla_completa,terminar_juego}.js`, `public/juegos/css/terminar_juego.css`; editadas las 7 vistas `resources/views/juegos/juego/*.blade.php`, `app/Support/CatalogoJuegos.php` (`porSlug()`), `tests/Feature/{JuegosPaginasTest,CatalogoJuegosTest}.php`, `tests/Browser/juegos.spec.js`.
- **Decisión:** el layout NO carga `base.css` (reset global que no debe convivir con Bootstrap; `piel-juego.css` §0 trae solo `.ev-sr-only` y el foco del marco). Prefijo `jv-` sin colisiones con `portal-juegos.css`.
- **Pruebas:** `php artisan test` 477 pasadas / 44 omitidas; Playwright (Edge) `marco-juego` 26/26, `juegos*`, `accesibilidad`, `portal`, `recursos`, `bloqueos` y `xss` 137/137 (2 de `xss` pasaron al repetirlas: interferencia de otra ejecución concurrente) (los dos errores de JS heredados, `panzoom.on` y `$.widget`, siguen tolerados). Detalle en `EXPLORA_VIVO_IMPLEMENTACION.md`, «Marco de los juegos (fase 1)».
| 2026-12-03 | Explora vivo, Perfil | `resources/views/perfil/index.blade.php`, `public/css/ev/perfil.css`, `public/js/ev/perfil.js`, `partials/menu-radial.blade.php`, `tests/*` | `/perfil` con el diseño de la maqueta (estadísticas, historial filtrable/ordenable, diálogo de avatar, estado de invitado); sin Bootstrap/Font Awesome/SweetAlert. Grado solo lectura y avatar con guardado directo. Detalle en EXPLORA_VIVO_IMPLEMENTACION.md, «Fase Perfil». | PHPUnit completo verde (460 pasadas, 44 omitidas); Playwright `perfil` 19/19, `xss`, `portal-juegos`, `menu-radial` verdes | Correcto. Aparte: `portada-carga.spec.js` falla (`getComputedStyle` sobre un elemento inexistente en el cargador del mapa); no toca ningún archivo de esta fase y no se investigó |

## Explora vivo · Juegos, fase 2: piel por juego y cierre del marco (2026-12-03)

- **Cambio:** las 7 pieles por juego (`piel-juego-<slug>.css`) y cierre común en `piel-juego.css`: `--jv-hud-h` solo en `:root` (ya no tapa el valor medido en `<html>`), `.jv-hud__stats[hidden]`, tipografía del sistema en HUD/diálogos (salvo h1-h4) y `.modal`/`.modal-backdrop` de Bootstrap bajo el HUD (z-index menor que el HUD).
- **Pruebas:** `JuegosRutasTest` ya no tolera `laberinto/css/perdio_gano.png` (solo queda `sopa_letras` -> `portadas/sopa_letras.png`).
- **Deuda:** duplicación de CSS entre las 7 hojas y lista de pendientes heredados en `EXPLORA_VIVO_IMPLEMENTACION.md` («Fase 2: piel por juego»).

## Explora vivo · Chat (2026-12-03)

- **Cambio:** la ventana del chat de la portada y de los mapas temáticos es ahora un panel lateral derecho no modal (el mapa sigue usable), con la piel Explora vivo (`.pv-chat`, `.pv-btn`, `.pv-round`). Ya no usa `public/css/chat.css` (se quitó su `<link>` de `layouts/sitio.blade.php`) ni Ollama/IA. Deja libres la franja del botón «+» del menú radial (96 px abajo) y la de la barra superior (80 px arriba).
- **API:** `POST /api/v1/chat` clasifica la consulta con reglas (departamento y categoría por palabras clave, recuerda el último departamento) y lee la ficha con Eloquent; devuelve `{ok, departamento, titulo, texto, lista}` o `{ok:false, mensaje}`. La ventana la llama con `ExploraApi.peticion`.
- **PHP legado:** `public/mapplic/php/chat.php` (y `chat copy.php`) siguen en el disco porque `ServiciosRetiradosTest` exige que existan, pero la ventana ya no los llama.
- **Archivos nuevos:** `app/Support/ConsultaChat.php`, `app/Http/Controllers/Api/ConsultaChatController.php`, `app/Http/Requests/ConsultaChatRequest.php`, `tests/Feature/ConsultaChatTest.php` (también la ruta en `routes/api.php` y `docs/openapi.yaml`).
- **Ventana:** `resources/views/partials/chat.blade.php`, `public/mapplic/js/chat.js` (globales `mostrarChat`/`cerrarChat`/`minimizarChat`, todo con `textContent`) y `public/css/ev/piel-portada.css` §9. Se conservan `#chat`, `#circularMenu`, `#message_input`, `#enviar_mensaje` y `onclick="minimizarChat()"`.
- **Pruebas:** `InicioTest`, `MapasTematicosTest` y `ConsultaChatTest` (PHPUnit).
- **Capitales (2026-12-03):** el chat reconoce también la capital de cada departamento (`list_departamentos.capital`) cuando el nombre del departamento no aparece: «valledupar» o «qué hay en Valledupar» → Cesar (descripción, con la frase «Valledupar es la capital del Cesar.» al inicio). El nombre del departamento sigue ganando («capital de bogota» → Bogotá, no Cundinamarca); las variantes ambiguas o genéricas («valle», «puerto», «santa») no cuentan. Sin tabla de municipios ni listas de ciudades. Si la ficha no trae ni texto ni lista, responde `ok: true` con «Todavía no tengo ese dato de {nombre}.». Pruebas en `ConsultaChatTest`.
- **Frases (2026-12-03):** el chat entiende una frase, no una plantilla: el lugar puede ir en el nombre del departamento, su capital o el nombre de un ítem de la ficha (sitio, festividad, personaje, etnia, fauna o flora: «tayrona», «shakira», «ferias de las flores»), con tolerancia a un error de una letra («valedupar»); el tema sale de una palabra clave o de una frase («qué hay», «dónde queda», «qué se come»); un saludo puede ir delante («hola qué hay en Valledupar» → «¡Hola! Valledupar es la capital del Cesar. …»). Con un ítem se cuenta ese ítem; con otro tema, la ficha de su departamento. Los mensajes sin datos reciben una frase corta distinta según sean chiste, gusto o pregunta, sin ejemplos. El índice de ítems solo lee `id`, `nombre` y departamento (nunca `contenido`). `chat.js`, la vista y el CSS no cambian.
- **Intérprete local (2026-12-03):** cuando las reglas terminan en «De eso no tengo datos en Explora.» (con o sin «Te escucho.»), el chat puede pedirle a un Ollama en local (`qwen3.5:4b`, `http://127.0.0.1:11434`) que clasifique la frase en `{lugar, categoria}`; `ConsultaChat` resuelve ese lugar con las mismas reglas y responde con la ficha. El modelo nunca redacta lo que ve el niño; si Ollama está apagado, tarda (8 s; 1 s para conectar) o devuelve basura, se queda la respuesta de reglas y se recuerda el fallo 60 s en caché. Nuevos: `config/chat.php` (`CHAT_OLLAMA`, `OLLAMA_URL`, `OLLAMA_MODELO`, `OLLAMA_TIEMPO`, `OLLAMA_CONEXION`), `app/Support/IntencionOllama.php`, `tests/Feature/IntencionOllamaTest.php`; `phpunit.xml` fuerza `CHAT_OLLAMA=false`. No se llama a internet y `chat.php` no se retira (ver `PENDIENTE_TRABAJO_IA.md`).
- **Respuesta del modelo sin lugar (2026-12-03):** el JSON que se le pide a Ollama pasa a ser `{"lugar":"","categoria":"","respuesta":""}` (`num_predict` 200). Con un lugar de las fichas manda la ficha y `respuesta` se ignora. Sin lugar (o con un lugar que no resuelve, como «Narnia») y con `respuesta`, el niño ve esa frase corta del modelo como conversación (`ok: true`, `departamento`/`categoria`/`titulo` null, `lista` vacía), limpia de HTML y de caracteres de control y recortada a 400 caracteres en un espacio; así «que sabes?» y «Casa blanca» reciben una respuesta a lo que escribieron. Sin `respuesta` o con Ollama caído se queda la frase de reglas. `chat.js` y `chat.php` no cambian. Pruebas: `IntencionOllamaTest`, `ConsultaChatTest`.
- **Charla y límites (2026-12-03):** con el intérprete activo, también las frases fijas de chiste y de gusto («me gusta…») pasan por el modelo. Lo cotidiano lo redacta el modelo; lo que no es de Explora o está fuera de lugar se corta en una frase, sin el dato. Cambia el prompt de `IntencionOllama::instrucciones()` (tres casos: ficha, charla, límite) y `ConsultaChat::interpretarConOllama()`. Pruebas: `IntencionOllamaTest`, `ConsultaChatTest`.
- **Continuación de la charla (2026-12-03):** el cliente manda los últimos 6 turnos en `historial` (`chat.js`, `ConsultaChatRequest`, `POST /chat`). El modelo los ve junto al mensaje nuevo, así que «y la ciudad?» sigue lo anterior. Hablar de departamentos, capitales, ciudades o el mapa nunca recibe la frase de «ese tema no entra»; si el modelo la escribe igual, PHP la cambia por una frase del mapa. Un tema ajeno se sigue cortando. Pruebas: `IntencionOllamaTest`.
- **Tamaño (2026-12-03):** un adjetivo suelto (`grande`, `pequeño`, color, rango) ya no elige un ítem de la ficha. «más grande», «el departamento más pequeño» y las otras formas de comparar el tamaño responden con la extensión guardada (`Amazonas`, 109.652 km²; `San Andrés`, 52 km²). El nombre completo del ítem sigue valiendo («el mirlo grande»). Prueba: `ConsultaChatTest`.
- **Tour en mapas temáticos (2026-12-03):** al entrar a un mapa temático ya no se abre solo el aviso de accesibilidad (a los 3 s) ni se cierra solo (a los 5,5 s). El recorrido sigue arrancando con «Empezar tour» o «Tutorial de uso». `public/driver/tutorial.js`. Prueba: `MapasTematicosTest`.
- **Tour con el diseño Explora vivo (2026-12-03):** `iniciarTour()` arma los pasos una sola vez y en el mismo orden en la portada y en los mapas: Accesibilidad, tema, controles del mapa (un solo paso para `#pv-controles-mapa`), Categorías (siempre abre el panel antes), lista y buscador según el mapa, «Dato de interés» si existe, menú «+» y sus ítems. Ya no recorre los botones del panel heredado de accesibilidad (el diálogo es modal), se corrigieron las faltas y se quitó el `console.log`. El texto del diálogo dice «Un recorrido por esta página.». `public/driver/tutorial.js`, `partials/dialogo-accesibilidad.blade.php`. Prueba: `MapasTematicosTest`.

## Explora vivo · Juegos: correcciones de alineación tras la auditoría visual (2026-12-03)

- **Cambio:** correcciones de alineación en el marco, el portal y las pieles de los juegos, halladas en la auditoría visual.
  - **Marco (`piel-juego.css`):** a partir de 900 px el HUD es una rejilla de 3 columnas (`minmax(0,1fr) minmax(360px,520px) minmax(0,1fr)`) y `#hud-stats` queda centrado en los 7 juegos.
  - **Portal (`portal-juegos.css`):** `.jv-card` con `height: 100%` y pie con `margin-top: auto`. Los defectos de los botones «Jugar» y del pie no se reprodujeron; solo se añadieron guardas.
  - **Laberinto (`ev-laberinto.js`):** el cronómetro se normaliza a `mm:ss`.
  - **Completa:** la insignia de la cuenta atrás queda dentro del hueco.
  - **Puzzle (`ev-puzzle.js`, `script.js`):** la bandeja es una rejilla sin solapes, con scroll vertical (`ordenarBandeja()`); el helper clone se crea en `body`.
  - **Sopa y ahorcado:** el telón de SweetAlert queda bajo el HUD (`top: var(--jv-hud-h)`), «Omitir» se alinea al contenedor, los paneles vacíos se ocultan con `:has` (`.sl-grid` en la sopa, `.ah-grid` en el ahorcado) y el teclado del ahorcado es una rejilla de 13 columnas.
  - **Arrastra:** `.ar-grid` con `align-items: start`.
- **Pruebas:** nuevas en `tests/Browser/marco-juego.spec.js`, `portal-juegos.spec.js` y `juego-*.spec.js`; 110 aprobadas en total entre los 5 specs.
- **Banderas-color (telón):** el telón de SweetAlert tenía `height: 100%` con el `top` desplazado y se salía ~63 px por debajo del visor; ahora `height: auto` + `bottom: 0` y el `max-height` del popup resta el HUD (`piel-juego-banderas.css`). Prueba nueva en `juego-completa-banderas.spec.js`. Ya no queda pendiente conocido.
- **Iconos Font Awesome del HUD (puzzle):** «Ayuda» y «Reiniciar» se veían como cuadros vacíos porque la regla genérica de tipografía de HUD/diálogos de `piel-juego.css` pisaba la `font-family` de `.fas` (el `::before` heredaba Nunito). Esa regla excluye ahora `.fa`, `.fas`, `.far`, `.fab`, `.fa-solid`, `.fa-regular`, `.fa-brands` y `[class*="fa-"]`. Prueba nueva en `juego-laberinto-puzzle.spec.js` (`font-family` del `::before` y `document.fonts.check`).


## Juegos nuevos: Parejas, Ordena la historia y Clasifica al vuelo (2026-12-04)

El portal pasa de 7 a **10 juegos**. Diseño: `docs/superpowers/specs/2026-12-04-tres-juegos-nuevos-design.md`; plan: `docs/superpowers/plans/2026-12-04-tres-juegos-nuevos.md`.

| Juego (slug) | Mecánica | Niveles | Bancos (`datos.json`) |
|---|---|---|---|
| Parejas (`parejas`) | Memoria: voltear tarjetas de dos en dos. 10 puntos por pareja, −2 por fallo | Principiante 6 parejas, Experto 10 | «Departamentos y capitales» (31), «Ciudades y departamentos» (22) |
| Ordena la historia (`ordena`) | Secuenciar: reordenar tarjetas (botones, teclado o arrastre) y «Comprobar», 3 comprobaciones | Principiante 5 tarjetas, Experto 8 | «Historia de Colombia» (19), «Fundación de ciudades» (16), «Departamentos por tamaño» (19) |
| Clasifica al vuelo (`clasifica`) | Reflejos: cae una tarjeta y se envía a su región natural (botones o teclas 1–5), 3 vidas | Principiante 3 regiones y 12 tarjetas, Experto 5 y 20 | «Fauna y flora» (36), «Cultura y lugares» (34) |

**Azar (requisito del responsable: que el niño no vea siempre lo mismo).** `public/juegos/js/ev-azar.js` (`EvAzar`): barajado Fisher-Yates (los juegos antiguos usan `sort(() => Math.random() - 0.5)`, que está sesgado; **pendiente, no se tocaron**) y `elegirSinRepetir`, que guarda en `localStorage` (clave `ev-azar:<juego>:<categoría>:<nivel>`) lo jugado y lo excluye en la partida siguiente mientras el banco alcance; si no alcanza, completa con lo menos reciente; sin `localStorage` funciona sin memoria. Además: las tarjetas de Parejas se barajan, el orden inicial de Ordena nunca es el correcto, y en Clasifica (Principiante) las 3 regiones se sortean entre las 5 y la posición de cada tarjeta es aleatoria. Pruebas: `tests/Unit/js/ev-azar.test.mjs` (`node --test tests/Unit/js/ev-azar.test.mjs`) y una prueba Playwright por juego que juega partidas seguidas y exige contenido distinto.

**Piezas compartidas.** `public/juegos/js/ev-partida.js` (categoría → nivel → HUD → resultados → `guardar_resultado`), `resources/views/juegos/partials/partida-nueva.blade.php`, `public/css/ev/piel-juego-nuevos.css` (derivada de `piel-juego-completa.css`; añade `box-sizing: border-box` porque estas vistas NO cargan Bootstrap, FontAwesome ni SweetAlert). Cada juego añade su vista, su `juego.js`, su piel y su banco.

**Alta de cada juego (lista).** `config/juegos.php`, regla de `public/.htaccess`, `config/explora.php` (lista blanca de la API), `docs/openapi.yaml`, `AppSupportCatalogoJuegos`, y filas en `JuegosPaginasTest`, `JuegosRutasTest`, `JuegosTest`. Los conteos de «7» de las pruebas PHP pasaron a derivarse de `config('juegos')`.

**Decisiones respecto al plan** (ver el libro de decisiones de la ejecución): se descartaron las categorías «Parques y animales», «Platos y departamentos», «Etapas de la bandera» y «Ríos por longitud» porque no se pudo verificar un banco amplio sin ambigüedad (una pareja o un ítem con dos respuestas posibles daría por mal una respuesta correcta); los bancos son algo menores de lo planeado (≥ 30 en Clasifica en lugar de ≥ 40). Clasifica envía **una tarjeta a la vez** y se responde con botones o teclas (sin arrastre). Con `prefers-reduced-motion` la tarjeta no cae y espera la respuesta.

**Pruebas.** PHPUnit 553 aprobadas (44 omitidas); Playwright: `juego-parejas` 9, `juego-ordena` 9, `juego-clasifica` 11, y `portal-juegos`, `marco-juego`, `juegos-paginas` y `recursos` actualizados a 10 juegos.

**Ordena la historia · mejora de interacción (2026-12-04).** Se arrastra la tarjeta ENTERA con ratón/lápiz (con el dedo, solo el asa ⋮⋮ para no bloquear el desplazamiento); la tarjeta sigue al puntero, las demás se apartan con animación (FLIP, Web Animations API; se omite con `prefers-reduced-motion`) y al soltar se asienta; autodesplazamiento cerca del borde de la ventana; los números se actualizan en vivo; flechas ↑/↓ sobre los botones Subir/Bajar; y etiquetas de extremos por categoría (`arriba`/`abajo` en `datos.json`: «Más antiguo» arriba, «Más reciente» abajo). Los eventos de movimiento y soltado van en `document` porque al recolocar la tarjeta en el DOM el navegador libera la captura del puntero. Pruebas: 5 nuevas en `juego-ordena.spec.js` (14 en total).

**Portada de tarjetas y mapa en `/explora` (2026-12-10).** Unificación con el panel de administración: `/` pasa a ser una portada con dos tarjetas, «Explora» (mapa interactivo de Colombia → `/explora`) y «Explorador» (administración de contenidos → `/admin`); el mapa general que vivía en `/` se sirve ahora en `/explora` (misma vista `inicio`, ruta `inicio`) y `/index.html` redirige (301) a `/explora` conservando la consulta. Nuevos: `PortadaController`, vista `portada.blade.php` y `public/css/portada.css` (versionado con `asset_v()`, tokens `--ev-*`, foco visible, responsive). Los enlaces al mapa (barra superior, menú radial, perfil, portal de juegos, `general.js`, `quiz.js`, `perfil.js`, `start_url` del manifiesto) apuntan a `/explora`. La ruta `/explora` es literal y se declara antes de los patrones `/{slug}`, `/{pagina}` y 410, que son listas cerradas y no la incluyen. Pruebas: `PortadaTest` nuevo; `InicioTest`, `AssetsVersionadosTest`, `AccesibilidadBasicaTest`, `PaginasEstaticasTest`, `PerfilPortalTest` y `ServidorDesarrolloTest` actualizados; Playwright con `goto('/explora')` y el nuevo `portada-tarjetas.spec.js`.

**Panel de administración `/admin` y módulo `/Explorar` portados desde «explorador» (2026-12-10).** Se trajo el panel (Laravel 8) al proyecto con las decisiones: (1) identidad ÚNICA = pedigital (solo lectura) con el guard `web` existente; (2) la gestión de usuarios pasa a **solo consulta** (listado paginado con búsqueda; se eliminaron alta, edición, borrado y verificación de usuario: nunca se escribe en `pedigital`); (3) el contenido sigue en la base `explora` (`DB::connection('mysql')`, tablas `explora.<tabla>`; funciona porque `DB_DATABASE=explora`). **Código:** `routes/admin.php` (prefijo `/admin`, nombres `admin.*`, grupo `web`) y `routes/explorador.php` (`/Explorar…` público SIN sesión ni cookies ni CSRF, con `withoutMiddleware` igual que `routes/web.php`); registrados en `RouteServiceProvider`, que añade el limitador `admin-login` (5/min por usuario+IP y 30/min por IP, respuesta 429 como página). Controladores `App\Http\Controllers\Admin\{AccesoController, PanelController, UsuariosController, DepartamentoController}` y `Explorador\ExploradorController`; modelos de consultas `App\Models\Admin\{Departamento, Regiones}` (clases estáticas con `DB`, sin extender Eloquent). Middleware `rol:<área>` (`VerificarRol`; roles en `config/explorador.php`): sin sesión → redirige a `/admin/login` (o JSON 401 si es AJAX/no-GET), sin permiso → 403, cuenta inactiva = sin sesión; sustituye a las 35 comprobaciones `Auth::check()` de `DepartamentoController` (de paso protege `buscaDetallesRegiones`, que en el origen no tenía comprobación). `PanelSinCache` (`Cache-Control: no-store`). Credenciales y límite por cuenta en `App\Support\VerificadorCredenciales` (copia de la lógica de `SesionController` con la MISMA clave `login-cuenta:{id}`: los fallos del panel y de la API se suman; la API no se modificó). El listado de cuentas usa el contrato nuevo `App\Contracts\ConsultaCuentas`, implementado por `PedigitalProveedorIdentidad` (único sitio que conoce las columnas; `IdentidadContratoTest` lo exige; se hizo un contrato aparte para no cambiar `ProveedorIdentidad`). **Vistas** en `resources/views/admin/**` (todo en minúsculas, sin chocar con `inicio.blade.php`) y `explorador/{mapa,_mapa}`; login propio sin enlaces a plataformas externas y con «Volver a la portada»; el avatar de la cabecera es `PerfilExplora::avatarDe()` (`juegos/images/avatars/N.png`) en vez de `foto_usuario`; se quitó CKEditor 5 por CDN (no se usaba) y `chat-popup.js` (plantilla demo). **Assets:** `public/app-assets` (~14 MB de los 225 MB del origen): solo lo que cargan las vistas (CSS recortados: `vendors_css.css` y `style.css` sin los `@import` de plugins/iconos no usados; CKEditor 4 sin samples; íconos Font Awesome, Themify, Material Design e Icomoon; Feather). SweetAlert 1.x se renombró `vendor_components/swal1/` porque NO es SweetAlert2 y `RecursosEstaticosTest` busca copias duplicadas por nombre. **Servidor:** `servidor-desarrollo.php` y `.htaccess` ya enviaban `/admin/*` y `/Explorar…` a Laravel (no existen en disco): solo se documentó. La CSP sigue en modo informe y no hizo falta cambiarla (panel sin recursos externos). **Pruebas:** `tests/Feature/AdminPanelTest.php` (22 pruebas: acceso, roles, 401/403 JSON, usuarios de solo lectura, `/Explorar` sin cookies).

**Reorganización de conexiones de base de datos: `pedigital` principal, `explora` propia (2026-12-10).** La conexión por defecto de Laravel pasa a ser `pedigital` (identidad, SOLO LECTURA: sin escrituras nuevas; se conservan `SoloLectura` y la regla de «solo SELECT») y nace la conexión con nombre `explora` (lectura y escritura) con variables `EXPLORA_DB_*` que caen a los `DB_*` de siempre si faltan. La conexión `mysql` se ELIMINÓ (nada de infraestructura la requería: sesión/caché `file`, cola `sync`; `config/queue.php`, `session.php` y `cache.php` apuntan a `explora` por si algún día usan base de datos). Código: ~185 `DB::connection('mysql')` → `DB::connection('explora')` y se quitó el prefijo `explora.<tabla>` (incluidos `JOIN` y `FIND_IN_SET`) en `Admin\DepartamentoController`, `Explorador\ExploradorController` y `Models\Admin\*`; los modelos `Models\Explora\*` usan el trait nuevo `Concerns\UsaConexionExplora` (`Usuario` conserva `pedigital`). Migraciones: las cuatro llevan `$connection = 'explora'`; el comando correcto es `php artisan migrate --database=explora --path=…` (el registro `migrations` vive en explora; `AppServiceProvider` fuerza `explora` si se olvida `--database` en `migrate*`/`db:*` y desactiva la migración automática de Sanctum con `Sanctum::ignoreMigrations()` para que no cree `personal_access_tokens` en pedigital). La tabla `users` que crea la baseline en `explora` es un RESIDUO del clon (la identidad real es `pedigital.users`); no se tocó. Las tablas `alumnos` y `profesores` de `pedigital` existen pero NO se usan por ahora. Comandos `explora:auditar-integridad` y `explora:externalizar-imagenes`: conexión `explora` por defecto. Despliegue: `deploy/env.produccion.ejemplo`, `deploy/desplegar.sh` (usa `EXPLORA_DB_*`, `--database=explora`), `compose.yaml`, `GUIA_DESPLIEGUE.md`, `.env.example` y README (sección «Bases de datos: pedigital principal, explora propia»). Pruebas: `phpunit.xml` fuerza `EXPLORA_DB_DATABASE`; `TestCase`, `fixtures.php`, `playwright.config.js`, `servidor-desarrollo.php` (guarda `_test` sobre `EXPLORA_DB_DATABASE`) y las pruebas de esquema/imágenes (redirigen `explora` al sandbox `explora_migtest`) adaptados; las guardas contra bases reales se mantienen. `.env` local: copia `.env.bak_antes_conexiones`, `DB_CONNECTION=pedigital` y `EXPLORA_DB_*` con los valores de los `DB_*`.

## Laberinto Espacial rehecho con Phaser 4 (2026-12-10)

Diseño y reparto de archivos: `docs/superpowers/specs/2026-12-10-laberinto-desde-cero-design.md`.

- **Qué cambia:** tablero en 3D simulado con un material por mundo, 10 tipos de laberinto al azar que no se repiten, movimiento fluido, láser con munición, ovnis que explotan y reaparecen lejos, sonido con botón de silencio, diálogos y tarjetas hechos del material del mundo, y fondo SVG que reacciona a la partida. Preguntas, vidas, tiempo, puntaje y envío del resultado siguen igual.
- **Se retira:** `laberinto/js/js2.js` y las imágenes que solo usaba él (`mario.gif`, `fantasma.gif`, `ladrillo.png`, `pregunta.png`, `finall.webp`).
- **Equipos sin tarjeta gráfica:** si el juego baja de 30 fps pasa solo a un modo ligero (menos luces y resolución).

## «Conoce las banderas» rehecho como taller temático (2026-12-11)

- **Fondos vivos:** `public/js/ev/paisajes.js` + `public/css/ev/paisajes.css` dibujan los seis mundos como paisajes SVG animados (nubes, olas, molino, cascada, estrellas fugaces…) en lugar de una imagen fija. Solo se animan `transform` y `opacity`. De momento los usa este juego; el laberinto y los demás siguen con las imágenes del marco.
- **Juego:** banderas de tela que ondean (`banderas-color/js/bnd-tela.js`), recipientes, pinceles y sonidos por mundo (`js/bnd-taller.js`) y reglas de las dos partidas (`script.js`, que absorbe `banderas-piel.js`). Se pinta tocando o arrastrando el color. Se reutilizan `lab-arte.js` (materiales; `LabArte.vestir` es nuevo y lo usan los dos juegos) y `lab-fondo.js` (suceso nuevo `toque`).
- **Errores corregidos:** «Validar» dos veces contaba doble; al fallar no se veía la bandera correcta; en «Adivina» los distractores salían siempre de las tres primeras y se podía responder varias veces; tocar una tarjeta mientras la ventana se abría la dejaba encima del juego.
- **Datos corregidos** en `json_banderas.json`: Antioquia, Arauca, Casanare y Magdalena tenían colores distintos a los de su imagen. Amarillo, rojo y morado pasan a tonos cercanos a los de las imágenes, y los nombres confusos de `colores.json` se simplifican (p. ej. «verde lima» → «verde»).
- **Se retira:** `banderas-piel.js` y `style.css`.
- **Pruebas:** `juego-completa-banderas.spec.js` (una compara los colores de las 33 banderas con sus imágenes).

## Ventana «¡Partida terminada!» en pasos (2026-12-11)

- **Qué cambia (los 10 juegos):** `terminar_juego.js` y `terminar_juego.css` muestran dos pasos: estrellas y estadísticas, que a los 5 s pasan solas (o antes, con un toque, Enter o Espacio) a quién jugó junto al Top 5. Con sesión el resultado se envía al abrirse la ventana, sin preguntar nada; al invitado se le piden nombre, grado y avatar. Ningún paso necesita desplazarse en PC ni en tableta grande. El borde es el material del mundo (`lab-mapas.js` y `lab-arte.js` se cargan ahora en `layouts/juego.blade.php`).
- **Banderas:** al cerrar esa ventana sale un repaso con las diez banderas y cuáles se acertaron (antes, un «¡Felicidades!» con el visto tapado por un disco verde). En «Adivina», las astas de las dos filas ya no se tocan.
- **Estrellas:** `guardar_resultado` recibe un 6.º argumento opcional, `logro` (0 a 1): 3 estrellas desde 0,9; 2 desde 0,6; 1 si es mayor que 0. Arrastra, Sopa de letras y Puzzle solo terminan al completarse, así que dan siempre 3. Las estrellas no se envían a la API.
- **Invitado recordado:** tras guardar, nombre, grado y avatar quedan en ese navegador (`ev-juego-invitado` en localStorage); «No soy yo» los borra.
- **Pruebas:** `marco-juego.spec.js` (estrellas, invitado recordado, sesión, sin desplazamiento).

## Portada con fondo vivo (2026-12-11)

- **Qué cambia:** `/` pasa de los dos botones redondos a una de cinco escenas animadas, elegida **al azar en cada carga** por `PortadaController`. Todas llevan el logo con la mascota, el mapa en el centro y los mismos enlaces: «Explora» (`/explora`) y «Administrador» (`/admin`), con los ids `tarjeta-explora` y `tarjeta-explorador` y los subtítulos «Descubre Colombia» y «Gestiona contenidos».
  - `minimalista`: paisaje colombiano (montañas, palmas de cera, iglesia, camino con orquídeas y heliconias) y las opciones en dos letreros de madera (los dibujos descartados de la chiva y la casa están en `docs/ideas-portada/chiva-y-casa/`).
  - `isla`: el mapa como isla en el mar y las opciones como dos islitas con faro.
  - `desierto` (La Guajira, letreros de cardón con tabla de yotojoro), `llanos` (atardecer en la sabana, letreros en una tranquera de hato) y `amazonia` (selva y río, letreros en árboles con tabla colgada). Comparten `partials/portada-region`; sus capas y letreros están en `public/img/portada/<escena>/` y los bocetos en `docs/ideas-portada/escenarios/`.
- **Ver una en concreto:** `/?escena=<nombre>` (`minimalista`, `isla`, `desierto`, `llanos` o `amazonia`); otro valor se ignora.
- **Archivos:** `portada.blade.php` (marco) y `partials/portada-{telon,marca,minimalista,paisaje,isla,region,desierto,llanos,amazonia,mapa,letreros}.blade.php`; `css/portada.css` y `css/portada-isla.css`; `js/ev/portada.js` (mascota y profundidad) y `js/ev/portada-mar.js` (mar en WebGL, solo en la isla); imágenes en `public/img/portada/`. `img/mapa-explora.webp` ya no se usa en la portada.
- **Rendimiento:** en el paisaje el desenfoque va dentro de cada SVG y solo se animan `transform` y `opacity` (con `filter: blur()` de CSS bajaba a 24 fps a 1920×1080). El mar baja su resolución solo si el equipo no llega a 40 fps; sin WebGL queda un degradado.
- **Entrada sin parpadeo blanco:** `partials/portada-telon` pinta en línea el color de la escena en cuanto llega el HTML; las hojas de la portada se enlazan en el `<body>` (sección nueva `estilos_base` en `layouts/base`) para no detener ese primer pintado, y `portada.js` levanta el telón cuando imágenes y fuentes están listas (máximo 2,5 s; sin JavaScript, 4 s). El mar se compila en segundo plano.
- **Accesibilidad:** enlaces reales, foco visible, modo oscuro y escena quieta con `prefers-reduced-motion`.
- **Pruebas:** `PortadaTest` (todas las escenas y el azar) y `portada-tarjetas.spec.js` (cada escena).

## Laberinto: carga sin estilos viejos (2026-12-11)

- **Causa:** el HUD se imprimía fuera de su barra y `ev-laberinto.js` lo movía al final de la carga, después de bajar Phaser; mientras tanto se veía con los PNG antiguos de `css2.css`.
- **HUD:** el marco acepta `@section('hud')` y `@section('hud_clase')` y lo imprime ya dentro de `#hud-stats`. El laberinto lo usa; los demás juegos siguen igual.
- **Precarga (todos los juegos):** paisaje del mundo elegido y fuentes desde el `<head>`. La lista de mundos vive en `CatalogoJuegos::MUNDOS`.
- **Precarga (laberinto):** `preguntas.json`, iconos de los temas y material del mundo; las tarjetas esperan a tenerlos (2,5 s como mucho).
- **Eliminado:** reglas antiguas de `css2.css` y `correcto.png`, `incorrecto.png`, `play.png` y `replay.png`, sin uso.
- **Pruebas:** `juego-laberinto-fiabilidad.spec.js` (carga con Phaser retenido).

## Rompecabezas en Phaser: «Taller» (2026-12-11)

- **Qué cambia:** el rompecabezas deja el tablero de jQuery UI (cuadrados que estiraban la foto) por una escena de Phaser 4: a la izquierda el marco con el material del mundo y la imagen tenue dentro; a la derecha una mesa de madera con las piezas giradas.
- **Piezas:** con pestañas, como las de cartón (`pz-cortes.js`), y canto, bisel y sombra (`pz-arte.js`). En la mesa se ven más pequeñas y se enderezan y crecen al cogerlas. Solo encajan en su casilla: al acertar hacen «clic» (destello, aro y sonido); si no, vuelven a la mesa.
- **Partida:** las reglas viven en `pz-partida.js`, sin dibujo. El reloj empieza al coger la primera pieza. Hay 3 ayudas que enseñan la imagen entera 1,5 s, sin `alert`. Al terminar, la imagen brilla, cae confeti y se abre la ventana común.
- **Página:** HUD desde el servidor (`@section('hud')`), tablero cuadrado que cabe entero bajo el HUD, tarjetas de categoría y nivel vestidas con el mundo, fondo vivo de la nave (`lab-fondo.js`, con su capa en `piel-juego-puzzle.css`) y precarga de categorías, iconos y material. Las fotos con marco propio se recortan y el mapa (no cuadrado) se encaja sin deformarse.
- **Rendimiento y accesibilidad:** modo ligero (sin sombras ni destellos) por debajo de 30 fps; con `prefers-reduced-motion` no hay giros, confeti ni destellos. `#message` anuncia las piezas que faltan.
- **Eliminado:** `script.js`, `ev-puzzle.js`, `jquery-ui.min.js`, `styles.css` y `fuente.ttf` del puzzle; de `estilo-pagina.css` se quitaron los avisos marrones.
- **Pruebas:** `pz-cortes.test.mjs`, `pz-partida.test.mjs`, `juego-puzzle.spec.js` (nuevas) y ajustes en `juego-laberinto-puzzle.spec.js`, `JuegosRutasTest`, `JuegosPaginasTest`, `CatalogoJuegosTest`, `RecursosEstaticosPesoTest` y `ServidorDesarrolloTest`.

## Sopa de letras vestida (2026-12-12)

- **Qué cambia:** la sopa de letras toma el aspecto de los juegos anteriores sin tocar su lógica (`wordfind.js`). Paneles, bandeja y diálogos llevan el material del mundo (`LabArte.vestir`); las letras son fichas crema con relieve sobre una bandeja oscura, y el fondo vivo de la nave (`lab-fondo.js`) reacciona a cada acierto y a la victoria.
- **Trazo:** cada palabra encontrada queda marcada con una cápsula de color (capa SVG en `#juego`) y su nombre se tacha en la lista con el mismo color. Mientras se arrastra hay un trazo provisional. Al rendirse, las que faltaban quedan con un trazo gris. Todo eso vive en `sopa_letras/sl-vestido.js`, que escucha los avisos de `wordfindgame.js` (`sl:seleccion`, `sl:encontrada`, `sl:resuelta`, `sl:completa`).
- **Efectos:** destello de las fichas al acertar y una ola en diagonal al completar; nada de eso con `prefers-reduced-motion`. Después se abre la ventana final común (ya no existe la pantalla `#final` propia).
- **Cursores temáticos** (`css/ev/sl-cursores.css`, `sopa_letras/cursores/`): una lupa con los colores de cada mundo, la misma con halo sobre botones y tarjetas, y un rotulador del color del trazo mientras se arrastra. Con `forced-colors` se dejan los del sistema.
- **Flujo:** Genio saluda solo la primera vez (`localStorage` `ev-sopa-saludo`); el tema se elige en `#categoriaModal` (paso 1 de 2) y el nivel en `#nivelModal` (paso 2 de 2), ambos vestidos como los del rompecabezas. Se quitó «Crear juego»; «Resolver» pasa a ser «Rendirse». El HUD sale del servidor (`@section('hud')`). Hay tres niveles: Principiante (10 min), **Intermedio (7 min, nuevo)** y Experto (5 min); el catálogo (`CatalogoJuegos`) lo refleja y el resultado se guarda con «Intermedio». Los temas van en dos filas de cuatro.
- **Corregido:** soltar el ratón fuera de la rejilla dejaba la selección a medias; algunos temas repiten palabras en `datos.json` y la lista podía mostrar una palabra dos veces (ahora se toman 10 distintas); el error heredado `$.widget is not a function`.
- **Eliminado:** `sopa_letras/tag-it.js` (nadie lo usaba y causaba el error anterior), `img/nivel1.png` e `img/nivel2.png` (sin uso), el bloque `#final` y las tarjetas de categoría en SweetAlert.
- **Pruebas:** `juego-sopa.spec.js` (nueva) y ajustes en `juego-arrastra-sopa-ahorcado.spec.js`, `juegos-paginas.spec.js`, `JuegosPaginasTest` y `JuegosRutasTest`.

## Ubica los puntos en Phaser: «Tableros» (2026-12-12)

- **Qué cambia:** «Ubica los puntos» (juego `arrastra`) deja el mapa con Panzoom y el arrastre de HTML por una escena de Phaser 4: a la izquierda el mapa clavado en un tablero; a la derecha, las 8 etiquetas colgadas de listones con un hilo. Los datos (`data.js`), los 8 puntos por partida, los niveles (Principiante 4 min, Experto 2 min) y el resultado que se guarda (`"Arrastra y suelta"`, 8 puntos) no cambian.
- **Un tablero distinto por mundo** (`arrastra/js/ub-tableros.js`, dibujado con Canvas y no con el material común de los otros juegos): corcho con chinchetas (aula), tablones con cuerda (montaña), madera de playa con cuerda y conchas (playa), cuero y pergamino (desierto), panel remachado (espacio) y tejido verde (pradera). Listones, etiquetas de papel y confeti llevan los colores de su mundo.
- **Jugar:** se arrastra con ratón o con el dedo. Al acertar, la etiqueta vuela y se clava en su punto (destello y sonido); al fallar, el punto tiembla y la etiqueta vuelve a su listón. Al completar, las etiquetas se balancean, cae confeti y se abre solo la ventana final común (ya no sale a la vez el aviso «¡Felicidades!»). Zoom de 1× a 4× con la rueda (hacia el puntero), con pellizco o con las chinchetas del marco; el mapa vacío se arrastra para moverlo. Cambiar de mundo a mitad de partida cambia el tablero sin perder nada.
- **Página:** HUD desde el servidor (`@section('hud')`), ventanas de tema y nivel hechas del propio tablero (el marco como `border-image`) con «Paso 1 de 2» y «Paso 2 de 2» en papel clavado, fondo vivo de la nave (`lab-fondo.js`) y cursores propios (`css/ev/ub-cursores.css`, `arrastra/cursores/`): una chincheta del color del mundo y una mano al arrastrar; con `forced-colors`, los del sistema. En pantallas más altas que anchas (tableta en vertical) las etiquetas van debajo del mapa.
- **Rendimiento y accesibilidad:** el mapa se reduce a 3072 px como mucho (los originales pasan de 6000 px); modo ligero (sin sombras, chispas ni balanceo) por debajo de 30 fps; con `prefers-reduced-motion` nada vuela, tiembla ni cae. `#ub-mensaje` anuncia aciertos y fallos.
- **Corregido:** el error heredado `panzoom.on is not a function`; el arrastre no funcionaba con el dedo; el punto más cercano se buscaba entre todos los lugares y no solo entre los 8 de la partida.
- **Eliminado:** `game.js`, `hud-ev.js`, `panzoom.min.js` y `styles.css` de arrastra, 15 imágenes sin uso de `arrastra/img/` y, de `estilo-pagina.css`, las ventanas y avisos marrones.
- **Pruebas:** `ub-partida.test.mjs` y `juego-ubica.spec.js` (nuevas) y ajustes en `juego-arrastra-sopa-ahorcado.spec.js`, `juegos-paginas.spec.js`, `JuegosPaginasTest`, `JuegosRutasTest` y `CatalogoJuegosTest`.

## Fondos animados y selector de mundos (2026-12-14)

- **Fondos:** los seis mundos del marco de los juegos usan ahora escenas SVG animadas con CSS dentro del propio archivo (`public/img/mundos/<id>.svg`: desierto, playa, espacio, pradera, aula y montaña) en lugar de las imágenes que venían de cada juego. Solo se animan `transform` y `opacity`; con `prefers-reduced-motion` quedan quietas. Las propuestas y la página de muestra siguen en `docs/ideas-mundos/`.
- **Selector (`#dlg-mundo`):** cada botón lleva el icono redondo del mundo (`public/img/mundos/iconos/<id>.svg`) y, al pasar el ratón o con el foco, su efecto propio (agua con olas, dunas y arena, noche con estrellas, pasto con flores, pizarra con tiza, picos con nieve), en `css/ev/piel-juego.css` «Selector de mundo».
- **Archivos:** `app/Support/CatalogoJuegos.php` (`MUNDOS`: `fondo` nuevo y clave `icono`), `resources/views/juegos/marco/dialogos.blade.php`, `public/css/ev/piel-juego.css`.
- **Pruebas:** `JuegosPaginasTest` y `CatalogoJuegosTest` (65 en verde); comprobado en el navegador en «Completa la oración» (fondo de pradera y de espacio, efecto de la playa en el selector, sin errores de consola ni peticiones fallidas).
- **Ajuste:** para que el paisaje no se confunda con los botones del juego, el fondo va un poco desenfocado y menos saturado (`blur(2px) saturate(.82)`) y el velo claro `--jv-tint` sube del 14 % al 30 %. El selector de mundo pasa a dos filas de tres botones del mismo ancho.
- **Figuras viejas fuera:** sobre el fondo nuevo seguían saliendo figuras de los paisajes anteriores. `lab-fondo.js` (laberinto, puzzle, sopa, ubica y banderas) deja apagadas sus figuras flotantes (`CON_FIGURAS = false`) y conserva ondas, destellos, temblor y confeti. Banderas ya no crea su paisaje propio (`EvPaisajes`): se quitaron `paisajes.js` y `paisajes.css` de su plantilla (los archivos quedan sin uso).
- **Ubica los puntos:** el marco de las ventanas de tema y nivel repite sus bordes (`border-image ... round`, sin `fill`) en lugar de estirarlos, así que en la ventana ancha de tema ya no se alargan remaches ni juntas; la sombra hacia dentro pasa a un `box-shadow` inset. El marco de pradera cambia de hierba trenzada a madera pintada de verde con veta, margaritas y hojas en las esquinas.
- **Selector de mundo:** botones más grandes (56 px de alto, icono de 38 px, texto de 17 px) y ventana de 620 px.
- **Pruebas ajustadas:** las del fondo vivo de puzzle, sopa, ubica y laberinto comprueban que no hay figuras viejas; la de banderas, que el fondo es el SVG del mundo; la de carga lenta del laberinto, el fondo `img/mundos/espacio.svg`.
- **Selector de mundo (2):** nombres a 20 px en negrita (Nunito 900; el `<span>` hereda el peso, porque algunas hojas de juego lo fijaban) y botón «Cerrar» (X) arriba a la derecha en lugar de «Listo» abajo. `marco-juego.spec.js` cierra con «Cerrar» y espera `img/mundos/espacio.svg`.
- **Sin parpadeo entre tema y nivel:** al cerrar la ventana de tema el velo oscuro de Bootstrap se apagaba y el paisaje asomaba hasta que la de nivel lo encendía otra vez. `marco-juego.js` añade `EVJuego.cambiarVentana(deId, aId, abrir, cerrar)`: deja una copia del velo mientras dura el cambio y abre la nueva al cerrarse la vieja. Lo usan ubica (`ub-juego.js`), sopa (`juego.js`), puzzle (`pz-juego.js`) y laberinto (`lab-juego.js`). Medido cuadro a cuadro en los cuatro: el velo no baja en ningún momento.

## Adivina la palabra: «Rescate» (2026-12-14)

- **Rescate en lugar del ahorcado:** `juego_ahorcado/js/ah-rescate.js` dibuja en SVG una escena distinta en cada mundo que empeora un paso por fallo (6, como los intentos): en playa una ola derrumba el castillo de arena, en espacio el cohete pierde combustible, en montaña la escaladora resbala y saltan los clavos, en pradera el globo se desinfla, en el aula el borrador borra el dibujo de tiza y en el desierto la cantimplora se vacía. Al adivinar se celebra (el cohete despega, el globo sube, aparece el oasis…) y al perder se ve el final triste. Las animaciones van en CSS y se quitan con movimiento reducido; el SVG dice cómo va el rescate al lector de pantalla.
- **Tablero y fichas del mundo:** la palabra va en un tablero con el marco del mundo (el de Ubica, `UbTableros.marco`) y fichas por letra que se voltean al acertar; la pista de Genio es una nota amarilla clavada; el teclado son fichas (verde al acertar, roja y tachada al fallar, temblor al repetir) y también se juega con el teclado físico. El fondo vivo reacciona a aciertos, fallos y al final de cada palabra; cursor de chincheta del mundo.
- **Flujo:** ventanas de tema y nivel de Bootstrap vestidas con el marco (antes eran avisos de SweetAlert2), sin parpadeo entre una y otra (`EVJuego.cambiarVentana`). La barra sale del servidor con «Palabra N de 10», intentos, racha (la llama se enciende desde 2 seguidas) y el aviso «¡Bien!»/«¡Fallo!». Nuevo botón «Descubrir una letra»: destapa una letra a cambio de un intento (no con el último). Al acabar cada palabra, un cartel («¡Rescate logrado!» o la solución) y paso automático a la siguiente. Al final, la ventana común (`guardar_resultado`): mismo contrato de siempre (modo «Ahorcado», puntaje = palabras adivinadas, niveles Principiante y Experto).
- **Código separado y probado:** reglas sin DOM en `js/ah-partida.js` (pruebas en `tests/Unit/js/ah-partida.test.mjs`), rescate en `js/ah-rescate.js` y la página en `js/ah-juego.js` (con `?ah-prueba=1` expone `AhDebug`). Nueva prueba de navegador `tests/Browser/juego-adivina.spec.js`; ajustadas `juego-arrastra-sopa-ahorcado.spec.js`, `JuegosPaginasTest`, `CatalogoJuegosTest` y `JuegosRutasTest`.
- **Quitado:** `ahorcado.js`, `hud-ev.js` del juego, la carpeta `img/` (ahorcado_0…6, fichas, menú, categoría y demás imágenes), la pantalla `#final` propia y el error heredado `btnInicio is not defined`. `estilo-ahoracado.css` conserva solo la intro de Genio; `piel-juego-ahorcado.css` se reescribió.
- **Sin intro de Genio en Sopa de letras y Adivina la palabra:** se quitó la presentación del búho (overlay con su imagen, nube de diálogo, «Omitir» y el velo #fondo_blanco): tras la pantalla completa se abre directamente la ventana de temas. Se borró su marcado de las dos vistas, su código (`maquina2`, `cerrar_anuncio`, la clave `ev-sopa-saludo` de la sopa) y sus estilos (`sopa_letras/style.css`, `estilo-ahoracado.css`, `piel-juego-sopa.css` y `piel-juego-ahorcado.css`). La nota con la pista conserva su pequeño Genio pensando. Pruebas ajustadas: en lugar de la intro comprueban que la ventana de tema se abre sola y que no queda nada de la intro.
- **Adivina la palabra, disposición y fichas por mundo:** el juego se centra en el alto disponible (antes quedaba pegado arriba): la escena a la izquierda y, a la derecha, el tablero, el teclado y los botones. El teclado va en una bandeja con filas ordenadas (A–I, J–Q con la Ñ, R–Z y los números aparte, más pequeños). Las fichas del teclado y las letras destapadas de la palabra son del material de cada mundo: arena (playa), metal con neón (espacio), piedra (montaña), madera clara (pradera), barro cocido (desierto) y cubos de colores (aula). Tamaños propios para tableta y para pantallas grandes. Se quitó el «Volver» de abajo (repetía la flecha de volver de la barra superior); quedan «Descubrir una letra» y «Saltar».
- **Adivina la palabra, teclas con forma de cada mundo:** conchas de vieira con su charnela (playa), planetas redondos con anillo de neón (espacio), piedras irregulares en tres formas alternas (montaña), hojas gorditas verticales con nervio y tallito (pradera), minicactus de una sola rama (desierto) y cubos de letras de colores (aula). Variables `--ah-k-radio`, `--ah-k-fondo` y `--ah-k-sombra` en `piel-juego-ahorcado.css` §5b; acierto y fallo conservan la forma. Las fichas de la palabra quedan rectas para leerse bien.

## Completa la oración: «Atrapa y construye» (2026-12-14)

- **Atrapa la palabra:** las cuatro opciones ya no son botones A–D: cruzan la escena como objetos del mundo (botellas con mensaje en la playa, naves espaciales con su llama en el espacio, rocas redondas que ruedan en la montaña, hojas que se mecen en la pradera, aviones de papel en el aula y plantas rodadoras del viejo oeste, con su polvo, en el desierto), en carriles y con salidas escalonadas, hacia la derecha o hacia la izquierda según el mundo (`js/cm-carril.js`). Se atrapan con un clic, arrastrándolas al hueco de la oración (al arrastrar, el objeto sale del carril y pasa por encima de la oración: el carril recorta con `clip-path` y lo abre hacia arriba con `.con-arrastre`) o con las teclas 1–4. En Principiante, si se escapan todas, vuelven a pasar; en Experto van más rápido y a la segunda pasada la oración se pierde. Con movimiento reducido quedan quietas y nunca se escapan.
- **Construye algo:** cada acierto pone una pieza de una construcción del mundo (castillo de arena, cohete, cabaña, molino, salón de clase u oasis, 10 piezas en SVG: `js/cm-obra.js`); un fallo deja la silueta punteada de su pieza. Al final, de 0 a 3 estrellas sobre lo construido (3 desde el 90 % de aciertos, 2 desde el 70 %, 1 desde el 40 %) y la ventana final común.
- **Racha y comodines:** la racha multiplica los puntos (×2 desde 3 aciertos seguidos, ×3 desde 5; la barra muestra la llama y el multiplicador del próximo acierto). Tres comodines, uno de cada por partida: «Quitar dos» (dos opciones equivocadas), «Primera letra» (Genio la escribe en el hueco) y «Más tiempo» (la oración en curso va más despacio, sin saltos). La palabra atrapada vuela al hueco y la oración brilla, en lugar de la cuenta atrás de 2 segundos.
- **Aspecto:** la oración va en un papel del mundo (pergamino, pantalla de la nave, cartel de madera, nota, pizarra con tiza, pergamino de arena) dentro de un tablero con el marco de Ubica; ventanas de tema (con el mapa de cada tema) y nivel con ese marco, como en Adivina la palabra. Sin «Salir» ni «Reiniciar» propios: volver está en la barra.
- **Resultado:** se guarda con el modo de siempre, «Completa la oración»; el puntaje son los puntos con la racha (antes, 10 por acierto con un máximo de 100; ahora el máximo es 240), la categoría es el nombre del tema y el logro la parte acertada.
- **Código y pruebas:** reglas sin DOM en `js/cm-partida.js` (19 pruebas en `tests/Unit/js/cm-partida.test.mjs`), la página en `js/cm-juego.js` (con `?cm-prueba=1` expone `window.CmDebug`), piel reescrita en `css/ev/piel-juego-completa.css`. Se borraron `script.js`, `piel.js`, `styles.css` e `images/`; se conserva `fuente/` (la usa Adivina la palabra). Pruebas de navegador nuevas en `tests/Browser/juego-completa.spec.js` (17); la parte de «completa» salió de `juego-completa-banderas.spec.js`; ajustadas `marco-juego.spec.js` (las pruebas que necesitaban una página sin ventanas abiertas pasan a «parejas», porque completa abre ya su ventana de temas) y las pruebas PHP (ids, archivos propios, niveles, nombre del juego y enlaces «volver»: de 14 a 10).

## Ventana final sin cierre, objetos quietos al pasar el ratón y escenas más detalladas (2026-12-14)

- **Ventana final común (`juegos/js/terminar_juego.js`), en todos los juegos:** ya no se puede cerrar. Se quitó el botón «Cerrar» (y su regla en `terminar_juego.css`), y se frenan Esc y el «cancel» del navegador (también la tecla, porque Chrome cierra a la segunda pulsación aunque se cancele el «cancel»). Solo se sale con «Jugar de nuevo» o «Volver al portal». `cerrar_modal_guardar_resultado()` sigue existiendo para cerrarla por código.
- **Banderas:** el repaso de las banderas salía al cerrar esa ventana; ahora va antes. Su botón «Ver mi puntaje» abre la ventana final; el «Salir» del repaso desaparece (enlaces «volver» a /juegos: de 10 a 9).
- **Completa la oración:** al pasar el ratón, los objetos crecían un 8 % y, como siguen avanzando, entraban y salían del «hover» y brincaban. Ahora solo brillan; tampoco se levantan los comodines ni las tarjetas de tema.
- **Escenas de las construcciones (`js/cm-obra.js`):** fondos con degradados y más detalle:
  - playa: palmera, isla, velero, gaviotas, espuma, conchas y estrella de mar;
  - espacio: nebulosas, la Tierra, un cometa y suelo con cráteres;
  - montaña: dos cordilleras nevadas, pinos, cerca, flores y camino a la cabaña;
  - pradera: colinas, árboles (uno con manzanas), cerca, flores y mariposas;
  - aula: banderines, ventana, cartel del abecedario, zócalo, piso de tablas y alfombra;
  - desierto: mesetas del viejo oeste, saguaros, buitres, grietas, calavera y una rodadora.
- **Carril de Completa la oración (`--cm-carril` de cada mundo en `piel-juego-completa.css`):** la franja por donde pasan los objetos es ahora una escena en SVG (dentro de la CSS, con `cover`) en lugar de un degradado:
  - playa: mar con olas, destellos, peces, isla y velero;
  - espacio: nebulosas, estrellas, una luna y un planeta grande asomando;
  - montaña: dos cordilleras nevadas, pinos, pradera con piedras y flores;
  - pradera: sol, nubes, colinas, árboles, cerca, flores y mariposas;
  - aula: banderines, ventana, pizarra, tablero de corcho con notas y piso;
  - desierto: mesetas del viejo oeste, sol bajo, dunas, saguaros, grietas, calavera y cerca.
  La ventana final común la usan los diez juegos (los tres nuevos, a través de `ev-partida.js`), así que no se puede cerrar en ninguno.
- **Pruebas:** `marco-juego.spec.js` comprueba que la ventana no se cierra (sin «Cerrar», Esc dos veces, clic fuera); en `juego-completa-banderas.spec.js` el resultado se guarda tras pulsar «Ver mi puntaje»; `JuegosRutasTest` cuenta 9 enlaces «volver».

## Barra superior de los juegos a todo el ancho (2026-12-14)

- **`css/ev/piel-juego.css` §2, en los diez juegos, desde 900 px:** la barra ya no se limita a `--ev-container` (1200 px), que dejaba mucho espacio vacío a los lados en PC.
  - El título y el botón de volver van al borde izquierdo y los botones, al derecho, con un margen de `clamp(16px, 2.5vw, 40px)`.
  - La columna central mide 1,7 veces una lateral y nunca menos que su contenido (`minmax(min-content, 1.7fr)`). Sigue centrada en la pantalla.
- **Estadísticas:** van en una bandeja redondeada, repartidas a lo ancho (`space-evenly`), con un tono del texto que sirve en tema claro y oscuro.
- **Avisos vacíos:** «¡Fallo!», «+20» y el contador antes de empezar salen del reparto mientras están vacíos. Siguen en el árbol de accesibilidad.
- **Entre 900 y 1199 px:** el botón «Mundo» muestra solo su icono y la bandeja usa menos separación, para que quepa el marcador del laberinto.

## Portadas animadas de los siete primeros juegos (2026-12-14)

- **Siete portadas nuevas en `public/juegos/images/portadas/<id>.svg`:** navega, banderas, puzzle, sopa, ubica, ahorcado y completa.
  - Cada una lleva dentro el fondo animado del mundo de su juego (`img/mundos/<mundo>.svg`) y, encima, las piezas del juego en su mismo estilo: marcos de madera con veta y clavos, fichas con relieve y tablero de piedra.
  - El movimiento es CSS dentro del propio SVG. Las clases y animaciones propias llevan el prefijo `p` para no chocar con las del mundo. Todo se queda quieto con `prefers-reduced-motion`.
  - «Ubica los puntos» usa el mapa ilustrado del juego (`arrastra/img/colombia.webp`), reducido a 360 px y embebido.
- **Qué se mueve en cada una:**
  - Navega y aprende: la nave recorre el laberinto hasta el portal.
  - Conoce las banderas: el pincel pinta la franja roja.
  - Rompecabezas: la pieza encaja en el cuadro.
  - Sopa de letras: se resaltan las palabras y la lupa recorre el tablero.
  - Ubica los puntos: la chincheta de «Leticia» vuela a su sitio.
  - Adivina la palabra: la ola se acerca al castillo y aparecen las letras que faltan.
  - Completa la oración: las rodaderas con palabras cruzan el carril.
- **`app/Support/CatalogoJuegos.php`:** el `fondo` de esos siete juegos es ahora su portada y la `ilustracion` es `null`, porque la portada ocupa la tarjeta entera. Laberinto deja de usar `escena`.
- **Imágenes anteriores sin cambios:** `juegos/images/navega.webp`, `pinta.png`, `arma.png`, `sopa.png`, `drag.png`, `cruci.png` y `completa.png` siguen en el repositorio. El portal ya no las usa.
- **`tests/Browser/juegos.spec.js`:** la prueba «cerrar el diálogo no deja restos…» ya no busca un botón «Cerrar», que se quitó al hacer la ventana final imposible de cerrar. Comprueba que el botón no existe y cierra con `cerrar_modal_guardar_resultado()`.

## Parejas: «Mesa con mapa vivo» (2026-12-14)

- **Mesa del mundo:** el tablero y el mapa van en el marco de madera del mundo (`UbTableros.marco`, el de Ubica), con el paño del color del mundo. Cambian al momento si se elige otro mundo.
- **Cartas:** dorso propio de cada mundo (flor en pradera, concha en playa, planeta en espacio, montaña, lápiz en aula y cactus en desierto), frente de papel con el tipo («Departamento», «Capital», «Ciudad») y giro 3D.
  - Al empezar se reparten desde el centro del tablero, una tras otra.
  - Al acertar laten, sueltan chispas, toman el color de la pareja y llevan un sello con su número.
  - Al fallar se sacuden y se ponen rojas.
  - Desde la segunda pareja seguida aparece «¡Racha ×n!».
- **Mapa vivo (`public/juegos/juegos/parejas/mapa.svg`, nuevo):** mapa de Colombia con un trazo por departamento (`data-depto`).
  - Los departamentos de la partida aparecen punteados.
  - Cada pareja hallada vuela desde las cartas hasta su departamento, que se ilumina con el color de la pareja, una marca numerada y una etiqueta pasajera. Bogotá se ilumina junto con Cundinamarca.
  - Con la última pareja, el mapa celebra: los departamentos laten en el orden en que se hallaron y aparece «¡Mapa completo!». Después se abren los resultados.
  - El mapa es `role="img"` y su nombre dice qué departamentos están iluminados. Si `mapa.svg` no carga, el juego sigue sin el panel.
- **`datos.json`:** cada pareja lleva `depto`, el identificador del departamento que ilumina.
- **Fondo y sonido:** el fondo vivo (`LabFondo`) reacciona a aciertos, fallos y al final; suenan `ok` y `over`.
- **Medidas:** tablero y mapa caben juntos sin desplazar la página en PC (1366×800, 1280×720) y tableta (1024×768). En tableta vertical (768×1024) el mapa va debajo del tablero.
- **Sin cambios:** reglas y puntaje (10 por pareja, −2 por fallo; 6 o 10 parejas), los identificadores que usan las pruebas y el movimiento reducido (sin reparto, vuelos, chispas ni latidos; la carta cambia de cara sin girar).
- **Archivos:** `resources/views/juegos/juego/parejas.blade.php`, `public/juegos/juegos/parejas/juego.js`, `public/juegos/juegos/parejas/mapa.svg`, `public/juegos/juegos/parejas/datos.json` y `public/css/ev/piel-juego-parejas.css`.
- **Pantallas de categoría, nivel y resultados:** dejan el panel de vidrio común y usan la misma mesa que la partida: marco del mundo, paño del mundo y título en una etiqueta de papel. Las opciones son cartas de papel con relieve. Las de categoría llevan una pareja en miniatura: el dorso del mundo y una carta con una chincheta del mapa. Pasar el ratón ilumina la opción sin moverla. Las variables de color y emblema de cada mundo (`--_d1`, `--_d2`, `--_emblema`) pasan de `.pj-carta__dorso` a `main` para que las usen estas pantallas.
- **Portada nueva `public/juegos/images/portadas/parejas.svg`:** del mismo estilo que las otras siete, sobre el fondo animado de pradera.
  - A la izquierda, la mesa con las cartas del mundo; a la derecha, el mapa de Colombia en pergamino.
  - En la animación se voltean Cali y Valle del Cauca, sueltan chispas, aparece «¡Racha ×2!» y la ficha «Valle · Cali» vuela al mapa, donde el Valle se ilumina.
  - Con `prefers-reduced-motion` la portada queda quieta.
  - En `app/Support/CatalogoJuegos.php`, el `fondo` de Parejas es ahora esta portada y su `ilustracion` es `null`. La imagen anterior, `juegos/images/parejas.svg`, sigue en el repositorio, aunque el portal ya no la usa.

## Parejas: categorías con croquis y nivel Intermedio (2026-12-14)

- **Dos categorías nuevas en `public/juegos/juegos/parejas/datos.json`:**
  - «Departamentos y su croquis»: une el nombre del departamento con su croquis. Tiene 30 parejas.
  - «Capitales y su croquis»: une la capital con el croquis de su departamento. Tiene 30 parejas.
  - Cada pareja lleva `croquis: "b"`: ese lado se dibuja como silueta. Su texto («Croquis de X») cumple las reglas del banco, pero no se muestra.
  - San Andrés y Providencia queda fuera: sus dos islas, tan separadas, darían un croquis ilegible.
- **El croquis (`juego.js`):**
  - Se dibuja con el trazo del propio departamento en `mapa.svg`, encuadrado a su tamaño.
  - El grosor del borde va en proporción al departamento, para que los pequeños, como Quindío, no se emborronen.
  - Al acertar toma el color de la pareja, igual que el mapa.
  - Las cajas se miden al cargar, con el mapa dibujado fuera de la vista.
  - La carta con croquis se anuncia como «Croquis de un departamento» para no dar la respuesta. Los mensajes dicen «X con su croquis» o «X y ese croquis no van juntos».
  - Si `mapa.svg` no carga, estas dos categorías no se ofrecen.
- **Nivel Intermedio en todas las categorías:** 8 parejas (16 cartas en 4 × 4). Los niveles quedan así:
  - Principiante: 6 parejas, una estrella.
  - Intermedio: 8 parejas, dos estrellas.
  - Experto: 10 parejas, tres estrellas.
  - La pantalla de nivel muestra las tres opciones en una fila.
- **Pantalla de categorías:** la carta de la miniatura de las categorías nuevas muestra un croquis en lugar de la chincheta.
- **Nombres largos en las cartas:** las palabras largas («Bucaramanga») se parten con guion (`hyphens: auto`) y no en cualquier letra.
- **`app/Support/CatalogoJuegos.php`:** Parejas tiene ahora los niveles Principiante, Intermedio y Experto, y el ranking incluye las dos categorías nuevas.
- **`tests/Feature/BancosJuegosNuevosTest.php`:** comprueba también las dos categorías nuevas, con un mínimo de 24 parejas cada una.

## Parejas: las cartas se ven 5 segundos al empezar (2026-12-14)

- **Fase de memorizar (`juego.js`, `memorizar()`):** en las cuatro categorías y en los tres niveles, al terminar el reparto todas las cartas se giran boca arriba, una tras otra.
  - Durante 5 segundos (`MS_MEMORIZAR`) se ven todas y aparece la insignia «Memoriza» con una cuenta atrás y una barra que se vacía (`#pj-memoriza`).
  - Después las cartas se voltean y el aviso dice «¡A jugar! Encuentra las N parejas».
  - Mientras dura la fase, las cartas no se pueden abrir y el puntero es de espera.
  - El tablero lleva `data-fase="memoriza"` y después `data-fase="juego"`.
  - Con movimiento reducido la fase es igual, pero sin giro ni barra animada.
  - «Elegir otra categoría» la cancela.
  - El reloj de la partida corre desde el principio, como antes.
- **Accesibilidad:** el aviso «Memoriza las cartas: se voltean en 5 segundos» se anuncia en `#np-estado`. Durante la fase, las cartas están abiertas y el lector de pantalla puede leerlas.
- **`tests/Browser/juego-parejas.spec.js`:**
  - `empezar()` espera a `data-fase="juego"` antes de jugar. Las pruebas que solo cuentan o leen cartas no esperan.
  - Pruebas nuevas: la fase de memorizar (cartas abiertas y bloqueadas, y luego volteadas) y las categorías de croquis.
  - La prueba de cantidad de cartas incluye Intermedio (16).

## Ventana final: campo del nombre descuadrado en los juegos nuevos (2026-12-14)

- **Fallo:** en Parejas, Ordena la historia y Clasifica al vuelo, el campo «Tu nombre» del formulario de guardar medía 70 px de alto, frente a los 50 px del selector «Grado», y quedaba descuadrado.
- **Causa:** el layout de los juegos no carga `base.css`. Los demás juegos reciben `box-sizing: border-box` del reinicio de estilos de Bootstrap. Estos tres no cargan Bootstrap, y su `border-box` (`piel-juego-nuevos.css`) solo se aplica dentro de `<main>`; el diálogo final está fuera.
- **Arreglo (`public/juegos/css/terminar_juego.css`):** el diálogo `#modal_guardar_resultado` y todo su contenido llevan su propio `box-sizing: border-box`. Ahora nombre y grado miden 50 px en todos los juegos.

## Juegos nuevos: el aviso de pantalla completa sale antes que la elección de categoría (2026-12-14)

- **Fallo:** en Parejas, Ordena la historia y Clasifica al vuelo se veía primero la sección «Selecciona una categoría», vacía mientras cargaban los datos. Después se ocultaba para el aviso de pantalla completa y, al cerrarlo, volvía a aparecer. En los otros siete juegos el aviso sale primero.
- **Arreglo:**
  - `resources/views/juegos/partials/partida-nueva.blade.php`: `#seccion-categorias` viene oculta en el marcado.
  - `public/juegos/js/ev-partida.js`: pide el aviso de pantalla completa en cuanto carga el guion, sin esperar a los datos del juego. `iniciar()` muestra las categorías al responder, y si la persona ya respondió, al llegar los datos. Si `pantalla_completa.js` no estuviera cargado antes, `iniciar()` lo pide como hasta ahora.
- **Resultado:** el aviso sale hacia los 0,1–0,3 s de cargar, como en los demás juegos, y al cerrarlo aparece la categoría una sola vez.

## Ordena la historia: «Línea del tiempo viva», 7 categorías y tres niveles (2026-12-14)

Pedido: cuatro categorías nuevas; al menos 20 tarjetas por categoría; 4, 6 y 8 al azar por nivel (Principiante, Intermedio y Experto); «Fundación de ciudades» pasa a «Creación de departamentos»; más hechos en la historia; y que parezca un juego de verdad.

- **Datos** (`public/juegos/juegos/ordena/datos.json`, generado con un guion): 7 categorías.
  - Historia de Colombia: 37 hechos.
  - Creación de departamentos: 32, por año de creación.
  - Departamentos por tamaño: 31.
  - Picos y volcanes por altura: 21.
  - Ríos por longitud: 20.
  - Capitales por altitud: 32.
  - Ciudades por población: 24, del censo DANE 2018.
  - Campos nuevos por categoría:
    - `formato`: anio, m, km, km2 o hab; dice cómo se escribe el dato al voltear la tarjeta.
    - `separacion`: diferencia mínima entre dos tarjetas de una partida. Así no salen empates (como los ocho departamentos de 1886) ni datos casi iguales.
    - `icono`.
    - `fuente`: aparece al pie del juego.
  - «Fundación de ciudades» desaparece.
- **Azar** (`public/juegos/js/ev-azar.js`): `elegirSinRepetir` acepta la opción `compatible(a, b)`.
  - Elige de forma voraz, con hasta 60 intentos, y prefiere lo que no salió en la partida anterior.
  - Pruebas nuevas en `tests/Unit/js/ev-azar.test.mjs`.
- **Juego** (`ordena/juego.js`, reescrito; vista `ordena.blade.php`; piel `css/ev/piel-juego-ordena.css`):
  - La partida va en el marco de madera del mundo (UbTableros) con el fondo vivo (LabFondo), como Parejas.
  - Las tarjetas cuelgan con pinzas de una cuerda horizontal. Por debajo de 760 px la cuerda va en vertical.
  - Se mueven con los botones ◀ ▶, con las flechas o arrastrando la tarjeta. Con el dedo se arrastra la pinza.
  - Al pulsar «Comprobar», las tarjetas se voltean una tras otra:
    - Las bien puestas muestran su dato con un sello ✓ y se quedan así.
    - Las mal puestas se sacuden en rojo y vuelven a su cara.
  - Hay 3 corazones; cada comprobación fallida rompe uno.
  - Hay 1 pista por partida: cuelga una tarjeta en su sitio con su dato y cuesta 5 puntos.
  - Al ganar, un tren recorre la cuerda iluminando cada tarjeta, cae confeti y suena la victoria.
  - Al perder, las tarjetas se cuelgan solas en el orden correcto antes de los resultados.
  - Mover una tarjeta solo quita la marca de las que cambiaron de sitio.
  - Con movimiento reducido no hay volteo animado, sacudidas, tren ni confeti.
  - Las pantallas de categoría, nivel y resultados usan la mesa del mundo; cada categoría lleva su icono en una tarjeta colgada.
- **Catálogo** (`CatalogoJuegos.php`): niveles Principiante, Intermedio y Experto, las 7 categorías en el ranking y la descripción nueva.
- **Pruebas**:
  - `BancosJuegosNuevosTest::test_ordena_banco`: 7 categorías con sus mínimos, campos nuevos y que caben al menos 11 tarjetas respetando la separación.
  - `tests/Browser/juego-ordena.spec.js`: 18 pruebas. El arrastre es en el eje X y las pruebas nuevas cubren sin empates, volteo, pista y cuerda vertical.
- **Verificado**:
  - Ordena: 18/18.
  - Pantalla completa y marco: 55/55.
  - Páginas, recursos, Parejas y Clasifica: 62/63 (falla Laberinto por la intermitencia de carga conocida).
  - PHP: 94 pasan y 2 fallan porque MySQL está apagado.
  - Unitarias JS: todas pasan.
  - Revisado a 1366 × 800 y 1024 × 768.

### Ordena: octava categoría, categorías en filas de 4 y portada animada (2026-12-14)

- **Categoría nueva**: «Departamentos por población», con 32 departamentos según el censo del DANE de 2018 (Bogotá no entra porque es Distrito Capital).
  - `separacion` de 60 000 habitantes; icono 👥.
  - Se añadió a `datos.json`, al ranking del catálogo y a `BancosJuegosNuevosTest`.
- **Pantalla de categorías** (`piel-juego-ordena.css` §9): las 8 categorías van en 2 filas de 4.
  - Cada opción es una tarjeta colgada de un trozo de cuerda, con el icono arriba y el nombre centrado.
  - En pantallas de menos de 900 px van 2 por fila, y 1 por fila en las de menos de 520 px.
  - El panel se ensancha hasta 1180 px.
- **Portada** `public/juegos/images/portadas/ordena.svg` (34 KB), hecha con el generador `portadas/hacer-ordena.py` del espacio de trabajo y los ayudantes de `hacer2.py`:
  - Escena: el mundo Aula y un tablero de madera con la cuerda, «Más antiguo» / «Más reciente» y 3 corazones.
  - Animación de 9 s:
    1. El cursor arrastra «Batalla de Boyacá» a su sitio mientras «Grito de Independencia» se aparta.
    2. Las 5 tarjetas se voltean una tras otra con su año (1538, 1810, 1819, 1991, 2016) y un sello ✓.
    3. Un tren recorre la vía (recortado al tablero) e ilumina cada tarjeta al pasar.
    4. Cae confeti y todo vuelve al principio.
  - Se queda quieta con `prefers-reduced-motion`.
  - En `CatalogoJuegos.php`, la ficha de Ordena usa `'fondo' => 'juegos/images/portadas/ordena.svg', 'ilustracion' => null`. El comentario de la clase ya menciona la portada y el nivel Intermedio de Ordena.
  - La ilustración antigua `juegos/images/ordena.svg` se conserva, pero ya no se usa.
- **Verificado**:
  - Ordena + pantalla completa: 24/24.
  - PHP (bancos, catálogo, páginas y accesibilidad): 92/92.
  - Categorías revisadas a 1366 × 800 y 1024 × 768; tarjeta del portal revisada.
- Se quitó el texto bajo «Selecciona una categoría» en Ordena, a petición. `partida-nueva.blade.php` ya no pinta el párrafo cuando `intro` está vacío.
- El tren del final de Ordena iba de espaldas porque el emoji 🚂 mira a la izquierda. Ahora es el mismo tren de la portada: un SVG con locomotora roja, dos vagones y humo, guardado en la plantilla `#od-tren-tpl` de `ordena.blade.php` y clonado por `juego.js`. Avanza mirando hacia la derecha, y cada tarjeta se ilumina cuando pasa el frente de la locomotora.
- En Ordena, al pasar el ratón por una tarjeta volteada (bien colocada) su nombre salía al revés. El brillo del hover era un `filter` sobre `.od-item__cara` (el contenedor con `preserve-3d`), lo que aplana el giro 3D y deja ver la cara oculta. Ahora el brillo va en `.od-item__frente` y `.od-item__dorso`.

## Juegos nuevos: sin el panel «¡Juego terminado!» antes de la ventana del ranking (2026-12-14)

- **Revisión**: solo Parejas, Ordena la historia y Clasifica al vuelo (los que usan `ev-partida.js`) mostraban, al terminar, un panel «¡Juego terminado!» con «Jugar de nuevo» y «Volver». Medio segundo después se abría encima la ventana final (`terminar_juego.js`), que ya tiene «Jugar de nuevo» y «Volver al portal». Los otros siete juegos van directo a esa ventana; Banderas tiene antes un repaso con «Ver mi puntaje», no un «Jugar de nuevo».
- **Cambio** (`public/juegos/js/ev-partida.js`, `terminar`):
  - Si la ventana final está disponible, ya no se muestra el panel ni se limpia el tablero.
  - La partida terminada queda de fondo, por ejemplo con las tarjetas iluminadas o el mapa completo.
  - La ventana se abre a los 0,5 s.
  - El panel `#seccion-resultados` queda solo de reserva, por si `terminar_juego.js` no cargara.
  - `cancelar()` anula una ventana pendiente de abrirse.
- **Pruebas**:
  - En Parejas, Ordena y Clasifica se esperan la ventana final y el panel oculto. En Clasifica, «Jugar de nuevo» es ahora el de la ventana, que recarga la página.
  - Resultado: 98 pasan; falla «invitado guarda un resultado» porque MySQL está apagado.

## Clasifica al vuelo: «Lluvia del mundo», 6 categorías y 3 niveles (2026-12-14)

- **Banco** (`public/juegos/juegos/clasifica/datos.json`, generado con un guion de Python):
  - 6 categorías: Fauna y flora, Cultura y lugares, Comidas y frutas, Fiestas y ritmos, Animales por grupo y Pisos térmicos.
  - Cada una tiene 5 grupos y 30 tarjetas por nivel (90 por categoría, 540 en total).
  - Formato nuevo: `{icono, consigna, grupos[{nombre, icono, nota?}], niveles{Principiante, Intermedio, Experto: [{id, texto, grupo}]}}`.
  - Grupos: las 5 regiones naturales en las cuatro primeras; Mamífero, Ave, Reptil, Anfibio y Pez; y Cálido, Templado, Frío, Páramo y Nieve, con la altura como nota.
  - Cultura y lugares quedó solo con lugares, pueblos y artesanías. Las comidas pasaron a «Comidas y frutas» y los ritmos a «Fiestas y ritmos», para no repetir tarjetas.
- **Mecánica** (`juego.js`, reescrito):
  - Cae un objeto del mundo y se lanza a su recipiente:
    - Espacio: meteorito → planeta.
    - Playa: coco → cofre.
    - Pradera: hoja → canasta.
    - Montaña: copo → cabaña.
    - Aula: avión de papel → caja.
    - Desierto: cactus → vasija.
  - Se responde con clic, con las teclas 1–5 o arrastrando la tarjeta. Si se suelta fuera de un recipiente, sigue cayendo.
  - La tarjeta vuela al recipiente, que rebota y muestra los puntos (+10, +15 o +20).
  - Racha: 10 puntos por acierto; 15 desde el 3.º seguido; 20 desde el 6.º.
  - Escudo: se gana cada 5 aciertos seguidos y salva una vida.
  - Reloj lento: una vez por partida, 3 tarjetas caen ×1,6 más despacio.
  - Un error ilumina el recipiente correcto.
  - Confeti si se clasifican todas.
  - Niveles: Principiante 3 recipientes y 12 tarjetas; Intermedio 4 y 16; Experto 5 y 20. Cada nivel usa su propio banco.
  - Al cambiar de mundo a mitad de partida se cambian el objeto y los nombres.
  - Con movimiento reducido la tarjeta no cae ni vuela.
- **Vista y piel** (`clasifica.blade.php`, `piel-juego-clasifica.css`, reescrita):
  - Marco de madera del mundo (UbTableros) y fondo vivo (LabFondo).
  - Cielo y suelo de cada mundo; recipientes dibujados con CSS según el mundo.
  - Insignias de racha y escudo, botón «Reloj lento».
  - Categorías en 3 columnas, cada una con su icono.
  - Se quitó el texto de introducción.
- **Catálogo**: descripción nueva, niveles Principiante, Intermedio y Experto, y ranking con las 6 categorías.
- **Pruebas**:
  - `BancosJuegosNuevosTest::test_clasifica_banco`: 6 categorías, 30 por nivel, mínimo 4 por grupo y que alcancen aunque salgan los grupos más pequeños.
  - `juego-clasifica.spec.js`: 20 pruebas (racha, escudo, reloj lento, arrastre, mundo, niveles…).
  - `portal-juegos.spec.js`: Sopa de letras tiene Intermedio y hay 5 juegos con Intermedio.

## Portada animada de Clasifica al vuelo (2026-12-14)

- `public/juegos/images/portadas/clasifica.svg` (nueva, 30 KB), hecha con el guion `hacer-clasifica.py` de las portadas y sus mismos ayudantes.
- Escena: mundo Espacio, tablero de madera con cielo estrellado y tres planetas (Andina, Caribe, Amazonía) con su tecla.
- Ciclo de 9 s:
  - Cae un meteorito con «Oso de anteojos»; el cursor pulsa el planeta Andina; la tarjeta vuela dentro, el planeta rebota y sale «+10».
  - Cae «Flamenco rosado»; el cursor la arrastra al planeta Caribe; sale «+10» y la insignia «🔥 Racha 2».
  - Confeti; luego todo vuelve a empezar.
- Quieta con movimiento reducido.
- Catálogo: `fondo` apunta a la portada y `ilustracion` queda en null. Ya tienen portada animada los diez juegos.

## Selector de mundos: se cierra al elegir (2026-12-14)

- `public/js/ev/marco-juego.js`: al pulsar un mundo en el diálogo «Mundo», se aplica, se guarda y el diálogo se cierra solo, con su animación (`EV.closeDialog`). El foco vuelve al botón «Mundo».
- La X sigue cerrando sin cambiar de mundo.
- Pruebas: `marco-juego.spec.js` comprueba el cierre al elegir. En `juego-laberinto-fiabilidad.spec.js` se quitó el Escape que cerraba el diálogo tras elegir.

## Clasifica al vuelo: escenas detalladas por mundo (2026-12-14)

- `public/juegos/juegos/clasifica/escenas/<mundo>.svg` (6 archivos nuevos, de 2 a 18 KB), hechos con un guion de Python.
  - Usan viewBox 1000×500 con `xMidYMax slice`, así el suelo siempre queda abajo, donde se apoyan los recipientes.
  - Tienen animaciones suaves que se quedan quietas con movimiento reducido.
- Contenido de cada escena:

  | Mundo | Qué tiene |
  |---|---|
  | Espacio | Nebulosas, 150 estrellas (algunas titilan), planeta con anillo, luna, estación espacial, cometa y suelo lunar con cráteres y rocas |
  | Playa | Sol, nubes que pasan, gaviotas, mar con olas que se mueven, barco de vela, isla con palmera, arena con conchas, estrella de mar, cangrejo y una palmera grande |
  | Pradera | Sol, nubes, dos capas de colinas, árboles, valla de madera, hierba, 40 flores y mariposas que revolotean |
  | Montaña | Dos cordilleras con cumbres nevadas, pinos, suelo de nieve y copos que caen |
  | Aula | Pizarra con dibujos de tiza (2 + 3 = 5, vocales, sol, casa, estrella, flecha, «¡Clasifica!») y repisa de madera con tizas y borrador |
  | Desierto | Sol, mesetas rojizas, dos capas de dunas, cactus con flor, rocas, ondas en la arena y un matorral que rueda |

- `piel-juego-clasifica.css`: cada mundo pone su escena como fondo de `.cl-escena`, con un color de reserva mientras carga. Ya no hacen falta los degradados ni la franja de suelo de antes.
- `juego.js`: si se cambia de mundo antes de la primera respuesta, el mensaje del comienzo («Lanza cada … a su …») se rehace con el objeto y el recipiente del mundo nuevo; antes seguía nombrando los del mundo anterior.
- `juego-clasifica.spec.js` lo comprueba.

## Clasifica al vuelo: lo que cae tiene la forma del objeto del mundo (2026-12-14)

- `piel-juego-clasifica.css`: la tarjeta que cae ya no es una franja blanca; toma la forma y la textura del objeto del mundo y se ajusta al ancho de su texto.

  | Mundo | Forma de la tarjeta |
  |---|---|
  | Espacio | Meteorito de roca con cráteres, brillo naranja y estela de fuego |
  | Playa | Coco con fibras, sus tres «ojos» y una hojita de palmera |
  | Pradera | Hoja verde con nervios y tallo |
  | Montaña | Bola de nieve con un montoncito de nieve encima y destellos |
  | Aula | Avión de papel de hoja de cuaderno (renglones, margen rojo y punta) |
  | Desierto | Cactus con espinas, brazo y flor rosada |

- Cada objeto se mece a su ritmo (la hoja más, el cactus menos) con la propiedad `rotate`, que no choca con el `transform` con el que `juego.js` lo hace caer. Deja de mecerse mientras se arrastra y con movimiento reducido.
- El acierto y el error se marcan con un halo verde o rojo, sin borrar la forma.
- `juego-clasifica.spec.js`: la prueba de tres partidas seguidas tiene ahora 180 s de límite; tarda unos 90 s y en la tanda completa se pasaba del límite anterior.

## Juego nuevo: «Descubre el pueblo» (2026-12-15)

Primer juego de `PLAN_JUEGOS_NUEVOS.md` (§3.1). Mecánica nueva en el portal: **deducción por descarte**. En la mesa hay varias tarjetas de pueblos indígenas y el juego elige uno en secreto; el jugador hace preguntas de sí o no, las tarjetas que no cumplen se tumban solas y al final señala el pueblo.

Reglas acordadas:

- 5 misterios por partida y 3 vidas para toda la partida.
- Señalar bien da 20 puntos más 10 por cada pregunta que sobró; señalar mal quita una vida y tumba esa tarjeta.
- Niveles: Principiante 8 tarjetas y 6 preguntas; Intermedio 12 y 6; Experto 16 y 5.
- Categorías por tipo de pregunta: «Dónde viven» (región, departamento, sierra, río), «Cómo viven» (lengua, costumbres, fiestas) y «De todo un poco».
- El descarte es automático: el reto es escoger preguntas que partan bien la mesa y arriesgarse a señalar antes.
- Solo se ofrecen las preguntas que separan algo en la mesa de ese misterio.
- Al cerrar cada misterio se muestra la ficha del pueblo: región, departamentos principales, lengua y un dato.

| Pieza | Archivos |
|---|---|
| Lógica | `public/juegos/juegos/descubre/juego.js` (usa `EvPartida`, `EvAzar`, `UbTableros` y `LabFondo`) |
| Banco | `public/juegos/juegos/descubre/datos.json`: 23 pueblos, 50 preguntas (29 de territorio y 21 de cultura), fuentes, nota de revisión y 5 o 6 pistas por pueblo (117) |
| Vista | `resources/views/juegos/juego/descubre.blade.php` (mundo inicial: Aula) |
| Piel | `public/css/ev/piel-juego-descubre.css`; `piel-juego-nuevos.css` amplía su ámbito a `descubre` |
| Portada | `public/juegos/images/portadas/descubre.svg` (fondo del Aula, dos preguntas que tumban tarjetas y la lupa que señala; quieta con movimiento reducido) |
| Registro | `config/juegos.php`, `public/.htaccess`, `config/explora.php` (lista blanca de la API), `app/Support/CatalogoJuegos.php` |
| Pruebas | `BancosJuegosNuevosTest::test_descubre_banco`; `tests/Browser/juego-descubre.spec.js` (10 pruebas); listas de juegos de `JuegosPaginasTest`, `JuegosRutasTest`, `JuegosTest`, `juegos-paginas`, `marco-juego`, `recursos`, `juegos-nuevos-pantalla-completa` y `portal-juegos` (ahora 11 juegos) |

Garantía del banco: en **cada** categoría, dos pueblos cualesquiera responden distinto al menos a una pregunta, así que nunca hay que adivinar a ciegas entre dos tarjetas iguales. La prueba del banco lo comprueba, junto con que cada pregunta separe algo y que los rasgos existan.

Simplificación conocida: las preguntas de departamento usan los departamentos **principales** de cada pueblo, y muchos pueblos viven también en otros. La ficha lo dice («Departamentos principales»).

**Pendiente:** el contenido de etnias es sensible y debe revisarlo un especialista antes de publicarse (decisión 3 del plan). La nota de `datos.json` lo recuerda.

Verificación: `phpunit` de bancos, catálogo, páginas y rutas, 76 de 76. `JuegosTest` no se pudo ejecutar porque MySQL no estaba encendido. Playwright contra `php -S` con `EXPLORA_BASE_URL`: el juego, las páginas, los recursos, la pantalla completa y el marco pasan. En el portal fallan 4 pruebas que necesitan MySQL o la `APP_URL` de pruebas: login, ranking con datos, estado de carga y menú radial.

### Descubre el pueblo: pistas y columna de respuestas (2026-12-15)

- **Pista al empezar cada misterio:** una frase en primera persona sobre el pueblo secreto, sin su nombre, sobre el tablero. `datos.json` trae entre 5 y 6 pistas por pueblo (117 en total). `juego.js` `pistaDe` las rota por pueblo con `localStorage` (`ev-descubre-pistas:<id>`): no se repite ninguna hasta haberlas visto todas.
- **Tres columnas:** respuestas dadas | mesa (pista, tarjetas, «Señalar») | preguntas que quedan. Una pregunta respondida sale de la lista y pasa a «Tus respuestas», así no hay que desplazarse. Entre 1024 y 1199 px las respuestas bajan bajo las preguntas; por debajo de 1024, todo va en una columna.
- **Sin texto bajo el tablero:** el mensaje de cada jugada (`#np-estado`) queda oculto a la vista, pero se sigue anunciando a los lectores de pantalla. Se quitó la línea de ayuda del pie.
- **Prueba del banco:** al menos 5 pistas por pueblo, sin el nombre del pueblo y sin repetirse entre pueblos. Encontró y obligó a corregir «nasa yuwe» (delataba el nombre) y tres pistas compartidas entre pueblos.
- **Prueba de navegador:** 12 pruebas: pista del secreto, rotación sin repetir y pregunta que pasa a la columna de respuestas.

### Descubre el pueblo: preguntas interactivas con mapa y constructor (2026-12-15)

- **Mapa (territorio):** la lista de preguntas se cambia por un mapa de Colombia (`descubre/mapa.svg`, copia del de Parejas). Se toca un departamento o una marca de paisaje (Sierra Nevada, Perijá, desierto, Macizo, Tierradentro, Sibundoy, río Amazonas). Las cinco regiones y «País vecino» son fichas bajo el mapa; al mirar una región se resaltan sus departamentos. Ya respondido, el lugar queda en verde (sí) o rojo (no): el mapa muestra lo que ya sabes.
- **Constructor (cultura):** se elige un comienzo («¿Su lengua es de la familia…», «¿Celebra…», «¿Teje…»…) y un final («chibcha», «la pelazón»…). El final respondido queda marcado con ✓ o ✗.
- **«Preguntar»:** la pregunta elegida aparece arriba de la columna (lugar + texto completo) con el botón «Preguntar»; así nunca queda fuera de la pantalla. Lo elegido va en dorado fijo, que no se confunde con el rojo del «No».
- **Pestañas:** en «De todo un poco», Mapa / Costumbres. Las otras categorías tienen un solo panel.
- **Datos:** `comienzos` (7) y, en cada pregunta, `depto`, `punto` + `icono` + `lugar`, `deptos` (región) o `chip`; en las de cultura, `inicio` + `ficha`. Si `mapa.svg` no carga, los lugares salen como fichas.
- **Accesibilidad:** los departamentos y marcas son `<g role="button" tabindex="0">` con `aria-label`, `<title>` e Intro/Espacio.
- **Pruebas:** el banco exige una forma de tocar cada pregunta y departamentos que existan en `mapa.svg`. El navegador tiene 14 pruebas, con el mapa por teclado y el constructor con pestañas.

### Descubre el pueblo: vidas y preguntas por misterio (2026-12-15)

- Cada misterio empieza de cero: 3 vidas y todas las preguntas de su nivel (6, 6 o 5). Antes las vidas eran para toda la partida. Las preguntas ya se reiniciaban.
- Perder las 3 vidas de un misterio sigue terminando la partida.
- Pruebas: una nueva comprueba el reinicio. La de vidas ahora cuenta los errores por misterio. El jugador de prueba `resolver` cuenta también las preguntas ya hechas. Pasan las 15 pruebas del navegador.

## Juego nuevo: «Haz llegar el agua» (2026-12-15)

Segundo juego de `PLAN_JUEGOS_NUEVOS.md` (hidrografía). Mecánica nueva: girar piezas para conectar.

- **Cómo se juega:** el agua nace en un nevado, a la izquierda del tablero. Se tocan los tramos para girarlos 90° y llevar el agua hasta la vertiente del río: Caribe, Pacífico, Orinoco, Amazonas o Catatumbo. El agua corre sola por los tramos conectados. Si llega a una vertiente equivocada, se pierde una vida, solo una vez por vertiente.
- **Partida:** 5 tableros, y cada uno empieza con 3 vidas. Sin vidas, el juego muestra el camino correcto y pasa al siguiente tablero.
- **Puntos:** 30 por río, más 20 de bonificación que baja 2 por cada giro de más sobre el mínimo.
- **Niveles:**
  - Principiante: 4×4 y 2 vertientes en el borde.
  - Intermedio: 5×5 y 3 vertientes.
  - Experto: 6×6, dos ríos a la vez, de vertientes distintas, y 4 vertientes.
- **Categorías:** Grandes ríos (12), Ríos de las regiones (15) y Todos los ríos.
- **Tablero:** se genera a partir de una solución (caminos al azar que no se cruzan) y luego se desordena, así que siempre tiene solución y empieza sin agua en ninguna vertiente. En pantalla se avisa que es un esquema, no el trazado real.
- **Aspecto («paisaje vivo»):** a propósito no usa la mesa de madera de los otros juegos nuevos.
  - El tablero es un terreno visto desde arriba, con cauces de piedra.
  - La fuente es un nevado dibujado.
  - Cada vertiente tiene su propio paisaje: mar turquesa, océano, río llanero, selva y lago con relámpagos.
  - El río va en una tarjeta flotante, y la ficha final es una postal.
- **Accesibilidad:** los tramos son botones con foco itinerante (flechas para moverse, Intro o Espacio para girar) y una etiqueta que dice su forma, sus lados abiertos y si llevan agua. Con movimiento reducido no hay animaciones.
- **Archivos:**
  - `public/juegos/juegos/agua/` (`datos.json`, `juego.js`, `estilo-pagina.css`)
  - `resources/views/juegos/juego/agua.blade.php`
  - `public/css/ev/piel-juego-agua.css`
  - Portada animada `public/juegos/images/portadas/agua.svg`: un tramo gira y el agua llega al Caribe.
  - Registro en `config/juegos.php`, `config/explora.php`, `public/.htaccess`, `CatalogoJuegos` y `piel-juego-nuevos.css`.
- **Contenido:** 27 ríos con nacimiento, desembocadura, dato y fuentes (IDEAM, IGAC). Está **pendiente de revisión por un especialista**.
- **Pruebas:**
  - Nueva `test_agua_banco`. Además, cada categoría debe alcanzar para 5 tableros de Experto con parejas de vertientes distintas.
  - Nueva `tests/Browser/juego-agua.spec.js` (10 pruebas). Su jugador busca el camino con las formas de los tramos.
  - Las listas generales y los conteos del portal ahora cuentan 12 juegos.

### Ajustes: vertientes siempre posibles y pantallas previas por mundo (2026-12-15)

- **Haz llegar el agua, vertientes:**
  - Ninguna vertiente se descartaba a simple vista: antes podía quedar una junto al nevado, donde las formas de los tramos no dejaban llegar el agua.
  - Ahora el generador exige que el agua de cada río **pueda** llegar a todas las vertientes del borde girando tramos. Lo comprueba recorriendo estados casilla + lado de entrada con las 4 posiciones de cada tramo.
  - Además, ninguna vertiente queda a menos de 3 casillas de una fuente.
  - El nevado ya no invade la fila de arriba.
  - En una simulación de 200 tableros por nivel, todos salieron, en menos de 1 ms cada uno.
- **Pantallas de categoría y nivel temáticas (Clasifica al vuelo, Descubre y Agua):** el panel, los títulos, los botones y la insignia de cada categoría siguen al mundo elegido y cambian al cambiar de mundo. Está en `piel-juego-nuevos.css` §9, con variables `--pv-*`.

  | Mundo | Aspecto |
  |---|---|
  | Desierto | Arenisca y dunas |
  | Espacio | Noche estrellada y botones de cristal con brillo cian |
  | Playa | Mar y arena |
  | Pradera | Pasto con flores |
  | Montaña | Roca y nieve |
  | Aula | Pizarra con marco de madera, botones de cuaderno y notas adhesivas |

- **Pruebas (`juego-agua.spec.js`):**
  - Nueva prueba: todas las vertientes son alcanzables y ninguna está junto a la fuente (12 tableros, 4 por nivel).
  - El jugador automático ahora busca juntos los caminos de los dos ríos.

## Juego nuevo: «Ruta por Colombia» (2026-12-15)

Tercer juego de `PLAN_JUEGOS_NUEVOS.md` (mapa político). Mecánica nueva: planear un recorrido.

- **Cómo se juega:** «Viaja de Caquetá a Magdalena». Se elige un departamento vecino tras otro (que comparta límite) hasta llegar. Elegir uno que no limita quita una vida y no se viaja.
- **Partida:** 5 viajes, y cada uno empieza con 3 vidas. Sin vidas, el mapa muestra la ruta más corta y se pasa al siguiente viaje.
- **Puntos:** 30 por llegar, más 20 de bonificación que baja 5 por cada paso de más sobre la ruta más corta.
- **Niveles:**
  - Principiante: viajes de 2–3 pasos, todos los nombres en el mapa y los vecinos marcados.
  - Intermedio: viajes de 4–5 pasos; solo se ven los nombres de la salida, la llegada y lo visitado.
  - Experto: viajes de 5–7 pasos con una parada obligatoria y sin nombres.
- **Categorías (forma de elegir):**
  - Por el mapa: se toca el departamento.
  - Por su nombre: etiquetas de equipaje con todos los vecinos y 3 que no lo son.
  - Por su capital: lo mismo, con las capitales; el billete también dice capitales.
- **Aspecto («diario de viaje»):**
  - Un cuaderno abierto, con la tapa del color del mundo.
  - A la izquierda, el billete del viaje y el mapa en papel cuadriculado, donde un bus avanza dejando una línea de tinta.
  - A la derecha, el pasaporte, con un sello por departamento del color de su región.
  - Al llegar, una postal con tu ruta y la más corta.
  - Las pantallas de categoría y nivel siguen al mundo (`piel-juego-nuevos.css` §9).
- **Datos (`public/juegos/juegos/ruta/datos.json`):**
  - 31 departamentos con capital, región, vecinos y un punto interior para el bus y los nombres. El punto se calculó en el navegador como el más alejado del borde.
  - San Andrés queda fuera de las rutas, porque no tiene límites terrestres.
  - Bogotá, D. C., se juega como parte de Cundinamarca, para no repetir «Bogotá» entre las capitales.
  - Los límites son recíprocos y el mapa está conectado.
  - Fuentes: IGAC y DANE (DIVIPOLA). **Pendiente de revisión por un especialista**, sobre todo dos límites dudosos que dejé fuera: Caldas–Boyacá y Arauca–Norte de Santander.
- **Archivos:**
  - `public/juegos/juegos/ruta/` (`juego.js`, `datos.json`, `mapa.svg`, `estilo-pagina.css`)
  - `resources/views/juegos/juego/ruta.blade.php`
  - `public/css/ev/piel-juego-ruta.css`
  - Portada animada `portadas/ruta.svg`
  - Registro en `config/juegos.php`, `config/explora.php`, `public/.htaccess`, `CatalogoJuegos` y `piel-juego-nuevos.css`.
- **Pruebas:**
  - Nueva `test_ruta_banco`: recíprocos, conectado, en el mapa y viajes suficientes por nivel.
  - Nueva `tests/Browser/juego-ruta.spec.js` (12 pruebas). Su jugador busca la ruta más corta con los límites del banco.
  - Las listas generales y el portal ahora cuentan 13 juegos.

### Ajustes: resultado automático y animaciones de «Ruta por Colombia» (2026-12-15)

- **Sin botón «Ver el resultado» (Descubre, Agua y Ruta):** la última ficha (también al perder todas las vidas en Descubre) no tiene botón. Muestra «Preparando tu resultado…» con una barra que se llena, y a los 3 s (`FIN_ESPERA`) pasa sola al resultado. El reto del explorador del mapa (`mapa.blade.php`) conserva su botón, porque no es uno de estos juegos.
- **Ruta por Colombia:**
  - Al elegir un departamento se **traza la carretera** hasta él: un tramo curvo con asfalto, borde y línea blanca en el centro, que se dibuja de un extremo al otro.
  - El **bus** sigue la curva, mira hacia donde va, rebota y echa humo al andar, respira quieto, salta al llegar y «niega» cuando el departamento no limita.
  - La postal espera a que el bus llegue.
  - Las **etiquetas** cuelgan de un cordel en la página del pasaporte, para que el mapa conserve su tamaño. Entran una tras otra balanceándose y se mecen al pasar el ratón. La pregunta va junto a ellas.
  - Con movimiento reducido no hay nada de esto: el bus aparece en su sitio.
- **Pruebas:** las de los tres juegos comprueban que la última ficha no tenga botón y que el resultado llegue solo. La de Ruta suma una prueba con animaciones (carretera, bus y etiquetas).

### Encabezado común: nivel y categoría, vidas y «Reiniciar» en los 13 juegos (2026-12-15)

- **Nivel · categoría bajo el título** del encabezado (`.jv-hud__ctx`, p. ej. «Experto · Por su capital»). Mientras hay partida ocupa la línea de «Mundo X»; sin texto vuelve a verse el mundo.
  - Juegos con EvPartida: `ev-partida.js` lleva allí su `#np-contexto`.
  - Juegos anteriores: llaman a `EVJuego.contexto(texto)` al elegir el nivel (ahorcado, completa, sopa, arrastra, rompecabezas, laberinto, banderas).
- **Vidas en la bandeja del encabezado**, junto al puntaje: los elementos con `data-hud="vidas"` (`#np-vidas`; en Ordena los corazones de comprobaciones) se mueven allí con un estilo común (`.jv-hud-vidas`).
- **«Reiniciar» común** (`#btn-reiniciar`, junto a «Mundo»; solo el icono en pantallas medianas y pequeñas). Hace lo que el juego registre con `EVJuego.alReiniciar(fn)`; si no registra nada, recarga la página.
  - Juegos con EvPartida: empieza otra partida con la misma categoría y nivel (`EvPartida.reiniciar()`).
  - Juegos anteriores: recargan, igual que hacían sus botones propios. Esos botones quedan ocultos para no duplicarlo: `#resetGame`, `#btn_reiniciar`, `.bnd-reiniciar` y `.replay` del laberinto.
- **Se quitó «Elegir otra categoría»** de abajo en Parejas, Ordena, Clasifica, Descubre, Agua y Ruta. Otra categoría se elige al terminar («Jugar de nuevo») o volviendo a abrir el juego.
- Ruta: la entrada de las etiquetas ya no se queda a medias si el puntero está encima de una (el hover no la cancela y `animationcancel` también quita la clase).
- **Pruebas:** las que usaban `#np-reiniciar` vuelven a abrir el juego, o usan `#btn-reiniciar` cuando se quería repetir la misma partida. Ruta suma una prueba del encabezado. Ubica y el HUD del laberinto y el rompecabezas miran el botón común.

## Banderas: el resultado sale solo

- Se quitó el botón «Ver mi puntaje» del repaso final (`banderas-color/script.js`, `resumen`). El repaso de las diez banderas se muestra 4,5 s con una barra de espera y el aviso «Preparando tu resultado…», y luego abre solo la ventana de estrellas y Top 5 (`guardar_resultado`).
- Cuando se agota el reloj de «Adivina la bandera» se usa el mismo camino (`terminar(true)`, título «¡Se acabó el tiempo!»). Antes ese caso abría el repaso sin llegar nunca a guardar el resultado.
- Estilos: `.bnd-repaso__espera` y la barra de tiempo del popup en `piel-juego-banderas.css`.
- Pruebas: `juego-completa-banderas.spec.js` comprueba que no hay botón y que el resultado se guarda solo; prueba nueva para el reloj agotado.
