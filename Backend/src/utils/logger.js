import process from 'node:process';
import { env } from '../config/env.js';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
let currentLevel = LEVELS[env.LOG_LEVEL] ?? LEVELS.info;

export function setLevel(level) {
  if (LEVELS[level] !== undefined) currentLevel = LEVELS[level];
}

function emit(stream, level, msg, meta) {
  if (LEVELS[level] > currentLevel) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg,
    ...(meta && Object.keys(meta).length ? { meta } : {}),
  };
  stream.write(JSON.stringify(entry) + '\n');
}

export const logger = {
  error: (msg, meta) => emit(process.stderr, 'error', msg, meta),
  warn: (msg, meta) => emit(process.stderr, 'warn', msg, meta),
  info: (msg, meta) => emit(process.stdout, 'info', msg, meta),
  debug: (msg, meta) => emit(process.stdout, 'debug', msg, meta),
};
