import { sendError, sendJson } from '../utils/http.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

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
  logger.error('Error no controlado', { err: err?.message, stack: err?.stack, path: req.pathname, method: req.method });
  sendJson(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } });
}
