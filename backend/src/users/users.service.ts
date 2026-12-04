import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { OrderStatus, Prisma, Role } from '@prisma/client';

import { hash } from 'bcryptjs';

import { PrismaService } from '../prisma/prisma.service.js';

import type { StaffUser } from '../orders/orders.service.js';

import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { TenantContext } from '../tenancy/tenant-context.js';
// ==========================================
// TIPOS Y CAMPOS PUBLICOS
// ==========================================

export interface StaffAdmin extends StaffUser {
  canManageAllBranches?: boolean;
}

const PUBLIC = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  branchId: true,
  createdAt: true,
  archivedAt: true,
  canManageAllBranches: true,

  branch: {
    select: {
      id: true,
      name: true,
      active: true,
    },
  },

  _count: {
    select: {
      orders: true,
      assignedTasks: true,
      createdTasks: true,
      finishedTasks: true,
      productionStartedItems: true,
      productionReadyItems: true,
    },
  },
} as const;

type PublicUser = Prisma.UserGetPayload<{
  select: typeof PUBLIC;
}>;

// ==========================================
// SERVICIO
// ==========================================

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private tenant: TenantContext,
  ) {}

  // ========================================
  // 1. PERMISOS
  // ========================================

  private isGlobal(admin: StaffAdmin): boolean {
    return admin.role === Role.ADMIN && admin.canManageAllBranches === true;
  }

  private assertAdmin(admin: StaffAdmin): void {
    if (admin.role !== Role.ADMIN) {
      throw new ForbiddenException('No tienes permisos administrativos');
    }
  }

  private assertGlobal(admin: StaffAdmin): void {
    this.assertAdmin(admin);

    if (!this.isGlobal(admin)) {
      throw new ForbiddenException(
        'Solo el administrador global puede realizar esta operación',
      );
    }
  }

  private branchOf(admin: StaffAdmin): number {
    if (!admin.branchId) {
      throw new BadRequestException('El usuario no tiene sede asignada');
    }

    return admin.branchId;
  }

  private scope(admin: StaffAdmin): Prisma.UserWhereInput {
    this.assertAdmin(admin);

    if (this.isGlobal(admin)) {
      return {};
    }

    return {
      branchId: this.branchOf(admin),
      canManageAllBranches: false,
    };
  }

  private assertBranchAccess(branchId: number, admin: StaffAdmin): void {
    this.assertAdmin(admin);

    if (!this.isGlobal(admin) && branchId !== this.branchOf(admin)) {
      throw new ForbiddenException('No puedes administrar esta sede');
    }
  }

  private assertRoleAccess(role: Role, admin: StaffAdmin): void {
    if (role === Role.ADMIN && !this.isGlobal(admin)) {
      throw new ForbiddenException(
        'Solo un administrador global puede gestionar otras cuentas administrativas',
      );
    }
  }

  // ========================================
  // 2. HISTORIAL OPERATIVO
  // ========================================

  private hasHistory(user: PublicUser): boolean {
    const count = user._count;

    return (
      count.orders > 0 ||
      count.assignedTasks > 0 ||
      count.createdTasks > 0 ||
      count.finishedTasks > 0 ||
      count.productionStartedItems > 0 ||
      count.productionReadyItems > 0
    );
  }

  private toPublic(user: PublicUser) {
    const { _count, ...data } = user;

    return {
      ...data,

      hasHistory:
        _count.orders > 0 ||
        _count.assignedTasks > 0 ||
        _count.createdTasks > 0 ||
        _count.finishedTasks > 0 ||
        _count.productionStartedItems > 0 ||
        _count.productionReadyItems > 0,
    };
  }

  // ========================================
  // 3. ERRORES DE PRISMA
  // ========================================

  private rethrow(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Ya existe una cuenta con ese correo');
      }

      if (error.code === 'P2003') {
        throw new ConflictException(
          'El registro tiene información asociada y no puede eliminarse',
        );
      }

      if (error.code === 'P2034') {
        throw new ConflictException(
          'La información cambió durante la operación. Intenta nuevamente.',
        );
      }

      if (error.code === 'P2025') {
        throw new NotFoundException('Usuario no encontrado');
      }
    }

    throw error;
  }

  private async transaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      return this.rethrow(error);
    }
  }

  // ========================================
  // 4. VALIDAR SEDES
  // ========================================

  private async validateBranch(
    tx: Prisma.TransactionClient,
    branchId: number,
  ): Promise<void> {
    const branch = await tx.branch.findUnique({
      where: { id: branchId },

      select: {
        id: true,
        active: true,
      },
    });

    if (!branch) {
      throw new BadRequestException('La sede seleccionada no existe');
    }

    if (!branch.active) {
      throw new BadRequestException('La sede seleccionada está inactiva');
    }
  }

  // ========================================
  // 5. BUSCAR EMPLEADO AUTORIZADO
  // ========================================

  private async findTarget(
    tx: Prisma.TransactionClient,
    id: number,
    admin: StaffAdmin,
  ): Promise<PublicUser> {
    const user = await tx.user.findFirst({
      where: {
        id,
        ...this.scope(admin),
      },

      select: PUBLIC,
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (user.canManageAllBranches && user.id !== admin.id) {
      throw new ForbiddenException(
        'No puedes modificar otra cuenta administrativa global',
      );
    }

    if (
      user.role === Role.ADMIN &&
      user.id !== admin.id &&
      !this.isGlobal(admin)
    ) {
      throw new ForbiddenException(
        'No puedes modificar otra cuenta administrativa',
      );
    }

    return user;
  }

  private assertLifecycleTarget(target: PublicUser, admin: StaffAdmin): void {
    if (target.id === admin.id) {
      throw new ForbiddenException(
        'No puedes realizar esta operación sobre tu propia cuenta',
      );
    }

    if (target.canManageAllBranches) {
      throw new ForbiddenException(
        'No puedes archivar ni eliminar una cuenta administrativa global',
      );
    }
  }

  private assertNotArchived(target: PublicUser): void {
    if (target.archivedAt !== null) {
      throw new ConflictException(
        'El empleado está archivado. Debes restaurarlo primero.',
      );
    }
  }

  // ========================================
  // 6. PROTEGER TRABAJO PENDIENTE
  // ========================================

  private async assertNoPendingWork(
    tx: Prisma.TransactionClient,
    userId: number,
  ): Promise<void> {
    const pendingTasks = await tx.serviceTask.count({
      where: {
        assignedToId: userId,

        status: {
          in: ['OPEN', 'CLAIMED'],
        },
      },
    });

    if (pendingTasks > 0) {
      throw new ConflictException(
        'El empleado tiene tareas de servicio pendientes. Debe completarlas o liberarlas primero.',
      );
    }

    const pendingOrders = await tx.order.count({
      where: {
        waiterId: userId,

        status: {
          notIn: [OrderStatus.PAID, OrderStatus.CANCELLED],
        },
      },
    });

    if (pendingOrders > 0) {
      throw new ConflictException(
        'El empleado tiene pedidos pendientes de cierre',
      );
    }
  }

  // ========================================
  // 7. LISTAR SEDES
  // ========================================

  listBranches(admin: StaffAdmin) {
    this.assertAdmin(admin);

    return this.prisma.branch.findMany({
      where: this.isGlobal(admin)
        ? {}
        : {
            id: this.branchOf(admin),
          },

      select: {
        id: true,
        name: true,
        active: true,
      },

      orderBy: {
        name: 'asc',
      },
    });
  }

  // ========================================
  // 8. LISTAR EMPLEADOS
  // ========================================

  async list(admin: StaffAdmin) {
    const users = await this.prisma.user.findMany({
      where: this.scope(admin),

      orderBy: [
        { active: 'desc' },
        { branchId: 'asc' },
        { role: 'asc' },
        { name: 'asc' },
      ],

      select: PUBLIC,
    });

    return users.map((user) => this.toPublic(user));
  }

  // ========================================
  // 9. CREAR EMPLEADO
  // ========================================

  async create(dto: CreateUserDto, admin: StaffAdmin) {
    this.assertAdmin(admin);

    this.assertRoleAccess(dto.role, admin);

    const branchId = dto.branchId ?? this.branchOf(admin);

    this.assertBranchAccess(branchId, admin);

    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException('El nombre no puede estar vacío');
    }

    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('La contraseña supera el límite permitido');
    }

    const passwordHash = await hash(dto.password, 10);

    return this.transaction(async (tx) => {
      await this.validateBranch(tx, branchId);

      const user = await tx.user.create({
        data: {
          name,

          email: dto.email.trim().toLowerCase(),

          passwordHash,
          role: dto.role,
          branchId,
          active: true,
          archivedAt: null,
          canManageAllBranches: false,
          sessionVersion: 0,
          organizationId: this.tenant.getOrganizationId(),
        },

        select: PUBLIC,
      });

      return this.toPublic(user);
    });
  }

  // ========================================
  // 10. EDITAR EMPLEADO
  // ========================================

  async update(id: number, dto: UpdateUserDto, admin: StaffAdmin) {
    this.assertAdmin(admin);

    return this.transaction(async (tx) => {
      const target = await this.findTarget(tx, id, admin);

      this.assertNotArchived(target);

      const isSelf = target.id === admin.id;

      const branchChanged =
        dto.branchId !== undefined && dto.branchId !== target.branchId;

      const roleChanged = dto.role !== undefined && dto.role !== target.role;

      const activeChanged =
        dto.active !== undefined && dto.active !== target.active;

      const email = dto.email?.trim().toLowerCase();

      const emailChanged = email !== undefined && email !== target.email;

      const deactivating = target.active && dto.active === false;

      if (isSelf && (dto.active === false || roleChanged || branchChanged)) {
        throw new BadRequestException(
          'No puedes desactivar, trasladar ni cambiar el rol de tu propia cuenta',
        );
      }

      if (roleChanged && dto.role !== undefined) {
        this.assertRoleAccess(dto.role, admin);
      }

      if (branchChanged && dto.branchId !== undefined) {
        if (!this.isGlobal(admin)) {
          throw new ForbiddenException(
            'Solo un administrador global puede trasladar empleados',
          );
        }

        await this.validateBranch(tx, dto.branchId);
      }

      if (branchChanged || roleChanged) {
        if (target.active || dto.active === true) {
          throw new ConflictException(
            'Primero debes desactivar al empleado antes de cambiar su sede o rol',
          );
        }
      }

      if (branchChanged || roleChanged || deactivating) {
        await this.assertNoPendingWork(tx, target.id);
      }

      if (activeChanged && dto.active === true) {
        const branchId = dto.branchId ?? target.branchId;

        if (!branchId) {
          throw new BadRequestException('El empleado no tiene sede asignada');
        }

        await this.validateBranch(tx, branchId);
      }

      const name = dto.name?.trim();

      if (dto.name !== undefined && !name) {
        throw new BadRequestException('El nombre no puede estar vacío');
      }

      const invalidateSession =
        branchChanged || roleChanged || activeChanged || emailChanged;

      const data: Prisma.UserUpdateInput = {
        name,
        email,
        role: dto.role,
        active: dto.active,
      };

      if (branchChanged && dto.branchId !== undefined) {
        data.branch = {
          connect: {
            id: dto.branchId,
          },
        };
      }

      if (invalidateSession) {
        data.sessionVersion = {
          increment: 1,
        };
      }

      const user = await tx.user.update({
        where: {
          id: target.id,
        },

        data,
        select: PUBLIC,
      });

      return this.toPublic(user);
    });
  }

  // ========================================
  // 11. RESTABLECER CONTRASENA
  // ========================================

  async resetPassword(id: number, dto: ResetPasswordDto, admin: StaffAdmin) {
    this.assertAdmin(admin);

    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('La contraseña supera el límite permitido');
    }

    const passwordHash = await hash(dto.password, 10);

    return this.transaction(async (tx) => {
      const target = await this.findTarget(tx, id, admin);

      this.assertNotArchived(target);

      await tx.user.update({
        where: {
          id: target.id,
        },

        data: {
          passwordHash,

          sessionVersion: {
            increment: 1,
          },
        },
      });

      return {
        ok: true,
      };
    });
  }

  // ========================================
  // 12. ARCHIVAR EMPLEADO
  // ========================================

  async archive(id: number, admin: StaffAdmin) {
    this.assertAdmin(admin);

    return this.transaction(async (tx) => {
      const target = await this.findTarget(tx, id, admin);

      this.assertLifecycleTarget(target, admin);

      this.assertNotArchived(target);

      if (target.active) {
        throw new ConflictException(
          'Primero debes desactivar al empleado antes de archivarlo',
        );
      }

      await this.assertNoPendingWork(tx, target.id);

      const user = await tx.user.update({
        where: {
          id: target.id,
        },

        data: {
          active: false,
          archivedAt: new Date(),

          sessionVersion: {
            increment: 1,
          },
        },

        select: PUBLIC,
      });

      return this.toPublic(user);
    });
  }

  // ========================================
  // 13. RESTAURAR EMPLEADO ARCHIVADO
  // ========================================

  async restore(id: number, admin: StaffAdmin) {
    this.assertAdmin(admin);

    return this.transaction(async (tx) => {
      const target = await this.findTarget(tx, id, admin);

      this.assertLifecycleTarget(target, admin);

      if (target.archivedAt === null) {
        throw new ConflictException('El empleado no está archivado');
      }

      const user = await tx.user.update({
        where: {
          id: target.id,
        },

        data: {
          archivedAt: null,

          // Restaurar no significa reactivar.
          active: false,

          sessionVersion: {
            increment: 1,
          },
        },

        select: PUBLIC,
      });

      return this.toPublic(user);
    });
  }

  // ========================================
  // 14. ELIMINACION DEFINITIVA
  // ========================================

  async remove(id: number, admin: StaffAdmin) {
    this.assertGlobal(admin);

    return this.transaction(async (tx) => {
      const target = await this.findTarget(tx, id, admin);

      this.assertLifecycleTarget(target, admin);

      if (target.active) {
        throw new ConflictException('No puedes eliminar un empleado activo');
      }

      if (target.archivedAt !== null) {
        throw new ConflictException(
          'Debes restaurar al empleado antes de eliminarlo',
        );
      }

      if (this.hasHistory(target)) {
        throw new ConflictException(
          'El empleado tiene historial operativo asociado. Puedes archivarlo, pero no eliminarlo.',
        );
      }

      await tx.user.delete({
        where: {
          id: target.id,
        },
      });

      return {
        ok: true,
        id: target.id,
      };
    });
  }
}
