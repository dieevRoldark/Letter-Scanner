import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as galponRepo from '../src/repositories/galpon.repository.js';
import * as tamanoRepo from '../src/repositories/tamano.repository.js';
import * as registroRepo from '../src/repositories/registro.repository.js';

vi.mock('../src/repositories/galpon.repository.js');
vi.mock('../src/repositories/tamano.repository.js');
vi.mock('../src/repositories/registro.repository.js');

const { findByCodigo: mockFindByCodigo } = galponRepo;
const { findByCodigos: mockFindByCodigos } = tamanoRepo;
const { findById: mockFindById, upsertWithDetails: mockUpsert, listByFilters: mockList, countByFilters: mockCount, findDetailsByRegistroId: mockFindDetails, findDetailsByRegistroIds: mockFindDetailsBatch } = registroRepo;

import * as service from '../src/services/registro.service.js';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createOrUpdateRegistro', () => {
  it('lanza GALPON_NOT_FOUND si el galpón no existe', async () => {
    mockFindByCodigo.mockResolvedValue(null);
    await expect(
      service.createOrUpdateRegistro({ galpon: 'inexistente', fecha: '2026-06-14', hora: '08:00', detalles: [] }),
    ).rejects.toMatchObject({ code: 'GALPON_NOT_FOUND' });
  });

  it('lanza TAMANO_NOT_FOUND si faltan tamaños', async () => {
    mockFindByCodigo.mockResolvedValue({ id: 1, codigo: 'primeras' });
    mockFindByCodigos.mockResolvedValue([{ id: 10, codigo: 'B' }]);
    await expect(
      service.createOrUpdateRegistro({
        galpon: 'primeras',
        fecha: '2026-06-14',
        hora: '08:00',
        detalles: [
          { tamano: 'B', cantidad: 1 },
          { tamano: 'A', cantidad: 2 },
          { tamano: 'AA', cantidad: 3 },
          { tamano: 'AAA', cantidad: 4 },
        ],
      }),
    ).rejects.toMatchObject({ code: 'TAMANO_NOT_FOUND' });
  });
});

describe('getRegistroById', () => {
  it('lanza REGISTRO_NOT_FOUND si no existe', async () => {
    mockFindById.mockResolvedValue(null);
    await expect(service.getRegistroById(999)).rejects.toMatchObject({ code: 'REGISTRO_NOT_FOUND' });
  });
});

describe('listRegistros', () => {
  it('lanza GALPON_NOT_FOUND si el galpón del filtro no existe', async () => {
    mockFindByCodigo.mockResolvedValue(null);
    await expect(
      service.listRegistros({ galpon: 'inexistente' }),
    ).rejects.toMatchObject({ code: 'GALPON_NOT_FOUND' });
  });
});
