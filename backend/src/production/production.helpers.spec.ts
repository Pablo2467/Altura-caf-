import { describe, expect, it } from 'vitest';

import { OrderStatus, ProductionStatus } from '@prisma/client';

import {
  aggregateProductionStatus,
  elapsedSeconds,
  productionIsLate,
} from './production.helpers.js';

const P = ProductionStatus.PENDING;
const W = ProductionStatus.PREPARING;
const R = ProductionStatus.READY;

describe('Kodelia Production - Pedidos', () => {
  it('mantiene pendiente un pedido nuevo', () => {
    expect(aggregateProductionStatus([P, P, P])).toBe(OrderStatus.PENDING);
  });

  it('marca el pedido en preparacion al iniciar una linea', () => {
    expect(aggregateProductionStatus([P, W, P])).toBe(OrderStatus.PREPARING);
  });

  it('no marca listo un pedido incompleto', () => {
    expect(aggregateProductionStatus([R, R, W])).toBe(OrderStatus.PREPARING);
  });

  it('conserva en preparacion un pedido con lineas pendientes', () => {
    expect(aggregateProductionStatus([R, P])).toBe(OrderStatus.PREPARING);
  });

  it('marca listo cuando todas las lineas terminaron', () => {
    expect(aggregateProductionStatus([R, R, R])).toBe(OrderStatus.READY);
  });

  it('rechaza pedidos vacios', () => {
    expect(() => aggregateProductionStatus([])).toThrow();
  });

  it('rechaza lineas sin estado de produccion', () => {
    expect(() => aggregateProductionStatus([R, null])).toThrow();
  });
});

describe('Kodelia Production - Tiempos', () => {
  const start = new Date('2026-12-02T10:00:00Z');

  it('calcula el tiempo transcurrido', () => {
    const end = new Date(start.getTime() + 90000);

    expect(elapsedSeconds(start, end)).toBe(90);
  });

  it('evita duraciones negativas', () => {
    const end = new Date(start.getTime() - 1000);

    expect(elapsedSeconds(start, end)).toBe(0);
  });

  it('no marca retraso antes del objetivo', () => {
    expect(
      productionIsLate(start, 10, new Date(start.getTime() + 599000)),
    ).toBe(false);
  });

  it('detecta el retraso al alcanzar el objetivo', () => {
    expect(
      productionIsLate(start, 10, new Date(start.getTime() + 600000)),
    ).toBe(true);
  });
});
