import { parseJsonBody } from '../utils/http.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export async function bodyParser(req, _res, next) {
  try {
    const contentType = (req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type debe ser application/json');
    }
    req.body = await parseJsonBody(req, { maxBytes: env.MAX_BODY_BYTES });
    next();
  } catch (err) {
    next(err);
  }
}
