import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  OrderStatus,
  Prisma,
  ProductionStatus,
  Role,
  ServiceTaskType,
} from '@prisma/client';

import { randomUUID } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';

import type { StaffUser } from '../orders/orders.service.js';

import { branchOf, lockOrder, ensureTask } from '../rush/rush.helpers.js';

import {
  aggregateProductionStatus,
  GENERAL_STATION_CODE,
} from './production.helpers.js';

import type {
  AssignMemberDto,
  AssignProductDto,
  CreateStationDto,
} from './dto/production.dto.js';

const PRODUCTION_ORDERS: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.PREPARING,
  OrderStatus.READY,
];

@Injectable()
export class ProductionService {
  constructor(private readonly prisma: PrismaService) {}

  // ========================================
  // 1. TRANSACCIONES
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
        ['P2002', 'P2003', 'P2034'].includes(error.code)
      ) {
        throw new ConflictException(
          'La información cambió. Actualiza e intenta nuevamente.',
        );
      }

      throw error;
    }
  }

  // ========================================
  // 2. VALIDAR PERSONAL Y SEDE
  // ========================================

  private async authorize(
    tx: Prisma.TransactionClient,
    staff: StaffUser,
    adminOnly = false,
  ) {
    const branchId = branchOf(staff);

    const user = await tx.user.findFirst({
      where: {
        id: staff.id,
        branchId,
        active: true,
        archivedAt: null,
        branch: {
          active: true,
        },
      },
      select: {
        id: true,
        role: true,
      },
    });

    if (
      !user ||
      user.role !== staff.role ||
      (user.role !== Role.ADMIN && user.role !== Role.BARISTA) ||
      (adminOnly && user.role !== Role.ADMIN)
    ) {
      throw new ForbiddenException('No tienes acceso a esta operación');
    }

    return {
      branchId,
      userId: user.id,
      isAdmin: user.role === Role.ADMIN,
    };
  }

  private async requireEnabled(tx: Prisma.TransactionClient, branchId: number) {
    const branch = await tx.branch.findFirst({
      where: {
        id: branchId,
        active: true,
        productionEnabled: true,
      },
      select: {
        id: true,
      },
    });

    if (!branch) {
      throw new ConflictException(
        'La producción por estaciones no está activada',
      );
    }
  }

  private async requireStation(
    tx: Prisma.TransactionClient,
    stationId: number,
    branchId: number,
  ) {
    const station = await tx.productionStation.findFirst({
      where: {
        id: stationId,
        branchId,
      },
    });

    if (!station) {
      throw new NotFoundException('Estación no encontrada');
    }

    return station;
  }

  // ========================================
  // 3. ACTIVAR PRODUCCION POR SEDE
  // ========================================

  async enable(staff: StaffUser) {
    return this.transaction(async (tx) => {
      const { branchId } = await this.authorize(tx, staff, true);

      await tx.productionStation.upsert({
        where: {
          branchId_code: {
            branchId,
            code: GENERAL_STATION_CODE,
          },
        },

        update: {},

        create: {
          branchId,
          code: GENERAL_STATION_CODE,
          nameEs: 'Producción general',
          nameEn: 'General production',
          targetMinutes: 10,
        },
      });

      await tx.branch.update({
        where: {
          id: branchId,
        },
        data: {
          productionEnabled: true,
        },
      });

      return {
        ok: true,
        productionEnabled: true,
      };
    });
  }

  // ========================================
  // 4. CONFIGURACION ADMINISTRATIVA
  // ========================================

  async configuration(staff: StaffUser) {
    return this.transaction(async (tx) => {
      const { branchId } = await this.authorize(tx, staff, true);

      const branch = await tx.branch.findUniqueOrThrow({
        where: {
          id: branchId,
        },
        select: {
          id: true,
          name: true,
          productionEnabled: true,
        },
      });

      const stations = await tx.productionStation.findMany({
        where: {
          branchId,
        },
        orderBy: {
          id: 'asc',
        },
        include: {
          members: {
            where: {
              user: {
                branchId,
                role: Role.BARISTA,
                active: true,
                archivedAt: null,
              },
            },
            select: {
              userId: true,
            },
          },
        },
      });

      const products = await tx.product.findMany({
        orderBy: {
          nameEs: 'asc',
        },
        select: {
          id: true,
          nameEs: true,
          nameEn: true,
          available: true,
        },
      });

      const routes = await tx.productionRoute.findMany({
        where: {
          branchId,
        },
        select: {
          productId: true,
          stationId: true,
        },
      });

      const members = await tx.user.findMany({
        where: {
          branchId,
          active: true,
          archivedAt: null,
          role: Role.BARISTA,
        },
        orderBy: {
          name: 'asc',
        },
        select: {
          id: true,
          name: true,
        },
      });

      return {
        branch,
        stations,
        products,
        routes,
        members,
      };
    });
  }

  // ========================================
  // 5. CREAR ESTACIONES
  // ========================================

  async createStation(dto: CreateStationDto, staff: StaffUser) {
    return this.transaction(async (tx) => {
      const { branchId } = await this.authorize(tx, staff, true);

      await this.requireEnabled(tx, branchId);

      const nameEs = dto.nameEs.trim();
      const nameEn = dto.nameEn.trim();

      if (nameEs.length < 2 || nameEn.length < 2) {
        throw new BadRequestException(
          'Los nombres de la estación no son válidos',
        );
      }

      return tx.productionStation.create({
        data: {
          branchId,
          code: randomUUID(),
          nameEs,
          nameEn,
          targetMinutes: dto.targetMinutes,
        },
      });
    });
  }

  // ========================================
  // 6. ASIGNAR PRODUCTOS
  // ========================================

  async assignProduct(dto: AssignProductDto, staff: StaffUser) {
    return this.transaction(async (tx) => {
      const { branchId } = await this.authorize(tx, staff, true);

      await this.requireEnabled(tx, branchId);

      await this.requireStation(tx, dto.stationId, branchId);

      const product = await tx.product.findUnique({
        where: {
          id: dto.productId,
        },
        select: {
          id: true,
        },
      });

      if (!product) {
        throw new NotFoundException('Producto no encontrado');
      }

      return tx.productionRoute.upsert({
        where: {
          branchId_productId: {
            branchId,
            productId: dto.productId,
          },
        },

        update: {
          stationId: dto.stationId,
        },

        create: {
          branchId,
          productId: dto.productId,
          stationId: dto.stationId,
        },
      });
    });
  }

  // ========================================
  // 7. ASIGNAR EMPLEADOS
  // ========================================

  async assignMember(dto: AssignMemberDto, staff: StaffUser) {
    return this.transaction(async (tx) => {
      const { branchId } = await this.authorize(tx, staff, true);

      await this.requireEnabled(tx, branchId);

      const station = await this.requireStation(tx, dto.stationId, branchId);

      if (station.code === GENERAL_STATION_CODE) {
        throw new ConflictException(
          'La estación general está disponible para todo el personal de producción',
        );
      }

      const rows = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${dto.userId}
        AND "branchId" = ${branchId}
        FOR UPDATE
      `;

      if (rows.length !== 1) {
        throw new NotFoundException('Empleado no encontrado');
      }

      const member = await tx.user.findFirst({
        where: {
          id: dto.userId,
          branchId,
          role: Role.BARISTA,
          active: true,
          archivedAt: null,
        },
      });

      if (!member) {
        throw new ConflictException(
          'El empleado no está habilitado para producción',
        );
      }

      if (dto.assigned) {
        await tx.productionMember.upsert({
          where: {
            stationId_userId: {
              stationId: station.id,
              userId: member.id,
            },
          },
          update: {},
          create: {
            stationId: station.id,
            userId: member.id,
          },
        });
      } else {
        await tx.productionMember.deleteMany({
          where: {
            stationId: station.id,
            userId: member.id,
          },
        });
      }

      return {
        ok: true,
      };
    });
  }

  // ========================================
  // 8. ESTACIONES AUTORIZADAS
  // ========================================

  private allowedStations(
    tx: Prisma.TransactionClient,
    access: {
      branchId: number;
      userId: number;
      isAdmin: boolean;
    },
  ) {
    return tx.productionStation.findMany({
      where: {
        branchId: access.branchId,

        ...(access.isAdmin
          ? {}
          : {
              OR: [
                {
                  code: GENERAL_STATION_CODE,
                },
                {
                  members: {
                    some: {
                      userId: access.userId,
                    },
                  },
                },
              ],
            }),
      },

      orderBy: {
        id: 'asc',
      },
    });
  }

  // ========================================
  // 9. TABLERO DE PRODUCCION
  // ========================================

  async board(staff: StaffUser) {
    return this.prisma.$transaction(
      async (tx) => {
        const access = await this.authorize(tx, staff);

        const stations = await this.allowedStations(tx, access);

        const stationIds = new Set(stations.map((station) => station.id));

        const branch = await tx.branch.findUniqueOrThrow({
          where: {
            id: access.branchId,
          },
          select: {
            name: true,
            productionEnabled: true,
          },
        });

        const orders = await tx.order.findMany({
          where: {
            branchId: access.branchId,
            productionManaged: true,
            status: {
              in: PRODUCTION_ORDERS,
            },
          },

          orderBy: {
            createdAt: 'asc',
          },

          select: {
            id: true,
            status: true,
            notes: true,

            table: {
              select: {
                number: true,
              },
            },

            items: {
              orderBy: {
                id: 'asc',
              },
              select: {
                id: true,
                quantity: true,
                notes: true,
                stationId: true,
                productionStatus: true,
                queuedAt: true,
                startedAt: true,
                readyAt: true,
                targetMinutes: true,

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

        return {
          branch,
          stations,

          orders: orders
            .map((order) => ({
              id: order.id,
              status: order.status,
              notes: order.notes,
              table: order.table,

              totalLines: order.items.length,

              readyLines: order.items.filter(
                (item) => item.productionStatus === ProductionStatus.READY,
              ).length,

              items: order.items.filter(
                (item) =>
                  item.stationId !== null && stationIds.has(item.stationId),
              ),
            }))
            .filter((order) => order.items.length > 0),
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 15000,
      },
    );
  }

  // ========================================
  // 10. INICIAR O FINALIZAR UNA LINEA
  // ========================================

  async moveItem(itemId: number, action: 'start' | 'ready', staff: StaffUser) {
    return this.transaction(async (tx) => {
      const branchId = branchOf(staff);

      const reference = await tx.orderItem.findFirst({
        where: {
          id: itemId,
          order: {
            branchId,
            productionManaged: true,
          },
        },
        select: {
          orderId: true,
        },
      });

      if (!reference) {
        throw new NotFoundException('Línea de producción no encontrada');
      }

      // Reutilizamos el bloqueo de mesa de Rush.
      // Todas las transiciones del mismo pedido
      // quedan coordinadas con entrega y cobro.

      const order = await lockOrder(tx, reference.orderId, branchId);

      const access = await this.authorize(tx, staff);

      if (
        !order.productionManaged ||
        (order.status !== OrderStatus.PENDING &&
          order.status !== OrderStatus.PREPARING)
      ) {
        throw new ConflictException(
          'El pedido ya no está disponible para preparación',
        );
      }

      const item = await tx.orderItem.findFirst({
        where: {
          id: itemId,
          orderId: order.id,
          station: {
            branchId,
          },
        },
        include: {
          station: true,
        },
      });

      if (!item || !item.station || !item.queuedAt) {
        throw new NotFoundException('Línea de producción no encontrada');
      }

      if (!access.isAdmin && item.station.code !== GENERAL_STATION_CODE) {
        const membership = await tx.productionMember.findUnique({
          where: {
            stationId_userId: {
              stationId: item.station.id,
              userId: access.userId,
            },
          },
        });

        if (!membership) {
          throw new ForbiddenException('No estás asignado a esta estación');
        }
      }

      const expected =
        action === 'start'
          ? ProductionStatus.PENDING
          : ProductionStatus.PREPARING;

      if (item.productionStatus !== expected) {
        throw new ConflictException(
          'Otro empleado pudo haber actualizado esta línea',
        );
      }

      const now = new Date(
        Math.max(
          Date.now(),
          item.queuedAt.getTime(),
          item.startedAt?.getTime() ?? 0,
        ),
      );

      const updated = await tx.orderItem.updateMany({
        where: {
          id: item.id,
          productionStatus: expected,
        },

        data:
          action === 'start'
            ? {
                productionStatus: ProductionStatus.PREPARING,
                startedAt: now,
                startedById: access.userId,
              }
            : {
                productionStatus: ProductionStatus.READY,
                readyAt: now,
                readyById: access.userId,
              },
      });

      if (updated.count !== 1) {
        throw new ConflictException('La línea cambió durante la operación');
      }

      const items = await tx.orderItem.findMany({
        where: {
          orderId: order.id,
        },
        select: {
          productionStatus: true,
        },
      });

      const status = aggregateProductionStatus(
        items.map((line) => line.productionStatus),
      );

      if (status !== order.status) {
        await tx.order.update({
          where: {
            id: order.id,
          },
          data: {
            status,
          },
        });
      }

      // Solo cuando TODAS las lineas
      // estan listas se crea la tarea de entrega.

      if (status === OrderStatus.READY) {
        await ensureTask(
          tx,
          order.id,
          ServiceTaskType.DELIVER_ORDER,
          access.userId,
        );
      }

      return {
        itemId: item.id,
        orderId: order.id,
        orderStatus: status,

        readyLines: items.filter(
          (line) => line.productionStatus === ProductionStatus.READY,
        ).length,

        totalLines: items.length,
      };
    });
  }
}
