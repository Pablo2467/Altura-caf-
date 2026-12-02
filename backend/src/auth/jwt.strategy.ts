import { Injectable, UnauthorizedException } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';

import { ExtractJwt, Strategy } from 'passport-jwt';

import type { Role } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

interface JwtPayload {
  sub: number;
  role: Role;
  branchId: number | null;
  sessionVersion: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      secretOrKey: config.get<string>('JWT_SECRET')!,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
      },

      select: {
        id: true,
        role: true,
        branchId: true,
        active: true,
        sessionVersion: true,
        canManageAllBranches: true,

        branch: {
          select: {
            name: true,
          },
        },
      },
    });

    // Validar existencia y estado del empleado

    if (!user || !user.active) {
      throw new UnauthorizedException('Usuario no autorizado');
    }

    if (
      payload.sessionVersion !== user.sessionVersion ||
      payload.role !== user.role ||
      payload.branchId !== user.branchId
    ) {
      throw new UnauthorizedException(
        'La sesión ha cambiado. Inicia sesión nuevamente.',
      );
    }

    return {
      id: user.id,
      role: user.role,
      branchId: user.branchId,

      branchName: user.branch?.name ?? null,

      canManageAllBranches: user.role === 'ADMIN' && user.canManageAllBranches,
    };
  }
}
