import { Injectable, UnauthorizedException } from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';

import { compare } from 'bcryptjs';

import { PrismaService } from '../prisma/prisma.service.js';

import { LoginDto } from './dto/login.dto.js';

import { canAccessOrganization } from './organization-auth.helpers.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email.trim().toLowerCase(),
      },

      include: {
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

    if (
      !user ||
      !canAccessOrganization(user) ||
      !(await compare(dto.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const canManageAllBranches =
      user.role === 'ADMIN' && user.canManageAllBranches;

   

    const payload = {
      sub: user.id,
      role: user.role,

      branchId: user.branchId,

      organizationId: user.organizationId,

      sessionVersion: user.sessionVersion,
    };

    const accessToken = await this.jwt.signAsync(payload);


    return {
      accessToken,

      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,

        branchId: user.branchId,

        branchName: user.branch?.name ?? null,

        canManageAllBranches,

        organizationId: user.organization.id,

        organizationName: user.organization.name,

        organizationSlug: user.organization.slug,
      },
    };
  }
}
