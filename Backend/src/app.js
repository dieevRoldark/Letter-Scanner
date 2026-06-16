import { router } from './routes/index.js';
import { runChain } from './router/router.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { sendJson } from './utils/http.js';

function notFoundHandler(_req, res) {
  sendJson(res, 404, { error: { code: 'NOT_FOUND', message: 'Ruta no encontrada' } });
}

function methodNotAllowedHandler(_req, res, allowed) {
  res.setHeader('Allow', allowed.join(', '));
  sendJson(res, 405, {
    error: {
      code: 'METHOD_NOT_ALLOWED',
      message: `Método no permitido. Permitidos: ${allowed.join(', ')}`,
    },
  });
}

export function createApp({ globalMiddlewares = [] } = {}) {
  return async function app(req, res) {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    req.pathname = url.pathname;
    req.search = url.search;
    req.query = Object.fromEntries(url.searchParams.entries());

    try {
      await runChain(globalMiddlewares, req, res);
      if (res.writableEnded) return;
    } catch (err) {
      try { errorHandler(err, req, res, () => {}); } catch { try { res.end(); } catch { /* ignore */ } }
      return;
    }

    const match = router.match(req.method, url.pathname);

    let handlers;
    if (match.type === 'not_found') {
      handlers = [notFoundHandler];
    } else if (match.type === 'method_not_allowed') {
      handlers = [(req, res) => methodNotAllowedHandler(req, res, match.allowed)];
    } else {
      req.params = match.params;
      handlers = match.handlers;
    }

    try {
      await runChain(handlers, req, res);
    } catch (err) {
      try {
        errorHandler(err, req, res, () => {});
      } catch {
        try { res.end(); } catch { /* ignore */ }
      }
    }
  };
}
