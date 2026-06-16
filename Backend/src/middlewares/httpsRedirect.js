import { env } from '../config/env.js';

export function httpsRedirect(req, res, next) {
  if (env.NODE_ENV !== 'production') return next();
  const xfp = req.headers['x-forwarded-proto'];
  const proto = (Array.isArray(xfp) ? xfp[0] : xfp) || (req.socket.encrypted ? 'https' : 'http');
  if (proto === 'https') return next();
  const host = req.headers.host;
  res.statusCode = 301;
  res.setHeader('Location', `https://${host}${req.url}`);
  res.setHeader('Content-Length', '0');
  res.end();
}
