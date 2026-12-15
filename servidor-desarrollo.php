<?php

/**
 * Router del servidor de DESARROLLO de Explora (sitio estático + API Laravel en el mismo origen).
 *
 * SOLO PARA DESARROLLO. En producción se usa Apache con DocumentRoot en `public` (ver
 * DOCUMENTACION_MEJORAMIENTO/DESPLIEGUE_APACHE.md). Este archivo reproduce en lo posible las reglas de
 * `public/.htaccess` para que el sitio y la API compartan origen (la sesión es una cookie SameSite=Lax con CSRF).
 *
 * Desde la Fase 9 el DOCUMENTO RAÍZ es `public/` y contiene todo el sitio estático. `.env`, `vendor/`,
 * `storage/` y la documentación quedan fuera del docroot, así que ya no hace falta un bloqueo por nombre de carpeta.
 *
 * Cómo arrancarlo (desde la raíz del repositorio; el 8000 puede estar ocupado, se sugiere el 8080):
 *
 *     PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8080 -t public servidor-desarrollo.php
 *
 * Conviene `PHP_CLI_SERVER_WORKERS=4`: el servidor integrado atiende una petición a la vez y las fichas JSON pesan
 * hasta 48 MB, de modo que una descarga lenta bloquearía el resto de la página.
 *
 * Orden de decisiones (el primero que aplica responde):
 *  1. Ruta inválida (byte nulo, `..`, `\` o `%2F` codificado) -> 400.
 *  2. `/api` o `/api/...`                                -> Laravel (public/index.php).
 *     (Las demás rutas que no existen en disco también llegan a Laravel; ver el punto 6.)
 *  3. Segmentos ocultos (`.git`, `.env`, `.htaccess`…) y `node_modules` -> 404 (defensa en profundidad: no deberían existir
 *     bajo el docroot; `node_modules` puede existir en local, sin versionar, y nunca se sirve).
 *  4. Cualquier segmento acabado en .php/.phtml/.phar/.phpN -> el router responde él mismo, NUNCA `false`: si
 *     devolviera `false`, `php -S` ejecutaría el PHP legado (incluso con PATH_INFO, p. ej. `/x.php/a.css`).
 *     Los 7 scripts sustituidos por la API (config/servicios_retirados.php; sus archivos se eliminaron en la Fase 15)
 *     dan 410 JSON; cualquier otro PHP da 404 (también `conexion*.php`, que ya no existen). En DESARROLLO el chat
 *     (`mapplic/php/chat.php` y `chat copy.php`) queda DESACTIVADO a propósito: usa credenciales reales de MySQL
 *     escritas en el código y no debe ejecutarse desde este servidor.
 *  5. Extensiones sensibles (sql, gz, zip, md, sh, lock, log, bak, map) -> 404.
 *  6. Archivo existente dentro de la raíz -> `return false` y `php -S` lo sirve. Carpetas: la RAÍZ `/` la atiende
 *     Laravel (desde la Fase 11 la portada es la vista `inicio`; ya no existe `public/index.html`, igual que en Apache,
 *     donde `DirectoryIndex index.php index.html` entrega `/` al front controller). Las demás carpetas: sin index.html
 *     -> 404; con index.html se sirve ESE archivo desde el propio router. Una carpeta pedida sin «/» final se
 *     redirige (301). EXCEPCIÓN (Fase 12): `/juegos` y `/juegos/` (solo esas dos) también van a Laravel, que sirve el
 *     portal de juegos, igual que la regla `RewriteRule ^juegos/?$ index.php` de Apache. EXCEPCIÓN (Fase 13): las siete
 *     carpetas `/juegos/juegos/<slug>/` listadas en config/juegos.php: con «/» final -> Laravel (vista del juego); sin ella
 *     -> 301 a la forma con barra; `/juegos/juegos/<slug>/index.html` (ya inexistente) lo redirige Laravel. Los archivos de
 *     esas carpetas se sirven como siempre y las demás carpetas sin index.html siguen dando 404. EXCEPCIÓN (Fase 15): lo mismo
 *     para `/lineaTiempo/` y `/ViajaPED/` (config/paginas_estaticas.php; equivalen a la regla `^(lineaTiempo|ViajaPED)/?$`).
 *  7. Ruta que NO existe como archivo ni carpeta (y que pasó los filtros anteriores) -> Laravel, igual que el
 *     `RewriteRule ^ index.php` de `public/.htaccess` en Apache. Así funcionan las páginas Blade (`/climatico`),
 *     sus redirecciones (`/climatico.html` -> 301) y el 404 propio de Laravel para lo desconocido. Una ruta con «/»
 *     final que no es carpeta se redirige (301) sin esa barra, como la regla «Trailing Slashes» de Apache.
 *     Panel de administración y estudiantes (portados de «explorador»): `/admin`, `/admin/*` y `/Explorar…` NO existen en disco (no hay
 *     `public/admin` ni `public/Explorar`), así que caen en este punto 7 y los atiende Laravel (routes/admin.php y routes/explorador.php).
 *     Sus estáticos están en `/app-assets/…` (archivos reales, punto 6; se sirven directamente, salvo `.map`/`.md`… del punto 5). Una
 *     carpeta como `/app-assets/css/` sin index.html da 404, igual que en Apache (`-Indexes`).
 *
 * Protección de bases de datos: con `EXPLORA_SOLO_BD_PRUEBA=1` el router se niega (500) a atender CUALQUIER ruta que
 * llegue a Laravel (`/api` y las páginas) si `EXPLORA_DB_DATABASE` (o, en un .env antiguo, `DB_DATABASE`) o `PEDIGITAL_DB_DATABASE` no acaban en `_test` (o `_migtest`, el sandbox de la Fase 16A): las páginas
 * Blade arrancan la sesión y podrían tocar la base. Así las pruebas automáticas nunca tocan datos reales.
 *
 * Modo E2E (`EXPLORA_E2E=1`, solo el servidor de Playwright): `explora` es la base real local y `pedigital` debe ser el SQLite temporal
 * `pedigital-e2e.sqlite` (`PEDIGITAL_DB_DRIVER=sqlite`); si no, 500. Así ese servidor nunca puede usar el MySQL real de `pedigital`.
 *
 * Bajo `/contenido/` (imágenes externalizadas de las fichas, Fase 16A) solo se sirven png/jpg/gif/webp; lo demás da 404.
 *
 * Las respuestas de error no revelan rutas del sistema.
 */

