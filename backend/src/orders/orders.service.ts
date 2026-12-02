import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  OrderStatus,
  ServiceTaskStatus,
  ServiceTaskType,
  TableStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { PayOrderDto } from './dto/pay-order.dto.js';

import {
  branchOf,
  lockTable,
  lockOrder,
  ensureTask,
  assertTaskOwner,
  finishTask,
} from '../rush/rush.helpers.js';

const CLOSED = [OrderStatus.PAID, OrderStatus.CANCELLED];

export interface StaffUser {
  id: number;
  role: string;
  branchId: number | null;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private totalOf(items: { quantity: number; unitPrice: number }[]) {
    return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  }

  // =====================================
  // LISTAR MESAS
  // =====================================

  async listTables(user: StaffUser) {
    const tables = await this.prisma.cafeTable.findMany({
      where: { branchId: branchOf(user) },
      orderBy: { number: 'asc' },

      include: {
        orders: {
          where: { status: { notIn: CLOSED } },
          include: { items: true },
          orderBy: { id: 'desc' },
          take: 1,
        },
      },
    });

    return tables.map((table) => {
      const order = table.orders[0];

      return {
        id: table.id,
        number: table.number,
        status: table.status,
        orderId: order?.id ?? null,
        orderStatus: order?.status ?? null,
        total: order ? this.totalOf(order.items) : 0,
        openedAt: order?.createdAt ?? null,
      };
    });
  }

  // =====================================
  // CONSULTAR CUENTA
  // =====================================

  async getTableOrder(tableId: number, user: StaffUser) {
    const branchId = branchOf(user);

    const table = await this.prisma.cafeTable.findFirst({
      where: { id: tableId, branchId },
    });

    if (!table) {
      throw new NotFoundException('Mesa no encontrada');
    }

    const order = await this.prisma.order.findFirst({
      where: {
        tableId,
        branchId,
        status: { notIn: CLOSED },
      },
      orderBy: { id: 'desc' },
      include: {
        items: {
          include: { product: true },
          orderBy: { id: 'asc' },
        },
      },
    });

    return {
      table,
      order,
      total: order ? this.totalOf(order.items) : 0,
    };
  }

  // =====================================
  // CREAR O AMPLIAR PEDIDO
  // =====================================

  async createOrAppend(dto: CreateOrderDto, user: StaffUser) {
    const branchId = branchOf(user);

    return this.prisma.$transaction(async (tx) => {
      const table = await lockTable(tx, dto.tableId, branchId);

      if (table.status === TableStatus.CLEANING) {
        throw new ConflictException(
          'La mesa debe limpiarse antes de abrir otro pedido',
        );
      }

      const ids = [...new Set(dto.items.map((item) => item.productId))];

      const products = await tx.product.findMany({
        where: {
          id: { in: ids },
          available: true,
        },
      });

      if (products.length !== ids.length) {
        throw new BadRequestException(
          'Algún producto no existe o no está disponible',
        );
      }

      const priceOf = new Map(
        products.map((product) => [product.id, product.price]),
      );

      const itemsData = dto.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: priceOf.get(item.productId)!,
        notes: item.notes,
      }));

      const open = await tx.order.findFirst({
        where: {
          tableId: table.id,
          branchId,
          status: { notIn: CLOSED },
        },
        orderBy: { id: 'desc' },
      });

      if (!open) {
        await tx.cafeTable.update({
          where: { id: table.id },
          data: { status: TableStatus.OCCUPIED },
        });

        return tx.order.create({
          data: {
            tableId: table.id,
            branchId,
            waiterId: user.id,
            notes: dto.notes,
            items: { create: itemsData },
          },
          include: { items: true },
        });
      }

      // Cancelar entregas que dejaron de ser válidas.

      await finishTask(
        tx,
        open.id,
        ServiceTaskType.DELIVER_ORDER,
        user.id,
        ServiceTaskStatus.CANCELLED,
      );

      await tx.orderItem.createMany({
        data: itemsData.map((item) => ({
          ...item,
          orderId: open.id,
        })),
      });

      return tx.order.update({
        where: { id: open.id },
        data: { status: OrderStatus.PENDING },
        include: { items: true },
      });
    });
  }

  // =====================================
  // CONFIRMAR ENTREGA
  // =====================================

  async deliver(orderId: number, user: StaffUser) {
    const branchId = branchOf(user);

    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId, branchId);

      if (order.status !== OrderStatus.READY) {
        throw new BadRequestException(
          'Solo se puede entregar un pedido que esté listo',
        );
      }

      await ensureTask(tx, orderId, ServiceTaskType.DELIVER_ORDER);

      await assertTaskOwner(
        tx,
        orderId,
        ServiceTaskType.DELIVER_ORDER,
        user.id,
      );

      const delivered = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.DELIVERED },
      });

      await finishTask(tx, orderId, ServiceTaskType.DELIVER_ORDER, user.id);

      return delivered;
    });
  }

  // =====================================
  // REGISTRAR PAGO
  // =====================================

  async pay(orderId: number, dto: PayOrderDto, user: StaffUser) {
    const branchId = branchOf(user);

    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId, branchId);

      if (order.status === OrderStatus.PAID) {
        throw new ConflictException('Este pedido ya fue pagado');
      }

      if (order.status !== OrderStatus.DELIVERED) {
        throw new BadRequestException('Solo se cobra un pedido ya entregado');
      }

      await assertTaskOwner(tx, orderId, ServiceTaskType.REQUEST_BILL, user.id);

      const items = await tx.orderItem.findMany({
        where: { orderId },
      });

      const amount = this.totalOf(items);

      const payment = await tx.payment.create({
        data: {
          amount,
          method: dto.method,
          orderId,
        },
      });

      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PAID },
      });

      await tx.cafeTable.update({
        where: { id: order.tableId },
        data: { status: TableStatus.CLEANING },
      });

      await finishTask(tx, orderId, ServiceTaskType.REQUEST_BILL, user.id);

      await finishTask(
        tx,
        orderId,
        ServiceTaskType.ATTENTION,
        user.id,
        ServiceTaskStatus.CANCELLED,
      );

      await finishTask(
        tx,
        orderId,
        ServiceTaskType.DELIVER_ORDER,
        user.id,
        ServiceTaskStatus.CANCELLED,
      );

      await ensureTask(tx, orderId, ServiceTaskType.CLEAN_TABLE, user.id);

      return payment;
    });
  }
}
