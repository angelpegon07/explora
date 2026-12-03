<?php

/**
 * Router del servidor integrado de PHP para las maquetas «Explora vivo».
 *
 * Uso (desde la raíz del repositorio):
 *   php -S 127.0.0.1:8081 -t docs/mockups/explora-vivo docs/mockups/explora-vivo/router.php
 *
 * Sirve:
 *   - Los archivos estáticos de esta carpeta (html, css, js, svg, imágenes, md).
 *   - Todo lo que empiece por /assets/ desde la carpeta public/ del proyecto, para
 *     que las maquetas usen el mapa y las imágenes reales. Se resuelve primero
 *     public/assets/<ruta> y, si no existe, public/<ruta>; por ejemplo
 *     /assets/maps/colombia.webp -> public/maps/colombia.webp.
 *
 * Seguridad (herramienta SOLO de desarrollo local, no se despliega):
 *   - Solo GET/HEAD.
 *   - Se rechazan bytes nulos, barras invertidas, segmentos «..» (también tras
 *     decodificar %2e%2e), dotfiles y cualquier archivo .php (incluido este).
 *   - La ruta se resuelve con realpath() y debe quedar DENTRO de la carpeta de
 *     maquetas o de public/ (esto frena también enlaces simbólicos que escapen).
 *   - Solo se sirven extensiones de una lista cerrada, con su MIME correcto
 *     y X-Content-Type-Options: nosniff.
 */

declare(strict_types=1);

const EV_MIME = [
    'html' => 'text/html; charset=utf-8',
    'css' => 'text/css; charset=utf-8',
    'js' => 'text/javascript; charset=utf-8',
    'json' => 'application/json; charset=utf-8',
    'svg' => 'image/svg+xml',
    'webp' => 'image/webp',
    'png' => 'image/png',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'gif' => 'image/gif',
    'ico' => 'image/x-icon',
    'woff2' => 'font/woff2',
    'woff' => 'font/woff',
    'mp3' => 'audio/mpeg',
    'md' => 'text/plain; charset=utf-8',
    'txt' => 'text/plain; charset=utf-8',
];

/** Responde 404 y termina. */
function ev_not_found(): never
{
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo "404 Not Found\n";
    exit;
}

/**
 * Resuelve $relative bajo $baseReal y devuelve la ruta real del archivo,
 * o null si no es un archivo servible dentro de la base.
 */
function ev_resolve(string $baseReal, string $relative): ?string
{
    if ($relative === '' || str_contains($relative, "\0") || str_contains($relative, '\\')) {
        return null;
    }
    foreach (explode('/', $relative) as $segment) {
        // «..» y cualquier archivo/carpeta oculta (.env, .git, .htaccess…)
        if ($segment === '..' || ($segment !== '' && $segment[0] === '.')) {
            return null;
        }
    }
    $real = realpath($baseReal.DIRECTORY_SEPARATOR.$relative);
    if ($real === false || !is_file($real)) {
        return null;
    }
    // Debe quedar dentro de la base (comprobación con separador final)
    if (!str_starts_with($real, $baseReal.DIRECTORY_SEPARATOR)) {
        return null;
    }
    return $real;
}

/** Envía el archivo con su MIME; devuelve false si la extensión no está permitida. */
function ev_send(string $file): bool
{
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    if ($ext === 'php' || !isset(EV_MIME[$ext])) {
        return false;
    }
    header('Content-Type: '.EV_MIME[$ext]);
    header('Content-Length: '.filesize($file));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-cache'); // maquetas: siempre lo último
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') {
        readfile($file);
    }
    return true;
}

if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
    http_response_code(405);
    header('Allow: GET, HEAD');
    exit;
}

$mockRoot = realpath(__DIR__);
$publicRoot = realpath(__DIR__.'/../../../public');
if ($mockRoot === false || $publicRoot === false) {
    ev_not_found();
}

// Ruta solicitada: sin query, decodificada UNA vez (%2e%2e -> .. y se rechaza)
$rawPath = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
$path = rawurldecode($rawPath);
if ($path === '' || $path[0] !== '/' || str_contains($path, "\0")) {
    ev_not_found();
}

if (str_starts_with($path, '/assets/')) {
    // /assets/<ruta> -> public/assets/<ruta> o public/<ruta>
    $rel = substr($path, strlen('/assets/'));
    $file = ev_resolve($publicRoot, 'assets/'.$rel) ?? ev_resolve($publicRoot, $rel);
    if ($file === null || !ev_send($file)) {
        ev_not_found();
    }
    return true;
}

$rel = ltrim($path, '/');
if ($rel === '') {
    $rel = 'index.html';
}
$file = ev_resolve($mockRoot, $rel);
// Nunca servir el propio router ni ningún .php (ev_send también lo impide)
if ($file === null || !ev_send($file)) {
    ev_not_found();
}
return true;
