import { describe, expect, it } from 'vitest';

import {
  average,
  colombiaDate,
  isProductionLate,
  parseBranchId,
  parseDays,
  percentage,
  reportRange,
  resolveBranchId,
  secondsBetween,
} from './operations.helpers.js';

describe('Kodelia Operations - Periodos', () => {
  it('usa el dia colombiano antes de medianoche', () => {
    const now = new Date('2026-12-03T04:59:00Z');

    expect(colombiaDate(now)).toBe('2026-12-02');
  });

  it('cambia de dia a las 05:00 UTC', () => {
    const now = new Date('2026-12-03T05:00:00Z');

    expect(colombiaDate(now)).toBe('2026-12-03');
  });

  it('calcula el inicio del dia colombiano', () => {
    const range = reportRange(1, new Date('2026-12-02T20:00:00Z'));

    expect(range.start.toISOString()).toBe('2026-12-02T05:00:00.000Z');
  });

  it('incluye siete dias calendario', () => {
    const range = reportRange(7, new Date('2026-12-02T20:00:00Z'));

    expect(range.startDate).toBe('2026-11-26');

    expect(range.endDate).toBe('2026-12-02');
  });

  it('acepta periodos autorizados', () => {
    expect(parseDays()).toBe(1);
    expect(parseDays('7')).toBe(7);
    expect(parseDays('30')).toBe(30);
  });

  it('rechaza periodos no autorizados', () => {
    expect(() => parseDays('365')).toThrow();
  });
});

describe('Kodelia Operations - Permisos', () => {
  it('acepta una sede valida', () => {
    expect(parseBranchId('2')).toBe(2);
  });

  it('rechaza identificadores invalidos', () => {
    expect(() => parseBranchId('-1')).toThrow();

    expect(() => parseBranchId('1.5')).toThrow();

    expect(() => parseBranchId('abc')).toThrow();
  });

  it('acepta una sede autorizada', () => {
    expect(resolveBranchId([1, 2, 3], 2)).toBe(2);
  });

  it('impide acceso a una sede ajena', () => {
    expect(() => resolveBranchId([1], 2)).toThrow();
  });

  it('prioriza la sede asignada', () => {
    expect(resolveBranchId([1, 2, 3], undefined, 2)).toBe(2);
  });

  it('rechaza usuarios sin sedes', () => {
    expect(() => resolveBranchId([])).toThrow();
  });
});

describe('Kodelia Operations - Indicadores', () => {
  it('calcula promedios correctamente', () => {
    expect(average(100, 3)).toBe(33.33);
  });

  it('no inventa promedios sin muestras', () => {
    expect(average(0, 0)).toBeNull();
  });

  it('calcula porcentajes', () => {
    expect(percentage(3, 4)).toBe(75);
  });

  it('no inventa porcentajes sin muestras', () => {
    expect(percentage(0, 0)).toBeNull();
  });

  it('distingue ausencia de datos de cero', () => {
    expect(percentage(0, 5)).toBe(0);
  });

  it('evita duraciones negativas', () => {
    expect(
      secondsBetween(
        new Date('2026-12-02T12:00:00Z'),
        new Date('2026-12-02T11:59:00Z'),
      ),
    ).toBe(0);
  });

  it('detecta retrasos de produccion', () => {
    const queued = new Date('2026-12-02T12:00:00Z');

    const now = new Date('2026-12-02T12:05:00Z');

    expect(isProductionLate(queued, 5, now)).toBe(true);
  });

  it('no marca retraso antes del objetivo', () => {
    const queued = new Date('2026-12-02T12:00:00Z');

    const now = new Date('2026-12-02T12:04:59Z');

    expect(isProductionLate(queued, 5, now)).toBe(false);
  });
});
