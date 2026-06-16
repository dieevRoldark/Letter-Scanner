import { sendJson } from '../utils/http.js';
import * as galponRepo from '../repositories/galpon.repository.js';
import * as tamanoRepo from '../repositories/tamano.repository.js';

export async function listGalpones(_req, res) {
  const items = await galponRepo.findAll();
  sendJson(res, 200, { items });
}

export async function listTamanos(_req, res) {
  const items = await tamanoRepo.findAll();
  sendJson(res, 200, { items });
}