/**
 * Responde con un texto breve y termina la petición.
 *
 * @param  int  $codigo  Código de estado HTTP.
 * @param  string  $texto  Mensaje corto, sin rutas del sistema.
 * @return true Siempre devuelve true: indica a `php -S` que la petición ya fue atendida.
 */
function explora_responder_texto(int $codigo, string $texto): bool
{
    http_response_code($codigo);
    header('Content-Type: text/plain; charset=utf-8');
    echo $texto;

    return true;
}

/**
 * Responde con el JSON de error del servicio retirado (410) que reemplaza a un PHP legado sustituido por la API.
 *
 * @return true Siempre true (petición atendida).
 */
function explora_responder_retirado(): bool
{
    http_response_code(410);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'error', 'mensaje' => 'Servicio retirado'], JSON_UNESCAPED_UNICODE);

    return true;
}

/**
 * Lee el valor de una variable desde el entorno del proceso o, si no está, desde .env.
 *
 * Solo se consultan las claves que se piden (nunca se vuelca ni se registra el contenido del archivo) y el valor
 * se usa únicamente para comprobar su sufijo.
 *
 * @param  string  $clave  Nombre de la variable (p. ej. `DB_DATABASE`).
 * @return string|null Valor encontrado, o null si no está definida en ningún sitio.
 */
