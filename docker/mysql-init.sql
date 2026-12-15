-- Inicialización del MySQL de DESARROLLO (compose.yaml). Solo corre la primera vez, con el volumen vacío.
-- Crea las dos bases de la aplicación y el usuario `explora` que usan EXPLORA_DB_* y PEDIGITAL_DB_* en compose.yaml.
-- `pedigital` es solo lectura para la aplicación; aquí se crea vacía y se llena importando database/pedigital.sql.
CREATE DATABASE IF NOT EXISTS explora   CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS pedigital CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'explora'@'%' IDENTIFIED BY 'explora';
GRANT ALL PRIVILEGES ON explora.* TO 'explora'@'%';
GRANT ALL PRIVILEGES ON pedigital.* TO 'explora'@'%';
FLUSH PRIVILEGES;
