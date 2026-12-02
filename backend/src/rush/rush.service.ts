import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  OrderStatus,
  Role,
  ServiceTaskStatus,
  ServiceTaskType,
  TableStatus,
} from '@prisma/client';

import type { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

import type { StaffUser } from '../orders/orders.service.js';

import { RequestTaskDto } from './dto/request-task.dto.js';

import {
  branchOf,
  lockTable,
  ensureTask,
  finishTask,
  calculatePriority,
} from './rush.helpers.js';

@Injectable()
export class RushService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /* Consultar tareas activas de la sede */

  async list(user: StaffUser) {
    const branchId = branchOf(user);

    const tasks = await this.prisma.serviceTask.findMany({
      where: {
        activeKey: { not: null },

        status: {
          in: [
            ServiceTaskStatus.OPEN,
            ServiceTaskStatus.CLAIMED,
          ],
        },

        order: { branchId },
      },

      select: {
        id: true,
        type: true,
        status: true,
        createdAt: true,
        assignedAt: true,
        assignedToId: true,

        assignedTo: {
          select: {
            id: true,
            name: true,
          },
        },

        order: {
          select: {
            id: true,
            status: true,

            table: {
              select: {
                id: true,
                number: true,
              },
            },
          },
        },
      },
    });

    const now = Date.now();

    return tasks
      .map((task) => ({
        ...task,

        ...calculatePriority(
          task.type,
          task.status,
          task.createdAt,
          now,
        ),
      }))
      .sort(
        (a, b) =>
          b.priority - a.priority ||
          a.createdAt.getTime() -
            b.createdAt.getTime() ||
          a.id - b.id,
      );
  }

  /* Crear solicitudes manuales */

  async request(
    tableId: number,
    dto: RequestTaskDto,
    user: StaffUser,
  ) {
    const branchId = branchOf(user);

    if (
      dto.type !== ServiceTaskType.ATTENTION &&
      dto.type !== ServiceTaskType.REQUEST_BILL
    ) {
      throw new BadRequestException(
        'Tipo de solicitud no permitido',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const table = await lockTable(
        tx,
        tableId,
        branchId,
      );

      if (table.status !== TableStatus.OCCUPIED) {
        throw new BadRequestException(
          'La mesa debe tener una cuenta abierta',
        );
      }

      const order = await tx.order.findFirst({
        where: {
          tableId,
          branchId,

          status: {
            notIn: [
              OrderStatus.PAID,
              OrderStatus.CANCELLED,
            ],
          },
        },
      });

      if (!order) {
        throw new NotFoundException(
          'No existe una cuenta abierta',
        );
      }

      return ensureTask(
        tx,
        order.id,
        dto.type,
        user.id,
      );
    });
  }

  /* Obtener tarea y bloquear su mesa */

  private async lockTask(
    tx: Prisma.TransactionClient,
    taskId: number,
    user: StaffUser,
  ) {
    const branchId = branchOf(user);

    const ref = await tx.serviceTask.findFirst({
      where: {
        id: taskId,
        order: { branchId },
      },

      select: {
        order: {
          select: {
            tableId: true,
          },
        },
      },
    });

    if (!ref) {
      throw new NotFoundException(
        'Tarea no encontrada',
      );
    }

    const table = await lockTable(
      tx,
      ref.order.tableId,
      branchId,
    );

    const task =
      await tx.serviceTask.findUniqueOrThrow({
        where: { id: taskId },
        include: { order: true },
      });

    if (
      task.activeKey === null ||
      task.status === ServiceTaskStatus.DONE ||
      task.status === ServiceTaskStatus.CANCELLED
    ) {
      throw new ConflictException(
        'La tarea ya no está activa',
      );
    }

    return { task, table };
  }

  /* Asignar tarea al usuario autenticado */

  async claim(taskId: number, user: StaffUser) {
    return this.prisma.$transaction(async (tx) => {
      const { task } = await this.lockTask(
        tx,
        taskId,
        user,
      );

      if (task.status === ServiceTaskStatus.CLAIMED) {
        if (task.assignedToId === user.id) {
          return task;
        }

        throw new ConflictException(
          'Otro empleado ya tomó esta tarea',
        );
      }

      return tx.serviceTask.update({
        where: { id: taskId },

        data: {
          status: ServiceTaskStatus.CLAIMED,
          assignedToId: user.id,
          assignedAt: new Date(),
        },
      });
    });
  }

  /* Liberar una tarea */

  async release(taskId: number, user: StaffUser) {
    return this.prisma.$transaction(async (tx) => {
      const { task } = await this.lockTask(
        tx,
        taskId,
        user,
      );

      if (task.status !== ServiceTaskStatus.CLAIMED) {
        throw new ConflictException(
          'La tarea no está asignada',
        );
      }

      if (
        task.assignedToId !== user.id &&
        user.role !== Role.ADMIN
      ) {
        throw new ConflictException(
          'No puedes liberar una tarea ajena',
        );
      }

      return tx.serviceTask.update({
        where: { id: taskId },

        data: {
          status: ServiceTaskStatus.OPEN,
          assignedToId: null,
          assignedAt: null,
        },
      });
    });
  }

  /* Completar atención o limpieza */

  async complete(taskId: number, user: StaffUser) {
    return this.prisma.$transaction(async (tx) => {
      const { task, table } = await this.lockTask(
        tx,
        taskId,
        user,
      );

      if (
        task.status !== ServiceTaskStatus.CLAIMED ||
        task.assignedToId !== user.id
      ) {
        throw new ConflictException(
          'Primero debes tomar esta tarea',
        );
      }

      switch (task.type) {
        case ServiceTaskType.ATTENTION: {
          if (
            table.status !== TableStatus.OCCUPIED ||
            task.order.status === OrderStatus.PAID ||
            task.order.status === OrderStatus.CANCELLED
          ) {
            throw new ConflictException(
              'La cuenta ya no está abierta',
            );
          }

          break;
        }

        case ServiceTaskType.CLEAN_TABLE: {
          if (
            task.order.status !== OrderStatus.PAID ||
            table.status !== TableStatus.CLEANING
          ) {
            throw new ConflictException(
              'La mesa no está pendiente de limpieza',
            );
          }

          await tx.cafeTable.update({
            where: { id: table.id },

            data: {
              status: TableStatus.AVAILABLE,
            },
          });

          break;
        }

        case ServiceTaskType.DELIVER_ORDER:
          throw new BadRequestException(
            'Debes confirmar la entrega desde el pedido',
          );

        case ServiceTaskType.REQUEST_BILL:
          throw new BadRequestException(
            'Debes registrar el pago desde la cuenta',
          );
      }

      await finishTask(
        tx,
        task.orderId,
        task.type,
        user.id,
      );

      return tx.serviceTask.findUniqueOrThrow({
        where: { id: taskId },
      });
    });
  }
}