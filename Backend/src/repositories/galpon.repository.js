import { getPool } from '../config/db.js';

const SELECT_FIELDS = 'id, codigo, nombre, created_at';

export async function findAll() {
  const [rows] = await getPool().query(
    `SELECT ${SELECT_FIELDS} FROM galpones ORDER BY id ASC`,
  );
  return rows;
}

export async function findByCodigo(codigo) {
  const [rows] = await getPool().query(
    `SELECT ${SELECT_FIELDS} FROM galpones WHERE codigo = ? LIMIT 1`,
    [codigo],
  );
  return rows[0] || null;
}
