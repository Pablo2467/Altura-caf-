import { describe, expect, it } from 'vitest';

import {
  ServiceTaskStatus,
  ServiceTaskType,
} from '@prisma/client';

import { calculatePriority } from './rush.helpers.js';

describe('Kodelia Rush - prioridad', () => {
  const now = new Date(
    '2026-11-30T15:00:00Z',
  ).getTime();

  const minutesAgo = (minutes: number) =>
    new Date(now - minutes * 60000);

  it('calcula la prioridad de un pedido listo', () => {
    const result = calculatePriority(
      ServiceTaskType.DELIVER_ORDER,
      ServiceTaskStatus.OPEN,
      minutesAgo(3),
      now,
    );

    expect(result.ageMinutes).toBe(3);
    expect(result.priority).toBe(85);
    expect(result.urgent).toBe(false);
  });

  it('incrementa la prioridad con la espera', () => {
    const recent = calculatePriority(
      ServiceTaskType.ATTENTION,
      ServiceTaskStatus.OPEN,
      minutesAgo(1),
      now,
    );

    const older = calculatePriority(
      ServiceTaskType.ATTENTION,
      ServiceTaskStatus.OPEN,
      minutesAgo(4),
      now,
    );

    expect(older.priority).toBeGreaterThan(
      recent.priority,
    );
  });

  it('detecta una espera prolongada', () => {
    const result = calculatePriority(
      ServiceTaskType.DELIVER_ORDER,
      ServiceTaskStatus.OPEN,
      minutesAgo(5),
      now,
    );

    expect(result.urgent).toBe(true);
  });

  it('reduce cinco puntos al asignar una tarea', () => {
    const open = calculatePriority(
      ServiceTaskType.REQUEST_BILL,
      ServiceTaskStatus.OPEN,
      minutesAgo(2),
      now,
    );

    const claimed = calculatePriority(
      ServiceTaskType.REQUEST_BILL,
      ServiceTaskStatus.CLAIMED,
      minutesAgo(2),
      now,
    );

    expect(open.priority - claimed.priority).toBe(5);
  });

  it('evita tiempos negativos', () => {
    const result = calculatePriority(
      ServiceTaskType.CLEAN_TABLE,
      ServiceTaskStatus.OPEN,
      new Date(now + 60000),
      now,
    );

    expect(result.ageMinutes).toBe(0);
    expect(result.priority).toBe(25);
  });
});