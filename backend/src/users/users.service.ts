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
  canManageAllBranches: true,

  branch: {
    select: {
      id: true,
      name: true,
      active: true,
    },
  },
} as const;

type PublicUser = Prisma.UserGetPayload<{
  select: typeof PUBLIC;
}>;

// ==========================================
// SERVICIO DE USUARIOS
// ==========================================

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // ========================================
  // 1. VALIDACION DE PERMISOS
  // ========================================

  private isGlobal(admin: StaffAdmin): boolean {
    return admin.role === Role.ADMIN && admin.canManageAllBranches === true;
  }

  private assertAdmin(admin: StaffAdmin): void {
    if (admin.role !== Role.ADMIN) {
      throw new ForbiddenException('No tienes permisos administrativos');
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
  // 2. MANEJO DE ERRORES
  // ========================================

  private rethrow(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Ya existe una cuenta con ese correo');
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

  // ========================================
  // 3. TRANSACCIONES
  // ========================================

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
  // 4. VALIDACION DE SEDES
  // ========================================

  private async validateBranch(
    tx: Prisma.TransactionClient,
    branchId: number,
  ): Promise<void> {
    const branch = await tx.branch.findUnique({
      where: {
        id: branchId,
      },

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
  // 5. BUSCAR USUARIO AUTORIZADO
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

    // Proteger otras cuentas globales

    if (user.canManageAllBranches && user.id !== admin.id) {
      throw new ForbiddenException(
        'No puedes modificar otra cuenta administrativa global',
      );
    }

    // Un administrador local no puede
    // modificar a otro administrador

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

  // ========================================
  // 6. VALIDAR TRABAJO PENDIENTE
  // ========================================

  private async assertNoPendingWork(
    tx: Prisma.TransactionClient,
    userId: number,
  ): Promise<void> {
    // Comprobar tareas activas de Kodelia Rush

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

    // Comprobar pedidos pendientes de cierre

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
  // 7. LISTAR SEDES ADMINISTRABLES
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

  list(admin: StaffAdmin) {
    return this.prisma.user.findMany({
      where: this.scope(admin),

      orderBy: [
        { active: 'desc' },
        { branchId: 'asc' },
        { role: 'asc' },
        { name: 'asc' },
      ],

      select: PUBLIC,
    });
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

      return tx.user.create({
        data: {
          name,

          email: dto.email.trim().toLowerCase(),

          passwordHash,
          role: dto.role,
          branchId,

          active: true,

          canManageAllBranches: false,

          sessionVersion: 0,
        },

        select: PUBLIC,
      });
    });
  }

  // ========================================
  // 10. EDITAR EMPLEADO
  // ========================================

  async update(id: number, dto: UpdateUserDto, admin: StaffAdmin) {
    this.assertAdmin(admin);

    return this.transaction(async (tx) => {
      const target = await this.findTarget(tx, id, admin);

      const isSelf = target.id === admin.id;

      const branchChanged =
        dto.branchId !== undefined && dto.branchId !== target.branchId;

      const roleChanged = dto.role !== undefined && dto.role !== target.role;

      const activeChanged =
        dto.active !== undefined && dto.active !== target.active;

      const email = dto.email?.trim().toLowerCase();

      const emailChanged = email !== undefined && email !== target.email;

      const deactivating = target.active && dto.active === false;

      // ====================================
      // PROTEGER LA PROPIA CUENTA
      // ====================================

      if (isSelf && (dto.active === false || roleChanged || branchChanged)) {
        throw new BadRequestException(
          'No puedes desactivar, trasladar ni cambiar el rol de tu propia cuenta',
        );
      }

      // ====================================
      // VALIDAR CAMBIO DE ROL
      // ====================================

      if (roleChanged && dto.role !== undefined) {
        this.assertRoleAccess(dto.role, admin);
      }

      // ====================================
      // VALIDAR CAMBIO DE SEDE
      // ====================================

      if (branchChanged && dto.branchId !== undefined) {
        if (!this.isGlobal(admin)) {
          throw new ForbiddenException(
            'Solo un administrador global puede trasladar empleados',
          );
        }

        await this.validateBranch(tx, dto.branchId);
      }

      // ====================================
      // VALIDAR TRASLADO O CAMBIO DE ROL
      // ====================================

      if (branchChanged || roleChanged) {
        if (target.active || dto.active === true) {
          throw new ConflictException(
            'Primero debes desactivar al empleado antes de cambiar su sede o rol',
          );
        }
      }

      // ====================================
      // PROTEGER OPERACIONES PENDIENTES
      // ====================================

      if (branchChanged || roleChanged || deactivating) {
        await this.assertNoPendingWork(tx, target.id);
      }

      // ====================================
      // VALIDAR REACTIVACION
      // ====================================

      if (activeChanged && dto.active === true) {
        const branchId = dto.branchId ?? target.branchId;

        if (!branchId) {
          throw new BadRequestException('El empleado no tiene sede asignada');
        }

        await this.validateBranch(tx, branchId);
      }

      // ====================================
      // VALIDAR NOMBRE
      // ====================================

      const name = dto.name?.trim();

      if (dto.name !== undefined && !name) {
        throw new BadRequestException('El nombre no puede estar vacío');
      }

      // ====================================
      // INVALIDAR SESIONES ANTERIORES
      // ====================================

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

      // ====================================
      // GUARDAR CAMBIOS
      // ====================================

      return tx.user.update({
        where: {
          id: target.id,
        },

        data,

        select: PUBLIC,
      });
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
}
