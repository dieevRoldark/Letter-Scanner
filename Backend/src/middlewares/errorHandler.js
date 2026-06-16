import { sendError, sendJson } from '../utils/http.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

const MYSQL_DB_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'PROTOCOL_CONNECTION_LOST',
  'EPIPE',
  'ECONNRESET',
]);

function isDatabaseUnavailable(err) {
  return err && (
    MYSQL_DB_ERROR_CODES.has(err.code) ||
    (err.cause && MYSQL_DB_ERROR_CODES.has(err.cause.code))
  );
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error('AppError 5xx', { code: err.code, msg: err.message, path: req.pathname, method: req.method });
    } else {
      logger.debug('AppError 4xx', { code: err.code, msg: err.message, path: req.pathname, method: req.method });
    }
    sendError(res, err);
    return;
  }
  if (isDatabaseUnavailable(err)) {
    logger.warn('DB no disponible', { code: err.code, msg: err.message, path: req.pathname, method: req.method });
    sendJson(res, 503, {
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'El servicio de base de datos no está disponible. Intenta de nuevo en unos segundos.',
      },
    });
    return;
  }
  logger.error('Error no controlado', { err: err?.message, stack: err?.stack, path: req.pathname, method: req.method });
  sendJson(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } });
}
