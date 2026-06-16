import { getPool } from '../config/db.js';

const HEADER_FIELDS =
  'r.id, r.galpon_id, r.fecha, r.hora, r.cantidad_rotos, r.created_at, r.updated_at';

export async function findById(id) {
  const [rows] = await getPool().query(
    `SELECT ${HEADER_FIELDS}, g.codigo AS galpon
       FROM registros r
       JOIN galpones g ON g.id = r.galpon_id
      WHERE r.id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function findDetailsByRegistroId(registroId) {
  const [rows] = await getPool().query(
    `SELECT d.id, d.tamano_id, t.codigo AS tamano, d.cantidad
       FROM registro_detalle d
       JOIN tamanos t ON t.id = d.tamano_id
      WHERE d.registro_id = ?
      ORDER BY t.id ASC`,
    [registroId],
  );
  return rows;
}

export async function findDetailsByRegistroIds(registroIds) {
  if (!Array.isArray(registroIds) || registroIds.length === 0) return [];
  const placeholders = registroIds.map(() => '?').join(', ');
  const [rows] = await getPool().query(
    `SELECT d.registro_id, d.tamano_id, t.codigo AS tamano, d.cantidad
       FROM registro_detalle d
       JOIN tamanos t ON t.id = d.tamano_id
      WHERE d.registro_id IN (${placeholders})
      ORDER BY d.registro_id ASC, t.id ASC`,
    registroIds,
  );
  return rows;
}

export async function listByFilters({ galponId, from, to, page = 1, pageSize = 20 }) {
  const where = [];
  const params = [];
  if (galponId) {
    where.push('r.galpon_id = ?');
    params.push(galponId);
  }
  if (from) {
    where.push('r.fecha >= ?');
    params.push(from);
  }
  if (to) {
    where.push('r.fecha <= ?');
    params.push(to);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeSize = Math.min(100, Math.max(1, Number.parseInt(pageSize, 10) || 20));
  const offset = (safePage - 1) * safeSize;
  params.push(safeSize, offset);
  const [rows] = await getPool().query(
    `SELECT r.id, r.galpon_id, g.codigo AS galpon, r.fecha, r.hora,
            r.cantidad_rotos, r.created_at, r.updated_at
       FROM registros r
       JOIN galpones g ON g.id = r.galpon_id
       ${whereSql}
       ORDER BY r.fecha DESC, r.id DESC
       LIMIT ? OFFSET ?`,
    params,
  );
  return rows;
}

export async function countByFilters({ galponId, from, to }) {
  const where = [];
  const params = [];
  if (galponId) {
    where.push('galpon_id = ?');
    params.push(galponId);
  }
  if (from) {
    where.push('fecha >= ?');
    params.push(from);
  }
  if (to) {
    where.push('fecha <= ?');
    params.push(to);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await getPool().query(
    `SELECT COUNT(*) AS total FROM registros ${whereSql}`,
    params,
  );
  return rows[0]?.total ?? 0;
}

export async function upsertWithDetails({ galponId, fecha, hora, cantidadRotos, detalles }) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `INSERT INTO registros (galpon_id, fecha, hora, cantidad_rotos)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         hora = VALUES(hora),
         cantidad_rotos = VALUES(cantidad_rotos)`,
      [galponId, fecha, hora, cantidadRotos],
    );

    const [rows] = await conn.query(
      `SELECT id FROM registros WHERE galpon_id = ? AND fecha = ? LIMIT 1`,
      [galponId, fecha],
    );
    const registroId = rows[0]?.id;
    if (!registroId) {
      throw new Error('No se pudo obtener el id del registro tras upsert');
    }

    await conn.query(`DELETE FROM registro_detalle WHERE registro_id = ?`, [registroId]);

    if (detalles.length > 0) {
      const placeholders = detalles.map(() => '(?, ?, ?)').join(', ');
      const values = [];
      for (const d of detalles) {
        values.push(registroId, d.tamanoId, d.cantidad);
      }
      await conn.query(
        `INSERT INTO registro_detalle (registro_id, tamano_id, cantidad) VALUES ${placeholders}`,
        values,
      );
    }

    await conn.commit();
    return registroId;
  } catch (err) {
    try { await conn.rollback(); } catch { /* ignore */ }
    throw err;
  } finally {
    conn.release();
  }
}
