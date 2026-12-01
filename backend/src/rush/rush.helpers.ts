import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import {
  ServiceTaskStatus,
  ServiceTaskType,
} from '@prisma/client';

import type { Prisma } from '@prisma/client';

import type { StaffUser } from '../orders/orders.service.js';

type Tx = Prisma.TransactionClient;

export function branchOf(user: StaffUser): number {
  if (!user.branchId) {
    throw new BadRequestException(
      'El usuario no tiene sede asignada',
    );
  }

  return user.branchId;
}


export async function lockTable(
  tx: Tx,
  tableId: number,
  branchId: number,
) {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT "id"
    FROM "CafeTable"
    WHERE "id" = ${tableId}
      AND "branchId" = ${branchId}
    FOR UPDATE
  `;

  if (rows.length === 0) {
    throw new NotFoundException('Mesa no encontrada');
  }

  return tx.cafeTable.findUniqueOrThrow({
    where: { id: tableId },
  });
}

export async function lockOrder(
  tx: Tx,
  orderId: number,
  branchId: number,
) {
  const ref = await tx.order.findFirst({
    where: {
      id: orderId,
      branchId,
    },
    select: {
      tableId: true,
    },
  });

  if (!ref) {
    throw new NotFoundException('Pedido no encontrado');
  }

  await lockTable(tx, ref.tableId, branchId);

  return tx.order.findUniqueOrThrow({
    where: { id: orderId },
  });
}

export function taskKey(
  orderId: number,
  type: ServiceTaskType,
) {
  return `${orderId}:${type}`;
}

export function ensureTask(
  tx: Tx,
  orderId: number,
  type: ServiceTaskType,
  createdById?: number,
) {
  const activeKey = taskKey(orderId, type);

  return tx.serviceTask.upsert({
    where: { activeKey },

    update: {},

    create: {
      orderId,
      type,
      activeKey,
      createdById,
      status: ServiceTaskStatus.OPEN,
    },
  });
}

export async function assertTaskOwner(
  tx: Tx,
  orderId: number,
  type: ServiceTaskType,
  userId: number,
) {
  const task = await tx.serviceTask.findUnique({
    where: {
      activeKey: taskKey(orderId, type),
    },
  });

  if (
    task?.status === ServiceTaskStatus.CLAIMED &&
    task.assignedToId !== userId
  ) {
    throw new ConflictException(
      'Esta tarea está asignada a otro empleado',
    );
  }

  return task;
}

export function finishTask(
  tx: Tx,
  orderId: number,
  type: ServiceTaskType,
  userId: number,
  status:
    | typeof ServiceTaskStatus.DONE
    | typeof ServiceTaskStatus.CANCELLED
      = ServiceTaskStatus.DONE,
) {
  return tx.serviceTask.updateMany({
    where: {
      activeKey: taskKey(orderId, type),
    },

    data: {
      status,
      activeKey: null,
      finishedAt: new Date(),
      finishedById: userId,
    },
  });
}

const BASE_PRIORITY: Record<ServiceTaskType, number> = {
  ATTENTION: 40,
  DELIVER_ORDER: 50,
  REQUEST_BILL: 60,
  CLEAN_TABLE: 20,
};

export function calculatePriority(
  type: ServiceTaskType,
  status: ServiceTaskStatus,
  createdAt: Date,
  now = Date.now(),
) {
  const ageMinutes = Math.max(
    0,
    Math.floor(
      (now - createdAt.getTime()) / 60000,
    ),
  );

  const priority =
    BASE_PRIORITY[type] +
    ageMinutes * 10 +
    (status === ServiceTaskStatus.OPEN ? 5 : 0);

  return {
    ageMinutes,
    priority,
    urgent: ageMinutes >= 5,
  };
}