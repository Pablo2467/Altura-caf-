import { Injectable, UnauthorizedException } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { PassportStrategy } from '@nestjs/passport';

import { ExtractJwt, Strategy } from 'passport-jwt';

import type { Role } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

import { canAccessOrganization } from './organization-auth.helpers.js';

interface JwtPayload {
  sub: number;
  role: Role;

  branchId: number | null;

  organizationId: number;

  sessionVersion: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),

      ignoreExpiration: false,
    });
  }

  async validate(payload: JwtPayload) {
    if (
      !Number.isSafeInteger(payload.sub) ||
      payload.sub <= 0 ||
      !Number.isSafeInteger(payload.organizationId) ||
      payload.organizationId <= 0
    ) {
      throw new UnauthorizedException(
        'La sesión no es válida. Inicia sesión nuevamente.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
      },

      select: {
        id: true,
        role: true,
        active: true,
        archivedAt: true,

        branchId: true,
        organizationId: true,

        sessionVersion: true,
        canManageAllBranches: true,

        branch: {
          select: {
            id: true,
            name: true,
            active: true,
            organizationId: true,
          },
        },

        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            active: true,
          },
        },
      },
    });

    if (!user || !canAccessOrganization(user)) {
      throw new UnauthorizedException('Usuario no autorizado');
    }

    if (
      payload.sessionVersion !== user.sessionVersion ||
      payload.role !== user.role ||
      payload.branchId !== user.branchId ||
      payload.organizationId !== user.organizationId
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

      organizationId: user.organization.id,

      organizationName: user.organization.name,

      organizationSlug: user.organization.slug,

      canManageAllBranches: user.role === 'ADMIN' && user.canManageAllBranches,
    };
  }
}
