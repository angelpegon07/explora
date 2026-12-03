# Mapas temáticos con la piel Explora vivo (tamaño grande)

## Intención
Los cinco mapas temáticos (`/etnias`, `/climatico`, `/coordilleras`, `/parques_naturales`, `/vertientes`, vista `mapas/tematico.blade.php`) conservan el aspecto antiguo. Deben verse como la portada (`portada.html` de la maqueta, escritorio).

## Metas
- Mismo sistema visual que la portada: barra lateral de vidrio, controles de 44 px, tooltip de tarjeta, modo claro/oscuro.
- Sin cambiar marcado de Mapplic ni ids/JS (contrato intacto).

## No metas
- No rehacer la vista con componentes `ev-*`. No crear una piel paralela. No tocar la portada.

## Enfoque elegido (aprobado)
Reutilizar la piel de la portada: `class="ev-piel"` en `<body>`, hojas `fuentes.css`, `piel-mapplic.css`, `piel-ficha.css` (y tema sin parpadeo). Adaptar `mapas/estilos.blade.php` para que su CSS inline no pise la piel; ajustar lo propio de cada mapa (dato de interés, carrusel).
Descartados: piel nueva solo para temáticos (duplica), reescritura con `ev-*` (rompe ids).

## Verificación
Chromium 1366×768, claro y oscuro, los cinco mapas; pruebas Feature/Browser existentes.
