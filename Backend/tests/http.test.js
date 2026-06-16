import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { requestLogger } from '../src/middlewares/requestLogger.js';
import { securityHeaders } from '../src/middlewares/securityHeaders.js';
import { cors } from '../src/middlewares/cors.js';
import { httpsRedirect } from '../src/middlewares/httpsRedirect.js';
import { rateLimitRead } from '../src/middlewares/rateLimit.js';

let server;
let baseUrl;
let appInstance;

const fetchApp = async (path, init = {}) => {
  const r = await fetch(baseUrl + path, init);
  const text = await r.text();
  return { status: r.status, headers: r.headers, body: text };
};

beforeAll(async () => {
  appInstance = createApp({
    globalMiddlewares: [requestLogger, securityHeaders, cors, httpsRedirect, rateLimitRead],
  });
  server = createServer((req, res) => appInstance(req, res));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('enrutamiento', () => {
  it('GET /no-existe → 404 con código NOT_FOUND', async () => {
    const r = await fetchApp('/no-existe');
    expect(r.status).toBe(404);
    expect(JSON.parse(r.body).error.code).toBe('NOT_FOUND');
  });

  it('POST /api/v1/health → 405 con cabecera Allow', async () => {
    const r = await fetchApp('/api/v1/health', { method: 'POST' });
    expect(r.status).toBe(405);
    expect(r.headers.get('allow')).toContain('GET');
  });

  it('GET /api/v1/health → 200 o 503 (según DB)', async () => {
    const r = await fetchApp('/api/v1/health');
    expect([200, 503]).toContain(r.status);
    const body = JSON.parse(r.body);
    expect(body).toHaveProperty('status');
    expect(body).toHaveProperty('uptime');
    expect(body).toHaveProperty('db.ok');
  });

  it('GET /api/v1/galpones → 200 con items[] o 5xx si DB caída', async () => {
    const r = await fetchApp('/api/v1/galpones');
    expect([200, 500, 503]).toContain(r.status);
    if (r.status === 200) {
      const body = JSON.parse(r.body);
      expect(body).toHaveProperty('items');
      expect(Array.isArray(body.items)).toBe(true);
    }
  });

  it('GET /api/v1/tamanos → 200 con items[] o 5xx si DB caída', async () => {
    const r = await fetchApp('/api/v1/tamanos');
    expect([200, 500, 503]).toContain(r.status);
    if (r.status === 200) {
      const body = JSON.parse(r.body);
      expect(body).toHaveProperty('items');
      expect(Array.isArray(body.items)).toBe(true);
    }
  });
});

describe('cabeceras de seguridad', () => {
  it('toda respuesta lleva los headers de seguridad', async () => {
    const r = await fetchApp('/api/v1/health');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('referrer-policy')).toBe('no-referrer');
    expect(r.headers.get('cross-origin-resource-policy')).toBe('same-site');
    expect(r.headers.get('content-security-policy')).toContain("default-src 'none'");
  });
});

describe('CORS', () => {
  it('OPTIONS preflight con Origin permitido → 204 + ACAO', async () => {
    const r = await fetchApp('/api/v1/registros', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8000' },
    });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe('http://localhost:8000');
    expect(r.headers.get('access-control-allow-methods')).toContain('POST');
    expect(r.headers.get('access-control-max-age')).toBe('86400');
  });

  it('OPTIONS preflight NO consume token de rate limit', async () => {
    const r1 = await fetchApp('/api/v1/registros', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8000' },
    });
    const r2 = await fetchApp('/api/v1/registros', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8000' },
    });
    expect(r1.headers.get('x-ratelimit-remaining')).toBeNull();
    expect(r2.headers.get('x-ratelimit-remaining')).toBeNull();
  });

  it('GET con Origin no permitido → no incluye ACAO', async () => {
    const r = await fetchApp('/api/v1/health', {
      headers: { Origin: 'http://attacker.example' },
    });
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('parsing y validación del body', () => {
  it('POST sin Content-Type → 415', async () => {
    const r = await fetchApp('/api/v1/registros', { method: 'POST' });
    expect(r.status).toBe(415);
    expect(JSON.parse(r.body).error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('POST con JSON inválido → 400 INVALID_JSON', async () => {
    const r = await fetchApp('/api/v1/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'esto no es json{',
    });
    expect(r.status).toBe(400);
    expect(JSON.parse(r.body).error.code).toBe('INVALID_JSON');
  });

  it('POST con payload gigante (> 1KB en test) → 413', async () => {
    const r = await fetchApp('/api/v1/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'x'.repeat(2048),
    });
    expect(r.status).toBe(413);
    expect(JSON.parse(r.body).error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('POST con payload que no es objeto → 400 INVALID_BODY', async () => {
    const r = await fetchApp('/api/v1/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '"solo un string"',
    });
    expect(r.status).toBe(400);
    expect(JSON.parse(r.body).error.code).toBe('INVALID_BODY');
  });

  it('POST con NUL byte en string → 400 NULL_BYTE', async () => {
    const r = await fetchApp('/api/v1/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"galpon":"prim\\u0000eras"}',
    });
    expect(r.status).toBe(400);
    expect(JSON.parse(r.body).error.code).toBe('NULL_BYTE');
  });

  it('POST con payload anidado > 10 niveles → 400 MAX_DEPTH_EXCEEDED', async () => {
    let deep = '1';
    for (let i = 0; i < 12; i++) deep = `{"a":${deep}}`;
    const r = await fetchApp('/api/v1/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: deep,
    });
    expect(r.status).toBe(400);
    expect(JSON.parse(r.body).error.code).toBe('MAX_DEPTH_EXCEEDED');
  });

  it('POST con payload inválido (galpón desconocido) → 400 VALIDATION_ERROR con detalle por campo', async () => {
    const r = await fetchApp('/api/v1/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ galpon: 'cuartas', fecha: '2026-06-14', hora: '08:30', detalles: [] }),
    });
    expect(r.status).toBe(400);
    const body = JSON.parse(r.body);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(body.error.details)).toBe(true);
  });

  it('GET /api/v1/registros/abc → 400 INVALID_ID', async () => {
    const r = await fetchApp('/api/v1/registros/abc');
    expect(r.status).toBe(400);
    expect(JSON.parse(r.body).error.code).toBe('INVALID_ID');
  });
});

describe('rate limiting', () => {
  it('11 POSTs en ráfaga desde la misma IP → el 11º recibe 429 con Retry-After', async () => {
    const ip = '10.99.0.42';
    const headers = { 'Content-Type': 'application/json', 'X-Forwarded-For': ip };

    for (let i = 1; i <= 10; i++) {
      const r = await fetchApp('/api/v1/registros', { method: 'POST', headers, body: '{}' });
      expect(r.status).not.toBe(429);
    }

    const r11 = await fetchApp('/api/v1/registros', { method: 'POST', headers, body: '{}' });
    expect(r11.status).toBe(429);
    expect(r11.headers.get('retry-after')).toBeTruthy();
    expect(JSON.parse(r11.body).error.code).toBe('RATE_LIMITED');
  });
});
