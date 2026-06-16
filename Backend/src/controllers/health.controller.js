import { getPool } from '../config/db.js';

export async function health(_req, res) {
  let dbOk = false;
  let dbError = null;
  const startedAt = Date.now();
  try {
    await getPool().query('SELECT 1 AS ok');
    dbOk = true;
  } catch (err) {
    dbError = err.code || err.message;
  }
  const status = dbOk ? 'ok' : 'degraded';
  const body = {
    status,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    db: { ok: dbOk, latencyMs: Date.now() - startedAt, error: dbError },
  };
  res.statusCode = dbOk ? 200 : 503;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
