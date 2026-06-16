import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { env, safeEnv } from '../src/config/env.js';

export async function runSqlScript({ label, scriptPath, dbName }) {
  const log = (msg) => process.stdout.write(`[${label}] ${msg}\n`);
  const err = (msg, detail) => {
    process.stderr.write(`[${label}] ERROR: ${msg}\n`);
    if (detail) process.stderr.write(`[${label}] Detalle: ${detail}\n`);
  };

  log(`Iniciando…`);
  log(`Config activa: ${JSON.stringify(safeEnv())}`);

  const sql = await readFile(scriptPath, 'utf8');
  log(`Script cargado: ${scriptPath}`);

  let conn;
  try {
    conn = await mysql.createConnection({
      host: env.DB.HOST,
      port: env.DB.PORT,
      user: env.DB.USER,
      password: env.DB.PASSWORD,
      database: dbName ?? env.DB.NAME,
      multipleStatements: true,
      charset: 'utf8mb4',
    });
    log(`Conectado a ${env.DB.HOST}:${env.DB.PORT}/${dbName ?? env.DB.NAME} como ${env.DB.USER}`);
  } catch (e) {
    err(
      `No se pudo conectar a MySQL. Verifica que XAMPP esté iniciado y que la base de datos '${dbName ?? env.DB.NAME}' exista con charset utf8mb4.`,
      e.code ? `${e.code}: ${e.message}` : e.message,
    );
    process.exit(1);
  }

  try {
    const [result] = await conn.query(sql);
    log(`Aplicado. Filas afectadas: ${result?.affectedRows ?? 'N/A'}`);
  } catch (e) {
    err(`Fallo al ejecutar el script`, e.message);
    await conn.end();
    process.exit(1);
  }

  await conn.end();
  log('Conexión cerrada.');
}

export function runWithErrorHandling(label, scriptPath, dbName) {
  runSqlScript({ label, scriptPath, dbName }).catch((e) => {
    process.stderr.write(`[${label}] Excepción no controlada: ${e.stack || e.message}\n`);
    process.exit(1);
  });
}
