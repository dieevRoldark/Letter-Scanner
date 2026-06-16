import { AppError } from '../utils/AppError.js';

const MAX_STRING_LENGTH = 1000;
const MAX_ARRAY_LENGTH = 100;
const MAX_OBJECT_KEYS = 50;
const MAX_KEY_LENGTH = 100;
const MAX_DEPTH = 10;

function checkString(value, path) {
  if (value.length > MAX_STRING_LENGTH) {
    throw new AppError(
      400,
      'STRING_TOO_LONG',
      `Campo ${path || '<raíz>'} excede el máximo de ${MAX_STRING_LENGTH} caracteres`,
    );
  }
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 0) {
      throw new AppError(400, 'NULL_BYTE', `Campo ${path || '<raíz>'} contiene un byte nulo`);
    }
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) {
      throw new AppError(
        400,
        'CONTROL_CHAR',
        `Campo ${path || '<raíz>'} contiene un carácter de control no permitido`,
      );
    }
  }
}

function walk(value, path, depth = 0) {
  if (depth > MAX_DEPTH) {
    throw new AppError(
      400,
      'MAX_DEPTH_EXCEEDED',
      `Profundidad de anidamiento excede el máximo de ${MAX_DEPTH} niveles en ${path || '<raíz>'}`,
    );
  }
  if (value === null || value === undefined) return;
  const t = typeof value;
  if (t === 'string') return checkString(value, path);
  if (t === 'number' || t === 'boolean') return;
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new AppError(
        400,
        'ARRAY_TOO_LONG',
        `Array en ${path || '<raíz>'} excede el máximo de ${MAX_ARRAY_LENGTH} elementos`,
      );
    }
    for (let i = 0; i < value.length; i++) walk(value[i], `${path}[${i}]`, depth + 1);
    return;
  }
  if (t === 'object') {
    const keys = Object.keys(value);
    if (keys.length > MAX_OBJECT_KEYS) {
      throw new AppError(
        400,
        'OBJECT_TOO_LARGE',
        `Objeto en ${path || '<raíz>'} excede el máximo de ${MAX_OBJECT_KEYS} claves`,
      );
    }
    for (const key of keys) {
      if (key.length > MAX_KEY_LENGTH) {
        throw new AppError(400, 'KEY_TOO_LONG', `Clave excede el máximo de ${MAX_KEY_LENGTH} caracteres`);
      }
      walk(value[key], path ? `${path}.${key}` : key, depth + 1);
    }
    return;
  }
  throw new AppError(400, 'UNSUPPORTED_TYPE', `Tipo no soportado en ${path || '<raíz>'}: ${t}`);
}

export function sanitize(req, _res, next) {
  try {
    if (req.body !== undefined && req.body !== null) walk(req.body, '');
    next();
  } catch (err) {
    next(err);
  }
}
