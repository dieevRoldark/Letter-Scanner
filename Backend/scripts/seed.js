import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runWithErrorHandling } from './_lib.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
runWithErrorHandling('seed', path.resolve(__dirname, '..', 'db', 'seed.sql'));
