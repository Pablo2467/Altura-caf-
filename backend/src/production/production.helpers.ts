
import { ConflictException } from '@nestjs/common';

import {
  OrderStatus,
  ProductionStatus,
} from '@prisma/client';

import type { Prisma } from '@prisma/client';

export const GENERAL_STATION_CODE = 'GENERAL';

interface NewOrderItem {
  productId: number;
  quantity: number;
  unitPrice: number;
  notes?: string | null;
}

// ==========================================
// DISTRIBUCION AUTOMATICA
// ==========================================

export async function prepareProductionItems(
  tx: Prisma.TransactionClient,
  branchId: number,
  managed: boolean,
  items: NewOrderItem[],
): Promise<Prisma.OrderItemCreateWithoutOrderInput[] extends never
  ? never
  : (NewOrderItem & {
      stationId?: number;
      productionStatus?: ProductionStatus;
      queuedAt?: Date;
      targetMinutes?: number;
    })[]> {
  if (!managed) {
    return items;
  }

  const general = await tx.productionStation.findUnique({
    where: {
      branchId_code: {
        branchId,
        code: GENERAL_STATION_CODE,
      },
    },
  });

  if (!general) {
    throw new ConflictException(
      'No existe una estación general configurada',
    );
  }

  const routes = await tx.productionRoute.findMany({
    where: {
      branchId,
      productId: {
        in: items.map((item) => item.productId),
      },
    },
    include: {
      station: true,
    },
  });

  const stationByProduct = new Map(
    routes.map((route) => [
      route.productId,
      route.station,
    ]),
  );

  const queuedAt = new Date();

  return items.map((item) => {
    const station =
      stationByProduct.get(item.productId) ??
      general;

    return {
      ...item,
      stationId: station.id,
      productionStatus: ProductionStatus.PENDING,
      queuedAt,
      targetMinutes: station.targetMinutes,
    };
  });
}

// ==========================================
// CONSOLIDACION DEL PEDIDO
// ==========================================

export function aggregateProductionStatus(
  statuses: (ProductionStatus | null)[],
): OrderStatus {
  if (
    statuses.length === 0 ||
    statuses.some((status) => status === null)
  ) {
    throw new ConflictException(
      'El pedido contiene líneas de producción inconsistentes',
    );
  }

  if (
    statuses.every(
      (status) => status === ProductionStatus.READY,
    )
  ) {
    return OrderStatus.READY;
  }

  if (
    statuses.some(
      (status) =>
        status === ProductionStatus.PREPARING ||
        status === ProductionStatus.READY,
    )
  ) {
    return OrderStatus.PREPARING;
  }

  return OrderStatus.PENDING;
}

// ==========================================
// METRICAS DE PRODUCCION
// ==========================================

export function elapsedSeconds(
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

export function productionIsLate(
  queuedAt: Date,
  targetMinutes: number,
  now = new Date(),
): boolean {
  return elapsedSeconds(queuedAt, now) >=
    targetMinutes * 60;
}
