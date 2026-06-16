-- Agge-Counter · schema inicial (idempotente)
-- Motor: InnoDB · Charset: utf8mb4 · Collation: utf8mb4_unicode_ci
-- Requisito previo: la base de datos 'agge_counter' debe existir con charset utf8mb4.
--   CREATE DATABASE agge_counter CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS galpones (
  id         INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  codigo     VARCHAR(20)  NOT NULL,
  nombre     VARCHAR(50)  NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_galpones_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tamanos (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  codigo      VARCHAR(5)   NOT NULL,
  descripcion VARCHAR(50)  NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tamanos_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registros (
  id             INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  galpon_id      INT UNSIGNED NOT NULL,
  fecha          DATE         NOT NULL,
  hora           TIME         NOT NULL,
  cantidad_rotos INT UNSIGNED NOT NULL DEFAULT 0,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_registros_galpon FOREIGN KEY (galpon_id) REFERENCES galpones(id),
  CONSTRAINT ck_registros_rotos  CHECK (cantidad_rotos <= 100000),
  UNIQUE KEY uq_registros_galpon_fecha (galpon_id, fecha),
  KEY idx_registros_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registro_detalle (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  registro_id INT UNSIGNED NOT NULL,
  tamano_id   INT UNSIGNED NOT NULL,
  cantidad    INT UNSIGNED NOT NULL,
  CONSTRAINT fk_detalle_registro FOREIGN KEY (registro_id) REFERENCES registros(id) ON DELETE CASCADE,
  CONSTRAINT fk_detalle_tamano   FOREIGN KEY (tamano_id)   REFERENCES tamanos(id),
  CONSTRAINT ck_detalle_cantidad CHECK (cantidad <= 100000),
  UNIQUE KEY uq_detalle_registro_tamano (registro_id, tamano_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
