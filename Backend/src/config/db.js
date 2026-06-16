import mysql from 'mysql2/promise';
import { env } from './env.js';

let _pool = null;

export function getPool() {
  if (_pool) return _pool;
  _pool = mysql.createPool({
    host: env.DB.HOST,
    port: env.DB.PORT,
    user: env.DB.USER,
    password: env.DB.PASSWORD,
    database: env.DB.NAME,
    connectionLimit: env.DB.CONNECTION_LIMIT,
    queueLimit: env.DB.QUEUE_LIMIT,
    waitForConnections: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    charset: 'utf8mb4_unicode_ci',
    timezone: 'Z',
    decimalNumbers: true,
    supportBigNumbers: true,
    namedPlaceholders: false,
    dateStrings: ['DATE'],
  });
  return _pool;
}

export async function ping() {
  const conn = await getPool().getConnection();
  try {
    await conn.query('SELECT 1 AS ok');
  } finally {
    conn.release();
  }
}

export async function closePool() {
  if (!_pool) return;
  const p = _pool;
  _pool = null;
  await p.end();
}
