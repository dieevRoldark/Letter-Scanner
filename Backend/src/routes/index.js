import { createRouter } from '../router/router.js';
import { bodyParser } from '../middlewares/bodyParser.js';
import { sanitize } from '../middlewares/sanitize.js';
import { rateLimitWrite } from '../middlewares/rateLimit.js';
import { health } from '../controllers/health.controller.js';
import { listGalpones, listTamanos } from '../controllers/catalogo.controller.js';
import * as registro from '../controllers/registro.controller.js';

export const router = createRouter();

router.get('/api/v1/health', health);
router.get('/api/v1/galpones', listGalpones);
router.get('/api/v1/tamanos', listTamanos);

router.get('/api/v1/registros', registro.list);
router.get('/api/v1/registros/:id', registro.getById);
router.post('/api/v1/registros', rateLimitWrite, bodyParser, sanitize, registro.create);
