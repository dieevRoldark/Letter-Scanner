import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadDotenv({ path: path.resolve(__dirname, '..', '..', '.env') });

function fail(msg) {
  throw new Error(`[env] ${msg}`);
}

function read(name) {
  const v = process.env[name];
  return v === undefined ? undefined : v;
}

function requiredString(name, { allowEmpty = false } = {}) {
  const v = read(name);
  if (v === undefined) fail(`Variable requerida faltante: ${name}`);
  if (!allowEmpty && v.trim() === '') fail(`Variable requerida vacía: ${name}`);
  return v;
}

function optionalString(name, def) {
  const v = read(name);
  return v === undefined || v.trim() === '' ? def : v;
}

function intInRange(name, { min, max, def } = {}) {
  const raw = read(name);
  if (raw === undefined || raw.trim() === '') {
    if (def === undefined) fail(`Variable requerida faltante: ${name}`);
    return def;
  }
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n)) fail(`${name} debe ser un entero, recibido: "${raw}"`);
  if (min !== undefined && n < min) fail(`${name} debe ser >= ${min}, recibido: ${n}`);
  if (max !== undefined && n > max) fail(`${name} debe ser <= ${max}, recibido: ${n}`);
  return n;
}

function boolStrict(name) {
  const v = read(name);
  if (v === undefined) fail(`Variable requerida faltante: ${name}`);
  if (v === '1' || v.toLowerCase() === 'true') return true;
  if (v === '0' || v.toLowerCase() === 'false') return false;
  fail(`${name} debe ser 0/1 o true/false, recibido: "${v}"`);
}

function enumValue(name, allowed, def) {
  const v = read(name);
  if (v === undefined || v.trim() === '') {
    if (def === undefined) {
      fail(`${name} es requerida y debe ser uno de [${allowed.join(', ')}]`);
    }
    return def;
  }
  if (!allowed.includes(v)) {
    fail(`${name} debe ser uno de [${allowed.join(', ')}], recibido: "${v}"`);
  }
  return v;
}

function csvList(name) {
  const v = requiredString(name);
  return v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const NODE_ENV = enumValue('NODE_ENV', ['development', 'production', 'test'], 'development');
const LOG_LEVEL = enumValue(
  'LOG_LEVEL',
  ['error', 'warn', 'info', 'debug'],
  NODE_ENV === 'production' ? 'info' : 'debug',
);

export const env = Object.freeze({
  NODE_ENV,
  LOG_LEVEL,
  PORT: intInRange('PORT', { min: 1, max: 65535, def: 3000 }),
  HOST: optionalString('HOST', '127.0.0.1'),
  DB: Object.freeze({
    HOST: requiredString('DB_HOST'),
    PORT: intInRange('DB_PORT', { min: 1, max: 65535, def: 3306 }),
    USER: requiredString('DB_USER'),
    PASSWORD: requiredString('DB_PASSWORD', { allowEmpty: true }),
    NAME: requiredString('DB_NAME'),
    CONNECTION_LIMIT: intInRange('DB_CONNECTION_LIMIT', { min: 1, max: 1000, def: 10 }),
    QUEUE_LIMIT: intInRange('DB_QUEUE_LIMIT', { min: 0, max: 10000, def: 50 }),
  }),
  CORS_ORIGINS: Object.freeze(csvList('CORS_ORIGINS')),
  MAX_BODY_BYTES: intInRange('MAX_BODY_BYTES', { min: 1024, max: 1048576, def: 16384 }),
  RATE_LIMIT: Object.freeze({
    WINDOW_MS: intInRange('RATE_LIMIT_WINDOW_MS', { min: 1000, def: 900000 }),
    MAX: intInRange('RATE_LIMIT_MAX', { min: 1, def: 100 }),
    WRITE_MAX: intInRange('RATE_LIMIT_WRITE_MAX', { min: 1, def: 10 }),
    WRITE_WINDOW_MS: intInRange('RATE_LIMIT_WRITE_WINDOW_MS', { min: 1000, def: 60000 }),
  }),
  TRUST_PROXY: boolStrict('TRUST_PROXY'),
  MAX_DAYS_PAST: intInRange('MAX_DAYS_PAST', { min: 0, max: 365, def: 7 }),
});

export function safeEnv() {
  const { DB, ...rest } = env;
  return { ...rest, DB: { ...DB, PASSWORD: DB.PASSWORD ? '***' : '' } };
}
