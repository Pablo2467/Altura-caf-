import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import {
  OrderStatus,
  Prisma,
  Role,
  ServiceTaskStatus,
  TableStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

import type { CustomerRequestType } from './dto/customer-request.dto.js';

import {
  extractCustomerToken,
  generateSecureToken,
  getSessionExpiration,
  hashSessionToken,
  isSessionActive,
  isValidToken,
  remainingCooldownSeconds,
} from './table-sessions.helpers.js';

import { PUBLIC_BRANDING_SELECT } from '../organizations/public-branding.js';

// ==========================================
// TIPOS Y CONSTANTES
// ==========================================

export interface QrStaff {
  id: number;
  role: string;
  branchId: number | null;
}

const OPEN_ORDERS: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.DELIVERED,
];

const ACTIVE_TASKS: ServiceTaskStatus[] = [
  ServiceTaskStatus.OPEN,
  ServiceTaskStatus.CLAIMED,
];

// ==========================================
// SERVICIO PRINCIPAL
// ==========================================

@Injectable()
export class TableSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  // ========================================
  // 1. PERMISOS DEL PERSONAL
  // ========================================

  private branchOf(staff: QrStaff): number {
    if (staff.role !== Role.ADMIN && staff.role !== Role.WAITER) {
      throw new ForbiddenException(
        'No tienes permisos para gestionar sesiones',
      );
    }

    if (!staff.branchId) {
      throw new ForbiddenException('El usuario no tiene sede asignada');
    }

    return staff.branchId;
  }

  private assertAdmin(staff: QrStaff): void {
    if (staff.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Solo un administrador puede gestionar códigos QR permanentes',
      );
    }
  }

  // ========================================
  // 2. TRANSACCIONES Y BLOQUEOS
  // ========================================

  private async transaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, {
        maxWait: 5000,
        timeout: 15000,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException(
          'La información cambió durante la operación. Intenta nuevamente.',
        );
      }

      throw error;
    }
  }

  private async lockOrder(
    tx: Prisma.TransactionClient,
    orderId: number,
  ): Promise<void> {
    const rows = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id"
      FROM "Order"
      WHERE "id" = ${orderId}
      FOR UPDATE
    `;

    if (rows.length !== 1) {
      throw new NotFoundException('Pedido no encontrado');
    }
  }

  // ========================================
  // 3. CONSULTAR MESA AUTORIZADA
  // ========================================

  private async getStaffTable(
    tx: Prisma.TransactionClient,
    tableId: number,
    staff: QrStaff,
  ) {
    const table = await tx.cafeTable.findFirst({
      where: {
        id: tableId,
        branchId: this.branchOf(staff),

        branch: {
          active: true,
        },
      },

      select: {
        id: true,
        number: true,
        status: true,
        branchId: true,
        qrToken: true,

        branch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!table) {
      throw new NotFoundException('Mesa no encontrada');
    }

    return table;
  }

  // ========================================
  // 4. LISTAR MESAS Y ESTADO QR
  // ========================================

  async listTables(staff: QrStaff, tableId?: number) {
    const tables = await this.prisma.cafeTable.findMany({
      where: {
        branchId: this.branchOf(staff),

        ...(tableId !== undefined ? { id: tableId } : {}),

        branch: {
          active: true,
        },
      },

      orderBy: {
        number: 'asc',
      },

      select: {
        id: true,
        number: true,
        status: true,
        branchId: true,
        qrToken: true,

        branch: {
          select: {
            name: true,
          },
        },

        orders: {
          where: {
            branchId: this.branchOf(staff),

            status: {
              in: OPEN_ORDERS,
            },
          },

          take: 2,

          orderBy: {
            id: 'desc',
          },

          select: {
            id: true,
            status: true,

            tableSession: {
              select: {
                expiresAt: true,
                closedAt: true,
              },
            },
          },
        },
      },
    });

    return tables.map((table) => {
      const order = table.orders.length === 1 ? table.orders[0] : null;

      const session = order?.tableSession;

      const active =
        !!session &&
        table.status === TableStatus.OCCUPIED &&
        isSessionActive(session);

      return {
        id: table.id,
        number: table.number,
        status: table.status,
        branchId: table.branchId,
        branchName: table.branch.name,

        qrToken: table.qrToken,

        orderId: order?.id ?? null,
        orderStatus: order?.status ?? null,

        sessionActive: active,

        expiresAt: active ? session.expiresAt : null,

        orderConflict: table.orders.length > 1,
      };
    });
  }

  async getTable(tableId: number, staff: QrStaff) {
    const tables = await this.listTables(staff, tableId);

    if (tables.length !== 1) {
      throw new NotFoundException('Mesa no encontrada');
    }

    return tables[0];
  }

  // ========================================
  // 5. GENERAR QR PERMANENTE
  // ========================================

  async generateQr(tableId: number, staff: QrStaff) {
    this.assertAdmin(staff);

    return this.transaction(async (tx) => {
      const table = await this.getStaffTable(tx, tableId, staff);

      // Si ya existe, conservar el mismo QR.

      if (table.qrToken) {
        return {
          tableId: table.id,
          qrToken: table.qrToken,
        };
      }

      const qrToken = generateSecureToken();

      await tx.cafeTable.updateMany({
        where: {
          id: table.id,
          branchId: table.branchId,
          qrToken: null,
        },

        data: {
          qrToken,
        },
      });

      // Volver a consultar para gestionar
      // dos solicitudes concurrentes.

      const updated = await this.getStaffTable(tx, tableId, staff);

      if (!updated.qrToken) {
        throw new ConflictException('No se pudo generar el código QR');
      }

      return {
        tableId: updated.id,
        qrToken: updated.qrToken,
      };
    });
  }

  // ========================================
  // 6. REGENERAR QR PERMANENTE
  // ========================================

  async regenerateQr(tableId: number, staff: QrStaff) {
    this.assertAdmin(staff);

    return this.transaction(async (tx) => {
      const table = await this.getStaffTable(tx, tableId, staff);

      if (table.status !== TableStatus.AVAILABLE) {
        throw new ConflictException(
          'Solo puedes regenerar el QR de una mesa disponible',
        );
      }

      const qrToken = generateSecureToken();

      const updated = await tx.cafeTable.updateMany({
        where: {
          id: table.id,
          branchId: table.branchId,
          status: TableStatus.AVAILABLE,

          orders: {
            none: {
              status: {
                in: OPEN_ORDERS,
              },
            },
          },
        },

        data: {
          qrToken,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException('La mesa ya no está disponible');
      }

      return {
        tableId: table.id,
        qrToken,
      };
    });
  }

  // ========================================
  // 7. LOCALIZAR PEDIDO ABIERTO
  // ========================================

  private async lockStaffOrder(
    tx: Prisma.TransactionClient,
    tableId: number,
    staff: QrStaff,
  ) {
    const table = await this.getStaffTable(tx, tableId, staff);

    const orders = await tx.order.findMany({
      where: {
        tableId: table.id,
        branchId: table.branchId,

        status: {
          in: OPEN_ORDERS,
        },
      },

      select: {
        id: true,
      },

      take: 2,
    });

    if (orders.length === 0) {
      throw new ConflictException('La mesa no tiene un pedido abierto');
    }

    if (orders.length > 1) {
      throw new ConflictException(
        'La mesa tiene más de un pedido abierto. Revisa su estado.',
      );
    }

    const orderId = orders[0].id;

    await this.lockOrder(tx, orderId);

    // Validar nuevamente despues del bloqueo.

    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        tableId,
        branchId: table.branchId,

        status: {
          in: OPEN_ORDERS,
        },

        table: {
          status: TableStatus.OCCUPIED,

          branch: {
            active: true,
          },
        },
      },

      select: {
        id: true,
        status: true,

        table: {
          select: {
            id: true,
            number: true,
            qrToken: true,
            branchId: true,
          },
        },
      },
    });

    if (!order || order.table.branchId !== table.branchId) {
      throw new ConflictException('El pedido ya no está disponible');
    }

    return order;
  }

  // ========================================
  // 8. ABRIR O RENOVAR SESION TEMPORAL
  // ========================================

  async openSession(tableId: number, staff: QrStaff) {
    return this.transaction(async (tx) => {
      const order = await this.lockStaffOrder(tx, tableId, staff);

      if (!order.table.qrToken) {
        throw new ConflictException(
          'Primero debes generar el QR permanente de la mesa',
        );
      }

      const sessionToken = generateSecureToken();

      const secretHash = hashSessionToken(sessionToken);

      const createdAt = new Date();

      const expiresAt = getSessionExpiration(createdAt.getTime());

      const session = await tx.tableSession.upsert({
        where: {
          orderId: order.id,
        },

        create: {
          orderId: order.id,
          secretHash,
          createdAt,
          expiresAt,
        },

        update: {
          secretHash,
          createdAt,
          expiresAt,
          closedAt: null,
        },

        select: {
          expiresAt: true,
        },
      });

      // El token original solo se devuelve
      // al generar o renovar la sesion.

      return {
        tableId: order.table.id,
        tableNumber: order.table.number,
        orderId: order.id,

        qrToken: order.table.qrToken,
        sessionToken,

        expiresAt: session.expiresAt,
      };
    });
  }

  // ========================================
  // 9. CERRAR SESION MANUALMENTE
  // ========================================

  async closeSession(tableId: number, staff: QrStaff) {
    return this.transaction(async (tx) => {
      const order = await this.lockStaffOrder(tx, tableId, staff);

      await tx.tableSession.updateMany({
        where: {
          orderId: order.id,
          closedAt: null,
        },

        data: {
          closedAt: new Date(),
        },
      });

      return {
        ok: true,
        tableId,
      };
    });
  }

  // ========================================
  // 10. CONTEXTO PUBLICO DEL QR
  // ========================================

  async getPublicTable(qrToken: string) {
    if (!isValidToken(qrToken)) {
      throw new NotFoundException('Código QR no válido');
    }

    const table = await this.prisma.cafeTable.findUnique({
      where: {
        qrToken,
      },

      select: {
        number: true,

        branch: {
          select: {
            name: true,
            active: true,
          },
        },
      },
    });

    if (!table || !table.branch.active) {
      throw new NotFoundException('Código QR no disponible');
    }

    // No revelar si hay un pedido abierto
    // ni informacion de consumo.

    return {
      tableNumber: table.number,
      branchName: table.branch.name,
    };
  }

  // ========================================
  // 11. VALIDAR TOKEN DEL CLIENTE
  // ========================================

  private customerHash(authorization?: string): string {
    const token = extractCustomerToken(authorization);

    if (!token) {
      throw new UnauthorizedException('Sesión de mesa no válida');
    }

    return hashSessionToken(token);
  }

  private async requireSession(
    tx: Prisma.TransactionClient,
    qrToken: string,
    secretHash: string,
  ) {
    if (!isValidToken(qrToken)) {
      throw new UnauthorizedException('Sesión de mesa no válida');
    }

    const session = await tx.tableSession.findUnique({
      where: {
        secretHash,
      },

      select: {
        orderId: true,
        expiresAt: true,
        closedAt: true,

        order: {
          select: {
            id: true,
            status: true,
            branchId: true,

            table: {
              select: {
                number: true,
                status: true,
                qrToken: true,
                branchId: true,

                branch: {
                  select: {
                    name: true,
                    active: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      !isSessionActive(session) ||
      session.order.table.qrToken !== qrToken ||
      session.order.table.status !== TableStatus.OCCUPIED ||
      !session.order.table.branch.active ||
      session.order.branchId !== session.order.table.branchId ||
      !OPEN_ORDERS.includes(session.order.status)
    ) {
      throw new UnauthorizedException(
        'La sesión ha expirado o ya no está disponible',
      );
    }

    return session;
  }

  // ========================================
  // 12. CONSULTAR CONSUMO DEL CLIENTE
  // ========================================

  async getCustomerOrder(qrToken: string, authorization?: string) {
    const secretHash = this.customerHash(authorization);

    // Una lectura consistente del pedido y sus
    // productos, sin bloquear las operaciones
    // normales del personal.

    return this.prisma.$transaction(
      async (tx) => {
        const session = await this.requireSession(tx, qrToken, secretHash);

        const items = await tx.orderItem.findMany({
          where: {
            orderId: session.orderId,
          },

          orderBy: {
            id: 'asc',
          },

          select: {
            id: true,
            quantity: true,
            unitPrice: true,

            product: {
              select: {
                nameEs: true,
                nameEn: true,
              },
            },
          },
        });

        const publicItems = items.map((item) => ({
          id: item.id,

          nameEs: item.product.nameEs,
          nameEn: item.product.nameEn,

          quantity: item.quantity,
          unitPrice: item.unitPrice,

          subtotal: item.quantity * item.unitPrice,
        }));

        const pendingRequests = await tx.serviceTask.findMany({
          where: {
            orderId: session.orderId,

            status: {
              in: ACTIVE_TASKS,
            },

            type: {
              in: ['ATTENTION', 'REQUEST_BILL'],
            },
          },

          select: {
            type: true,
            status: true,
          },
        });

        return {
          tableNumber: session.order.table.number,

          branchName: session.order.table.branch.name,

          status: session.order.status,

          expiresAt: session.expiresAt,

          items: publicItems,

          total: publicItems.reduce((sum, item) => sum + item.subtotal, 0),

          pendingRequests,
        };
      },

      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,

        maxWait: 5000,
        timeout: 15000,
      },
    );
  }

  async requestService(
    qrToken: string,
    authorization: string | undefined,
    type: CustomerRequestType,
  ) {
    if (type !== 'ATTENTION' && type !== 'REQUEST_BILL') {
      throw new BadRequestException('Tipo de solicitud no válido');
    }

    const secretHash = this.customerHash(authorization);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const initial = await this.requireSession(tx, qrToken, secretHash);

            await this.lockOrder(tx, initial.orderId);

            const session = await this.requireSession(tx, qrToken, secretHash);

            if (
              type === 'REQUEST_BILL' &&
              session.order.status !== OrderStatus.DELIVERED
            ) {
              throw new ConflictException(
                'El pedido debe estar entregado antes de solicitar la cuenta',
              );
            }

            const existing = await tx.serviceTask.findFirst({
              where: {
                orderId: session.orderId,
                type,

                status: {
                  in: ACTIVE_TASKS,
                },
              },

              select: {
                id: true,
              },
            });

            if (existing) {
              return {
                accepted: true,
                alreadyPending: true,
                type,
              };
            }

            const previous = await tx.serviceTask.findFirst({
              where: {
                orderId: session.orderId,
                type,
              },

              orderBy: {
                createdAt: 'desc',
              },

              select: {
                createdAt: true,
              },
            });

            if (previous) {
              const retryAfter = remainingCooldownSeconds(previous.createdAt);

              if (retryAfter > 0) {
                throw new HttpException(
                  {
                    message: 'Espera un momento antes de enviar otra solicitud',

                    retryAfter,
                  },

                  HttpStatus.TOO_MANY_REQUESTS,
                );
              }
            }

            await tx.serviceTask.create({
              data: {
                orderId: session.orderId,
                type,

                activeKey: `${session.orderId}:${type}`,

                status: ServiceTaskStatus.OPEN,
                createdById: null,
              },
            });

            return {
              accepted: true,
              alreadyPending: false,
              type,
            };
          },

          {
            maxWait: 5000,
            timeout: 15000,
          },
        );
      } catch (error) {
        const retryable =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === 'P2002' || error.code === 'P2034');

        if (!retryable) {
          throw error;
        }

        if (attempt === 2) {
          throw new ConflictException(
            'La solicitud está siendo procesada. Intenta nuevamente.',
          );
        }
      }
    }

    throw new ConflictException('No se pudo procesar la solicitud');
  }
}
