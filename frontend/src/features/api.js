const API_BASE = (typeof window !== 'undefined' && window.__API_BASE__) || '/api/v1';

async function request(path, init = {}) {
  let r;
  try {
    r = await fetch(API_BASE + path, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    const wrapped = new Error(
      'No se pudo conectar con el servidor. ¿Está corriendo el backend en :3000?',
    );
    wrapped.status = 0;
    wrapped.cause = err;
    throw wrapped;
  }

  const text = await r.text();
  let body = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = text; }
  }
  if (!r.ok) {
    const err = new Error(body?.error?.message || `HTTP ${r.status}`);
    err.status = r.status;
    err.code = body?.error?.code;
    err.details = body?.error?.details;
    err.body = body;
    throw err;
  }
  return body;
}

export const apiBase = API_BASE;

export function apiGet(path) {
  return request(path, { method: 'GET' });
}

export function apiPost(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function listRegistros({ galpon, from, to, page = 1, pageSize = 50 } = {}) {
  const params = new URLSearchParams();
  if (galpon) params.set('galpon', galpon);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));
  return apiGet('/registros?' + params.toString());
}

export function createRegistro(payload) {
  return apiPost('/registros', payload);
}

export function listGalpones() {
  return apiGet('/galpones');
}

export function listTamanos() {
  return apiGet('/tamanos');
}
