import { AppError } from './AppError.js';

export function sendJson(res, status, body) {
  if (res.headersSent || res.writableEnded) return;
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

export function sendError(res, err) {
  if (res.headersSent || res.writableEnded) {
    try { res.end(); } catch { /* ignore */ }
    return;
  }
  if (err instanceof AppError) {
    sendJson(res, err.status, err.toBody());
    return;
  }
  sendJson(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } });
}

export function getRequestIp(req, { trustProxy = false } = {}) {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.length > 0) {
      return xff.split(',')[0].trim();
    }
  }
  return req.socket?.remoteAddress || 'unknown';
}

export async function parseJsonBody(req, { maxBytes = 16384 } = {}) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let received = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      received += chunk.length;
      if (received > maxBytes) {
        aborted = true;
        reject(new AppError(413, 'PAYLOAD_TOO_LARGE', `El cuerpo excede el máximo permitido de ${maxBytes} bytes`));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (raw.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AppError(400, 'INVALID_JSON', 'El cuerpo no es un JSON válido'));
      }
    });

    req.on('error', (err) => {
      if (!aborted) reject(new AppError(400, 'BODY_READ_ERROR', 'Error leyendo el cuerpo de la petición'));
    });
  });
}

export function escapeRegex(str) {
  return String(str).replace(/[\\^$+?.()|[\]{}]/g, '\\$&');
}
