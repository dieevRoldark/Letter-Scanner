import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  env: { NODE_ENV: 'production' },
}));

import { httpsRedirect } from '../src/middlewares/httpsRedirect.js';

describe('httpsRedirect', () => {
  it('redirige 301 a HTTPS cuando no hay X-Forwarded-Proto', () => {
    const req = {
      method: 'GET',
      url: '/api/v1/health',
      headers: { host: 'example.com' },
      socket: { encrypted: false },
    };
    const res = {
      statusCode: 0,
      _headers: {},
      setHeader(k, v) { this._headers[k] = v; },
      end: vi.fn(),
    };
    const next = vi.fn();

    httpsRedirect(req, res, next);

    expect(res.statusCode).toBe(301);
    expect(res._headers['Location']).toBe('https://example.com/api/v1/health');
    expect(res.end).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('pasa al siguiente handler cuando X-Forwarded-Proto es https', () => {
    const req = {
      method: 'GET',
      url: '/api/v1/health',
      headers: { host: 'example.com', 'x-forwarded-proto': 'https' },
      socket: { encrypted: false },
    };
    const res = {
      statusCode: 0,
      _headers: {},
      setHeader: vi.fn(),
      end: vi.fn(),
    };
    const next = vi.fn();

    httpsRedirect(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.end).not.toHaveBeenCalled();
  });
});
