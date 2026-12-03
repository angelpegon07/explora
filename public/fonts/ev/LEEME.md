# Fuentes autoalojadas (Explora vivo)

| Fuente | Archivo | Paquete npm de origen | Pesos (`font-weight`) |
|---|---|---|---|
| Fredoka Variable | `fredoka-latin-wght-normal.woff2` | `@fontsource-variable/fredoka@5.3.0` | 300 700 |
| Nunito Variable | `nunito-latin-wght-normal.woff2` | `@fontsource-variable/nunito@5.3.0` | 200 1000 |

- Formato: WOFF2 variable (eje de peso), estilo normal, subconjunto **latino**.
- Licencia: SIL Open Font License 1.1 (textos en `OFL-fredoka.txt` y `OFL-nunito.txt`).
- Las `@font-face` se declaran en `public/css/ev/fuentes.css`.

## Cómo actualizarlas

1. En un directorio temporal vacío: `npm pack @fontsource-variable/fredoka @fontsource-variable/nunito`.
2. Descomprimir cada tarball con `tar -xzf` (sin ejecutar nada del paquete).
3. Copiar `files/<fuente>-latin-wght-normal.woff2` y `LICENSE` a esta carpeta.
4. Revisar en `wght.css` del paquete el `unicode-range` y el rango de pesos, y actualizar `fuentes.css` y esta tabla (versión incluida).
