-- Agge-Counter · datos iniciales (idempotente)
-- INSERT IGNORE: si la fila ya existe por UNIQUE (codigo), se omite sin error.

INSERT IGNORE INTO galpones (codigo, nombre) VALUES
  ('primeras', 'Primeras'),
  ('segundas', 'Segundas'),
  ('terceras', 'Terceras');

INSERT IGNORE INTO tamanos (codigo, descripcion) VALUES
  ('B',   'Pequeño'),
  ('A',   'Mediano'),
  ('AA',  'Grande'),
  ('AAA', 'Extra grande');
