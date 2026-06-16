import { logger } from '../utils/logger.js';
import { getRequestIp } from '../utils/http.js';
import { env } from '../config/env.js';

export function requestLogger(req, res, next) {
  const startNs = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    logger[level]('request', {
      method: req.method,
      path: req.pathname || req.url,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      ip: getRequestIp(req, { trustProxy: env.TRUST_PROXY }),
    });
  });
  next();
}