function explora_leer_variable(string $clave): ?string
{
    $valor = getenv($clave);
    if ($valor !== false) {
        return $valor;
    }

    $env = __DIR__.'/.env';
    if (! is_readable($env)) {
        return null;
    }
    foreach (file($env, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $linea) {
        if (preg_match('/^\s*'.preg_quote($clave, '/').'\s*=\s*(.*)$/', $linea, $m)) {
            // Quita comentarios al final y comillas simples o dobles alrededor del valor.
            $v = trim(preg_replace('/\s+#.*$/', '', $m[1]));

            return trim($v, "\"'");
        }
    }

    return null;
}

/**
 * Guarda del modo E2E (`EXPLORA_E2E=1`, el servidor de pruebas de Playwright).
 *
 * Exige que `pedigital` NO sea la base MySQL real: el driver debe ser `sqlite` y el archivo debe llamarse
 * `pedigital-e2e.sqlite` (el que siembra tests/Browser/fixtures.php, ignorado por Git), y que `explora` sea un servidor
 * local. Solo se leen variables del ENTORNO del proceso (nunca de `.env`), para que un `.env` no pueda reactivar MySQL.
 *
 * @return bool true si el entorno es el esperado.
 */
function explora_entorno_e2e_valido(): bool
{
    if (getenv('PEDIGITAL_DB_DRIVER') !== 'sqlite') {
        return false;
    }
    if (basename(str_replace('\\', '/', (string) getenv('PEDIGITAL_DB_DATABASE'))) !== 'pedigital-e2e.sqlite') {
        return false;
    }
    // Host de la conexión `explora` (EXPLORA_DB_HOST; en un .env antiguo, DB_HOST).
    $host = explora_leer_variable('EXPLORA_DB_HOST') ?? explora_leer_variable('DB_HOST') ?? '127.0.0.1';

    return in_array($host, ['127.0.0.1', 'localhost', '::1'], true);
}

/**
 * Entrega la petición actual al front controller de Laravel (`public/index.php`), tras aplicar la guarda de bases de prueba.
 *
 * No modifica REQUEST_URI: Laravel debe ver la ruta completa (p. ej. `/api/sesion` o `/climatico`).
 *
 * @param  bool  $esApi  true si la ruta es de la API (el error de la guarda se responde en JSON; si no, en texto).
 * @return true Siempre true (petición atendida).
 */
function explora_delegar_en_laravel(bool $esApi): bool
{
    $rechazar = false;
    if (getenv('EXPLORA_SOLO_BD_PRUEBA') === '1') {
        // La base de `explora` es EXPLORA_DB_DATABASE; si no existe, la conexión cae a DB_DATABASE (igual que config/database.php).
        $baseExplora = explora_leer_variable('EXPLORA_DB_DATABASE') ?? explora_leer_variable('DB_DATABASE');
        foreach ([$baseExplora, explora_leer_variable('PEDIGITAL_DB_DATABASE')] as $base) {
            // `_test` (copias de prueba) o `_migtest` (sandbox de la Fase 16A para probar el comando de imágenes).
            if (preg_match('/_(mig)?test$/', (string) $base) !== 1) {
                $rechazar = true;
            }
        }
    }
    // Modo E2E (solo lo activa playwright.config.js): `explora` es la base real local, pero `pedigital` DEBE ser el SQLite temporal.
    if (getenv('EXPLORA_E2E') === '1' && ! explora_entorno_e2e_valido()) {
        $rechazar = true;
    }
    if ($rechazar) {
        if (! $esApi) {
            return explora_responder_texto(500, 'Servidor configurado solo para bases de prueba');
        }
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['status' => 'error', 'mensaje' => 'Servidor configurado solo para bases de prueba'], JSON_UNESCAPED_UNICODE);

        return true;
    }

    $_SERVER['SCRIPT_FILENAME'] = __DIR__.'/public/index.php';
    $_SERVER['SCRIPT_NAME'] = $_SERVER['PHP_SELF'] = '/index.php';
    chdir(__DIR__.'/public');
    require __DIR__.'/public/index.php';

    return true;
}

// EXPLORA_RAIZ_SITIO permite apuntar a otra raíz con el mismo router; por defecto, el documento raíz public.
$raiz = realpath(getenv('EXPLORA_RAIZ_SITIO') ?: __DIR__.'/public');
$rutaCruda = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$ruta = rawurldecode($rutaCruda);

// 1) Rutas con byte nulo, «..», barra invertida o barra codificada (`%2F`): intento de salir de la raíz o de confundir al
//    servidor. La barra codificada se rechaza como lo hace Apache por defecto (`AllowEncodedSlashes Off`): si no, se
//    decodificaba y `/juegos/juegos%2Fpuzzle/` llegaba a Laravel como `/juegos/juegos/puzzle/` (200 en dev, error en Apache).
if (str_contains($ruta, "\0") || str_contains($ruta, '..') || str_contains($ruta, '\\') || stripos($rutaCruda, '%2f') !== false) {
    return explora_responder_texto(400, 'Solicitud no válida');
}

