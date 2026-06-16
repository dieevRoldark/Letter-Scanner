import { escapeRegex } from '../utils/http.js';

export class Router {
  constructor() {
    this._routes = [];
  }

  add(method, path, ...handlers) {
    if (handlers.length === 0) {
      throw new Error(`[router] Ruta ${method} ${path} requiere al menos un handler.`);
    }
    const { regex, paramNames } = pathToRegex(path);
    this._routes.push({
      method: method.toUpperCase(),
      path,
      regex,
      paramNames,
      handlers,
    });
  }

  get(path, ...handlers)    { return this.add('GET',    path, ...handlers); }
  post(path, ...handlers)   { return this.add('POST',   path, ...handlers); }
  put(path, ...handlers)    { return this.add('PUT',    path, ...handlers); }
  patch(path, ...handlers)  { return this.add('PATCH',  path, ...handlers); }
  delete(path, ...handlers) { return this.add('DELETE', path, ...handlers); }
  options(path, ...handlers){ return this.add('OPTIONS',path, ...handlers); }

  match(method, pathname) {
    const m = method.toUpperCase();
    const pathMatches = this._routes.filter((r) => r.regex.test(pathname));

    if (pathMatches.length === 0) return { type: 'not_found' };

    const exact = pathMatches.find((r) => r.method === m);
    if (exact) {
      const match = pathname.match(exact.regex);
      const params = {};
      exact.paramNames.forEach((n, i) => { params[n] = match[i + 1]; });
      return { type: 'match', handlers: exact.handlers, params };
    }

    const allowed = [...new Set(pathMatches.map((r) => r.method))].sort();
    return { type: 'method_not_allowed', allowed };
  }
}

function pathToRegex(path) {
  const paramNames = [];
  const escaped = escapeRegex(path);
  const pattern = escaped.replace(/:([a-zA-Z_][a-zA-Z0-9_]*)/g, (_, name) => {
    paramNames.push(name);
    return '([^/]+)';
  });
  return { regex: new RegExp(`^${pattern}$`), paramNames };
}

export function createRouter() {
  return new Router();
}

export function runChain(handlers, req, res) {
  return new Promise((resolve, reject) => {
    let i = 0;
    let settled = false;

    function settle(err) {
      if (settled) return;
      settled = true;
      if (err) reject(err); else resolve();
    }

    function step() {
      if (settled) return;
      if (i >= handlers.length) return settle();
      const fn = handlers[i++];
      let nextCalled = false;

      const next = (err) => {
        if (nextCalled) return;
        nextCalled = true;
        if (err) return settle(err);
        step();
      };

      try {
        const ret = fn(req, res, next);
        if (ret && typeof ret.catch === 'function') {
          ret.catch((err) => {
            if (!nextCalled) { nextCalled = true; settle(err); }
          });
        } else if (!nextCalled && res.writableEnded) {
          nextCalled = true;
          settle();
        }
      } catch (err) {
        if (!nextCalled) { nextCalled = true; settle(err); }
      }
    }

    step();
  });
}
