import { ForbiddenException, Injectable } from '@nestjs/common';

import {
  OrderStatus,
  Prisma,
  ProductionStatus,
  Role,
  ServiceTaskStatus,
  ServiceTaskType,
  TableStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

import type { StaffUser } from '../orders/orders.service.js';

import {
  average,
  isProductionLate,
  percentage,
  reportRange,
  resolveBranchId,
  secondsBetween,
  TASK_ALERT_SECONDS,
} from './operations.helpers.js';

import type { ReportDays } from './operations.helpers.js';

type Tx = Prisma.TransactionClient;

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

interface HourRow {
  hour: number;
  orders: number;
}

interface ProductionMetricRow {
  stationId: number;
  nameEs: string;
  nameEn: string;
  completedLines: number;
  completedUnits: number;
  onTimeLines: number;
  waitingSeconds: number;
  preparationSeconds: number;
  totalSeconds: number;
}

interface TaskMetricRow {
  type: ServiceTaskType;
  completed: number;
  assignedSamples: number;
  assignmentSeconds: number;
  resolutionSeconds: number;
}

@Injectable()
export class OperationsService {
  constructor(private readonly prisma: PrismaService) {}

  // ========================================
  // 1. LECTURAS CONSISTENTES
  // ========================================

  private read<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      maxWait: 5000,
      timeout: 15000,
    });
  }

  // ========================================
  // 2. AUTORIZACION MULTISEDE
  // ========================================

  private async access(tx: Tx, staff: StaffUser) {
    const user = await tx.user.findFirst({
      where: {
        id: staff.id,
        active: true,
        archivedAt: null,
        role: Role.ADMIN,
      },

      select: {
        branchId: true,
        canManageAllBranches: true,
      },
    });

    if (
      !user ||
      staff.role !== Role.ADMIN ||
      user.branchId !== staff.branchId
    ) {
      throw new ForbiddenException('No tienes autorización administrativa');
    }

    const branches = await tx.branch.findMany({
      where: {
        active: true,

        ...(user.canManageAllBranches
          ? {}
          : {
              id: user.branchId ?? -1,
            }),
      },

      orderBy: {
        id: 'asc',
      },

      select: {
        id: true,
        name: true,
        productionEnabled: true,
      },
    });

    if (branches.length === 0) {
      throw new ForbiddenException('No tienes sedes disponibles');
    }

    return {
      branches,
      global: user.canManageAllBranches,

      defaultBranchId: resolveBranchId(
        branches.map((branch) => branch.id),
        undefined,
        user.branchId,
      ),
    };
  }

  private async scope(tx: Tx, staff: StaffUser, requested?: number) {
    const access = await this.access(tx, staff);

    const branchId = resolveBranchId(
      access.branches.map((branch) => branch.id),
      requested,
      access.defaultBranchId,
    );

    return access.branches.find((branch) => branch.id === branchId)!;
  }

  async branches(staff: StaffUser) {
    return this.read((tx) => this.access(tx, staff));
  }

  // ========================================
  // 3. KODELIA PULSE
  // ========================================

  async pulse(
    staff: StaffUser,
    requested: number | undefined,
    days: ReportDays,
  ) {
    return this.read(async (tx) => {
      const branch = await this.scope(tx, staff, requested);

      const branchId = branch.id;

      const range = reportRange(days);

      const start = range.start;
      const end = range.end;

      const period = {
        gte: start,
        lt: end,
      };

      // PAGOS REALES REGISTRADOS

      const payments = await tx.payment.aggregate({
        where: {
          createdAt: period,
          order: {
            branchId,
            status: OrderStatus.PAID,
          },
        },

        _sum: {
          amount: true,
        },

        _count: {
          _all: true,
        },
      });

      const revenue = payments._sum.amount ?? 0;

      const paidOrders = payments._count._all;

      // PEDIDOS ABIERTOS DURANTE EL PERIODO

      const createdOrders = await tx.order.count({
        where: {
          branchId,
          createdAt: period,
          status: {
            not: OrderStatus.CANCELLED,
          },
        },
      });

      // DISTRIBUCION HORARIA
      // Los timestamps Prisma de este esquema
      // se almacenan como UTC sin zona.

      const hourRows = await tx.$queryRaw<HourRow[]>`
          SELECT
            EXTRACT(
              HOUR FROM
              o."createdAt" - INTERVAL '5 hours'
            )::int AS hour,

            COUNT(*)::int AS orders

          FROM "Order" o

          WHERE o."branchId" = ${branchId}

          AND o."status" <> 'CANCELLED'

          AND o."createdAt" >= (
            ${start.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          AND o."createdAt" < (
            ${end.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          GROUP BY 1
          ORDER BY 1
        `;

      const hourMap = new Map(hourRows.map((row) => [row.hour, row.orders]));

      const hourly = Array.from({ length: 24 }, (_, hour) => ({
        hour,
        orders: hourMap.get(hour) ?? 0,
      }));

      // PRODUCCION HISTORICA
      // Una linea puede contener varias unidades.

      const productionRows = await tx.$queryRaw<ProductionMetricRow[]>`
          SELECT
            ps."id" AS "stationId",
            ps."nameEs",
            ps."nameEn",

            COUNT(*)::int AS "completedLines",

            SUM(oi."quantity")::int
              AS "completedUnits",

            COUNT(*) FILTER (
              WHERE oi."readyAt" - oi."queuedAt"
                <= oi."targetMinutes"
                  * INTERVAL '1 minute'
            )::int AS "onTimeLines",

            SUM(
              EXTRACT(EPOCH FROM
                oi."startedAt" - oi."queuedAt"
              )
            )::float8 AS "waitingSeconds",

            SUM(
              EXTRACT(EPOCH FROM
                oi."readyAt" - oi."startedAt"
              )
            )::float8 AS "preparationSeconds",

            SUM(
              EXTRACT(EPOCH FROM
                oi."readyAt" - oi."queuedAt"
              )
            )::float8 AS "totalSeconds"

          FROM "OrderItem" oi

          JOIN "Order" o
            ON o."id" = oi."orderId"

          JOIN "ProductionStation" ps
            ON ps."id" = oi."stationId"

          WHERE o."branchId" = ${branchId}

          AND ps."branchId" = ${branchId}

          AND o."productionManaged" = true

          AND o."status" <> 'CANCELLED'

          AND oi."productionStatus" = 'READY'

          AND oi."queuedAt" IS NOT NULL

          AND oi."startedAt" IS NOT NULL

          AND oi."readyAt" IS NOT NULL

          AND oi."targetMinutes" IS NOT NULL

          AND oi."startedAt" >= oi."queuedAt"

          AND oi."readyAt" >= oi."startedAt"

          AND oi."readyAt" >= (
            ${start.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          AND oi."readyAt" < (
            ${end.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          GROUP BY
            ps."id",
            ps."nameEs",
            ps."nameEn"

          ORDER BY ps."id"
        `;

      const productionStations = await tx.productionStation.findMany({
        where: {
          branchId,
        },

        orderBy: {
          id: 'asc',
        },

        select: {
          id: true,
          nameEs: true,
          nameEn: true,
        },
      });

      const productionMap = new Map(
        productionRows.map((row) => [row.stationId, row]),
      );

      const stations = productionStations.map((station) => {
        const row = productionMap.get(station.id);

        const lines = row?.completedLines ?? 0;

        return {
          stationId: station.id,
          nameEs: station.nameEs,
          nameEn: station.nameEn,

          completedLines: lines,

          completedUnits: row?.completedUnits ?? 0,

          averageWaiting: average(row?.waitingSeconds ?? 0, lines),

          averagePreparation: average(row?.preparationSeconds ?? 0, lines),

          averageTotal: average(row?.totalSeconds ?? 0, lines),

          onTimePercentage: percentage(row?.onTimeLines ?? 0, lines),
        };
      });

      const totals = productionRows.reduce(
        (sum, row) => ({
          lines: sum.lines + row.completedLines,

          units: sum.units + row.completedUnits,

          onTime: sum.onTime + row.onTimeLines,

          waiting: sum.waiting + row.waitingSeconds,

          preparing: sum.preparing + row.preparationSeconds,

          total: sum.total + row.totalSeconds,
        }),

        {
          lines: 0,
          units: 0,
          onTime: 0,
          waiting: 0,
          preparing: 0,
          total: 0,
        },
      );

      // TAREAS DE SERVICIO COMPLETADAS
      // No se incluyen tareas canceladas.

      const taskRows = await tx.$queryRaw<TaskMetricRow[]>`
          SELECT
            st."type"::text AS type,

            COUNT(*)::int AS completed,

            COUNT(*) FILTER (
              WHERE st."assignedAt" IS NOT NULL
              AND st."assignedAt" >= st."createdAt"
              AND st."assignedAt" <= st."finishedAt"
            )::int AS "assignedSamples",

            COALESCE(
              SUM(
                EXTRACT(EPOCH FROM
                  st."assignedAt" - st."createdAt"
                )
              ) FILTER (
                WHERE st."assignedAt" IS NOT NULL
                AND st."assignedAt" >= st."createdAt"
                AND st."assignedAt" <= st."finishedAt"
              ),
              0
            )::float8 AS "assignmentSeconds",

            SUM(
              EXTRACT(EPOCH FROM
                st."finishedAt" - st."createdAt"
              )
            )::float8 AS "resolutionSeconds"

          FROM "ServiceTask" st

          JOIN "Order" o
            ON o."id" = st."orderId"

          WHERE o."branchId" = ${branchId}

          AND st."status" = 'DONE'

          AND st."finishedAt" IS NOT NULL

          AND st."finishedAt" >= st."createdAt"

          AND st."finishedAt" >= (
            ${start.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          AND st."finishedAt" < (
            ${end.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          GROUP BY st."type"
        `;

      const taskMap = new Map(taskRows.map((row) => [row.type, row]));

      const service = Object.values(ServiceTaskType).map((type) => {
        const row = taskMap.get(type);

        const completed = row?.completed ?? 0;

        const assignedSamples = row?.assignedSamples ?? 0;

        return {
          type,
          completed,
          assignedSamples,

          averageAssignment: average(
            row?.assignmentSeconds ?? 0,
            assignedSamples,
          ),

          averageResolution: average(row?.resolutionSeconds ?? 0, completed),
        };
      });

      // PRODUCTOS MAS VENDIDOS
      // Solo pedidos pagados dentro del periodo.

      const topProducts = await tx.$queryRaw<
        {
          productId: number;
          nameEs: string;
          nameEn: string;
          units: number;
          revenue: number;
        }[]
      >`
          SELECT
            p."id" AS "productId",
            p."nameEs",
            p."nameEn",

            SUM(oi."quantity")::int AS units,

            SUM(
              oi."quantity"::bigint *
              oi."unitPrice"
            )::float8 AS revenue

          FROM "OrderItem" oi

          JOIN "Product" p
            ON p."id" = oi."productId"

          JOIN "Order" o
            ON o."id" = oi."orderId"

          JOIN "Payment" pay
            ON pay."orderId" = o."id"

          WHERE o."branchId" = ${branchId}

          AND o."status" = 'PAID'

          AND pay."createdAt" >= (
            ${start.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          AND pay."createdAt" < (
            ${end.toISOString()}::timestamptz
            AT TIME ZONE 'UTC'
          )

          GROUP BY p."id", p."nameEs", p."nameEn"

          ORDER BY units DESC, p."id" ASC

          LIMIT 10
        `;

      return {
        branch,
        range,

        generatedAt: end,

        summary: {
          revenue,
          paidOrders,
          createdOrders,

          averageTicket: average(revenue, paidOrders),

          completedLines: totals.lines,

          completedUnits: totals.units,

          averageWaiting: average(totals.waiting, totals.lines),

          averagePreparation: average(totals.preparing, totals.lines),

          averageTotal: average(totals.total, totals.lines),

          onTimePercentage: percentage(totals.onTime, totals.lines),
        },

        hourly,
        stations,
        service,
        topProducts,
      };
    });
  }

  // ========================================
  // 4. KODELIA FLOW
  // ========================================

  async flow(staff: StaffUser, requested?: number) {
    return this.read(async (tx) => {
      const branch = await this.scope(tx, staff, requested);

      const branchId = branch.id;

      const now = new Date();

      const tables = await tx.cafeTable.findMany({
        where: {
          branchId,
        },

        orderBy: {
          number: 'asc',
        },

        select: {
          id: true,
          number: true,
          status: true,
        },
      });

      const orders = await tx.order.findMany({
        where: {
          branchId,
          status: {
            in: OPEN_ORDERS,
          },
        },

        orderBy: {
          createdAt: 'asc',
        },

        select: {
          id: true,
          tableId: true,
          status: true,
          createdAt: true,
          productionManaged: true,

          waiter: {
            select: {
              name: true,
            },
          },

          items: {
            select: {
              id: true,
              quantity: true,
              unitPrice: true,
              productionStatus: true,
              queuedAt: true,
              targetMinutes: true,
              stationId: true,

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

      const rawTasks = await tx.serviceTask.findMany({
        where: {
          status: {
            in: ACTIVE_TASKS,
          },

          order: {
            branchId,
          },
        },

        orderBy: {
          createdAt: 'asc',
        },

        select: {
          id: true,
          type: true,
          status: true,
          createdAt: true,

          assignedTo: {
            select: {
              name: true,
            },
          },

          order: {
            select: {
              id: true,
              tableId: true,
              status: true,

              table: {
                select: {
                  number: true,
                },
              },
            },
          },
        },
      });

      const tasks = rawTasks.map((task) => {
        const ageSeconds = secondsBetween(task.createdAt, now);

        return {
          id: task.id,
          type: task.type,
          status: task.status,
          orderId: task.order.id,
          tableId: task.order.tableId,
          tableNumber: task.order.table.number,

          assignedTo: task.assignedTo?.name ?? null,

          ageSeconds,

          late: ageSeconds >= TASK_ALERT_SECONDS,
        };
      });

      const rawStations = await tx.productionStation.findMany({
        where: {
          branchId,
        },

        orderBy: {
          id: 'asc',
        },

        select: {
          id: true,
          nameEs: true,
          nameEn: true,
        },
      });

      const stations = rawStations.map((station) => ({
        ...station,

        pending: 0,
        preparing: 0,
        ready: 0,
        late: 0,
        oldestSeconds: 0,
      }));

      const stationMap = new Map(
        stations.map((station) => [station.id, station]),
      );

      const tableNumber = new Map(
        tables.map((table) => [table.id, table.number]),
      );

      const lateItems: {
        itemId: number;
        orderId: number;
        tableNumber: number;
        stationId: number;
        nameEs: string;
        nameEn: string;
        quantity: number;
        ageSeconds: number;
        targetMinutes: number;
      }[] = [];

      // ESTADO ACTUAL DE LAS ESTACIONES

      for (const order of orders) {
        if (
          !order.productionManaged ||
          order.status === OrderStatus.DELIVERED
        ) {
          continue;
        }

        for (const item of order.items) {
          if (item.stationId === null) {
            continue;
          }

          const station = stationMap.get(item.stationId);

          if (!station) {
            continue;
          }

          if (item.productionStatus === ProductionStatus.PENDING) {
            station.pending++;
          }

          if (item.productionStatus === ProductionStatus.PREPARING) {
            station.preparing++;
          }

          if (item.productionStatus === ProductionStatus.READY) {
            station.ready++;
            continue;
          }

          if (!item.queuedAt || item.targetMinutes === null) {
            continue;
          }

          const ageSeconds = secondsBetween(item.queuedAt, now);

          station.oldestSeconds = Math.max(station.oldestSeconds, ageSeconds);

          if (isProductionLate(item.queuedAt, item.targetMinutes, now)) {
            station.late++;

            lateItems.push({
              itemId: item.id,
              orderId: order.id,

              tableNumber: tableNumber.get(order.tableId) ?? 0,

              stationId: station.id,

              nameEs: item.product.nameEs,
              nameEn: item.product.nameEn,
              quantity: item.quantity,
              ageSeconds,

              targetMinutes: item.targetMinutes,
            });
          }
        }
      }

      lateItems.sort(
        (a, b) =>
          b.ageSeconds -
          b.targetMinutes * 60 -
          (a.ageSeconds - a.targetMinutes * 60),
      );

      const ordersByTable = new Map(
        tables.map((table) => [
          table.id,
          orders.filter((order) => order.tableId === table.id),
        ]),
      );

      const tasksByTable = new Map(
        tables.map((table) => [
          table.id,
          tasks.filter((task) => task.tableId === table.id),
        ]),
      );

      // TABLERO DE MESAS

      const tableCards = tables.map((table) => {
        const activeOrders = ordersByTable.get(table.id) ?? [];

        const tableTasks = tasksByTable.get(table.id) ?? [];

        const order = activeOrders[activeOrders.length - 1];

        const lateProduction = lateItems.filter(
          (item) => item.orderId === order?.id,
        ).length;

        const lateTasks = tableTasks.filter((task) => task.late).length;

        const inconsistent =
          activeOrders.length > 1 ||
          (table.status === TableStatus.OCCUPIED &&
            activeOrders.length === 0) ||
          (table.status !== TableStatus.OCCUPIED && activeOrders.length > 0);

        return {
          id: table.id,
          number: table.number,
          status: table.status,

          orderId: order?.id ?? null,

          orderStatus: order?.status ?? null,

          waiter: order?.waiter.name ?? null,

          total: order
            ? order.items.reduce(
                (sum, item) => sum + item.quantity * item.unitPrice,
                0,
              )
            : 0,

          openSeconds: order ? secondsBetween(order.createdAt, now) : null,

          productionManaged: order?.productionManaged ?? false,

          totalLines: order?.items.length ?? 0,

          readyLines:
            order?.items.filter(
              (item) => item.productionStatus === ProductionStatus.READY,
            ).length ?? 0,

          activeTasks: tableTasks.length,
          lateTasks,
          lateProduction,
          inconsistent,
        };
      });

      const occupied = tables.filter(
        (table) => table.status === TableStatus.OCCUPIED,
      ).length;

      const available = tables.filter(
        (table) => table.status === TableStatus.AVAILABLE,
      ).length;

      const cleaning = tables.filter(
        (table) => table.status === TableStatus.CLEANING,
      ).length;

      const lateTasks = tasks.filter((task) => task.late);

      return {
        branch,
        generatedAt: now,
        taskAlertSeconds: TASK_ALERT_SECONDS,

        summary: {
          tables: tables.length,
          occupied,
          available,
          cleaning,

          occupancy: percentage(occupied, tables.length),

          activeOrders: orders.length,

          readyOrders: orders.filter(
            (order) => order.status === OrderStatus.READY,
          ).length,

          activeTasks: tasks.length,

          lateTasks: lateTasks.length,

          lateProduction: lateItems.length,

          inconsistentTables: tableCards.filter((table) => table.inconsistent)
            .length,
        },

        tables: tableCards,
        stations,
        tasks,
        lateItems,
      };
    });
  }
}
