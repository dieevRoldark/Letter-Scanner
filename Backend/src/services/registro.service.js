import * as galponRepo from '../repositories/galpon.repository.js';
import * as tamanoRepo from '../repositories/tamano.repository.js';
import * as registroRepo from '../repositories/registro.repository.js';
import { AppError } from '../utils/AppError.js';

export async function createOrUpdateRegistro(payload) {
  const galpon = await galponRepo.findByCodigo(payload.galpon);
  if (!galpon) {
    throw new AppError(400, 'GALPON_NOT_FOUND', `Galpón '${payload.galpon}' no existe`);
  }

  const tamanoCodes = payload.detalles.map((d) => d.tamano);
  const tamanos = await tamanoRepo.findByCodigos(tamanoCodes);
  if (tamanos.length !== tamanoCodes.length) {
    const found = new Set(tamanos.map((t) => t.codigo));
    const missing = tamanoCodes.filter((c) => !found.has(c));
    throw new AppError(400, 'TAMANO_NOT_FOUND', `Tamaños no encontrados: ${missing.join(', ')}`);
  }
  const tamanoMap = new Map(tamanos.map((t) => [t.codigo, t.id]));

  const detalles = payload.detalles.map((d) => ({
    tamanoId: tamanoMap.get(d.tamano),
    cantidad: d.cantidad,
  }));

  const registroId = await registroRepo.upsertWithDetails({
    galponId: galpon.id,
    fecha: payload.fecha,
    hora: payload.hora,
    cantidadRotos: payload.rotos,
    detalles,
  });

  return await getRegistroById(registroId);
}

export async function getRegistroById(id) {
  const registro = await registroRepo.findById(id);
  if (!registro) {
    throw new AppError(404, 'REGISTRO_NOT_FOUND', `Registro ${id} no existe`);
  }
  const detalles = await registroRepo.findDetailsByRegistroId(id);
  return buildRegistroDto(registro, detalles);
}

export async function listRegistros(filters) {
  let galponId = null;
  if (filters.galpon) {
    const galpon = await galponRepo.findByCodigo(filters.galpon);
    if (!galpon) {
      throw new AppError(400, 'GALPON_NOT_FOUND', `Galpón '${filters.galpon}' no existe`);
    }
    galponId = galpon.id;
  }

  const { page = 1, pageSize = 20, from, to } = filters;
  const [items, total] = await Promise.all([
    registroRepo.listByFilters({ galponId, from, to, page, pageSize }),
    registroRepo.countByFilters({ galponId, from, to }),
  ]);

  const detalleRows = await registroRepo.findDetailsByRegistroIds(items.map((r) => r.id));
  const detallesByRegistroId = new Map();
  for (const row of detalleRows) {
    const list = detallesByRegistroId.get(row.registro_id) || [];
    list.push(row);
    detallesByRegistroId.set(row.registro_id, list);
  }

  const itemsWithDetails = items.map((r) =>
    buildRegistroDto(r, detallesByRegistroId.get(r.id) || []),
  );

  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    items: itemsWithDetails,
  };
}

function buildRegistroDto(registro, detalles) {
  const totalProducido = detalles.reduce((s, d) => s + Number(d.cantidad), 0);
  const totalRotos = Number(registro.cantidad_rotos);
  return {
    id: registro.id,
    galpon: registro.galpon,
    fecha: registro.fecha instanceof Date ? registro.fecha.toISOString().slice(0, 10) : String(registro.fecha).slice(0, 10),
    hora: registro.hora instanceof Date
      ? `${String(registro.hora.getUTCHours()).padStart(2, '0')}:${String(registro.hora.getUTCMinutes()).padStart(2, '0')}`
      : String(registro.hora).slice(0, 5),
    totales: {
      producido: totalProducido,
      rotos: totalRotos,
      neto: totalProducido - totalRotos,
    },
    detalles: detalles.map((d) => ({
      tamano: d.tamano,
      cantidad: Number(d.cantidad),
    })),
    created_at: registro.created_at instanceof Date ? registro.created_at.toISOString() : registro.created_at,
    updated_at: registro.updated_at instanceof Date ? registro.updated_at.toISOString() : registro.updated_at,
  };
}
