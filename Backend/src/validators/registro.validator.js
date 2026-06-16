import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

const GALPONES = new Set(['primeras', 'segundas', 'terceras']);
const TAMANOS_SET = new Set(['B', 'A', 'AA', 'AAA']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ID_RE = /^\d{1,10}$/;
const MAX_CANTIDAD = 100000;

function isValidDate(yyyyMmDd) {
  if (!DATE_RE.test(yyyyMmDd)) return false;
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function isNotFuture(fecha) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [y, m, d] = fecha.split('-').map(Number);
  const input = new Date(Date.UTC(y, m - 1, d));
  return input.getTime() <= today.getTime();
}

function isWithinMaxDays(fecha) {
  if (env.MAX_DAYS_PAST === 0) return true;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [y, m, d] = fecha.split('-').map(Number);
  const input = new Date(Date.UTC(y, m - 1, d));
  const diffDays = (today.getTime() - input.getTime()) / 86400000;
  return diffDays <= env.MAX_DAYS_PAST;
}

function isInteger(n) {
  return typeof n === 'number' && Number.isInteger(n);
}

export function validateCreateRegistroPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_BODY', 'El cuerpo debe ser un objeto JSON');
  }

  const errors = [];

  if (!GALPONES.has(body.galpon)) {
    errors.push({ field: 'galpon', message: 'Debe ser uno de: primeras, segundas, terceras' });
  }

  if (typeof body.fecha !== 'string' || !isValidDate(body.fecha)) {
    errors.push({ field: 'fecha', message: 'Debe ser una fecha válida en formato YYYY-MM-DD' });
  } else if (!isNotFuture(body.fecha)) {
    errors.push({ field: 'fecha', message: 'La fecha no puede ser futura' });
  } else if (!isWithinMaxDays(body.fecha)) {
    errors.push({ field: 'fecha', message: `La fecha no puede ser más antigua que ${env.MAX_DAYS_PAST} días` });
  }

  if (typeof body.hora !== 'string' || !TIME_RE.test(body.hora)) {
    errors.push({ field: 'hora', message: 'Debe ser una hora válida en formato HH:MM (24h)' });
  }

  let rotos = 0;
  if (body.rotos !== undefined && body.rotos !== null) {
    if (!isInteger(body.rotos) || body.rotos < 0 || body.rotos > MAX_CANTIDAD) {
      errors.push({ field: 'rotos', message: `Debe ser un entero entre 0 y ${MAX_CANTIDAD}` });
    } else {
      rotos = body.rotos;
    }
  }

  if (!Array.isArray(body.detalles)) {
    errors.push({ field: 'detalles', message: 'Debe ser un array' });
  } else if (body.detalles.length !== 4) {
    errors.push({ field: 'detalles', message: 'Debe contener exactamente 4 elementos (B, A, AA, AAA)' });
  } else {
    const seen = new Set();
    let totalProducido = 0;
    body.detalles.forEach((d, i) => {
      const path = `detalles[${i}]`;
      if (!d || typeof d !== 'object' || Array.isArray(d)) {
        errors.push({ field: path, message: 'Debe ser un objeto' });
        return;
      }
      if (!TAMANOS_SET.has(d.tamano)) {
        errors.push({ field: `${path}.tamano`, message: 'Debe ser uno de: B, A, AA, AAA' });
      } else {
        if (seen.has(d.tamano)) {
          errors.push({ field: `${path}.tamano`, message: `Tamaño duplicado: ${d.tamano}` });
        }
        seen.add(d.tamano);
      }
      if (!isInteger(d.cantidad) || d.cantidad < 0 || d.cantidad > MAX_CANTIDAD) {
        errors.push({ field: `${path}.cantidad`, message: `Debe ser un entero entre 0 y ${MAX_CANTIDAD}` });
      } else {
        totalProducido += d.cantidad;
      }
    });

    if (rotos > totalProducido && errors.filter((e) => e.field === 'rotos').length === 0) {
      errors.push({
        field: 'rotos',
        message: `Los huevos rotos (${rotos}) no pueden exceder el total producido (${totalProducido})`,
      });
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Uno o más campos son inválidos', errors);
  }

  return {
    galpon: body.galpon,
    fecha: body.fecha,
    hora: body.hora,
    rotos,
    detalles: body.detalles,
  };
}

export function validateListRegistrosQuery(query) {
  const filters = {};
  if (query.galpon !== undefined) {
    if (!GALPONES.has(query.galpon)) {
      throw new AppError(400, 'INVALID_QUERY', 'galpon debe ser uno de: primeras, segundas, terceras');
    }
    filters.galpon = query.galpon;
  }
  if (query.from !== undefined) {
    if (typeof query.from !== 'string' || !isValidDate(query.from)) {
      throw new AppError(400, 'INVALID_QUERY', 'from debe ser YYYY-MM-DD');
    }
    filters.from = query.from;
  }
  if (query.to !== undefined) {
    if (typeof query.to !== 'string' || !isValidDate(query.to)) {
      throw new AppError(400, 'INVALID_QUERY', 'to debe ser YYYY-MM-DD');
    }
    filters.to = query.to;
  }
  if (query.page !== undefined) {
    const p = Number.parseInt(query.page, 10);
    if (!Number.isInteger(p) || p < 1 || p > 100000) {
      throw new AppError(400, 'INVALID_QUERY', 'page debe ser un entero entre 1 y 100000');
    }
    filters.page = p;
  }
  if (query.pageSize !== undefined) {
    const ps = Number.parseInt(query.pageSize, 10);
    if (!Number.isInteger(ps) || ps < 1 || ps > 100) {
      throw new AppError(400, 'INVALID_QUERY', 'pageSize debe ser un entero entre 1 y 100');
    }
    filters.pageSize = ps;
  }
  return filters;
}

export function validateIdParam(id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    throw new AppError(400, 'INVALID_ID', 'El id debe ser un entero positivo');
  }
  return Number.parseInt(id, 10);
}