// 2) La API se delega en Laravel (con la guarda de bases de prueba).
if (preg_match('#^/api(/|$)#', $ruta)) {
    return explora_delegar_en_laravel(true);
}

$segmentos = array_values(array_filter(explode('/', $ruta), static fn (string $s): bool => $s !== ''));
$minusculas = array_map('strtolower', $segmentos);

// 3) Segmentos ocultos (`.git`, `.env`, `.htaccess`…) y carpetas de dependencias de desarrollo (`node_modules`, Fase 17F).
//    Las carpetas privadas (.env, vendor, documentación) ya no están bajo el docroot, de modo que dan 404 por inexistentes
//    (lo confirma ServidorDesarrolloTest). `node_modules` SÍ puede existir bajo el docroot (hay una copia local, sin versionar,
//    en public/ViajaPED/node_modules con ~1300 archivos de herramientas de desarrollo): cualquier ruta con ese segmento
//    da 404, igual que la regla `RedirectMatch 404 (^|/)node_modules(/|$)` de public/.htaccess.
foreach ($minusculas as $s) {
    if (str_starts_with($s, '.') || $s === 'node_modules') {
        return explora_responder_texto(404, 'No encontrado');
    }
}

// 4) Cualquier segmento ejecutable por PHP: se responde aquí y nunca se devuelve false.
foreach ($minusculas as $s) {
    if (preg_match('/\.(php|phtml|phar|php[0-9])$/', $s)) {
        // Lista de los 7 servicios retirados (Fase 15): la misma fuente que las rutas 410 de Laravel, en minúsculas porque la
        // comparación no distingue mayúsculas. Los archivos ya no existen: el 410 lo da este router (en Apache, Laravel).
        $retirados = array_map('strtolower', require __DIR__.'/config/servicios_retirados.php');

        return in_array(implode('/', $minusculas), $retirados, true)
            ? explora_responder_retirado()
            : explora_responder_texto(404, 'No encontrado');
    }
}

// 5) Archivos que nunca deben descargarse (`map`: source maps de Bootstrap, igual que en public/.htaccess).
if ($minusculas !== [] && preg_match('/\.(sql|gz|zip|md|sh|lock|log|bak|map)$/', end($minusculas))) {
    return explora_responder_texto(404, 'No encontrado');
}

// 5b) `/contenido/` (Fase 16A: imágenes de las fichas generadas por `explora:externalizar-imagenes`): SOLO se sirven archivos
//     de imagen png/jpg/gif/webp. Cualquier otra cosa bajo esa carpeta (html, svg, txt, json, carpetas…) da 404 aunque exista
//     en disco: el contenido sale de la base de datos y nunca debe poder servirse como página o script. Equivale a la regla
//     de `public/.htaccess`. Se compara en minúsculas por si el sistema de archivos no distingue mayúsculas (macOS).
if (($minusculas[0] ?? '') === 'contenido' && preg_match('/\.(png|jpg|gif|webp)$/', (string) end($minusculas)) !== 1) {
    return explora_responder_texto(404, 'No encontrado');
}

