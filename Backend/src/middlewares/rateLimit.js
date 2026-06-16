import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { getRequestIp, sendJson } from '../utils/http.js';
import { logger } from '../utils/logger.js';

class Bucket {
  constructor(capacity, windowMs) {
    this.capacity = capacity;
    this.windowMs = windowMs;
    this.refillPerMs = capacity / windowMs;
    this.tokens = capacity;
    this.lastRefill = Date.now();
  }

  consume(amount = 1) {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerMs);
    this.lastRefill = now;
    if (this.tokens >= amount) {
      this.tokens -= amount;
      return { ok: true, remaining: Math.floor(this.tokens) };
    }
    const needed = amount - this.tokens;
    const retryMs = Math.ceil(needed / this.refillPerMs);
    return { ok: false, retryMs, remaining: 0 };
  }
}

const buckets = new Map();

function getEntry(ip) {
  let entry = buckets.get(ip);
  if (!entry) {
    entry = {
      read: new Bucket(env.RATE_LIMIT.MAX, env.RATE_LIMIT.WINDOW_MS),
      write: new Bucket(env.RATE_LIMIT.WRITE_MAX, env.RATE_LIMIT.WRITE_WINDOW_MS),
      lastSeen: Date.now(),
    };
    buckets.set(ip, entry);
  }
  entry.lastSeen = Date.now();
  return entry;
}

const CLEANUP_INTERVAL_MS = 60_000;
const ENTRY_TTL_MS = 5 * 60_000;
setInterval(() => {
  const cutoff = Date.now() - ENTRY_TTL_MS;
  for (const [ip, entry] of buckets) {
    if (entry.lastSeen < cutoff) buckets.delete(ip);
  }
}, CLEANUP_INTERVAL_MS).unref();

function makeLimiter({ scope, skipMethods = new Set() }) {
  return (req, res, next) => {
    if (skipMethods.has(req.method)) return next();
    const ip = getRequestIp(req, { trustProxy: env.TRUST_PROXY });
    const entry = getEntry(ip);
    const bucket = scope === 'write' ? entry.write : entry.read;
    const result = bucket.consume();

    res.setHeader('X-RateLimit-Limit', String(bucket.capacity));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));

    if (!result.ok) {
      const retrySec = Math.max(1, Math.ceil(result.retryMs / 1000));
      res.setHeader('Retry-After', String(retrySec));
      logger.warn('rate_limit', { ip, scope, path: req.pathname, method: req.method, retrySec });
      sendJson(res, 429, {
        error: {
          code: 'RATE_LIMITED',
          message: `Demasiadas peticiones. Intenta de nuevo en ${retrySec} segundos.`,
        },
      });
      return;
    }
    next();
  };
}

export const rateLimitRead = makeLimiter({ scope: 'read', skipMethods: new Set(['OPTIONS']) });
export const rateLimitWrite = makeLimiter({ scope: 'write' });
