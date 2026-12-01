import { ConflictException, Injectable } from '@nestjs/common';
import { OrderStatus, ServiceTaskType } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import type { StaffUser } from '../orders/orders.service.js';

import {
  branchOf,
  lockOrder,
  ensureTask,
} from '../rush/rush.helpers.js';

const QUEUE = [
  OrderStatus.PENDING,
  OrderStatus.PREPARING,
  OrderStatus.READY,
];

@Injectable()
export class BaristaService {
  constructor(private readonly prisma: PrismaService) {}

  list(user: StaffUser) {
    return this.prisma.order.findMany({
      where: {
        branchId: branchOf(user),
        status: { in: QUEUE },
      },
      orderBy: { updatedAt: 'asc' },
      select: {
        id: true,
        status: true,
        notes: true,
        createdAt: true,
        updatedAt: true,

        table: {
          select: { number: true },
        },

        waiter: {
          select: { name: true },
        },

        items: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            quantity: true,
            notes: true,
            product: {
              select: {
                nameEs: true,
                nameEn: true,
              },
            },
          },
        },
      },
    });
  }

  start(orderId: number, user: StaffUser) {
    return this.move(
      orderId,
      user,
      OrderStatus.PENDING,
      OrderStatus.PREPARING,
    );
  }

  markReady(orderId: number, user: StaffUser) {
    return this.move(
      orderId,
      user,
      OrderStatus.PREPARING,
      OrderStatus.READY,
    );
  }

  private async move(
    orderId: number,
    user: StaffUser,
    from: OrderStatus,
    to: OrderStatus,
  ) {
    const branchId = branchOf(user);

    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId, branchId);

      if (order.status !== from) {
        throw new ConflictException(
          `El pedido está en estado ${order.status}; no se puede pasar a ${to}`,
        );
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: to },
        select: {
          id: true,
          status: true,
          updatedAt: true,
        },
      });

      if (to === OrderStatus.READY) {
        await ensureTask(
          tx,
          orderId,
          ServiceTaskType.DELIVER_ORDER,
          user.id,
        );
      }

      return updated;
    });
  }
}