// 6) Debe existir dentro de la raíz; las carpetas solo se sirven si tienen index.html.
$real = realpath($raiz.$ruta);
if ($real === false) {
    // 7) No existe en disco: como Apache, se envía al front controller de Laravel (páginas Blade, redirecciones, 404 de Laravel).
    if ($ruta !== '/' && str_ends_with($ruta, '/')) {
        // Regla «Redirect Trailing Slashes» de .htaccess: se quita la barra final. Se reconstruye desde los segmentos
        // codificados (nunca se refleja la ruta cruda) y se conserva la cadena de consulta.
        $consulta = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_QUERY);
        http_response_code(301);
        header('Location: /'.implode('/', array_map('rawurlencode', $segmentos)).($consulta !== '' ? '?'.preg_replace('/[\r\n]/', '', $consulta) : ''));

        return true;
    }

    return explora_delegar_en_laravel(false);
}
if ($real !== $raiz && ! str_starts_with($real, $raiz.DIRECTORY_SEPARATOR)) {
    // Existe pero fuera de la raíz (enlace simbólico): nunca se sirve ni se delega.
    return explora_responder_texto(404, 'No encontrado');
}
if ($minusculas === ['juegos']) {
    // Portal de juegos (Fase 12): `/juegos` y `/juegos/` son una CARPETA real, pero los atiende Laravel (equivale a la
    // regla `RewriteRule ^juegos/?$ index.php` de public/.htaccess). Solo estas dos URL: `/juegos/js/`, `/juegos/css/`…
    // siguen sin index.html -> 404 (más abajo) y `/juegos/css/styles.css` se sirve como archivo.
    return explora_delegar_en_laravel(false);
}
if (count($segmentos) === 3 && $segmentos[0] === 'juegos' && $segmentos[1] === 'juegos' && in_array($segmentos[2], require __DIR__.'/config/juegos.php', true)) {
    // Páginas de juego (Fase 13): `/juegos/juegos/<slug>/` es una CARPETA real sin index.html (su HTML es una vista Blade).
    // Equivale a la regla `juegos/juegos/(…)/?$` de public/.htaccess. La lista de slugs sale de config/juegos.php
    // (arreglo PHP plano, una sola fuente de verdad); se compara con distinción de mayúsculas, como Apache.
    if (! str_ends_with($ruta, '/')) {
        // Sin barra: las rutas relativas del juego (datos.json, ../sounds/…) exigen la forma con barra. Se reconstruye desde
        // los segmentos codificados (sin reflejar la ruta cruda) y se conserva la cadena de consulta.
        $consulta = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_QUERY);
        http_response_code(301);
        header('Location: /'.implode('/', array_map('rawurlencode', $segmentos)).'/'.($consulta !== '' ? '?'.preg_replace('/[\r\n]/', '', $consulta) : ''));

        return true;
    }

    return explora_delegar_en_laravel(false);
}
if (count($segmentos) === 1 && in_array($segmentos[0], require __DIR__.'/config/paginas_estaticas.php', true)) {
    // Línea de tiempo y ViajaPED (Fase 15): CARPETAS reales sin index.html (su HTML es una vista Blade). Equivale a la regla
    // `^(lineaTiempo|ViajaPED)/?$` de public/.htaccess; la lista sale de config/paginas_estaticas.php y se compara con
    // distinción de mayúsculas, como Apache. Con barra final -> Laravel (con la guarda `_test`); sin ella -> 301 a la forma
    // con barra, porque `eventos.json`, `data.json` o `img/…` se cargan relativos a la URL de la página.
    if (! str_ends_with($ruta, '/')) {
        $consulta = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_QUERY);
        http_response_code(301);
        header('Location: /'.rawurlencode($segmentos[0]).'/'.($consulta !== '' ? '?'.preg_replace('/[\r\n]/', '', $consulta) : ''));

        return true;
    }

    return explora_delegar_en_laravel(false);
}
if ($real === $raiz) {
    // Raíz del sitio: la portada es la ruta `/` de Laravel (con la guarda de bases de prueba). Cualquier otro
    // contenido del docroot se sirve como archivo; `/index.html` ya no existe en disco y Laravel lo redirige a `/`.
    return explora_delegar_en_laravel(false);
}
if (is_dir($real)) {
    $indice = $real.DIRECTORY_SEPARATOR.'index.html';
    if (! is_file($indice)) {
        return explora_responder_texto(404, 'No encontrado');
    }
    // Carpeta sin «/» final: se redirige para que las rutas relativas de la página (../css/…) resuelvan bien.
    if ($real !== $raiz && ! str_ends_with($ruta, '/')) {
        http_response_code(301);
        // Se reconstruye desde los segmentos codificados (nunca se refleja la ruta cruda: sin inyección de cabeceras).
        header('Location: /'.implode('/', array_map('rawurlencode', $segmentos)).'/');

        return true;
    }
    // Se sirve index.html a mano (ver punto 6 de la cabecera): `return false` dejaría que `php -S` prefiriera index.php.
    header('Content-Type: text/html; charset=utf-8');
    readfile($indice);

    return true;
}

return false;
