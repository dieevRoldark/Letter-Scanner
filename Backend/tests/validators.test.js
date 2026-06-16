import { describe, it, expect } from 'vitest';
import {
  validateCreateRegistroPayload,
  validateListRegistrosQuery,
  validateIdParam,
} from '../src/validators/registro.validator.js';

const validPayload = {
  galpon: 'primeras',
  fecha: '2026-06-14',
  hora: '08:30',
  rotos: 7,
  detalles: [
    { tamano: 'B', cantidad: 10 },
    { tamano: 'A', cantidad: 20 },
    { tamano: 'AA', cantidad: 30 },
    { tamano: 'AAA', cantidad: 40 },
  ],
};

const expectValid = (input) => {
  expect(() => validateCreateRegistroPayload(input)).not.toThrow();
};

const expectInvalid = (input, code, field) => {
  try {
    validateCreateRegistroPayload(input);
    throw new Error('expected to throw');
  } catch (e) {
    expect(e.code).toBe(code);
    if (field) {
      const fields = (e.details || []).map((d) => d.field);
      expect(fields).toContain(field);
    }
  }
};

describe('validateCreateRegistroPayload', () => {
  it('acepta un payload válido', () => {
    expectValid(validPayload);
  });

  it('acepta payload sin rotos (asume 0)', () => {
    const { rotos, ...rest } = validPayload;
    expectValid(rest);
  });

  it('rechaza rotos > total producido', () => {
    expectInvalid({ ...validPayload, rotos: 9999 }, 'VALIDATION_ERROR', 'rotos');
  });

  it('rechaza fecha futura', () => {
    expectInvalid({ ...validPayload, fecha: '2099-01-01' }, 'VALIDATION_ERROR', 'fecha');
  });

  it('rechaza fecha malformada', () => {
    expectInvalid({ ...validPayload, fecha: '14-06-2026' }, 'VALIDATION_ERROR', 'fecha');
  });

  it('rechaza fecha inválida (2026-02-30 no existe)', () => {
    expectInvalid({ ...validPayload, fecha: '2026-02-30' }, 'VALIDATION_ERROR', 'fecha');
  });

  it('rechaza tamaño duplicado', () => {
    expectInvalid({
      ...validPayload,
      detalles: [
        { tamano: 'B', cantidad: 1 },
        { tamano: 'B', cantidad: 2 },
        { tamano: 'AA', cantidad: 3 },
        { tamano: 'AAA', cantidad: 4 },
      ],
    }, 'VALIDATION_ERROR', 'detalles[1].tamano');
  });

  it('rechaza 3 detalles (deben ser 4)', () => {
    expectInvalid({
      ...validPayload,
      detalles: [
        { tamano: 'B', cantidad: 1 },
        { tamano: 'A', cantidad: 2 },
        { tamano: 'AA', cantidad: 3 },
      ],
    }, 'VALIDATION_ERROR', 'detalles');
  });

  it('rechaza 5 detalles', () => {
    expectInvalid({
      ...validPayload,
      detalles: [
        { tamano: 'B', cantidad: 1 },
        { tamano: 'A', cantidad: 2 },
        { tamano: 'AA', cantidad: 3 },
        { tamano: 'AAA', cantidad: 4 },
        { tamano: 'AAA', cantidad: 5 },
      ],
    }, 'VALIDATION_ERROR', 'detalles');
  });

  it('rechaza cantidad negativa', () => {
    expectInvalid({
      ...validPayload,
      detalles: validPayload.detalles.map((d, i) => i === 0 ? { ...d, cantidad: -1 } : d),
    }, 'VALIDATION_ERROR', 'detalles[0].cantidad');
  });

  it('rechaza cantidad > 100000', () => {
    expectInvalid({
      ...validPayload,
      detalles: validPayload.detalles.map((d, i) => i === 0 ? { ...d, cantidad: 100001 } : d),
    }, 'VALIDATION_ERROR', 'detalles[0].cantidad');
  });

  it('rechaza galpón inválido', () => {
    expectInvalid({ ...validPayload, galpon: 'cuartas' }, 'VALIDATION_ERROR', 'galpon');
  });

  it('rechaza hora inválida (25:99)', () => {
    expectInvalid({ ...validPayload, hora: '25:99' }, 'VALIDATION_ERROR', 'hora');
  });

  it('rechaza body que no es objeto', () => {
    expectInvalid(null, 'INVALID_BODY');
    expectInvalid('string', 'INVALID_BODY');
    expectInvalid([1, 2, 3], 'INVALID_BODY');
  });

  it('rechaza rotos negativo', () => {
    expectInvalid({ ...validPayload, rotos: -1 }, 'VALIDATION_ERROR', 'rotos');
  });

  it('rechaza rotos no entero (3.5)', () => {
    expectInvalid({ ...validPayload, rotos: 3.5 }, 'VALIDATION_ERROR', 'rotos');
  });

  it('rechaza tamaño inválido (X)', () => {
    expectInvalid({
      ...validPayload,
      detalles: [
        { tamano: 'X', cantidad: 1 },
        { tamano: 'A', cantidad: 2 },
        { tamano: 'AA', cantidad: 3 },
        { tamano: 'AAA', cantidad: 4 },
      ],
    }, 'VALIDATION_ERROR', 'detalles[0].tamano');
  });

  it('acumula múltiples errores', () => {
    try {
      validateCreateRegistroPayload({ galpon: 'x', fecha: 'mal', hora: 'x', detalles: [] });
      throw new Error('expected to throw');
    } catch (e) {
      expect(e.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(e.details)).toBe(true);
      expect(e.details.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('validateListRegistrosQuery', () => {
  it('acepta query vacía', () => {
    expect(validateListRegistrosQuery({})).toEqual({});
  });

  it('acepta galpón válido', () => {
    expect(validateListRegistrosQuery({ galpon: 'primeras' })).toEqual({ galpon: 'primeras' });
  });

  it('rechaza galpón inválido', () => {
    expect(() => validateListRegistrosQuery({ galpon: 'cuartas' })).toThrow();
  });

  it('acepta from y to válidos', () => {
    const result = validateListRegistrosQuery({ from: '2026-01-01', to: '2026-12-31' });
    expect(result.from).toBe('2026-01-01');
    expect(result.to).toBe('2026-12-31');
  });

  it('rechaza from malformado', () => {
    expect(() => validateListRegistrosQuery({ from: 'ayer' })).toThrow();
  });

  it('acepta paginación válida', () => {
    expect(validateListRegistrosQuery({ page: '2', pageSize: '50' })).toEqual({ page: 2, pageSize: 50 });
  });

  it('rechaza pageSize > 100', () => {
    expect(() => validateListRegistrosQuery({ pageSize: '200' })).toThrow();
  });
});

describe('validateIdParam', () => {
  it('acepta id numérico', () => {
    expect(validateIdParam('42')).toBe(42);
  });

  it('rechaza id no numérico', () => {
    expect(() => validateIdParam('abc')).toThrow();
  });

  it('rechaza id con caracteres extra', () => {
    expect(() => validateIdParam('1; DROP TABLE registros')).toThrow();
  });

  it('rechaza id demasiado grande', () => {
    expect(() => validateIdParam('999999999999999')).toThrow();
  });
});
