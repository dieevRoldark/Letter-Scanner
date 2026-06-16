import http from 'node:http';
import process from 'node:process';
import { env, safeEnv } from './config/env.js';
import { createApp } from './app.js';
import { closePool, ping } from './config/db.js';
import { logger, setLevel } from './utils/logger.js';
import { requestLogger } from './middlewares/requestLogger.js';
import { securityHeaders } from './middlewares/securityHeaders.js';
import { cors } from './middlewares/cors.js';
import { httpsRedirect } from './middlewares/httpsRedirect.js';
import { rateLimitRead } from './middlewares/rateLimit.js';

setLevel(env.LOG_LEVEL);

const app = createApp({
  globalMiddlewares: [requestLogger, securityHeaders, cors, httpsRedirect, rateLimitRead],
});

const server = http.createServer((req, res) => {
  app(req, res).catch((err) => {
    logger.error('Unhandled error in dispatcher', { err: err?.message, path: req?.url, method: req?.method });
    try {
      if (!res.headersSent && !res.writableEnded) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } }));
      } else {
        res.end();
      }
    } catch { /* ignore */ }
  });
});

server.headersTimeout = 15000;
server.requestTimeout = 30000;
server.keepAliveTimeout = 5000;
server.maxRequestsPerSocket = 100;
server.maxHeaderSize = 8192;

server.on('clientError', (err, socket) => {
  logger.warn('Client error (socket)', { err: err?.message, code: err?.code });
  if (socket.writable) {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  } else {
    socket.destroy();
  }
});

async function start() {
  try {
    await ping();
    logger.info('Ping a MySQL OK', { host: env.DB.HOST, port: env.DB.PORT, db: env.DB.NAME });
  } catch (err) {
    logger.warn('Ping inicial a MySQL falló (el server arrancará igual)', { err: err?.message });
  }

  await new Promise((resolve) => {
    server.listen(env.PORT, env.HOST, () => {
      logger.info('Servidor HTTP escuchando', {
        host: env.HOST,
        port: env.PORT,
        env: env.NODE_ENV,
        config: safeEnv(),
      });
      resolve();
    });
  });
}

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Señal ${signal} recibida, iniciando cierre ordenado…`);

  server.close((err) => {
    if (err) logger.error('Error cerrando HTTP server', { err: err.message });
    else logger.info('HTTP server cerrado.');
  });

  try {
    await closePool();
    logger.info('Pool MySQL cerrado.');
  } catch (err) {
    logger.error('Error cerrando pool MySQL', { err: err.message });
  }

  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => {
  logger.error('uncaughtException', { err: err.message, stack: err.stack });
  shutdown('uncaughtException');
});
process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection', { reason: String(reason) });
});

start();
