
import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

export const COLOMBIA_OFFSET_MS =
  5 * 60 * 60 * 1000;

export const DAY_MS =
  24 * 60 * 60 * 1000;

export const TASK_ALERT_SECONDS = 300;

export type ReportDays = 1 | 7 | 30;

export function parseDays(
  value?: string,
): ReportDays {
  if (value === undefined || value === '1') {
    return 1;
  }

  if (value === '7') return 7;
  if (value === '30') return 30;

  throw new BadRequestException(
    'El periodo debe ser de 1, 7 o 30 días',
  );
}

export function parseBranchId(
  value?: string,
): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(
      'La sede no es válida',
    );
  }

  const id = Number(value);

  if (
    !Number.isSafeInteger(id) ||
    id > 2147483647
  ) {
    throw new BadRequestException(
      'La sede no es válida',
    );
  }

  return id;
}

export function resolveBranchId(
  allowedIds: number[],
  requested?: number,
  preferred?: number | null,
): number {
  const id =
    requested ??
    (
      preferred !== null &&
      preferred !== undefined &&
      allowedIds.includes(preferred)
        ? preferred
        : allowedIds[0]
    );

  if (
    id === undefined ||
    !allowedIds.includes(id)
  ) {
    throw new ForbiddenException(
      'No tienes acceso a esta sede',
    );
  }

  return id;
}

// ===========================================
// PERIODOS EN HORARIO COLOMBIANO
// ===========================================

export function colombiaDate(
  date: Date,
): string {
  return new Date(
    date.getTime() - COLOMBIA_OFFSET_MS,
  )
    .toISOString()
    .slice(0, 10);
}

export function reportRange(
  days: ReportDays,
  now = new Date(),
) {
  const today = colombiaDate(now);

  const midnight = new Date(
    `${today}T00:00:00-05:00`,
  );

  const start = new Date(
    midnight.getTime() -
    (days - 1) * DAY_MS,
  );

  return {
    days,
    start,
    end: now,
    startDate: colombiaDate(start),
    endDate: today,
    timeZone: 'America/Bogota',
  };
}

// ===========================================
// TIEMPOS Y PORCENTAJES
// ===========================================

export function secondsBetween(
  from: Date,
  to: Date,
): number {
  return Math.max(
    0,
    Math.floor(
      (to.getTime() - from.getTime()) / 1000,
    ),
  );
}

export function average(
  total: number,
  count: number,
): number | null {
  return count > 0
    ? Math.round(total / count * 100) / 100
    : null;
}

export function percentage(
  count: number,
  total: number,
): number | null {
  return total > 0
    ? Math.round(count / total * 1000) / 10
    : null;
}

export function isProductionLate(
  queuedAt: Date,
  targetMinutes: number,
  now: Date,
): boolean {
  return (
    secondsBetween(queuedAt, now) >=
    targetMinutes * 60
  );
}
