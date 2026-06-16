import { sendJson } from '../utils/http.js';
import {
  validateCreateRegistroPayload,
  validateListRegistrosQuery,
  validateIdParam,
} from '../validators/registro.validator.js';
import * as registroService from '../services/registro.service.js';

export async function create(req, res) {
  const payload = validateCreateRegistroPayload(req.body);
  const result = await registroService.createOrUpdateRegistro(payload);
  sendJson(res, 201, result);
}

export async function getById(req, res) {
  const id = validateIdParam(req.params.id);
  const result = await registroService.getRegistroById(id);
  sendJson(res, 200, result);
}

export async function list(req, res) {
  const filters = validateListRegistrosQuery(req.query);
  const result = await registroService.listRegistros(filters);
  sendJson(res, 200, result);
}
