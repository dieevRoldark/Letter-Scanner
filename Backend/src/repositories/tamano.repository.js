import { getPool } from '../config/db.js';

const SELECT_FIELDS = 'id, codigo, descripcion, created_at';

export async function findAll() {
  const [rows] = await getPool().query(
    `SELECT ${SELECT_FIELDS} FROM tamanos ORDER BY id ASC`,
  );
  return rows;
}

export async function findByCodigos(codigos) {
  if (!Array.isArray(codigos) || codigos.length === 0) return [];
  const placeholders = codigos.map(() => '?').join(', ');
  const [rows] = await getPool().query(
    `SELECT ${SELECT_FIELDS} FROM tamanos WHERE codigo IN (${placeholders})`,
    codigos,
  );
  return rows;
}
